// Exports a published or draft site as a folder of plain HTML that works on any host.
import fsp from 'node:fs/promises';
import path from 'node:path';
import { ROOT, config } from './config.js';
import { all } from './db.js';
import { mediaMap, dirFor, usage } from './media.js';
import { Err } from './lib.js';
import { Zip } from './zip.js';
import { makeCtx, renderPage } from '../shared/render.js';

export async function exportSite(site, doc, res) {
  if (usage(site.user_id) > 3.8e9) throw new Err(413, 'This site is too large to export as one file. Remove large videos first.');
  const media = mediaMap(site.id);
  const locked = new Set(all('SELECT page_id FROM locks WHERE site_id=?', site.id).map((l) => l.page_id));
  const open = { ...doc, pages: doc.pages.filter((p) => !locked.has(p.id)) };
  const pages = open.pages.filter((p) => p.kind === 'page');
  if (!pages.length) throw new Err(400, 'Every page has a password, so there is nothing to export.');
  if (!pages.some((p) => p.id === open.home)) open.home = pages[0].id;
  const files = new Set(['/_ps/site.css', '/_ps/site.js']);
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${site.slug}.zip"` });
  const zip = new Zip(res);
  for (const page of pages) {
    const home = page.id === open.home, up = home ? '' : '../';
    const url = (p) => (p.id === open.home ? up + 'index.html' : `${up}${p.slug}/index.html`);
    const ctx = makeCtx({ doc: open, page, media, siteId: site.id, isStatic: true, allowCode: config.allowCode, url, appUrl: config.baseUrl });
    const html = renderPage(ctx).replace(/(["'(,]\s*)(\/(?:_ps|media)\/[\w./-]+)/g, (_, a, u) => { files.add(u); return a + up + u.slice(1); });
    await zip.add(home ? 'index.html' : `${page.slug}/index.html`, html);
  }
  for (const f of files) {
    const m = f.match(/^\/media\/(\w+)\/(\w+)\/([\w.]+)$/);
    const src = m ? path.join(dirFor(site.id, m[2]), m[3]) : assetPath(f);
    if (!src || (m && m[1] !== site.id)) continue;
    const data = await fsp.readFile(src).catch(() => null);
    if (data) await zip.add(f.slice(1), data);
  }
  await zip.add('proofsheet-site.json', JSON.stringify(doc, null, 2));
  await zip.add('README.txt', 'Upload everything in this folder to any web host, or open index.html to look at it offline.\nContact forms are replaced by an email link, because forms need a server. Pages with a password are left out.\nproofsheet-site.json holds your site content and settings.\n');
  await zip.end();
}

export function assetPath(p) {
  let m;
  if (/^\/_ps\/(site\.css|site\.js|preview\.css|preview\.js)$/.test(p)) return path.join(ROOT, 'runtime', p.slice(5));
  if ((m = p.match(/^\/_ps\/(fonts\/[a-z0-9-]+\/[a-z-]+\.woff2|demo\/[a-z]+-\d+\.webp)$/))) return path.join(ROOT, m[1]);
  return null;
}
