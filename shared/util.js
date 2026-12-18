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
