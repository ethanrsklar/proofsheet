// Collections: pages that hold items (posts, products, events, projects, lessons). This file describes
// their fields and turns items into cards and item pages. No DOM access, like the rest of shared/.
import { esc, slugify, words, zoned, fmtDate, minor, money, safeUrl, CURRENCIES, localStamp, allSections, wordsOf } from './util.js';
import { playBtn } from './sections.js';
import { plain } from './sanitize.js';

const opt = (...a) => a;
const T = (key, label, x = {}) => ({ key, type: 'text', label, ...x });
const CATS = [T('cats', 'Categories', { hint: 'Separate with commas' }), T('tags', 'Tags', { hint: 'Separate with commas' })];
const COVER = { key: 'image', type: 'media', label: 'Main image', accept: 'image' };
const EXC = (hint) => ({ key: 'excerpt', type: 'textarea', label: 'Short description', hint });
const FEAT = { key: 'featured', type: 'toggle', label: 'Featured', hint: 'Content lists can show featured items only' };
const shipped = (p) => p.kind === 'physical';

export const COLLECTIONS = {
  blog: { label: 'Blog', item: 'post', hint: 'Posts with categories, tags and a feed', sort: 'date', variant: 'list', fields: [COVER, EXC('Shown in lists, feeds and search'), T('author', 'Author'), ...CATS, FEAT, { key: 'audio', type: 'media', label: 'Episode audio', accept: 'audio', hint: 'Adds a player, and puts the post in your podcast feed' }, T('source', 'Link to another site', { hint: 'The title opens this address instead' }), { key: 'comments', type: 'toggle', label: 'Allow comments', def: true, server: true }] },
  store: { label: 'Store', item: 'product', hint: 'Products with options, prices and a cart', sort: 'hand', variant: 'grid', fields: [
    { key: 'kind', type: 'select', label: 'Type', options: opt(['physical', 'Physical'], ['digital', 'Digital download'], ['service', 'Service'], ['gift', 'Gift card']), def: 'physical' },
    { key: 'images', type: 'gallery', label: 'Photos', max: 40 }, EXC('Shown beside the price'),
    { key: 'price', type: 'num', label: 'Price', min: 0, max: 1e7, when: (p) => p.kind !== 'gift' }, { key: 'sale', type: 'num', label: 'Sale price', min: 0, max: 1e7, hint: 'Leave at 0 when there is no sale', when: (p) => p.kind !== 'gift' },
    T('amounts', 'Amounts on offer', { def: '25, 50, 100', when: (p) => p.kind === 'gift' }),
    { key: 'repeat', type: 'select', label: 'Charge', options: opt(['once', 'Once'], ['week', 'Every week'], ['month', 'Every month'], ['year', 'Every year']), def: 'once', server: true, when: (p) => p.kind !== 'gift' },
    { key: 'options', type: 'items', label: 'Options', max: 4, title: 'name', fields: [T('name', 'Name', { ph: 'Size' }), T('values', 'Choices', { ph: 'Small, Medium, Large', hint: 'Separate with commas' })], when: (p) => p.kind !== 'gift' },
    { key: 'variants', type: 'items', label: 'Variants', max: 250, title: 'name', fields: [T('name', 'Choices', { hint: 'In the same order as your options, with a slash between them' }), T('sku', 'SKU'), { key: 'price', type: 'num', label: 'Price', min: 0, max: 1e7, hint: '0 uses the product price' }, { key: 'image', type: 'media', label: 'Photo', accept: 'image' }, { key: 'sold', type: 'toggle', label: 'Sold out' }], when: (p) => p.options?.length },
    T('sku', 'SKU'), { key: 'weight', type: 'num', label: 'Weight in kg', min: 0, max: 1000, when: shipped }, { key: 'file', type: 'media', label: 'File to deliver', accept: 'any', server: true, hint: 'Buyers get a private link after paying', when: (p) => p.kind === 'digital' },
    T('ask', 'Question for the buyer', { ph: 'Name to engrave', hint: 'Adds a box above the button' }), ...CATS, FEAT, { key: 'sold', type: 'toggle', label: 'Sold out' }, { key: 'waitlist', type: 'toggle', label: 'Offer a waitlist when sold out', def: true, server: true }, { key: 'reviews', type: 'toggle', label: 'Allow reviews', def: true, server: true }, { key: 'related', type: 'toggle', label: 'Show related products', def: true },
    T('pay', 'Payment link', { ph: 'https://', hint: 'From Stripe, PayPal or similar. The button opens it instead of adding to the cart.' })] },
  events: { label: 'Events', item: 'event', hint: 'Dates, places and a calendar', sort: 'start', variant: 'lines', fields: [{ key: 'start', type: 'date', label: 'Starts' }, { key: 'end', type: 'date', label: 'Ends' }, T('venue', 'Place'), T('address', 'Address'), COVER, EXC(''), T('btn', 'Button text', { ph: 'Get tickets' }), { key: 'href', type: 'link', label: 'Button link' }, ...CATS, FEAT] },
  portfolio: { label: 'Portfolio', item: 'project', hint: 'Projects, each with its own page', sort: 'hand', variant: 'grid', fields: [COVER, T('client', 'Detail', { ph: 'Client, year, role' }), EXC(''), ...CATS, FEAT] },
  course: { label: 'Course', item: 'lesson', hint: 'Lessons in chapters, with progress', sort: 'hand', variant: 'chapters', fields: [T('chapter', 'Chapter'), T('video', 'Video link', { ph: 'YouTube or Vimeo' }), { key: 'media', type: 'media', label: 'Or an uploaded video', accept: 'video' }, T('length', 'Length', { ph: '8 min' }), COVER, EXC('')] }
};

/* ---------- site-wide settings for the newer features ---------- */
const on = (label, hint) => ({ key: 'on', type: 'toggle', label, hint });
const is = (s) => s.on;
const SCH = { key: 'scheme', type: 'scheme', label: 'Color', options: opt(['base', 'Base'], ['tint', 'Tint'], ['inverse', 'Inverse'], ['accent', 'Accent']), def: 'accent', when: is };
const DAYS = opt(['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday'], ['0', 'Sunday']);
export const GROUPS = {
  bar: [on('Show an announcement bar'), T('text', 'Message', { when: is }), { key: 'href', type: 'link', label: 'Link', when: is }, SCH, { key: 'close', type: 'toggle', label: 'Visitors can close it', def: true, when: is }],
  popup: [on('Show a pop-up'), T('heading', 'Heading', { when: is }), { key: 'text', type: 'textarea', label: 'Text', when: is }, { key: 'media', type: 'media', label: 'Image', accept: 'image', when: is }, { key: 'join', type: 'toggle', label: 'Ask for an email address', server: true, when: is }, T('btn', 'Button text', { when: is }), { key: 'href', type: 'link', label: 'Button link', when: (s) => s.on && !s.join }, { key: 'delay', type: 'range', label: 'Wait', min: 0, max: 60, step: 1, unit: 's', def: 5, when: is }, { key: 'days', type: 'range', label: 'Days before showing it again', min: 1, max: 90, step: 1, def: 14, when: is }, SCH],
  cookie: [on('Show a cookie notice'), T('text', 'Message', { max: 400, def: 'This site uses cookies to understand how it is used.', when: is }), { key: 'gate', type: 'toggle', label: 'Hold back custom code until visitors accept', def: true, hint: 'Applies to the HTML you add under Custom code', when: is }, { key: 'href', type: 'link', label: 'Link to your privacy page', when: is }],
  store: [{ key: 'currency', type: 'select', label: 'Currency', options: CURRENCIES.map((c) => [c, c]), def: 'USD' }, T('email', 'Send orders to this email', { hint: 'Used by GitHub Pages sites, which cannot take payments. The cart opens an email with the order filled in.', local: true }),
    { key: 'manual', type: 'toggle', label: 'Let customers pay later', def: true, server: true, hint: 'Records the order as unpaid and shows your instructions' }, { key: 'how', type: 'textarea', label: 'Payment instructions', def: 'We will email you with how to pay.', server: true, when: (s) => s.manual },
    { key: 'note', type: 'toggle', label: 'Ask for an order note', server: true }, { key: 'low', type: 'num', label: 'Email me when stock falls to', def: 3, min: 0, max: 1000, server: true }, T('after', 'Message after an order', { def: 'Thank you. Your order is in.', server: true }), { key: 'terms', type: 'link', label: 'Link to your store policies', server: true },
    { key: 'shipping', type: 'items', label: 'Delivery choices', server: true, max: 20, title: 'name', fields: [T('name', 'Name', { ph: 'Standard' }), { key: 'kind', type: 'select', label: 'Type', options: opt(['flat', 'Flat'], ['weight', 'By weight'], ['pickup', 'Pickup']), def: 'flat' }, { key: 'price', type: 'num', label: 'Price', min: 0, max: 1e6, when: (s) => s.kind !== 'pickup' }, { key: 'perKg', type: 'num', label: 'Plus, for each kg', min: 0, max: 1e6, when: (s) => s.kind === 'weight' }, { key: 'free', type: 'num', label: 'Free for orders over', min: 0, max: 1e7, hint: '0 turns this off', when: (s) => s.kind !== 'pickup' }, T('places', 'Countries', { ph: 'US, CA', hint: 'Two-letter codes. Empty means everywhere.', when: (s) => s.kind !== 'pickup' })] },
    { key: 'taxes', type: 'items', label: 'Tax rates', server: true, max: 200, title: 'name', fields: [T('name', 'Name', { ph: 'PA sales tax' }), T('country', 'Country code', { ph: 'US' }), T('state', 'State or province code', { ph: 'PA', hint: 'Empty applies to the whole country' }), { key: 'rate', type: 'num', label: 'Rate in percent', min: 0, max: 60 }, { key: 'ship', type: 'toggle', label: 'Also tax delivery' }, { key: 'services', type: 'toggle', label: 'Also tax services and downloads' }] },
    { key: 'discounts', type: 'items', label: 'Discounts', server: true, max: 200, title: 'name', fields: [T('name', 'Name'), { key: 'auto', type: 'toggle', label: 'Apply without a code' }, T('code', 'Code', { ph: 'WELCOME10', when: (d) => !d.auto }), { key: 'kind', type: 'select', label: 'Gives', options: opt(['percent', 'Percent off'], ['amount', 'Amount off'], ['shipping', 'Free delivery']), def: 'percent' }, { key: 'value', type: 'num', label: 'How much', min: 0, max: 1e6, when: (d) => d.kind !== 'shipping' }, T('cat', 'Only this category', { hint: 'Empty applies to everything', when: (d) => d.kind !== 'shipping' }), { key: 'min', type: 'num', label: 'Minimum order', min: 0, max: 1e7 }, { key: 'limit', type: 'num', label: 'Total uses', min: 0, max: 1e6, hint: '0 means no limit' }, { key: 'from', type: 'date', label: 'Starts' }, { key: 'until', type: 'date', label: 'Ends' }, { key: 'off', type: 'toggle', label: 'Paused' }] }],
  booking: [{ key: 'services', type: 'items', label: 'Appointment types', max: 60, title: 'name', fields: [T('name', 'Name', { ph: 'Portrait session' }), { key: 'body', type: 'textarea', label: 'Description' }, { key: 'mins', type: 'num', label: 'Length in minutes', def: 60, min: 5, max: 1440 }, { key: 'price', type: 'num', label: 'Price', min: 0, max: 1e6, hint: '0 for free' }, { key: 'pay', type: 'select', label: 'Pay', options: opt(['later', 'Later'], ['now', 'When booking']), def: 'later', when: (s) => s.price > 0 }, { key: 'seats', type: 'num', label: 'People per slot', def: 1, min: 1, max: 1000 }, T('place', 'Where'), T('ask', 'Question to ask')] },
    { key: 'hours', type: 'items', label: 'Opening hours', max: 60, title: 'day', fields: [{ key: 'day', type: 'select', label: 'Day', options: DAYS, def: '1' }, T('from', 'From', { def: '09:00', ph: '09:00' }), T('to', 'To', { def: '17:00', ph: '17:00' })] },
    { key: 'closed', type: 'textarea', label: 'Days off', hint: 'One date on each line, like 2026-12-25' }, { key: 'step', type: 'select', label: 'Offer a time every', options: opt(['15', '15 minutes'], ['30', '30 minutes'], ['60', '1 hour'], ['0', 'One appointment']), def: '30' }, { key: 'gap', type: 'num', label: 'Minutes kept free between appointments', min: 0, max: 600 }, { key: 'notice', type: 'num', label: 'Hours of notice needed', def: 12, min: 0, max: 2000 }, { key: 'ahead', type: 'num', label: 'Days ahead people can book', def: 60, min: 1, max: 400 }],
  members: [{ key: 'on', type: 'toggle', label: 'Let visitors make accounts', hint: 'Members can open pages you restrict to them' }, { key: 'approve', type: 'toggle', label: 'Approve each new member by hand', when: is }, T('welcome', 'Message on the account page', { max: 400, when: is }), { key: 'plans', type: 'items', label: 'Plans', max: 20, title: 'name', when: is, fields: [T('name', 'Name'), { key: 'body', type: 'textarea', label: 'What is included', hint: 'One point on each line' }, { key: 'price', type: 'num', label: 'Price', min: 0, max: 1e6, hint: '0 for free' }, { key: 'every', type: 'select', label: 'Charge', options: opt(['once', 'Once'], ['month', 'Monthly'], ['year', 'Yearly']), def: 'month' }, { key: 'off', type: 'toggle', label: 'Closed to new members' }] }],
  mail: [T('from', 'Sender name'), { key: 'address', type: 'textarea', label: 'Postal address', hint: 'Anti-spam laws in many countries require one in marketing email' }, { key: 'confirm', type: 'toggle', label: 'Ask new subscribers to confirm by email', def: true }]
};

/* ---------- looking things up ---------- */
export const itemTime = (doc, p) => zoned(p.date, doc.tz);
export const isLive = (doc, p, now = Date.now()) => p.kind !== 'item' || (p.status === 'live' && !(itemTime(doc, p) > now) && doc.pages.some((x) => x.id === p.parent));
export function itemsOf(doc, id, { all, now = Date.now() } = {}) {
  const coll = doc.pages.find((p) => p.id === id); if (!coll?.coll) return [];
  const l = doc.pages.filter((p) => p.kind === 'item' && p.parent === id && (all || isLive(doc, p, now)));
  const s = COLLECTIONS[coll.coll].sort;
  if (s === 'date') l.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  if (s === 'start') l.sort((a, b) => (a.data.start < b.data.start ? -1 : 1));
  return l;
}
export const parentOf = (doc, p) => doc.pages.find((x) => x.id === p.parent);
export const accessOf = (doc, p) => (p.access && p.access !== 'public' ? p.access : p.kind === 'item' ? parentOf(doc, p)?.access || 'public' : 'public');
export const pathOf = (doc, p) => (p.kind === 'item' ? `${parentOf(doc, p)?.slug || 'item'}/${p.slug}` : p.id === doc.home ? '' : p.slug);
export const coverOf = (p) => p.data.image || p.data.images?.[0]?.media || '';
export const usesStore = (doc) => doc.pages.some((p) => p.coll === 'store');

/* ---------- products ---------- */
export const basePrice = (d) => (d.sale > 0 && d.sale < d.price ? d.sale : d.price);
export const variantPrice = (d, v) => (v && v.price > 0 ? v.price : basePrice(d));
// The real list of variants. Options without hand-written variants are combined.
export function variantsOf(d) {
  const o = (d.options || []).map((x) => words(x.values)).filter((x) => x.length); if (!o.length) return [];
  const names = o.reduce((a, l) => a.flatMap((x) => l.map((y) => (x ? `${x} / ${y}` : y))), ['']).slice(0, 250);
  const key = (s) => s.split('/').map((x) => x.trim().toLowerCase()).join('/');
  const by = new Map((d.variants || []).map((v) => [key(v.name), v]));
  return names.map((n) => ({ id: slugify(n), sku: '', price: 0, image: '', sold: false, ...by.get(key(n)), name: n, key: slugify(n) }));
}
export const stockKey = (id, v) => (v ? `${id}:${v}` : id);
function priceLine(c, p) {
  const d = p.data, cur = c.doc.store.currency, f = (n) => money(minor(n, cur), cur, c.doc.lang);
  if (d.kind === 'gift') return words(d.amounts).length ? `From ${esc(f(Math.min(...words(d.amounts).map(Number).filter(Boolean))))}` : '';
  const vs = variantsOf(d).map((v) => variantPrice(d, v)); const lo = vs.length ? Math.min(...vs) : basePrice(d), hi = vs.length ? Math.max(...vs) : lo;
  const each = { week: ' a week', month: ' a month', year: ' a year' }[d.repeat] || '';
  return `${hi > lo ? 'From ' : ''}${basePrice(d) < d.price && hi === lo ? `<s>${esc(f(d.price))}</s> ` : ''}${esc(f(lo))}${each}`;
}
export const soldOut = (c, p) => { const d = p.data; if (d.sold) return true; const vs = variantsOf(d); const none = (k) => c.stock?.[k] === 0; return vs.length ? vs.every((v) => v.sold || none(stockKey(p.id, v.key))) : none(p.id); };

/* ---------- cards ---------- */
const when = (c, p, o) => fmtDate(itemTime(c.doc, p), c.doc.tz, c.doc.lang, o);
export function eventWhen(c, d) {
  const tz = c.doc.tz, l = c.doc.lang, a = zoned(d.start, tz), b = zoned(d.end, tz); if (!Number.isFinite(a)) return '';
  const D = { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' }, H = { hour: 'numeric', minute: '2-digit' };
  const day = fmtDate(a, tz, l, D); if (!Number.isFinite(b) || b <= a) return `${day}, ${fmtDate(a, tz, l, H)}`;
  return day === fmtDate(b, tz, l, D) ? `${day}, ${fmtDate(a, tz, l, H)} to ${fmtDate(b, tz, l, H)}` : `${day}, ${fmtDate(a, tz, l, H)} to ${fmtDate(b, tz, l, D)}, ${fmtDate(b, tz, l, H)}`;
}
const meta = (c, p, type, s) => {
  const d = p.data;
  if (type === 'store') return s.showPrice === false ? '' : `<span class="cm price">${priceLine(c, p)}${soldOut(c, p) ? ' <em>Sold out</em>' : d.sale > 0 && d.sale < d.price ? ' <em>Sale</em>' : ''}</span>`;
  if (type === 'events') return `<span class="cm meta">${esc(eventWhen(c, d))}${d.venue ? `, ${esc(d.venue)}` : ''}</span>`;
  if (type === 'portfolio') return d.client ? `<span class="cm meta">${esc(d.client)}</span>` : '';
  if (type === 'course') return d.length ? `<span class="cm meta">${esc(d.length)}</span>` : '';
  if (s.showDate === false) return '';
  return `<span class="cm meta">${[when(c, p), d.author].filter(Boolean).map(esc).join(', ')}</span>`;
};
export function listItems(c, s) {
  const id = s.source || (c.page?.kind === 'item' ? c.page.parent : c.page?.id); const coll = c.doc.pages.find((p) => p.id === id);
  if (!coll?.coll) return { items: [], coll: null };
  let l = itemsOf(c.doc, id); const has = (f, v) => words(f).some((x) => x.toLowerCase() === v.trim().toLowerCase());
  if (s.cat) l = l.filter((p) => has(p.data.cats, s.cat)); if (s.tag) l = l.filter((p) => has(p.data.tags, s.tag)); if (s.featured) l = l.filter((p) => p.data.featured);
  if (coll.coll === 'events' && s.when !== 'all') { const n = Date.now(), end = (p) => zoned(p.data.end || p.data.start, c.doc.tz); l = s.when === 'past' ? l.filter((p) => end(p) < n).reverse() : l.filter((p) => !(end(p) < n)); }
  if (c.page?.kind === 'item') l = l.filter((p) => p.id !== c.page.id);
  if (s.order === 'az') l.sort((a, b) => a.title.localeCompare(b.title)); if (s.order === 'reverse') l.reverse(); if (s.order === 'mix') l.sort((a, b) => (slugify(a.id).split('').reverse().join('') < slugify(b.id).split('').reverse().join('') ? -1 : 1));
  return { items: l, coll };
}
export function cards(c, items, type, s) {
  return items.map((p, i) => {
    const d = p.data, m = c.media(coverOf(p)), v = s.variant;
    const second = type === 'store' && s.swap && d.images[1] && c.media(d.images[1].media);
    const pic = s.showImage === false ? '' : m ? `<span class="im">${c.img(m, { sizes: `(max-width:640px) 100vw, ${Math.ceil(100 / (s.columns || 2))}vw`, r: v === 'wall' ? 'auto' : s.ratio, alt: p.title })}${second && second.kind === 'image' ? `<span class="im2">${c.img(second, { sizes: '40vw', r: '' })}</span>` : ''}</span>` : type === 'blog' || type === 'events' ? '' : `<span class="im"><span class="noim"${s.ratio && s.ratio !== 'auto' ? ` style="aspect-ratio:${s.ratio}"` : ''}></span></span>`;
    const x = s.showText === false ? '' : d.excerpt || (type === 'blog' ? excerpt(p) : '');
    const link = type === 'blog' && d.source && safeUrl(d.source) && !c.edit ? `href="${esc(safeUrl(d.source))}"` : c.href('page:' + p.id);
    const lock = accessOf(c.doc, p) !== 'public' ? '<span class="lk" title="Members only">Members</span>' : '';
    return `<a class="cd2" ${link} data-cats="${esc(words(d.cats).join('|').toLowerCase())}" data-tags="${esc(words(d.tags).join('|').toLowerCase())}" data-month="${esc((type === 'events' ? d.start : p.date).slice(0, 7))}"${type === 'course' ? ` data-done="${p.id}"` : ''}${s.more && i >= s.count ? ' hidden data-later' : ''}>${pic}<span class="cb">${type === 'blog' ? meta(c, p, type, s) : ''}<strong class="h3">${esc(p.title)}</strong>${type !== 'blog' ? meta(c, p, type, s) : ''}${x ? `<span class="cx">${esc(x)}</span>` : ''}${lock}</span></a>`;
  }).join('');
}
export const excerpt = (p, n = 220) => { const t = p.data.excerpt || plain(wordsOf(p).join(' ')); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '...' : t; };
export function renderList(c, s) {
  const { items, coll } = listItems(c, s); if (!coll) return '';
  const type = coll.coll; const l = s.more ? items : items.slice(0, s.count); if (!l.length) return c.edit ? `<div class="ph"><span>${items.length ? 'Nothing to show' : `No ${COLLECTIONS[type].item}s to show yet`}</span></div>` : `<p class="meta">Nothing here yet.</p>`;
  if (s.variant === 'chapters') { const by = new Map(); l.forEach((p) => { const k = p.data.chapter || ''; by.set(k, [...(by.get(k) || []), p]); }); return `<div class="chs" data-course="${coll.id}"><p class="prog" hidden><i></i><span></span></p>${[...by].map(([k, v]) => `<section>${k ? `<h3 class="h3">${esc(k)}</h3>` : ''}<div class="cl2 cl-lines">${cards(c, v, type, { ...s, showImage: false, more: false })}</div></section>`).join('')}</div>`; }
  const cats = [...new Map(l.flatMap((p) => words(p.data.cats)).map((x) => [x.toLowerCase(), x])).values()];
  const nav = s.filter && cats.length > 1 ? `<div class="cfil" role="group" aria-label="Filter by category"><button type="button" aria-pressed="true" data-cat="">All</button>${cats.map((x) => `<button type="button" aria-pressed="false" data-cat="${esc(x.toLowerCase())}">${esc(x)}</button>`).join('')}</div>` : '';
  return `${nav}<div class="cl2 cl-${s.variant} ct-${type}" style="--n:${s.columns};--gap:${s.gap}px"${s.variant === 'carousel' ? ' tabindex="0" aria-label="Scrolling list"' : ''}>${cards(c, l, type, s)}</div>${s.more && l.length > s.count ? `<div class="btns"><button type="button" class="btn" data-more="${s.count}">Show more</button></div>` : ''}`;
}

/* ---------- item pages ---------- */
const ics = (c, p) => {
  const d = p.data, f = (t) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''), e = (s) => String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'); const a = zoned(d.start, c.doc.tz), b = zoned(d.end, c.doc.tz);
  if (!Number.isFinite(a)) return '';
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Proofsheet//EN', 'BEGIN:VEVENT', `UID:${p.id}@proofsheet`, `DTSTAMP:${f(a)}`, `DTSTART:${f(a)}`, `DTEND:${f(Number.isFinite(b) && b > a ? b : a + 36e5)}`, `SUMMARY:${e(p.title)}`, `LOCATION:${e([d.venue, d.address].filter(Boolean).join(', '))}`, `DESCRIPTION:${e(d.excerpt)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'));
};
const mapUrl = (a) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a);
export function productForm(c, p) {
  const d = p.data, cur = c.doc.store.currency, lang = c.doc.lang, vs = variantsOf(d), opts = (d.options || []).map((o) => ({ name: o.name, values: words(o.values) })).filter((o) => o.values.length);
  const out = soldOut(c, p); const pay = safeUrl(d.pay); const left = !vs.length && c.stock?.[p.id] > 0 && c.stock[p.id] <= (c.doc.store.low || 0) ? `<p class="meta">Only ${c.stock[p.id]} left</p>` : '';
  if (pay && !out) return `<p class="buy"><a class="btn" href="${esc(pay)}" target="_blank" rel="noopener">Buy now</a></p>`;
  if (c.static && !c.doc.store.email) return out ? '<p class="buy"><b>Sold out</b></p>' : '';
  const data = { id: p.id, title: p.title, url: c.resolve('page:' + p.id), img: c.media(coverOf(p))?.src(480) || '', kind: d.kind, repeat: d.repeat, price: minor(basePrice(d), cur), stock: vs.length ? undefined : c.stock?.[p.id], v: vs.map((v) => ({ k: v.key, n: v.name, p: minor(variantPrice(d, v), cur), img: c.media(v.image)?.src(1600) || '', s: v.sold ? 0 : c.stock?.[stockKey(p.id, v.key)] })) };
  const id = 'b-' + p.id;
  const wait = d.waitlist && c.live ? `<form class="cf join" data-join="waitlist" data-item="${p.id}"${out ? '' : ' hidden'}><div class="fd"><label for="${id}w">Email me when it is back</label><input type="email" id="${id}w" name="email" required autocomplete="email"></div><div class="fd"><button class="btn">Join the waitlist</button><p class="fmsg" role="status"></p></div></form>` : '';
  return `<form class="buy" data-buy='${esc(JSON.stringify(data))}'>${opts.map((o, i) => `<div class="fd"><label for="${id}${i}">${esc(o.name)}</label><select id="${id}${i}" data-opt>${o.values.map((v) => `<option>${esc(v)}</option>`).join('')}</select></div>`).join('')}${d.kind === 'gift' ? `<div class="fd"><label for="${id}a">Amount</label><select id="${id}a" name="amount">${words(d.amounts).map(Number).filter((n) => n > 0).map((n) => `<option value="${minor(n, cur)}">${esc(money(minor(n, cur), cur, lang))}</option>`).join('')}</select></div><div class="fd"><label for="${id}t">Send it to <small>(optional)</small></label><input type="email" id="${id}t" name="to" placeholder="Their email"></div>` : ''}${d.ask ? `<div class="fd"><label for="${id}q">${esc(d.ask)}</label><input id="${id}q" name="ask" maxlength="300"></div>` : ''}${d.kind === 'gift' || d.repeat !== 'once' || d.kind === 'digital' ? '' : `<div class="fd qty"><label for="${id}n">Quantity</label><input type="number" id="${id}n" name="qty" value="1" min="1" max="99" inputmode="numeric"></div>`}<div class="fd"><button class="btn" type="submit"${out ? ' disabled' : ''}>${out ? 'Sold out' : 'Add to cart'}</button>${left}<p class="fmsg" role="status"></p></div></form>${wait}`;
}
const stars = (n) => `<span class="str" role="img" aria-label="${n} out of 5">${'\u2605'.repeat(Math.round(n))}${'\u2606'.repeat(5 - Math.round(n))}</span>`;
export function itemTop(c) {
  const p = c.page, par = parentOf(c.doc, p), type = par?.coll || 'blog', d = p.data; const up = par ? `<p class="crumb"><a ${c.href('page:' + par.id)}>${esc(par.title)}</a></p>` : '';
  const wrap = (cls, inner) => `<section class="s itop it2-${type} ${cls} pt-m pb-s al-left"${c.edit ? ' data-s="itop" data-label="Details"' : ''}><div class="in">${inner}</div></section>`;
  const cat = words(d.cats).map((x) => `<a ${c.href('page:' + par.id + '#cat-' + slugify(x))}>${esc(x)}</a>`).join(', ');
  if (type === 'store') {
    const pics = d.images.map((g) => [g, c.media(g.media)]).filter((x) => x[1]); const rv = c.comments || [];
    return wrap('w-content', `${up}<div class="pdp"><div class="pdg g">${pics.length ? pics.map(([g, m], i) => (m.web ? `<div class="im">${playBtn(c, m, p.title, `${m.w}/${m.h}`)}</div>` : m.kind === 'video' ? `<div class="im"><video src="${esc(m.src())}" controls playsinline preload="metadata"></video></div>` : `<figure class="gi"><button type="button" class="im lb" aria-label="Open photo ${i + 1}" data-full="${esc(m.src(2560))}" data-cap="${esc(g.caption)}" data-alt="${esc(m.alt || p.title)}">${c.img(m, { sizes: '(max-width:800px) 100vw, 55vw', r: 'auto', alt: p.title, eager: !i })}</button></figure>`)).join('') : c.edit ? '<div class="ph" style="aspect-ratio:1"><span>Add photos in the product details</span></div>' : ''}</div><div class="pdi"><h1 class="h2">${esc(p.title)}</h1>${rv.length ? `<p class="meta"><a href="#talk">${stars(rv.reduce((a, r) => a + r.stars, 0) / rv.length)} ${rv.length} ${rv.length === 1 ? 'review' : 'reviews'}</a></p>` : ''}<p class="price" data-price>${priceLine(c, p)}</p>${d.excerpt ? `<p class="pre">${esc(d.excerpt)}</p>` : ''}${productForm(c, p)}</div></div>`);
  }
  if (type === 'events') { const cal = ics(c, p), m = c.media(d.image); const addr = [d.venue, d.address].filter(Boolean).join(', '); return wrap('w-content', `${up}<div class="evt"><div><h1 class="h1 sz-m">${esc(p.title)}</h1><p class="lead">${esc(eventWhen(c, d))}</p>${addr ? `<p><a href="${esc(mapUrl(d.address || addr))}" target="_blank" rel="noopener">${esc(addr)}</a></p>` : ''}${d.excerpt ? `<p class="pre">${esc(d.excerpt)}</p>` : ''}<div class="btns">${d.btn ? `<a class="btn" ${c.href(d.href)}>${esc(d.btn)}</a>` : ''}${cal ? `<a class="alt2" href="${esc(cal)}" download="${esc(p.slug)}.ics">Add to calendar</a>` : ''}</div></div>${m ? `<div class="im">${c.img(m, { sizes: '(max-width:800px) 100vw, 50vw' })}</div>` : ''}</div>`); }
  if (type === 'course') { const l = itemsOf(c.doc, p.parent), n = l.findIndex((x) => x.id === p.id); return wrap('w-content', `${up}<h1 class="h2">${esc(p.title)}</h1><p class="meta">${n >= 0 ? `Lesson ${n + 1} of ${l.length}` : ''}${d.length ? `, ${esc(d.length)}` : ''}</p>${c.video(d) || ''}`); }
  if (type === 'portfolio') return wrap('w-content', `${up}<h1 class="h1 sz-m">${esc(p.title)}</h1>${d.client ? `<p class="lead">${esc(d.client)}</p>` : ''}${d.excerpt ? `<p class="intro pre">${esc(d.excerpt)}</p>` : ''}`);
  const m = c.media(d.image), a = d.audio && c.media(d.audio);
  return wrap('w-narrow', `${up}<h1 class="h1 sz-m">${esc(p.title)}</h1><p class="meta">${[when(c, p), d.author].filter(Boolean).map(esc).join(', ')}${cat ? `<span class="cats">${cat}</span>` : ''}</p>${m ? `<div class="im">${c.img(m, { sizes: '(max-width:760px) 100vw, 760px', eager: true })}</div>` : ''}${a ? `<audio controls preload="none" src="${esc(a.src())}"></audio>` : ''}`);
}
export function itemEnd(c) {
  const p = c.page, par = parentOf(c.doc, p), type = par?.coll || 'blog', d = p.data; if (!par) return '';
  const l = itemsOf(c.doc, p.parent), i = l.findIndex((x) => x.id === p.id); const out = [];
  if (type === 'blog') { const tags = words(d.tags); if (tags.length) out.push(`<p class="tags">${tags.map((t) => `<a ${c.href('page:' + par.id + '#tag-' + slugify(t))}>${esc(t)}</a>`).join(' ')}</p>`); out.push('<p class="share"><button type="button" class="alt2" data-share>Share this post</button></p>'); }
  if (type === 'course') out.push(`<p class="share"><button type="button" class="btn" data-finish="${p.id}" data-course="${par.id}">Mark as done</button></p>`);
  const talk = type === 'store' ? d.reviews : type === 'blog' && d.comments;
  if (talk && c.edit) out.push(`<p class="meta">${type === 'store' ? 'Reviews' : 'Comments'} appear here on your site.</p>`);
  if (talk && c.live) out.push(talkHtml(c, p, type === 'store'));
  if (type === 'store' && d.related) { const same = new Set(words(d.cats).map((x) => x.toLowerCase())); const r = l.filter((x) => x.id !== p.id).map((x) => [words(x.data.cats).filter((k) => same.has(k.toLowerCase())).length, x]).sort((a, b) => b[0] - a[0]).slice(0, 4).map((x) => x[1]); if (r.length) out.push(`<h2 class="h3">You might also like</h2><div class="cl2 cl-grid ct-store" style="--n:4;--gap:18px">${cards(c, r, 'store', { variant: 'grid', columns: 4, ratio: '1/1', showText: false })}</div>`); }
  if (type !== 'store' && type !== 'events' && i >= 0 && l.length > 1) { const [a, b] = type === 'blog' ? [l[i + 1], l[i - 1]] : [l[i - 1], l[i + 1]]; out.push(`<nav class="pn" aria-label="More">${a ? `<a ${c.href('page:' + a.id)}><small>Previous</small>${esc(a.title)}</a>` : '<span></span>'}${b ? `<a ${c.href('page:' + b.id)}><small>Next</small>${esc(b.title)}</a>` : ''}</nav>`); }
  return out.length ? `<section class="s iend pt-s pb-m ${type === 'blog' ? 'w-narrow' : 'w-content'}"${c.edit ? ' data-s="iend" data-label="End"' : ''}><div class="in">${out.join('')}</div></section>` : '';
}
function talkHtml(c, p, review) {
  const l = c.comments || [], what = review ? 'review' : 'comment'; const tree = (pid) => l.filter((x) => (x.parent || 0) === pid).map((x) => `<li><p><strong>${esc(x.name)}</strong> <span class="meta">${esc(fmtDate(x.created, c.doc.tz, c.doc.lang))}</span>${review ? ` ${stars(x.stars)}` : ''}</p><p class="pre">${esc(x.body)}</p>${review ? '' : `<button type="button" class="alt2" data-reply="${x.id}" data-name="${esc(x.name)}">Reply</button>`}${review || !l.some((y) => y.parent === x.id) ? '' : `<ul>${tree(x.id)}</ul>`}</li>`).join('');
  return `<div class="talk" id="talk"><h2 class="h3">${l.length ? `${l.length} ${what}${l.length === 1 ? '' : 's'}` : review ? 'Reviews' : 'Comments'}</h2>${l.length ? `<ul>${tree(0)}</ul>` : ''}<form class="cf" method="post" action="/_ps/comment" data-done="Thanks. It appears here once it has been approved."><input type="hidden" name="item" value="${p.id}"><input type="hidden" name="parent" value=""><div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div><div class="fd half"><label for="cn">Name</label><input id="cn" name="name" required maxlength="80" autocomplete="name"></div><div class="fd half"><label for="ce">Email <small>(not shown)</small></label><input id="ce" type="email" name="email" required autocomplete="email"></div>${review ? '<div class="fd"><label for="cs">Rating</label><select id="cs" name="stars"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></div>' : ''}<div class="fd"><label for="cb">Your ${what}</label><textarea id="cb" name="body" rows="4" required maxlength="4000"></textarea></div><div class="fd"><button class="btn">Send ${what}</button><p class="fmsg" role="status"></p></div></form></div>`;
}

/* ---------- feeds, search and structured data ---------- */
export function feed(c, coll, origin, url) {
  const l = itemsOf(c.doc, coll.id).filter((p) => accessOf(c.doc, p) === 'public').slice(0, 50), abs = (u) => (/^https?:/.test(u) ? u : origin + (u.startsWith('/') ? u : '/' + u)); const pod = l.some((p) => p.data.audio); const show = c.media(c.doc.shareImage);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"${pod ? ' xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"' : ''}><channel><title>${esc(`${coll.title}, ${c.doc.title}`)}</title><link>${esc(url(coll))}</link><description>${esc(coll.seoDesc || c.doc.desc || coll.title)}</description><language>${esc(c.doc.lang)}</language><atom:link href="${esc(url(coll).replace(/\/$/, ''))}/rss.xml" rel="self" type="application/rss+xml"/>${pod ? `<itunes:author>${esc(c.doc.title)}</itunes:author><itunes:explicit>false</itunes:explicit>${show ? `<itunes:image href="${esc(abs(show.src(1600)))}"/>` : ''}` : ''}${l.map((p) => { const a = p.data.audio && c.media(p.data.audio); const body = wordsOf(p).join('').replace(/href="page:\w+"/g, ''); return `<item><title>${esc(p.title)}</title><link>${esc(url(p))}</link><guid isPermaLink="false">${p.id}</guid><pubDate>${new Date(itemTime(c.doc, p) || 0).toUTCString()}</pubDate><description>${esc(body || excerpt(p))}</description>${words(p.data.cats).map((x) => `<category>${esc(x)}</category>`).join('')}${a ? `<enclosure url="${esc(abs(a.src()))}" length="${a.bytes || 0}" type="${a.ext === 'mp3' ? 'audio/mpeg' : 'audio/' + a.ext}"/>` : ''}</item>`; }).join('')}</channel></rss>`;
}
export function searchIndex(c, url) {
  return c.doc.pages.filter((p) => (p.kind === 'page' || p.kind === 'item') && !p.hideIndex && isLive(c.doc, p) && accessOf(c.doc, p) === 'public' && !c.locked?.has(p.id) && !c.locked?.has(p.parent)).map((p) => ({ t: p.title, u: url(p), d: p.kind === 'item' ? excerpt(p, 160) : p.seoDesc || '', x: plain(allSections(p, true).map((s) => [s.heading, s.text, s.body, ...(s.blocks || []).flatMap((b) => [b.kind === 'heading' && b.words, b.kind === 'text' && b.body, b.quote]), ...(Array.isArray(s.items) ? s.items.flatMap((i) => [i.title, i.body, i.q, i.a]) : [])].filter(Boolean).join(' ')).join(' ')).slice(0, 1500), k: p.kind === 'item' ? COLLECTIONS[parentOf(c.doc, p).coll].label : '', i: p.kind === 'item' ? c.media(coverOf(p))?.src(480) || '' : '' }));
}
export function jsonLd(c, origin, path) {
  const p = c.page, doc = c.doc, abs = (u) => (/^https?:/.test(u) ? u : origin + u), url = origin + path; if (!p || !origin) return '';
  const img = p.kind === 'item' && c.media(coverOf(p)); const image = img ? abs(img.src(1600)) : undefined; let o;
  if (p.kind !== 'item') { if (p.id !== doc.home) return ''; const logo = c.media(doc.logo); o = { '@type': 'WebSite', name: doc.title, url: origin + '/', description: doc.desc || undefined, publisher: { '@type': 'Organization', name: doc.title, logo: logo ? abs(logo.src(960)) : undefined, sameAs: doc.social.map((s) => s.url).filter((u) => /^https?:/.test(u)) } }; } else {
    const d = p.data, type = parentOf(doc, p)?.coll, iso = (s) => { const t = zoned(s, doc.tz); return Number.isFinite(t) ? new Date(t).toISOString() : undefined; };
    if (type === 'blog') o = { '@type': 'BlogPosting', headline: p.title, datePublished: iso(p.date), author: { '@type': 'Person', name: d.author || doc.title }, image, mainEntityOfPage: url };
    else if (type === 'events') o = { '@type': 'Event', name: p.title, startDate: iso(d.start), endDate: iso(d.end), location: d.venue || d.address ? { '@type': 'Place', name: d.venue || d.address, address: d.address || undefined } : undefined, image, description: d.excerpt || undefined, url };
    else if (type === 'store') { const r = c.comments || []; o = { '@type': 'Product', name: p.title, image, description: d.excerpt || undefined, sku: d.sku || undefined, offers: d.kind === 'gift' ? undefined : { '@type': 'Offer', price: basePrice(d), priceCurrency: doc.store.currency, availability: `https://schema.org/${soldOut(c, p) ? 'OutOfStock' : 'InStock'}`, url }, aggregateRating: r.length ? { '@type': 'AggregateRating', ratingValue: +(r.reduce((a, x) => a + x.stars, 0) / r.length).toFixed(1), reviewCount: r.length } : undefined }; } else return '';
  }
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>\n`;
}
export const today = (tz) => localStamp(Date.now(), tz);
