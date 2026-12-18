import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const e = process.env;
const bool = (v, d) => (v == null || v === '' ? d : /^(1|true|yes|on)$/i.test(v));
export const ROOT = path.resolve(import.meta.dirname, '..');
const port = +(e.PORT || 3000);
const base = new URL(e.BASE_URL || `http://localhost:${port}`);
const data = path.resolve(e.DATA_DIR || path.join(ROOT, 'data'));
for (const d of [data, path.join(data, 'media'), path.join(data, 'tmp')]) fs.mkdirSync(d, { recursive: true });

function secret() {
  if (e.SECRET) return e.SECRET;
  const f = path.join(data, 'secret');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(f, 'utf8').trim();
}

export const config = {
  port,
  host: e.HOST || '0.0.0.0',
  baseUrl: base.origin,
  appHost: base.hostname.toLowerCase(),
  scheme: base.protocol.replace(':', ''),
  portSuffix: base.port ? ':' + base.port : '',
  sitesDomain: (e.SITES_DOMAIN || base.hostname).toLowerCase(),
  data,
  secret: secret(),
  trustProxy: bool(e.TRUST_PROXY, false),
  serverIpv4: e.SERVER_IPV4 || '',
  serverIpv6: e.SERVER_IPV6 || '',
  cnameTarget: (e.CNAME_TARGET || e.SITES_DOMAIN || base.hostname).toLowerCase(),
  dnsServers: (e.DNS_SERVERS || '1.1.1.1,8.8.8.8').split(',').map((s) => s.trim()).filter(Boolean),
  signups: ['open', 'invite', 'closed'].includes(e.SIGNUPS) ? e.SIGNUPS : 'open',
  quotaMb: +(e.QUOTA_MB || 2048),
  maxUploadMb: +(e.MAX_UPLOAD_MB || 512),
  maxSites: +(e.MAX_SITES || 10),
  allowCode: bool(e.ALLOW_CUSTOM_CODE, true),
  smtp: e.SMTP_URL || '',
  mailFrom: e.MAIL_FROM || `Proofsheet <no-reply@${base.hostname}>`,
  contact: e.OPERATOR_EMAIL || '',
  stripeApi: (e.STRIPE_API || 'https://api.stripe.com').replace(/\/$/, ''),
  mailDaily: +(e.MAIL_DAILY || 2000) // Newsletter emails each site may send in a day.
};
// Browsers only accept __Host- cookies over https.
export const COOKIE = config.scheme === 'https' ? '__Host-ps' : 'ps';
