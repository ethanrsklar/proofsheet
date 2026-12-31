import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanRich } from '../shared/sanitize.js';
import { safeUrl, embedInfo, setPath, webId, webVideo } from '../shared/util.js';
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
  const h = renderPage(makeCtx({ doc: d, page: d.pages[0] })); assert.match(h, /<div class="fold"><button type="button" class="nk" aria-expanded="false">Work.*?<div class="drop"><button type="button" class="dback" hidden>.*?<span>Back<\/span><\/button><a href="\/weddings"><span class="dt">Weddings<\/span><\/a><\/div>/); assert.doesNotMatch(h, /Empty/);
});

/* ---------- collections ---------- */
const { variantsOf, itemsOf } = await import('../shared/collections.js'); const { importProducts, parseCsv } = await import('../web/import.js'); const { zoned, money, minor } = await import('../shared/util.js');
const shop = () => cleanDoc({ title: 'T', tz: 'America/New_York', store: { email: 'me@x.co' }, pages: [{ id: 'home1', title: 'Home', sections: [{ id: 'fr', type: 'free' }] }, { id: 'blog1', title: 'Blog', coll: 'blog', sections: [{ id: 'l', type: 'listing' }] }, { id: 'p1', kind: 'item', parent: 'blog1', title: 'Seen', status: 'live', date: '2026-01-01T09:00' }, { id: 'p2', kind: 'item', parent: 'blog1', title: 'DRAFTWORD', status: 'draft' }, { id: 'p3', kind: 'item', parent: 'blog1', title: 'LATERWORD', status: 'live', date: '2090-01-01T09:00' }, { id: 'p4', kind: 'item', parent: 'blog1', title: 'PAIDWORD', status: 'live', access: 'members' }, { id: 'lost', kind: 'item', parent: 'gone', title: 'x' }], redirects: [{ from: '/a/b', to: 'page:p1' }, { from: '../../x', to: 'https://x.io' }, { from: '/js', to: 'javascript:alert(1)' }] });
test('published files leave out drafts, scheduled posts and member pages', async () => { const { buildStatic } = await import('../shared/static.js'); const o = buildStatic({ doc: shop(), media: {}, siteId: 's', origin: 'https://x.io', pretty: true }), all = JSON.stringify(o.text); assert.ok(o.text['blog/seen/index.html']); for (const w of ['DRAFTWORD', 'LATERWORD', 'PAIDWORD', 'javascript:']) assert.ok(!all.includes(w), w); assert.match(o.text['a/b/index.html'], /url=\.\.\/\.\.\/blog\/seen\//); assert.ok(!Object.keys(o.text).some((k) => k.includes('..'))); assert.match(o.text['blog/rss.xml'], /<item>/); assert.match(o.text['blog/seen/index.html'], /BlogPosting/); });
test('items need a collection, and addresses are unique inside it', () => { const d = shop(); assert.ok(!d.pages.some((p) => p.id === 'lost')); d.pages.push({ ...d.pages.find((p) => p.id === 'p1'), id: 'p9' }); assert.deepEqual(cleanDoc(d).pages.filter((p) => p.title === 'Seen').map((p) => p.slug), ['seen', 'seen-2']); assert.equal(itemsOf(cleanDoc(d), 'blog1').length, 3); });
test('variants, money and time zones', () => { assert.deepEqual(variantsOf({ options: [{ values: 'S, L' }, { values: 'Red' }], variants: [{ name: 'l/red', price: 9 }] }).map((v) => [v.key, v.price]), [['s-red', 0], ['l-red', 9]]); assert.equal(minor(12.5, 'USD'), 1250); assert.equal(minor(500, 'JPY'), 500); assert.equal(money(1250, 'USD'), '$12.50'); assert.equal(new Date(zoned('2026-03-08T12:00', 'America/New_York')).getUTCHours(), 16); assert.equal(new Date(zoned('2026-03-07T12:00', 'America/New_York')).getUTCHours(), 17); });
test('product files from other shops', () => { assert.deepEqual(parseCsv('a,"b ""c"", d"\r\n"x\ny",2'), [['a', 'b "c", d'], ['x\ny', '2']]); const p = importProducts('Title,Description,SKU,Option Name 1,Option Value 1,Price,Sale Price,On Sale,Tags,Visible\nShirt,<p>Soft</p>,S1,Size,S,20,15,Yes,"a, b",Yes\n,,S2,,L,25,,No,,\nMug,,M1,,,9,,No,,No'); assert.equal(p.length, 2); assert.equal(p[0].data.options[0].values, 'S, L'); assert.equal(p[0].data.variants[1].price, 25); assert.equal(p[0].data.sale, 15); assert.equal(p[0].status, 'live'); assert.equal(p[1].status, 'draft'); });
test('a damaged document is repaired', () => { for (const x of [null, [], { pages: [{ kind: 'item' }, 5, null] }, { store: 7, booking: { services: 'x' }, fonts: [1], focus: [], redirects: {} }]) { const d = cleanDoc(x); assert.ok(d.pages.length && Array.isArray(d.store.taxes)); assert.deepEqual(cleanDoc(d), d); } });

test('header effects reach the page, and opening animations stay out of the editor', () => {
  const d = cleanDoc({ ...structuredClone(TEMPLATES[1].doc), header: { active: 'roll', hovC: '#ff0000', hovMs: 400, sticky: true, shrink: true, intro: 'down', cur: 'bold', sep: 'slash', brandFx: 'nope' } }), page = d.pages.find((p) => p.id === d.home);
  const h = renderPage(makeCtx({ doc: d, page })), e = renderPage(makeCtx({ doc: d, page, edit: true }));
  assert.match(h, /class="hd hd-left sticky[^"]* ha-roll hc-bold shr in-down/); assert.match(h, /--vc:#ff0000;--vt:#\w+;--vs:400ms/); assert.match(h, /<span class="rl"><span data-t="/); assert.match(h, /<i class="sp" aria-hidden="true">\/<\/i>/);
  assert.doesNotMatch(e, /in-down/); assert.doesNotMatch(h, /bf-/); assert.equal(h.match(/<footer[\s\S]*/)?.[0].includes('class="nk"'), false);
});

test('a YouTube or Vimeo link works wherever a picture or video does', () => {
  const id = 'aqz-KE-bpKQ'; assert.equal(webId(`https://youtu.be/${id}?si=abc&t=4`), 'yt:' + id); assert.equal(webId(`https://www.youtube.com/watch?app=desktop&v=${id}`), 'yt:' + id); assert.equal(webId(`https://youtube.com/shorts/${id}`), 'ys:' + id);
  assert.equal(webId('https://vimeo.com/76979871'), 'vm:76979871'); assert.equal(webId('https://vimeo.com/76979871/8272103f6e?share=copy'), 'vm:76979871:8272103f6e'); assert.equal(webId('https://player.vimeo.com/video/76979871?h=8272103f6e'), 'vm:76979871:8272103f6e');
  for (const bad of ['', 'https://vimeo.com/', 'https://example.com/watch?v=' + id, 'javascript:alert(1)', 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC']) assert.equal(webId(bad), '', bad);
  for (const bad of ['yt:"onload="x', 'vm:1:"><script>', 'yt:short', '__proto__']) assert.equal(webVideo(bad), null);
  const yt = 'yt:' + id, d = cleanDoc({ title: 'T', pages: [{ id: 'homehome', kind: 'page', title: 'Home', slug: 'home', sections: [newSection('hero', { media: yt }), { ...newSection('text'), style: { image: 'vm:76979871:abc' } }, newSection('gallery', { images: [{ id: 'a', media: yt }] }), newSection('tiles', { items: [{ title: 'x', media: yt }] }), newSection('projects', { items: [{ title: 'x', media: yt }] }), newSection('video', { items: [{ url: 'https://youtu.be/' + id }, { url: 'https://youtu.be/' + id, loop: true }] }), newSection('hero', { media: 'yt:"><script>' })] }] });
  const h = renderPage(makeCtx({ doc: d, page: d.pages[0] }));
  assert.equal(h.match(/class="wv"/g).length, 5); assert.equal(h.match(/class="yt"/g).length, 2); assert.doesNotMatch(h, /<video|"><script>"/); assert.match(h, /data-wv="vimeo" data-src="https:\/\/player\.vimeo\.com\/video\/76979871\?h=abc&amp;autoplay=1&amp;muted=1&amp;loop=1&amp;autopause=0&amp;playsinline=1&amp;controls=0/); assert.doesNotMatch(h, /background=1/);
  assert.doesNotMatch(h, /wvt/); assert.match(renderPage(makeCtx({ doc: d, page: d.pages[0], edit: true })), /wvt/); assert.deepEqual(cleanDoc(d), d);
});

test('text styles survive saving and nothing else does', async () => {
  const { cleanRich } = await import('../shared/sanitize.js');
  assert.equal(cleanRich('<p style="text-align: center;" class="p1 x" onclick="y">a<span class="tc-accent z" style="color:red">b</span><span style="color:red">c</span></p><h1>d</h1><h4>e</h4><mark>f</mark><code>g</code>'), '<p class="ta-c p1">a<span class="tc-accent">b</span>c</p><h1>d</h1><h4>e</h4><mark>f</mark><code>g</code>');
  assert.equal(cleanRich('<span class="tc-x">q</span><span>r</span>'), 'qr');
});
test('grids share one cell size, and the header and social links render as chosen', async () => {
  const { cleanSection } = await import('../shared/sections.js');
  const n = cleanSection({ type: 'free', style: { width: 'narrow' }, blocks: [{ kind: 'text', x: 0, y: 0, w: 24, h: 6 }] }), f = cleanSection({ type: 'free', style: { width: 'full' }, blocks: [{ kind: 'image', x: 0, y: 0, w: 24, h: 6 }, { kind: 'text', x: 0, y: 0, w: 24, h: 2 }] });
  assert.equal(n.style.width, 'content'); assert.deepEqual([n.blocks[0].x, n.blocks[0].w, n.blocks[0].h], [6, 13, 3]); assert.deepEqual([f.blocks[0].x, f.blocks[0].w, f.blocks[1].x, f.blocks[1].w], [-1, 26, 0, 24]); assert.deepEqual(cleanSection(n), n);
  const d = cleanDoc({ ...structuredClone(TEMPLATES[1].doc), social: [{ type: 'Instagram', url: 'https://instagram.com/x' }, { type: 'Email', url: 'a@b.co' }], header: { social: true, look: 'adaptive' } }), page = d.pages.find((p) => p.id === d.home);
  const h = renderPage(makeCtx({ doc: d, page }));
  assert.match(h, /class="hd [^"]*flo hg-adaptive/); assert.match(h, /<a class="si" href="https:\/\/instagram\.com\/x"[^>]*aria-label="Instagram"[^>]*><svg/); assert.match(h, /href="mailto:a@b\.co"[^>]*aria-label="Email"/); assert.doesNotMatch(h, /--g:\d/);
  page.sections[0].style.room = false; assert.match(renderPage(makeCtx({ doc: cleanDoc(d), page: cleanDoc(d).pages.find((p) => p.id === d.home) })), /class="s [^"]*tight/);
});
test('pages move within the menu, into dropdowns and out of the menu', async () => {
  const { placePage, pageRows } = await import('../shared/pages-order.js');
  const mk = () => ({ pages: [{ id: 'h', kind: 'page', inNav: true }, { id: 'a', kind: 'page', inNav: true }, { id: 'F', kind: 'folder', inNav: true }, { id: 'k', kind: 'page', inNav: true, folder: 'F' }, { id: 'x', kind: 'page', inNav: false }, { id: 'i', kind: 'item', parent: 'h' }] });
  const show = (d) => pageRows(d).map((p) => (p.folder ? '>' : '') + p.id + (p.inNav ? '' : '*')).join(' ');
  let d = mk(); placePage(d, 'x', 'h', 'before'); assert.equal(show(d), 'x h a F >k');
  d = mk(); placePage(d, 'a', 'F', 'into'); assert.equal(show(d), 'h F >k >a x*');
  d = mk(); placePage(d, 'k', 'rest', 'end'); assert.equal(show(d), 'h a F x* k*'); assert.equal(d.pages.find((p) => p.id === 'k').folder, undefined);
  d = mk(); assert.equal(placePage(d, 'F', 'rest', 'end'), false); assert.equal(placePage(d, 'i', 'h', 'before'), false); assert.equal(d.pages.length, 6);
});
