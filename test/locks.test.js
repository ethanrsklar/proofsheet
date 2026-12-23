import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanDoc } from '../shared/render.js';
import { buildStatic, sealStatic } from '../shared/static.js';
import { lockOf, makeKey, openText, cleanKeys } from '../shared/locks.js';

const site = () => cleanDoc({
  locks: [{ id: 'lockAAAA', name: 'Client', stay: '1h' }, { id: 'lockBBBB', name: 'Site' }],
  pages: [{ id: 'home1', title: 'Home', sections: [] }, { id: 'fold1', kind: 'folder', title: 'Dashboard', lock: 'lockAAAA' },
    { id: 'ov', title: 'Overview', slug: 'overview', folder: 'fold1', sections: [] }, { id: 'inv', title: 'Invoices', slug: 'invoices', folder: 'fold1', sections: [] },
    { id: 'blog', title: 'Journal', slug: 'journal', coll: 'blog', lock: 'lockAAAA', sections: [] }, { id: 'post', kind: 'item', parent: 'blog', title: 'Secret plans', slug: 'plans', status: 'live', sections: [] }],
});
const media = new Proxy({}, { get: (_, id) => (typeof id === 'string' ? { id, src: () => '', widths: [], alt: '' } : undefined) });

test('a password covers the pages in its dropdown, the items of its collection, and the whole site when set there', () => {
  const d = site(), at = (id) => lockOf(d, d.pages.find((p) => p.id === id))?.id || '';
  assert.equal(at('ov'), 'lockAAAA'); assert.equal(at('inv'), 'lockAAAA'); assert.equal(at('post'), 'lockAAAA'); assert.equal(at('home1'), '');
  d.lockAll = 'lockBBBB'; assert.equal(at('home1'), 'lockBBBB'); assert.equal(at('ov'), 'lockAAAA');
  d.pages.find((p) => p.id === 'fold1').lock = 'gone0000'; assert.equal(at('ov'), 'lockBBBB'); // A password that no longer exists falls through.
});

test('locked pages are published encrypted and open with the right password only', async () => {
  const d = site(), key = await makeKey('hunter22'), keys = { lockAAAA: key };
  const out = await sealStatic(buildStatic({ doc: d, media, siteId: 's', keys, origin: 'https://x.io', pretty: true }), keys);
  const inv = out.text['invoices/index.html'], box = JSON.parse(inv.match(/<script type="application\/json" id="ps-sealed">([\s\S]*?)<\/script>/)[1]);
  assert.equal(box.l, 'lockAAAA'); assert.equal(box.t, 36e5); assert.ok(inv.includes('noindex'));
  assert.ok(!/Invoices<\/h\d|Secret plans/.test(inv.replace(/<title>[^<]*<\/title>/, '').replace(/<nav[\s\S]*?<\/nav>/g, '')));
  const page = JSON.parse(await openText(box, key)); assert.ok(page.body.includes('<main')); assert.ok(page.css.length > 0);
  await assert.rejects(openText(box, await makeKey('wrong', box.s)));
  assert.ok(out.text['journal/plans/index.html'].includes('ps-sealed'));
  for (const f of ['search.json', 'sitemap.xml']) assert.ok(!/plans|invoices|overview/.test(out.text[f]), f);
  assert.ok(!('journal/rss.xml' in out.text));
  // Without a key the pages stay out, as before.
  const none = buildStatic({ doc: d, media, siteId: 's' }); assert.ok(!('invoices/index.html' in none.text)); assert.ok('index.html' in none.text);
});

test('only well-formed keys are kept', async () => {
  const k = await makeKey('x1234'); assert.deepEqual(cleanKeys({ good0000: k, 'bad id': k, weak0000: { ...k, iter: 5 }, junk0000: 'x' }), { good0000: k });
});
