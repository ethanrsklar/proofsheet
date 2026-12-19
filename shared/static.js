// Renders a whole site to plain files with relative links. Used by the HTML export and by GitHub Pages publishing.
import { makeCtx, renderPage } from './render.js';
import { esc, safeUrl, allSections } from './util.js';
import { isLive, accessOf, pathOf, feed, searchIndex } from './collections.js';

// pretty: link to folders (web hosts) rather than to index.html files (which also open from disk).
export function buildStatic({ doc, media, siteId, locked = new Set(), allowCode = true, appUrl = '', origin = '', pretty = false }) {
  const open = { ...doc, pages: doc.pages.filter((p) => !locked.has('*') && !locked.has(p.id) && !locked.has(p.parent) && isLive(doc, p) && accessOf(doc, p) === 'public') }; // Plain files cannot check passwords or members, so those pages stay out.
  open.pages = open.pages.filter((p) => p.kind !== 'folder' || open.pages.some((x) => x.folder === p.id));
  const pages = open.pages.filter((p) => p.kind === 'page' || p.kind === 'item');
  if (!pages.some((p) => p.kind === 'page')) throw new Error('Every page has a password, so there is nothing to export.');
  if (!pages.some((p) => p.id === open.home)) open.home = pages.find((p) => p.kind === 'page').id;
  const files = new Set(['/_ps/site.css', '/_ps/site.js', '/_ps/extras.js']);
  const FILE = '\\/(?:_ps|media)\\/[\\w./-]+';
  const make = (page, up, opts) => {
    const at = (p) => { const x = pathOf(open, p); return pretty ? (x ? `${up}${x}/` : up || './') : `${up}${x ? x + '/' : ''}index.html`; };
    const ctx = makeCtx({ doc: open, page, media, siteId, isStatic: true, allowCode, url: at, appUrl });
    let html = renderPage(ctx, { origin, search: up + 'search.json', ...opts });
    if (origin) for (const m of html.matchAll(new RegExp(`content="${esc(origin).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(${FILE})"`, 'g'))) files.add(m[1]);
    return html.replace(new RegExp(`(["'(,;]\\s*)(${FILE})`, 'g'), (_, a, u) => { files.add(u); return a + up + u.slice(1); });
  };
  const text = {};
  for (const page of pages) {
    const x = pathOf(open, page);
    text[x ? `${x}/index.html` : 'index.html'] = make(page, '../'.repeat(x ? x.split('/').length : 0), { path: x ? `/${x}/` : '/' });
  }
  const full = makeCtx({ doc: open, media, siteId, isStatic: true, appUrl }); const rel = (p) => { const x = pathOf(open, p); return (x ? x + '/' : '') + (pretty ? '' : 'index.html'); };
  const note = (u) => { const f = String(u).match(/^\/(?:_ps|media)\/[\w./-]+$/); if (f) files.add(u); return u; };
  text['search.json'] = JSON.stringify(searchIndex(full, rel).map((r) => ({ ...r, i: r.i ? note(r.i).slice(1) : '' })));
  // Old addresses become small pages that forward visitors.
  for (const r of doc.redirects) {
    const from = r.from.replace(/^\/+|\/+$/g, ''); if (!/^[\w./-]+$/.test(from) || from.includes('..') || text[`${from}/index.html`]) continue;
    const page = /^page:(\w+)$/.exec(r.to), t = page && pages.find((p) => p.id === page[1]), to = t ? '../'.repeat(from.split('/').length) + rel(t) : safeUrl(r.to.startsWith('/') ? (origin || '') + r.to : r.to); if (!to) continue;
    text[`${from}/index.html`] = `<!doctype html><meta charset="utf-8"><title>Moved</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${esc(to)}"><a href="${esc(to)}">This page has moved</a>`;
  }
  if (origin) {
    const root = new URL(origin).pathname.replace(/\/$/, '') + '/';
    const nf = pages.find((p) => p.id === open.notFound);
    text['404.html'] = nf ? make(nf, root, { path: '/404', status: 404, title: nf.seoTitle || 'Page not found' }) : make(null, root, { status: 404, title: 'Page not found', main: `<section class="s"><div class="gate"><h1 class="h2">Page not found</h1><p><a href="${esc(root)}">Go to the home page</a></p></div></section>` });
    for (const p of pages) if (p.coll === 'blog') text[`${p.slug}/rss.xml`] = feed(full, p, origin, (x) => { const y = pathOf(open, x); return origin + (y ? `/${y}/` : '/'); });
    const listed = doc.noindex ? [] : pages.filter((p) => !p.hideIndex);
    text['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${listed.map((p) => `<url><loc>${esc(origin + (pathOf(open, p) ? `/${pathOf(open, p)}/` : '/'))}</loc></url>`).join('')}</urlset>`;
    text['robots.txt'] = doc.noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`;
  }
  text['.nojekyll'] = ''; // GitHub Pages skips folders that start with an underscore unless this file exists.
  return { text, files: [...files] };
}
// True when a published static site would lose a contact form, because it has nowhere to send messages.
export const usesForm = (doc) => doc.pages.some((p) => isLive(doc, p) && allSections(p, true).some((s) => s.type === 'contact' && !s.email && !/^https:\/\//i.test(s.endpoint)));
