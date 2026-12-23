// A site as one zip: plain web pages that run anywhere, plus proofsheet-site.json and the proofsheet-files folder,
// which hold everything needed to keep editing the site somewhere else. Both the server and the browser-only version
// write and read this format, so a zip moves freely between them.
import { cleanKeys } from './locks.js';
export const MANIFEST = 'proofsheet-site.json';
export const README = `To put this site on a web host, upload everything here except proofsheet-site.json and the proofsheet-files folder. To look at it offline, open index.html.
Contact forms need a server, so here they become an email link. Pages with a password are left out of the web pages.

To keep editing on another computer, open Proofsheet there, choose "Open a site" and pick this zip.
proofsheet-site.json and proofsheet-files hold your content and settings, including drafts, discount codes, unused files and pages with a password. Keep them private.
`;
export const pack = (o) => JSON.stringify({ proofsheet: 1, ...o }, null, 1);

const fail = (m) => { throw new Error(m); };
const BAD = 'This zip is damaged or was not downloaded completely. Export it again.';
const utf = new TextDecoder();

// Reads the list of files in a zip. src: { size, read(at, length), inflate(bytes, max), crc(bytes) }
export async function readZip(src) {
  const tail = Math.min(src.size, 65557); if (tail < 22) fail('That file is not a zip.');
  const end = await src.read(src.size - tail, tail); const v = new DataView(end.buffer, end.byteOffset, end.byteLength); let e = end.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) fail('That file is not a zip.');
  const count = v.getUint16(e + 10, true), size = v.getUint32(e + 12, true), start = v.getUint32(e + 16, true);
  if (size === 0xffffffff || start === 0xffffffff || count === 0xffff) fail('This zip is larger than 4 GB, which is too large to open here.');
  if (size > 32e6 || start + size > src.size) fail(BAD);
  const dir = await src.read(start, size), d = new DataView(dir.buffer, dir.byteOffset, dir.byteLength), out = new Map();
  for (let i = 0, at = 0; i < count; i++) {
    if (at + 46 > size || d.getUint32(at, true) !== 0x02014b50) fail(BAD);
    const [flags, method] = [d.getUint16(at + 8, true), d.getUint16(at + 10, true)], crc = d.getUint32(at + 16, true), packed = d.getUint32(at + 20, true), full = d.getUint32(at + 24, true), n = d.getUint16(at + 28, true), from = d.getUint32(at + 42, true);
    const name = utf.decode(dir.subarray(at + 46, at + 46 + n)).replace(/\\/g, '/'); at += 46 + n + d.getUint16(at + 30, true) + d.getUint16(at + 32, true);
    if (name.endsWith('/') || /(^|\/)(__MACOSX|\.\.)\//.test(name) || /(^|\/)\._/.test(name)) continue;
    out.set(name, { size: full, async get(max) {
      if (flags & 1) fail('This zip has a password. Export the site again without one.'); if (method !== 0 && method !== 8) fail('This zip was packed in a way that cannot be opened here. Use the zip exactly as it was downloaded.');
      if (full > max) fail('A file in this zip is too large to open here.'); if (from + 30 > src.size) fail(BAD);
      const h = await src.read(from, 30), hv = new DataView(h.buffer, h.byteOffset, 30); if (hv.getUint32(0, true) !== 0x04034b50) fail(BAD);
      const body = from + 30 + hv.getUint16(26, true) + hv.getUint16(28, true); if (body + packed > src.size) fail(BAD);
      let b = await src.read(body, packed); if (method === 8) b = await src.inflate(b, full).catch(() => fail(BAD)); // Never unpacks more than the zip said it would.
      if (b.length !== full || src.crc(b) !== crc) fail(BAD); return b;
    } });
  }
  return out;
}

const str = (v, n) => String(v ?? '').slice(0, n), num = (v) => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : null);
// Finds the Proofsheet site in a zip and lists its files. Nothing in the zip is trusted beyond its shape.
export async function openBundle(src) {
  const all = await readZip(src);
  // Finder and Explorer wrap a folder in another folder when they pack it again.
  const at = [...all.keys()].filter((n) => n === MANIFEST || n.endsWith('/' + MANIFEST)).sort((a, b) => a.length - b.length)[0];
  if (!at) fail('That zip does not hold a Proofsheet site. Pick one downloaded with "Export" in Proofsheet.');
  const root = at.slice(0, -MANIFEST.length), names = new Map([...all].filter(([n]) => n.startsWith(root)).map(([n, f]) => [n.slice(root.length), f]));
  let data; try { data = JSON.parse(utf.decode(await names.get(MANIFEST).get(12e6))); } catch (e) { fail(e instanceof SyntaxError ? BAD : e.message); }
  if (!data || typeof data !== 'object') fail(BAD);
  const bare = data.proofsheet !== 1, doc = bare ? data : data.doc; if (!doc || typeof doc !== 'object' || !Array.isArray(doc.pages)) fail(BAD); // The first server exports held the document alone.
  const groups = new Map();
  for (const [n, f] of names) {
    const m = n.match(/^(?:media\/\w{8,40}|proofsheet-files)\/([a-z0-9]{16})\/((?:(\d{1,5})\.(webp|jpg|png))|file\.([a-z0-9]{2,5}))$/); if (!m) continue;
    const g = groups.get(m[1]) || groups.set(m[1], { id: m[1], sizes: {}, file: null }).get(m[1]); if (m[3]) (g.sizes[m[4]] ??= new Map()).set(+m[3], { name: m[2], ...f }); else g.file ??= { name: m[2], ext: m[5], ...f };
  }
  const meta = new Map((Array.isArray(data.media) ? data.media : []).filter((m) => m && typeof m === 'object').map((m) => [m.id, m]));
  const media = [...groups.values()].slice(0, 5000).map((g) => {
    const m = meta.get(g.id) || {}; const fmt = Object.keys(g.sizes).sort((a, b) => g.sizes[b].size - g.sizes[a].size)[0];
    const files = fmt ? [...g.sizes[fmt]].sort((a, b) => a[0] - b[0]).map(([w, f]) => ({ w, ...f })) : [g.file];
    return { files, row: { id: g.id, name: str(m.name, 200) || `${g.id}.${fmt || g.file.ext}`, fmt: fmt || 'webp', widths: fmt ? files.map((f) => f.w) : [], ext: fmt ? (/^[a-z0-9]{2,5}$/.test(m.ext) ? m.ext : fmt) : g.file.ext, w: num(m.w), h: num(m.h), color: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : null, alt: str(m.alt, 500), created: num(m.created) || Date.now() } };
  });
  // Older exports left unused files out and did not list them, so there the document says what is needed.
  const used = data.from ? [...meta.keys()] : [...new Set(JSON.stringify(doc).match(/"[a-z0-9]{16}"/g) || [])].map((x) => x.slice(1, -1));
  // Old server exports did not say which pages had a password. Those pages are the ones with no web page in the zip.
  const guess = () => doc.pages.filter((p) => p?.kind === 'page' && (!p.access || p.access === 'public') && typeof p.id === 'string' && p.id !== doc.home && !names.has(`${p.slug}/index.html`)).map((p) => p.id);
  const locked = (bare ? guess() : Array.isArray(data.locked) ? data.locked : []).filter((x) => /^(\*|\w{1,20})$/.test(x)).slice(0, 500);
  const from = [data.from, data.siteId].find((x) => /^[a-z0-9]{16}$/.test(x)) || '';
  return { keys: bare ? {} : cleanKeys(data.keys), name: str((!bare && data.name) || doc.title || 'Portfolio', 80), from, updated: bare ? 0 : num(data.updated) || 0, repo: str(data.repo, 140), domain: str(data.domain, 200), doc, media, locked, missing: used.filter((x) => !groups.has(x)).length, pages: doc.pages.filter((p) => p?.kind !== 'item').length, bytes: media.reduce((n, m) => n + m.files.reduce((a, f) => a + f.size, 0), 0) };
}
// Custom code runs on the published site, so people should know when a file from somebody else contains some.
export const hasCode = (doc) => !!(doc.head || doc.pages.some((p) => p.head || (p.sections || []).some((s) => (s.blocks || []).some((b) => (b.kind === 'code' && b.html) || b.sec?.type === 'code'))));
