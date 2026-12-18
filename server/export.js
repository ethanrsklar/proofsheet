// Exports a published or draft site as a folder of plain HTML that works on any host.
import fsp from 'node:fs/promises';
import path from 'node:path';
import { ROOT, config } from './config.js';
import { all } from './db.js';
import { mediaMap, dirFor, usage } from './media.js';
import { Err } from './lib.js';
import { Zip } from './zip.js';
import { cleanDoc } from '../shared/render.js';
import { buildStatic } from '../shared/static.js';

export async function exportSite(site, doc, res) {
  doc = cleanDoc(doc);
  if (usage(site.user_id) > 3.8e9) throw new Err(413, 'This site is too large to export as one file. Remove large videos first.');
  const media = mediaMap(site.id);
  const locked = new Set(all('SELECT page_id FROM locks WHERE site_id=?', site.id).map((l) => l.page_id));
  let out;
  try { out = buildStatic({ doc, media, siteId: site.id, locked, allowCode: config.allowCode, appUrl: config.baseUrl }); } catch (e) { throw new Err(400, e.message); }
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${site.slug}.zip"` });
  const zip = new Zip(res);
  for (const [name, body] of Object.entries(out.text)) await zip.add(name, body);
  for (const f of out.files) {
    const m = f.match(/^\/media\/(\w+)\/(\w+)\/([\w.]+)$/);
    const src = m ? path.join(dirFor(site.id, m[2]), m[3]) : assetPath(f);
    if (!src || (m && m[1] !== site.id)) continue;
    const data = await fsp.readFile(src).catch(() => null);
    if (data) await zip.add(f.slice(1), data);
  }
  await zip.add('proofsheet-site.json', JSON.stringify(doc, null, 2));
  await zip.add('README.txt', 'Upload everything in this folder except proofsheet-site.json to any web host, or open index.html to look at it offline.\nContact forms are replaced by an email link, because forms need a server. Pages with a password are left out.\nproofsheet-site.json holds your site content and settings, including drafts and discount codes. Keep it for yourself and do not upload it.\n');
  await zip.end();
}

export function assetPath(p) {
  let m;
  if (/^\/_ps\/(site\.css|site\.js|extras\.js|preview\.css|preview\.js)$/.test(p)) return path.join(ROOT, 'runtime', p.slice(5));
  if ((m = p.match(/^\/_ps\/(fonts\/[a-z0-9-]+\/[a-z-]+\.woff2|demo\/[a-z]+-\d+\.webp)$/))) return path.join(ROOT, m[1]);
  return null;
}
