// Publishes a site to the person's own repository and serves it with GitHub Pages.
//
// The access key is held in this module's memory only. It is never written to storage, the site, a URL or
// the page, and is sent nowhere except api.github.com. Closing or reloading the tab forgets it.
const keys = new Map();
const API = 'https://api.github.com';
const fail = (m, extra) => { throw Object.assign(new Error(m), extra); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (r) => String(r || '').toLowerCase();

export const hasKey = (repo) => !!repo && keys.has(same(repo));
export const forgetKey = (repo) => keys.delete(same(repo));
export function setKey(repo, key) {
  key = String(key).trim();
  if (/^gh[pousr]_/.test(key)) fail('This is a classic key, which can reach every repository you have. Make a fine-grained key for this one repository instead. It starts with github_pat_.');
  if (!/^github_pat_\w{20,}$/.test(key)) fail('That does not look like a GitHub access key. It starts with github_pat_.');
  keys.set(same(repo), key);
}
export function parseRepo(v) {
  const m = String(v || '').trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/\.git$|\/+$/g, '').match(/^([a-z0-9](?:[a-z0-9-]{0,38}))\/([\w.-]{1,100})$/i);
  if (!m || /^\.+$/.test(m[2])) fail('Enter the repository as yourname/portfolio.');
  return `${m[1]}/${m[2]}`;
}
export function cleanDomain(v, quiet) {
  const d = String(v || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#:].*$/, '').replace(/\.$/, '');
  if (!d) return '';
  if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(d) || /(^|\.)github\.(io|com)$/.test(d)) { if (quiet) return ''; fail('Enter a domain like janedoe.com.'); }
  return d;
}
export const pagesUrl = (repo) => { const [o, r] = repo.toLowerCase().split('/'); return r === `${o}.github.io` ? `https://${o}.github.io` : `https://${o}.github.io/${repo.split('/')[1]}`; };

async function api(repo, method, path, body, { ok = [], note = () => {} } = {}) {
  const key = keys.get(same(repo));
  for (let n = 0; ; n++) {
    let r;
    try { r = await fetch(`${API}/repos/${repo}${path}`, { method, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { accept: 'application/vnd.github+json', ...(key ? { authorization: `Bearer ${key}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); } catch {
      if (n < 2 && method === 'GET') { await wait(800); continue; }
      fail('GitHub could not be reached. Check your connection and try again. Nothing on your site changed.');
    }
    const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
    if (r.ok || ok.includes(r.status)) return { status: r.status, j };
    const msg = String(j.message || '');
    const slow = +r.headers.get('retry-after') || 0;
    if ((r.status === 429 || (r.status === 403 && (slow || /rate limit/i.test(msg)))) && n < 4 && slow <= 180) { const s = slow || 60; note(`GitHub asked for a pause. Continuing in ${s < 90 ? s + ' seconds' : '3 minutes'}`); await wait(s * 1000); continue; }
    if (r.status >= 500 && n < 3) { await wait(1500 * (n + 1)); continue; }
    if (r.status === 401) { forgetKey(repo); fail('GitHub did not accept this access key. It may have expired or been copied only in part. Make a new one and try again.', { connect: true }); }
    if (r.status === 403) { if (/rate limit/i.test(msg)) fail('GitHub is limiting requests right now. Wait an hour and try again.'); forgetKey(repo); fail('This access key is missing a permission. It needs read and write access to Administration, Contents and Pages.', { connect: true }); }
    if (r.status === 404) fail(`GitHub cannot find ${repo} with this access key. Check the name, and that you chose this repository when you made the key.`, { connect: true });
    fail(msg ? `GitHub said: ${msg}` : 'GitHub returned an error. Try again in a minute.', { status: r.status });
  }
}

const b64 = async (blob) => { const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
// The name Git gives a file's contents. Lets us skip anything GitHub already has.
async function gitSha(blob) {
  const d = new Uint8Array(await blob.arrayBuffer()), h = new TextEncoder().encode(`blob ${d.length}\0`), a = new Uint8Array(h.length + d.length);
  a.set(h); a.set(d, h.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', a))].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const KEEP = /^(LICENSE|LICENCE|COPYING|CNAME|\.gitignore|\.gitattributes|README(\.\w+)?$|\.github\/)/i;
const uploaded = new Set();

export async function publish(site, make, progress) {
  const { repo } = site; const call = (m, p, b, o) => api(repo, m, p, b, { note: progress, ...o });
  progress('Checking the repository');
  const { j: info } = await call('GET', '');
  if (info.permissions && !info.permissions.push) fail('This access key cannot change this repository. Use a repository you own.', { connect: true });
  if (info.private) fail('This repository is private. Make it public in its settings on GitHub, because GitHub Pages is free only for public repositories.');
  const branch = info.default_branch || 'main';
  const head = async () => { const r = await call('GET', `/git/ref/heads/${encodeURIComponent(branch)}`, null, { ok: [404, 409] }); return r.status === 200 ? r.j.object.sha : null; };
  let parent = await head();
  if (!parent) { await call('PUT', '/contents/README.md', { message: 'Set up by Proofsheet', content: btoa(`# ${info.name}\n\nA portfolio made with Proofsheet. Publishing again replaces the files here.\n`), branch }); for (let i = 0; i < 8 && !(parent = await head()); i++) await wait(700); }
  if (!parent) fail('GitHub is still setting up this repository. Wait a minute and publish again.');
  const tree = async (c) => (await call('GET', `/git/trees/${c}?recursive=1`)).j;
  const old = await tree(parent); const files = (old.tree || []).filter((t) => t.type === 'blob');
  if (!files.some((t) => t.path === 'proofsheet-site.json') && files.some((t) => !KEEP.test(t.path) && t.path !== '.nojekyll')) fail('This repository already has other files in it. Publishing would replace them, so choose an empty repository.', { connect: true });

  const pg = await call('GET', '/pages', null, { ok: [404] });
  const domain = site.domain || '';
  const origin = domain ? `https://${domain}` : !pg.j.cname && pg.status === 200 && pg.j.html_url ? pg.j.html_url.replace(/\/$/, '') : pagesUrl(repo);
  progress('Building your pages');
  const { text, bin } = await make(origin);
  if (domain) text.CNAME = domain + '\n';

  const have = new Set(files.map((t) => t.sha)); const items = []; const send = [];
  for (const [path, b] of Object.entries(bin)) { const sha = await gitSha(b); items.push({ path, mode: '100644', type: 'blob', sha }); if (!have.has(sha) && !uploaded.has(repo + sha)) { uploaded.add(repo + sha); send.push([sha, b]); } }
  let done = 0; const total = send.length, gap = total > 60 ? 800 : 0; let next = Date.now();
  const work = async () => {
    for (let x; (x = send.shift());) {
      if (gap) { const t = Math.max(0, next - Date.now()); next = Math.max(next, Date.now()) + gap; await wait(t); } // GitHub allows about 80 new files a minute.
      try { await call('POST', '/git/blobs', { content: await b64(x[1]), encoding: 'base64' }); } catch (e) { uploaded.delete(repo + x[0]); for (const [s] of send.splice(0)) uploaded.delete(repo + s); throw e; }
      progress(`Uploading files: ${++done} of ${total}`);
    }
  };
  if (total) { progress(`Uploading files: 0 of ${total}`); await Promise.all([work(), work(), work()]); }
  for (const [path, content] of Object.entries(text)) items.push({ path, mode: '100644', type: 'blob', content });
  const ours = new Set(items.map((i) => i.path));
  for (const t of files) if (KEEP.test(t.path) && t.path !== 'CNAME' && !ours.has(t.path)) items.push({ path: t.path, mode: t.mode, type: 'blob', sha: t.sha });

  progress('Saving to GitHub');
  const { j: nt } = await call('POST', '/git/trees', { tree: items });
  if (nt.sha !== old.sha) {
    const { j: commit } = await call('POST', '/git/commits', { message: 'Publish from Proofsheet', tree: nt.sha, parents: [parent] });
    const up = await call('PATCH', `/git/refs/heads/${encodeURIComponent(branch)}`, { sha: commit.sha }, { ok: [422] });
    if (up.status === 422) fail('This repository changed while publishing. Publish again.');
  }
  progress('Turning on GitHub Pages');
  let url = pg.j.html_url;
  if (pg.status === 404) { const r = await call('POST', '/pages', { source: { branch, path: '/' } }, { ok: [409] }); url = r.j.html_url; }
  else if (pg.j.build_type === 'workflow' || pg.j.source?.branch !== branch || pg.j.source?.path !== '/') await call('PUT', '/pages', { build_type: 'legacy', source: { branch, path: '/' } });
  if ((pg.j.cname || '') !== domain) { const r = await call('PUT', '/pages', { cname: domain || null }, { ok: [400, 409, 422] }); if (r.status !== 204 && domain) fail(`Your files are published, but GitHub refused the domain ${domain}${r.j.message ? `: ${r.j.message}` : '.'}`); }
  else if (domain && pg.j.https_certificate?.state === 'approved' && !pg.j.https_enforced) await call('PUT', '/pages', { https_enforced: true }, { ok: [400, 404, 409, 422] });
  return { url: domain ? `https://${domain}` : url && !domain && !pg.j.cname ? url : pagesUrl(repo) };
}
export async function unpublish(site) {
  if (!hasKey(site.repo)) fail('Connect to GitHub first.', { connect: true });
  await api(site.repo, 'DELETE', '/pages', null, { ok: [404] });
}
export async function status(site) {
  if (!site.repo) return {};
  const { status: s, j } = await api(site.repo, 'GET', '/pages', null, { ok: [403, 404] });
  return s === 200 ? { state: j.status, cname: j.cname, https: j.https_certificate?.state, url: j.html_url } : {};
}
// Reads a published site back, so it can be edited in another browser. Public repositories need no key.
export async function download(repo) {
  const { j: info } = await api(repo, 'GET', '').catch((e) => fail(e.connect ? `There is no public repository at ${repo}.` : e.message));
  const { j } = await api(repo, 'GET', `/git/trees/${encodeURIComponent(info.default_branch)}?recursive=1`);
  if (!j.tree?.some((t) => t.path === 'proofsheet-site.json')) fail('That repository does not hold a Proofsheet site.');
  const raw = async (p) => { const r = await fetch(`https://raw.githubusercontent.com/${repo}/${j.sha && info.default_branch.split('/').map(encodeURIComponent).join('/')}/${p}`, { credentials: 'omit', referrerPolicy: 'no-referrer' }); return r.ok ? r : fail('Some files could not be downloaded. Try again.'); };
  const data = await (await raw('proofsheet-site.json')).json().catch(() => fail('The site file in that repository is damaged.'));
  if (data?.proofsheet !== 1 || !data.doc || !/^\w{8,40}$/.test(data.siteId)) fail('That repository does not hold a site made with this version of Proofsheet.');
  const files = {}; const q = j.tree.filter((t) => t.type === 'blob' && new RegExp(`^media/${data.siteId}/\\w+/[\\w.]+$`).test(t.path)).map((t) => t.path);
  const MIME = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', svg: 'image/svg+xml', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac', pdf: 'application/pdf' };
  const work = async () => { for (let p; (p = q.shift());) { const type = MIME[p.split('.').pop()]; if (type) files[p] = new Blob([await (await raw(p)).arrayBuffer()], { type }); } };
  await Promise.all([work(), work(), work(), work()]);
  return { data, files };
}
