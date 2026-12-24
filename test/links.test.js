import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanDoc, renderPage, makeCtx } from '../shared/render.js';
import { newSection } from '../shared/sections.js';
import { toGrid } from '../shared/grid.js';
import { buildStatic } from '../shared/static.js';

const site = (edit) => {
  const s = newSection('links'); s.items[2].off = true; s.bshape = 'square'; s.look = 'outline';
  return cleanDoc({ title: 'Ada', social: [{ type: 'Instagram', url: 'https://instagram.com/ada' }], pages: [{ title: 'Home', slug: 'home' }, { title: 'Links', slug: 'links', inNav: false, hideChrome: true, sections: [toGrid(s)] }] });
};

test('a link list page has no header, shows its links and points back to the site', () => {
  const doc = site(), page = doc.pages.find((p) => p.slug === 'links');
  const h = renderPage(makeCtx({ doc, page, isStatic: true }), {});
  assert.match(h, /class="ll ll-square ll-outline"/);
  assert.ok(!/<header class="hd/.test(h));
  assert.equal((h.match(/class="ll-a/g) || []).length, 3, 'the hidden link is left out');
  assert.match(h, /instagram\.com\/ada/);
  assert.match(h, /class="ll-site"/);
  const e = renderPage(makeCtx({ doc, page, edit: true }), {});
  assert.equal((e.match(/class="ll-a/g) || []).length, 4, 'the editor still shows the hidden link');
});

test('a link list is published at /links and stays out of the menu', () => {
  const { text } = buildStatic({ doc: site(), media: {} });
  assert.ok(text['links/index.html'], Object.keys(text).join(' '));
  const home = text['index.html']; assert.ok(!/href="[^"]*links\//.test(home.slice(0, home.indexOf('<main'))), 'no menu link');
});

test('link lists made before the update still render', () => {
  const doc = cleanDoc({ title: 'T', pages: [{ title: 'Home', slug: 'home', sections: [{ type: 'links', heading: 'Old name', items: [{ title: 'A', href: 'https://a.co' }] }] }] });
  const h = renderPage(makeCtx({ doc, page: doc.pages[0], isStatic: true }), {});
  assert.match(h, /Old name/); assert.match(h, /https:\/\/a\.co/);
});
