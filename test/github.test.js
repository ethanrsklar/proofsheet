import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeGitHub, KEY } from './fake-github.js';
import * as gh from '../web/github.js';
import { buildStatic, usesForm } from '../shared/static.js';
import { TEMPLATES } from '../shared/templates.js';
import { cleanDoc } from '../shared/render.js';
import { newSection } from '../shared/sections.js';
import { zip } from '../web/zip.js';

const real = globalThis.fetch; let gitHub; const calls = [];
globalThis.fetch = async (u, o = {}) => { calls.push([String(u), o]); const r = gitHub.handle(o.method || 'GET', String(u).replace('https://api.github.com', ''), o.headers || {}, o.body && JSON.parse(o.body)); return new Response(r.status === 204 ? null : JSON.stringify(r.json), { status: r.status, headers: r.headers }); };
test.after(() => { globalThis.fetch = real; });
const img = (n) => new Blob([new Uint8Array(4000).fill(n)]);
const make = (extra = {}) => async (origin) => ({ text: { 'index.html': `<p>${origin}`, '.nojekyll': '', 'proofsheet-site.json': '{}' }, bin: { 'media/a.webp': img(1), 'media/b.webp': img(2), ...extra } });
const none = () => {};

test('only fine-grained keys are accepted', () => {
  for (const k of ['ghp_' + 'a'.repeat(36), 'gho_' + 'a'.repeat(36)]) assert.throws(() => gh.setKey('ada/portfolio', k), /every repository/);
  for (const k of ['', 'hello', 'github_pat_', KEY + '\r\nx: y']) assert.throws(() => gh.setKey('ada/portfolio', k));
  assert.equal(gh.hasKey('ada/portfolio'), false);
});
test('repository names and domains', () => {
  for (const r of ['ada/portfolio', 'https://github.com/ada/portfolio', 'github.com/ada/portfolio.git', 'ada/portfolio/']) assert.equal(gh.parseRepo(r), 'ada/portfolio', r);
  for (const r of ['', 'ada', 'ada/../x', 'ada/b/c', '-a/b', 'a/..', 'a/b?x=1']) assert.throws(() => gh.parseRepo(r), undefined, r);
  assert.equal(gh.cleanDomain('https://WWW.Jane.com/x'), 'www.jane.com'); for (const d of ['x', 'a b.com', 'ada.github.io']) assert.throws(() => gh.cleanDomain(d));
  assert.equal(gh.pagesUrl('Ada/Work'), 'https://ada.github.io/Work'); assert.equal(gh.pagesUrl('Ada/ada.github.io'), 'https://ada.github.io');
});
test('first publish to an empty repository, then only what changed', async () => {
  gitHub = new FakeGitHub(); gh.setKey('ada/portfolio', KEY); const site = { repo: 'ada/portfolio', domain: '' };
  gitHub.limitOnce = false; const r = await gh.publish(site, make(), none); assert.equal(r.url, 'https://ada.github.io/portfolio/');
  let f = gitHub.files(); assert.equal(f['index.html'].toString(), '<p>https://ada.github.io/portfolio'); assert.equal(f['media/b.webp'][0], 2); assert.ok('.nojekyll' in f && 'README.md' in f); assert.deepEqual(gitHub.pages.source, { branch: 'main', path: '/' });
  gitHub.log = []; gitHub.limitOnce = true; const o = await make({ 'media/c.webp': img(3) })('x'); delete o.bin['media/a.webp'];
  await gh.publish(site, async () => o, none); assert.equal(gitHub.log.filter((l) => l === 'POST /git/blobs').length, 2, 'one new file, retried once after a pause');
  f = gitHub.files(); assert.ok(!('media/a.webp' in f), 'removed files go away'); assert.ok('README.md' in f, 'the README stays');
});
test('custom domain is set and removed', async () => {
  await gh.publish({ repo: 'ada/portfolio', domain: 'jane.com' }, make(), none); assert.equal(gitHub.pages.cname, 'jane.com'); assert.equal(gitHub.files().CNAME.toString(), 'jane.com\n'); assert.match(gitHub.files()['index.html'].toString(), /https:\/\/jane.com/);
  gitHub.pages.https_certificate = { state: 'approved' }; await gh.publish({ repo: 'ada/portfolio', domain: 'jane.com' }, make(), none); assert.equal(gitHub.pages.https_enforced, true);
  const r = await gh.publish({ repo: 'ada/portfolio', domain: '' }, make(), none); assert.equal(gitHub.pages.cname, null); assert.ok(!('CNAME' in gitHub.files())); assert.equal(r.url, 'https://ada.github.io/portfolio');
});
test('never replaces a repository that holds something else, or a private one', async () => {
  gitHub = new FakeGitHub({ files: { 'index.js': 'x', 'README.md': 'x' } }); await assert.rejects(gh.publish({ repo: 'ada/portfolio' }, make(), none), /already has other files/); assert.deepEqual(Object.keys(gitHub.files()), ['README.md', 'index.js']);
  gitHub = new FakeGitHub({ isPrivate: true }); await assert.rejects(gh.publish({ repo: 'ada/portfolio' }, make(), none), /private/);
});
test('a refused key is forgotten, and keys only ever go to api.github.com in a header', async () => {
  gitHub = new FakeGitHub(); gh.setKey('ada/portfolio', KEY.replace('A1', 'ZZ')); await assert.rejects(gh.publish({ repo: 'ada/portfolio' }, make(), none), /did not accept/); assert.equal(gh.hasKey('ada/portfolio'), false);
  assert.ok(calls.length > 20); for (const [u, o] of calls) { assert.ok(u.startsWith('https://api.github.com/repos/')); assert.ok(!u.includes('github_pat_') && !(o.body || '').includes('github_pat_')); assert.equal(o.credentials, 'omit'); }
});
test('static pages link to each other and to every file they need', () => {
  for (const t of TEMPLATES) for (const origin of ['', 'https://ada.github.io/work']) {
    const { text, files } = buildStatic({ doc: t.doc, media: {}, siteId: 'x', origin, pretty: !!origin }); assert.ok('.nojekyll' in text);
    for (const [name, html] of Object.entries(text)) if (name.endsWith('.html')) {
      // A zip's 404.html links from the top of the domain, where hosts serve an uploaded site.
      const top = name === '404.html' && !origin;
      if (!top) assert.doesNotMatch(html, /(href|src)="\/(?!work\/)/, name); const base = new URL(name, 'https://ada.github.io/work/');
      for (const [, u] of html.matchAll(/(?:href|src)="([^"#:]+)"/g)) { const p = decodeURIComponent(new URL(u, name === '404.html' ? 'https://ada.github.io/any/deep/page' : base).pathname).replace(top ? /^\// : '/work/', ''); const want = p === '' || p.endsWith('/') ? p + 'index.html' : p; assert.ok(want in text || files.includes('/' + want), `${t.id} ${name} -> ${u}`); }
    }
  }
});
test('contact forms on static sites', () => {
  const doc = (x) => cleanDoc({ pages: [{ title: 'C', sections: [newSection('contact', x)] }] }); const html = (d) => buildStatic({ doc: d, media: {}, siteId: 'x' }).text['index.html'];
  assert.equal(usesForm(doc({})), true); assert.doesNotMatch(html(doc({})), /<form/); assert.equal(usesForm(doc({ email: 'a@b.co' })), false); assert.match(html(doc({ email: 'a@b.co' })), /href="mailto:a@b.co"/);
  const h = html(doc({ endpoint: 'https://formspree.io/f/abc' })); assert.match(h, /<form class="cf" data-ext method="post" action="https:\/\/formspree.io\/f\/abc">/); assert.match(h, /name="email"/); assert.doesNotMatch(html(doc({ endpoint: 'javascript:alert(1)' })), /javascript:/);
});
test('zip', async () => { const b = Buffer.from(await (await zip({ 'a/é.txt': 'hi', 'b.bin': img(1) })).arrayBuffer()); assert.equal(b.readUInt32LE(0), 0x04034b50); assert.equal(b.readUInt16LE(b.length - 12), 2); assert.ok(b.includes('a/é.txt')); });
