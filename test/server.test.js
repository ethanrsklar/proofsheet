import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import sharp from 'sharp';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-'));
Object.assign(process.env, { DATA_DIR: dir, BASE_URL: 'http://app.test', SITES_DOMAIN: 'sites.test', CNAME_TARGET: 'sites.test', SERVER_IPV4: '203.0.113.7', QUOTA_MB: '4', SMTP_URL: '', SIGNUPS: 'open', ALLOW_CUSTOM_CODE: 'true', TRUST_PROXY: 'true' });
const { server } = await import('../server/index.js');
const { setResolver, checkDomain, normDomain } = await import('../server/domains.js');
const { one } = await import('../server/db.js');
let l, port; let ip = 0;
before(() => new Promise((r) => { l = server.listen(0, '127.0.0.1', () => { port = l.address().port; r(); }); }));
after(() => { l.close(); fs.rmSync(dir, { recursive: true, force: true }); });

function req(method, url, { host = 'app.test', body, headers = {}, cookie } = {}) {
  return new Promise((res, rej) => {
    const isBuf = Buffer.isBuffer(body); const data = body == null ? null : isBuf || typeof body === 'string' ? body : JSON.stringify(body);
    const r = http.request({ port, host: '127.0.0.1', method, path: url, headers: { host, ...(data && !isBuf && typeof body !== 'string' ? { 'content-type': 'application/json' } : {}), ...(data ? { 'content-length': Buffer.byteLength(data) } : {}), ...(cookie ? { cookie } : {}), ...headers } }, (x) => {
      const ch = []; x.on('data', (c) => ch.push(c)); x.on('end', () => { const buf = Buffer.concat(ch); let json; try { json = JSON.parse(buf); } catch {} res({ status: x.statusCode, headers: x.headers, buf, text: buf.toString(), json }); });
    });
    r.on('error', rej); r.end(data);
  });
}
const client = () => {
  let cookie = ''; const addr = `10.0.0.${++ip}`;
  const f = async (m, u, body, headers = {}) => { const r = await req(m, '/api' + u, { body, cookie, headers: { 'x-proofsheet': '1', 'x-forwarded-for': addr, ...headers } }); const c = r.headers['set-cookie']?.[0]; if (c) cookie = c.split(';')[0]; return r; };
  f.up = (site, name, buf) => { const b = 'XBOUND'; return f('POST', `/sites/${site}/media`, Buffer.concat([Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/octet-stream\r\n\r\n`), buf, Buffer.from(`\r\n--${b}--\r\n`)]), { 'content-type': `multipart/form-data; boundary=${b}` }); };
  return f;
};
const A = client(), B = client(); let site, siteB;

test('accounts', async () => {
  assert.equal((await A('POST', '/signup', { email: 'a@x.co', password: 'short' })).status, 400);
  const a = await A('POST', '/signup', { email: 'a@x.co', password: 'longenough1' }); assert.equal(a.json.user.admin, true);
  const b = await B('POST', '/signup', { email: 'b@x.co', password: 'longenough1' }); assert.equal(b.json.user.admin, false);
  assert.equal((await client()('POST', '/signup', { email: 'A@x.co', password: 'longenough1' })).status, 409);
  assert.equal((await client()('POST', '/login', { email: 'a@x.co', password: 'nope' })).status, 401);
  assert.match((await client()('POST', '/login', { email: 'a@x.co', password: 'longenough1' })).headers['set-cookie'][0], /HttpOnly.*SameSite=Lax/i);
  assert.equal((await client()('GET', '/sites')).status, 401);
  assert.equal((await B('GET', '/admin')).status, 403);
});
test('login attempts are limited', async () => { const c = client(); let s; for (let i = 0; i < 12; i++) s = (await c('POST', '/login', { email: 'a@x.co', password: 'bad' })).status; assert.equal(s, 429); });
test('cross-site writes are blocked', async () => {
  assert.equal((await A('POST', '/sites', { name: 'x' }, { 'x-proofsheet': '' })).status, 403);
  assert.equal((await A('POST', '/sites', { name: 'x' }, { origin: 'http://evil.sites.test' })).status, 403);
});
test('create, edit, conflict, publish', async () => {
  site = (await A('POST', '/sites', { name: 'Ada Lumen', template: 'feature' })).json.site; siteB = (await B('POST', '/sites', { name: 'Bea', template: 'blank' })).json.site;
  assert.equal(site.slug, 'ada-lumen');
  assert.equal((await req('GET', '/', { host: 'ada-lumen.sites.test' })).status, 404);
  site.doc.pages[0].sections[0].blocks.find((b) => b.kind === 'heading').words = 'Hello <world>';
  const r = await A('PUT', `/sites/${site.id}/draft`, { rev: site.rev, doc: site.doc }); assert.equal(r.status, 200);
  assert.equal((await A('PUT', `/sites/${site.id}/draft`, { rev: site.rev, doc: site.doc })).status, 409);
  await A('POST', `/sites/${site.id}/publish`);
  const h = await req('GET', '/', { host: 'ada-lumen.sites.test', headers: { 'user-agent': 'Mozilla/5.0' } });
  assert.equal(h.status, 200); assert.match(h.text, /Hello &lt;world&gt;/); assert.match(h.text, /<link rel="canonical" href="http:\/\/ada-lumen.sites.test\/">/);
  assert.equal((await req('GET', '/about', { host: 'ada-lumen.sites.test' })).status, 200); assert.equal((await req('GET', '/nope', { host: 'ada-lumen.sites.test' })).status, 404); assert.equal((await req('GET', '/%ff', { host: 'ada-lumen.sites.test' })).status, 404);
  assert.match((await req('GET', '/sitemap.xml', { host: 'ada-lumen.sites.test' })).text, /ada-lumen.sites.test\/about/);
  assert.equal((await A('GET', `/sites/${site.id}/views`)).json.days[0].n, 1);
});
test('one account cannot touch another account\'s site', async () => {
  for (const [m, u, b] of [['GET', ''], ['PUT', '/draft', { rev: 1, doc: {} }], ['PATCH', '', { slug: 'zzz' }], ['POST', '/publish', {}], ['DELETE', ''], ['GET', '/export'], ['GET', '/messages'], ['GET', '/media'], ['POST', '/domains', { domain: 'x.com' }]]) assert.equal((await B(m, `/sites/${site.id}${u}`, b)).status, 404, m + u);
});
test('the app API is not reachable on site hostnames', async () => { const r = await req('GET', '/api/config', { host: 'ada-lumen.sites.test' }); assert.equal(r.json, undefined); });
test('addresses', async () => {
  for (const s of ['www', 'a', 'a--b', '-ab', 'a.b', 'bea']) assert.notEqual((await A('PATCH', `/sites/${site.id}`, { slug: s })).status, 200, s);
  assert.equal((await A('PATCH', `/sites/${site.id}`, { slug: 'lumen' })).status, 200); assert.equal((await req('GET', '/', { host: 'lumen.sites.test' })).status, 200);
});
let pic;
test('images are resized and stripped of location data', async () => {
  const src = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#c06040' } }).withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '40/1 15/1 0/1' }, IFD0: { Copyright: 'SECRETMARK' } }).jpeg().toBuffer();
  const r = await A.up(site.id, 'ünï x.jpg', src); assert.equal(r.status, 200, r.text); pic = r.json.media;
  assert.deepEqual(pic.widths, [480, 960, 1200]); assert.equal(pic.kind, 'image');
  const u = `/media/${site.id}/${pic.id}/960.webp`; const g = await req('GET', u, { host: 'lumen.sites.test' });
  assert.equal(g.status, 200); assert.equal(g.headers['content-type'], 'image/webp'); assert.ok(!g.buf.includes('SECRETMARK')); assert.equal((await sharp(g.buf).metadata()).exif, undefined);
  for (const bad of [`/media/${site.id}/${pic.id}/original.jpg`, `/media/${site.id}/../../proofsheet.db`, `/media/${site.id}/${pic.id}/..%2f..%2f..%2fsecret`]) assert.equal((await req('GET', bad, { host: 'lumen.sites.test' })).status, 404, bad);
  await B('POST', `/sites/${siteB.id}/publish`); assert.equal((await req('GET', u, { host: 'bea.sites.test' })).status, 404);
  assert.ok((await A('GET', `/sites/${site.id}/media/${pic.id}/original`)).buf.includes('SECRETMARK'));
});
test('SVG is served locked down, HTML is refused, quota holds', async () => {
  const s = await A.up(site.id, 'logo.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script><rect width="10" height="10"/></svg>'));
  assert.equal(s.json.media.ext, 'svg'); const g = await req('GET', `/media/${site.id}/${s.json.media.id}/file.svg`); assert.match(g.headers['content-security-policy'], /sandbox/); assert.equal(g.headers['x-content-type-options'], 'nosniff');
  assert.equal((await A.up(site.id, 'x.jpg', Buffer.from('<html><script>alert(1)</script></html>'))).status, 415);
  assert.equal((await A.up(site.id, 'big.mp4', Buffer.concat([Buffer.from('\0\0\0\x18ftypmp42'), Buffer.alloc(5 * 1048576)]))).status, 413);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'tmp')), []);
  const v = await A.up(site.id, 'ok.mp4', Buffer.concat([Buffer.from('\0\0\0\x18ftypmp42'), Buffer.alloc(1000)])); assert.equal(v.json.media.kind, 'video');
  const part = await req('GET', `/media/${site.id}/${v.json.media.id}/file.mp4`, { headers: { range: 'bytes=0-99' } }); assert.equal(part.status, 206); assert.equal(part.buf.length, 100);
});
test('contact form', async () => {
  const c = site.doc.pages.find((p) => p.title === 'Contact'), s = c.sections[0].blocks[0].sec; const host = 'lumen.sites.test'; const send = (b, i = 1) => req('POST', '/_ps/form', { host, body: { page: c.id, section: s.id, t: 5000, ...b }, headers: { 'x-forwarded-for': '9.9.9.' + i } });
  assert.equal((await send({ f0: 'Jo', f1: 'bad', f2: 'hi' })).status, 400); assert.equal((await send({ f0: 'Jo', f1: 'jo@x.co' })).status, 400);
  assert.equal((await send({ f0: 'Jo', f1: 'jo@x.co', f2: 'hi', extra: 'x' })).status, 200); assert.equal((await send({ f0: 'Bot', f1: 'jo@x.co', f2: 'spam', website: 'x' }, 2)).status, 200);
  const m = (await A('GET', `/sites/${site.id}/messages`)).json.messages; assert.equal(m.length, 1); assert.deepEqual(m[0].data.map((d) => d.value), ['Jo', 'jo@x.co', 'hi']);
});
test('password pages', async () => {
  const host = 'lumen.sites.test', p = site.doc.pages.find((x) => x.title === 'Stories'); await A('PUT', `/sites/${site.id}/locks/${p.id}`, { password: 'opensesame' });
  const g = await req('GET', '/stories', { host }); assert.equal(g.status, 401); assert.doesNotMatch(g.text, /Salt flats|demo\/dunes/); assert.doesNotMatch((await req('GET', '/sitemap.xml', { host })).text, /stories/);
  const post = (password) => req('POST', '/_ps/unlock', { host, body: `page=${p.id}&password=${password}`, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal((await post('wrong')).status, 401); const ok = await post('opensesame'); assert.equal(ok.status, 303); const cookie = ok.headers['set-cookie'][0].split(';')[0];
  assert.match((await req('GET', '/stories', { host, cookie })).text, /Salt flats/);
  await A('PUT', `/sites/${site.id}/locks/${p.id}`, { password: 'changed-it' }); assert.equal((await req('GET', '/stories', { host, cookie })).status, 401);
  const z = (await A('GET', `/sites/${site.id}/export`)).buf; assert.ok(!z.includes('stories/index.html')); assert.ok(z.includes('about/index.html'));
});
test('custom domains', async () => {
  const zone = {}; const R = (k) => async (n) => { const v = zone[`${k} ${n}`]; if (!v) throw new Error('ENOTFOUND'); return v; };
  setResolver({ resolve4: R('A'), resolve6: R('AAAA'), resolveCname: R('CNAME'), resolveTxt: R('TXT') });
  for (const d of ['localhost', '127.0.0.1', 'a.sites.test', 'app.test', 'x y.com', 'http://']) assert.notEqual((await A('POST', `/sites/${site.id}/domains`, { domain: d })).status, 200, d);
  assert.equal(normDomain('https://JaneDoe.com/path'), 'janedoe.com'); assert.equal(normDomain('bücher.de'), 'xn--bcher-kva.de');
  const a = (await A('POST', `/sites/${site.id}/domains`, { domain: 'www.janedoe.com' })).json.domain; const txt = a.records.find((r) => r.type === 'TXT'); assert.equal(txt.name, '_proofsheet.janedoe.com'); assert.ok(a.records.some((r) => r.type === 'A' && r.value === '203.0.113.7'));
  zone['A www.janedoe.com'] = ['203.0.113.7'];
  assert.equal((await A('POST', `/sites/${site.id}/domains/${a.id}/check`)).json.result.verified, false, 'pointing alone does not prove ownership');
  assert.equal((await req('GET', '/', { host: 'janedoe.com' })).status, 404); assert.equal((await req('GET', '/_internal/tls-check?domain=janedoe.com')).status, 404);
  zone['TXT _proofsheet.janedoe.com'] = [[txt.value]];
  const r = (await A('POST', `/sites/${site.id}/domains/${a.id}/check`)).json.result; assert.ok(r.verified && r.pointing && r.primary);
  assert.equal((await req('GET', '/_internal/tls-check?domain=www.janedoe.com')).status, 200); assert.equal((await req('GET', '/_internal/tls-check?domain=lumen.sites.test')).status, 200); assert.equal((await req('GET', '/_internal/tls-check?domain=nobody.sites.test')).status, 404);
  assert.equal((await req('GET', '/', { host: 'www.janedoe.com' })).status, 200);
  const red = await req('GET', '/about?x=1', { host: 'lumen.sites.test' }); assert.equal(red.status, 302); assert.equal(red.headers.location, 'http://www.janedoe.com/about?x=1'); assert.equal((await req('GET', '//evil.com', { host: 'janedoe.com' })).headers.location, 'http://www.janedoe.com/evil.com');
  // A second account claims the same domain. Background checks leave it alone; DNS control wins on an explicit check.
  const b = (await B('POST', `/sites/${siteB.id}/domains`, { domain: 'janedoe.com' })).json.domain; assert.equal((await B('POST', `/sites/${siteB.id}/domains/${b.id}/check`)).json.result.verified, false);
  zone['TXT _proofsheet.janedoe.com'] = [[b.records[0].value]]; await checkDomain(one('SELECT * FROM domains WHERE id=?', b.id)); assert.equal(one('SELECT verified v FROM domains WHERE id=?', b.id).v, null);
  assert.equal((await B('POST', `/sites/${siteB.id}/domains/${b.id}/check`)).json.result.verified, true); assert.equal(one('SELECT count(*) n FROM domains WHERE domain=? AND verified IS NOT NULL', 'janedoe.com').n, 1);
});
test('versions, duplicate, unpublish', async () => {
  const v = (await A('GET', `/sites/${site.id}/versions`)).json.versions; assert.equal(v.length, 1); assert.equal((await A('POST', `/sites/${site.id}/versions/${v[0].id}/restore`)).status, 200);
  const d = (await A('POST', `/sites/${site.id}/duplicate`)).json.site; assert.ok(d.media[pic.id]); assert.equal((await req('GET', `/media/${d.id}/${pic.id}/480.webp`)).status, 200); assert.equal((await A('DELETE', `/sites/${d.id}`)).status, 200); assert.ok(!fs.existsSync(path.join(dir, 'media', d.id)));
  await A('POST', `/sites/${site.id}/unpublish`); assert.equal((await req('GET', '/', { host: 'lumen.sites.test' })).status, 404);
});
test('administration', async () => {
  const bid = (await A('GET', '/admin')).json.users.find((u) => u.email === 'b@x.co').id;
  await A('PATCH', '/admin/settings', { signups: 'invite' }); const N = client(); assert.equal((await N('POST', '/signup', { email: 'c@x.co', password: 'longenough1' })).status, 403);
  const code = (await A('POST', '/admin/invites', { note: 'C' })).json.code; assert.equal((await N('POST', '/signup', { email: 'c@x.co', password: 'longenough1', invite: code })).status, 200); assert.equal((await client()('POST', '/signup', { email: 'd@x.co', password: 'longenough1', invite: code })).status, 403);
  const url = (await A('POST', `/admin/users/${bid}/reset`)).json.url; const t = url.split('#')[1]; assert.equal((await client()('POST', '/reset', { token: t, password: 'brandnewpass' })).status, 200); assert.equal((await client()('POST', '/reset', { token: t, password: 'brandnewpass' })).status, 400); assert.equal((await B('GET', '/sites')).status, 401, 'old sessions end');
  await A('PATCH', `/admin/users/${bid}`, { suspended: true }); assert.equal((await req('GET', '/', { host: 'bea.sites.test' })).status, 403); assert.equal((await client()('POST', '/login', { email: 'b@x.co', password: 'brandnewpass' })).status, 403);
  assert.equal((await A('DELETE', '/me', { password: 'longenough1' })).status, 400, 'last administrator');
  assert.equal((await A('DELETE', `/admin/users/${bid}`)).status, 200);
});
