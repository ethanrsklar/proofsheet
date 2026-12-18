// Visitor accounts on published sites. Separate from the accounts of people who build sites.
import { config } from './config.js';
import { one, all, run } from './db.js';
import { Err, bad, newId, token, sha, limit, clearLimit, hashPass, checkPass, cookies, isEmail } from './lib.js';
import { mail, canMail } from './mail.js';
import { siteUrl } from './domains.js';
import { makeOrder, payByCard, secret, stripe } from './shop.js';
import { esc, money, minor, fmtDate } from '../shared/util.js';

const C = config.scheme === 'https' ? '__Host-pm' : 'pm', OPT = { httpOnly: true, sameSite: 'lax', secure: config.scheme === 'https', path: '/' };
export function personOf(site, req) { const t = cookies(req)[C]; return t ? one("SELECT p.* FROM psessions s JOIN people p ON p.id=s.person_id WHERE s.hash=? AND s.kind='login' AND s.expires>? AND p.site_id=? AND p.status<>'blocked'", sha(t), Date.now(), site.id) || null : null; }
export const canSee = (doc, person, access) => access === 'public' || (!!doc.members.on && person?.status === 'active' && (access === 'members' || person.plan === access));
const start = (res, id) => { const t = token(); run("INSERT INTO psessions VALUES(?,?,'login',?)", sha(t), id, Date.now() + 30 * 864e5); res.cookie(C, t, { ...OPT, maxAge: 30 * 864e5 }); };
const check = (p) => { if (typeof p !== 'string' || p.length < 10 || p.length > 200) bad('Use a password with 10 to 200 characters.'); };
const back = (s) => (/^\/(?![/\\])[\w\-./?=&%]*$/.test(s || '') ? s : '/account');
const per = { month: ' a month', year: ' a year', once: '' };
const label = (doc, p) => `${p.name}${p.price > 0 ? `, ${money(minor(p.price, doc.store.currency), doc.store.currency, doc.lang)}${per[p.every]}` : ', free'}`;
const form = (act, inner, btn, extra = '') => `<form class="cf" method="post" action="/_ps/member">${`<input type="hidden" name="act" value="${act}">`}${extra}${inner}<div class="fd"><button class="btn">${btn}</button></div></form>`;
const inp = (id, l, at) => `<div class="fd"><label for="${id}">${l}</label><input id="${id}" ${at}></div>`;
const hid = (n, v) => (v ? `<input type="hidden" name="${n}" value="${esc(v)}">` : '');
const wrap = (b) => `<section class="s pt-l pb-l"><div class="in">${b}</div></section>`;
const note = (m) => (m ? `<p class="fmsg" role="alert">${esc(m)}</p>` : '');

// What visitors see in place of a page they cannot open.
export function wall(doc, person, access, path, excerpt, title) {
  const plan = doc.members.plans.find((p) => p.id === access);
  const why = !doc.members.on ? 'This page is not open to the public.' : person?.status === 'pending' ? 'Your account is waiting to be approved.' : plan ? `This is for members on the ${plan.name} plan.` : 'This is for members.';
  return `<section class="s"><div class="gate"><h1 class="h2">${esc(title)}</h1>${excerpt ? `<p class="lead">${esc(excerpt)}</p>` : ''}<p>${esc(why)}</p>${!doc.members.on || person?.status === 'pending' ? '' : `<div class="btns"><a class="btn" href="/account?${plan ? `plan=${plan.id}&amp;` : ''}to=${encodeURIComponent(path)}">${person ? 'See plans' : 'Join or log in'}</a></div>`}</div></section>`;
}
export function accountPage(site, doc, person, q, msg) {
  const plan = doc.members.plans.find((p) => p.id === q.plan && !p.off), to = q.to ? back(q.to) : '';
  if (q.reset) return wrap(`<h1 class="h2">Choose a new password</h1>${note(msg)}${form('reset', inp('p', 'New password', 'name="password" type="password" autocomplete="new-password" minlength="10" required'), 'Save password', hid('token', q.reset))}`);
  if (q.forgot != null) return wrap(`<h1 class="h2">Reset your password</h1>${note(msg)}${canMail ? form('forgot', inp('e', 'Email', 'name="email" type="email" autocomplete="username" required'), 'Send a link') : '<p>This site cannot send email. Contact the owner to get back in.</p>'}<p><a href="/account">Back to log in</a></p>`);
  if (!person) return wrap(`<div class="acct"><h1 class="h2">${plan ? `Join ${esc(plan.name)}` : 'Your account'}</h1>${note(msg)}<div class="tx-aside"><div><h2 class="h3">New here</h2>${doc.members.on ? form('signup', inp('n', 'Name', 'name="name" autocomplete="name" maxlength="80" required') + inp('e1', 'Email', 'name="email" type="email" autocomplete="username" required') + inp('p1', 'Password <small>(10 characters or more)</small>', 'name="password" type="password" autocomplete="new-password" minlength="10" required'), plan?.price > 0 ? 'Create account and pay' : 'Create account', hid('plan', plan?.id) + hid('to', to)) : '<p>New accounts are closed.</p>'}</div><div><h2 class="h3">Welcome back</h2>${form('login', inp('e2', 'Email', 'name="email" type="email" autocomplete="username" required') + inp('p2', 'Password', 'name="password" type="password" autocomplete="current-password" required'), 'Log in', hid('plan', plan?.id) + hid('to', to))}<p><a href="/account?forgot=">I forgot my password</a></p></div></div></div>`);
  const mine = doc.members.plans.find((p) => p.id === person.plan), open = doc.members.plans.filter((p) => !p.off && p.name && p.id !== person.plan), orders = all('SELECT * FROM orders WHERE person_id=? ORDER BY created DESC LIMIT 50', person.id);
  return wrap(`<div class="acct"><div><h1 class="h2">Hello, ${esc(person.name || person.email)}</h1>${note(msg)}${person.status === 'pending' ? '<p>Your account is waiting to be approved.</p>' : ''}${doc.members.welcome ? `<p class="pre">${esc(doc.members.welcome)}</p>` : ''}</div>
${doc.members.plans.length ? `<div><h2 class="h3">Plan</h2><p>${mine ? esc(label(doc, mine)) : 'You are not on a plan.'}</p>${mine ? form('leave', '', person.sub ? 'Cancel renewal' : 'Leave this plan') : ''}${open.length ? form('plan', `<fieldset class="fd set"><legend>${mine ? 'Change to' : 'Choose a plan'}</legend>${open.map((p, i) => `<label><input type="radio" name="plan" value="${p.id}" required${p.id === q.plan || (!plan && !i) ? ' checked' : ''}> ${esc(label(doc, p))}</label>`).join('')}</fieldset>`, 'Continue', hid('to', to)) : ''}</div>` : ''}
${orders.length ? `<div><h2 class="h3">Orders</h2><table>${orders.map((o) => `<tr><td><a href="/order/${o.token}">${o.number}</a></td><td>${esc(fmtDate(o.created, doc.tz, doc.lang))}</td><td>${esc({ pending: 'Unpaid', paid: 'Paid', sent: 'Sent', cancelled: 'Cancelled', refunded: 'Refunded' }[o.status])}</td><td>${esc(money(o.total, o.currency, doc.lang))}</td></tr>`).join('')}</table></div>` : ''}
<div><h2 class="h3">Change password</h2>${form('password', inp('p3', 'Current password', 'name="current" type="password" autocomplete="current-password" required') + inp('p4', 'New password', 'name="password" type="password" autocomplete="new-password" minlength="10" required'), 'Change password')}</div><div>${form('logout', '', 'Log out')}</div></div>`);
}
async function choose(site, doc, person, id) {
  const p = doc.members.plans.find((x) => x.id === id && !x.off); if (!p) bad('That plan is closed.'); if (person.status === 'pending') bad('Your account needs to be approved first.');
  if (!(p.price > 0)) { if (person.sub) bad('Cancel the renewal of your current plan first.'); run("UPDATE people SET plan=?, sub='' WHERE id=?", p.id, person.id); return '/account'; }
  if (person.sub) bad('Cancel the renewal of your current plan first.'); if (!secret(site.id, 'stripe')) throw new Err(400, 'Online payment is not set up yet. Contact the owner.');
  const unit = minor(p.price, doc.store.currency), repeat = p.every === 'once' ? 'once' : p.every, o = makeOrder(site, { kind: 'plan', email: person.email, name: person.name, total: unit, currency: doc.store.currency, method: 'stripe', person_id: person.id, data: { plan: p.id, lines: [{ title: p.name, variant: '', unit, q: 1, sum: unit, kind: 'service', repeat }] } });
  return payByCard(site, o, { items: [{ title: p.name, unit, q: 1, repeat }], repeat: repeat !== 'once', doc });
}
// Returns the address to go to next. Throws Err with a message for the form.
export async function memberAction(site, doc, b, req, res) {
  const email = String(b.email || '').trim().toLowerCase(), me = personOf(site, req), to = back(b.to), key = `member:${site.id}:${req.ip}`;
  switch (b.act) {
    case 'signup': {
      if (!doc.members.on) throw new Err(403, 'New accounts are closed.'); limit(key, 10, 3600); if (!isEmail(email)) bad('Enter a valid email address.'); check(b.password); const pass = await hashPass(b.password), id = newId();
      if (!run('INSERT INTO people(id,site_id,email,name,pass,status,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING', id, site.id, email, String(b.name || '').trim().slice(0, 80), pass, doc.members.approve ? 'pending' : 'active', Date.now()).changes) throw new Err(409, 'There is already an account with that email. Log in instead.');
      start(res, id); if (doc.members.approve) mail({ to: one('SELECT email FROM users WHERE id=?', site.user_id).email, subject: 'Someone is waiting to become a member', text: `${b.name} (${email}) asked to join ${siteUrl(site)}. Approve them under Contacts.` });
      return b.plan && !doc.members.approve ? choose(site, doc, one('SELECT * FROM people WHERE id=?', id), b.plan) : to;
    }
    case 'login': {
      limit(key, 20, 900); limit(`member:${site.id}:${email}`, 10, 900); const p = one('SELECT * FROM people WHERE site_id=? AND email=?', site.id, email); const ok = await checkPass(String(b.password || '').slice(0, 200), p?.pass || 's1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='); if (!p || !ok || p.status === 'blocked') throw new Err(401, 'That email and password do not match.');
      clearLimit(`member:${site.id}:${email}`); start(res, p.id); return b.plan && b.plan !== p.plan ? `/account?plan=${encodeURIComponent(b.plan)}` : to;
    }
    case 'logout': { const t = cookies(req)[C]; if (t) run('DELETE FROM psessions WHERE hash=?', sha(t)); res.clearCookie(C, OPT); return '/'; }
    case 'forgot': { limit(key, 10, 3600); limit(`forgot:${site.id}:${email}`, 3, 3600); const p = one('SELECT * FROM people WHERE site_id=? AND email=?', site.id, email); if (p && canMail) { const t = token(); run("INSERT INTO psessions VALUES(?,?,'reset',?)", sha(t), p.id, Date.now() + 2 * 36e5); mail({ to: p.email, subject: `Reset your password for ${doc.title}`.replace(/[\r\n]/g, ' '), text: `Choose a new password here. The link works for 2 hours.\n\n${siteUrl(site)}/account?reset=${t}` }); } throw new Err(200, 'If there is an account with that email, a link is on its way.'); }
    case 'reset': { limit(key, 20, 3600); check(b.password); const r = one("SELECT s.person_id id FROM psessions s JOIN people p ON p.id=s.person_id WHERE s.hash=? AND s.kind='reset' AND s.expires>? AND p.site_id=?", sha(String(b.token || '')), Date.now(), site.id); if (!r) throw new Err(400, 'That link has ended. Ask for a new one.'); run('UPDATE people SET pass=? WHERE id=?', await hashPass(b.password), r.id); run('DELETE FROM psessions WHERE person_id=?', r.id); start(res, r.id); return '/account'; }
  }
  if (!me) return '/account';
  if (b.act === 'plan') return choose(site, doc, me, b.plan);
  if (b.act === 'leave') { if (me.sub) { await stripe(site.id, 'POST', '/subscriptions/' + encodeURIComponent(me.sub), { cancel_at_period_end: true }); throw new Err(200, 'Your plan will not renew. It stays open until the end of the time you paid for.'); } run("UPDATE people SET plan='' WHERE id=?", me.id); return '/account'; }
  if (b.act === 'password') { limit('mpw:' + me.id, 10, 900); if (!(await checkPass(String(b.current || '').slice(0, 200), me.pass))) bad('Your current password is not right.'); check(b.password); run('UPDATE people SET pass=? WHERE id=?', await hashPass(b.password), me.id); run('DELETE FROM psessions WHERE person_id=?', me.id); start(res, me.id); throw new Err(200, 'Password changed.'); }
  return '/account';
}
