// Renders a whole site to plain files with relative links. Used by the HTML export and by GitHub Pages publishing.
import { makeCtx, renderPage } from './render.js';
import { esc } from './util.js';

// pretty: link to folders (web hosts) rather than to index.html files (which also open from disk).
export function buildStatic({ doc, media, siteId, locked = new Set(), allowCode = true, appUrl = '', origin = '', pretty = false }) {
  const open = { ...doc, pages: doc.pages.filter((p) => !locked.has(p.id)) };
  open.pages = open.pages.filter((p) => p.kind !== 'folder' || open.pages.some((x) => x.folder === p.id));
  const pages = open.pages.filter((p) => p.kind === 'page');
  if (!pages.length) throw new Error('Every page has a password, so there is nothing to export.');
  if (!pages.some((p) => p.id === open.home)) open.home = pages[0].id;
  const files = new Set(['/_ps/site.css', '/_ps/site.js']);
  const FILE = '\\/(?:_ps|media)\\/[\\w./-]+';
  const make = (page, up, opts) => {
    const at = (p) => (pretty ? (p.id === open.home ? up || './' : `${up}${p.slug}/`) : p.id === open.home ? `${up}index.html` : `${up}${p.slug}/index.html`);
    const ctx = makeCtx({ doc: open, page, media, siteId, isStatic: true, allowCode, url: at, appUrl });
    let html = renderPage(ctx, { origin, ...opts });
    if (origin) for (const m of html.matchAll(new RegExp(`content="${esc(origin).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(${FILE})"`, 'g'))) files.add(m[1]);
    return html.replace(new RegExp(`(["'(,]\\s*)(${FILE})`, 'g'), (_, a, u) => { files.add(u); return a + up + u.slice(1); });
  };
  const text = {};
  for (const page of pages) {
    const home = page.id === open.home;
    text[home ? 'index.html' : `${page.slug}/index.html`] = make(page, home ? '' : '../', { path: home ? '/' : `/${page.slug}/` });
  }
  if (origin) {
    const root = new URL(origin).pathname.replace(/\/$/, '') + '/';
    text['404.html'] = make(null, root, { status: 404, title: 'Page not found', main: `<section class="s"><div class="gate"><h1 class="h2">Page not found</h1><p><a href="${esc(root)}">Go to the home page</a></p></div></section>` });
    const listed = doc.noindex ? [] : pages.filter((p) => !p.hideIndex);
    text['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${listed.map((p) => `<url><loc>${esc(origin + (p.id === open.home ? '/' : `/${p.slug}/`))}</loc></url>`).join('')}</urlset>`;
    text['robots.txt'] = doc.noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`;
  }
  text['.nojekyll'] = ''; // GitHub Pages skips folders that start with an underscore unless this file exists.
  return { text, files: [...files] };
}
// True when a published static site would lose a contact form, because it has nowhere to send messages.
export const usesForm = (doc) => doc.pages.some((p) => p.sections?.some((s) => s.type === 'contact' && !s.hidden && !s.email && !/^https:\/\//i.test(s.endpoint)));
