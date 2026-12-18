// Reading and writing files other tools use: product CSVs and WordPress export XML.
import { cleanRich, plain } from '../shared/sanitize.js';
import { newSection } from '../shared/sections.js';
import { uid } from '../shared/util.js';

export const pickFile = (accept) => new Promise((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => ok(i.files[0]); i.oncancel = () => ok(null); i.click(); });
export const save = (name, text, type = 'text/csv') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
export const csv = (rows) => '\ufeff' + rows.map((r) => r.map((v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
export function parseCsv(t) {
  t = t.replace(/^\ufeff/, ''); const rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; } else if (ch === '"') q = true; else if (ch === ',') { rows.at(-1).push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; rows.at(-1).push(cell); cell = ''; rows.push([]); } else cell += ch; }
  rows.at(-1).push(cell); return rows.filter((r) => r.some((x) => x.trim()));
}
// Column names used by common shop exports. Rows without a title are further variants of the row above.
const COL = { title: ['title', 'product name', 'name'], desc: ['description', 'body (html)', 'body html', 'short description'], sku: ['sku', 'variant sku'], price: ['price', 'variant price', 'regular price'], was: ['variant compare at price'], sale: ['sale price'], on: ['on sale', 'on sale?'], cats: ['categories', 'type', 'product category'], tags: ['tags'], kg: ['weight', 'weight (kg)', 'variant weight'], live: ['visible', 'published'] };
export function importProducts(text) {
  const [head, ...rows] = parseCsv(text); if (!head) return []; const h = head.map((x) => x.trim().toLowerCase()), at = Object.fromEntries(Object.entries(COL).map(([k, l]) => [k, l.map((x) => h.indexOf(x)).find((i) => i >= 0) ?? -1])); if (at.title < 0) throw new Error('That file has no Title column, so products could not be read.');
  const opt = [1, 2, 3].map((n) => [[`option name ${n}`, `option${n} name`].map((x) => h.indexOf(x)).find((i) => i >= 0) ?? -1, [`option value ${n}`, `option${n} value`].map((x) => h.indexOf(x)).find((i) => i >= 0) ?? -1]).filter((x) => x[0] >= 0 && x[1] >= 0), num = (s) => parseFloat(String(s || '').replace(/[^\d.-]/g, '')) || 0, out = [];
  for (const r of rows) {
    const g = (k) => (at[k] < 0 ? '' : (r[at[k]] || '').trim()); if (!g('title') && !out.length) continue; let price = num(g('price')), sale = /^(no|false)$/i.test(g('on')) ? 0 : num(g('sale')); if (num(g('was')) > price) { sale = price; price = num(g('was')); }
    if (g('title')) out.push({ title: g('title').slice(0, 120), status: /^(yes|true|1)$/i.test(g('live')) ? 'live' : 'draft', data: { excerpt: plain(g('desc')).slice(0, 5000), sku: g('sku'), price, sale, cats: g('cats').replace(/^\/|;/g, ','), tags: g('tags'), weight: num(g('kg')), options: [], variants: [] } });
    const d = out.at(-1).data, vals = []; opt.forEach(([n, v], i) => { const val = (r[v] || '').trim(), name = (r[n] || '').trim(); if (!val || /^default title$/i.test(val)) return; const o = (d.options[i] ??= { id: uid(), name: name || 'Option', values: '' }), list = val.split(',').map((x) => x.trim()); for (const x of list) if (!o.values.split(', ').includes(x)) o.values += (o.values ? ', ' : '') + x; if (list.length === 1) vals.push(val); });
    if (vals.length && (price || g('sku'))) d.variants.push({ id: uid(), name: vals.join(' / '), price: sale || price, sku: g('sku') });
  }
  return out;
}
export function importPosts(text) {
  const x = new DOMParser().parseFromString(text, 'text/xml'); if (x.querySelector('parsererror')) throw new Error('That file could not be read. Choose the XML file you exported.');
  const tag = (n, t) => n.getElementsByTagName(t)[0]?.textContent || '';
  return [...x.querySelectorAll('item')].filter((n) => ['post', ''].includes(tag(n, 'wp:post_type'))).map((n) => {
    const cats = [...n.querySelectorAll('category')], by = (d) => cats.filter((c) => (c.getAttribute('domain') || 'category') === d).map((c) => c.textContent.trim().replace(/,/g, ' ')).join(', '), raw = tag(n, 'content:encoded') || tag(n, 'description'), body = cleanRich(/<(p|div|ul|ol|h\d|blockquote)\b/i.test(raw) ? raw : raw.split(/\n{2,}/).map((p) => `<p>${p}</p>`).join(''), 200000), d = tag(n, 'wp:post_date') || new Date(tag(n, 'pubDate') || Date.now()).toISOString();
    return { title: tag(n, 'title').slice(0, 120) || 'Untitled', status: ['publish', ''].includes(tag(n, 'wp:status')) ? 'live' : 'draft', date: d.slice(0, 16).replace(' ', 'T'), data: { author: tag(n, 'dc:creator'), cats: by('category'), tags: by('post_tag'), excerpt: plain(tag(n, 'excerpt:encoded')).slice(0, 1000) }, sections: body ? [newSection('text', { heading: '', body, style: { width: 'narrow', padTop: 's' } })] : [] };
  });
}
