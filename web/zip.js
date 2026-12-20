// Minimal zip writer (stored, no compression). Takes { path: string | Blob } and returns a Blob.
const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n; });
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = (c >>> 8) ^ T[(c ^ b[i]) & 255]; return ~c >>> 0; };
const bytes = (size, set) => { const v = new DataView(new ArrayBuffer(size)); for (const [at, n, w] of set) w === 2 ? v.setUint16(at, n, true) : v.setUint32(at, n, true); return v.buffer; };
export async function zip(files) {
  const out = [], dir = []; let at = 0; const enc = new TextEncoder();
  for (const [name, v] of Object.entries(files)) {
    const n = enc.encode(name), d = typeof v === 'string' ? enc.encode(v) : new Uint8Array(await v.arrayBuffer()), c = crc(d);
    out.push(bytes(30, [[0, 0x04034b50], [4, 20, 2], [6, 0x800, 2], [12, 0x21, 2], [14, c], [18, d.length], [22, d.length], [26, n.length, 2]]), n, v instanceof Blob ? v : d);
    dir.push(bytes(46, [[0, 0x02014b50], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [14, 0x21, 2], [16, c], [20, d.length], [24, d.length], [28, n.length, 2], [42, at]]), n);
    at += 30 + n.length + d.length;
  }
  const size = dir.reduce((a, x) => a + x.byteLength, 0), count = dir.length / 2;
  return new Blob([...out, ...dir, bytes(22, [[0, 0x06054b50], [8, count, 2], [10, count, 2], [12, size], [16, at]])], { type: 'application/zip' });
}
// Lets shared/bundle.js read a zip the person picked.
export const source = (file) => ({
  size: file.size, crc, read: async (at, n) => new Uint8Array(await file.slice(at, at + n).arrayBuffer()),
  async inflate(b, max) {
    const r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = new Uint8Array(max); let n = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; if (n + value.length > max) { r.cancel().catch(() => {}); throw new Error('too long'); } out.set(value, n); n += value.length; } return out.subarray(0, n);
  }
});
