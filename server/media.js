import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import busboy from 'busboy';
import sharp from 'sharp';
import { pipeline } from 'node:stream/promises';
import { config } from './config.js';
import { one, all, run } from './db.js';
import { newId, Err, bad } from './lib.js';

sharp.cache(false);
export const WIDTHS = [480, 960, 1600, 2560];
export const siteDir = (id) => path.join(config.data, 'media', id);
export const dirFor = (siteId, id) => path.join(siteDir(siteId), id);

// Two images at a time keeps memory flat on a small server.
let busy = 0; const queue = [];
export async function slot(f) {
  if (busy >= 2) await new Promise((r) => queue.push(r));
  busy++;
  try { return await f(); } finally { busy--; queue.shift()?.(); }
}

export const usage = (userId) => one('SELECT coalesce(sum(m.bytes),0) b FROM media m JOIN sites s ON s.id=m.site_id WHERE s.user_id=?', userId).b;
export const quota = (user) => (user.quota_mb ?? config.quotaMb) * 1048576;

export async function sniffFile(file) {
  const fh = await fsp.open(file);
  const b = Buffer.alloc(512);
  await fh.read(b, 0, 512, 0);
  await fh.close();
  const s = b.toString('latin1');
  if (s.startsWith('wOF2')) return ['font', 'woff2', 'font/woff2'];
  if (s.startsWith('wOFF')) return ['font', 'woff', 'font/woff'];
  if (s.startsWith('OTTO')) return ['font', 'otf', 'font/otf'];
  if (b.readUInt32BE(0) === 0x00010000 && b.readUInt16BE(4) < 80) return ['font', 'ttf', 'font/ttf'];
  if (s.startsWith('%PDF-')) return ['file', 'pdf', 'application/pdf'];
  if (s.slice(4, 8) === 'ftyp') {
    const br = s.slice(8, 12);
    if (/^M4A|^M4B/.test(br)) return ['audio', 'm4a', 'audio/mp4'];
    if (/^(avif|avis|heic|heix|mif1|msf1|hevc)/.test(br)) return ['image'];
    return ['video', 'mp4', 'video/mp4'];
  }
  if (b.readUInt32BE(0) === 0x1a45dfa3) return ['video', 'webm', 'video/webm'];
  if (s.startsWith('ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0 && b[1] !== 0xd8)) return ['audio', 'mp3', 'audio/mpeg'];
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WAVE') return ['audio', 'wav', 'audio/wav'];
  if (s.startsWith('OggS')) return ['audio', 'ogg', 'audio/ogg'];
  if (s.startsWith('fLaC')) return ['audio', 'flac', 'audio/flac'];
  return ['image'];
}

async function ingest(tmp, name, siteId) {
  const id = newId(16);
  const dir = dirFor(siteId, id);
  let [kind, ext, mime] = await sniffFile(tmp);
  const row = { site_id: siteId, id, kind, ext, mime, name: name.slice(0, 200), w: null, h: null, widths: [], color: null };
  await fsp.mkdir(dir, { recursive: true });
  try {
    if (kind === 'image') {
      const open = (o) => sharp(tmp, { limitInputPixels: 300e6, failOn: 'error', ...o });
      let meta;
      try { meta = await open().metadata(); } catch { throw new Err(415, 'This file type is not supported. Use JPG, PNG, WebP, AVIF, GIF, TIFF or SVG images, MP4 or WebM video, MP3, M4A, WAV, OGG or FLAC audio, or PDF.'); }
      const EXT = { jpeg: ['jpg', 'image/jpeg'], png: ['png', 'image/png'], webp: ['webp', 'image/webp'], gif: ['gif', 'image/gif'], tiff: ['tif', 'image/tiff'], svg: ['svg', 'image/svg+xml'], heif: ['avif', 'image/avif'] };
      if (!EXT[meta.format]) throw new Err(415, 'This image type is not supported. Export it as JPG, PNG or WebP.');
      [row.ext, row.mime] = EXT[meta.format];
      const turned = (meta.orientation || 1) >= 5;
      row.w = turned ? meta.height : meta.width;
      row.h = turned ? meta.width : meta.height;
      if (meta.format !== 'svg' && !(meta.pages > 1)) {
        try {
          // Re-encoding drops EXIF, including GPS. The untouched original is only ever sent to the owner.
          const widths = WIDTHS.filter((w) => w < row.w);
          if (row.w <= WIDTHS.at(-1)) widths.push(row.w); 
          for (const w of widths) await open().rotate().resize(w, null, { withoutEnlargement: true }).webp({ quality: w >= 1600 ? 84 : 80, effort: 3 }).toFile(path.join(dir, `${w}.webp`));
          row.widths = widths;
          const px = await sharp(path.join(dir, `${widths[0]}.webp`)).flatten({ background: '#fff' }).resize(1, 1).removeAlpha().raw().toBuffer();
          const { hasAlpha } = meta;
          row.color = hasAlpha ? null : '#' + [...px.subarray(0, 3)].map((v) => v.toString(16).padStart(2, '0')).join('');
        } catch (e) { if (e instanceof Err) throw e; throw new Err(415, 'This image could not be read. It may be damaged. Export it again and retry.'); }
      }
    }
    const original = path.join(dir, row.widths.length ? `original.${row.ext}` : `file.${row.ext}`);
    await fsp.rename(tmp, original);
    row.bytes = 0;
    for (const f of await fsp.readdir(dir)) row.bytes += (await fsp.stat(path.join(dir, f))).size;
    return row;
  } catch (e) { await fsp.rm(dir, { recursive: true, force: true }); throw e; }
}

export function receive(req, user, site) {
  const left = quota(user) - usage(user.id);
  if (left <= 0) throw new Err(413, 'Your storage is full. Delete some files to make room.');
  const max = Math.min(config.maxUploadMb * 1048576, left);
  return new Promise((resolve, reject) => {
    let bb;
    try { bb = busboy({ headers: req.headers, defParamCharset: 'utf8', limits: { files: 1, fields: 2, fileSize: max + 1 } }); } catch { return reject(new Err(400, 'No file was received.')); }
    let job;
    bb.on('file', (_, stream, info) => {
      const tmp = path.join(config.data, 'tmp', newId());
      job = (async () => {
        try {
          await pipeline(stream, fs.createWriteStream(tmp));
          if (stream.truncated) throw new Err(413, max === left ? 'This file is larger than the storage you have left.' : `Files can be up to ${config.maxUploadMb} MB.`);
          const row = await slot(() => ingest(tmp, info.filename || 'Untitled', site.id));
          if (usage(user.id) + row.bytes > quota(user)) { await fsp.rm(dirFor(site.id, row.id), { recursive: true, force: true }); throw new Err(413, 'Your storage is full. Delete some files to make room.'); }
          run('INSERT INTO media(site_id,id,kind,name,ext,mime,bytes,w,h,widths,color,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', site.id, row.id, row.kind, row.name, row.ext, row.mime, row.bytes, row.w, row.h, JSON.stringify(row.widths), row.color, Date.now());
          return getMedia(site.id, row.id);
        } finally { await fsp.rm(tmp, { force: true }); }
      })();
      job.catch(() => {});
    });
    bb.on('close', () => (job ? job.then(resolve, reject) : reject(new Err(400, 'No file was received.'))));
    bb.on('error', () => reject(new Err(400, 'The upload was interrupted.')));
    req.on('aborted', () => bb.destroy(new Error('aborted')));
    req.pipe(bb);
  });
}

const shape = (r) => r && { id: r.id, kind: r.kind, name: r.name, ext: r.ext, bytes: r.bytes, w: r.w, h: r.h, widths: JSON.parse(r.widths), color: r.color, alt: r.alt, created: r.created };
export const getMedia = (siteId, id) => shape(one('SELECT * FROM media WHERE site_id=? AND id=?', siteId, id));
export const listMedia = (siteId) => all('SELECT * FROM media WHERE site_id=? ORDER BY created DESC, rowid DESC', siteId).map(shape);
export const mediaMap = (siteId) => Object.fromEntries(listMedia(siteId).map((m) => [m.id, m]));
export async function removeMedia(siteId, id) {
  if (!run('DELETE FROM media WHERE site_id=? AND id=?', siteId, id).changes) throw new Err(404, 'That file no longer exists.');
  await fsp.rm(dirFor(siteId, id), { recursive: true, force: true });
}

// Serves /media/:site/:id/:file. The originals of resized images are never public.
export function serveMedia(req, res, next, onlySite) {
  const m = req.path.match(/^\/media\/([a-z0-9]{16})\/([a-z0-9]{16})\/(\d{1,5}\.webp|file\.[a-z0-9]{2,5})$/);
  if (!m || (onlySite && m[1] !== onlySite)) return next();
  const row = one('SELECT m.kind, m.mime, m.name FROM media m JOIN sites s ON s.id=m.site_id WHERE m.site_id=? AND m.id=? AND s.suspended=0', m[1], m[2]);
  if (!row) return next();
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'cross-origin' });
  if (row.kind === 'font') res.set('Access-Control-Allow-Origin', '*'); // Browsers only load fonts across origins with this.
  if (row.kind === 'file') res.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(row.name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16))}`);
  else res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  res.type(m[3].endsWith('.webp') ? 'image/webp' : row.mime);
  res.sendFile(m[3], { root: dirFor(m[1], m[2]), maxAge: '365d', immutable: true, dotfiles: 'allow' }, (e) => e && !res.headersSent && next());
}
