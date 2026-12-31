import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, ROOT } from './config.js';
import { one } from './db.js';
import { sha, Err } from './lib.js';
import { api } from './api.js';
import { servePublic, setVersion, notice } from './public.js';
import { serveMedia } from './media.js';
import { siteForDomain, tlsAllowed, startDomainChecks } from './domains.js';
import { assetPath } from './export.js';
import { startJobs } from './jobs.js';

setVersion(sha(['site.css', 'site.js', 'extras.js'].map((f) => fs.readFileSync(path.join(ROOT, 'runtime', f))).join('')).slice(0, 10));
const html = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
const preview = fs.readFileSync(path.join(ROOT, 'runtime/preview.html'), 'utf8'), livePreview = fs.readFileSync(path.join(ROOT, 'runtime/live.html'), 'utf8');

export const server = express();
server.disable('x-powered-by');
server.set('trust proxy', config.trustProxy ? 1 : false);
server.set('query parser', 'simple');

server.get('/_internal/health', (_, res) => res.json({ ok: true }));
server.get('/_internal/tls-check', (req, res) => res.status(tlsAllowed(req.query.domain) ? 200 : 404).end());

// Stylesheets, scripts, fonts and placeholder images used by sites. Same files on every host.
server.get(/^\/_ps\//, (req, res, next) => {
  const f = assetPath(req.path);
  if (!f) return next();
  const fixed = req.query.v || /\.(woff2|webp)$/.test(f);
  res.set({ 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' });
  res.sendFile(f, { maxAge: fixed ? '30d' : 0, dotfiles: 'allow' }, (e) => e && !res.headersSent && next());
});

// Everything that is not the app's own hostname is a published site.
server.use(async (req, res, next) => {
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  if (host === config.appHost) return next();
  const sub = host.endsWith('.' + config.sitesDomain) ? host.slice(0, -config.sitesDomain.length - 1) : null;
  const site = sub ? one('SELECT * FROM sites WHERE slug=?', sub) : siteForDomain(host);
  if (site) return servePublic(site, host, req, res);
  res.status(404).send(notice('No site at this address', 'If this is your domain, finish connecting it in your site settings.'));
});

const web = { maxAge: 0, setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff') };
server.use('/api', api);
server.get(/^\/media\//, (req, res) => serveMedia(req, res, () => res.status(404).end()));
server.use('/web', express.static(path.join(ROOT, 'web'), web));
server.use('/shared', express.static(path.join(ROOT, 'shared'), web));
server.get('/vendor/preact.js', (_, res) => res.sendFile(path.join(ROOT, 'node_modules/htm/preact/standalone.module.js'), { dotfiles: 'allow' }));
server.get('/preview', (_, res) => res.set({
  'Content-Security-Policy': `sandbox allow-scripts; default-src 'none'; script-src ${config.baseUrl}/_ps/; style-src ${config.baseUrl}/_ps/ 'unsafe-inline'; font-src ${config.baseUrl}; img-src ${config.baseUrl} https://i.ytimg.com https://i.vimeocdn.com data:; connect-src https://vimeo.com; media-src ${config.baseUrl}; frame-ancestors 'self'`
}).type('html').send(preview));
// The Preview button. It runs the site's own scripts and custom code, so it is sandboxed away from the editor and its sign-in.
server.get('/live-preview', (_, res) => res.set({
  'Content-Security-Policy': "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals; frame-ancestors 'self'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'
}).type('html').send(livePreview));
server.get('/robots.txt', (_, res) => res.type('text').send('User-agent: *\nDisallow: /api/\n'));
server.use((req, res, next) => {
  if (req.method !== 'GET' || /\.\w+$/.test(req.path)) return next();
  res.set({
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://i.ytimg.com https://i.vimeocdn.com; media-src 'self' blob:; font-src 'self'; connect-src 'self' https://vimeo.com; frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-cache', ...(config.scheme === 'https' ? { 'Strict-Transport-Security': 'max-age=31536000' } : {})
  }).type('html').send(html);
});
server.use((_, res) => res.status(404).type('text').send('Not found'));
server.use((e, req, res, _next) => {
  const status = e instanceof Err ? e.status : e.status >= 400 && e.status < 500 ? e.status : 500;
  if (status === 500) console.error(e);
  if (res.headersSent) return res.destroy();
  const msg = e instanceof Err ? e.message : status === 413 ? 'That is too large.' : status < 500 ? 'That request could not be read.' : 'Something went wrong on the server. Try again.';
  if (req.path.startsWith('/api') || /json/.test(req.headers['content-type'] || '') || req.baseUrl === '/api') return res.status(status).json({ error: msg, ...(e.extra || {}) });
  res.status(status).send(notice('That did not work', msg));
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const l = server.listen(config.port, config.host, () => console.log(`Proofsheet is running at ${config.baseUrl}`));
  startDomainChecks();
  startJobs();
  const stop = () => { l.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref(); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
