// Minimal streaming zip writer (stored, no compression). Images and video do not compress anyway.
import { crc32 } from 'node:zlib';
export class Zip {
  constructor(out) { this.out = out; this.at = 0; this.dir = []; }
  async write(b) { this.at += b.length; if (!this.out.write(b)) await new Promise((r, j) => { const ok = () => { this.out.off('close', no); r(); }; const no = () => { this.out.off('drain', ok); j(new Error('closed')); }; this.out.once('drain', ok); this.out.once('close', no); }); }
  async add(name, data) {
    data = Buffer.from(data);
    const n = Buffer.from(name), h = Buffer.alloc(30), crc = crc32(data);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0x21, 12);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    this.dir.push({ n, crc, size: data.length, at: this.at });
    await this.write(Buffer.concat([h, n])); await this.write(data);
  }
  async end() {
    const start = this.at;
    for (const f of this.dir) {
      const h = Buffer.alloc(46);
      h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6); h.writeUInt16LE(0x0800, 8); h.writeUInt16LE(0x21, 14);
      h.writeUInt32LE(f.crc, 16); h.writeUInt32LE(f.size, 20); h.writeUInt32LE(f.size, 24); h.writeUInt16LE(f.n.length, 28); h.writeUInt32LE(f.at, 42);
      await this.write(Buffer.concat([h, f.n]));
    }
    const e = Buffer.alloc(22);
    e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(this.dir.length, 8); e.writeUInt16LE(this.dir.length, 10); e.writeUInt32LE(this.at - start, 12); e.writeUInt32LE(start, 16);
    await this.write(e); this.out.end();
  }
}
