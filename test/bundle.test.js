import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { zip, source } from '../web/zip.js';
import { openBundle, readZip, MANIFEST } from '../shared/bundle.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pz-'));
Object.assign(process.env, { DATA_DIR: dir, BASE_URL: 'http://app.test', SITES_DOMAIN: 'sites.test', QUOTA_MB: '6', SMTP_URL: '', SIGNUPS: 'open', ALLOW_CUSTOM_CODE: 'true' });
const { server } = await import('../server/index.js'); const { one, all } = await import('../server/db.js');
let l, base; before(() => new Promise((r) => { l = server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${l.address().port}`; r(); }); })); after(() => { l.close(); fs.rmSync(dir, { recursive: true, force: true }); });
// fetch cannot set the Host header, so this uses plain requests.
const http = await import('node:http');
const send = (method, url, { body, cookie = '', type = 'application/json', host = 'app.test' } = {}) => new Promise((ok, no) => { const r = http.request(base + url, { method, headers: { host, cookie, 'x-proofsheet': '1', ...(body ? { 'content-type': type, 'content-length': body.length } : {}) } }, (x) => { const c = []; x.on('data', (b) => c.push(b)); x.on('end', () => { const buf = Buffer.concat(c); let json; try { json = JSON.parse(buf); } catch {} ok({ status: x.statusCode, buf, json, cookie: x.headers['set-cookie']?.[0]?.split(';')[0] }); }); }); r.on('error', no); r.end(body); });
const user = async (email) => { const { cookie } = await send('POST', '/api/signup', { body: Buffer.from(JSON.stringify({ email, password: 'longenough1' })) }); return (m, u, b, type) => send(m, '/api' + u, { cookie, type, body: b == null ? undefined : Buffer.isBuffer(b) ? b : Buffer.from(JSON.stringify(b)) }); };
const put = (f, z, into = '') => f('POST', '/import' + into, z, 'application/zip');
const up = (f, id, name, buf) => f('POST', `/sites/${id}/media`, Buffer.concat([Buffer.from(`--XB\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: x/y\r\n\r\n`), buf, Buffer.from('\r\n--XB--\r\n')]), 'multipart/form-data; boundary=XB');
const buf = async (o) => Buffer.from(await (await zip(o)).arrayBuffer());
const files = async (b) => { const z = await readZip(source(new Blob([b]))); const o = {}; for (const [n, f] of z) o[n] = new Blob([await f.get(1e8)]); return o; };
let A, B, site, pic, spare, out;

test('an export holds the whole site', async () => {
  A = await user('a@x.co'); B = await user('b@x.co'); site = (await A('POST', '/sites', { name: 'Ada', template: 'kiln' })).json.site; const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"/>');
  pic = (await up(A, site.id, 'beach.jpg', await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#246' } }).jpeg().toBuffer())).json.media; spare = (await up(A, site.id, 'mark.svg', svg)).json.media; await A('PATCH', `/sites/${site.id}/media/${pic.id}`, { alt: 'A beach' });
  site.doc.pages.find((p) => p.title === 'About').sections[0].blocks[0].words = 'Changed'; site.doc.shareImage = pic.id; await A('PUT', `/sites/${site.id}/draft`, { rev: site.rev, doc: site.doc }); await A('PUT', `/sites/${site.id}/locks/about`, { password: 'secret99' });
  out = (await A('GET', `/sites/${site.id}/export`)).buf; const z = await files(out); assert.ok(z['index.html'] && z['README.txt']); assert.ok(!z['about/index.html']); assert.ok(Object.keys(z).some((n) => n.endsWith(`${spare.id}/file.svg`)), 'unused files come along'); assert.ok(!Object.keys(z).some((n) => /original/.test(n)), 'originals may hold a location, so they stay');
  assert.ok(!out.includes('s1$'), 'no password hashes'); const m = JSON.parse(await z[MANIFEST].text()); assert.equal(m.from, site.id); assert.deepEqual(m.locked, ['about']);
});
test('another account opens it with nothing lost', async () => {
  const r = await put(B, out); assert.equal(r.status, 200, r.buf.toString()); const n = r.json.site; assert.notEqual(n.id, site.id); assert.equal(n.from, site.id); assert.equal(r.json.lost, 0); assert.deepEqual(r.json.locked, ['About']);
  const g = (await B('GET', '/sites/' + n.id)).json; assert.deepEqual(g.site.doc, (await A('GET', '/sites/' + site.id)).json.site.doc); assert.deepEqual(g.locks, ['about']); const m = g.site.media[pic.id]; assert.deepEqual([m.name, m.alt, m.w, m.h, m.widths], ['beach.jpg', 'A beach', 1200, 800, pic.widths]); assert.equal(g.site.media[spare.id].kind, 'image');
  assert.equal((await send('GET', `/media/${n.id}/${pic.id}/480.webp`)).status, 200); assert.equal((await B('GET', `/sites/${n.id}/media/${pic.id}/original`)).status, 200);
  await B('POST', `/sites/${n.id}/publish`); const at = (p) => send('GET', p, { host: `${n.slug}.sites.test` }); assert.equal((await at('/')).status, 200); assert.equal((await at('/about')).status, 401, 'the password page stays shut');
  const back = await files((await B('GET', `/sites/${n.id}/export`)).buf); assert.equal(JSON.parse(await back[MANIFEST].text()).from, site.id, 'it stays the same site however often it travels');
});
test('a zip can update a site that is already here', async () => {
  const z = await files(out), m = JSON.parse(await z[MANIFEST].text()); m.doc.title = 'From the laptop'; z[MANIFEST] = JSON.stringify(m); const b = await buf(z); assert.equal((await put(B, b, '?into=' + site.id)).status, 404, 'only your own sites');
  const r = await put(A, b, '?into=' + site.id); assert.equal(r.status, 200); assert.equal(r.json.site.id, site.id); assert.deepEqual(r.json.locked, [], 'it already has a password here'); const g = (await A('GET', '/sites/' + site.id)).json; assert.equal(g.site.doc.title, 'From the laptop'); assert.equal(Object.keys(g.site.media).length, 2);
  const v = (await A('GET', `/sites/${site.id}/versions`)).json.versions; assert.equal(v[0].note, 'zip'); const old = (await A('POST', `/sites/${site.id}/versions/${v[0].id}/restore`)).json.site; assert.notEqual(old.doc.title, 'From the laptop');
});
test('repacked folders and older exports open', async () => {
  const z = await files(out); const again = Object.fromEntries(Object.entries(z).map(([n, b]) => ['ada 2/' + n, b])); again['__MACOSX/ada 2/._index.html'] = 'x'; assert.equal((await put(B, await buf(again))).status, 200);
  const m = JSON.parse(await z[MANIFEST].text()); const bare = await openBundle(source(await zip({ ...z, [MANIFEST]: JSON.stringify(m.doc) }))); assert.deepEqual(bare.locked, ['about']); assert.equal(bare.media.length, 2); assert.equal(bare.name, m.doc.title);
  const lone = await openBundle(source(await zip({ [MANIFEST]: JSON.stringify({ ...m, locked: [] }) }))); assert.equal(lone.missing, 2);
});
test('bad zips are refused and leave nothing behind', async () => {
  const n = () => [one('SELECT count(*) n FROM sites').n, one('SELECT count(*) n FROM media').n, fs.readdirSync(path.join(dir, 'media')).length, fs.readdirSync(path.join(dir, 'tmp')).length]; const was = n(); const id = 'a'.repeat(16), z = await files(out), m = JSON.parse(await z[MANIFEST].text());
  const bent = Buffer.from(out); bent[out.length - 22 + 16] ^= 9; const flip = Buffer.from(out); flip[flip.indexOf('"proofsheet": 1')] ^= 1;
  for (const b of [Buffer.from('hello'), Buffer.alloc(30), out.subarray(0, 5000), bent, flip, await buf({ 'index.html': 'x' }), await buf({ [MANIFEST]: '{"proofsheet":1}' }), await buf({ [MANIFEST]: '[1' })]) { const r = await put(B, b); assert.equal(r.status, 400, r.buf.toString()); assert.ok(r.json.error.length > 10); }
  const big = {}; for (let i = 0; i < 4; i++) big[`proofsheet-files/${'b'.repeat(15)}${i}/1200.webp`] = new Blob([await sharp(Buffer.from(Uint8Array.from({ length: 1200 * 900 * 3 }, () => Math.random() * 256)), { raw: { width: 1200, height: 900, channels: 3 } }).webp({ quality: 100, lossless: true }).toBuffer()]);
  assert.equal((await put(B, await buf({ [MANIFEST]: JSON.stringify(m), ...big }))).status, 413); assert.deepEqual(n(), was);
  // Files that are not what they claim to be are dropped, and the rest still opens.
  const r = await put(B, await buf({ [MANIFEST]: JSON.stringify({ ...m, media: [{ id, kind: 'image', ext: 'webp' }] }), [`proofsheet-files/${id}/640.webp`]: '<script>1</script>', [`proofsheet-files/${'c'.repeat(16)}/file.html`]: '<script>1</script>', '../../evil.txt': 'x', [`media/${id}/../../x/640.webp`]: 'x' })); assert.equal(r.status, 200); assert.equal(r.json.lost, 2); assert.equal(Object.keys(r.json.site ? (await B('GET', '/sites/' + r.json.site.id)).json.site.media : {}).length, 0);
  assert.ok(!all('SELECT mime FROM media').some((x) => /html/.test(x.mime)));
});
