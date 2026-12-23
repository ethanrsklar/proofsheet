// Opens an exported zip as a new site, or brings a site that is already here up to date with it.
import { putKeys } from './pwlocks.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import sharp from 'sharp';
import { config } from './config.js';
import { one, all, run, tx } from './db.js';
import { newId, Err, hashPass } from './lib.js';
import { dirFor, siteDir, usage, quota, sniffFile, slot } from './media.js';
import { openBundle, hasCode } from '../shared/bundle.js';
import { cleanDoc } from '../shared/render.js';

const inflate = promisify(zlib.inflateRaw);
const IMG = { svg: 'image/svg+xml', gif: 'image/gif' };

async function receiveZip(req, max) {
  const tmp = path.join(config.data, 'tmp', newId()); let n = 0;
  const cap = new Transform({ transform(b, _, cb) { n += b.length; cb(n > max ? new Err(413, 'This zip is larger than the storage you have left.') : null, b); } });
  try { await pipeline(req, cap, fs.createWriteStream(tmp)); return tmp; } catch (e) { await fsp.rm(tmp, { force: true }); throw e instanceof Err ? e : new Err(400, 'The upload was interrupted. Try again.'); }
}

// Writes one file from the zip after checking that it is what it says it is. Returns its database row.
async function save(m, site) {
  const { row, files } = m, dir = dirFor(site, row.id), max = config.maxUploadMb * 1048576; const out = { ...row, kind: 'image', mime: 'image/webp', bytes: 0 };
  await fsp.mkdir(dir, { recursive: true });
  try {
    if (row.widths.length) {
      for (const f of files) {
        let b = await f.get(60e6); const info = await sharp(b, { limitInputPixels: 300e6 }).metadata(); if (info.format !== { webp: 'webp', jpg: 'jpeg', png: 'png' }[row.fmt]) throw new Error('mismatch');
        if (row.fmt !== 'webp') b = await sharp(b).webp({ quality: 84 }).toBuffer(); // Browsers that cannot write WebP leave JPG or PNG.
        await fsp.writeFile(path.join(dir, f.w + '.webp'), b); out.bytes += b.length; if (f.w === row.widths.at(-1) && !(row.w && row.h)) { out.w = info.width; out.h = info.height; }
      }
      // The zip does not carry the untouched original, so the largest size takes its place.
      const big = path.join(dir, row.widths.at(-1) + '.webp'); out.ext = 'webp'; await fsp.copyFile(big, path.join(dir, 'original.webp')); out.bytes += (await fsp.stat(big)).size;
    } else {
      const f = files[0], to = path.join(dir, 'file.' + row.ext); await fsp.writeFile(to, await f.get(max)); let [kind, ext, mime] = await sniffFile(to);
      if (kind === 'image') { const i = await sharp(to, { limitInputPixels: 300e6 }).metadata(); ext = i.format; mime = IMG[ext]; out.w ??= i.width; out.h ??= i.height; } if (!mime || ext !== row.ext) throw new Error('mismatch');
      Object.assign(out, { kind, mime, bytes: (await fsp.stat(to)).size });
    }
    return out;
  } catch { await fsp.rm(dir, { recursive: true, force: true }); return null; }
}

export async function importSite(req, user, { target, makeSlug }) {
  const tmp = await receiveZip(req, Math.min(4e9, quota(user) - usage(user.id) + 30e6)); let fh;
  const id = target?.id || newId(), added = [];
  try {
    fh = await fsp.open(tmp);
    const src = { size: (await fh.stat()).size, read: async (at, n) => { const b = Buffer.alloc(n); const r = await fh.read(b, 0, n, at); if (r.bytesRead !== n) throw new Error('The zip could not be read.'); return b; }, inflate: (b, max) => inflate(b, { maxOutputLength: Math.max(1, max) }), crc: (b) => zlib.crc32(b) };
    const z = await openBundle(src).catch((e) => { throw new Err(400, e.message); });
    let doc; try { doc = cleanDoc(z.doc); } catch { throw new Err(400, 'The site in this zip could not be read.'); } const text = JSON.stringify(doc); if (text.length > 3e6) throw new Err(413, 'This site has too much text to save.');
    const here = new Set(all('SELECT id FROM media WHERE site_id=?', id).map((m) => m.id)); let lost = z.missing; const rows = [];
    for (const m of z.media) {
      if (here.has(m.row.id)) continue; // Files never change once they have an id.
      if (usage(user.id) + rows.reduce((n, r) => n + r.bytes, 0) + m.files.reduce((n, f) => n + f.size, 0) > quota(user)) throw new Err(413, 'You do not have enough storage for this site.');
      added.push(m.row.id); const r = await slot(() => save(m, id)); if (r) rows.push(r); else lost++;
    }
    const ids = new Set(doc.pages.map((p) => p.id)), had = new Set(all('SELECT page_id FROM locks WHERE site_id=?', id).map((l) => l.page_id)); const locked = z.locked.filter((p) => (p === '*' || ids.has(p)) && !had.has(p));
    // Passwords stay on the server they were set on. Until there is a new one, nobody can open those pages.
    const locks = []; for (const p of locked) locks.push([p, await hashPass(crypto.randomBytes(32).toString('base64url'))]);
    const now = Date.now(), name = z.name.trim() || 'My portfolio', slug = target ? '' : makeSlug(name);
    tx(() => {
      if (target) {
        run("INSERT INTO versions(site_id,doc,created,note) VALUES(?,?,?,'zip')", id, one('SELECT draft FROM sites WHERE id=?', id).draft, now); run('DELETE FROM versions WHERE site_id=? AND id NOT IN (SELECT id FROM versions WHERE site_id=? ORDER BY id DESC LIMIT 30)', id, id);
        run('UPDATE sites SET draft=?, rev=rev+1, updated=? WHERE id=?', text, now, id);
      } else run('INSERT INTO sites(id,user_id,name,slug,draft,created,updated,origin) VALUES(?,?,?,?,?,?,?,?)', id, user.id, name, slug, text, now, now, z.from);
      for (const r of rows) run('INSERT INTO media(site_id,id,kind,name,ext,mime,bytes,w,h,widths,color,alt,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', id, r.id, r.kind, r.name, r.ext, r.mime, r.bytes, r.w, r.h, JSON.stringify(r.widths), r.color, r.alt, r.created);
      for (const m of z.media) if (here.has(m.row.id)) run('UPDATE media SET alt=?, name=? WHERE site_id=? AND id=?', m.row.alt, m.row.name, id, m.row.id);
      for (const l of locks) run('INSERT INTO locks VALUES(?,?,?)', id, ...l);
      putKeys(id, z.keys);
    });
    return { id, lost, locked: locked.map((p) => (p === '*' ? '*' : doc.pages.find((x) => x.id === p).title)), code: config.allowCode && hasCode(doc) };
  } catch (e) {
    if (!target) await fsp.rm(siteDir(id), { recursive: true, force: true }); else for (const m of added) await fsp.rm(dirFor(id, m), { recursive: true, force: true });
    throw e;
  } finally { await fh?.close(); await fsp.rm(tmp, { force: true }); }
}
