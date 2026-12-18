// Appointments: free times, booking, cancelling and the calendar feed.
import { one, all, run, tx } from './db.js';
import { Err, bad, newId, token, limit, isEmail, hmac } from './lib.js';
import { mail } from './mail.js';
import { siteUrl } from './domains.js';
import { makeOrder, payByCard, secret, cancelOrder } from './shop.js';
import { zoned, localStamp, fmtDate, minor } from '../shared/util.js';

const mins = (s) => { const m = /^(\d{1,2}):(\d\d)$/.exec(String(s).trim()); return m && +m[1] < 25 ? +m[1] * 60 + +m[2] : NaN; };
const day = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const busy = (site, a, b) => all("SELECT service,start,stop FROM bookings WHERE site_id=? AND status IN ('booked','held') AND stop>? AND start<?", site.id, a, b);
export function openTimes(site, doc, id, from, to) {
  const B = doc.booking, s = B.services.find((x) => x.id === id); if (!s) throw new Err(404, 'That appointment type is no longer offered.');
  const now = Date.now(), first = now + B.notice * 36e5, last = now + B.ahead * 864e5, len = s.mins * 6e4, gap = B.gap * 6e4, off = new Set(B.closed.split(/\s+/)), step = +B.step || s.mins, out = [];
  const taken = busy(site, zoned(from, doc.tz) - 2 * 864e5, zoned(to, doc.tz) + 3 * 864e5);
  for (let d = from; d < to; d = day(d, 1)) {
    if (off.has(d)) continue; const wd = String(new Date(d + 'T12:00:00Z').getUTCDay());
    for (const h of B.hours.filter((x) => x.day === wd)) for (let m = mins(h.from); m + s.mins <= mins(h.to); m += step) {
      const t = zoned(`${d}T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, doc.tz); if (!(t >= first) || t > last || out.includes(t)) continue;
      const same = taken.filter((b) => b.service === id && b.start === t).length; if (same >= s.seats || taken.some((b) => !(b.service === id && b.start === t) && b.start < t + len + gap && b.stop + gap > t)) continue; out.push(t);
    }
  }
  return out.sort((a, b) => a - b);
}
export function week(site, doc, id, from) {
  const today = localStamp(Date.now(), doc.tz).slice(0, 10), end = day(today, doc.booking.ahead); let a = /^\d{4}-\d\d-\d\d$/.test(from) && from > today && from < end ? from : today, slots = openTimes(site, doc, id, a, day(a, 7));
  if (!from) for (let i = 0; i < 12 && !slots.length && day(a, 7) < end; i++) { a = day(a, 7); slots = openTimes(site, doc, id, a, day(a, 7)); } // Open on the first week with a free time.
  return { slots, prev: a > today ? (day(a, -7) > today ? day(a, -7) : today) : '', next: day(a, 7) < end ? day(a, 7) : '' };
}
export async function book(site, doc, b, ip, person) {
  limit(`book:${site.id}:${ip}`, 10, 3600); const at = +b.at, email = String(b.email || '').trim(), name = String(b.name || '').trim().slice(0, 120), s = doc.booking.services.find((x) => x.id === b.service); if (!s) throw new Err(404, 'That appointment type is no longer offered.'); if (!name) bad('Enter your name.'); if (!isEmail(email)) bad('Enter a valid email address.'); if (!Number.isFinite(at)) bad('Choose a time.');
  const now = s.price > 0 && s.pay === 'now', d = localStamp(at, doc.tz).slice(0, 10); if (now && !secret(site.id, 'stripe')) throw new Err(400, 'Online payment is not set up, so this cannot be booked yet. Contact us instead.');
  const note = [s.ask && b.answer ? `${s.ask} ${String(b.answer).slice(0, 500)}` : '', String(b.note || '').slice(0, 2000)].filter(Boolean).join('\n\n'), r = { id: newId(), token: token() }; let o;
  tx(() => {
    if (!openTimes(site, doc, s.id, d, day(d, 1)).includes(at)) throw new Err(409, 'That time was just taken. Choose another.');
    if (now) { const unit = minor(s.price, doc.store.currency); o = makeOrder(site, { kind: 'booking', email, name, total: unit, currency: doc.store.currency, method: 'stripe', person_id: person?.id || null, data: { booking: r.id, lines: [{ title: s.name, variant: fmtDate(at, doc.tz, doc.lang, { dateStyle: 'medium', timeStyle: 'short' }), unit, q: 1, sum: unit, kind: 'service', repeat: 'once' }] } }); }
    run('INSERT INTO bookings(id,site_id,service,label,start,stop,name,email,phone,note,status,token,order_id,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)', r.id, site.id, s.id, s.name, at, at + s.mins * 6e4, name, email, String(b.phone || '').slice(0, 40), note, now ? 'held' : 'booked', r.token, o?.id || null, Date.now());
  });
  if (now) { try { return { url: await payByCard(site, o, { items: JSON.parse(JSON.stringify([{ title: s.name, unit: o.total, q: 1 }])), doc }) }; } catch (e) { cancelOrder(site, o.id); throw e; } }
  confirm(site, doc, r.id); return { url: `${siteUrl(site)}/booking/${r.token}` };
}
export const whenText = (doc, b) => fmtDate(b.start, doc.tz, doc.lang, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const owner = (site) => one('SELECT email FROM users WHERE id=?', site.user_id).email, flat = (s) => s.replace(/[\r\n]/g, ' ');
export function confirm(site, doc, id) { const b = one('SELECT * FROM bookings WHERE id=?', id), s = doc.booking.services.find((x) => x.id === b.service), w = whenText(doc, b); mail({ to: b.email, subject: flat(`Booked: ${b.label}`), text: `${b.label}\n${w}\n${s?.place || ''}\n\nSee or cancel it: ${siteUrl(site)}/booking/${b.token}`, icalEvent: { method: 'PUBLISH', content: ics(doc, [b]) } }); mail({ to: owner(site), replyTo: b.email, subject: flat(`New booking: ${b.label}, ${w}`), text: `${b.name} (${b.email}) ${b.phone}\n${w}\n\n${b.note}` }); }
export function cancel(site, doc, b, by) { if (!run("UPDATE bookings SET status='cancelled' WHERE id=? AND status<>'cancelled'", b.id).changes) return; const w = whenText(doc, b); mail({ to: b.email, subject: flat(`Cancelled: ${b.label}`), text: `${b.label} on ${w} was cancelled${by === 'owner' ? ` by ${doc.title}` : ''}.` }); if (by !== 'owner') mail({ to: owner(site), subject: flat(`Cancelled: ${b.label}, ${w}`), text: `${b.name} (${b.email}) cancelled.${b.order_id ? '\n\nThey had paid online. Refund the order if your policy allows it.' : ''}` }); }
const T = (t) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''), e = (s) => String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
export const ics = (doc, l, full) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Proofsheet//EN', `X-WR-CALNAME:${e(doc.title)}`, ...l.flatMap((b) => ['BEGIN:VEVENT', `UID:${b.id}@proofsheet`, `DTSTAMP:${T(b.created)}`, `DTSTART:${T(b.start)}`, `DTEND:${T(b.stop)}`, `SUMMARY:${e(full ? `${b.label}, ${b.name}` : b.label)}`, ...(full ? [`DESCRIPTION:${e(`${b.email} ${b.phone}\n${b.note}`)}`] : []), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
export const feedKey = (site) => hmac('calendar:' + site.id).slice(0, 32);
export const feed = (site, doc) => ics(doc, all("SELECT * FROM bookings WHERE site_id=? AND status='booked' AND start>? ORDER BY start", site.id, Date.now() - 30 * 864e5), true);
