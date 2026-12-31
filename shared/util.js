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
// A pasted embed code (or a bare link): the player's address, its own proportions and title, read from the first iframe.
// Anything else in the code (scripts, styles, fixed sizes) is dropped, so the player can be rebuilt to fit its spot.
export function embedCode(code) {
  const t = String(code || '').trim(); if (!t) return null;
  const tag = /<iframe\b[^>]*>/i.exec(t);
  if (!tag) { const u = safeUrl(t); return /^https:\/\/\S+$/.test(u) ? { src: u } : { raw: true }; }
  const at = (n) => { const m = new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag[0]); return m ? (m[1] ?? m[2] ?? m[3]).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'") : ''; };
  let src = at('src').trim(); if (src.startsWith('//')) src = 'https:' + src;
  if (!/^https:\/\/[^\s"'<>]+$/i.test(src)) return null;
  const w = parseFloat(at('width')), h = parseFloat(at('height'));
  return { src, ratio: w > 0 && h > 0 && !/%/.test(at('width') + at('height')) ? `${Math.round(w)}/${Math.round(h)}` : '', title: at('title').slice(0, 120) };
}

export function embedInfo(url) {
  const u = safeUrl(url);
  let m;
  if ((m = u.match(/^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i))) {
    return { type: 'youtube', src: `https://www.youtube-nocookie.com/embed/${m[1]}`, poster: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` };
  }
  // Any Vimeo address with the video's number: vimeo.com/123, /123/hash, player links, channels, groups, showcases, albums and
  // the vimeo.com/manage/videos/123 links from a Vimeo account. Unlisted videos carry a hash, after a slash or as ?h= anywhere.
  if ((m = u.match(/^https?:\/\/(?:www\.|player\.)?vimeo\.com\/(?:(?:video|channels\/[\w-]+|groups\/[\w-]+\/videos|showcase\/\d+\/video|album\/\d+\/video|manage\/videos)\/)?(\d{3,})(?:\/([0-9a-f]{6,}))?(?=[/?#]|$)/i))) {
    const h = m[2] || (u.match(/[?&]h=([0-9a-f]+)/i) || [])[1];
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

// A picture or video slot can hold a YouTube or Vimeo video in place of an uploaded file. It is kept as a short id:
// yt:<id>, ys:<id> for an upright Short, or vm:<number> with :<key> for an unlisted Vimeo video.
export const WEB_ID = /^(?:y[ts]:[\w-]{11}|vm:\d{1,14}(?::\w{1,24})?)$/;
export function webId(url) {
  const e = embedInfo(url), m = e && /\/(?:embed|video)\/([\w-]+)(?:\?h=(\w+))?/.exec(e.src); if (!m) return '';
  return e.type === 'youtube' ? (/\/shorts\//i.test(url) ? 'ys:' : 'yt:') + m[1] : e.type === 'vimeo' ? `vm:${m[1]}${m[2] ? ':' + m[2] : ''}` : '';
}
// Vimeo backgrounds use the muted, looping, autoplaying player rather than background=1, which Vimeo refuses outright for
// videos on free and Basic accounts. On paid accounts controls=0 hides the player's controls just as background mode does.
// oembed is where Vimeo answers with the video's still, shown in the editor and Preview, which can't play it.
export function webVideo(id) {
  if (!WEB_ID.test(id || '')) return null; const [k, v, h] = id.split(':'), tall = k === 'ys', base = { id, kind: 'video', widths: [], alt: '', tall, w: tall ? 9 : 16, h: tall ? 16 : 9 };
  if (k === 'vm') { const src = `https://player.vimeo.com/video/${v}?${h ? `h=${h}&` : ''}`; return { ...base, web: 'vimeo', name: 'Vimeo video', poster: '', page: `https://vimeo.com/${v}${h ? '/' + h : ''}`, embed: `https://player.vimeo.com/video/${v}${h ? `?h=${h}` : ''}`, loop: src + 'autoplay=1&muted=1&loop=1&autopause=0&playsinline=1&controls=0&title=0&byline=0&portrait=0&dnt=1', oembed: `https://vimeo.com/api/oembed.json?width=1280&url=${encodeURIComponent(`https://vimeo.com/${v}${h ? '/' + h : ''}`)}`, src: () => `https://vimeo.com/${v}${h ? '/' + h : ''}` }; }
  const page = tall ? `https://www.youtube.com/shorts/${v}` : `https://www.youtube.com/watch?v=${v}`, embed = `https://www.youtube-nocookie.com/embed/${v}`;
  return { ...base, web: 'youtube', name: 'YouTube video', poster: `https://i.ytimg.com/vi/${v}/hqdefault.jpg`, page, embed, loop: `${embed}?autoplay=1&mute=1&controls=0&loop=1&playlist=${v}&playsinline=1&rel=0&disablekb=1&fs=0&iv_load_policy=3&enablejsapi=1`, src: () => page };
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
