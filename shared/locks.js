// Passwords for pages. A password is shared by every page that uses it, and by everything inside those pages: the
// pages in a dropdown, and the posts and products of a collection. Once a visitor enters it, every page behind it stays
// open for the time the owner chooses, so moving between those pages does not ask again.
//
// The settings for each password, and the design of its screen, live in the site. The password itself never does.
// A server keeps a hash of it and checks it there. Published files, as on GitHub Pages, hold each locked page
// encrypted with a key made from the password, so its words and layout cannot be read without it.
import { esc, uid } from './util.js';

const str = (v, n) => String(v ?? '').replace(/\u0000/g, '').slice(0, n);

export const ITER = 310000; // PBKDF2 rounds: about a third of a second for a visitor, slow for anyone guessing.
export const STAY = { tab: 0, '1h': 36e5, '1d': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5 };
const opt = (...l) => l; // [value, label] pairs, as the editor's fields expect.

// What the owner can change about a password and its screen.
export const LOCK_FIELDS = [
  { key: 'name', type: 'text', label: 'Name', hint: 'Only you see this, as in Client dashboard or Proofs', max: 60 },
  { key: 'stay', type: 'select', label: 'Stay unlocked for', hint: 'After the password is entered, every page behind it opens without asking again until this runs out', options: opt(['tab', 'Until the browser tab closes'], ['1h', 'One hour'], ['1d', 'One day'], ['7d', 'Seven days'], ['30d', 'Thirty days']), def: '1d' },
  { key: 'title', type: 'text', label: 'Heading', max: 120, def: 'This page is private' },
  { key: 'text', type: 'textarea', label: 'Message', max: 600, def: 'Enter the password to continue.' },
  { key: 'button', type: 'text', label: 'Button', max: 40, def: 'Unlock' },
  { key: 'layout', type: 'select', label: 'Layout', options: opt(['card', 'Card in the middle'], ['split', 'Picture beside the form'], ['cover', 'Picture behind everything'], ['plain', 'Plain, on the page color']), def: 'card' },
  { key: 'image', type: 'media', accept: 'image', label: 'Picture', when: (l) => l.layout !== 'plain' },
  { key: 'dim', type: 'range', label: 'Darken the picture', min: 0, max: 80, unit: '%', def: 40, when: (l) => l.layout === 'cover' },
  { key: 'scheme', type: 'select', label: 'Colors', options: opt(['base', 'Page colors'], ['tint', 'Tint'], ['inverse', 'Inverse'], ['accent', 'Accent']), def: 'base' },
  { key: 'logo', type: 'toggle', label: 'Show the site logo or name', def: true },
  { key: 'chrome', type: 'toggle', label: 'Show the site header and footer', hint: 'Off gives the password a screen of its own', def: true },
];
const pick = (f, v) => (f.options ? (f.options.some(([o]) => o === v) ? v : f.def) : f.type === 'toggle' ? (typeof v === 'boolean' ? v : f.def) : f.type === 'range' ? (Number.isFinite(+v) ? Math.max(f.min, Math.min(f.max, Math.round(+v))) : f.def) : f.type === 'media' ? (/^(demo:)?[\w-]{4,40}$/.test(v || '') ? v : '') : (v == null ? f.def ?? '' : str(v, f.max || 200)));

export const cleanLocks = (l) => (Array.isArray(l) ? l : []).filter((x) => x && typeof x === 'object').slice(0, 50).map((x) => ({ id: /^\w{4,20}$/.test(x.id || '') ? x.id : uid(), ...Object.fromEntries(LOCK_FIELDS.map((f) => [f.key, pick(f, x[f.key])])) }))
  .map((x, i) => ({ ...x, name: x.name || `Password ${i + 1}` }));
export const newLock = (n) => cleanLocks([{ name: `Password ${n}` }])[0];

// The password that covers a page, if any: its own, else its dropdown's or its collection's, else the whole site's.
export function lockOf(doc, p) {
  if (!p || !doc.locks?.length) return null;
  const by = (id) => (id && doc.locks.find((l) => l.id === id)) || null;
  const up = p.kind === 'item' ? doc.pages.find((x) => x.id === p.parent) : p.folder ? doc.pages.find((x) => x.id === p.folder) : null;
  return by(p.lock) || (up && (by(up.lock) || (up.folder && by(doc.pages.find((x) => x.id === up.folder)?.lock)))) || by(doc.lockAll);
}
// Where a page's password comes from, in words for the editor.
export function lockFrom(doc, p) {
  if (p.lock && lockOf(doc, { ...p, folder: '', kind: 'page' })) return '';
  const up = p.kind === 'item' ? doc.pages.find((x) => x.id === p.parent) : p.folder ? doc.pages.find((x) => x.id === p.folder) : null;
  if (up && lockOf(doc, up) && lockOf(doc, up).id !== doc.lockAll) return up.title;
  return doc.lockAll && lockOf(doc, { kind: 'page' }) ? 'the whole site' : '';
}

// The screen a visitor sees instead of a locked page. `action` is where a server checks the password. Without one, the
// script on the page checks it and opens the page in the browser.
export function lockScreen(c, lock, { msg = '', action = '', back = '' } = {}) {
  const img = lock.layout !== 'plain' && c.media(lock.image), name = c.doc.logo && c.media(c.doc.logo);
  const brand = lock.logo ? (name ? `<img class="pw-logo" src="${esc(name.src(400))}" alt="${esc(c.doc.title)}">` : `<p class="pw-name">${esc(c.doc.title)}</p>`) : '';
  const form = `<form class="pw-form"${action ? ` method="post" action="${esc(action)}"` : ' data-unlock'}>${action ? `<input type="hidden" name="lock" value="${esc(lock.id)}"><input type="hidden" name="back" value="${esc(back)}">` : ''}<label class="sr" for="pw-p">Password</label><input id="pw-p" type="password" name="password" placeholder="Password" autocomplete="current-password" required autofocus><button class="btn">${esc(lock.button || 'Unlock')}</button></form>`;
  const words = `<div class="pw-words">${brand}<h1 class="h2">${esc(lock.title)}</h1>${lock.text ? `<p>${esc(lock.text)}</p>` : ''}${form}<p class="pw-msg" role="alert">${esc(msg)}</p></div>`;
  const pic = img ? `<img class="pw-img" src="${esc(img.src(1600))}" alt="">` : '';
  return `<section class="s pw pw-${lock.layout} sc-${lock.scheme}${lock.chrome ? '' : ' pw-full'}"${lock.layout === 'cover' ? ` style="--dim:${lock.dim / 100}"` : ''}>${lock.layout === 'split' ? `<div class="pw-in">${pic ? `<div class="pw-side">${pic}</div>` : ''}${words}</div>` : `${lock.layout === 'cover' ? pic : ''}<div class="pw-in">${lock.layout === 'card' && pic ? pic : ''}${words}</div>`}</section>`;
}

/* ---------- keys and encryption, the same in browsers and on the server ---------- */
// Keys as stored: base64 salt and key, and the PBKDF2 rounds they were made with.
export const cleanKeys = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, k]) => /^\w{4,20}$/.test(id) && k && /^[\w+/=]{16,64}$/.test(k.salt) && /^[\w+/=]{40,64}$/.test(k.key) && Number.isInteger(k.iter) && k.iter >= 1e5 && k.iter <= 5e6).slice(0, 50).map(([id, k]) => [id, { salt: k.salt, iter: k.iter, key: k.key }]));
const subtle = () => globalThis.crypto.subtle;
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
const un64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
// The key for a password: kept by the owner so pages can be encrypted at every publish without asking for the password again.
export async function makeKey(password, salt = b64(globalThis.crypto.getRandomValues(new Uint8Array(16)))) {
  const k = await subtle().importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle().deriveBits({ name: 'PBKDF2', salt: un64(salt), iterations: ITER, hash: 'SHA-256' }, k, 256);
  return { salt, iter: ITER, key: b64(new Uint8Array(bits)) };
}
export async function sealText(text, key) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const k = await subtle().importKey('raw', un64(key.key), 'AES-GCM', false, ['encrypt']);
  const c = await subtle().encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(text));
  return { v: b64(iv), c: b64(new Uint8Array(c)) };
}
export async function openText(box, key) {
  const k = await subtle().importKey('raw', un64(key.key), 'AES-GCM', false, ['decrypt']);
  return new TextDecoder().decode(await subtle().decrypt({ name: 'AES-GCM', iv: un64(box.v) }, k, un64(box.c)));
}
