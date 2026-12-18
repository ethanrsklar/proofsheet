import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanRich } from '../shared/sanitize.js';
import { safeUrl, embedInfo, setPath } from '../shared/util.js';
import { cleanDoc, makeCtx, renderPage } from '../shared/render.js';
import { TEMPLATES } from '../shared/templates.js';
import { SECTIONS, newSection } from '../shared/sections.js';

test('rich text keeps formatting and drops everything else', () => {
  assert.equal(cleanRich('<div>Hi <b>there</b></div>'), '<p>Hi <strong>there</strong></p>');
  assert.equal(cleanRich('<p onclick="x()" style="color:red">a</p>'), '<p>a</p>');
  assert.equal(cleanRich('<a href="page:abc123">x</a>'), '<a href="page:abc123">x</a>');
  assert.equal(cleanRich('<p>a<em>b'), '<p>a<em>b</em></p>');
});
test('rich text cannot carry script', () => {
  const attacks = ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '<a href="javascript:alert(1)">x</a>', '<a href="java&#115;cript:alert(1)">x</a>', '<a href=" &#x6a;avascript:alert(1)">x</a>', '<svg><script>alert(1)</script></svg>', '<scr<script></script>ipt>alert(1)</script>', '<p/onmouseover=alert(1)>x', '<<script>script>alert(1)<</script>/script>', '&lt;script&gt;alert(1)&lt;/script&gt;', '<a href="data:text/html,<script>alert(1)</script>">x</a>', '<a href=\'x" onclick="alert(1)\'>x</a>', '<iframe srcdoc="<script>alert(1)</script>">', '<!--><script>alert(1)</script>-->'];
  for (const a of attacks) {
    const out = cleanRich(a);
    assert.doesNotMatch(out, /<(?!\/?(p|br|strong|em|u|s|a|h2|h3|ul|ol|li|blockquote)\b)/i, a);
    assert.doesNotMatch(out, /<[^>]*\son\w+\s*=/i, a);
    assert.doesNotMatch(out, /href="\s*(javascript|data|vbscript):/i, a);
    assert.equal(cleanRich(out), out, 'stable: ' + a);
  }
});
test('links', () => {
  assert.equal(safeUrl('javascript:alert(1)'), ''); assert.equal(safeUrl('java\nscript:alert(1)'), ''); assert.equal(safeUrl('//evil.com'), '');
  assert.equal(safeUrl('janedoe.com/x'), 'https://janedoe.com/x'); assert.equal(safeUrl('mailto:a@b.co'), 'mailto:a@b.co'); assert.equal(safeUrl('#x'), '#x');
});
test('embeds', () => {
  assert.match(embedInfo('https://youtu.be/dQw4w9WgXcQ').src, /nocookie.com\/embed\/dQw4w9WgXcQ$/);
  assert.match(embedInfo('https://www.youtube.com/watch?list=1&v=dQw4w9WgXcQ').src, /dQw4w9WgXcQ/);
  assert.equal(embedInfo('https://vimeo.com/123456/abcdef').src, 'https://player.vimeo.com/video/123456?h=abcdef');
  assert.equal(embedInfo('https://evil.com/youtube.com/watch?v=dQw4w9WgXcQ'), null);
});
test('setPath refuses prototype keys', () => { setPath({}, '__proto__.x', 1); assert.equal({}.x, undefined); });
test('cleanDoc survives junk', () => {
  for (const j of [null, 1, 'x', [], { pages: [null, 5, { sections: [{ type: 'nope' }, null, { type: 'gallery', images: 'x', style: 4 }] }] }, { pages: [{ slug: 'a' }, { slug: 'a' }], theme: { bg: '</style>' }, css: 5 }]) {
    const d = cleanDoc(j); assert.ok(d.pages.length >= 1); assert.equal(new Set(d.pages.map((p) => p.slug)).size, d.pages.length);
    assert.deepEqual(cleanDoc(d), d); renderPage(makeCtx({ doc: d, page: d.pages[0] }));
  }
});
test('every section renders empty, preset and hostile', () => {
  const evil = '"><img src=x onerror=alert(1)>';
  for (const [type, def] of Object.entries(SECTIONS)) for (const variant of (def.variants || [['']]).map((v) => v[0])) {
    const fill = (fs) => Object.fromEntries(fs.map((f) => [f.key, f.type === 'items' ? [fill(f.fields)] : f.type === 'gallery' ? [{ media: 'demo:arch', caption: evil, href: evil }] : f.type === 'media' ? 'demo:arch' : f.type === 'code' ? '' : evil]));
    for (const edit of [true, false]) for (const x of [{ type, variant }, { ...newSection(type), variant }, { type, variant, ...fill(def.fields), style: { anchor: evil, bg: evil } }]) {
      const doc = cleanDoc({ title: evil, desc: evil, social: [{ type: 'Other', label: evil, url: 'javascript:alert(1)' }], footer: { text: evil }, pages: [{ title: evil, sections: [x] }] });
      const out = renderPage(makeCtx({ doc, page: doc.pages[0], edit }), { origin: 'https://x.test' });
      assert.doesNotMatch(out, /<img src=x/, `${type}/${variant}`); assert.doesNotMatch(out, /undefined|NaN|\[object/, `${type}/${variant}`); assert.doesNotMatch(out, /href="javascript/);
    }
  }
});
test('theme values and custom CSS cannot close the style tag', () => {
  const doc = cleanDoc({ css: 'a{}</style><script>alert(1)</script>', theme: { bg: 'red;}</style>', heading: 'x"' } });
  assert.equal(renderPage(makeCtx({ doc, page: doc.pages[0] })).match(/<\/style>/g).length, 1);
});
test('template links resolve', () => {
  for (const t of TEMPLATES) for (const p of t.doc.pages) { const h = renderPage(makeCtx({ doc: t.doc, page: p })); assert.doesNotMatch(h, /href="page:/); assert.ok(!/<a class="(btn|pj)" >/.test(h), t.id); }
});
test('dropdown folders', () => {
  const d = cleanDoc({ pages: [{ id: 'h', title: 'Home' }, { id: 'f', kind: 'folder', title: 'Work' }, { id: 'a', title: 'Weddings', folder: 'f' }, { id: 'b', title: 'Lost', folder: 'nope' }, { id: 'e', kind: 'folder', title: 'Empty' }] });
  assert.deepEqual(d.pages.map((p) => p.folder), [undefined, undefined, 'f', undefined, undefined]); assert.equal(d.home, 'h');
  const h = renderPage(makeCtx({ doc: d, page: d.pages[0] })); assert.match(h, /<div class="fold"><button type="button" aria-expanded="false">Work.*?<div class="drop"><a href="\/weddings">Weddings<\/a><\/div>/); assert.doesNotMatch(h, /Empty/);
});
