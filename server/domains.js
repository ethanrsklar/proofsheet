import dns from 'node:dns/promises';
import net from 'node:net';
import { config } from './config.js';
import { one, all, run, tx } from './db.js';
import { newId, bad } from './lib.js';

let resolver = new dns.Resolver({ timeout: 4000, tries: 2 });
resolver.setServers(config.dnsServers);
export const setResolver = (r) => { resolver = r; };
const look = async (fn, name) => { try { return await resolver[fn](name); } catch { return []; } };

export function normDomain(s) {
  let h = String(s || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/\.$/, '');
  try { h = new URL('http://' + h).hostname; } catch { bad('Enter a domain like janedoe.com.'); }
  if (net.isIP(h) || h.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(h)) bad('Enter a domain like janedoe.com.');
  for (const own of [config.appHost, config.sitesDomain]) if (h === own || h.endsWith('.' + own)) bad('That address belongs to this server. Change your free address instead.');
  return h;
}
export const hostOf = (d) => (d.www ? 'www.' : '') + d.domain;
// Two labels, or three when the middle one is a common second-level suffix (co.uk, com.au).
export const isApex = (d) => { const l = d.split('.'); return l.length === 2 || (l.length === 3 && /^(co|com|net|org|ac|gov|edu|or|ne)$/.test(l[1]) && l[2].length === 2); };

let cachedIps = { at: 0, v4: [], v6: [] };
export async function serverIps() {
  if (config.serverIpv4 || config.serverIpv6) return { v4: config.serverIpv4 ? [config.serverIpv4] : [], v6: config.serverIpv6 ? [config.serverIpv6] : [] };
  if (Date.now() - cachedIps.at > 600000) cachedIps = { at: Date.now(), v4: await look('resolve4', config.cnameTarget), v6: await look('resolve6', config.cnameTarget) };
  return cachedIps;
}
async function points(host) {
  const ips = await serverIps();
  const [a, aaaa, cname] = await Promise.all([look('resolve4', host), look('resolve6', host), look('resolveCname', host)]);
  if (cname.some((c) => c.toLowerCase().replace(/\.$/, '') === config.cnameTarget)) return true;
  return a.some((x) => ips.v4.includes(x)) || aaaa.some((x) => ips.v6.includes(x));
}

export async function describe(d) {
  const ips = await serverIps();
  const root = d.domain;
  const records = [{ type: 'TXT', name: `_proofsheet.${d.domain}`, value: `proofsheet-verify=${d.token}`, why: 'Proves the domain is yours' }];
  if (isApex(root)) {
    for (const v of ips.v4) records.push({ type: 'A', name: root, value: v, why: 'Sends visitors to this server' });
    for (const v of ips.v6) records.push({ type: 'AAAA', name: root, value: v, why: 'The same, over IPv6' });
    records.push({ type: 'CNAME', name: 'www.' + root, value: config.cnameTarget, why: 'Makes the www address work too' });
  } else records.push({ type: 'CNAME', name: d.domain, value: config.cnameTarget, why: 'Sends visitors to this server' });
  return { id: d.id, domain: hostOf(d), verified: !!d.verified, pointing: !!d.pointing, primary: !!d.is_primary, checked: d.checked, records, noIp: isApex(root) && !ips.v4.length && !ips.v6.length };
}

export async function checkDomain(d, { manual = false } = {}) {
  const txt = (await look('resolveTxt', `_proofsheet.${d.domain}`)).map((r) => r.join(''));
  const owned = txt.includes(`proofsheet-verify=${d.token}`);
  const pointing = await points(hostOf(d));
  tx(() => {
    const cur = one('SELECT * FROM domains WHERE id=?', d.id);
    if (!cur) return;
    let verified = cur.verified;
    if (owned && !verified) {
      const other = one('SELECT id FROM domains WHERE domain=? AND verified IS NOT NULL', d.domain);
      // Whoever can edit the DNS records now controls the domain, so an explicit check may take it over.
      if (!other || manual) {
        if (other) run('UPDATE domains SET verified=NULL, is_primary=0 WHERE id=?', other.id);
        verified = Date.now();
        if (!one('SELECT 1 FROM domains WHERE site_id=? AND is_primary=1', d.site_id)) run('UPDATE domains SET is_primary=1 WHERE id=?', d.id);
      }
    }
    run('UPDATE domains SET verified=?, pointing=?, checked=? WHERE id=?', verified, pointing ? 1 : 0, Date.now(), d.id);
  });
  const now = one('SELECT * FROM domains WHERE id=?', d.id);
  return now && { ...(await describe(now)), txtFound: owned };
}

export function addDomain(siteId, input) {
  const host = normDomain(input);
  // Ownership is always proved on the bare domain. Typing www only records which form to show visitors.
  const www = host.startsWith('www.') && host.split('.').length > 2;
  const domain = www ? host.slice(4) : host;
  if (one('SELECT count(*) n FROM domains WHERE site_id=?', siteId).n >= 10) bad('A site can have up to 10 domains.');
  if (one('SELECT 1 FROM domains WHERE site_id=? AND domain=?', siteId, domain)) bad('That domain is already on this site. Remove it first to change it.');
  const id = newId();
  run('INSERT INTO domains(id,site_id,domain,www,token,created) VALUES(?,?,?,?,?,?)', id, siteId, domain, www ? 1 : 0, newId(24), Date.now());
  return one('SELECT * FROM domains WHERE id=?', id);
}

const SITE_BY_DOMAIN = 'SELECT s.* FROM domains d JOIN sites s ON s.id=d.site_id WHERE d.verified IS NOT NULL AND d.domain=?';
// Once a domain is verified its www form is served too.
export const siteForDomain = (host) => one(SITE_BY_DOMAIN, host) || (host.startsWith('www.') ? one(SITE_BY_DOMAIN, host.slice(4)) : undefined);
export const primaryDomain = (siteId) => { const d = one('SELECT domain, www FROM domains WHERE site_id=? AND is_primary=1 AND verified IS NOT NULL', siteId); return d && hostOf(d); };
export const siteUrl = (site) => { const p = primaryDomain(site.id); return p ? `${config.scheme}://${p}${config.portSuffix}` : `${config.scheme}://${site.slug}.${config.sitesDomain}${config.portSuffix}`; };

// Answers Caddy's on-demand TLS question: may a certificate be issued for this name?
export function tlsAllowed(name) {
  const h = String(name || '').toLowerCase();
  if (h === config.appHost) return true;
  if (h.endsWith('.' + config.sitesDomain)) return !!one('SELECT 1 FROM sites WHERE slug=? AND suspended=0', h.slice(0, -config.sitesDomain.length - 1));
  return !!siteForDomain(h);
}

export function startDomainChecks() {
  const tick = async () => {
    const now = Date.now();
    const due = all('SELECT * FROM domains WHERE (verified IS NULL AND created > ? AND coalesce(checked,0) < ?) OR (verified IS NOT NULL AND coalesce(checked,0) < ?) LIMIT 50', now - 7 * 864e5, now - 5 * 6e4, now - 6 * 36e5);
    for (const d of due) await checkDomain(d).catch(() => {});
  };
  setInterval(() => tick().catch((e) => console.error(e)), 60000).unref();
}
