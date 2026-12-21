// The templates page: browse by kind or subject, look around inside a design, try other colors, then start a site from it.
import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { A, Icon, IconBtn, ask, fail, go, get, post, put } from './ui.js';
import { tourFor, planTour } from './tour.js';
import { Thumb, FRAME, show, parts, resetFrame } from './preview.js';
import { TEMPLATES, TYPES, TOPICS } from '../shared/templates.js';
import { PALETTES } from '../shared/theme.js';

const LIST = TEMPLATES.filter((t) => t.id !== 'blank'); const find = (id) => TEMPLATES.find((t) => t.id === id);
const KEEP = { kind: '', q: '' }; // The filter stays while you look at a design and come back.
const has = (t, k) => !k || t.type.includes(k) || t.topic.includes(k);

// Names the site and creates it, with the colors picked in the preview when there are any.
export async function start(t, theme) {
  const name = await ask({ title: t.id === 'blank' ? 'Start from a blank page' : `Start with ${t.name}`, label: 'Name of your site', ok: 'Create site', hint: 'Your name or your studio. You can change it later.' }); if (!name) return false;
  try { let first = false; try { first = !(await get('/sites')).sites?.length; } catch { /* the tour is a nicety, never a reason to stop */ }
    const { site } = await post('/sites', { name, template: t.id, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); if (theme) await put(`/sites/${site.id}/draft`, { rev: site.rev, doc: { ...site.doc, theme: { ...site.doc.theme, ...theme } } }); if (tourFor(first)) planTour(site.id); go('/site/' + site.id); return true; } catch (e) { fail(e); return false; }
}

export function Templates({ begin }) {
  const [kind, setKind] = useState(KEEP.kind), [q, setQ] = useState(KEEP.q); const [busy, setBusy] = useState(''); KEEP.kind = kind; KEEP.q = q;
  const l = LIST.filter((t) => has(t, kind) && [t.name, t.blurb, ...t.topic, ...t.type].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
  const use = async (t) => { setBusy(t.id); await begin(t); setBusy(''); };
  const label = TYPES.find(([k]) => k === kind)?.[1] || kind || 'All templates';
  const Pick = (k, n) => html`<li><button type="button" aria-pressed=${kind === k} onClick=${() => { setKind(k); scrollTo(0, 0); }}>${n}<span>${LIST.filter((t) => has(t, k)).length}</span></button></li>`;
  return html`<main class="tps"><header><h1>Templates</h1><p class="lede">Open one to look around inside it. Every color, typeface and block can change later.</p></header>
    <aside aria-label="Filter templates"><input type="search" placeholder="Search templates" aria-label="Search templates" value=${q} onInput=${(e) => setQ(e.target.value)} />
      <select aria-label="Filter templates" value=${kind} onChange=${(e) => setKind(e.target.value)}><option value="">All templates</option><optgroup label="Type">${TYPES.map(([k, n]) => html`<option value=${k}>${n}</option>`)}</optgroup><optgroup label="Topic">${TOPICS.map((k) => html`<option value=${k}>${k}</option>`)}</optgroup></select>
      <nav><ul>${Pick('', 'All templates')}</ul><h2>Type</h2><ul>${TYPES.map(([k, n]) => Pick(k, n))}</ul><h2>Topic</h2><ul>${TOPICS.map((k) => Pick(k, k))}</ul></nav></aside>
    <section aria-live="polite"><h2 class="tct">${label} <span>${l.length}</span></h2>
      <div class="tpg">${!kind && !q && html`<figure class="tpc"><button type="button" class="tblank" disabled=${!!busy} onClick=${() => use(find('blank'))}><${Icon} n="plus" s="30" /><span>Start from a blank page</span></button><figcaption><div><strong>Blank</strong><span>Build it block by block</span></div></figcaption></figure>`}
        ${l.map((t) => html`<figure class="tpc" key=${t.id}><${A} href=${'/templates/' + t.id} cls="tpl" aria-label=${'Preview ' + t.name}><${Thumb} doc=${t.doc} ratio=${0.78} /><b>Preview</b><//><figcaption><div><strong>${t.name}</strong><span>${t.blurb}</span></div><button type="button" class="b ghost sm" disabled=${!!busy} aria-label=${'Start with ' + t.name} onClick=${() => use(t)}>Start</button></figcaption></figure>`)}</div>
      ${!l.length && html`<p class="lede">Nothing matches. <button type="button" class="tl" onClick=${() => { setQ(''); setKind(''); }}>Show all templates</button></p>`}</section></main>`;
}

export function TemplatePreview({ id, begin }) {
  const t = find(id), box = useRef(), frame = useRef(), ready = useRef(false); const [dim, setDim] = useState({ w: 0, h: 0 }); const [dev, setDev] = useState(innerWidth < 860 ? 'phone' : 'desktop'); const [page, setPage] = useState(t?.doc.home); const [pal, setPal] = useState(''); const [busy, setBusy] = useState(false);
  const p = PALETTES.find((x) => x.name === pal), theme = p && (({ name, ...c }) => c)(p), doc = t && (theme ? { ...t.doc, theme: { ...t.doc.theme, ...theme } } : t.doc);
  const send = useRef(); send.current = () => { if (ready.current && frame.current && t) show(frame.current, { ps: 1, type: 'render', browse: true, look: true, ...parts(doc, page, {}, '', false, true) }); };
  useEffect(() => { send.current(); }, [page, pal]);
  useEffect(() => {
    if (!t) return; const ro = new ResizeObserver(([e]) => setDim({ w: e.contentRect.width, h: e.contentRect.height })); ro.observe(box.current);
    const on = (e) => { if (e.source !== frame.current?.contentWindow || !e.data?.ps) return; if (e.data.type === 'ready') { ready.current = true; resetFrame(frame.current); send.current(); } if (e.data.type === 'page') setPage(e.data.id); };
    addEventListener('message', on); return () => { ro.disconnect(); removeEventListener('message', on); };
  }, []);
  if (!t) return html`<main class="wrap"><h1>That template is not here</h1><${A} href="/templates" cls="b">See all templates<//></main>`;
  const i = LIST.indexOf(t), near = (n) => LIST[(i + n + LIST.length) % LIST.length]; const want = dev === 'phone' ? 390 : Math.max(dim.w, 1200), k = Math.min(1, dim.w / want || 1), h = dev === 'phone' ? Math.min(dim.h / k, 844) : dim.h / k;
  const pages = t.doc.pages.filter((x) => x.kind === 'page');
  return html`<div class="tpv"><header><${A} href="/templates" cls="tbk"><${Icon} n="back" s="20" /><span>All templates</span><//><div class="tnm"><strong>${t.name}</strong><span>${t.blurb}</span></div>
      <div class="tct2"><select aria-label="Page" value=${pages.some((x) => x.id === page) ? page : ''} onChange=${(e) => setPage(e.target.value)}>${!pages.some((x) => x.id === page) && html`<option value="">Inside page</option>`}${pages.map((x) => html`<option value=${x.id}>${x.title}</option>`)}</select><select aria-label="Colors" value=${pal} onChange=${(e) => setPal(e.target.value)}><option value="">Original colors</option>${PALETTES.map((x) => html`<option value=${x.name}>${x.name}</option>`)}</select>
        <${IconBtn} n="desktop" label="Desktop view" active=${dev === 'desktop'} onClick=${() => setDev('desktop')} /><${IconBtn} n="phone" label="Phone view" active=${dev === 'phone'} onClick=${() => setDev('phone')} /></div>
      <button type="button" class="b" disabled=${busy} onClick=${async () => { setBusy(true); await begin(t, theme); setBusy(false); }}>Start with this</button></header>
    <div class=${'tst d-' + dev} ref=${box}><iframe ref=${frame} src=${FRAME} sandbox="allow-scripts" title=${t.name + ' preview'} style=${`width:${want}px;height:${h}px;transform:translateX(${Math.max(0, (dim.w - want * k) / 2)}px) scale(${k})`}></iframe></div>
    <${A} href=${'/templates/' + near(-1).id} cls="tnx l" aria-label=${'Previous: ' + near(-1).name}><${Icon} n="back" /><//><${A} href=${'/templates/' + near(1).id} cls="tnx r" aria-label=${'Next: ' + near(1).name}><${Icon} n="next" /><//></div>`;
}
