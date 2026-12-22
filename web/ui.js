import { html, render, useState, useEffect, useRef } from '../vendor/preact.js';
import { LOCAL } from './env.js';
export { html };
const local = LOCAL ? await import('./local.js') : null;
// Addresses inside the app. The browser-only version keeps them after a #, because static hosts have no routing.
export const link = (u) => (LOCAL ? '#' + u : u);
export const here = () => (LOCAL ? (location.hash.startsWith('#/') ? location.hash.slice(1) : '/') : location.pathname).replace(/\/+$/, '') || '/';

export async function call(method, url, body) {
  if (local) return local.call(method, url, body);
  let r;
  try {
    r = await fetch('/api' + url, { method, headers: { 'x-proofsheet': '1', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new Error('The server could not be reached. Check your connection and try again.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Something went wrong. Try again.'); Object.assign(e, j, { status: r.status }); if (r.status === 401 && !/^\/(login|me|reset)/.test(url)) location.href = '/login'; throw e; }
  return j;
}
export const get = (u) => call('GET', u), post = (u, b = {}) => call('POST', u, b), patch = (u, b) => call('PATCH', u, b), put = (u, b) => call('PUT', u, b), del = (u, b) => call('DELETE', u, b);

export function upload(siteId, file, onProgress) {
  if (local) return local.upload(siteId, file, onProgress);
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest(), f = new FormData();
    f.append('file', file);
    x.open('POST', `/api/sites/${siteId}/media`); x.setRequestHeader('x-proofsheet', '1');
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status < 300 ? ok(j) : no(new Error(j.error || 'The upload did not finish. Try again.')); };
    x.onerror = () => no(new Error('The upload was interrupted. Try again.'));
    x.send(f);
  });
}
export const size = (b) => (b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : b >= 1048576 ? Math.round(b / 1048576) + ' MB' : Math.max(b ? 1 : 0, Math.round(b / 1024)) + ' KB');
export const when = (t) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', ...(new Date(t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
export const go = (u, replace) => { history[replace ? 'replaceState' : 'pushState'](null, '', link(u)); dispatchEvent(new Event('route')); scrollTo(0, 0); };

const P = {
  play: 'M7 5l12 7-12 7z',
  back: 'M14 5l-7 7 7 7', next: 'M9 5l7 7-7 7', folder: 'M3 6h6l2 2h10v11H3z', brush: 'M4 20c3 0 5-1 5-4 0-1.700-1.300-3-3-3s-2.500 1.500-2.500 3S3 19 2 19.500M9 14L19 3l2 2-10 11', cog: 'M12 15a3 3 0 100-6 3 3 0 000 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z', share: 'M7 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM22 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM22 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM6.7 11l10.6-4.4M6.7 13l10.6 4.4', redirect: 'M4 7h11a4 4 0 0 1 0 8H8M11 11l-4 4 4 4', history: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4l3 2', box: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.7-3.4 3.3-5.5 6.5-5.5s5.8 2.1 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.5 3.5 5.2', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16', help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.7-2.4 2.1-2.4 3.8M12 17h.01', right: 'M9 6l6 6-6 6', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4', pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', cards: 'M4 5h16v6H4zM4 15h16v4H4z', rows: 'M4 6h3M10 6h10M4 12h3M10 12h10M4 18h3M10 18h10', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  desktop: 'M3 5h18v11H3zM9 20h6M12 16v4', tablet: 'M6 3h12v18H6zM11 18h2', phone: 'M8 3h8v18H8zM11 18h2', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', more: 'M5 12h.01M12 12h.01M19 12h.01', trash: 'M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13', copy: 'M8 8h11v11H8zM5 16V5h11', open: 'M14 5h5v5M19 5l-9 9M17 14v5H5V7h5', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', lock: 'M7 11V8a5 5 0 0110 0v3M5 11h14v9H5z', hide: 'M4 4l16 16M9.5 6.4A9 9 0 0112 6c5.500 0 9 6 9 6a16 16 0 01-2.700 3.200M6.500 8A16 16 0 003 12s3.500 6 9 6a9 9 0 004-.9', img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', link: 'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1', check: 'M5 12l5 5 9-10', download: 'M12 4v11M7 10l5 5 5-5M5 20h14', page: 'M6 3h8l4 4v14H6zM14 3v4h4', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5'
};
export const Icon = ({ n, s = 18 }) => html`<svg width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${n === 'grip' || n === 'more' ? 2.6 : 1.7} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${P[n]} /></svg>`;
export const IconBtn = ({ n, label, onClick, disabled, active, cls = '' }) => html`<button type="button" class=${`ib ${cls}`} title=${label} aria-label=${label} aria-pressed=${active == null ? undefined : active} disabled=${disabled} onClick=${onClick}><${Icon} n=${n} /></button>`;
export const A = ({ href, children, cls = '', ...p }) => html`<a href=${link(href)} class=${cls} ...${p} onClick=${(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(href); }}>${children}</a>`;

/* ---------- toasts ---------- */
let setToasts = () => {}; let tid = 0;
export function toast(text, { bad, href, hrefText } = {}) {
  const id = ++tid;
  setToasts((t) => [...t.slice(-2), { id, text, bad, href, hrefText }]);
  setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad || href ? 8000 : 3500);
}
export const fail = (e) => toast(e.message, { bad: true });
export function Toasts() {
  const [list, set] = useState([]); setToasts = set;
  return html`<div class="toasts" role="status" aria-live="polite">${list.map((t) => html`<div key=${t.id} class=${'toast' + (t.bad ? ' bad' : '')}><span>${t.text}</span>${t.href && html`<a href=${t.href} target="_blank" rel="noopener">${t.hrefText}</a>`}<button type="button" aria-label="Dismiss" onClick=${() => set(list.filter((x) => x !== t))}><${Icon} n="x" s="14" /></button></div>`)}</div>`;
}

/* ---------- dialogs ---------- */
export function Modal({ title, onClose, children, wide, foot, cls = '' }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; const last = document.activeElement; d.showModal(); return () => { d.close(); last?.focus?.(); }; }, []);
  return html`<dialog ref=${ref} class=${'modal ' + cls + (wide ? ' wide' : '')} aria-label=${title} onCancel=${(e) => { if (e.target !== ref.current) return; e.preventDefault(); onClose(); }} onMouseDown=${(e) => e.target === ref.current && onClose()}>
    <div class="mi"><header><h2>${title}</h2><${IconBtn} n="x" label="Close" onClick=${onClose} /></header><div class="mb2">${children}</div>${foot && html`<footer>${foot}</footer>`}</div></dialog>`;
}
// Promise-based prompt and confirm, so callers can await an answer.
export function ask({ title, text, label, value = '', ok = 'OK', danger, type = 'text', hint, match }) {
  return new Promise((res) => {
    const host = document.body.appendChild(document.createElement('div'));
    const done = (v) => { render(null, host); host.remove(); res(v); };
    const Box = () => {
      const [v, set] = useState(value);
      return html`<${Modal} title=${title} onClose=${() => done(null)}><form onSubmit=${(e) => { e.preventDefault(); done(label ? v : true); }}>
        ${text && html`<p class="lede">${text}</p>`}${label && html`<label class="f"><span>${label}</span><input type=${type} value=${v} onInput=${(e) => set(e.target.value)} autofocus autocomplete=${type === 'password' ? 'current-password' : 'off'} />${hint && html`<small>${hint}</small>`}</label>`}
        <div class="row end"><button type="button" class="b ghost" onClick=${() => done(null)}>Cancel</button><button class=${'b' + (danger ? ' danger' : '')} disabled=${match && v !== match}>${ok}</button></div></form><//>`;
    };
    render(html`<${Box} />`, host);
  });
}
export const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { ask({ title: 'Copy this', label: 'Select and copy', value: t, ok: 'Done' }); } };

// With `text`, the menu opens from a labeled button instead of an icon. Items with `on` show as the current choice.
export function Menu({ label = 'More', items, icon = 'more', text, cls = '', align }) {
  const [open, set] = useState(false); const ref = useRef();
  useEffect(() => { if (!open) return; const f = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) set(false); }; addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, [open]);
  const toggle = (e) => { e.stopPropagation(); set(!open); };
  return html`<div class=${'menu' + (align ? ' ' + align : '')} ref=${ref}>${text ? html`<button type="button" class=${cls} aria-haspopup="menu" aria-expanded=${open} onClick=${toggle}>${text}<${Icon} n="down" s="14" /></button>` : html`<${IconBtn} n=${icon} label=${label} onClick=${toggle} />`}${open && html`<div class="pop">${items.filter(Boolean).map((i) => i.href ? html`<a href=${i.href} target=${i.target} download=${i.download} onClick=${() => set(false)}>${i.label}</a>` : html`<button type="button" class=${(i.danger ? 'red' : '') + (i.on ? ' on' : '')} aria-current=${i.on ? 'true' : undefined} onClick=${(e) => { e.stopPropagation(); set(false); i.run(); }}>${i.label}</button>`)}</div>`}</div>`;
}

// Drag to reorder, with a keyboard path: focus the handle and press the arrow keys.
export function Sortable({ items, onMove, children, cls = '', grid }) {
  const [from, setFrom] = useState(null); const [over, setOver] = useState(null);
  const drop = () => { if (from != null && over != null && from !== over) onMove(from, over); setFrom(null); setOver(null); };
  return html`<div class=${'sort ' + cls}>${items.map((it, i) => {
    const handle = { draggable: true, title: 'Drag to reorder', tabIndex: 0, role: 'button', 'aria-label': `Reorder item ${i + 1}. Use the arrow keys.`,
      onDragStart: (e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); const row = e.currentTarget.closest('.si'); if (row) e.dataTransfer.setDragImage(row, 10, 10); setTimeout(() => setFrom(i)); }, onDragEnd: () => { setFrom(null); setOver(null); },
      onKeyDown: (e) => { const k = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]; if (k && i + k >= 0 && i + k < items.length) { e.preventDefault(); const box = e.currentTarget.closest('.sort'); onMove(i, i + k); setTimeout(() => box?.children[i + k]?.querySelector('[draggable]')?.focus(), 30); } } };
    const c = 'si' + (from === i ? ' from' : '') + (over === i && from !== null && from !== i ? (from < i ? ' after' : ' before') : '');
    return html`<div key=${it.id} class=${c} onDragOver=${(e) => { if (from != null) { e.preventDefault(); setOver(i); } }} onDrop=${(e) => { if (from != null) { e.preventDefault(); drop(); } }}>${children(it, i, handle)}</div>`;
  })}</div>`;
}
export const move = (a, i, j) => { const [x] = a.splice(i, 1); a.splice(j, 0, x); return a; };
export const Spinner = () => html`<div class="spin" role="status" aria-label="Loading"></div>`;
export function useForm(run) {
  const [busy, set] = useState(false); const [err, setErr] = useState('');
  return { busy, err, setErr, submit: async (e) => { e.preventDefault(); set(true); setErr(''); try { await run(Object.fromEntries(new FormData(e.target))); } catch (x) { setErr(x.message); } set(false); } };
}
