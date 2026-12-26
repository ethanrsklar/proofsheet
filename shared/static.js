// Renders a whole site to plain files with relative links. Used by the HTML export and by GitHub Pages publishing.
import { makeCtx, renderPage } from './render.js';
import { esc, safeUrl, allSections } from './util.js';
import { isLive, accessOf, pathOf, feed, searchIndex } from './collections.js';
import { lockOf, lockScreen, sealText, STAY } from './locks.js';

// pretty (the default): link to folders (/work/) rather than to index.html files. site.js puts index.html back when the
// site is opened from disk, where no web server does it.
// keys: the key for each password the owner has set. A page behind a password goes out encrypted with its key, and the
// page's own script opens it once a visitor enters the password. A page whose password has no key stays out.
export function buildStatic({ doc, media, siteId, locked = new Set(), allowCode = true, appUrl = '', origin = '', pretty = true, keys = {}, version = '' }) {
  // version goes on the site.css and site.js addresses, so browsers fetch fresh copies after an update instead of pairing
  // new pages with an old cached stylesheet.
  const shut = (p) => { const l = lockOf(doc, p); return l && !keys[l.id]; };
  const open = { ...doc, pages: doc.pages.filter((p) => !locked.has('*') && !locked.has(p.id) && !locked.has(p.parent) && !shut(p) && isLive(doc, p) && accessOf(doc, p) === 'public') }; // Plain files cannot check server passwords or members, so those pages stay out.
  open.pages = open.pages.filter((p) => p.kind !== 'folder' || open.pages.some((x) => x.folder === p.id));
  const pages = open.pages.filter((p) => p.kind === 'page' || p.kind === 'item');
  if (!pages.some((p) => p.kind === 'page')) throw new Error('Every page has a password, so there is nothing to export.');
  if (!pages.some((p) => p.id === open.home)) open.home = pages.find((p) => p.kind === 'page').id;
  const files = new Set(['/_ps/site.css', '/_ps/site.js', '/_ps/extras.js']);
  const FILE = '\\/(?:_ps|media)\\/[\\w./-]+';
  const make = (page, up, opts, inner) => {
    const at = (p) => { const x = pathOf(open, p); return pretty ? (x ? `${up}${x}/` : up || './') : `${up}${x ? x + '/' : ''}index.html`; };
    const ctx = makeCtx({ doc: open, page, media, siteId, isStatic: true, allowCode, url: at, appUrl });
    let html = renderPage(ctx, { origin, version, search: up + 'search.json', ...opts, ...(inner ? { main: inner(ctx) } : {}) });
    if (origin) for (const m of html.matchAll(new RegExp(`content="${esc(origin).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(${FILE})"`, 'g'))) files.add(m[1]);
    return html.replace(new RegExp(`(["'(,;]\\s*)(${FILE})`, 'g'), (_, a, u) => { files.add(u); return a + up + u.slice(1); });
  };
  const text = {}, seal = [];
  for (const page of pages) {
    const x = pathOf(open, page), file = x ? `${x}/index.html` : 'index.html', up = '../'.repeat(x ? x.split('/').length : 0), path = x ? `/${x}/` : '/';
    const lock = lockOf(doc, page);
    if (!lock) { text[file] = make(page, up, { path }); continue; }
    // A locked page: its styles and everything in its body are encrypted. In their place goes the password screen.
    const plain = make(page, up, { path });
    const css = (plain.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '', body = (plain.match(/<body[^>]*>([\s\S]*)<\/body>/) || [])[1] || '', ex = (plain.match(/<script src="[^"]*_ps\/extras\.js[^>]*><\/script>/) || [])[0] || '';
    const shell = { ...page, kind: 'page', sections: [], seoTitle: '', seoDesc: '', seoImage: '', head: '', hideIndex: true, hideChrome: !lock.chrome };
    const box = `<script type="application/json" id="ps-sealed">${SEAL}${seal.length}</script>`;
    text[file] = make(shell, up, { path, title: `${page.title} | ${doc.title}`, unlock: lock }, (c) => lockScreen(c, lock)).replace('</body>', box + '</body>');
    seal.push({ file, lock: lock.id, stay: STAY[lock.stay] ?? 864e5, plain: JSON.stringify({ css, body, ex }) });
  }
  // Search, feeds and the sitemap leave out locked pages, so their words stay private.
  const pub = { ...open, pages: open.pages.filter((p) => !lockOf(doc, p)) };
  const full = makeCtx({ doc: pub, media, siteId, isStatic: true, appUrl }); const rel = (p) => { const x = pathOf(open, p); return (x ? x + '/' : '') + (pretty ? '' : 'index.html'); };
  const note = (u) => { const f = String(u).match(/^\/(?:_ps|media)\/[\w./-]+$/); if (f) files.add(u); return u; };
  text['search.json'] = JSON.stringify(searchIndex(full, rel).map((r) => ({ ...r, i: r.i ? note(r.i).slice(1) : '' })));
  // Old addresses become small pages that forward visitors.
  for (const r of doc.redirects) {
    const from = r.from.replace(/^\/+|\/+$/g, ''); if (!/^[\w./-]+$/.test(from) || from.includes('..') || text[`${from}/index.html`]) continue;
    const page = /^page:(\w+)$/.exec(r.to), t = page && pages.find((p) => p.id === page[1]), to = t ? '../'.repeat(from.split('/').length) + rel(t) : safeUrl(r.to.startsWith('/') ? (origin || '') + r.to : r.to); if (!to) continue;
    text[`${from}/index.html`] = `<!doctype html><meta charset="utf-8"><title>Moved</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${esc(to)}"><a href="${esc(to)}">This page has moved</a>`;
  }
  // 404.html in the top folder is what hosts (GitHub Pages, Netlify, Cloudflare, Wasmer and most others) show for a missing
  // address. Its links start from the site's top folder so they work however deep the missing address is. Without a known
  // address (a zip download) the site is taken to be served from the top of its domain, as hosts do with uploaded sites.
  {
    const root = origin ? new URL(origin).pathname.replace(/\/$/, '') + '/' : '/';
    const nf = pages.find((p) => p.id === open.notFound);
    text['404.html'] = nf ? make(nf, root, { path: '/404', status: 404, title: nf.seoTitle || 'Page not found' }) : make(null, root, { status: 404, title: 'Page not found', main: `<section class="s"><div class="gate"><h1 class="h2">Page not found</h1><p><a href="${esc(root)}">Go to the home page</a></p></div></section>` });
  }
  if (origin) {
    const root = new URL(origin).pathname.replace(/\/$/, '') + '/';
    for (const p of pages) if (p.coll === 'blog' && !lockOf(doc, p)) text[`${p.slug}/rss.xml`] = feed(full, p, origin, (x) => { const y = pathOf(open, x); return origin + (y ? `/${y}/` : '/'); });
    const listed = doc.noindex ? [] : pages.filter((p) => !p.hideIndex && !lockOf(doc, p));
    text['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${listed.map((p) => `<url><loc>${esc(origin + (pathOf(open, p) ? `/${pathOf(open, p)}/` : '/'))}</loc></url>`).join('')}</urlset>`;
    text['robots.txt'] = doc.noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`;
  }
  text['.nojekyll'] = ''; // GitHub Pages skips folders that start with an underscore unless this file exists.
  return { text, files: [...files], seal };
}
const SEAL = 'ps-seal:';
// Encrypts the locked pages of a build. Separate from buildStatic because encryption in browsers is asynchronous.
export async function sealStatic(out, keys) {
  for (const [i, j] of (out.seal || []).entries()) {
    const k = keys[j.lock], box = await sealText(j.plain, k);
    const data = JSON.stringify({ l: j.lock, s: k.salt, i: k.iter, t: j.stay, ...box }).replace(/</g, '\\u003c');
    out.text[j.file] = out.text[j.file].replace(SEAL + i + '<', data + '<');
  }
  delete out.seal; return out;
}
// True when a published static site would lose a contact form, because it has nowhere to send messages.
export const usesForm = (doc) => doc.pages.some((p) => isLive(doc, p) && allSections(p, true).some((s) => s.type === 'contact' && !s.email && !/^https:\/\//i.test(s.endpoint)));
