// The owner's side of selling, bookings, contacts, comments and the team.
import { config } from './config.js';
import { one, all, run, tx } from './db.js';
import { Err, bad, newId, token, sha, limit, isEmail } from './lib.js';
import { mail, canMail } from './mail.js';
import { siteUrl } from './domains.js';

import { secret, setSecret, stripe, stockOf, shape, markPaid, refund, cancelOrder, orderUrl, addContact, docOfSite } from './shop.js';
import { cancel, feedKey } from './booking.js';
import { audience, letter, sendLetters } from './jobs.js';
import { cleanRich } from '../shared/sanitize.js';
import { cleanDoc } from '../shared/render.js';
import { itemsOf, variantsOf, stockKey } from '../shared/collections.js';

const csv = (rows) => '\ufeff' + rows.map((r) => r.map((v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n'); // A leading quote stops spreadsheets from running cells as formulas.
const send = (res, name, rows) => res.set('Content-Disposition', `attachment; filename="${name}.csv"`).type('text/csv').send(csv(rows));
const ROLES = ['admin', 'editor', 'seller'], iso = (t) => (t ? new Date(t).toISOString() : '');
const find = (t, req) => one(`SELECT * FROM ${t} WHERE id=? AND site_id=?`, String(req.params.x), req.site.id) || (() => { throw new Err(404, 'That no longer exists.'); })();

export function manage(S) {
  /* orders */
  S.get('/orders', (req, res) => {
    const id = req.site.id, q = String(req.query.q || '').trim(), st = String(req.query.status || ''), like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    const l = all("SELECT * FROM orders WHERE site_id=? AND (?='' OR status=?) AND (?='' OR email LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\' OR number=?) AND NOT (status='cancelled' AND method='stripe' AND ?='') ORDER BY created DESC LIMIT 500", id, st, st, q, like, like, +q || -1, st).map(shape);
    const from = Date.now() - 30 * 864e5, cur = docOfSite(req.site).store.currency;
    res.json({ orders: l.map((o) => ({ ...o, url: orderUrl(req.site, o), token: undefined })), stats: { currency: cur, ...one("SELECT count(*) n, coalesce(sum(total),0) total FROM orders WHERE site_id=? AND status IN ('paid','sent') AND currency=? AND paid>?", id, cur, from) }, top: all("SELECT json_extract(l.value,'$.title') title, sum(json_extract(l.value,'$.q')) q, sum(json_extract(l.value,'$.sum')) total FROM orders o, json_each(o.data,'$.lines') l WHERE o.site_id=? AND o.status IN ('paid','sent') AND o.currency=? AND o.paid>? GROUP BY 1 ORDER BY 3 DESC LIMIT 10", id, cur, from) });
  });
  S.get('/orders/export', (req, res) => send(res, 'orders', [['Order', 'Date', 'Status', 'Type', 'Name', 'Email', 'Items', 'Discount', 'Delivery', 'Tax', 'Total', 'Currency', 'Payment', 'Address', 'City', 'State', 'Postal code', 'Country', 'Note'], ...all('SELECT * FROM orders WHERE site_id=? ORDER BY created DESC', req.site.id).map(shape).map((o) => { const d = o.data, dec = new Intl.NumberFormat('en', { style: 'currency', currency: o.currency }).resolvedOptions().maximumFractionDigits, f = (n) => ((n || 0) / 10 ** dec).toFixed(dec), a = d.address || {}; return [o.number, iso(o.created), o.status, o.kind, o.name, o.email, (d.lines || []).map((l) => `${l.q} x ${l.title}${l.variant ? ` (${l.variant})` : ''}`).join('; '), f((d.discounts || []).reduce((s, x) => s + x.off, 0)), f(d.shipping), f((d.taxes || []).reduce((s, x) => s + x.amount, 0)), f(o.total), o.currency, o.method, a.line, a.city, a.state, a.zip, a.country, d.note]; })]));
  S.post('/orders/:x/paid', async (req, res) => { const o = find('orders', req); if (o.method !== 'manual') bad('Card payments are confirmed on their own.'); await markPaid(req.site, o.id); res.json({ ok: true }); });
  S.post('/orders/:x/sent', (req, res) => {
    const o = shape(find('orders', req)); if (!['paid', 'sent'].includes(o.status)) bad('Mark the order as paid first.'); const t = String(req.body.tracking || '').trim().slice(0, 500), doc = docOfSite(req.site);
    run("UPDATE orders SET status='sent', data=json_set(data,'$.tracking',?) WHERE id=?", t, o.id); if (o.status === 'paid') mail({ to: o.email, subject: `Order ${o.number} from ${doc.title} is on its way`.replace(/[\r\n]/g, ' '), text: `Your order has been sent.${t ? `\nTracking: ${t}` : ''}\n\n${orderUrl(req.site, o)}` }); res.json({ ok: true });
  });
  S.post('/orders/:x/cancel', (req, res) => { const o = find('orders', req); if (o.status !== 'pending') bad('Refund paid orders instead.'); cancelOrder(req.site, o.id); res.json({ ok: true }); });
  S.post('/orders/:x/refund', async (req, res) => { await refund(req.site, find('orders', req).id); res.json({ ok: true }); });

  /* stock and gift cards */
  S.get('/stock', (req, res) => { const doc = cleanDoc(JSON.parse(req.site.draft)), st = stockOf(req.site.id), rows = []; for (const c of doc.pages.filter((p) => p.coll === 'store')) for (const p of itemsOf(doc, c.id, { all: true })) { if (p.data.kind === 'gift') continue; const v = variantsOf(p.data); for (const x of v.length ? v : [null]) { const key = stockKey(p.id, x?.key); rows.push({ key, title: p.title, variant: x?.name || '', sku: x?.sku || p.data.sku, qty: st[key] ?? null }); } } res.json({ stock: rows, waiting: all('SELECT item, count(*) n FROM waitlist WHERE site_id=? GROUP BY item', req.site.id) }); });
  S.put('/stock', (req, res) => { const key = String(req.body.key || ''), q = req.body.qty; if (!/^\w{1,20}(:[a-z0-9-]{0,60})?$/.test(key)) bad('That product no longer exists.'); if (q === null || q === '') run('DELETE FROM stock WHERE site_id=? AND key=?', req.site.id, key); else { const n = Math.floor(+q); if (!(n >= 0 && n < 1e7)) bad('Enter a whole number.'); run('INSERT INTO stock VALUES(?,?,?) ON CONFLICT DO UPDATE SET qty=excluded.qty', req.site.id, key, n); } res.json({ ok: true }); });
  S.post('/waitlist/:item', (req, res) => { // Tells everyone waiting, then clears the list.
    const doc = docOfSite(req.site), p = doc.pages.find((x) => x.id === req.params.item), l = all('SELECT email FROM waitlist WHERE site_id=? AND item=?', req.site.id, String(req.params.item)); if (!canMail) bad('This server does not send email.'); if (!p) bad('Publish this product first.'); const par = doc.pages.find((x) => x.id === p.parent);
    run('DELETE FROM waitlist WHERE site_id=? AND item=?', req.site.id, p.id); for (const w of l) mail({ to: w.email, subject: `${p.title} is back`.replace(/[\r\n]/g, ' '), text: `${p.title} is back in stock at ${doc.title}.\n\n${siteUrl(req.site)}/${par.slug}/${p.slug}` }); res.json({ sent: l.length });
  });
  S.get('/gifts', (req, res) => res.json({ gifts: all('SELECT * FROM gifts WHERE site_id=? ORDER BY created DESC LIMIT 1000', req.site.id) }));

  /* payments */
  const pay = (id) => { const k = secret(id, 'stripe'); return { connected: !!k, test: /^(sk|rk)_test_/.test(k), end: k.slice(-4), hook: !!secret(id, 'hook') }; };
  S.get('/payments', (req, res) => res.json({ ...pay(req.site.id), hookUrl: `${siteUrl(req.site)}/_ps/stripe` }));
  S.put('/payments', async (req, res) => {
    const { key, hook } = req.body; limit('pay:' + req.user.id, 20, 3600);
    if (key != null) { if (key && !/^(sk|rk)_(test|live)_\w{10,}$/.test(key)) bad('That is not a Stripe secret key. It starts with sk_ or rk_.'); const old = secret(req.site.id, 'stripe'); setSecret(req.site.id, 'stripe', key); if (key) try { await stripe(req.site.id, 'GET', '/checkout/sessions?limit=1'); } catch (e) { setSecret(req.site.id, 'stripe', old); bad('Stripe did not accept that key. Check that you copied all of it.'); } else setSecret(req.site.id, 'hook', ''); }
    if (hook != null) { if (hook && !/^whsec_\w{10,}$/.test(hook)) bad('A webhook signing secret starts with whsec_.'); setSecret(req.site.id, 'hook', hook); } res.json({ ...pay(req.site.id), hookUrl: `${siteUrl(req.site)}/_ps/stripe` });
  });

  /* bookings */
  S.get('/bookings', (req, res) => res.json({ bookings: all("SELECT id,label,start,stop,name,email,phone,note,status,order_id FROM bookings WHERE site_id=? AND status<>'held' AND start>? ORDER BY start LIMIT 1000", req.site.id, Date.now() - 90 * 864e5), feed: `${siteUrl(req.site)}/_ps/bookings.ics?k=${feedKey(req.site)}` }));
  S.post('/bookings/:x/cancel', (req, res) => { cancel(req.site, docOfSite(req.site), find('bookings', req), 'owner'); res.json({ ok: true }); });

  /* contacts and members */
  S.get('/contacts', (req, res) => res.json({ contacts: all('SELECT email,name,source,status,created FROM contacts WHERE site_id=? ORDER BY created DESC LIMIT 5000', req.site.id), canMail }));
  S.get('/contacts/export', (req, res) => send(res, 'mailing-list', [['Email', 'Name', 'Source', 'Status', 'Joined'], ...all('SELECT * FROM contacts WHERE site_id=? ORDER BY created', req.site.id).map((c) => [c.email, c.name, c.source, { on: 'Subscribed', wait: 'Not confirmed', off: 'Unsubscribed' }[c.status], iso(c.created)])]));
  S.post('/contacts', (req, res) => { if (req.body.agreed !== true) bad('Only add people who agreed to hear from you.'); const l = String(req.body.list || '').split('\n').slice(0, 10000); let n = 0; tx(() => { for (const r of l) { const m = r.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, '')), e = m.find(isEmail); if (!e) continue; const off = one("SELECT 1 FROM contacts WHERE site_id=? AND email=? AND status='off'", req.site.id, e); if (off) continue; addContact(req.site, e.toLowerCase(), (m.find((x) => x && x !== e) || '').slice(0, 80), 'added', 'on'); n++; } }); res.json({ added: n }); });
  S.delete('/contacts', (req, res) => { run('DELETE FROM contacts WHERE site_id=? AND email=?', req.site.id, String(req.body.email || '')); res.json({ ok: true }); });
  S.get('/people', (req, res) => res.json({ people: all("SELECT p.id,p.email,p.name,p.plan,p.status,p.created,p.sub<>'' renews,(SELECT coalesce(sum(total),0) FROM orders WHERE person_id=p.id AND status IN ('paid','sent')) spent FROM people p WHERE p.site_id=? ORDER BY p.created DESC LIMIT 5000", req.site.id) }));
  S.patch('/people/:x', (req, res) => { const p = find('people', req), { status, plan } = req.body; if (status) { if (!['active', 'blocked'].includes(status)) bad('Choose a status.'); run('UPDATE people SET status=? WHERE id=?', status, p.id); if (status === 'blocked') run('DELETE FROM psessions WHERE person_id=?', p.id); if (p.status === 'pending' && status === 'active') mail({ to: p.email, subject: 'Your account has been approved', text: `You can now log in: ${siteUrl(req.site)}/account` }); } if (plan != null) { if (p.sub) bad('This member pays for a renewing plan. Cancel it in Stripe first.'); if (plan && !docOfSite(req.site).members.plans.some((x) => x.id === plan)) bad('Publish that plan first.'); run('UPDATE people SET plan=? WHERE id=?', plan, p.id); } res.json({ ok: true }); });
  S.delete('/people/:x', (req, res) => { const p = find('people', req); if (p.sub) bad('This member pays for a renewing plan. Cancel it in Stripe first.'); run('DELETE FROM people WHERE id=?', p.id); res.json({ ok: true }); });

  /* email campaigns */
  const camp = (req) => { const b = req.body; return [String(b.subject || '').replace(/[\r\n]/g, ' ').trim().slice(0, 200), cleanRich(b.body, 100000), b.audience === 'members' ? 'members' : 'all']; };
  S.get('/campaigns', (req, res) => res.json({ campaigns: all('SELECT id,subject,body,audience,status,sent,failed,created,done FROM campaigns WHERE site_id=? ORDER BY created DESC LIMIT 200', req.site.id), canMail, daily: config.mailDaily, all: one("SELECT count(*) n FROM contacts WHERE site_id=? AND status='on'", req.site.id).n }));
  S.post('/campaigns', (req, res) => { const id = newId(); run('INSERT INTO campaigns(id,site_id,subject,body,audience,created) VALUES(?,?,?,?,?,?)', id, req.site.id, ...camp(req), Date.now()); res.json({ id }); });
  S.put('/campaigns/:x', (req, res) => { const c = find('campaigns', req); if (c.status !== 'draft') bad('This email has already been sent.'); run('UPDATE campaigns SET subject=?, body=?, audience=? WHERE id=?', ...camp(req), c.id); res.json({ ok: true }); });
  S.delete('/campaigns/:x', (req, res) => { run('DELETE FROM campaigns WHERE id=?', find('campaigns', req).id); res.json({ ok: true }); });
  S.post('/campaigns/:x/test', async (req, res) => { const c = find('campaigns', req); limit('test:' + req.user.id, 20, 3600); if (!canMail) bad('This server does not send email.'); if (!(await mail({ to: req.user.email, subject: `Test: ${c.subject}`, ...letter(docOfSite(req.site), c, siteUrl(req.site), 'test') }))) throw new Err(502, 'The test was not sent. Check the mail settings on the server.'); res.json({ to: req.user.email }); });
  S.post('/campaigns/:x/send', (req, res) => {
    const c = find('campaigns', req), doc = docOfSite(req.site); if (!canMail) bad('This server does not send email.'); if (c.status !== 'draft') bad('This email has already been sent.'); if (!req.site.published) bad('Publish your site first, so the links work.'); if (!c.subject || !c.body) bad('Add a subject and some text.'); if (!doc.mail.address.trim()) bad('Add your postal address under Marketing, then publish. Anti-spam laws ask for one.');
    const n = all(audience(req.site, c.audience), req.site.id).length; if (!n) bad('Nobody is on this list yet.'); run("UPDATE campaigns SET status='sending' WHERE id=?", c.id); sendLetters().catch(console.error); res.json({ to: n });
  });
  S.post('/campaigns/:x/stop', (req, res) => { run("UPDATE campaigns SET status='sent', done=? WHERE id=? AND status='sending'", Date.now(), find('campaigns', req).id); res.json({ ok: true }); });

  /* comments and reviews */
  S.get('/comments', (req, res) => res.json({ comments: all('SELECT * FROM comments WHERE site_id=? ORDER BY id DESC LIMIT 1000', req.site.id) }));
  S.patch('/comments/:x', (req, res) => { if (!['new', 'ok'].includes(req.body.status)) bad('Choose a status.'); run('UPDATE comments SET status=? WHERE id=? AND site_id=?', req.body.status, +req.params.x, req.site.id); res.json({ ok: true }); });
  S.delete('/comments/:x', (req, res) => { run('UPDATE comments SET parent=0 WHERE parent=? AND site_id=?', +req.params.x, req.site.id); run('DELETE FROM comments WHERE id=? AND site_id=?', +req.params.x, req.site.id); res.json({ ok: true }); });
  S.get('/messages/export', (req, res) => { const l = all('SELECT * FROM messages WHERE site_id=? ORDER BY id DESC', req.site.id).map((m) => ({ ...m, data: JSON.parse(m.data) })), cols = [...new Set(l.flatMap((m) => m.data.map((d) => d.label)))]; send(res, 'messages', [['Date', 'Page', ...cols], ...l.map((m) => [iso(m.created), m.page, ...cols.map((c) => m.data.find((d) => d.label === c)?.value || '')])]); });

  /* team */
  S.get('/team', (req, res) => res.json({ owner: one('SELECT name,email FROM users WHERE id=?', req.site.user_id), team: all('SELECT u.id,u.name,u.email,t.role FROM team t JOIN users u ON u.id=t.user_id WHERE t.site_id=?', req.site.id), invites: all('SELECT email,role,expires FROM team_invites WHERE site_id=? AND expires>?', req.site.id, Date.now()) }));
  S.post('/team', (req, res) => { const email = String(req.body.email || '').trim().toLowerCase(), role = req.body.role; if (!isEmail(email)) bad('Enter a valid email address.'); if (!ROLES.includes(role)) bad('Choose a role.'); limit('invite:' + req.user.id, 30, 3600); const t = token(), url = `${config.baseUrl}/invite/${t}`; run('DELETE FROM team_invites WHERE site_id=? AND email=?', req.site.id, email); run('INSERT INTO team_invites VALUES(?,?,?,?,?)', sha(t), req.site.id, email, role, Date.now() + 7 * 864e5); mail({ to: email, subject: `Join ${req.site.name} on Proofsheet`.replace(/[\r\n]/g, ' '), text: `${req.user.name || req.user.email} invited you to work on ${req.site.name}.\n\nAccept within 7 days: ${url}` }); res.json({ url, sent: canMail }); });
  S.patch('/team/:u', (req, res) => { if (!ROLES.includes(req.body.role)) bad('Choose a role.'); run('UPDATE team SET role=? WHERE site_id=? AND user_id=?', req.body.role, req.site.id, String(req.params.u)); res.json({ ok: true }); });
  S.delete('/team/:u', (req, res) => { run('DELETE FROM team WHERE site_id=? AND user_id=?', req.site.id, String(req.params.u)); run('DELETE FROM team_invites WHERE site_id=? AND email=?', req.site.id, String(req.params.u)); res.json({ ok: true }); });
}
export function acceptInvite(t, user) {
  const i = one('SELECT * FROM team_invites WHERE hash=? AND expires>?', sha(String(t)), Date.now()); if (!i) throw new Err(404, 'This invitation has ended or was already used. Ask for a new one.'); if (i.email !== user.email.toLowerCase()) throw new Err(403, `This invitation is for ${i.email}. Log in with that email to accept it.`);
  if (one('SELECT 1 FROM sites WHERE id=? AND user_id=?', i.site_id, user.id)) bad('You already own this site.'); run('INSERT INTO team VALUES(?,?,?) ON CONFLICT DO UPDATE SET role=excluded.role', i.site_id, user.id, i.role); run('DELETE FROM team_invites WHERE hash=?', i.hash); return { site: i.site_id };
}
