import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { config } from './config.js';

const ALPH = '0123456789abcdefghijklmnopqrstuvwxyz';
export const newId = (n = 16) => { let s = ''; while (s.length < n) for (const b of crypto.randomBytes(n)) if (b < 252 && s.length < n) s += ALPH[b % 36]; return s; };
export const token = () => crypto.randomBytes(32).toString('base64url');
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const hmac = (s) => crypto.createHmac('sha256', config.secret).update(s).digest('base64url');
export const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

const scrypt = promisify(crypto.scrypt);
const OPT = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
export async function hashPass(p) { const salt = crypto.randomBytes(16); return `s1$${salt.toString('base64')}$${(await scrypt(p.normalize('NFKC'), salt, 32, OPT)).toString('base64')}`; }
export async function checkPass(p, h) {
  const [v, salt, hash] = String(h).split('$');
  if (v !== 's1') return false;
  return crypto.timingSafeEqual(await scrypt(String(p).normalize('NFKC'), Buffer.from(salt, 'base64'), 32, OPT), Buffer.from(hash, 'base64'));
}

// Payment keys are encrypted at rest, so a copied database alone does not expose them.
const vault = crypto.createHash('sha256').update('vault:' + config.secret).digest();
export function seal(s) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', vault, iv); return Buffer.concat([iv, c.update(s, 'utf8'), c.final(), c.getAuthTag()]).toString('base64'); }
export function unseal(b) { const x = Buffer.from(b, 'base64'), c = crypto.createDecipheriv('aes-256-gcm', vault, x.subarray(0, 12)); c.setAuthTag(x.subarray(-16)); return c.update(x.subarray(12, -16), undefined, 'utf8') + c.final('utf8'); }

export class Err extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }
export const bad = (m, x) => { throw new Err(400, m, x); };

// Fixed-window limiter kept in memory. Enough for a single-process server.
const hits = new Map();
export function limit(key, max, secs, msg = 'Too many attempts. Wait a few minutes and try again.') {
  const now = Date.now();
  let h = hits.get(key);
  if (!h || h.until < now) hits.set(key, (h = { n: 0, until: now + secs * 1000 }));
  if (++h.n > max) throw new Err(429, msg);
}
export const clearLimit = (key) => hits.delete(key);
setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (v.until < n) hits.delete(k); }, 60000).unref();

export function cookies(req) {
  const out = Object.create(null);
  for (const p of (req.headers.cookie || '').split(';')) { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }
  return out;
}
export const isEmail = (s) => typeof s === 'string' && s.length <= 254 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(s);
