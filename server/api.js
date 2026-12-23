import express from 'express';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { config, COOKIE } from './config.js';
import { one, all, run, tx, setting, setSetting } from './db.js';
import { Err, bad, newId, limit, checkPass, hashPass } from './lib.js';
import { authRoutes, currentUser, publicUser, signupMode, makeReset } from './auth.js';
import { canMail } from './mail.js';
import { receive, listMedia, mediaMap, getMedia, removeMedia, siteDir, dirFor, usage, quota } from './media.js';
import { addDomain, checkDomain, describe, siteUrl } from './domains.js';
import { exportSite } from './export.js';
import { importSite } from './import.js';
import { cleanDoc } from '../shared/render.js';
import { TEMPLATES } from '../shared/templates.js';
import { slugify } from '../shared/util.js';
import { manage, acceptInvite } from './manage.js';
import { keysOf, setKey, dropKey } from './pwlocks.js';

const RESERVED = new Set('www app api admin mail smtp imap pop ftp ns ns1 ns2 sites site help support status blog docs login signup account accounts billing pay secure security static assets cdn media img images proofsheet autodiscover autoconfig webmail test dev staging'.split(' '));
export const api = express.Router();

api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  // A custom header forces a CORS preflight, which this server never approves. Published sites share
  // a parent domain with the app, so SameSite cookies alone would not stop them from posting here.
  if (!['GET', 'HEAD'].includes(req.method)) {
    if (req.headers['x-proofsheet'] !== '1') throw new Err(403, 'Request blocked.');
    if (req.headers.origin && req.headers.origin !== config.baseUrl) throw new Err(403, 'Request blocked.');
  }
  next();
});
api.use(express.json({ limit: '4mb' }));
api.use((req, _, next) => { req.body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}; next(); });

const auth = (req, _, next) => { req.user = currentUser(req); if (!req.user) throw new Err(401, 'Log in to continue.'); next(); };
const admin = (req, res, next) => auth(req, res, () => { if (!req.user.admin) throw new Err(403, 'Only administrators can do that.'); next(); });

api.get('/config', (req, res) => {
  const u = currentUser(req);
  res.json({ user: u && publicUser(u), signups: signupMode(), firstRun: !one('SELECT 1 FROM users LIMIT 1'), canMail, sitesDomain: config.sitesDomain + config.portSuffix, scheme: config.scheme, maxUploadMb: config.maxUploadMb, allowCode: config.allowCode, operator: config.contact });
});
authRoutes(api, auth);

/* ---------- sites ---------- */
const own = (req, _, next) => {
  req.site = one('SELECT * FROM sites WHERE id=?', req.params.id); req.role = req.site && (req.site.user_id === req.user.id ? 'owner' : one('SELECT role FROM team WHERE site_id=? AND user_id=?', req.site.id, req.user.id)?.role);
  if (!req.role) throw new Err(404, 'That site does not exist.'); req.owner = req.role === 'owner' ? req.user : one('SELECT * FROM users WHERE id=?', req.site.user_id); next();
};
// What each part of the API needs. Anything not listed is for the owner and administrators.
const EDIT = new Set(['draft', 'media', 'publish', 'versions', 'locks', 'pw', 'comments', 'messages', 'views']), SELL = new Set(['orders', 'stock', 'gifts', 'bookings', 'contacts', 'people', 'campaigns', 'waitlist']), BOTH = new Set(['', 'messages', 'views']);
const gateRole = (req, _, next) => {
  const a = req.path.split('/')[1] || '', r = req.role, read = req.method === 'GET';
  if (r === 'owner' || (r === 'admin' && !(a === '' && req.method === 'DELETE') && a !== 'duplicate')) return next();
  if ((BOTH.has(a) && read) || (r === 'editor' && EDIT.has(a)) || (r === 'seller' && (SELL.has(a) || (a === 'media' && read)))) return next();
  throw new Err(403, 'Your role on this site does not include that.');
};
const card = (s, withDoc) => ({
  id: s.id, name: s.name, slug: s.slug, rev: s.rev, url: siteUrl(s), published: !!s.published, publishedAt: s.published_at, dirty: s.rev !== s.published_rev, suspended: !!s.suspended, updated: s.updated, from: s.origin || s.id,
  unread: one('SELECT count(*) n FROM messages WHERE site_id=? AND read=0', s.id).n, pinned: !!s.pinned, tags: tagList(s.tags), ...(withDoc ? { doc: cleanDoc(JSON.parse(s.draft)), media: mediaMap(s.id) } : {})
});
const fresh = (id) => one('SELECT * FROM sites WHERE id=?', id);
// Labels for sorting sites on the dashboard: up to 10, each short, no repeats.
function tagList(v) { let l = v; if (typeof l === 'string') { try { l = JSON.parse(l); } catch { l = []; } } return [...new Set((Array.isArray(l) ? l : []).map((t) => String(t).replace(/\s+/g, ' ').trim().slice(0, 24)).filter(Boolean))].slice(0, 10); }
function freeSlug(want) {
  let base = slugify(want).slice(0, 50) || 'site';
  if (base.length < 3) base = 'site-' + base;
  if (RESERVED.has(base)) base += '-site';
  let s = base;
  while (one('SELECT 1 FROM sites WHERE slug=?', s)) s = `${base}-${newId(4)}`;
  return s;
}
function checkSlug(v, id) {
  const s = String(v || '').trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{1,48})[a-z0-9]$/.test(s) || s.includes('--')) bad('Use 3 to 50 letters, numbers or single hyphens.');
  if (RESERVED.has(s)) bad('That address is reserved. Choose another.');
  if (one('SELECT 1 FROM sites WHERE slug=? AND id<>?', s, id)) throw new Err(409, 'That address is taken. Choose another.');
  return s;
}
const roomForSite = (u) => { if (!u.admin && one('SELECT count(*) n FROM sites WHERE user_id=?', u.id).n >= config.maxSites) bad(`Your account can have up to ${config.maxSites} sites.`); };

api.get('/sites', auth, (req, res) => res.json({ sites: all('SELECT s.*, t.role FROM sites s LEFT JOIN team t ON t.site_id=s.id AND t.user_id=? WHERE s.user_id=? OR t.role IS NOT NULL ORDER BY s.updated DESC', req.user.id, req.user.id).map((s) => ({ ...card(s, true), role: s.user_id === req.user.id ? 'owner' : s.role })), usage: usage(req.user.id), quota: quota(req.user) }));
api.post('/sites', auth, (req, res) => {
  roomForSite(req.user);
  const t = TEMPLATES.find((x) => x.id === req.body.template) || TEMPLATES.at(-1);
  const name = String(req.body.name || '').trim().slice(0, 80) || 'My portfolio';
  const doc = cleanDoc({ ...structuredClone(t.doc), title: name, ...(req.body.tz ? { tz: req.body.tz } : {}) });
  const id = newId(), now = Date.now();
  run('INSERT INTO sites(id,user_id,name,slug,draft,created,updated) VALUES(?,?,?,?,?,?,?)', id, req.user.id, name, freeSlug(name), JSON.stringify(doc), now, now);
  res.json({ site: card(fresh(id), true) });
});
// The body is the zip itself. With ?into=, it updates one of your own sites instead of adding one.
api.post('/import', auth, async (req, res) => {
  limit('import:' + req.user.id, 20, 3600); const into = String(req.query.into || ''); const target = into && one('SELECT * FROM sites WHERE id=? AND user_id=?', into, req.user.id);
  if (into && !target) throw new Err(404, 'That site does not exist.'); if (!into) roomForSite(req.user);
  const r = await importSite(req, req.user, { target, makeSlug: freeSlug }); res.json({ ...r, site: card(fresh(r.id)) });
});
const S = express.Router({ mergeParams: true });
api.use('/sites/:id', auth, own, gateRole, S);
manage(S);
api.post('/invites/:t', auth, (req, res) => res.json(acceptInvite(req.params.t, req.user)));
S.get('/', (req, res) => res.json({ site: { ...card(req.site, true), role: req.role }, keyed: Object.keys(keysOf(req.site.id)), locks: all('SELECT page_id FROM locks WHERE site_id=?', req.site.id).map((l) => l.page_id), usage: usage(req.owner.id), quota: quota(req.owner) }));
S.put('/draft', (req, res) => {
  if (req.body.rev !== req.site.rev && !req.body.force) throw new Err(409, 'This site was changed in another window.', { conflict: true });
  const doc = JSON.stringify(cleanDoc(req.body.doc));
  if (doc.length > 3e6) throw new Err(413, 'This site has too much text to save. Split it into two sites.');
  run('UPDATE sites SET draft=?, rev=rev+1, updated=? WHERE id=?', doc, Date.now(), req.site.id);
  res.json({ rev: req.site.rev + 1 });
});
S.patch('/', (req, res) => {
  const { name, slug, pinned, tags } = req.body;
  if (pinned != null) run('UPDATE sites SET pinned=? WHERE id=?', pinned ? 1 : 0, req.site.id);
  if (tags != null) run('UPDATE sites SET tags=? WHERE id=?', JSON.stringify(tagList(tags)), req.site.id);
  if (slug != null) run('UPDATE sites SET slug=? WHERE id=?', checkSlug(slug, req.site.id), req.site.id);
  if (name != null) run('UPDATE sites SET name=? WHERE id=?', String(name).trim().slice(0, 80) || 'Untitled', req.site.id);
  res.json({ site: card(fresh(req.site.id)) });
});
S.post('/publish', (req, res) => {
  if (req.site.suspended) throw new Err(403, 'This site is suspended, so it cannot be published.');
  tx(() => {
    run('UPDATE sites SET published=draft, published_at=?, published_rev=rev WHERE id=?', Date.now(), req.site.id);
    run('INSERT INTO versions(site_id,doc,created) VALUES(?,?,?)', req.site.id, req.site.draft, Date.now());
    run('DELETE FROM versions WHERE site_id=? AND id NOT IN (SELECT id FROM versions WHERE site_id=? ORDER BY id DESC LIMIT 30)', req.site.id, req.site.id);
  });
  res.json({ site: card(fresh(req.site.id)) });
});
S.post('/unpublish', (req, res) => { run('UPDATE sites SET published=NULL, published_rev=NULL WHERE id=?', req.site.id); res.json({ site: card(fresh(req.site.id)) }); });
S.get('/versions', (req, res) => res.json({ versions: all('SELECT id, created, note FROM versions WHERE site_id=? ORDER BY id DESC', req.site.id) }));
S.post('/versions/:v/restore', (req, res) => {
  const v = one('SELECT doc FROM versions WHERE site_id=? AND id=?', req.site.id, +req.params.v);
  if (!v) throw new Err(404, 'That version no longer exists.');
  run('UPDATE sites SET draft=?, rev=rev+1, updated=? WHERE id=?', v.doc, Date.now(), req.site.id);
  res.json({ site: card(fresh(req.site.id), true) });
});
S.post('/duplicate', async (req, res) => {
  roomForSite(req.user);
  const size = one('SELECT coalesce(sum(bytes),0) b FROM media WHERE site_id=?', req.site.id).b;
  if (usage(req.user.id) + size > quota(req.user)) throw new Err(413, 'You do not have enough storage for a copy of this site.');
  const id = newId(), now = Date.now(), name = (req.site.name + ' copy').slice(0, 80);
  await fsp.cp(siteDir(req.site.id), siteDir(id), { recursive: true }).catch((e) => { if (e.code !== 'ENOENT') throw e; });
  tx(() => {
    run('INSERT INTO sites(id,user_id,name,slug,draft,created,updated) VALUES(?,?,?,?,?,?,?)', id, req.user.id, name, freeSlug(name), req.site.draft, now, now);
    run('INSERT INTO media SELECT ?,id,kind,name,ext,mime,bytes,w,h,widths,color,alt,created FROM media WHERE site_id=?', id, req.site.id);
    run('INSERT INTO locks SELECT ?,page_id,pass FROM locks WHERE site_id=?', id, req.site.id);
    run("INSERT INTO secrets SELECT ?,key,value FROM secrets WHERE site_id=? AND key LIKE 'lock:%'", id, req.site.id);
  });
  res.json({ site: card(fresh(id), true) });
});
const drop = async (id) => { run('DELETE FROM sites WHERE id=?', id); await fsp.rm(siteDir(id), { recursive: true, force: true }); };
S.delete('/', async (req, res) => { await drop(req.site.id); res.json({ ok: true }); });
S.get('/export', async (req, res) => { limit('export:' + req.user.id, 10, 3600); await exportSite(req.site, JSON.parse(req.site.draft), res); });
// Passwords shared by groups of pages. Only a key made from each is kept, never the password.
S.put('/pw/:lock', async (req, res) => {
  const id = String(req.params.lock), p = String(req.body.password || ''); if (!/^\w{4,20}$/.test(id)) bad('That password could not be saved.');
  if (p.length < 4 || p.length > 100) bad('Use 4 to 100 characters.'); await setKey(req.site.id, id, p); res.json({ keyed: Object.keys(keysOf(req.site.id)) });
});
S.delete('/pw/:lock', (req, res) => { dropKey(req.site.id, String(req.params.lock)); res.json({ keyed: Object.keys(keysOf(req.site.id)) }); });
S.put('/locks/:page', async (req, res) => {
  const page = String(req.params.page);
  if (page !== '*' && !JSON.parse(req.site.draft).pages.some((p) => p.id === page)) throw new Err(404, 'Save the page first, then add a password.');
  const p = String(req.body.password || '');
  if (!p) run('DELETE FROM locks WHERE site_id=? AND page_id=?', req.site.id, page);
  else { if (p.length < 4 || p.length > 100) bad('Use 4 to 100 characters.'); run('INSERT INTO locks VALUES(?,?,?) ON CONFLICT DO UPDATE SET pass=excluded.pass', req.site.id, page, await hashPass(p)); }
  res.json({ locks: all('SELECT page_id FROM locks WHERE site_id=?', req.site.id).map((l) => l.page_id) });
});

/* ---------- media ---------- */
S.get('/media', (req, res) => res.json({ media: listMedia(req.site.id), usage: usage(req.owner.id), quota: quota(req.owner) }));
S.post('/media', async (req, res) => { const m = await receive(req, req.owner, req.site); res.json({ media: m, usage: usage(req.owner.id) }); });
S.patch('/media/:m', (req, res) => {
  run('UPDATE media SET alt=coalesce(?,alt), name=coalesce(?,name) WHERE site_id=? AND id=?', req.body.alt == null ? null : String(req.body.alt).slice(0, 500), req.body.name ? String(req.body.name).slice(0, 200) : null, req.site.id, req.params.m);
  res.json({ media: getMedia(req.site.id, req.params.m) });
});
S.delete('/media/:m', async (req, res) => { await removeMedia(req.site.id, String(req.params.m)); res.json({ usage: usage(req.owner.id) }); });
S.get('/media/:m/original', (req, res) => {
  const m = getMedia(req.site.id, req.params.m);
  if (!m) throw new Err(404, 'That file no longer exists.');
  res.download(path.join(dirFor(req.site.id, m.id), m.widths.length ? `original.${m.ext}` : `file.${m.ext}`), m.name);
});

/* ---------- domains ---------- */
const domains = async (id) => Promise.all(all('SELECT * FROM domains WHERE site_id=? ORDER BY created', id).map(describe));
S.get('/domains', async (req, res) => res.json({ domains: await domains(req.site.id) }));
S.post('/domains', async (req, res) => { const d = addDomain(req.site.id, req.body.domain); res.json({ domain: await describe(d), domains: await domains(req.site.id) }); });
const dom = (req) => one('SELECT * FROM domains WHERE id=? AND site_id=?', req.params.d, req.site.id) || (() => { throw new Err(404, 'That domain was removed.'); })();
S.post('/domains/:d/check', async (req, res) => { limit('dns:' + req.user.id, 60, 600, 'You have checked many times in a row. Wait a few minutes.'); const r = await checkDomain(dom(req), { manual: true }); res.json({ result: r, domains: await domains(req.site.id) }); });
S.post('/domains/:d/primary', async (req, res) => {
  const d = dom(req);
  if (!d.verified) bad('Verify this domain first.');
  tx(() => { run('UPDATE domains SET is_primary=0 WHERE site_id=?', req.site.id); if (req.body.on !== false) run('UPDATE domains SET is_primary=1 WHERE id=?', d.id); });
  res.json({ domains: await domains(req.site.id) });
});
S.delete('/domains/:d', async (req, res) => { run('DELETE FROM domains WHERE id=?', dom(req).id); res.json({ domains: await domains(req.site.id) }); });

/* ---------- inbox and visits ---------- */
S.get('/messages', (req, res) => res.json({ messages: all('SELECT * FROM messages WHERE site_id=? ORDER BY id DESC LIMIT 500', req.site.id).map((m) => ({ ...m, data: JSON.parse(m.data) })) }));
S.patch('/messages/:m', (req, res) => { run('UPDATE messages SET read=? WHERE id=? AND site_id=?', req.body.read ? 1 : 0, +req.params.m, req.site.id); res.json({ ok: true }); });
S.delete('/messages/:m', (req, res) => { run('DELETE FROM messages WHERE id=? AND site_id=?', +req.params.m, req.site.id); res.json({ ok: true }); });
S.get('/views', (req, res) => {
  const from = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
  res.json({ from, days: all('SELECT day, sum(n) n FROM views WHERE site_id=? AND day>=? GROUP BY day ORDER BY day', req.site.id, from), pages: all('SELECT path, sum(n) n FROM views WHERE site_id=? AND day>=? GROUP BY path ORDER BY n DESC LIMIT 20', req.site.id, from), facts: all("SELECT kind, key, sum(n) n FROM facts WHERE site_id=? AND day>=? AND kind<>'mail' GROUP BY kind, key ORDER BY n DESC LIMIT 100", req.site.id, from) });
});

/* ---------- account ---------- */
api.delete('/me', auth, async (req, res) => {
  limit('pw:' + req.user.id, 10, 900);
  if (!(await checkPass(req.body.password || '', req.user.pass))) bad('Your password is not right.');
  if (req.user.admin && one('SELECT count(*) n FROM users WHERE admin=1').n === 1 && one('SELECT count(*) n FROM users').n > 1) bad('You are the only administrator. Make someone else an administrator first.');
  for (const s of all('SELECT id FROM sites WHERE user_id=?', req.user.id)) await drop(s.id);
  run('DELETE FROM users WHERE id=?', req.user.id);
  res.clearCookie(COOKIE, { path: '/', httpOnly: true, sameSite: 'lax', secure: config.scheme === 'https' });
  res.json({ ok: true });
});
api.post('/report', (req, res) => {
  limit('report:' + req.ip, 10, 3600);
  const url = String(req.body.url || '').slice(0, 500), reason = String(req.body.reason || '').slice(0, 3000);
  if (!url || !reason) bad('Enter the address of the site and what is wrong with it.');
  run('INSERT INTO reports(url,reason,contact,created) VALUES(?,?,?,?)', url, reason, String(req.body.contact || '').slice(0, 200), Date.now());
  res.json({ ok: true });
});

/* ---------- administration ---------- */
const A = express.Router();
api.use('/admin', admin, A);
A.get('/', (req, res) => res.json({
  signups: signupMode(), quotaMb: config.quotaMb, canMail,
  users: all('SELECT u.id,u.email,u.name,u.admin,u.suspended,u.quota_mb,u.created,(SELECT count(*) FROM sites WHERE user_id=u.id) sites,(SELECT coalesce(sum(bytes),0) FROM media m JOIN sites s ON s.id=m.site_id WHERE s.user_id=u.id) bytes FROM users u ORDER BY u.created DESC LIMIT 2000'),
  sites: all('SELECT s.*, u.email FROM sites s JOIN users u ON u.id=s.user_id ORDER BY s.updated DESC LIMIT 2000').map((s) => ({ id: s.id, name: s.name, email: s.email, url: siteUrl(s), published: !!s.published, suspended: !!s.suspended })),
  invites: all('SELECT i.code,i.note,i.used,i.created,u.email usedBy FROM invites i LEFT JOIN users u ON u.id=i.used_by ORDER BY i.created DESC LIMIT 200'),
  reports: all('SELECT * FROM reports WHERE closed=0 ORDER BY id DESC LIMIT 200')
}));
A.patch('/settings', (req, res) => { if (!['open', 'invite', 'closed'].includes(req.body.signups)) bad('Choose who can sign up.'); setSetting('signups', req.body.signups); res.json({ ok: true }); });
A.post('/invites', (req, res) => { const code = newId(12); run('INSERT INTO invites(code,note,created) VALUES(?,?,?)', code, String(req.body.note || '').slice(0, 200), Date.now()); res.json({ code }); });
A.delete('/invites/:c', (req, res) => { run('DELETE FROM invites WHERE code=? AND used IS NULL', req.params.c); res.json({ ok: true }); });
A.patch('/users/:u', (req, res) => {
  const u = one('SELECT * FROM users WHERE id=?', req.params.u);
  if (!u) throw new Err(404, 'That account does not exist.');
  const { suspended, admin: adm, quotaMb } = req.body;
  if (u.id === req.user.id && (suspended != null || adm != null)) bad('You cannot change this on your own account.');
  if (suspended != null) { run('UPDATE users SET suspended=? WHERE id=?', suspended ? 1 : 0, u.id); if (suspended) run('DELETE FROM sessions WHERE user_id=?', u.id); run('UPDATE sites SET suspended=? WHERE user_id=?', suspended ? 1 : 0, u.id); }
  if (adm != null) run('UPDATE users SET admin=? WHERE id=?', adm ? 1 : 0, u.id);
  if (quotaMb !== undefined) run('UPDATE users SET quota_mb=? WHERE id=?', quotaMb === null || quotaMb === '' ? null : Math.max(0, Math.floor(+quotaMb) || 0), u.id);
  res.json({ ok: true });
});
A.post('/users/:u/reset', async (req, res) => { if (!one('SELECT 1 FROM users WHERE id=?', req.params.u)) throw new Err(404, 'That account does not exist.'); res.json({ url: await makeReset(req.params.u, 48) }); });
A.delete('/users/:u', async (req, res) => {
  if (req.params.u === req.user.id) bad('Delete your own account from the account page.');
  for (const s of all('SELECT id FROM sites WHERE user_id=?', req.params.u)) await drop(s.id);
  run('DELETE FROM users WHERE id=?', req.params.u); res.json({ ok: true });
});
A.patch('/sites/:s', (req, res) => { run('UPDATE sites SET suspended=? WHERE id=?', req.body.suspended ? 1 : 0, req.params.s); res.json({ ok: true }); });
A.patch('/reports/:r', (req, res) => { run('UPDATE reports SET closed=1 WHERE id=?', +req.params.r); res.json({ ok: true }); });
api.use((req, res) => res.status(404).json({ error: 'Not found.' }));
