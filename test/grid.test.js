import test from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS, newSection, cleanSection } from '../shared/sections.js';
import { NESTS, SIMPLE, newBlock, wrap, unwrap, split, addBlocks, run, copySection } from '../shared/grid.js';
import { stackOrder } from '../shared/blocks.js';
import { cleanDoc, makeCtx, renderPage, copyright } from '../shared/render.js';
import { TEMPLATES } from '../shared/templates.js';
import { usesForm } from '../shared/static.js';
import { allSections } from '../shared/util.js';

const page = (sections, o = {}) => cleanDoc({ title: 'T & Co', ...o, pages: [{ id: 'p1', title: 'Home', sections }] });
const html = (d, edit) => renderPage(makeCtx({ doc: d, page: d.pages[0], edit }));
const grid = (...l) => addBlocks(newSection('free', { blocks: [] }), l);

test('any section becomes a grid and back without losing anything', () => {
  for (const type of Object.keys(SECTIONS)) { if (type === 'free') continue; const s = newSection(type), g = wrap(s, 12); assert.equal(g.type, 'free'); assert.notEqual(g.id, s.id); assert.deepEqual(g.blocks[0].sec, s, type); assert.deepEqual(unwrap(g), s, type); assert.equal(wrap(g), g); assert.deepEqual(cleanSection(g), g); }
});
test('splitting keeps the words, images and buttons', () => {
  for (const t of TEMPLATES) for (const p of t.doc.pages) for (const s of p.sections || []) { const g = split(s), all = JSON.stringify(g); assert.deepEqual(cleanSection(g), g); for (const w of [s.heading, s.media, s.text, s.body, ...(s.buttons || []).map((b) => b.btn)].filter(Boolean)) assert.ok(all.includes(JSON.stringify(w).slice(1, -1)), `${s.type}: ${w}`); for (const b of g.blocks) assert.ok(b.x >= -1 && b.x + b.w <= 25, s.type); }
});
test('every kind of block renders, and hostile values stay harmless', () => {
  const evil = '"><img src=x onerror=alert(1)>'; const l = [...SIMPLE.map(([k]) => newBlock(k, { words: evil, quote: evil, by: evil, btn: evil, href: evil, url: evil, name: evil, bg: evil, media: evil })), ...NESTS.map((t) => newBlock('section', { sec: newSection(t, { heading: evil }) }))];
  for (const edit of [true, false]) assert.doesNotMatch(html(page([grid(...l)]), edit), /<img src=x/);
  assert.equal(page([{ type: 'free', blocks: [{ kind: 'section', sec: newSection('free') }, { kind: 'section' }] }]).pages[0].sections[0].blocks.length, 0, 'grids do not nest');
});
test('sections inside blocks are found, and copies get their own ids', () => {
  const g = grid(newBlock('section', { sec: newSection('contact') }), newBlock('section', { sec: newSection('newsletter') })); const d = page([g]); assert.equal(allSections(d.pages[0]).length, 3); assert.ok(usesForm(d)); assert.match(html(d), /extras\.js/);
  g.hidden = true; assert.ok(!usesForm(page([g]))); const c = copySection(g), ids = (s) => [s.id, ...s.blocks.flatMap((b) => [b.id, b.sec.id])]; assert.equal(new Set([...ids(g), ...ids(c)]).size, 10);
});
test('block commands', () => {
  const s = grid(newBlock('text', { x: 2, w: 4 }), newBlock('text', { x: 10, w: 4 }), newBlock('text', { x: 20, w: 4 })), [a, b, c] = s.blocks.map((x) => x.id), ids = () => s.blocks.map((x) => x.id);
  run(s, 'fwd', [a]); assert.deepEqual(ids(), [b, a, c]); run(s, 'back', [c]); assert.deepEqual(ids(), [c, b, a]); run(s, 'bwd', [c]); assert.deepEqual(ids(), [c, b, a]);
  run(s, 'left', [a, b]); assert.deepEqual(s.blocks.map((x) => x.x), [20, 2, 2]); run(s, 'right', [a]); assert.equal(s.blocks[2].x, 20); run(s, 'wide', [a]); assert.equal(s.blocks[2].w, 24);
  s.blocks.forEach((x, i) => { x.y = i; }); const o = stackOrder(s.blocks); run(s, 'up', [o[2]]); assert.deepEqual(stackOrder(s.blocks), [o[0], o[2], o[1]]);
  const n = run(s, 'dup', [a]); assert.equal(s.blocks.length, 4); assert.equal(stackOrder(s.blocks).at(-1), n[0]); assert.deepEqual(run(s, 'del', [a, b, c, ...n]), []); assert.equal(s.blocks.length, 0);
});
test('the copyright year', () => {
  const at = (f, when, tz) => copyright({ doc: cleanDoc({ title: 'T & Co', tz, footer: f }) }, Date.parse(when)).replace(/<[^>]+>/g, '');
  assert.equal(at({}, '2031-05-01T00:00Z'), '© 2031 T &amp; Co. All rights reserved.'); assert.equal(at({ since: 2019, owner: 'Me', claim: '' }, '2031-05-01T00:00Z'), '© 2019–2031 Me'); assert.equal(at({ since: 2031, claim: '' }, '2031-05-01T00:00Z'), '© 2031 T &amp; Co');
  assert.equal(at({ auto: false, year: 2024, claim: '' }, '2031-05-01T00:00Z'), '© 2024 T &amp; Co'); assert.equal(at({ claim: '' }, '2031-01-01T02:00Z', 'America/New_York'), '© 2030 T &amp; Co'); assert.equal(copyright({ doc: cleanDoc({ footer: { rights: false } }) }), '');
  assert.equal(copyright({ doc: cleanDoc({ footer: { text: '<p>© 2020 Me</p>' } }) }), '');
});
test('every template is laid out on the grid, and older sites join it', () => {
  assert.ok(TEMPLATES.length > 30);
  for (const t of TEMPLATES) { for (const p of t.doc.pages) for (const s of p.sections || []) assert.equal(s.type, 'free', t.id); if (t.id !== 'blank') { assert.ok(t.type.length && t.topic.length, t.id); assert.match(html(t.doc), /data-year=/); } }
  const old = page([{ id: 'abc', type: 'contact' }, { id: 'def', type: 'hero', heading: 'Hi' }]), [a] = old.pages[0].sections; assert.equal(a.type, 'free'); assert.equal(a.blocks[0].sec.id, 'abc'); assert.deepEqual(cleanDoc(structuredClone(old)), old); assert.equal(page([{ id: 'abc', type: 'contact' }]).pages[0].sections[0].id, a.id);
});

test('tablets have their own layout that desktop changes leave alone, and the other way round', async () => {
  const { tabletOn, runOn, addBlocks, newBlock } = await import('../shared/grid.js');
  const { cleanSection } = await import('../shared/sections.js');
  const { renderPage, makeCtx, cleanDoc } = await import('../shared/render.js');
  const s = cleanSection({ type: 'free', rows: 4, blocks: [{ id: 'h1', kind: 'heading', words: 'Hi', x: 0, y: 3, w: 13, h: 2 }, { id: 'i1', kind: 'image', x: 14, y: 0, w: 10, h: 19 }] });
  assert.equal(s.tablet, 'auto'); assert.equal(s.blocks[0].tw, 0);
  const html = (sec) => { const doc = cleanDoc({ title: 'T', pages: [{ title: 'Home', sections: [sec] }] }); return renderPage(makeCtx({ doc, page: doc.pages[0], isStatic: true }), {}); };
  assert.ok(!/tb-custom|--kx/.test(html(s)), 'following desktop adds nothing');
  runOn(s, 'wide', ['h1'], false); assert.deepEqual([s.blocks[0].x, s.blocks[0].w, s.blocks[0].tw, s.tablet], [0, 24, 0, 'auto'], 'a desktop command stays on desktop');
  s.blocks[0].w = 13;
  runOn(s, 'wide', ['i1'], true);
  assert.equal(s.tablet, 'custom'); assert.equal(s.trows, 4);
  assert.deepEqual(['x', 'y', 'w', 'h', 'tx', 'ty', 'tw', 'th'].map((k) => s.blocks[1][k]), [14, 0, 10, 19, 0, 0, 24, 19], 'a tablet command changes only the tablet place');
  assert.deepEqual(['tx', 'ty', 'tw', 'th'].map((k) => s.blocks[0][k]), [0, 3, 13, 2], 'other blocks start from their desktop place');
  runOn(s, 'right', ['h1'], false); assert.deepEqual([s.blocks[0].x, s.blocks[0].tx], [11, 0]);
  runOn(s, 'middle', ['h1'], true); assert.equal(s.blocks[0].y, 3, 'desktop row kept');
  const h = html(s);
  assert.match(h, /class="fg ph-auto tb-custom/); assert.match(h, /--trows:4;/);
  assert.match(h, /id="block-i1"[^>]*--x:16;--y:1;--w:10;--h:19;--kx:2;--ky:1;--kw:24;--kh:19;/);
  addBlocks(s, [newBlock('text', { x: 2, y: 0, w: 6, h: 3 })]); const t = s.blocks.at(-1);
  assert.deepEqual([t.tx, t.ty, t.tw, t.th], [2, 19, 6, 3], 'a new block goes below the tablet layout too');
  const again = cleanSection(structuredClone(s)); assert.equal(again.tablet, 'custom'); assert.equal(again.blocks[1].tw, 24);
  s.tablet = 'auto'; assert.ok(!/--kx/.test(html(s))); tabletOn(s); assert.equal(s.blocks[1].tw, 24, 'switching back keeps the tablet layout');
});
