import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { Icon, IconBtn, Modal, Sortable, Menu, A, move, ask, fail, toast, put } from './ui.js';
import { Fields, MediaField, LinkField, Items } from './fields.js';
import { parts, show, resetFrame, FRAME } from './preview.js';
import { LOCAL } from './env.js';
import { SECTIONS, STYLE_FIELDS, newSection } from '../shared/sections.js';
import { HEADER_FIELDS, FOOTER_FIELDS, SOCIAL } from '../shared/render.js';
import { THEME_FIELDS, PALETTES, FONT_PAIRS } from '../shared/theme.js';
import { fontStack } from '../shared/fonts.js';
import { cleanRich } from '../shared/sanitize.js';
import { setPath, slugify, uid } from '../shared/util.js';

/* Small layout drawings for the section picker: [x, y, w, h, kind] on a 60 x 40 sheet.
   kind: 1 image, 2 text line, 3 button, 4 outline */
const GLYPH = {
  hero: [[0, 0, 60, 40, 1], [6, 24, 30, 4, 5], [6, 31, 18, 2, 5]], gallery: [[3, 3, 17, 17, 1], [22, 3, 17, 10, 1], [41, 3, 16, 20, 1], [3, 22, 17, 15, 1], [22, 15, 17, 22, 1], [41, 25, 16, 12, 1]], projects: [[3, 3, 26, 22, 1], [31, 3, 26, 22, 1], [3, 28, 16, 3, 2], [31, 28, 16, 3, 2]],
  text: [[8, 6, 24, 5, 2], [8, 16, 44, 2, 2], [8, 21, 44, 2, 2], [8, 26, 44, 2, 2], [8, 31, 28, 2, 2]], imageText: [[3, 12, 20, 4, 2], [3, 20, 23, 2, 2], [3, 24, 23, 2, 2], [31, 4, 26, 32, 1]], video: [[3, 3, 54, 34, 1], [26, 14, 9, 12, 5]], compare: [[3, 3, 27, 34, 1], [30, 3, 27, 34, 4], [29, 3, 2, 34, 2]],
  quotes: [[8, 8, 44, 4, 2], [8, 15, 44, 4, 2], [8, 22, 26, 4, 2], [8, 32, 14, 2, 2]], services: [[3, 5, 16, 30, 4], [22, 5, 16, 30, 4], [41, 5, 16, 30, 4], [6, 9, 9, 3, 2], [25, 9, 9, 3, 2], [44, 9, 9, 3, 2]], credits: [[4, 8, 8, 2, 2], [16, 8, 24, 2, 2], [46, 8, 10, 2, 2], [4, 18, 8, 2, 2], [16, 18, 24, 2, 2], [46, 18, 10, 2, 2], [4, 28, 8, 2, 2], [16, 28, 24, 2, 2], [46, 28, 10, 2, 2]],
  stats: [[5, 11, 12, 10, 2], [24, 11, 12, 10, 2], [43, 11, 12, 10, 2], [5, 25, 12, 2, 2], [24, 25, 12, 2, 2], [43, 25, 12, 2, 2]], logos: [[4, 15, 11, 10, 1], [19, 17, 9, 7, 1], [32, 15, 10, 10, 1], [46, 17, 10, 7, 1]], contact: [[12, 4, 36, 6, 4], [12, 13, 36, 6, 4], [12, 22, 36, 8, 4], [12, 33, 14, 4, 3]], cta: [[12, 12, 36, 5, 2], [22, 23, 16, 6, 3]],
  audio: [[4, 9, 52, 8, 4], [4, 22, 52, 8, 4], [7, 12, 2, 2, 2], [7, 25, 2, 2, 2]], faq: [[6, 8, 44, 2, 2], [6, 17, 44, 2, 2], [6, 26, 44, 2, 2], [53, 7, 3, 3, 2], [53, 16, 3, 3, 2], [53, 25, 3, 3, 2]], embed: [[6, 5, 48, 30, 4], [24, 17, 12, 6, 3]], code: [[8, 9, 14, 2, 2], [13, 15, 24, 2, 2], [13, 21, 18, 2, 2], [8, 27, 14, 2, 2]], divider: [[4, 19, 52, 1, 2]]
};
const Glyph = ({ t }) => html`<svg viewBox="0 0 60 40" aria-hidden="true">${GLYPH[t].map(([x, y, w, h, k]) => html`<rect x=${x} y=${y} width=${w} height=${h} class=${'g' + k} />`)}</svg>`;

function AddSection({ onPick, onClose, allowCode }) {
  const groups = [...new Set(Object.values(SECTIONS).map((s) => s.group))];
  return html`<${Modal} title="Add a section" wide onClose=${onClose}>${groups.map((g) => html`<h3 class="gh">${g}</h3><div class="secs">${Object.entries(SECTIONS).filter(([, d]) => d.group === g && (allowCode || !d.custom)).map(([t, d]) => html`<button type="button" onClick=${() => onPick(t)}><${Glyph} t=${t} /><strong>${d.label}</strong><small>${d.hint}</small></button>`)}</div>`)}<//>`;
}

/* ---------- preview ---------- */
function Canvas({ S, device, add, setPanel }) {
  const box = useRef(), frame = useRef(); const [dim, setDim] = useState({ w: 0, h: 0 }); const ready = useRef(false); const live = useRef(); live.current = S;
  const send = () => { if (ready.current && frame.current) show(frame.current, { ps: 1, type: 'render', selected: S.sel, scroll: S.scroll.current, ...parts(S.doc, S.pageId, S.media, S.siteId, true) }); S.scroll.current = null; };
  useEffect(send, [S.doc, S.pageId, S.media, S.sel]);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setDim({ w: e.contentRect.width, h: e.contentRect.height })); ro.observe(box.current); return () => ro.disconnect(); }, []);
  useEffect(() => {
    const on = async (e) => {
      if (e.source !== frame.current?.contentWindow || !e.data?.ps) return;
      const S = live.current, m = e.data;
      if (m.type === 'ready') { ready.current = true; resetFrame(frame.current); return live.current.resend.current(); }
      if (m.type === 'select') { S.setSel(m.id); setPanel('section'); }
      if (m.type === 'header' || m.type === 'footer') { S.setSel(null); setPanel(m.type); }
      if (m.type === 'page') S.openPage(m.id);
      if (m.type === 'key') m.key === 's' ? S.save(true) : m.key === 'y' || m.shift ? S.redo() : S.undo();
      if (m.type === 'done') S.resend.current();
      if (m.type === 'askLink') { const u = await ask({ title: 'Add a link', label: 'Address', hint: 'A web address, email address or page name on this site. Leave it empty to remove the link.', ok: 'Save link' }); if (u != null) { const p = live.current.doc.pages.find((p) => p.kind === 'page' && (slugify(p.title) === slugify(u) || p.slug === u.replace(/^\//, ''))); const v = p ? 'page:' + p.id : /^[^\s/:]+@[^\s/]+\.\w+$/.test(u) ? 'mailto:' + u : u && !/^([a-z]+:|#|\/)/i.test(u) ? 'https://' + u : u; frame.current.focus(); frame.current.contentWindow.postMessage({ ps: 1, type: 'link', url: v }, '*'); } }
      if (m.type === 'text') S.update((d) => { const s = S.findSection(d, m.id); if (s) setPath(s, m.key, m.rich ? cleanRich(unlink(m.value)) : String(m.value).slice(0, 5000)); }, 'text' + m.id + m.key);
      if (m.type === 'action') {
        const page = S.doc.pages.find((p) => p.id === S.pageId), i = page.sections.findIndex((s) => s.id === m.id);
        if (m.action === 'add') add(i < 0 ? page.sections.length : i + 1);
        if (m.action === 'addTop') add(0);
        if (i >= 0) S.sectionAction(m.action, m.id);
      }
    };
    addEventListener('message', on); return () => removeEventListener('message', on);
  }, []);
  S.resend.current = send;
  const want = { desktop: Math.max(dim.w, 1280), tablet: 820, phone: 390 }[device];
  const k = Math.min(1, dim.w / want || 1), h = device === 'desktop' ? dim.h / k : Math.min(dim.h / k, device === 'phone' ? 844 : 1180);
  return html`<div class=${'canvas d-' + device} ref=${box}><iframe ref=${frame} src=${FRAME} sandbox="allow-scripts" title="Page preview" style=${`width:${want}px;height:${h}px;transform:translateX(${device === 'desktop' ? 0 : Math.max(0, (dim.w - want * k) / 2)}px) scale(${k})`}></iframe></div>`;
}
// The preview shows resolved addresses. Turn links to our own pages back into page references.
const unlink = (h) => h.replace(/<a\b[^>]*data-page="(\w+)"[^>]*>/g, '<a href="page:$1">');

/* ---------- panels ---------- */
const Back = ({ to, children, on }) => html`<button type="button" class="pback" onClick=${on}><${Icon} n="back" s="16" /> ${children || to}</button>`;

function PagesPanel({ S, setPanel }) {
  const { doc, update } = S;
  const add = async (kind) => {
    const t = await ask({ title: kind === 'link' ? 'Add a menu link' : 'Add a page', label: 'Name', ok: 'Add' }); if (!t) return;
    const id = uid(); update((d) => { d.pages.push(kind === 'link' ? { id, kind, title: t, url: '', inNav: true } : { id, kind: 'page', title: t, slug: freeSlug(d, t), inNav: true, seoTitle: '', seoDesc: '', seoImage: '', hideIndex: false, hideChrome: false, sections: [] }); });
    if (kind === 'link') { S.setEditPage(id); setPanel('page'); } else S.openPage(id);
  };
  const cur = doc.pages.find((p) => p.id === S.pageId);
  return html`<div class="pp"><h2>Pages</h2><${Sortable} items=${doc.pages} cls="rows" onMove=${(a, b) => update((d) => { move(d.pages, a, b); })}>${(p, i, h) => html`<div class=${'rowh' + (p.id === S.pageId ? ' cur' : '')}><span class="grip" ...${h}><${Icon} n="grip" /></span><button type="button" class="rt2" onClick=${() => { if (p.kind === 'page') S.openPage(p.id); else { S.setEditPage(p.id); setPanel('page'); } }}>${p.title}${!p.inNav && html`<em>Not in menu</em>`}</button>${p.id === doc.home && html`<${Icon} n="home" s="16" />`}${S.locks.includes(p.id) && html`<${Icon} n="lock" s="16" />`}${p.kind === 'link' && html`<${Icon} n="link" s="16" />`}<${IconBtn} n="gear" label=${'Settings for ' + p.title} onClick=${() => { S.setEditPage(p.id); setPanel('page'); }} /></div>`}<//>
    <div class="row"><button type="button" class="b ghost" onClick=${() => add('page')}><${Icon} n="plus" s="16" /> Page</button><button type="button" class="b ghost" onClick=${() => add('link')}><${Icon} n="plus" s="16" /> Link</button></div>
    <h2>Sections on ${cur.title}</h2>${cur.sections.length ? html`<${Sortable} items=${cur.sections} cls="rows" onMove=${(a, b) => update((d) => { move(d.pages.find((p) => p.id === cur.id).sections, a, b); })}>${(s, i, h) => html`<div class=${'rowh' + (s.hidden ? ' off' : '')}><span class="grip" ...${h}><${Icon} n="grip" /></span><button type="button" class="rt2" onClick=${() => { S.scroll.current = s.id; S.setSel(s.id); setPanel('section'); }}>${SECTIONS[s.type].label}${s.heading && html`<em>${s.heading}</em>`}</button><${IconBtn} n="trash" label="Delete section" onClick=${() => S.sectionAction('del', s.id)} /></div>`}<//>` : html`<p class="lede">Nothing on this page yet.</p>`}
    <button type="button" class="b full" onClick=${() => S.addAt(cur.sections.length)}><${Icon} n="plus" s="16" /> Add section</button></div>`;
}
export const freeSlug = (d, t, not) => { const b = slugify(t) || 'page'; let s = b; for (let n = 2; d.pages.some((p) => p.slug === s && p.id !== not); n++) s = `${b}-${n}`; return s; };

function PagePanel({ S, setPanel, c }) {
  const p = S.doc.pages.find((x) => x.id === S.editPage); const home = p?.id === S.doc.home; const [busy, setBusy] = useState(false);
  if (!p) return null;
  const set = (k, v, live) => S.update((d) => { d.pages.find((x) => x.id === p.id)[k] = v; }, live && 'page' + p.id + k);
  const lock = async (password) => { setBusy(true); try { await S.save(true); const r = await put(`/sites/${S.siteId}/locks/${p.id}`, { password }); S.setLocks(r.locks); toast(password ? 'Password set' : 'Password removed'); } catch (e) { fail(e); } setBusy(false); };
  const locked = S.locks.includes(p.id);
  const remove = async () => { if (!(await ask({ title: `Delete ${p.title}?`, text: p.kind === 'link' ? 'The menu link is removed.' : 'The page and its sections are removed from your draft. Use undo to bring it back.', ok: 'Delete', danger: true }))) return; setPanel('pages'); if (S.pageId === p.id) S.openPage(S.doc.home, true); S.update((d) => { d.pages = d.pages.filter((x) => x.id !== p.id); }); };
  return html`<div class="pp"><${Back} on=${() => setPanel('pages')}>Pages<//><h2>${p.kind === 'link' ? 'Menu link' : 'Page settings'}</h2>
    <${Fields} c=${c} value=${p} onChange=${set} fields=${p.kind === 'link' ? [{ key: 'title', type: 'text', label: 'Name' }, { key: 'url', type: 'text', label: 'Address', ph: 'https://' }, { key: 'inNav', type: 'toggle', label: 'Show in the menu' }] : [{ key: 'title', type: 'text', label: 'Name' }, { key: 'inNav', type: 'toggle', label: 'Show in the menu' }]} />
    ${p.kind === 'page' && html`${!home && html`<label class="f"><span>Address</span><div class="pre2"><i>/</i><input value=${p.slug} onChange=${(e) => set('slug', freeSlug(S.doc, e.target.value, p.id))} /></div></label><button type="button" class="b ghost full" onClick=${() => S.update((d) => { d.home = p.id; })}><${Icon} n="home" s="16" /> Make this the home page</button>`}
      ${!LOCAL && html`<div class="f"><span>Password</span>${locked ? html`<p class="lede">Visitors need a password to open this page.</p><div class="row"><button type="button" class="b ghost sm" disabled=${busy} onClick=${async () => { const v = await ask({ title: 'Change password', label: 'New password', ok: 'Save' }); if (v) lock(v); }}>Change</button><button type="button" class="b ghost sm" disabled=${busy} onClick=${() => lock('')}>Remove password</button></div>` : html`<button type="button" class="b ghost full" disabled=${busy} onClick=${async () => { const v = await ask({ title: 'Protect this page', label: 'Password', ok: 'Set password', hint: 'Good for client galleries. It takes effect right away. Someone who already has the direct address of an image can still open that image.' }); if (v) lock(v); }}><${Icon} n="lock" s="16" /> Set a password</button>`}</div>`}
      <h3 class="gh">Search and sharing</h3><${Fields} c=${c} value=${p} onChange=${set} fields=${[{ key: 'seoTitle', type: 'text', label: 'Title in search results', ph: home ? S.doc.title : `${p.title} | ${S.doc.title}` }, { key: 'seoDesc', type: 'textarea', label: 'Description' }, { key: 'seoImage', type: 'media', accept: 'image', label: 'Image when shared' }, { key: 'hideIndex', type: 'toggle', label: 'Hide from search engines' }, { key: 'hideChrome', type: 'toggle', label: 'Hide the header and footer', hint: 'For landing pages' }]} />
      <button type="button" class="b ghost full" onClick=${() => { const id = uid(); S.update((d) => { const i = d.pages.findIndex((x) => x.id === p.id); const n = structuredClone(d.pages[i]); n.id = id; n.title += ' copy'; n.slug = freeSlug(d, n.title); n.sections.forEach((s) => { s.id = uid(); }); d.pages.splice(i + 1, 0, n); }); S.openPage(id); setPanel('pages'); }}><${Icon} n="copy" s="16" /> Duplicate page</button>`}
    ${(p.kind === 'link' || S.doc.pages.filter((x) => x.kind === 'page').length > 1 && !home) && html`<button type="button" class="b ghost full red" onClick=${remove}><${Icon} n="trash" s="16" /> Delete ${p.kind}</button>`}</div>`;
}

function SectionPanel({ S, setPanel, c }) {
  const page = S.doc.pages.find((p) => p.id === S.pageId), s = page?.sections.find((x) => x.id === S.sel); const [tab, setTab] = useState('content');
  if (!s) return html`<${PagesPanel} S=${S} setPanel=${setPanel} />`;
  const d = SECTIONS[s.type];
  const set = (k, v, live) => S.update((x) => { S.findSection(x, s.id)[k] = v; }, live && s.id + k);
  const setStyle = (k, v, live) => S.update((x) => { S.findSection(x, s.id).style[k] = v; }, live && s.id + 'st' + k);
  return html`<div class="pp"><${Back} on=${() => { S.setSel(null); setPanel('pages'); }}>All sections<//><div class="ph2"><h2>${d.label}</h2><${Menu} label="Section options" items=${[{ label: 'Move up', run: () => S.sectionAction('up', s.id) }, { label: 'Move down', run: () => S.sectionAction('down', s.id) }, { label: 'Duplicate', run: () => S.sectionAction('dup', s.id) }, { label: s.hidden ? 'Show' : 'Hide', run: () => S.sectionAction('eye', s.id) }, { label: 'Delete', danger: true, run: () => S.sectionAction('del', s.id) }]} /></div>
    <div class="seg tabs"><button type="button" aria-pressed=${tab === 'content'} onClick=${() => setTab('content')}>Content</button><button type="button" aria-pressed=${tab === 'style'} onClick=${() => setTab('style')}>Style</button></div>
    ${tab === 'content' ? html`${d.variants && html`<${Fields} c=${c} value=${s} onChange=${set} fields=${[{ key: 'variant', type: 'select', label: 'Layout', options: d.variants }]} />`}<${Fields} c=${c} fields=${d.fields} value=${s} onChange=${set} />` : html`<${Fields} c=${c} fields=${STYLE_FIELDS} value=${s.style} onChange=${setStyle} />`}</div>`;
}

function StylePanel({ S, setPanel, c }) {
  const t = S.doc.theme; const [open, setOpen] = useState('');
  const set = (k, v, live) => S.update((d) => { d.theme[k] = v; }, live && 'th' + k);
  const many = ({ name, ...o }) => S.update((d) => { Object.assign(d.theme, o); });
  const is = ({ name, ...o }) => Object.entries(o).every(([k, v]) => t[k] === v);
  return html`<div class="pp"><h2>Style</h2><div class="nav2"><button type="button" onClick=${() => setPanel('header')}>Name, logo and header</button><button type="button" onClick=${() => setPanel('footer')}>Footer and social links</button></div>
    <h3 class="gh">Palettes</h3><div class="pals">${PALETTES.map((p) => html`<button type="button" aria-pressed=${is(p)} onClick=${() => many(p)} style=${`background:${p.bg};color:${p.fg}`}><span>${p.name}</span><i style=${`background:${p.tint}`}></i><i style=${`background:${p.accent}`}></i></button>`)}</div>
    <h3 class="gh">Type pairings</h3><div class="pairs">${FONT_PAIRS.map((p) => html`<button type="button" aria-pressed=${is(p)} onClick=${() => many(p)}><strong style=${`font-family:${fontStack(p.heading)};font-weight:${p.headingWeight};letter-spacing:${p.tracking / 100}em`}>${p.name}</strong><span style=${`font-family:${fontStack(p.body)}`}>Photographs and films</span></button>`)}</div>
    <h3 class="gh">Fine tuning</h3><div class="acc">${THEME_FIELDS.map((g) => html`<div><button type="button" class="ach" aria-expanded=${open === g.group} onClick=${() => setOpen(open === g.group ? '' : g.group)}>${g.group}<${Icon} n=${open === g.group ? 'up' : 'down'} s="15" /></button>${open === g.group && html`<div class="acb"><${Fields} fields=${g.fields} value=${t} onChange=${set} c=${c} /></div>`}</div>`)}</div></div>`;
}
function HeaderPanel({ S, setPanel, c }) {
  const set = (k, v, live) => S.update((d) => { d[k] = v; }, live && 'doc' + k);
  return html`<div class="pp"><${Back} on=${() => setPanel('style')}>Style<//><h2>Name, logo and header</h2><${Fields} c=${c} value=${S.doc} onChange=${set} fields=${[{ key: 'title', type: 'text', label: 'Site name' }, { key: 'logo', type: 'media', accept: 'image', label: 'Logo', hint: 'Shown in place of the name. SVG and transparent PNG work best.' }]} /><${Fields} c=${c} fields=${HEADER_FIELDS} value=${S.doc.header} onChange=${(k, v, live) => S.update((d) => { d.header[k] = v; }, live && 'hd' + k)} /></div>`;
}
function FooterPanel({ S, setPanel, c }) {
  return html`<div class="pp"><${Back} on=${() => setPanel('style')}>Style<//><h2>Footer and social links</h2><${Fields} c=${c} fields=${FOOTER_FIELDS} value=${S.doc.footer} onChange=${(k, v, live) => S.update((d) => { d.footer[k] = v; }, live && 'ft' + k)} />
    <label class="f"><span>Footer text</span><textarea rows="3" placeholder=${S.doc.title} value=${S.doc.footer.text.replace(/<br>|<\/p><p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')} onInput=${(e) => { const x = e.target.value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').split('\n').join('<br>'); S.update((d) => { d.footer.text = x ? `<p>${x}</p>` : ''; }, 'fttext'); }}></textarea></label>
    <${Items} c=${c} f=${{ key: 'social', label: 'Social links', max: 20, title: 'type', fields: [{ key: 'type', type: 'select', label: 'Where', options: SOCIAL.map((x) => [x, x]), def: 'Instagram' }, { key: 'url', type: 'text', label: 'Address' }, { key: 'label', type: 'text', label: 'Shown as', hint: 'Optional' }] }} v=${S.doc.social} set=${(v, live) => S.update((d) => { d.social = v; }, live && 'social')} /></div>`;
}

export function Editor({ S, c, allowCode }) {
  const [panel, setPanel] = useState('pages'); const [device, setDevice] = useState('desktop'); const [adding, setAdding] = useState(null);
  S.addAt = setAdding;
  useEffect(() => {
    const k = (e) => { if (!(e.metaKey || e.ctrlKey)) return; const t = /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox'; const key = e.key.toLowerCase(); if (key === 's') { e.preventDefault(); S.save(true); } if (t || document.querySelector('dialog[open]')) return; if (key === 'z') { e.preventDefault(); e.shiftKey ? S.redo() : S.undo(); } if (key === 'y') { e.preventDefault(); S.redo(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  const insert = (type) => { const s = newSection(type); S.update((d) => { d.pages.find((p) => p.id === S.pageId).sections.splice(adding, 0, s); }); S.scroll.current = s.id; S.setSel(s.id); setPanel('section'); setAdding(null); };
  const P = { pages: PagesPanel, page: PagePanel, section: SectionPanel, style: StylePanel, header: HeaderPanel, footer: FooterPanel }[panel];
  const tab = ['style', 'header', 'footer'].includes(panel) ? 'style' : 'pages';
  return html`<div class="ed"><aside class="side"><div class="stabs" role="group" aria-label="Panel"><button type="button" aria-pressed=${tab === 'pages'} onClick=${() => { S.setSel(null); setPanel('pages'); }}>Pages</button><button type="button" aria-pressed=${tab === 'style'} onClick=${() => { S.setSel(null); setPanel('style'); }}>Style</button></div><div class="sbody" key=${panel + (panel === 'section' ? S.sel : '')}><${P} S=${S} setPanel=${setPanel} c=${c} /></div></aside>
    <div class="stage"><div class="tools"><${IconBtn} n="undo" label="Undo" disabled=${!S.canUndo} onClick=${S.undo} /><${IconBtn} n="redo" label="Redo" disabled=${!S.canRedo} onClick=${S.redo} /><select aria-label="Page being edited" value=${S.pageId} onChange=${(e) => S.openPage(e.target.value)}>${S.doc.pages.filter((p) => p.kind === 'page').map((p) => html`<option value=${p.id} selected=${p.id === S.pageId}>${p.title}</option>`)}</select><div class="devs">${['desktop', 'tablet', 'phone'].map((d) => html`<${IconBtn} n=${d} label=${d[0].toUpperCase() + d.slice(1) + ' width'} active=${device === d} onClick=${() => setDevice(d)} />`)}</div></div>
      <${Canvas} S=${S} device=${device} add=${setAdding} setPanel=${setPanel} /></div>
    ${adding != null && html`<${AddSection} allowCode=${allowCode} onClose=${() => setAdding(null)} onPick=${insert} />`}</div>`;
}
