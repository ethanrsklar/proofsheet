import { html, useState, useEffect } from '../vendor/preact.js';
import { Icon, IconBtn, Sortable, move } from './ui.js';
import { BASE, LOCAL } from './env.js';
import { FONTS, fontStack } from '../shared/fonts.js';
import { cleanFields } from '../shared/sections.js';
import { mediaFrom } from '../shared/render.js';
import { DEMO } from '../shared/demo.js';
import { uid, webId, webVideo } from '../shared/util.js';
import { variantsOf, COLLECTIONS } from '../shared/collections.js';

// Vimeo stills, from Vimeo's oEmbed answer, once each.
const vimeoStill = {}, vimeoAsk = {};
function useVimeoStill(w) {
  const [, tick] = useState(0);
  useEffect(() => { if (!w?.oembed || vimeoStill[w.oembed]) return; (vimeoAsk[w.oembed] ||= fetch(w.oembed).then((r) => (r.ok ? r.json() : {})).then((j) => { if (j.thumbnail_url) vimeoStill[w.oembed] = j.thumbnail_url; }).catch(() => {})).then(() => tick((n) => n + 1)); }, [w?.oembed]);
}
export function thumbUrl(id, media, siteId) {
  if (!id) return null;
  if (id.startsWith('demo:')) { const d = DEMO[id.slice(5)]; return d && `${BASE}/_ps/demo/${id.slice(5)}-${d.widths[0]}.webp`; }
  const w = webVideo(id); if (w) return w.poster || vimeoStill[w.oembed] || null;
  const m = media[id]; return m && m.kind === 'image' ? mediaFrom(m, siteId).src(480) : null;
}

/* Every control gets { f: field, v: value, set(value, live), c: editor context } */
const Wrap = ({ f, children, group }) => group ? html`<div class="f" role="group" aria-label=${f.label}><span>${f.label}</span>${children}${f.hint && html`<small>${f.hint}</small>`}</div>` : html`<label class="f"><span>${f.label}</span>${children}${f.hint && html`<small>${f.hint}</small>`}</label>`;

const Text = ({ f, v, set }) => html`<${Wrap} f=${f}>${f.key === 'heading' ? html`<textarea rows="2" value=${v || ''} placeholder=${f.ph || ''} onInput=${(e) => set(e.target.value, true)}></textarea>` : html`<input type="text" value=${v || ''} placeholder=${f.ph || ''} onInput=${(e) => set(e.target.value, true)} />`}<//>`;
const Num = ({ f, v, set }) => { const [t, setT] = useState(null); return html`<${Wrap} f=${f}><input type="number" step="any" min=${f.min} max=${f.max} value=${t ?? (v || (f.def ? v : v === 0 ? '' : v))} placeholder="0" onInput=${(e) => { setT(e.target.value); set(e.target.value === '' ? 0 : +e.target.value, true); }} onBlur=${() => setT(null)} /><//>`; };
const DateTime = ({ f, v, set }) => html`<${Wrap} f=${f}><input type="datetime-local" value=${v || ''} onInput=${(e) => set(e.target.value)} /><//>`;
const Coll = ({ f, v, set, c }) => { const l = c.doc.pages.filter((p) => p.coll && (!f.only || p.coll === f.only)); return html`<${Wrap} f=${f}><select value=${v} onChange=${(e) => set(e.target.value)}><option value="" selected=${!v}>${c.page?.coll ? 'This page' : 'Choose a collection'}</option>${l.map((p) => html`<option value=${p.id} selected=${p.id === v}>${p.title} (${COLLECTIONS[p.coll].label.toLowerCase()})</option>`)}</select>${!l.length && html`<small>Add a blog, store, events, portfolio or course page first.</small>`}<//>`; };
const Area = ({ f, v, set }) => html`<${Wrap} f=${f}><textarea rows=${f.type === 'code' ? 14 : 4} class=${f.type === 'code' ? 'code' : ''} spellcheck=${f.type !== 'code'} value=${v || ''} onInput=${(e) => set(e.target.value, true)}></textarea><//>`;
const Range = ({ f, v, set }) => html`<${Wrap} f=${f}><div class="rng"><input type="range" min=${f.min} max=${f.max} step=${f.step} value=${v} onInput=${(e) => set(+e.target.value, true)} /><output>${v}${/^%/.test(f.unit || '') ? '%' : f.unit === 's' ? ' s' : f.unit || ''}</output></div><//>`;
// Header background, drawn as a list of swatches.
const Looks = ({ f, v, set }) => html`<${Wrap} f=${f} group><div class="looks">${f.options.map(([o, l]) => html`<button type="button" aria-pressed=${v === o} onClick=${() => set(o)}><i class=${'lk-' + o}></i><span>${l}</span>${v === o && html`<${Icon} n="check" s="18" />`}</button>`)}</div><//>`;
const Select = ({ f, v, set }) => f.view === 'looks' ? html`<${Looks} f=${f} v=${v} set=${set} />` : f.options.length <= 3 && f.options.every(([, l]) => l.length < 13)
  ? html`<${Wrap} f=${f} group><div class="seg">${f.options.map(([o, l]) => html`<button type="button" aria-pressed=${v === o} onClick=${() => set(o)}>${l}</button>`)}</div><//>`
  : html`<${Wrap} f=${f}><select value=${v} onChange=${(e) => set(e.target.value)}>${f.options.map(([o, l]) => html`<option value=${o} selected=${o === v}>${l}</option>`)}</select><//>`;
const Toggle = ({ f, v, set }) => html`<label class="f tog"><input type="checkbox" checked=${!!v} onChange=${(e) => set(e.target.checked)} /><span>${f.label}${f.hint && html`<small>${f.hint}</small>`}</span></label>`;
function Color({ f, v, set }) {
  const [t, setT] = useState(null);
  return html`<${Wrap} f=${f} group><div class="col"><input type="color" aria-label=${f.label} value=${v || '#ffffff'} class=${v ? '' : 'none'} onInput=${(e) => set(e.target.value, true)} /><input type="text" aria-label=${f.label + ' hex value'} value=${t ?? (v || '')} placeholder="None" maxlength="7" onInput=${(e) => { const x = e.target.value.trim(); setT(x); const h = x.startsWith('#') ? x : '#' + x; if (/^#[0-9a-f]{6}$/i.test(h)) set(h.toLowerCase(), true); }} onBlur=${() => setT(null)} />${f.clear && v ? html`<${IconBtn} n="x" label="Clear" onClick=${() => set('')} />` : ''}</div><//>`;
}
function Font({ f, v, set, c }) {
  const [open, setOpen] = useState(false); const mine = (c.doc?.fonts || []).map((x) => ({ id: 'c:' + x.media, name: x.name })); const list = [...mine, ...FONTS]; const cur = list.find((x) => x.id === v);
  return html`<${Wrap} f=${f} group><button type="button" class="pick" aria-expanded=${open} onClick=${() => setOpen(!open)}><span style=${`font-family:${fontStack(v)}`}>${cur?.name}</span><${Icon} n="down" s="14" /></button>${open && html`<div class="fonts">${c.addFont && html`<button type="button" class="addf" onClick=${async () => { const id = await c.addFont(); if (id) { set(id); setOpen(false); } }}>Upload your own</button>`}${list.map((x) => html`<button type="button" aria-pressed=${x.id === v} style=${`font-family:${fontStack(x.id)}`} onClick=${() => { set(x.id); setOpen(false); }}>${x.name}</button>`)}</div>`}<//>`;
}
const POS = ['tl', 'tc', 'tr', 'cl', 'cc', 'cr', 'bl', 'bc', 'br'];
const POSN = ['Top left', 'Top center', 'Top right', 'Middle left', 'Middle', 'Middle right', 'Bottom left', 'Bottom center', 'Bottom right'];
const Position = ({ f, v, set }) => html`<${Wrap} f=${f} group><div class="pos">${POS.map((p, i) => html`<button type="button" aria-label=${POSN[i]} title=${POSN[i]} aria-pressed=${v === p} onClick=${() => set(p)}></button>`)}</div><//>`;
const Scheme = ({ f, v, set, c }) => { const t = c.doc.theme; const bg = { base: t.bg, tint: t.tint, inverse: t.fg, accent: t.accent }; const fg = { base: t.fg, tint: t.fg, inverse: t.bg, accent: t.bg }; return html`<${Wrap} f=${f} group><div class="sch">${f.options.map(([o, l]) => html`<button type="button" aria-pressed=${v === o} onClick=${() => set(o)}><i style=${`background:${bg[o]};color:${fg[o]}`}>Aa</i>${l}</button>`)}</div><//>`; };

// Takes a YouTube or Vimeo link in place of a file.
export function VideoLink({ onAdd }) {
  const [t, setT] = useState(''); const id = webId(t.trim()), bad = t.trim().length > 8 && !id;
  return html`<div class="vlk"><input type="text" inputmode="url" aria-label="YouTube or Vimeo link" placeholder="Or paste a YouTube or Vimeo link" value=${t} onInput=${(e) => { const x = e.target.value, i = webId(x.trim()); if (i && e.inputType === 'insertFromPaste') { setT(''); onAdd(i); } else setT(x); }} onKeyDown=${(e) => { if (e.key === 'Enter' && id) { e.preventDefault(); setT(''); onAdd(id); } }} />${id && html`<button type="button" class="b sm" onClick=${() => { setT(''); onAdd(id); }}>Use video</button>`}${bad && html`<small>That is not a link to one YouTube or Vimeo video.</small>`}</div>`;
}
export function MediaField({ f, v, set, c }) {
  const web = webVideo(v); useVimeoStill(web); const u = thumbUrl(v, c.media, c.siteId), m = web || c.media[v], films = f.accept === 'visual' || !f.accept;
  const pick = () => c.pickMedia({ accept: f.accept || 'visual' }).then((r) => r && set(r[0]));
  return html`<${Wrap} f=${f} group><div class="med">${v ? html`<button type="button" class="mth" onClick=${pick} aria-label=${'Change ' + f.label.toLowerCase()}>${u ? html`<img src=${u} alt="" />` : html`<span>${m ? m.name : 'File removed'}</span>`}</button><div><button type="button" class="b ghost sm" onClick=${pick}>Change</button><button type="button" class="b ghost sm" onClick=${() => set('')}>Remove</button>${web && html`<a class="b ghost sm" href=${web.page} target="_blank" rel="noopener">Watch</a>`}${u && !web && c.setFocus && html`<button type="button" class="b ghost sm" onClick=${() => c.setFocus(v, u)}>Focal point</button>`}${m?.kind === 'image' && c.editImage && m.ext !== 'svg' && html`<button type="button" class="b ghost sm" onClick=${() => c.editImage(m).then((id) => id && set(id))}>Edit image</button>`}</div>` : html`<button type="button" class="b ghost full" onClick=${pick}>Choose ${f.accept === 'audio' ? 'audio' : f.accept === 'video' ? 'a video' : 'a file'}</button>`}</div>${films && !v && html`<${VideoLink} onAdd=${set} />`}<//>`;
}
export function LinkField({ f, v, set, c }) {
  const isPage = /^page:/.test(v || ''), isFile = /^media:/.test(v || ''); const [web, setWeb] = useState(!!v && !isPage && !isFile);
  const mode = isPage ? v : isFile ? 'file' : web ? 'web' : '';
  return html`<${Wrap} f=${f} group><select aria-label=${f.label} value=${mode} onChange=${(e) => { const x = e.target.value; setWeb(x === 'web'); if (x === 'file') c.pickMedia({ accept: 'any' }).then((r) => r && set('media:' + r[0])); else set(x === 'web' ? '' : x); }}>
    <option value="" selected=${!mode}>No link</option><option value="web" selected=${mode === 'web'}>Web address or email</option><option value="file" selected=${mode === 'file'}>A file to open, like a PDF</option><optgroup label="Pages on this site">${c.doc.pages.filter((p) => p.kind === 'page').map((p) => html`<option value=${'page:' + p.id} selected=${mode === 'page:' + p.id}>${p.title}</option>`)}</optgroup>${c.doc.pages.filter((p) => p.coll).map((q) => html`<optgroup label=${q.title}>${c.doc.pages.filter((p) => p.parent === q.id).map((p) => html`<option value=${'page:' + p.id} selected=${mode === 'page:' + p.id}>${p.title}</option>`)}</optgroup>`)}</select>
    ${mode === 'web' && html`<input type="text" aria-label="Address" value=${v} placeholder="https://, mailto: or #anchor" onInput=${(e) => set(e.target.value, true)} />`}${isFile && html`<small>${c.media[v.slice(6)]?.name || 'File removed'}</small>`}<//>`;
}

export function Items({ f, v = [], set, c }) {
  const [open, setOpen] = useState(null); const one = { 'Delivery choices': 'delivery choice', 'Opening hours': 'hours' }[f.label] || f.label.replace(/s$/, '').toLowerCase();
  const shown = (it) => { const t = f.fields.find((x) => x.key === f.title), s = it[f.title]; return (t?.options ? t.options.find(([o]) => o === s)?.[1] : s) || (it.kind && f.fields.find((x) => x.key === 'kind')?.options?.find(([o]) => o === it.kind)?.[1]) || 'Untitled'; };
  const pic = (it) => f.fields.filter((x) => x.type === 'media').map((x) => thumbUrl(it[x.key], c.media, c.siteId)).find(Boolean);
  const up = (i, o, live) => set(v.map((x, k) => (k === i ? { ...x, ...o } : x)), live);
  return html`<div class="f" role="group" aria-label=${f.label}><span>${f.label}</span><${Sortable} items=${v} cls="rows" onMove=${(a, b) => set(move([...v], a, b))}>${(it, i, h) => html`<div class="rowh"><span class="grip" ...${h}><${Icon} n="grip" /></span>${pic(it) ? html`<img src=${pic(it)} alt="" />` : ''}<button type="button" class="rt2" aria-expanded=${open === it.id} onClick=${() => setOpen(open === it.id ? null : it.id)}>${shown(it)}${f.key === 'hours' ? `, ${it.from} to ${it.to}` : ''}</button><${IconBtn} n="trash" label=${'Delete ' + one} onClick=${() => set(v.filter((x) => x !== it))} /></div>${open === it.id && html`<div class="sub"><${Fields} fields=${f.fields} value=${it} onChange=${(k, x, live) => up(i, { [k]: x }, live)} c=${c} /></div>`}`}<//>
    ${v.length < f.max && html`<button type="button" class="b ghost full" onClick=${() => { const n = { id: uid(), ...cleanFields(f.fields, {}) }; if (f.key === 'hours' && v.length) Object.assign(n, { from: v.at(-1).from, to: v.at(-1).to, day: String((+v.at(-1).day + 1) % 7) }); set([...v, n]); setOpen(n.id); }}><${Icon} n="plus" s="16" /> Add ${one}</button>`}</div>`;
}
export function Gallery({ f, v = [], set, c }) {
  const [sel, setSel] = useState(null); const it = v.find((x) => x.id === sel);
  const add = () => c.pickMedia({ accept: 'visual', multi: true }).then((r) => r && set([...v, ...r.map((m) => ({ id: uid(), media: m, caption: '', href: '' }))]));
  return html`<div class="f" role="group" aria-label=${f.label}><span>${f.label} <em>${v.length || ''}</em></span><button type="button" class="b full" onClick=${add}><${Icon} n="plus" s="16" /> Add images</button>
    <${Sortable} items=${v} cls="tiles" onMove=${(a, b) => set(move([...v], a, b))}>${(x, i, h) => { const u = thumbUrl(x.media, c.media, c.siteId); return html`<button type="button" ...${h} class=${'tile' + (sel === x.id ? ' on' : '')} aria-label=${`Image ${i + 1}${x.caption ? ', ' + x.caption : ''}`} onClick=${() => setSel(sel === x.id ? null : x.id)}>${u ? html`<img src=${u} alt="" loading="lazy" draggable=${false} />` : html`<span>${webVideo(x.media)?.name || c.media[x.media]?.name || 'Removed'}</span>`}</button>`; }}<//>
    ${it && html`<div class="sub"><${Fields} fields=${[{ key: 'caption', type: 'text', label: 'Caption' }, { key: 'href', type: 'link', label: 'Link instead of opening full screen' }]} value=${it} onChange=${(k, x, live) => set(v.map((y) => (y.id === sel ? { ...y, [k]: x } : y)), live)} c=${c} /><div class="row">${!it.media.includes(':') && html`<button type="button" class="b ghost sm" onClick=${() => c.editAlt(it.media)}>Describe image</button>`}<button type="button" class="b ghost sm" onClick=${() => { set(v.filter((y) => y.id !== sel)); setSel(null); }}>Remove from gallery</button></div></div>`}</div>`;
}
// Variants are worked out from the options. This fills in a row for each so prices and codes can be set.
const Variants = (p) => { const all = variantsOf(p.value || {}); return html`${all.length > 0 && html`<p class="lede">${all.length} ${all.length === 1 ? 'combination' : 'combinations'} from your options. Add a row for any that needs its own price, SKU or photo.</p>`}<${Items} ...${p} />${all.length > (p.v?.length || 0) && html`<button type="button" class="b ghost full vfill" onClick=${() => p.set(all.map((x) => p.v.find((y) => y.name.toLowerCase().replace(/\s*\/\s*/g, '/') === x.name.toLowerCase().replace(/\s*\/\s*/g, '/')) || { id: uid(), name: x.name, sku: '', price: 0, image: '', sold: false }))}>Add a row for each</button>`}`; };
const Rich = ({ f, v, set }) => html`<div class="f note"><span>${f.label}</span>${v ? html`<small>Click the text on the page to edit it.</small>` : html`<button type="button" class="b ghost full" onClick=${() => set('<p>Write something here.</p>')}><${Icon} n="plus" s="16" /> Add ${f.label.toLowerCase()}</button>`}</div>`;

const KINDS = { num: Num, date: DateTime, coll: Coll, text: Text, textarea: Area, code: Area, range: Range, select: Select, toggle: Toggle, color: Color, font: Font, position: Position, scheme: Scheme, media: MediaField, link: LinkField, items: Items, gallery: Gallery, rich: Rich };
export const Fields = ({ fields, value, onChange, c }) => fields.filter((f) => !f.hidden && !(LOCAL ? f.server : f.local) && (!f.when || f.when(value))).map((f) => html`<${f.key === 'variants' ? Variants : KINDS[f.type]} key=${(value.id || '') + f.key} f=${f} v=${value[f.key]} set=${(x, live) => onChange(f.key, x, live)} c=${c} value=${value} />`);
