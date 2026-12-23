// Page passwords on the server. Each password is kept as the same key the browser-only version makes (PBKDF2 with a
// random salt), so a site moves between the two with its passwords. A visitor's password is checked by making the key
// again and comparing. Keys are encrypted at rest with the other site secrets.
import crypto from 'node:crypto';
import { all } from './db.js';
import { hmac, same, cookies } from './lib.js';
import { config } from './config.js';
import { secret, setSecret } from './shop.js';
import { cleanKeys, makeKey, STAY } from '../shared/locks.js';

const K = 'lock:';
export function keysOf(siteId) {
  const o = {}; for (const r of all("SELECT key FROM secrets WHERE site_id=? AND key LIKE 'lock:%'", siteId)) { try { o[r.key.slice(K.length)] = JSON.parse(secret(siteId, r.key)); } catch {} }
  return cleanKeys(o);
}
export const setKey = async (siteId, id, password) => setSecret(siteId, K + id, JSON.stringify(await makeKey(password)));
export const putKeys = (siteId, keys) => { for (const [id, k] of Object.entries(cleanKeys(keys))) setSecret(siteId, K + id, JSON.stringify(k)); };
export const dropKey = (siteId, id) => setSecret(siteId, K + id, '');

export async function checkKey(k, password) {
  const bits = await new Promise((ok, no) => crypto.pbkdf2(String(password), Buffer.from(k.salt, 'base64'), k.iter, 32, 'sha256', (e, b) => (e ? no(e) : ok(b))));
  const want = Buffer.from(k.key, 'base64'); return want.length === bits.length && crypto.timingSafeEqual(want, bits);
}

// A visitor who entered the password gets a cookie for that password alone, good until the time the owner chose.
const name = (lock) => 'pw_' + lock.id;
const sign = (siteId, lock, k, until) => hmac(`pw:${siteId}:${lock.id}:${k.key}:${until}`);
export function letIn(res, siteId, lock, k) {
  const ms = STAY[lock.stay] ?? 864e5, until = ms ? Date.now() + ms : 0;
  res.cookie(name(lock), `${until}.${sign(siteId, lock, k, until)}`, { httpOnly: true, sameSite: 'lax', secure: config.scheme === 'https', path: '/', ...(ms ? { maxAge: ms } : {}) });
}
export function isIn(req, siteId, lock, k) {
  const v = cookies(req)[name(lock)] || '', [u, h] = v.split('.'), until = +u;
  return !!k && !!h && Number.isFinite(until) && (until === 0 || until > Date.now()) && same(h, sign(siteId, lock, k, until));
}
