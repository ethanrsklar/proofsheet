// Serves published sites on their own hostnames.
import express from 'express';
import { config } from './config.js';
import { one, run, all } from './db.js';
import { Err, limit, checkPass, cookies, hmac, same, isEmail } from './lib.js';
import { mail } from './mail.js';
import { mediaMap, serveMedia } from './media.js';
import { primaryDomain, siteUrl } from './domains.js';
import { makeCtx, renderPage } from '../shared/render.js';
import { esc } from '../shared/util.js';

const json = express.json({ limit: '64kb' });
const form = express.urlencoded({ extended: false, limit: '64kb' });
export const notice = (title, text) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;font:17px/1.5 system-ui,sans-serif;background:#e6edf0;color:#1d2f3a;padding:24px"><h1 style="font-size:28px;margin:0 0 8px;font-weight:600">${esc(title)}</h1><p style="margin:0;max-width:34em">${esc(text)}</p></body></html>`;

// Parsed documents, keyed by site and publish time.
const docs = new Map();
function docOf(site) {
  const k = `${site.id}:${site.published_at}:${site.published_rev}`;
  let d = docs.get(site.id);
  if (d?.k !== k) { d = { k, doc: JSON.parse(site.published) }; docs.delete(site.id); docs.set(site.id, d); if (docs.size > 300) docs.delete(docs.keys().next().value); }
  return d.doc;
}
const lockOf = (siteId, pageId) => one('SELECT pass FROM locks WHERE site_id=? AND page_id=?', siteId, pageId);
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
  if (req.path === '/robots.txt') return res.type('text').send(doc.noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  const locked = new Set(all('SELECT page_id FROM locks WHERE site_id=?', site.id).map((l) => l.page_id));
  if (req.path === '/sitemap.xml') {
    const urls = doc.noindex ? [] : doc.pages.filter((p) => p.kind === 'page' && !p.hideIndex && !locked.has(p.id));
    return res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((p) => `<url><loc>${esc(origin + (p.id === doc.home ? '/' : '/' + p.slug))}</loc><lastmod>${new Date(site.published_at).toISOString().slice(0, 10)}</lastmod></url>`).join('')}</urlset>`);
  }
  if (req.path === '/_ps/form' && req.method === 'POST') return submitForm(site, doc, req, res);
  if (req.path === '/_ps/unlock' && req.method === 'POST') return unlock(site, doc, req, res);
  if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).end();

  let slug;
  try { slug = decodeURIComponent(req.path).replace(/^\/+|\/+$/g, '').toLowerCase(); } catch { slug = '\0'; }
  const page = slug === '' ? doc.pages.find((p) => p.id === doc.home) : doc.pages.find((p) => p.kind === 'page' && p.slug === slug);
  if (page && slug && page.id === doc.home) return res.redirect(301, '/');
  const mk = (p) => makeCtx({ doc, page: p, media: mediaMap(site.id), siteId: site.id, allowCode: config.allowCode, appUrl: config.baseUrl });
  const opts = { origin, path: slug ? '/' + slug : '/', version: VERSION };
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'no-cache' });
  if (!page) return res.status(404).send(renderPage(mk(null), { ...opts, status: 404, title: 'Page not found', main: '<section class="s"><div class="gate"><h1 class="h2">Page not found</h1><p><a href="/">Go to the home page</a></p></div></section>' }));
  if (locked.has(page.id)) {
    const lock = lockOf(site.id, page.id);
    res.set('Cache-Control', 'private, no-store');
    if (!same(cookies(req)['pl_' + page.id] || '', pass(site.id, page.id, lock))) return res.status(401).send(gate(mk, doc, page, opts, ''));
  } else if (!BOT.test(req.headers['user-agent'] || 'bot') && req.method === 'GET') {
    run('INSERT INTO views VALUES(?,?,?,1) ON CONFLICT DO UPDATE SET n=n+1', site.id, new Date().toISOString().slice(0, 10), opts.path);
  }
  res.send(renderPage(mk(page), opts));
}
export let VERSION = '';
export const setVersion = (v) => { VERSION = v; };

function gate(mk, doc, page, opts, msg) {
  // The page's own sections are left out so titles, text and images stay private.
  const shell = { ...page, sections: [], seoDesc: '', seoImage: '' };
  const ctx = mk(shell);
  return renderPage({ ...ctx, doc: { ...doc, head: '' } }, { ...opts, status: 401, title: page.title, main: `<section class="s"><div class="gate"><h1 class="h2">${esc(page.title)}</h1><p>Enter the password to see this page.</p><form method="post" action="/_ps/unlock"><input type="hidden" name="page" value="${esc(page.id)}"><input type="password" name="password" aria-label="Password" required autofocus><button class="btn">Open</button></form><p class="fmsg" role="alert">${esc(msg)}</p></div></section>` });
}
const parse = (mw, req, res) => new Promise((r, j) => mw(req, res, (e) => (e ? j(new Err(400, 'That could not be read.')) : r())));

async function unlock(site, doc, req, res) {
  await parse(form, req, res);
  const page = doc.pages.find((p) => p.kind === 'page' && p.id === req.body?.page);
  const lock = page && lockOf(site.id, page.id);
  if (!lock) return res.redirect(303, '/');
  limit(`unlock:${site.id}:${req.ip}`, 20, 600);
  const path = page.id === doc.home ? '/' : '/' + page.slug;
  if (!(await checkPass(String(req.body.password || '').slice(0, 200), lock.pass))) {
    const mk = (p) => makeCtx({ doc, page: p, media: mediaMap(site.id), siteId: site.id, allowCode: config.allowCode });
    return res.status(401).set('Cache-Control', 'no-store').send(gate(mk, doc, page, { origin: siteUrl(site), path, version: VERSION }, 'That password is not right. Check it and try again.'));
  }
  res.cookie('pl_' + page.id, pass(site.id, page.id, lock), { httpOnly: true, sameSite: 'lax', secure: config.scheme === 'https', path: '/', maxAge: 14 * 864e5 });
  res.redirect(303, path);
}

async function submitForm(site, doc, req, res) {
  const asJson = /json/.test(req.headers['content-type'] || '');
  await parse(asJson ? json : form, req, res);
  const b = req.body || {};
  const page = doc.pages.find((p) => p.kind === 'page' && p.id === b.page);
  const s = page?.sections.find((x) => x.id === b.section && x.type === 'contact');
  const done = () => (asJson ? res.json({ ok: true }) : res.send(notice('Message sent', s?.done || '')));
  if (!s) throw new Err(400, 'This form has changed. Reload the page and try again.');
  limit(`form:${site.id}:${req.ip}`, 6, 600, 'You have sent several messages. Wait a few minutes before sending another.');
  limit(`form:${site.id}`, 200, 3600, 'This form is busy. Try again later.');
  if (b.website || (asJson && +b.t < 1200)) return done(); // Filled by a script.
  const data = [];
  let reply;
  s.fields.forEach((f, i) => {
    const v = String(b['f' + i] ?? '').trim().slice(0, 5000);
    if (f.required && !v) throw new Err(400, `Fill in ${f.label || 'every required field'}.`);
    if (v && f.kind === 'email') { if (!isEmail(v)) throw new Err(400, 'Enter a valid email address.'); reply ??= v; }
    if (v) data.push({ label: f.label, value: v });
  });
  if (!data.length) throw new Err(400, 'Write something before sending.');
  run('INSERT INTO messages(site_id,page,data,created) VALUES(?,?,?,?)', site.id, page.title, JSON.stringify(data), Date.now());
  const owner = one('SELECT email FROM users WHERE id=?', site.user_id);
  mail({ to: owner.email, replyTo: reply, subject: `New message from ${doc.title.replace(/[\r\n]/g, ' ')}`, text: data.map((d) => `${d.label}: ${d.value}`).join('\n\n') + `\n\nSent from the ${page.title} page of ${siteUrl(site)}` });
  done();
}

