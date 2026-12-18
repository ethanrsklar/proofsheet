// A small stand-in for the parts of GitHub's API that publishing uses. Enforces the same rules we rely on.
import crypto from 'node:crypto';
const sha = (type, buf) => crypto.createHash('sha1').update(`${type} ${buf.length}\0`).update(buf).digest('hex');
export const KEY = 'github_pat_' + 'A1b2C3d4'.repeat(6);
export class FakeGitHub {
  constructor({ repo = 'ada/portfolio', isPrivate = false, files = null } = {}) { this.repo = repo; this.isPrivate = isPrivate; this.blobs = new Map(); this.trees = new Map(); this.commits = new Map(); this.head = null; this.pages = null; this.log = []; this.limitOnce = false; if (files) this.commit(this.tree(Object.entries(files).map(([path, c]) => ({ path, mode: '100644', type: 'blob', content: c }))), []); }
  blob(buf) { const h = sha('blob', buf); this.blobs.set(h, buf); return h; }
  tree(items) { const t = items.map((i) => ({ path: i.path, mode: i.mode, type: 'blob', sha: i.sha ?? this.blob(Buffer.from(i.content)) })).sort((a, b) => (a.path < b.path ? -1 : 1)); for (const i of t) if (!this.blobs.has(i.sha)) return null; const h = sha('tree', Buffer.from(JSON.stringify(t))); this.trees.set(h, t); return h; }
  commit(tree, parents) { const h = sha('commit', Buffer.from(tree + parents + this.commits.size)); this.commits.set(h, { tree, parents }); if (!parents.length) this.head = h; return h; }
  files() { return Object.fromEntries((this.head ? this.trees.get(this.commits.get(this.head).tree) : []).map((t) => [t.path, this.blobs.get(t.sha)])); }
  handle(method, url, headers, body) {
    const path = url.replace(`/repos/${this.repo}`, '').split('?')[0]; const key = (headers.authorization || '').replace('Bearer ', ''); this.log.push(`${method} ${path}`);
    const R = (status, json = {}, h = {}) => ({ status, json, headers: h });
    if (!url.startsWith(`/repos/${this.repo}`)) return R(404, { message: 'Not Found' });
    if (key && key !== KEY) return R(401, { message: 'Bad credentials' });
    if (!key && (method !== 'GET' || this.isPrivate)) return R(404, { message: 'Not Found' });
    if (this.limitOnce && method === 'POST') { this.limitOnce = false; return R(403, { message: 'You have exceeded a secondary rate limit' }, { 'retry-after': '1' }); }
    let m;
    if (method === 'GET' && path === '') return R(200, { name: this.repo.split('/')[1], private: this.isPrivate, default_branch: 'main', permissions: { push: !!key } });
    if (path === '/git/ref/heads/main') return this.head ? R(200, { object: { sha: this.head } }) : R(409, { message: 'Git Repository is empty.' });
    if (method === 'PUT' && (m = path.match(/^\/contents\/(.+)$/))) { this.commit(this.tree([{ path: m[1], mode: '100644', sha: this.blob(Buffer.from(body.content, 'base64')) }]), []); return R(201); }
    if (method === 'GET' && (m = path.match(/^\/git\/trees\/(.+)$/))) { const c = this.commits.get(m[1] === 'main' ? this.head : m[1]); return c ? R(200, { sha: c.tree, tree: this.trees.get(c.tree) }) : R(404); }
    if (!this.head) return R(409, { message: 'Git Repository is empty.' });
    if (path === '/git/blobs') return R(201, { sha: this.blob(Buffer.from(body.content, 'base64')) });
    if (path === '/git/trees') { const t = this.tree(body.tree); return t ? R(201, { sha: t }) : R(422, { message: 'tree.sha is not a valid blob' }); }
    if (path === '/git/commits') return R(201, { sha: this.commit(body.tree, body.parents) });
    if (method === 'PATCH') { if (this.commits.get(body.sha).parents[0] !== this.head) return R(422, { message: 'Update is not a fast forward' }); this.head = body.sha; return R(200); }
    if (path === '/pages') {
      const site = () => ({ status: 'built', html_url: this.pages.cname ? `http://${this.pages.cname}/` : `https://ada.github.io/${this.repo.split('/')[1]}/`, ...this.pages });
      if (method === 'GET') return this.pages ? R(200, site()) : R(404);
      if (method === 'POST') { if (this.pages) return R(409); this.pages = { build_type: 'legacy', source: body.source, cname: null }; return R(201, site()); }
      if (method === 'PUT') { Object.assign(this.pages, body); return R(204, null); }
      if (method === 'DELETE') { this.pages = null; return R(204, null); }
    }
    return R(404, { message: 'Not Found' });
  }
}
