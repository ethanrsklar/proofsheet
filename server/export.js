import { VERSION } from './public.js';
// Exports a published or draft site as a folder of plain HTML that works on any host.
import fsp from 'node:fs/promises';
import path from 'node:path';
import { ROOT, config } from './config.js';
import { all } from './db.js';
import { listMedia, mediaMap, dirFor, usage } from './media.js';
import { Err } from './lib.js';
import { Zip } from './zip.js';
import { cleanDoc } from '../shared/render.js';
import { buildStatic, sealStatic } from '../shared/static.js';
import { keysOf } from './pwlocks.js';
import { pack, README, MANIFEST } from '../shared/bundle.js';

export async function exportSite(site, doc, res) {
  doc = cleanDoc(doc);
  if (usage(site.user_id) > 3.8e9) throw new Err(413, 'This site is too large to export as one file. Remove large videos first.');
  const media = mediaMap(site.id);
  const locked = new Set(all('SELECT page_id FROM locks WHERE site_id=?', site.id).map((l) => l.page_id));
  let out;
  const keys = keysOf(site.id);
  try { out = await sealStatic(buildStatic({ doc, media, siteId: site.id, locked, keys, allowCode: config.allowCode, appUrl: config.baseUrl, version: VERSION }), keys); } catch { out = { text: {}, files: [] }; } // Every page has a password, so there are no web pages. The zip can still be opened in Proofsheet.
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${site.slug}.zip"` });
  const zip = new Zip(res);
  for (const [name, body] of Object.entries(out.text)) await zip.add(name, body);
  const done = new Set();
  for (const f of out.files) {
    const m = f.match(/^\/media\/(\w+)\/(\w+)\/([\w.]+)$/);
    const src = m ? path.join(dirFor(site.id, m[2]), m[3]) : assetPath(f);
    if (!src || (m && m[1] !== site.id)) continue;
    const data = await fsp.readFile(src).catch(() => null);
    if (data) { await zip.add(f.slice(1), data); if (m) done.add(`${m[2]}/${m[3]}`); }
  }
  // Everything the web pages did not need: other sizes, unused files, and files on pages that are not public.
  for (const m of listMedia(site.id)) for (const n of m.widths.length ? m.widths.map((w) => w + '.webp') : ['file.' + m.ext]) {
    if (done.has(`${m.id}/${n}`)) continue; const data = await fsp.readFile(path.join(dirFor(site.id, m.id), n)).catch(() => null); if (data) await zip.add(`proofsheet-files/${m.id}/${n}`, data);
  }
  await zip.add(MANIFEST, pack({ name: site.name, from: site.origin || site.id, siteId: site.id, updated: site.updated, locked: [...locked], keys, doc, media: Object.values(media) }));
  await zip.add('README.txt', README);
  await zip.end();
}

export function assetPath(p) {
  let m;
  if (/^\/_ps\/(site\.css|site\.js|extras\.js|preview\.css|preview\.js|live\.js)$/.test(p)) return path.join(ROOT, 'runtime', p.slice(5));
  if ((m = p.match(/^\/_ps\/(fonts\/[a-z0-9-]+\/[a-z-]+\.woff2|demo\/[a-z]+-\d+\.webp)$/))) return path.join(ROOT, m[1]);
  return null;
}
