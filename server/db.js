import Database from 'better-sqlite3';
import path from 'node:path';
import { config } from './config.js';

export const db = new Database(path.join(config.data, 'proofsheet.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

const MIGRATIONS = [`
CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL DEFAULT '', pass TEXT NOT NULL, admin INTEGER NOT NULL DEFAULT 0, suspended INTEGER NOT NULL DEFAULT 0, quota_mb INTEGER, created INTEGER NOT NULL);
CREATE TABLE sessions(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE resets(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE invites(code TEXT PRIMARY KEY, note TEXT NOT NULL DEFAULT '', used_by TEXT REFERENCES users(id) ON DELETE SET NULL, used INTEGER, created INTEGER NOT NULL);
CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE sites(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, draft TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, published TEXT, published_at INTEGER, published_rev INTEGER, suspended INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE INDEX sites_user ON sites(user_id);
CREATE TABLE versions(id INTEGER PRIMARY KEY AUTOINCREMENT, site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE, doc TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX versions_site ON versions(site_id);
CREATE TABLE media(site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE, id TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, ext TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, w INTEGER, h INTEGER, widths TEXT NOT NULL DEFAULT '[]', color TEXT, alt TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, PRIMARY KEY(site_id, id));
CREATE TABLE domains(id TEXT PRIMARY KEY, site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE, domain TEXT NOT NULL, www INTEGER NOT NULL DEFAULT 0, token TEXT NOT NULL, verified INTEGER, pointing INTEGER NOT NULL DEFAULT 0, is_primary INTEGER NOT NULL DEFAULT 0, checked INTEGER, created INTEGER NOT NULL, UNIQUE(site_id, domain));
CREATE UNIQUE INDEX domains_live ON domains(domain) WHERE verified IS NOT NULL;
CREATE TABLE locks(site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE, page_id TEXT NOT NULL, pass TEXT NOT NULL, PRIMARY KEY(site_id, page_id));
CREATE TABLE messages(id INTEGER PRIMARY KEY AUTOINCREMENT, site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE, page TEXT NOT NULL, data TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE INDEX messages_site ON messages(site_id);
CREATE TABLE views(site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE, day TEXT NOT NULL, path TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(site_id, day, path));
CREATE TABLE reports(id INTEGER PRIMARY KEY AUTOINCREMENT, url TEXT NOT NULL, reason TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', closed INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
`];
const at = db.pragma('user_version', { simple: true });
for (let i = at; i < MIGRATIONS.length; i++) db.transaction(() => { db.exec(MIGRATIONS[i]); db.pragma(`user_version = ${i + 1}`); })();

const cache = new Map();
const prep = (sql) => cache.get(sql) || (cache.set(sql, db.prepare(sql)), cache.get(sql));
export const one = (sql, ...a) => prep(sql).get(...a);
export const all = (sql, ...a) => prep(sql).all(...a);
export const run = (sql, ...a) => prep(sql).run(...a);
export const tx = (f) => db.transaction(f)();
export const setting = (k, d) => one('SELECT value FROM settings WHERE key=?', k)?.value ?? d;
export const setSetting = (k, v) => run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, v);
