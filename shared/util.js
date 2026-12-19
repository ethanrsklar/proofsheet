const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAP[c]);
export const clamp = (n, a, b) => Math.min(b, Math.max(a, Number.isFinite(+n) ? +n : a));
export const uid = () => {
  const b = new Uint8Array(8);
  globalThis.crypto.getRandomValues(b);
  return [...b].map((x) => (x % 36).toString(36)).join('');
};
export const slugify = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
export const isHex = (s) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);

// Returns a URL that is safe to place in href, or '' when the scheme is not allowed.
export function safeUrl(u) {
  const s = String(u || '').trim().replace(/[\u0000-\u001f\u007f]/g, '');
  if (!s) return '';
  if (/^(https?:|mailto:|tel:|sms:)/i.test(s)) return s;
  if (/^(#|\/(?!\/))/.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
  if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(s)) return 'https://' + s;
  return '';
}

export function getPath(o, p) { return p.split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
export function setPath(o, p, v) {
  const ks = p.split('.');
  if (ks.some((k) => k === '__proto__' || k === 'constructor' || k === 'prototype')) return;
  const last = ks.pop();
  const t = ks.reduce((a, k) => (a == null ? a : a[k]), o);
  if (t && typeof t === 'object') t[last] = v;
}

// Converts YouTube, Vimeo, Spotify, SoundCloud and Google Maps links to embeddable URLs.
export function embedInfo(url) {
  const u = safeUrl(url);
  let m;
  if ((m = u.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i))) {
    return { type: 'youtube', src: `https://www.youtube-nocookie.com/embed/${m[1]}`, poster: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` };
  }
  if ((m = u.match(/^https?:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/|channels\/\w+\/)?(\d+)(?:\/(\w+)|\?h=(\w+))?/i))) {
    const h = m[2] || m[3];
    return { type: 'vimeo', src: `https://player.vimeo.com/video/${m[1]}${h ? `?h=${h}` : ''}` };
  }
  if ((m = u.match(/^https?:\/\/open\.spotify\.com\/(?:intl-\w+\/)?(track|album|playlist|artist|episode|show)\/(\w+)/i))) {
    return { type: 'spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, height: m[1] === 'track' || m[1] === 'episode' ? 152 : 380 };
  }
  if (/^https?:\/\/(?:www\.|m\.)?soundcloud\.com\//i.test(u)) {
    return { type: 'soundcloud', src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(u)}&visual=true`, height: 320 };
  }
  if (/^https:\/\/www\.google\.com\/maps\/embed\?/i.test(u)) return { type: 'maps', src: u, height: 420 };
  return null;
}

/* ---------- dates and money ---------- */
export const isTz = (z) => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return typeof z === 'string' && z.length > 0; } catch { return false; } };
const wall = (ms, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(ms).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); };
// "2026-12-18T09:30" as written on a wall clock in tz, to epoch milliseconds. NaN when it is not a date.
export function zoned(s, tz = 'UTC') {
  const t = Date.parse(String(s).slice(0, 16) + (String(s).length > 10 ? ':00Z' : 'T00:00:00Z'));
  if (!Number.isFinite(t)) return NaN;
  let u = t - (wall(t, tz) - t);
  u = t - (wall(u, tz) - u); // Second pass settles times near a clock change.
  return u;
}
export const localStamp = (ms, tz = 'UTC') => new Date(wall(ms, tz)).toISOString().slice(0, 16);
export const fmtDate = (ms, tz, lang = 'en', o = { year: 'numeric', month: 'long', day: 'numeric' }) => { try { return new Intl.DateTimeFormat(lang, { timeZone: tz, ...o }).format(ms); } catch { return ''; } };
export const digits = (cur) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur }).resolvedOptions().maximumFractionDigits; } catch { return 2; } };
export const minor = (n, cur) => Math.round((+n || 0) * 10 ** digits(cur)); // 12.5 USD to 1250
export const money = (m, cur, lang = 'en') => { const d = digits(cur); try { return new Intl.NumberFormat(lang, { style: 'currency', currency: cur, minimumFractionDigits: m % 10 ** d ? d : 0 }).format(m / 10 ** d); } catch { return `${m / 10 ** d} ${cur}`; } };
export const words = (s) => String(s || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'JPY', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'MXN', 'BRL', 'INR', 'SGD', 'HKD', 'ZAR', 'ILS', 'THB', 'PHP', 'MYR'];

// Sections can sit inside blocks. This lists every section on a page, nested ones included.
export const allSections = (p, shown) => (p?.sections || []).filter((s) => !shown || !s.hidden).flatMap((s) => [s, ...(s.blocks || []).map((b) => b.kind === 'section' && b.sec).filter(Boolean)]);
// The first words on a page, for descriptions and summaries.
export const wordsOf = (p) => (p?.sections || []).flatMap((s) => [s.text, s.body, ...(s.blocks || []).flatMap((b) => [b.kind === 'text' && b.body, b.sec?.text, b.sec?.body])]).filter((x) => typeof x === 'string' && x);
