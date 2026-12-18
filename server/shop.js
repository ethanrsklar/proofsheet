// Prices, checkout and orders. Every amount is worked out here from the published site, never taken from the browser.
import crypto from 'node:crypto';
import path from 'node:path';
import { config } from './config.js';
import { one, all, run, tx } from './db.js';
import { Err, bad, newId, token, limit, isEmail, seal, unseal, same } from './lib.js';
import { mail, canMail } from './mail.js';
import { siteUrl } from './domains.js';
import { getMedia, dirFor } from './media.js';
import { cleanDoc } from '../shared/render.js';
import { isLive, accessOf, parentOf, variantsOf, variantPrice, basePrice, stockKey } from '../shared/collections.js';
import { minor, money, words, zoned } from '../shared/util.js';

/* ---------- payment keys ---------- */
export const secret = (site, key) => { const r = one('SELECT value FROM secrets WHERE site_id=? AND key=?', site, key); if (!r) return ''; try { return unseal(r.value); } catch { return ''; } };
export const setSecret = (site, key, v) => (v ? run('INSERT INTO secrets VALUES(?,?,?) ON CONFLICT DO UPDATE SET value=excluded.value', site, key, seal(v)) : run('DELETE FROM secrets WHERE site_id=? AND key=?', site, key));
const flat = (o, pre = '', out = new URLSearchParams()) => { for (const [k, v] of Object.entries(o)) { if (v == null) continue; const n = pre ? `${pre}[${k}]` : k; if (typeof v === 'object') flat(v, n, out); else out.append(n, String(v)); } return out; };
export async function stripe(site, method, p, body, idem) {
  const key = secret(site, 'stripe'); if (!key) throw new Err(400, 'Card payments are not set up.');
  let r; try { r = await fetch(config.stripeApi + '/v1' + p, { method, headers: { Authorization: 'Bearer ' + key, 'Stripe-Version': '2024-06-20', ...(idem ? { 'Idempotency-Key': idem } : {}) }, body: body ? flat(body) : undefined, signal: AbortSignal.timeout(20000) }); } catch { throw new Err(502, 'The payment service did not answer. Try again in a minute.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) { console.error('stripe:', r.status, j.error?.message); throw Object.assign(new Err(502, 'The payment service refused this. The store owner may need to check their settings.'), { stripe: j.error?.message || '' }); }
  return j;
}

/* ---------- prices ---------- */
export const toMinor = minor; export const leastCharge = (cur) => minor(1, cur); // One dollar, euro or 1 yen.
export const stockOf = (site) => Object.fromEntries(all('SELECT key, qty FROM stock WHERE site_id=?', site).map((r) => [r.key, r.qty]));
const code = (s) => String(s || '').trim().toUpperCase().slice(0, 60);
const place = (s, n) => String(s || '').trim().toUpperCase().slice(0, n);
export function price(site, doc, b, { can = () => false } = {}) {
  const cur = doc.store.currency, stock = stockOf(site.id), notes = [], lines = [], now = Date.now(), want = {};
  for (const x of (Array.isArray(b.items) ? b.items : []).slice(0, 100)) {
    const p = doc.pages.find((q) => q.id === x?.id && q.kind === 'item'); const d = p?.data;
    if (!p || parentOf(doc, p)?.coll !== 'store' || !isLive(doc, p, now) || (accessOf(doc, p) !== 'public' && !can(accessOf(doc, p)))) { notes.push('Something in your cart is no longer for sale, so it was left out.'); continue; }
    const vs = variantsOf(d), v = vs.length ? vs.find((q) => q.key === x.v) : null; if (vs.length && !v) { notes.push(`Choose ${p.title} again. Its options changed.`); continue; }
    let q = Math.max(1, Math.min(99, Math.floor(+x.q) || 1)), unit; if (d.kind === 'gift') { unit = Math.floor(+x.amount); if (!words(d.amounts).some((n) => minor(n, cur) === unit)) { notes.push('Choose the gift card amount again.'); continue; } q = 1; } else unit = minor(v ? variantPrice(d, v) : basePrice(d), cur);
    if (d.repeat !== 'once' || d.kind === 'digital') q = 1;
    const key = stockKey(p.id, v?.key), has = d.sold || v?.sold ? 0 : stock[key]; if (has != null) { const left = Math.max(0, has - (want[key] || 0)); if (!left) { notes.push(`${p.title}${v ? `, ${v.name}` : ''} is sold out.`); continue; } if (q > left) { q = left; notes.push(`Only ${left} of ${p.title} left.`); } }
    want[key] = (want[key] || 0) + q;
    lines.push({ id: p.id, v: v?.key || '', title: p.title, variant: v?.name || '', sku: v?.sku || d.sku, kind: d.kind, repeat: d.kind === 'gift' ? 'once' : d.repeat, unit, q, sum: unit * q, net: unit * q, kg: d.kind === 'physical' ? d.weight * q : 0, cats: words(d.cats).map((s) => s.toLowerCase()), ask: d.ask && x.a ? `${d.ask}: ${String(x.a).slice(0, 300)}` : '', to: d.kind === 'gift' && isEmail(x.to) ? x.to : '', file: d.kind === 'digital' ? d.file : '', track: has != null });
  }
  const subtotal = lines.reduce((a, l) => a + l.sum, 0), discounts = [], typed = code(b.code); let freeShip = false, known = false;
  for (const d of doc.store.discounts) {
    if (d.off || (d.auto ? false : !typed || code(d.code) !== typed)) continue; if (!d.auto) known = true; const why = d.auto ? null : (m) => notes.push(m);
    if (zoned(d.from, doc.tz) > now || zoned(d.until, doc.tz) <= now) { why?.('That code is not active right now.'); continue; } if (subtotal < minor(d.min, cur)) { why?.(`That code needs an order of ${money(minor(d.min, cur), cur, doc.lang)} or more.`); continue; }
    if (d.limit > 0 && one('SELECT count(*) n FROM uses WHERE site_id=? AND discount=?', site.id, d.id).n >= d.limit) { why?.('That code has been used up.'); continue; }
    if (d.kind === 'shipping') { freeShip = true; discounts.push({ id: d.id, name: d.name || d.code, off: 0 }); continue; }
    const hit = lines.filter((l) => l.kind !== 'gift' && (!d.cat || l.cats.includes(d.cat.trim().toLowerCase()))), base = hit.reduce((a, l) => a + l.net, 0); if (!base) { why?.('That code does not apply to these items.'); continue; }
    const off = Math.min(base, d.kind === 'percent' ? Math.round((base * Math.min(100, d.value)) / 100) : minor(d.value, cur)); let left = off; hit.forEach((l, i) => { const x = i === hit.length - 1 ? left : Math.min(left, Math.round((off * l.net) / base)); l.net -= x; left -= x; });
    discounts.push({ id: d.id, name: d.name || d.code, off });
  }
  if (typed && !known) notes.push('That discount code was not recognized.');
  const net = lines.reduce((a, l) => a + l.net, 0), needsShipping = lines.some((l) => l.kind === 'physical'), country = place(b.country, 2), state = place(b.state, 40), kg = lines.reduce((a, l) => a + l.kg, 0);
  const options = !needsShipping ? [] : doc.store.shipping.filter((s) => s.kind === 'pickup' || !s.places || words(s.places).some((x) => x.toUpperCase() === country)).map((s) => ({ id: s.id, name: s.name || 'Delivery', kind: s.kind, price: s.kind === 'pickup' || freeShip || (s.free > 0 && net >= minor(s.free, cur)) ? 0 : minor(s.price + (s.kind === 'weight' ? s.perKg * kg : 0), cur) }));
  if (needsShipping && !doc.store.shipping.length) options.push({ id: 'std', name: 'Delivery', kind: 'flat', price: 0 });
  const chosen = options.find((s) => s.id === b.ship) || options[0], shipping = needsShipping ? chosen?.price ?? null : 0;
  const taxes = doc.store.taxes.filter((t) => t.rate > 0 && place(t.country, 2) === country && (!t.state || place(t.state, 40) === state)).map((t) => ({ name: `${t.name || 'Tax'} (${t.rate}%)`, amount: Math.round(((lines.filter((l) => l.kind === 'physical' || (t.services && l.kind !== 'gift')).reduce((a, l) => a + l.net, 0) + (t.ship ? shipping || 0 : 0)) * t.rate) / 100) })).filter((t) => t.amount > 0);
  const before = net + (shipping || 0) + taxes.reduce((a, t) => a + t.amount, 0), repeat = [...new Set(lines.map((l) => l.repeat).filter((r) => r !== 'once'))]; let gift = 0; const gc = code(b.gift);
  if (gc) { const g = one('SELECT balance FROM gifts WHERE site_id=? AND code=?', site.id, gc); if (!g) notes.push('That gift card was not recognized.'); else if (repeat.length) notes.push('Gift cards cannot pay for subscriptions.'); else if (!g.balance) notes.push('That gift card is empty.'); else gift = Math.min(before, g.balance); }
  if (repeat.length > 1) notes.push('Subscriptions that renew at different times need separate orders.');
  const methods = [secret(site.id, 'stripe') && { id: 'stripe', name: 'Card or wallet' }, doc.store.manual && !repeat.length && { id: 'manual', name: 'Pay later' }].filter(Boolean);
  return { lines, subtotal, discounts, needsShipping, options, ship: chosen?.id || '', shipName: chosen?.name || '', pickup: chosen?.kind === 'pickup', shipping, taxes, gift, giftCode: gift ? gc : '', total: before - gift, repeat, methods: repeat.length > 1 ? [] : methods, notes: [...new Set(notes)], currency: cur };
}
export const publicQuote = ({ lines, giftCode, repeat, currency, ...q }) => q;

/* ---------- orders ---------- */
export const docOfSite = (site) => cleanDoc(JSON.parse(site.published || site.draft));
export const orderUrl = (site, o) => `${siteUrl(site)}/order/${o.token}`;
const ownerMail = (site) => one('SELECT email FROM users WHERE id=?', site.user_id).email;
export const shape = (o) => ({ ...o, data: JSON.parse(o.data) });
export function makeOrder(site, o) {
  const row = { id: newId(), token: token(), created: Date.now(), name: '', method: '', person_id: null, ...o };
  row.number = (one('SELECT max(number) n FROM orders WHERE site_id=?', site.id).n || 1000) + 1;
  run('INSERT INTO orders(id,site_id,number,token,kind,email,name,data,total,currency,status,method,person_id,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)', row.id, site.id, row.number, row.token, row.kind, row.email, row.name, JSON.stringify(row.data), row.total, row.currency, 'pending', row.method, row.person_id, row.created);
  return row;
}
export async function payByCard(site, o, { items, off = 0, repeat, doc }) {
  const url = orderUrl(site, o), every = { week: 'week', month: 'month', year: 'year' };
  const coupon = off > 0 ? (await stripe(site.id, 'POST', '/coupons', { amount_off: off, currency: o.currency.toLowerCase(), duration: 'once', max_redemptions: 1, name: 'Discount' }, 'c' + o.id)).id : null;
  const s = await stripe(site.id, 'POST', '/checkout/sessions', {
    mode: repeat ? 'subscription' : 'payment', success_url: url + '?paid=1', cancel_url: url + '?back=1', customer_email: o.email || undefined, client_reference_id: o.id, metadata: { order: o.id, site: site.id }, expires_at: Math.floor(Date.now() / 1000) + 1860,
    line_items: items.filter((l) => l.unit > 0).map((l) => ({ quantity: l.q, price_data: { currency: o.currency.toLowerCase(), unit_amount: l.unit, product_data: { name: (l.title + (l.variant ? `, ${l.variant}` : '')).slice(0, 250) }, ...(every[l.repeat] ? { recurring: { interval: every[l.repeat] } } : {}) } })),
    ...(coupon ? { discounts: [{ coupon }] } : {}), ...(doc?.lang ? { locale: ['en', 'es', 'fr', 'de', 'it', 'nl', 'pt', 'ja', 'sv', 'da', 'nb', 'fi', 'pl'].includes(doc.lang.slice(0, 2)) ? doc.lang.slice(0, 2) : 'auto' } : {})
  }, 's' + o.id);
  run('UPDATE orders SET ref=? WHERE id=?', s.id, o.id);
  return s.url;
}
export async function checkout(site, doc, b, person, can) {
  const q = price(site, doc, b, { can }); if (!q.lines.length) throw new Err(400, q.notes[0] || 'Your cart is empty.');
  const email = String(b.email || '').trim(), name = String(b.name || '').trim().slice(0, 120); if (!isEmail(email)) bad('Enter a valid email address.'); if (!name) bad('Enter your name.');
  if (q.needsShipping && q.shipping == null) bad('This store does not deliver to that country.'); const line = String(b.line || '').trim().slice(0, 200), city = String(b.city || '').trim().slice(0, 80); if (q.needsShipping && !q.pickup && (!line || !city)) bad('Enter the delivery address.');
  if (b.expect != null && +b.expect !== q.total) throw new Err(409, `The total changed to ${money(q.total, q.currency, doc.lang)}. ${q.notes.join(' ')} Check your order and try again.`);
  const method = q.total === 0 && !q.repeat.length ? 'free' : q.methods.find((m) => m.id === b.method)?.id; if (!method) bad('Choose how to pay.');
  const o = tx(() => {
    const o = makeOrder(site, { kind: 'cart', email, name, total: q.total, currency: q.currency, method, person_id: person?.id || null, data: { lines: q.lines.map(({ cats, net, kg, ...l }) => l), subtotal: q.subtotal, discounts: q.discounts, shipping: q.shipping, shipName: q.shipName, taxes: q.taxes, gift: q.gift, giftCode: q.giftCode, address: { line, city, state: place(b.state, 40), zip: String(b.zip || '').trim().slice(0, 20), country: place(b.country, 2) }, note: String(b.note || '').slice(0, 1000) } });
    for (const l of q.lines) if (l.track && !run('UPDATE stock SET qty=qty-? WHERE site_id=? AND key=? AND qty>=?', l.q, site.id, stockKey(l.id, l.v), l.q).changes) throw new Err(409, `${l.title} just sold out.`);
    for (const d of q.discounts) run('INSERT INTO uses VALUES(?,?,?)', site.id, d.id, o.id);
    if (q.gift && !run('UPDATE gifts SET balance=balance-? WHERE site_id=? AND code=? AND balance>=?', q.gift, site.id, q.giftCode, q.gift).changes) throw new Err(409, 'That gift card was just used. Check your order again.');
    return o;
  });
  if (b.news) addContact(site, email, name, 'checkout', 'on');
  if (method === 'free') { await markPaid(site, o.id); return { url: orderUrl(site, o), clear: true }; }
  if (method === 'manual') { tell(site, doc, shape(one('SELECT * FROM orders WHERE id=?', o.id))); return { url: orderUrl(site, o), clear: true }; }
  const items = [...q.lines, ...(q.shipping ? [{ title: q.shipName, unit: q.shipping, q: 1 }] : []), ...q.taxes.map((t) => ({ title: t.name, unit: t.amount, q: 1 }))];
  try { return { url: await payByCard(site, o, { items, off: q.discounts.reduce((a, d) => a + d.off, 0) + q.gift, repeat: q.repeat.length > 0, doc }) }; } catch (e) { cancelOrder(site, o.id); throw e; }
}
// Puts back whatever an unpaid order was holding.
export function cancelOrder(site, id, to = 'cancelled') {
  return tx(() => {
    const r = one('SELECT * FROM orders WHERE id=? AND site_id=?', id, site.id); if (!r || ['cancelled', 'refunded'].includes(r.status)) return false; const d = JSON.parse(r.data);
    for (const l of d.lines || []) if (l.track) run('UPDATE stock SET qty=qty+? WHERE site_id=? AND key=?', l.q, site.id, stockKey(l.id, l.v)); if (d.gift) run('UPDATE gifts SET balance=min(initial,balance+?) WHERE site_id=? AND code=?', d.gift, site.id, d.giftCode);
    run('DELETE FROM uses WHERE order_id=?', id); run('UPDATE orders SET status=? WHERE id=?', to, id); run("UPDATE bookings SET status='cancelled' WHERE order_id=? AND status<>'cancelled'", id); run('UPDATE gifts SET balance=0 WHERE order_id=?', id); if (d.plan && r.person_id) run("UPDATE people SET plan='', sub='' WHERE id=? AND plan=?", r.person_id, d.plan);
    return true;
  });
}
const giftCode = () => Array.from({ length: 4 }, () => Array.from(crypto.randomBytes(4), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('')).join('-');
export async function markPaid(site, id, pay = '', sub = '') {
  const doc = docOfSite(site);
  const o = tx(() => {
    if (!run("UPDATE orders SET status='paid', paid=?, pay=? WHERE id=? AND site_id=? AND status='pending'", Date.now(), pay, id, site.id).changes) return null; const o = shape(one('SELECT * FROM orders WHERE id=?', id)), d = o.data;
    d.gifts = []; for (const l of d.lines || []) if (l.kind === 'gift') { const c = giftCode(); run('INSERT INTO gifts VALUES(?,?,?,?,?,?)', site.id, c, l.unit, l.unit, o.id, Date.now()); d.gifts.push({ code: c, amount: l.unit, to: l.to }); }
    if (d.plan && o.person_id) run("UPDATE people SET plan=?, sub=?, status='active' WHERE id=?", d.plan, sub, o.person_id); if (sub) d.sub = sub; if (d.booking) run("UPDATE bookings SET status='booked' WHERE id=? AND status='held'", d.booking);
    run('UPDATE orders SET data=? WHERE id=?', JSON.stringify(d), id); return o;
  });
  if (!o) return false;
  tell(site, doc, o); for (const g of o.data.gifts) if (g.to && g.to !== o.email) mail({ to: g.to, subject: `A gift card for ${doc.title}`.replace(/[\r\n]/g, ' '), text: `${o.name} sent you a gift card worth ${money(g.amount, o.currency, doc.lang)}.\n\nCode: ${g.code}\n\nUse it at checkout: ${siteUrl(site)}` });
  if (o.data.booking) (await import('./booking.js')).confirm(site, doc, o.data.booking); lowStock(site, doc, o); return true;
}
export const orderLines = (o, lang) => { const f = (n) => money(n, o.currency, lang), d = o.data; return [...(d.lines || []).map((l) => [`${l.q > 1 ? l.q + ' x ' : ''}${l.title}${l.variant ? `, ${l.variant}` : ''}${l.ask ? ` (${l.ask})` : ''}`, f(l.sum)]), ...(d.discounts || []).filter((x) => x.off).map((x) => [x.name, '-' + f(x.off)]), ...(d.shipping != null && d.shipName ? [[d.shipName, d.shipping ? f(d.shipping) : 'Free']] : []), ...(d.taxes || []).map((t) => [t.name, f(t.amount)]), ...(d.gift ? [['Gift card', '-' + f(d.gift)]] : []), ['Total', f(o.total)]]; };
export const addressText = (a) => [a?.line, [a?.city, a?.state, a?.zip].filter(Boolean).join(' '), a?.country].filter(Boolean).join('\n');
function tell(site, doc, o) {
  const t = orderLines(o, doc.lang).map((x) => x.join(': ')).join('\n'), one2 = (s) => s.replace(/[\r\n]/g, ' '), paid = o.status === 'paid';
  mail({ to: o.email, subject: one2(`Order ${o.number} from ${doc.title}`), text: `${doc.store.after}\n\n${t}\n\n${paid ? '' : doc.store.how + '\n\n'}${(o.data.gifts || []).filter((g) => !g.to || g.to === o.email).map((g) => `Gift card code: ${g.code}\n`).join('')}See your order: ${orderUrl(site, o)}` });
  mail({ to: ownerMail(site), replyTo: o.email, subject: one2(`${paid ? 'Paid order' : 'New unpaid order'} ${o.number}, ${money(o.total, o.currency, doc.lang)}`), text: `${o.name} (${o.email})\n\n${t}\n\n${addressText(o.data.address)}\n\n${o.data.note || ''}` });
}
function lowStock(site, doc, o) { if (!doc.store.low) return; const low = (o.data.lines || []).filter((l) => l.track).map((l) => [l, one('SELECT qty FROM stock WHERE site_id=? AND key=?', site.id, stockKey(l.id, l.v))?.qty]).filter((x) => x[1] != null && x[1] <= doc.store.low && x[1] + x[0].q > doc.store.low); if (low.length) mail({ to: ownerMail(site), subject: 'Running low on stock', text: low.map(([l, n]) => `${l.title}${l.variant ? `, ${l.variant}` : ''}: ${n} left`).join('\n') }); }
// Asks the payment service about an order that has not been confirmed yet.
export async function settle(site, o) {
  if (o.status !== 'pending' || !o.ref) return; const s = await stripe(site.id, 'GET', '/checkout/sessions/' + encodeURIComponent(o.ref)); if (s.client_reference_id !== o.id) return;
  if (s.payment_status === 'paid' || (s.status === 'complete' && s.payment_status === 'no_payment_required')) await markPaid(site, o.id, s.payment_intent || '', s.subscription || ''); else if (s.status === 'expired') cancelOrder(site, o.id);
}
export async function webhook(site, raw, header) {
  const key = secret(site.id, 'hook'), parts = String(header || '').split(',').map((x) => x.split('=')), t = parts.find((x) => x[0] === 't')?.[1];
  if (!key || !t || Math.abs(Date.now() / 1000 - t) > 300) throw new Err(400, 'Bad signature.'); const want = crypto.createHmac('sha256', key).update(`${t}.${raw}`).digest('hex'); if (!parts.some((x) => x[0] === 'v1' && same(x[1], want))) throw new Err(400, 'Bad signature.');
  const e = JSON.parse(raw), x = e.data?.object || {}, o = x.client_reference_id && one('SELECT * FROM orders WHERE id=? AND site_id=?', x.client_reference_id, site.id);
  if (o && o.ref === x.id && /^checkout\.session\./.test(e.type)) { if (x.payment_status === 'paid') await markPaid(site, o.id, x.payment_intent || '', x.subscription || ''); else if (e.type.endsWith('.expired') && o.status === 'pending') cancelOrder(site, o.id); }
  if (e.type === 'customer.subscription.deleted') run("UPDATE people SET plan='', sub='' WHERE site_id=? AND sub=?", site.id, x.id);
}
export async function refund(site, id) {
  const o = one('SELECT * FROM orders WHERE id=? AND site_id=?', id, site.id); if (!o) throw new Err(404, 'That order does not exist.'); if (!['paid', 'sent'].includes(o.status)) bad('Only paid orders can be refunded.');
  if (o.method === 'stripe') { const d = JSON.parse(o.data); let pi = o.pay; if (!pi && d.sub) { const s = await stripe(site.id, 'GET', `/subscriptions/${encodeURIComponent(d.sub)}?expand[]=latest_invoice`); pi = s.latest_invoice?.payment_intent; } if (!pi) bad('Refund this one in your Stripe dashboard.'); await stripe(site.id, 'POST', '/refunds', { payment_intent: pi }, 'r' + o.id); if (d.sub) await stripe(site.id, 'DELETE', '/subscriptions/' + encodeURIComponent(d.sub)).catch(() => {}); }
  cancelOrder(site, id, 'refunded');
}
export function fileFor(site, o, i) {
  if (!['paid', 'sent'].includes(o.status)) throw new Err(403, 'This order has not been paid.'); if (Date.now() - (o.paid || o.created) > 30 * 864e5) throw new Err(410, 'This download link has ended. Write to the store for a new one.');
  const l = JSON.parse(o.data).lines?.[i], m = l?.file && getMedia(site.id, l.file); if (!m) throw new Err(404, 'That file is not available. Write to the store.'); return { path: path.join(dirFor(site.id, m.id), m.widths.length ? `original.${m.ext}` : `file.${m.ext}`), name: m.name };
}

/* ---------- mailing list ---------- */
export function addContact(site, email, name, source, status) {
  const old = one('SELECT * FROM contacts WHERE site_id=? AND email=?', site.id, email); if (old?.status === 'on') return old; const t = token();
  run('INSERT INTO contacts VALUES(?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET status=excluded.status, token=excluded.token, name=CASE WHEN excluded.name<>\'\' THEN excluded.name ELSE name END', site.id, email, name, source, status, t, Date.now()); return one('SELECT * FROM contacts WHERE site_id=? AND email=?', site.id, email);
}
export function join(site, doc, b, ip) {
  const email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim().slice(0, 80); if (!isEmail(email)) bad('Enter a valid email address.'); limit(`join:${site.id}:${ip}`, 8, 600); limit(`join:${site.id}:${email}`, 3, 3600); limit(`join:${site.id}`, 300, 3600);
  if (b.list === 'waitlist') { const p = doc.pages.find((q) => q.id === b.item && q.kind === 'item'); if (!p || !p.data.waitlist) throw new Err(404, 'That product is no longer listed.'); run('INSERT INTO waitlist VALUES(?,?,?,?) ON CONFLICT DO NOTHING', site.id, p.id, email, Date.now()); return 'We will email you when it is back.'; }
  const ask = canMail && doc.mail.confirm, c = addContact(site, email, name, b.list === 'popup' ? 'pop-up' : 'form', ask ? 'wait' : 'on');
  if (ask && c.status === 'wait') { mail({ to: email, subject: `Confirm your subscription to ${doc.title}`.replace(/[\r\n]/g, ' '), text: `Open this link to join the mailing list of ${doc.title}:\n\n${siteUrl(site)}/_ps/confirm?t=${c.token}\n\nIf you did not ask for this, ignore this email.` }); return 'Almost there. Open the link in the email we just sent you.'; }
  return '';
}
