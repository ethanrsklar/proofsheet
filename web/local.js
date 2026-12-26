// The browser-only backend. It answers the same calls as server/api.js, but keeps drafts and files in
// this browser's IndexedDB and publishes to the person's own GitHub repository.
import { BASE, BLOBS } from './env.js';
import { cleanDoc, isLive } from '../shared/render.js';
import { TEMPLATES } from '../shared/templates.js';
import { buildStatic, sealStatic } from '../shared/static.js';
import { lockOf, makeKey } from '../shared/locks.js';
import { slugify, uid } from '../shared/util.js';
import { zip, source } from './zip.js';
import * as gh from './github.js';
import { openBundle, hasCode, pack, README, MANIFEST } from '../shared/bundle.js';

const MAX_FILE = 25 * 1048576; // GitHub's API is unreliable with larger files.
const fail = (m, extra) => { throw Object.assign(new Error(m), extra); };

/* ---------- storage ---------- */
let opening;
const db = () => (opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('proofsheet', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('sites', { keyPath: 'id' }); r.result.createObjectStore('media', { keyPath: ['site', 'id'] }); r.result.createObjectStore('files'); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(new Error('This browser is blocking storage, so drafts cannot be saved. Private windows often do this. Open a normal window and try again.'));
}));
// Runs f inside one transaction. f queues requests synchronously and may return one whose result is wanted.
async function tx(stores, mode, f) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(stores, mode); let out;
    t.oncomplete = () => ok(out instanceof IDBRequest ? out.result : out);
    t.onerror = t.onabort = () => no(t.error?.name === 'QuotaExceededError' ? new Error('This browser has no room left for Proofsheet. Delete some files to make room.') : t.thrown || t.error || new Error('The change could not be saved.'));
    try { out = f(...[].concat(stores).map((s) => t.objectStore(s)), t); } catch (e) { t.thrown = e; t.abort(); }
  });
}
const range = (site) => IDBKeyRange.bound([site], [site, []]);
const frange = (site, id = '') => IDBKeyRange.bound(`${site}/${id}`, `${site}/${id}\uffff`);
const getSite = async (id) => (await tx('sites', 'readonly', (s) => s.get(id))) || fail('That site is not in this browser.');
// Read, change and write back in one transaction, so two tabs cannot overwrite each other.
const change = (id, f) => tx('sites', 'readwrite', (s, t) => { const box = {}; s.get(id).onsuccess = (e) => { try { const v = e.target.result || fail('That site is not in this browser.'); f(v); box.site = v; s.put(v); } catch (x) { t.thrown = x; t.abort(); } }; return box; }).then((b) => b.site);

const urls = new Map();
async function media(siteId) {
  const [rows, keys, blobs] = await Promise.all([tx('media', 'readonly', (m) => m.getAll(range(siteId))), tx('files', 'readonly', (f) => f.getAllKeys(frange(siteId))), tx('files', 'readonly', (f) => f.getAll(frange(siteId)))]);
  const by = {};
  keys.forEach((k, i) => { if (!urls.has(k)) { const u = URL.createObjectURL(blobs[i]); urls.set(k, u); BLOBS.set(u, blobs[i]); } const [, id, name] = k.split('/'); (by[id] ??= {})[name] = urls.get(k); });
  return Object.fromEntries(rows.map((r) => [r.id, { ...r, urls: by[r.id] || {} }]));
}
async function storage() {
  const e = await navigator.storage?.estimate?.().catch(() => null);
  return { usage: e?.usage || 0, quota: Math.max(1, (e?.quota || 1e9) - (e?.usage || 0)) };
}
const card = async (s, full) => ({
  id: s.id, name: s.name, slug: s.slug, rev: s.rev, url: s.url || '', published: !!s.published, publishedAt: s.publishedAt, dirty: s.rev !== s.publishedRev, suspended: false, updated: s.updated, from: s.from || s.id, unread: 0,
  repo: s.repo || '', domain: s.domain || '', connected: gh.hasKey(s.repo), pinned: !!s.pinned, tags: tagList(s.tags), ...(full ? { doc: cleanDoc(s.draft), media: await media(s.id) } : {})
});
// Labels for sorting sites on the dashboard: up to 10, each short, no repeats.
const tagList = (l) => [...new Set((Array.isArray(l) ? l : []).map((t) => String(t).replace(/\s+/g, ' ').trim().slice(0, 24)).filter(Boolean))].slice(0, 10);
const fresh = (name, doc, extra = {}) => { const now = Date.now(); return { id: uid() + uid(), name, slug: slugify(name) || 'portfolio', draft: doc, rev: 1, versions: [], created: now, updated: now, ...extra }; };

/* ---------- files ---------- */
async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 512).arrayBuffer()); const s = String.fromCharCode(...b); const br = s.slice(8, 12);
  if (s.startsWith('wOF2')) return ['font', 'woff2', 'font/woff2']; if (s.startsWith('wOFF')) return ['font', 'woff', 'font/woff']; if (s.startsWith('OTTO')) return ['font', 'otf', 'font/otf']; if (b[0] === 0 && b[1] === 1 && b[2] === 0 && b[3] === 0 && b[4] === 0) return ['font', 'ttf', 'font/ttf'];
  if (s.startsWith('%PDF-')) return ['file', 'pdf', 'application/pdf'];
  if (s.slice(4, 8) === 'ftyp') return /^M4[AB]/.test(br) ? ['audio', 'm4a', 'audio/mp4'] : /^(avif|avis)/.test(br) ? ['image', 'avif', 'image/avif'] : /^(hei|hev|mif1|msf1)/.test(br) ? ['heic'] : ['video', 'mp4', 'video/mp4'];
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return ['video', 'webm', 'video/webm'];
  if (b[0] === 0xff && b[1] === 0xd8) return ['image', 'jpg', 'image/jpeg'];
  if (s.startsWith('\x89PNG')) return ['image', 'png', 'image/png'];
  if (s.startsWith('GIF8')) return ['image', 'gif', 'image/gif'];
  if (s.startsWith('RIFF')) return s.slice(8, 12) === 'WEBP' ? ['image', 'webp', 'image/webp'] : ['audio', 'wav', 'audio/wav'];
  if (s.startsWith('ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return ['audio', 'mp3', 'audio/mpeg'];
  if (s.startsWith('OggS')) return ['audio', 'ogg', 'audio/ogg'];
  if (s.startsWith('fLaC')) return ['audio', 'flac', 'audio/flac'];
  if (/^\ufeff?\s*(<\?xml|<!--|<svg|<!DOCTYPE svg)/i.test(new TextDecoder().decode(b)) && /<svg[\s>]/i.test(await file.slice(0, 20000).text())) return ['image', 'svg', 'image/svg+xml'];
  return [];
}
const WIDTHS = [640, 1280, 2200];
const draw = (img, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: w < 100 }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); return [c, x]; };
const toBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));
async function resize(file, ext) {
  // Redrawing drops everything but the pixels, including where a photo was taken.
  let img; try { img = await createImageBitmap(file); } catch { fail('This image could not be read. Export it again as JPG or PNG and retry.'); }
  const { width: w, height: h } = img; const [, s] = draw(img, 48, 48); const px = s.getImageData(0, 0, 48, 48).data;
  let clear = false; const sum = [0, 0, 0]; for (let i = 0; i < px.length; i += 4) { if (px[i + 3] < 250) clear = true; for (let k = 0; k < 3; k++) sum[k] += px[i + k]; }
  const widths = WIDTHS.filter((x) => x < w); if (w <= WIDTHS.at(-1)) widths.push(w);
  const out = {}; let fmt = 'webp'; const see = ext !== 'jpg' && clear;
  for (const x of widths) {
    const [c] = draw(img, x, Math.max(1, Math.round((h * x) / w)));
    let b = fmt === 'webp' ? await toBlob(c, 'image/webp', 0.84) : null;
    if (!b || b.type !== 'image/webp') { fmt = see ? 'png' : 'jpg'; b = await toBlob(c, see ? 'image/png' : 'image/jpeg', 0.86); } // Safari cannot write WebP.
    out[`${x}.${fmt}`] = b;
  }
  img.close();
  return { w, h, widths, fmt, color: clear ? null : '#' + sum.map((v) => Math.round(v / 2304).toString(16).padStart(2, '0')).join(''), out };
}
let queue = Promise.resolve();
export async function upload(siteId, file, onProgress) {
  const [kind, ext, mime] = await sniff(file);
  if (kind === 'heic') fail('iPhone HEIC photos are not supported here. Export it as JPG and retry.');
  if (!kind) fail('This file type is not supported. Use JPG, PNG, WebP, AVIF, GIF or SVG images, MP4 or WebM video, MP3, M4A, WAV, OGG or FLAC audio, or PDF.');
  if ((kind !== 'image' || ext === 'gif' || ext === 'svg') && file.size > MAX_FILE) fail('Files can be up to 25 MB here. For a longer video, put it on YouTube or Vimeo and paste its link instead.');
  onProgress(1);
  let r = { w: null, h: null, widths: [], color: null, out: { [`file.${ext}`]: new Blob([file], { type: mime }) } };
  if (ext === 'svg') { const u = URL.createObjectURL(r.out['file.svg']); const i = new Image(); i.src = u; await i.decode().catch(() => {}); r.w = i.naturalWidth || 300; r.h = i.naturalHeight || 150; URL.revokeObjectURL(u); }
  else if (ext === 'gif') { const i = await createImageBitmap(file).catch(() => fail('This image could not be read.')); r.w = i.width; r.h = i.height; i.close(); }
  else if (kind === 'image') r = await (queue = queue.catch(() => {}).then(() => resize(file, ext))); // One at a time, to keep memory low.
  const { out, ...info } = r; const id = uid() + uid();
  const row = { site: siteId, id, kind, name: file.name.slice(0, 200), ext, ...info, bytes: Object.values(out).reduce((a, b) => a + b.size, 0), alt: '', created: Date.now() };
  await tx(['media', 'files'], 'readwrite', (m, f) => { m.put(row); for (const [n, b] of Object.entries(out)) f.put(b, `${siteId}/${id}/${n}`); });
  navigator.storage?.persist?.().catch(() => {}); // Ask the browser not to clear this when it needs space.
  return { media: (await media(siteId))[id], usage: (await storage()).usage };
}

/* ---------- output ---------- */
export async function output(site, doc, opts) {
  doc = cleanDoc(doc); const rows = await tx('media', 'readonly', (m) => m.getAll(range(site.id)));
  // Published repositories are public, so drafts and scheduled items stay in this browser.
  const locked = new Set(site.locked || []); const shut = (p) => locked.has(p.id) || locked.has(p.parent); // Pages that had a password on a server.
  // Pages behind a password stay out of that public copy too. Only their encrypted web pages are published.
  const saved = opts.origin ? { ...doc, pages: doc.pages.filter((p) => isLive(doc, p) && !shut(p) && !lockOf(doc, p)), store: { ...doc.store, discounts: [] } } : doc;
  const lockKeys = site.lockKeys || {};
  let built; try { built = await sealStatic(buildStatic({ doc, locked, keys: lockKeys, media: Object.fromEntries(rows.map((r) => [r.id, r])), siteId: site.id, appUrl: location.origin + BASE.replace(/\/v\/\w+$/, '') + '/', version: (/\/v\/(\w+)$/.exec(BASE) || [])[1] || String(Date.now()), ...opts }), lockKeys); } catch (e) { if (opts.origin) throw e; built = { text: {}, files: [] }; }
  const { text, files } = built, bin = {};
  for (const f of files) {
    const m = f.match(/^\/media\/(\w+)\/(\w+)\/([\w.]+)$/);
    const b = m ? await tx('files', 'readonly', (s) => s.get(`${m[1]}/${m[2]}/${m[3]}`)) : await fetch(BASE + f).then((r) => (r.ok ? r.blob() : fail('Part of Proofsheet did not load. Check your connection and try again.')));
    if (b) bin[f.slice(1)] = b;
  }
  // Enough to open the site again in another browser.
  if (opts.origin) { text[MANIFEST] = pack({ name: site.name, from: site.from || site.id, siteId: site.id, domain: site.domain || '', doc: saved, media: rows.filter((r) => Object.keys(bin).some((k) => k.includes(`/${r.id}/`))) }); return { text, bin }; }
  // A zip stays with its owner, so it also holds what the web pages did not need.
  const have = new Set(Object.keys(bin).map((k) => k.split('/').slice(-2).join('/'))), [keys, blobs] = await Promise.all([tx('files', 'readonly', (f) => f.getAllKeys(frange(site.id))), tx('files', 'readonly', (f) => f.getAll(frange(site.id)))]);
  keys.forEach((k, i) => { const n = k.slice(site.id.length + 1); if (!have.has(n)) bin['proofsheet-files/' + n] = blobs[i]; });
  text[MANIFEST] = pack({ name: site.name, from: site.from || site.id, siteId: site.id, updated: site.updated, repo: site.repo || '', domain: site.domain || '', locked: site.locked || [], keys: lockKeys, doc, media: rows.map(({ site: _, ...r }) => r) }); text['README.txt'] = README;
  return { text, bin };
}

async function publish(id, body) {
  const site = await getSite(id); const draft = site.draft, rev = site.rev;
  if (body.repo) { const repo = gh.parseRepo(body.repo); if (repo !== site.repo) { await change(id, (s) => { s.repo = repo; s.owned = false; }); site.repo = repo; site.owned = false; } }
  if (body.key) gh.setKey(site.repo, body.key);
  if (!site.repo || !gh.hasKey(site.repo)) fail('Connect a GitHub repository first.', { connect: true });
  const r = await gh.publish(site, (origin) => output(site, draft, { origin, pretty: true }), body.onProgress || (() => {}));
  const s = await change(id, (s) => { Object.assign(s, { url: r.url, published: true, publishedAt: Date.now(), publishedRev: rev, owned: true }); s.versions = [{ id: Date.now(), created: Date.now(), doc: draft }, ...s.versions].slice(0, 30); });
  return { site: await card(s) };
}

async function openFromGitHub(input) {
  const repo = gh.parseRepo(input); const { data, files } = await gh.download(repo);
  const site = fresh(String(data.name || 'Portfolio').slice(0, 80), cleanDoc(data.doc), { from: [data.from, data.siteId].find((x) => /^[a-z0-9]{16}$/.test(x)), repo, owned: true, domain: gh.cleanDomain(data.domain, true) });
  // Rebuild each media row from known fields, keeping only sizes that were published.
  const rows = [], blobs = [];
  for (const m of Array.isArray(data.media) ? data.media.slice(0, 5000) : []) {
    if (!/^\w{8,40}$/.test(m?.id) || !['image', 'video', 'audio', 'file', 'font'].includes(m.kind) || !/^[a-z0-9]{2,5}$/.test(m.ext)) continue;
    const mine = Object.entries(files).filter(([k]) => k.startsWith(`media/${data.siteId}/${m.id}/`)).map(([k, b]) => [k.split('/').pop(), b]);
    const fmt = ['webp', 'jpg', 'png'].includes(m.fmt) ? m.fmt : 'webp';
    const widths = mine.map(([n]) => n.match(/^(\d+)\.\w+$/)).filter(Boolean).map((x) => +x[1]).sort((a, b) => a - b);
    if (!mine.length) continue;
    rows.push({ site: site.id, id: m.id, kind: m.kind, name: String(m.name || 'file').slice(0, 200), ext: m.ext, fmt, widths, w: +m.w || null, h: +m.h || null, color: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : null, alt: String(m.alt || '').slice(0, 500), bytes: mine.reduce((a, [, b]) => a + b.size, 0), created: +m.created || Date.now() });
    for (const [n, b] of mine) blobs.push([`${site.id}/${m.id}/${n}`, b]);
  }
  const live = await gh.status(site).catch(() => ({}));
  if (live.url) Object.assign(site, { published: true, url: live.cname ? `https://${live.cname}` : live.url, publishedAt: Date.now(), publishedRev: 1 });
  await tx(['sites', 'media', 'files'], 'readwrite', (s, m, f) => { s.put(site); rows.forEach((r) => m.put(r)); blobs.forEach(([k, b]) => f.put(b, k)); });
  return { site: await card(site) };
}

// Opens an exported zip, as a new site or over one that is already here.
async function importZip(file, into) {
  const z = await openBundle(source(file)); let doc; try { doc = cleanDoc(z.doc); } catch { fail('The site in this zip could not be read.'); } const old = into && (await getSite(into));
  const tidy = (f, v) => { try { return f(v) || ''; } catch { return ''; } };
  const site = old || fresh(z.name.trim() || 'Portfolio', doc, { from: z.from || undefined, repo: z.repo ? tidy(gh.parseRepo, z.repo) : '', domain: z.domain ? tidy((d) => gh.cleanDomain(d, true), z.domain) : '' });
  const here = new Set(old ? await tx('media', 'readonly', (m) => m.getAllKeys(range(site.id))).then((l) => l.map((k) => k[1])) : []); const rows = [], blobs = [], big = []; let lost = z.missing;
  for (const m of z.media) {
    const { row, files } = m; if (here.has(row.id)) { rows.push({ id: row.id, alt: row.alt, name: row.name, old: true }); continue; }
    try {
      if (!row.widths.length && files[0].size > MAX_FILE) { big.push(row.name); continue; } const mine = []; let kind = 'image';
      for (const f of files) { const b = new Blob([await f.get(60e6)]), [k, ext, mime] = await sniff(b); if (!k || !mime || ext !== (row.widths.length ? row.fmt : row.ext) || (row.widths.length && k !== 'image')) throw new Error('mismatch'); kind = k; mine.push([f.name, new Blob([b], { type: mime })]); }
      if (kind === 'image' && row.ext !== 'svg' && !(row.w && row.h)) { const i = await createImageBitmap(mine.at(-1)[1]); row.w = i.width; row.h = i.height; i.close(); }
      rows.push({ site: site.id, ...row, kind, bytes: mine.reduce((n, [, b]) => n + b.size, 0) }); for (const [n, b] of mine) blobs.push([`${site.id}/${row.id}/${n}`, b]);
    } catch (e) { if (/damaged/.test(e.message)) throw e; lost++; }
  }
  const ids = new Set(doc.pages.map((p) => p.id)), locked = z.locked.filter((p) => p === '*' || ids.has(p)); let done = site;
  await tx(['sites', 'media', 'files'], 'readwrite', (s, m, f) => {
    if (old) s.get(site.id).onsuccess = (e) => { done = e.target.result || site; done.versions = [{ id: Date.now(), created: Date.now(), doc: done.draft, note: 'zip' }, ...done.versions].slice(0, 30); Object.assign(done, { draft: doc, lockKeys: { ...(done.lockKeys || {}), ...z.keys }, rev: done.rev + 1, updated: Date.now(), locked }); s.put(done); };
    else { site.locked = locked; site.lockKeys = z.keys; s.put(site); }
    for (const r of rows) if (r.old) m.get([site.id, r.id]).onsuccess = (e) => { const x = e.target.result; if (x) m.put({ ...x, alt: r.alt, name: r.name }); }; else m.put(r);
    for (const [k, b] of blobs) f.put(b, k);
  });
  navigator.storage?.persist?.().catch(() => {});
  return { site: await card(done), lost, big, locked: locked.map((p) => (p === '*' ? '*' : doc.pages.find((x) => x.id === p).title)), code: hasCode(doc) };
}

/* ---------- the calls the interface makes ---------- */
const R = [
  ['GET', '/config', async () => { const n = await tx('sites', 'readonly', (s) => s.count()).catch(() => 0); return { user: { id: 'local', name: '', email: '', admin: false }, local: true, sites: n, signups: 'closed', canMail: false, allowCode: true, maxUploadMb: 25 }; }],
  ['GET', '/sites', async () => { const l = await tx('sites', 'readonly', (s) => s.getAll()); return { sites: await Promise.all(l.sort((a, b) => b.updated - a.updated).map((s) => card(s, true))), ...(await storage()) }; }],
  ['POST', '/sites', async (_, b) => { const t = TEMPLATES.find((x) => x.id === b.template) || TEMPLATES.at(-1); const name = String(b.name || '').trim().slice(0, 80) || 'My portfolio'; const s = fresh(name, cleanDoc({ ...structuredClone(t.doc), title: name, ...(b.tz ? { tz: b.tz } : {}) })); await tx('sites', 'readwrite', (x) => { x.put(s); }); navigator.storage?.persist?.().catch(() => {}); return { site: await card(s, true) }; }],
  ['POST', '/open', async (_, b) => openFromGitHub(b.repo)],
  ['POST', '/import', async (_, b) => importZip(b.file, b.into)],
  ['PUT', '/sites/:id/locks/:page', async ([id, page]) => ({ locks: (await change(id, (s) => { s.locked = (s.locked || []).filter((x) => x !== (page === 'site' ? '*' : page)); if (s.published) s.publishedRev = null; })).locked })], // Passwords cannot be set here, only taken off.
  ['GET', '/sites/:id', async ([id]) => { const s = await getSite(id); return { site: await card(s, true), locks: s.locked || [], keyed: Object.keys(s.lockKeys || {}), ...(await storage()) }; }],
  // A password's key is made here and kept with the site. The password itself is not kept anywhere.
  ['PUT', '/sites/:id/pw/:lock', async ([id, lock], b) => { if (!/^\w{4,20}$/.test(lock)) fail('That password could not be saved.'); const p = String(b.password || ''); if (p.length < 4 || p.length > 100) fail('Use 4 to 100 characters.'); const k = await makeKey(p); return { keyed: Object.keys((await change(id, (s) => { s.lockKeys = { ...(s.lockKeys || {}), [lock]: k }; if (s.published) s.publishedRev = null; })).lockKeys) }; }],
  ['DELETE', '/sites/:id/pw/:lock', async ([id, lock]) => ({ keyed: Object.keys((await change(id, (s) => { const k = { ...(s.lockKeys || {}) }; delete k[lock]; s.lockKeys = k; if (s.published) s.publishedRev = null; })).lockKeys) })],
  ['PUT', '/sites/:id/draft', async ([id], b) => { const doc = cleanDoc(b.doc); const s = await change(id, (s) => { if (s.rev !== b.rev) fail('This site was changed in another window.', { conflict: true }); s.draft = doc; s.rev++; s.updated = Date.now(); }); return { rev: s.rev }; }],
  ['PATCH', '/sites/:id', async ([id], b) => ({ site: await card(await change(id, (s) => { if (b.name != null) s.name = String(b.name).trim().slice(0, 80) || 'Untitled'; if (b.pinned != null) s.pinned = !!b.pinned; if (b.tags != null) s.tags = tagList(b.tags); if (b.domain != null) { s.domain = gh.cleanDomain(b.domain); if (s.published) s.publishedRev = null; } })) })],
  ['POST', '/sites/:id/publish', async ([id], b) => publish(id, b)],
  ['POST', '/sites/:id/unpublish', async ([id]) => { const s = await getSite(id); await gh.unpublish(s); return { site: await card(await change(id, (x) => { x.published = false; x.publishedRev = null; x.url = ''; })) }; }],
  ['GET', '/sites/:id/status', async ([id]) => gh.status(await getSite(id))],
  ['GET', '/sites/:id/versions', async ([id]) => ({ versions: (await getSite(id)).versions.map(({ id: v, created, note }) => ({ id: v, created, note })) })],
  ['POST', '/sites/:id/versions/:v/restore', async ([id, v]) => ({ site: await card(await change(id, (s) => { const x = s.versions.find((y) => y.id === +v) || fail('That version no longer exists.'); s.draft = x.doc; s.rev++; s.updated = Date.now(); }), true) })],
  ['POST', '/sites/:id/duplicate', async ([id]) => {
    const o = await getSite(id); const n = fresh((o.name + ' copy').slice(0, 80), o.draft, { locked: o.locked, lockKeys: o.lockKeys });
    const [rows, keys, blobs] = await Promise.all([tx('media', 'readonly', (m) => m.getAll(range(id))), tx('files', 'readonly', (f) => f.getAllKeys(frange(id))), tx('files', 'readonly', (f) => f.getAll(frange(id)))]);
    await tx(['sites', 'media', 'files'], 'readwrite', (s, m, f) => { s.put(n); rows.forEach((r) => m.put({ ...r, site: n.id })); keys.forEach((k, i) => f.put(blobs[i], n.id + k.slice(id.length))); });
    return { site: await card(n, true) };
  }],
  ['DELETE', '/sites/:id', async ([id]) => { await tx(['sites', 'media', 'files'], 'readwrite', (s, m, f) => { s.delete(id); m.delete(range(id)); f.delete(frange(id)); }); return { ok: true }; }],
  ['GET', '/sites/:id/export', async ([id]) => { const s = await getSite(id); const { text, bin } = await output(s, s.draft, {}); return { blob: await zip({ ...text, ...bin }), name: s.slug + '.zip' }; }],
  ['PATCH', '/sites/:id/media/:m', async ([id, m], b) => { await tx('media', 'readwrite', (x) => { x.get([id, m]).onsuccess = (e) => { const r = e.target.result; if (r) { if (b.alt != null) r.alt = String(b.alt).slice(0, 500); x.put(r); } }; }); return { media: (await media(id))[m] }; }],
  ['DELETE', '/sites/:id/media/:m', async ([id, m]) => { await tx(['media', 'files'], 'readwrite', (x, f) => { x.delete([id, m]); f.delete(frange(id, m + '/')); }); return { usage: (await storage()).usage }; }]
].map(([m, p, f]) => [m, new RegExp('^' + p.replace(/:\w+/g, '(\\w+)') + '$'), f]);

export async function call(method, url, body = {}) {
  for (const [m, re, f] of R) { const x = m === method && url.match(re); if (x) return f(x.slice(1), body); }
  fail('That is not available in this version.');
}
