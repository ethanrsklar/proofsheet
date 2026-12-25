// Serves published sites on their own hostnames.
import express from 'express';
import { config } from './config.js';
import { one, run, all } from './db.js';
import { Err, limit, checkPass, cookies, hmac, same, isEmail } from './lib.js';
import { mail } from './mail.js';
import { mediaMap, serveMedia } from './media.js';
import { primaryDomain, siteUrl } from './domains.js';
import { makeCtx, renderPage, cleanDoc } from '../shared/render.js';
import { esc, safeUrl, money, fmtDate, allSections } from '../shared/util.js';
import { isLive, accessOf, pathOf, parentOf, feed, searchIndex } from '../shared/collections.js';
import * as shop from './shop.js';
import * as cal from './booking.js';
import { personOf, canSee, wall, accountPage, memberAction } from './members.js';
import { lockOf, lockScreen } from '../shared/locks.js';
import { keysOf, checkKey, letIn, isIn } from './pwlocks.js';

const json = express.json({ limit: '64kb' });
const form = express.urlencoded({ extended: false, limit: '64kb' });
export const notice = (title, text) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;font:17px/1.5 system-ui,sans-serif;background:#e6edf0;color:#1d2f3a;padding:24px"><h1 style="font-size:28px;margin:0 0 8px;font-weight:600">${esc(title)}</h1><p style="margin:0;max-width:34em">${esc(text)}</p></body></html>`;

// Parsed documents, keyed by site and publish time.
const docs = new Map();
function docOf(site) {
  const k = `${site.id}:${site.published_at}:${site.published_rev}`;
  let d = docs.get(site.id);
  if (d?.k !== k) { d = { k, doc: cleanDoc(JSON.parse(site.published)) }; docs.delete(site.id); docs.set(site.id, d); if (docs.size > 300) docs.delete(docs.keys().next().value); }
  return d.doc;
}
const oldLock = (siteId, pageId) => one('SELECT pass FROM locks WHERE site_id=? AND page_id=?', siteId, pageId); // Passwords set on one page, before shared passwords.
const pass = (siteId, pageId, lock) => hmac(`unlock:${siteId}:${pageId}:${lock.pass}`);
const BOT = /bot|crawl|spider|slurp|preview|monitor|curl|wget|python|headless|facebookexternalhit|lighthouse/i;

export async function servePublic(site, host, req, res) {
  if (site.suspended) return res.status(403).send(notice('This site is not available', 'It was suspended by the person who runs this server.'));
  if (!site.published) return res.status(404).send(notice('Nothing here yet', 'This site has not been published.'));
  const primary = primaryDomain(site.id);
  if (primary && host !== primary && req.method === 'GET' && !req.path.startsWith('/media/')) return res.redirect(302, siteUrl(site) + req.originalUrl.replace(/^\/+/, '/'));
  const doc = docOf(site);
  const origin = siteUrl(site);

  if (req.path.startsWith('/media/')) return serveMedia(req, res, () => res.status(404).end(), site.id);
  if (req.path === '/robots.txt') return res.type('text').send(doc.noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nDisallow: /account\nDisallow: /order/\nDisallow: /booking/\nSitemap: ${origin}/sitemap.xml\n`);
  const locked = new Set(all('SELECT page_id FROM locks WHERE site_id=?', site.id).map((l) => l.page_id));
  if (req.method === 'POST' && req.path === '/_ps/stripe') return res.json((await shop.webhook(site, await body(req), req.headers['stripe-signature']), { ok: true }));
  if (req.method === 'POST') {
    // Sites share a parent domain, so cookies alone do not prove a form came from this one.
    if (req.headers.origin && req.headers.origin !== 'null' && safeHost(req.headers.origin) !== String(req.headers.host).toLowerCase()) throw new Err(403, 'Request blocked.');
    if (req.path === '/_ps/form') return submitForm(site, doc, req, res);
    if (req.path === '/_ps/unlock') return unlock(site, doc, req, res);
  }
  const opened = (id) => { const lock = oldLock(site.id, id); return !lock || same(cookies(req)['pl_' + (id === '*' ? 'site' : id)] || '', pass(site.id, id, lock)); };
  const person = personOf(site, req), can = (a) => canSee(doc, person, a);
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': person || locked.has('*') ? 'private, no-store' : 'no-cache' });
  const live = { stock: shop.stockOf(site.id), raised: doc.pages.some((p) => allSections(p).some((s) => s.type === 'donate' && s.goal > 0)) ? raised(site.id) : {}, locked, person };
  const mk = (p, x) => makeCtx({ doc, page: p, media: mediaMap(site.id), siteId: site.id, allowCode: config.allowCode, appUrl: config.baseUrl, live: { ...live, ...x } });
  const shell = (status, title, main, extras) => { res.set({ 'Cache-Control': 'private, no-store' }).status(status).send(renderPage(mk(null), { origin, path: req.path, version: VERSION, status, title: `${title} | ${doc.title}`, main, extras })); };
  if (locked.has('*') && !opened('*') && !/^\/(order|booking)\/|^\/_ps\/(leave|confirm|cancel|bookings\.ics)$/.test(req.path)) { if (req.path.startsWith('/_ps/') || /\.(json|xml)$/.test(req.path)) return res.status(401).end(); return res.set('Cache-Control', 'private, no-store').status(401).send(gate(mk, doc, { id: '*', title: doc.title, kind: 'page', hideChrome: true }, { origin, path: '/', version: VERSION }, '')); }
  const now = Date.now(), isPage = (p) => p.kind === 'page' || (p.kind === 'item' && isLive(doc, p, now)), url = (p) => '/' + pathOf(doc, p);
  if (req.path === '/sitemap.xml') {
    const urls = doc.noindex ? [] : doc.pages.filter((p) => isPage(p) && !p.hideIndex && !locked.has(p.id) && !locked.has(p.parent) && !lockOf(doc, p) && accessOf(doc, p) === 'public');
    return res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((p) => `<url><loc>${esc(origin + url(p))}</loc><lastmod>${new Date(site.published_at).toISOString().slice(0, 10)}</lastmod></url>`).join('')}</urlset>`);
  }
  if (req.path === '/search.json') return res.json(searchIndex(makeCtx({ doc: { ...doc, pages: doc.pages.filter((p) => !lockOf(doc, p)) }, media: mediaMap(site.id), siteId: site.id }), url));
  const fm = req.path.match(/^\/([\w-]+)\/rss\.xml$/), fc = fm && doc.pages.find((p) => p.slug === fm[1] && p.coll === 'blog'); if (fc && !locked.has(fc.id) && !lockOf(doc, fc) && accessOf(doc, fc) === 'public') return res.type('application/rss+xml').send(feed(mk(null), fc, origin, (p) => origin + url(p)));
  if (req.path.startsWith('/_ps/') || /^\/(account|order|booking)(\/|$)/.test(req.path)) return service(site, doc, req, res, { person, can, shell });
  if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).end();

  let slug;
  try { slug = decodeURIComponent(req.path).replace(/\/{2,}/g, '/').replace(/(^|\/)index\.html?$/i, '').replace(/\.html?$/i, '').replace(/^\/+|\/+$/g, '').toLowerCase(); } catch { slug = '\0'; }
  let page = slug === '' ? doc.pages.find((p) => p.id === doc.home) : doc.pages.find((p) => p.kind === 'page' && p.slug === slug);
  if (!page && slug.includes('/')) page = doc.pages.find((p) => p.kind === 'item' && isLive(doc, p, now) && pathOf(doc, p) === slug);
  if (page && slug && page.id === doc.home) return res.redirect(301, '/');
  // One clean address per page: /work/, /Work, /work/index.html and /work.html all move to /work.
  if (page && slug !== '\0') { const want = '/' + slug.split('/').map(encodeURIComponent).join('/'); if (slug && req.path !== want && decodeURIComponent(req.path) !== '/' + slug) { const q = req.originalUrl.indexOf('?'); return res.redirect(301, want + (q >= 0 ? req.originalUrl.slice(q) : '')); } if (!slug && req.path !== '/') return res.redirect(301, '/' + (req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '')); }
  const opts = { origin, path: slug ? '/' + slug : '/', version: VERSION };
  if (!page) {
    const r = doc.redirects.find((x) => x.from.replace(/^\/+|\/+$/g, '').toLowerCase() === slug), t = r && /^page:(\w+)$/.exec(r.to), p = t && doc.pages.find((x) => x.id === t[1]), dest = r && (p ? url(p) : safeUrl(r.to)); if (dest) return res.redirect(r.temp ? 302 : 301, dest);
    const nf = doc.pages.find((x) => x.id === doc.notFound); if (nf && !locked.has(nf.id)) return res.status(404).send(renderPage(mk(nf), { ...opts, status: 404 }));
    return res.status(404).send(renderPage(mk(null), { ...opts, status: 404, title: 'Page not found', main: '<section class="s"><div class="gate"><h1 class="h2">Page not found</h1><p><a href="/">Go to the home page</a></p></div></section>' }));
  }
  const lid = [page.id, page.parent].find((x) => x && locked.has(x)), access = accessOf(doc, page);
  if (lid) { res.set('Cache-Control', 'private, no-store'); if (!opened(lid)) return res.status(401).send(gate(mk, doc, doc.pages.find((p) => p.id === lid), opts, '')); }
  const pl = lockOf(doc, page);
  if (pl) { res.set('Cache-Control', 'private, no-store'); if (!isIn(req, site.id, pl, keysOf(site.id)[pl.id])) return res.status(401).send(lockPage(mk, doc, page, pl, opts, '')); }
  if (access !== 'public') { res.set('Cache-Control', 'private, no-store'); if (!can(access)) return res.status(person ? 403 : 401).send(renderPage(mk({ ...page, kind: 'page', sections: [], head: '' }), { ...opts, status: 401, title: page.title, main: wall(doc, person, access, opts.path, page.data?.excerpt || '', page.title) })); }
  if (!lid && !pl && req.method === 'GET' && !BOT.test(req.headers['user-agent'] || 'bot')) count(site, host, req, opts.path);
  const talk = page.kind === 'item' ? all("SELECT id,parent,name,body,stars,created FROM comments WHERE site_id=? AND item=? AND status='ok' ORDER BY id LIMIT 500", site.id, page.id) : [];
  res.send(renderPage(mk(page, { comments: talk }), opts));
}
const safeHost = (u) => { try { return new URL(u).host; } catch { return ''; } };
const body = (req) => new Promise((ok, no) => { let n = 0; const c = []; req.on('data', (d) => { n += d.length; if (n > 512e3) { no(new Err(413, 'Too large.')); req.destroy(); } else c.push(d); }); req.on('end', () => ok(Buffer.concat(c).toString('utf8'))); req.on('error', no); });
const raised = (id) => { const o = {}; for (const r of all("SELECT json_extract(data,'$.section') s, sum(total) n FROM orders WHERE site_id=? AND kind='donation' AND status IN ('paid','sent') GROUP BY s", id)) o[r.s] = r.n; return o; };
// Counts a page view. Nothing about the visitor is stored, only totals for the day.
function count(site, host, req, path) {
  const day = new Date().toISOString().slice(0, 10), fact = (k, v) => run('INSERT INTO facts VALUES(?,?,?,?,1) ON CONFLICT DO UPDATE SET n=n+1', site.id, day, k, v);
  run('INSERT INTO views VALUES(?,?,?,1) ON CONFLICT DO UPDATE SET n=n+1', site.id, day, path); fact('device', /ipad|tablet/i.test(req.headers['user-agent']) ? 'Tablet' : /mobi|android/i.test(req.headers['user-agent']) ? 'Phone' : 'Computer');
  const from = safeHost(req.headers.referer).replace(/^www\./, '').split(':')[0].slice(0, 100), src = String(req.query.utm_source || '').slice(0, 60); if (src) fact('source', src); else if (from && from !== host) fact('source', from); else if (!req.headers.referer) fact('source', 'Direct'); const camp = String(req.query.utm_campaign || '').slice(0, 60); if (camp) fact('campaign', camp);
}

/* ---------- carts, accounts, bookings, sign-ups ---------- */
const trap = (b) => !!b.website || (b.t != null && +b.t < 1200);
async function service(site, doc, req, res, { person, can, shell }) {
  const P = req.path, post = req.method === 'POST', origin = siteUrl(site); if (post) await parse(/json/.test(req.headers['content-type'] || '') ? json : form, req, res); const b = req.body || {}; res.set('Cache-Control', 'private, no-store');
  if (post) switch (P) {
    case '/_ps/quote': limit(`quote:${site.id}:${req.ip}`, 240, 600); return res.json(shop.publicQuote(shop.price(site, doc, b, { can })));
    case '/_ps/checkout': limit(`order:${site.id}:${req.ip}`, 20, 3600); return res.json(await shop.checkout(site, doc, b, person, can));
    case '/_ps/donate': {
      limit(`order:${site.id}:${req.ip}`, 20, 3600); const s = allSections(doc.pages.find((p) => p.id === b.page)).find((x) => x.id === b.section && x.type === 'donate'); if (!s) throw new Err(400, 'This page has changed. Reload it and try again.'); const cur = doc.store.currency, total = Math.floor(+b.amount);
      if (!(total >= shop.leastCharge(cur)) || total > 1e9) throw new Err(400, 'Choose a larger amount.'); if (!s.own && !String(s.amounts).split(',').some((n) => shop.toMinor(+n, cur) === total)) throw new Err(400, 'Choose one of the amounts.');
      if (!shop.secret(site.id, 'stripe')) throw new Err(400, 'Online donations are not set up yet.'); const repeat = b.monthly && s.monthly ? 'month' : 'once', line = { title: `Donation to ${doc.title}`, variant: '', unit: total, q: 1, sum: total, kind: 'service', repeat }, o = shop.makeOrder(site, { kind: 'donation', email: person?.email || '', name: person?.name || '', total, currency: cur, method: 'stripe', person_id: person?.id || null, data: { section: s.id, lines: [line] } });
      return res.json({ url: await shop.payByCard(site, o, { items: [line], repeat: repeat !== 'once', doc }) });
    }
    case '/_ps/join': return res.json({ message: trap(b) ? '' : shop.join(site, doc, b, req.ip) });
    case '/_ps/book': return res.json(await cal.book(site, doc, b, req.ip, person));
    case '/_ps/comment': {
      const p = doc.pages.find((x) => x.id === b.item && x.kind === 'item' && isLive(doc, x)), type = p && parentOf(doc, p).coll; if (!p || !can(accessOf(doc, p)) || !(type === 'store' ? p.data.reviews : type === 'blog' && p.data.comments)) throw new Err(404, 'Comments are closed here.'); limit(`talk:${site.id}:${req.ip}`, 6, 600); if (trap(b)) return res.json({});
      const name = String(b.name || '').trim().slice(0, 80), text = String(b.body || '').trim().slice(0, 4000); if (!name || !text) throw new Err(400, 'Enter your name and some text.'); if (!isEmail(b.email)) throw new Err(400, 'Enter a valid email address.'); const up = type === 'blog' && one("SELECT id FROM comments WHERE id=? AND site_id=? AND item=? AND status='ok'", +b.parent || 0, site.id, p.id);
      run('INSERT INTO comments(site_id,item,parent,name,email,body,stars,created) VALUES(?,?,?,?,?,?,?,?)', site.id, p.id, up?.id || 0, name, b.email, text, type === 'store' ? Math.max(1, Math.min(5, Math.floor(+b.stars) || 5)) : 0, Date.now()); mail({ to: one('SELECT email FROM users WHERE id=?', site.user_id).email, subject: `New ${type === 'store' ? 'review' : 'comment'} on ${p.title}`.replace(/[\r\n]/g, ' '), text: `${name}: ${text}\n\nApprove or delete it under Inbox.` }); return res.json({});
    }
    case '/_ps/member': try { return res.redirect(303, await memberAction(site, doc, b, req, res)); } catch (e) { if (!(e instanceof Err)) throw e; const me = personOf(site, req); return shell(e.status, 'Your account', accountPage(site, doc, me, { plan: b.plan, to: b.to, ...(b.act === 'reset' ? { reset: b.token } : b.act === 'forgot' ? { forgot: '' } : {}) }, e.message)); }
    case '/_ps/leave': run("UPDATE contacts SET status='off' WHERE site_id=? AND token=?", site.id, String(req.query.t || b.t || '')); return shell(200, 'Unsubscribed', '<section class="s"><div class="gate"><h1 class="h2">You are unsubscribed</h1><p>You will not get any more newsletters from us.</p></div></section>');
  }
  if (post && P === '/_ps/cancel') { const k = one('SELECT * FROM bookings WHERE token=? AND site_id=?', String(b.token || ''), site.id); if (k && k.start > Date.now()) cal.cancel(site, doc, k, 'guest'); return res.redirect(303, k ? '/booking/' + k.token : '/'); }
  if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).end();
  if (P === '/_ps/slots') { limit(`slots:${site.id}:${req.ip}`, 200, 600); return res.json(cal.week(site, doc, String(req.query.service || ''), String(req.query.from || ''))); }
  if (P === '/_ps/bookings.ics') return same(req.query.k || '', cal.feedKey(site)) ? res.type('text/calendar').send(cal.feed(site, doc)) : res.status(404).end();
  if (P === '/_ps/confirm') { const ok = run("UPDATE contacts SET status='on' WHERE site_id=? AND token=? AND status='wait'", site.id, String(req.query.t || '')).changes; return shell(200, 'Subscribed', `<section class="s"><div class="gate"><h1 class="h2">${ok ? 'You are on the list' : 'This link has already been used'}</h1><p><a href="/">Go to the home page</a></p></div></section>`); }
  if (P === '/_ps/leave') return shell(200, 'Unsubscribe', `<section class="s"><div class="gate"><h1 class="h2">Unsubscribe from our newsletter?</h1><form method="post" action="/_ps/leave?t=${esc(encodeURIComponent(String(req.query.t || '')))}"><button class="btn">Unsubscribe</button></form></div></section>`);
  if (P === '/account') return shell(200, 'Your account', accountPage(site, doc, person, req.query, ''));
  let m;
  if ((m = P.match(/^\/order\/([\w-]{20,60})(?:\/file\/(\d+))?$/))) {
    let o = one('SELECT * FROM orders WHERE token=? AND site_id=?', m[1], site.id); if (!o) return shell(404, 'Order not found', '<section class="s"><div class="gate"><h1 class="h2">Order not found</h1></div></section>');
    if (m[2]) { const f = shop.fileFor(site, o, +m[2]); return res.download(f.path, f.name, { dotfiles: 'allow' }); }
    if (o.status === 'pending' && o.ref) { limit('settle:' + o.id, 30, 600); await shop.settle(site, o).catch(() => {}); o = one('SELECT * FROM orders WHERE id=?', o.id); } const d = JSON.parse(o.data), ok = ['paid', 'sent'].includes(o.status), wait = o.status === 'pending' && o.method === 'stripe';
    const k = d.booking && one('SELECT * FROM bookings WHERE id=?', d.booking), msg = ok ? (o.kind === 'donation' ? 'Thank you for your donation.' : doc.store.after) : { pending: wait ? 'This order has not been paid.' : `${doc.store.after} ${doc.store.how}`, cancelled: 'This order was cancelled.', refunded: 'This order was refunded.' }[o.status];
    return shell(200, `Order ${o.number}`, `<section class="s pt-l pb-l"><div class="in"><div class="recv"${ok || (o.status === 'pending' && !wait) ? ' data-order="ok"' : ''}><h1 class="h2">${o.kind === 'donation' ? 'Your donation' : `Order ${o.number}`}</h1><p class="pre">${esc(msg)}</p>${o.status === 'sent' ? `<p>Your order is on its way.${d.tracking ? ` ${safeUrl(d.tracking) && /^https?:/.test(d.tracking) ? `<a href="${esc(safeUrl(d.tracking))}" rel="noopener" target="_blank">Track it</a>` : `Tracking: ${esc(d.tracking)}`}` : ''}</p>` : ''}${wait ? '<p><a href="/">Go back to the site</a></p>' : ''}<table>${shop.orderLines(o2(o, d), doc.lang).map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</table>${ok ? (d.lines || []).map((l, i) => (l.file ? `<p><a class="btn" href="/order/${o.token}/file/${i}">Download ${esc(l.title)}</a></p>` : '')).join('') + (d.gifts || []).map((g) => `<p>Gift card for ${esc(money(g.amount, o.currency, doc.lang))}: <strong>${esc(g.code)}</strong></p>`).join('') : ''}${k && k.status === 'booked' ? `<p><a href="/booking/${k.token}">See your appointment</a></p>` : ''}<p class="meta">${esc(fmtDate(o.created, doc.tz, doc.lang, { dateStyle: 'long', timeStyle: 'short' }))}</p></div></div></section>`, true);
  }
  if ((m = P.match(/^\/booking\/([\w-]{20,60})$/))) {
    const k = one('SELECT * FROM bookings WHERE token=? AND site_id=?', m[1], site.id); if (!k) return shell(404, 'Booking not found', '<section class="s"><div class="gate"><h1 class="h2">Booking not found</h1></div></section>'); const s = doc.booking.services.find((x) => x.id === k.service);
    return shell(200, k.label, `<section class="s pt-l pb-l"><div class="in"><div class="recv"><h1 class="h2">${{ booked: 'You are booked', held: 'Waiting for payment', cancelled: 'This booking was cancelled' }[k.status]}</h1><p class="lead">${esc(k.label)}</p><p>${esc(cal.whenText(doc, k))}</p>${s?.place ? `<p>${esc(s.place)}</p>` : ''}${k.status === 'booked' ? `<p><a class="btn" download="booking.ics" href="data:text/calendar;charset=utf-8,${esc(encodeURIComponent(cal.ics(doc, [k])))}">Add to calendar</a></p>${k.start > Date.now() ? `<form method="post" action="/_ps/cancel"><input type="hidden" name="token" value="${k.token}"><button class="alt2">Cancel this booking</button></form>` : ''}` : ''}</div></div></section>`);
  }
  return res.status(404).end();
}
const o2 = (o, d) => ({ ...o, data: d });
export let VERSION = '';
export const setVersion = (v) => { VERSION = v; };

function gate(mk, doc, page, opts, msg) {
  // The page's own sections are left out so titles, text and images stay private.
  const shell = { ...page, kind: 'page', sections: [], seoDesc: '', seoImage: '', head: '' };
  const ctx = mk(shell);
  return renderPage({ ...ctx, doc: { ...doc, head: '' } }, { ...opts, status: 401, title: page.title, main: `<section class="s"><div class="gate"><h1 class="h2">${esc(page.title)}</h1><p>Enter the password to see this page.</p><form method="post" action="/_ps/unlock"><input type="hidden" name="page" value="${esc(page.id)}"><input type="password" name="password" aria-label="Password" required autofocus><button class="btn">Open</button></form><p class="fmsg" role="alert">${esc(msg)}</p></div></section>` });
}
const parse = (mw, req, res) => new Promise((r, j) => mw(req, res, (e) => (e ? j(new Err(400, 'That could not be read.')) : r())));

// The screen for a page behind a shared password, with the owner's design. The page's own content stays on the server.
function lockPage(mk, doc, page, lock, opts, msg) {
  const shell = { ...page, kind: 'page', sections: [], seoTitle: '', seoDesc: '', seoImage: '', head: '', hideIndex: true, hideChrome: !lock.chrome };
  const c = mk(shell); return renderPage({ ...c, doc: { ...doc, head: '' } }, { ...opts, status: 401, title: `${page.title} | ${doc.title}`, main: lockScreen(c, lock, { msg, action: '/_ps/unlock', back: opts.path }) });
}
async function unlock(site, doc, req, res) {
  await parse(form, req, res);
  if (req.body?.lock) {
    const lock = doc.locks.find((l) => l.id === req.body.lock), back = /^\/(?![/\\])[\w\-./%]*$/.test(req.body.back || '') ? req.body.back : '/';
    const k = lock && keysOf(site.id)[lock.id]; if (!k) return res.redirect(303, back);
    limit(`unlock:${site.id}:${req.ip}`, 20, 600);
    if (!(await checkKey(k, String(req.body.password || '').slice(0, 200)))) {
      let slug = back.replace(/^\/+|\/+$/g, ''); try { slug = decodeURIComponent(slug).toLowerCase(); } catch {}
      const page = (slug === '' ? doc.pages.find((p) => p.id === doc.home) : doc.pages.find((p) => p.kind === 'page' && p.slug === slug) || doc.pages.find((p) => p.kind === 'item' && pathOf(doc, p) === slug)) || { id: '', title: lock.name, kind: 'page', sections: [] };
      const mk = (p) => makeCtx({ doc, page: p, media: mediaMap(site.id), siteId: site.id, allowCode: config.allowCode });
      return res.status(401).set('Cache-Control', 'no-store').send(lockPage(mk, doc, page, lock, { origin: siteUrl(site), path: back, version: VERSION }, 'That password is not right. Check it and try again.'));
    }
    letIn(res, site.id, lock, k); return res.redirect(303, back);
  }
  const page = req.body?.page === '*' ? { id: '*', title: doc.title, kind: 'page', hideChrome: true } : doc.pages.find((p) => (p.kind === 'page' || p.kind === 'item') && p.id === req.body?.page);
  const lock = page && oldLock(site.id, page.id);
  if (!lock) return res.redirect(303, '/');
  limit(`unlock:${site.id}:${req.ip}`, 20, 600);
  const path = page.id === '*' ? '/' : '/' + pathOf(doc, page);
  if (!(await checkPass(String(req.body.password || '').slice(0, 200), lock.pass))) {
    const mk = (p) => makeCtx({ doc, page: p, media: mediaMap(site.id), siteId: site.id, allowCode: config.allowCode });
    return res.status(401).set('Cache-Control', 'no-store').send(gate(mk, doc, page, { origin: siteUrl(site), path, version: VERSION }, 'That password is not right. Check it and try again.'));
  }
  res.cookie('pl_' + (page.id === '*' ? 'site' : page.id), pass(site.id, page.id, lock), { httpOnly: true, sameSite: 'lax', secure: config.scheme === 'https', path: '/', maxAge: 14 * 864e5 });
  res.redirect(303, path);
}

async function submitForm(site, doc, req, res) {
  const asJson = /json/.test(req.headers['content-type'] || '');
  await parse(asJson ? json : form, req, res);
  const b = req.body || {};
  const page = doc.pages.find((p) => (p.kind === 'page' || p.kind === 'item') && p.id === b.page);
  const s = allSections(page).find((x) => x.id === b.section && x.type === 'contact');
  const done = () => (asJson ? res.json({ ok: true }) : res.send(notice('Message sent', s?.done || '')));
  if (!s) throw new Err(400, 'This form has changed. Reload the page and try again.');
  limit(`form:${site.id}:${req.ip}`, 6, 600, 'You have sent several messages. Wait a few minutes before sending another.');
  limit(`form:${site.id}`, 200, 3600, 'This form is busy. Try again later.');
  if (b.website || (asJson && +b.t < 1200)) return done(); // Filled by a script.
  const data = [];
  let reply;
  s.fields.forEach((f, i) => {
    if (f.kind === 'title') return;
    const v = (f.kind === 'hidden' ? f.value : String(b['f' + i] ?? '')).trim().slice(0, 5000);
    if (f.required && !v) throw new Err(400, `Fill in ${f.label || 'every required field'}.`);
    if (v && f.kind === 'email') { if (!isEmail(v)) throw new Err(400, 'Enter a valid email address.'); reply ??= v; }
    if (v) data.push({ label: f.label, value: v, ...(f.kind === 'hidden' ? { hidden: 1 } : {}) });
  });
  if (!data.some((d) => !d.hidden)) throw new Err(400, 'Write something before sending.');
  run('INSERT INTO messages(site_id,page,data,created) VALUES(?,?,?,?)', site.id, page.title, JSON.stringify(data), Date.now());
  const owner = one('SELECT email FROM users WHERE id=?', site.user_id);
  mail({ to: owner.email, replyTo: reply, subject: `New message from ${doc.title.replace(/[\r\n]/g, ' ')}`, text: data.map((d) => `${d.label}: ${d.value}`).join('\n\n') + `\n\nSent from the ${page.title} page of ${siteUrl(site)}` });
  done();
}

