// Preview: the draft as visitors will get it, with every link, menu, cart and animation working, and nothing sent anywhere.
import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { Icon, IconBtn } from './ui.js';
import { BASE, LOCAL, BLOBS } from './env.js';
import { makeCtx, renderPage } from '../shared/render.js';
import { isLive, pathOf, searchIndex } from '../shared/collections.js';
import { esc } from '../shared/util.js';

const FRAME = LOCAL ? BASE + '/live.html' : '/live-preview';
// What the site would hold if it were published now. The page you came from is always there, even while it is still a draft.
export function liveDoc(doc, from) {
  const pages = doc.pages.filter((p) => p.id === from || isLive(doc, p));
  return { ...doc, pages: pages.filter((p) => p.kind !== 'folder' || pages.some((x) => x.folder === p.id)) };
}
const WATCH = /^https:\/\/(www\.youtube-nocookie\.com\/embed\/[\w-]{11}|player\.vimeo\.com\/video\/\d+(\?h=\w+)?)$/;
const clean = (p) => { let x = p; try { x = decodeURIComponent(p); } catch { /* keep it as it is */ } return x.replace(/^\/+|\/+$/g, '').replace(/(^|\/)index\.html$/, ''); };
// Finds the page at an address, following the redirects in Settings.
export function findPage(doc, path, hops = 0) {
  const want = clean(path); if (!want) return { id: doc.home };
  const p = doc.pages.find((x) => (x.kind === 'page' || x.kind === 'item') && pathOf(doc, x) === want) || doc.pages.find((x) => x.kind === 'page' && x.id === doc.home && x.slug === want); if (p) return { id: p.id };
  const r = hops < 5 && doc.redirects.find((x) => clean(x.from) === want); if (!r) return { id: '', path: want };
  const to = /^page:(\w+)$/.exec(r.to); return to ? { id: to[1] } : r.to.startsWith('/') ? findPage(doc, r.to, hops + 1) : { out: r.to };
}
export function livePage(doc, id, { media, siteId, allowCode, path = '' }) {
  const url = (p) => '/~/' + pathOf(doc, p), page = doc.pages.find((p) => p.id === id) || null, lost = !page && doc.pages.find((p) => p.id === doc.notFound);
  const c = makeCtx({ doc, page: page || lost || null, media, siteId, allowCode, isStatic: LOCAL, url, base: BASE }), at = page ? '/' + pathOf(doc, page) : '/' + path;
  const h = renderPage(c, { path: at, search: '/~/search.json', ...(page ? {} : lost ? { status: 404 } : { status: 404, title: 'Page not found', main: `<section class="s"><div class="gate"><h1 class="h2">Page not found</h1><p>There is no page at ${esc(at)}.</p><p><a href="/~/">Go to the home page</a></p></div></section>` }) });
  const full = (u) => (u ? new URL(u, location.href).href : '');
  return { html: h.replace(/(["'])\/_ps\/(site\.css|site\.js|extras\.js)/g, `$1${BASE}/_ps/$2`), search: JSON.stringify(searchIndex(c, (p) => pathOf(doc, p)).map((r) => ({ ...r, i: full(r.i) }))) };
}

export function Live({ S, allowCode, onClose }) {
  const doc = useRef(); doc.current ||= liveDoc(S.doc, S.pageId); const d = doc.current;
  const [trail, setTrail] = useState([{ id: S.pageId, hash: '' }]), [i, setI] = useState(0), [n, setN] = useState(0); const [dev, setDev] = useState(innerWidth < 821 ? 'phone' : 'desktop'); const [dim, setDim] = useState({ w: 0, h: 0 }); const [say, setSay] = useState(''), [watch, setWatch] = useState(''); const told = useRef(false);
  const dlg = useRef(), box = useRef(), frame = useRef(), keep = useRef({ localStorage: {}, sessionStorage: {} }); const now = trail[i]; const st = useRef(); st.current = { now, trail, i };
  const visit = (x) => { const { trail, i } = st.current; setTrail([...trail.slice(0, i + 1), x]); setI(i + 1); };
  const close = () => { const p = st.current.now.id; if (p && p !== S.pageId && S.doc.pages.some((x) => x.id === p)) S.openPage(p); onClose(); };
  const shut = useRef(); shut.current = close;
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(''), 5000); return () => clearTimeout(t); }, [say]);
  useEffect(() => {
    dlg.current.showModal(); const ro = new ResizeObserver(([e]) => setDim({ w: e.contentRect.width, h: e.contentRect.height })); ro.observe(box.current);
    const on = (e) => {
      const m = e.data; if (!frame.current || e.source !== frame.current.contentWindow || !m?.ps) return;
      if (m.type === 'ready') {
        const x = st.current.now, out = livePage(d, x.id, { media: S.media, siteId: S.siteId, allowCode, path: x.path }), blobs = {};
        for (const u of (out.html + out.search).match(/blob:https?:[^"'\s),\\]+/g) || []) if (BLOBS.has(u)) blobs[u] = BLOBS.get(u);
        frame.current.contentWindow.postMessage({ ps: 1, type: 'page', ...out, blobs, local: keep.current.localStorage, session: keep.current.sessionStorage }, '*');
      }
      if (m.type === 'store' && Object.hasOwn(keep.current, m.name) && m.data && typeof m.data === 'object') keep.current[m.name] = m.data;
      if (m.type === 'note') setSay(String(m.text).slice(0, 200));
      if (m.type === 'watch' && WATCH.test(m.src)) setWatch(m.src);
      if (m.type === 'still' && !told.current) { told.current = true; setSay('YouTube and Vimeo backgrounds show a still here, because they can’t play inside Preview. They play on your published site.'); }
      if (m.type === 'esc') shut.current();
      if (m.type === 'go') { const to = findPage(d, String(m.path)); if (to.out) return setSay(`This address forwards to ${to.out}`); visit({ ...to, hash: /^#[\w%-]+$/.test(m.hash) ? m.hash : '' }); }
    };
    addEventListener('message', on); return () => { ro.disconnect(); removeEventListener('message', on); };
  }, []);
  const page = d.pages.find((p) => p.id === now.id), pages = d.pages.filter((p) => p.kind === 'page'), small = innerWidth < 821;
  const want = dev === 'desktop' ? Math.max(dim.w, small ? 1200 : 0) : Math.min(dev === 'phone' ? 390 : 820, small && dev === 'phone' ? dim.w : 9999), k = Math.min(1, dim.w / want || 1), h = dev === 'desktop' ? dim.h / k : Math.min(dim.h / k, dev === 'phone' ? (small ? 9999 : 844) : 1180);
  return html`<dialog class="lvp" ref=${dlg} aria-label="Preview" onCancel=${(e) => { e.preventDefault(); if (watch) setWatch(''); else close(); }}><header><div class="ql"><button type="button" class="tx" onClick=${close}>Back to editing</button><${IconBtn} n="back" label="Previous page" disabled=${!i} onClick=${() => setI(i - 1)} /><${IconBtn} n="next" label="Next page" disabled=${i >= trail.length - 1} onClick=${() => setI(i + 1)} /></div>
      <div class="lva"><select aria-label="Page" value=${pages.some((p) => p.id === now.id) ? now.id : ''} onChange=${(e) => e.target.value && visit({ id: e.target.value, hash: '' })}>${!pages.some((p) => p.id === now.id) && html`<option value="">${page ? page.title : 'Page not found'}</option>`}${pages.map((p) => html`<option value=${p.id}>${p.title}</option>`)}</select></div>
      <div class="qr"><span class="devs">${['desktop', 'tablet', 'phone'].map((x) => html`<${IconBtn} n=${x} label=${x[0].toUpperCase() + x.slice(1) + ' view'} active=${dev === x} onClick=${() => setDev(x)} />`)}</span><button type="button" class="tx" onClick=${() => { keep.current = { localStorage: {}, sessionStorage: {} }; setN(n + 1); }}>Restart</button></div></header>
    <div class=${'lvs d-' + dev} ref=${box}>${dim.w > 0 && html`<iframe key=${`${i}-${n}-${now.id}`} ref=${frame} src=${FRAME + now.hash} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals" allow="autoplay; fullscreen" title=${`Preview of ${page?.title || 'a missing page'}`} style=${`width:${want}px;height:${h}px;transform:translateX(${Math.max(0, (dim.w - want * k) / 2)}px) scale(${k})`}></iframe>`}</div>
    ${watch && html`<div class="lvw" onClick=${() => setWatch('')}><iframe src=${watch + (watch.includes('?') ? '&' : '?') + 'autoplay=1'} title="Video" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe><button type="button" class="b" onClick=${() => setWatch('')}>Close video</button></div>`}
    <p class=${'lvn' + (say ? ' on' : '')} role="status">${say}</p></dialog>`;
}
