// Working with blocks: adding them, wrapping any section in a grid, and splitting a section into separate blocks.
import { uid } from './util.js';
import { stackOrder } from './blocks.js';
import { SECTIONS, newSection, cleanSection, cleanFields } from './sections.js';

export const BLOCK = SECTIONS.free.fields.find((f) => f.key === 'blocks').fields;
export const SIMPLE = BLOCK.find((f) => f.key === 'kind').options.filter(([k]) => k !== 'section');
export const NESTS = Object.keys(SECTIONS).filter((t) => !['free', 'hero', 'divider', 'marquee', 'code'].includes(t));
// Width and height in grid cells for a new block, on desktop and then on phones.
const SIZE = { heading: [12, 4, 8, 3], text: [10, 4, 8, 4], image: [10, 12, 8, 6], video: [12, 11, 8, 5], button: [5, 2, 5, 1], quote: [12, 5, 8, 5], shape: [6, 6, 4, 4], line: [24, 1, 8, 1], social: [10, 1, 8, 1], embed: [12, 9, 8, 6], code: [12, 6, 8, 5] };
const START = { heading: { words: 'New heading', size: 'l' }, text: { body: '<p>New text. Click to edit it.</p>' }, quote: { quote: 'Something a client said.', by: 'Name' } };
const WIDE = new Set(['gallery', 'projects', 'listing', 'calendar', 'video', 'logos', 'services', 'steps', 'stats', 'tiles', 'compare']);
const bottom = (l, y, h) => Math.max(0, ...l.map((b) => b[y] + b[h]));
const label = (k, sec) => (k === 'section' ? SECTIONS[sec.type].label : SIMPLE.find(([x]) => x === k)[1]);

export function newBlock(kind, o = {}) {
  const b = { id: uid(), ...cleanFields(BLOCK, { kind, name: label(kind, o.sec), ...(START[kind] || {}), ...o }) }; if (kind !== 'section') delete b.sec;
  const [w, h, mw, mh] = kind === 'section' ? [WIDE.has(o.sec.type) ? 24 : 12, 8, 8, 8] : SIZE[kind]; return Object.assign(b, { w: o.w ?? w, h: o.h ?? h, mw: o.mw ?? mw, mh: o.mh ?? mh });
}
// Turns any section into a grid that holds the original as one block, so more blocks can go around or on top of it.
export function wrap(s, rows = 8) {
  if (s.type === 'free') return s; const inner = { ...structuredClone(s), hidden: false };
  return cleanSection({ id: uid(), type: 'free', hidden: s.hidden, style: structuredClone(s.style), rows: 1, gap: 0, guide: true, blocks: [{ ...newBlock('section', { sec: inner, w: 24, h: Math.max(1, Math.min(200, Math.round(rows))) }), mh: 8 }] });
}
// The opposite, for a grid that only holds one section.
export const unwrap = (s) => { const b = s.type === 'free' && s.blocks.length === 1 && s.blocks[0]; return b && b.kind === 'section' ? { ...structuredClone(b.sec), style: structuredClone(s.style), hidden: s.hidden } : null; };
// Adds blocks below the others, or over the middle of a cover.
export function addBlocks(s, list, at) {
  const over = s.blocks.find((b) => b.sec?.type === 'hero'), y = at ?? (over ? over.y + Math.max(0, Math.round(over.h / 2) - 2) : bottom(s.blocks, 'y', 'h')), my = bottom(s.blocks, 'my', 'mh'); const top = Math.min(...list.map((b) => b.y)), mtop = Math.min(...list.map((b) => b.my));
  for (const b of list) { b.y += y - top; b.my += my - mtop; b.ord = -1; if (over && at == null && list.length === 1) b.x = Math.max(0, Math.round((24 - b.w) / 2)); if (s.blocks.some((x) => x.ord >= 0)) b.ord = Math.max(...s.blocks.map((x) => x.ord)) + 1; s.blocks.push(b); } return s;
}
const copyBlock = (b) => ({ ...structuredClone(b), id: uid(), ...(b.sec ? { sec: { ...structuredClone(b.sec), id: uid() } } : {}) });
export const copyBlocks = (l) => l.map(copyBlock);
export const copySection = (s) => ({ ...structuredClone(s), id: uid(), ...(s.blocks ? { blocks: copyBlocks(s.blocks) } : {}) });

export const canSplit = (s) => !!s && !['duo', 'mono'].includes(s.treat) && (['hero', 'text', 'imageText'].includes(s.type) || !!s.heading);
// Splits a section into separate heading, text, image and button blocks. Anything that has to stay whole, such as a form, stays in one block.
export function split(s) {
  const blocks = [], style = structuredClone(s.style); let o = { gap: 12, rows: 8 };
  const put = (kind, x, y, w, h, f) => blocks.push(newBlock(kind, { ...f, x, y, w, h })); const al = style.align;
  const words = (x, y, w, f) => { let at = y; if (s.heading) { const lines = s.heading.split('\n').length, h = f.size === 'xl' ? 4 * lines : f.size === 'l' ? 3 * lines : 2 * lines; put('heading', x, at, w, Math.max(2, h), { words: s.heading, size: f.size, align: f.align }); at += Math.max(2, h); } const t = s.text || s.body; if (t) { const h = Math.max(2, Math.ceil(t.length / (w * 7)) + (t.match(/<p>/g) || []).length); put('text', x, at, w, h, { body: t, size: f.lead || 'm', align: f.align }); at += h; } (s.buttons || []).filter((b) => b.btn).forEach((b, i) => put('button', f.align === 'center' ? Math.max(0, Math.round(x + w / 2 - 2.5 * s.buttons.length + i * 5)) : f.align === 'right' ? x + w - 5 * (s.buttons.length - i) : x + i * 5, at, 5, 2, { btn: b.btn, href: b.href })); return at + 2; };
  if (s.type === 'hero' && s.variant === 'collage') {
    Object.assign(style, { width: 'wide', padTop: 'm', padBottom: 'm' }); words(0, 6, 12, { size: s.size === 'm' ? 'm' : 'l', align: 'left', lead: 'l' }); o = { ...o, rows: 22 };
    s.images.slice(0, 5).forEach((m, i) => { const [x, y, w, h, turn] = [[14, 3, 8, 14, 0], [12, 13, 6, 9, -4], [18, 13, 6, 9, 4], [12, 0, 4, 7, -3], [19, 0, 5, 7, 5]][i]; put('image', x, y, w, h, { media: m.media, turn }); });
  } else if (s.type === 'hero') {
    const p = s.pos || 'bl', align = { l: 'left', c: 'center', r: 'right' }[p[1]], size = s.size === 'fit' ? 'xl' : s.size; Object.assign(style, { width: 'content', padTop: 'm', padBottom: 'm' });
    if (s.variant === 'cover' || s.variant === 'statement') { if (s.variant === 'cover' && s.media) Object.assign(style, { image: s.media, dim: s.overlay, ink: s.treat === 'fade' ? 'theme' : 'light' }); words(align === 'left' ? 0 : align === 'center' ? 3 : 6, 0, 18, { size, align, lead: 'l' }); o = { ...o, rows: 1, fill: Math.max(30, s.height - 12), vpos: { t: 'start', c: 'center', b: 'end' }[p[0]] }; }
    else if (s.variant === 'split') { const l = s.flip ? 13 : 0; words(l, 4, 11, { size: size === 'xl' ? 'l' : size, align: 'left', lead: 'l' }); put('image', s.flip ? -1 : 12, 0, 13, 20, { media: s.media }); }
    else { put('image', -1, 0, 26, 18, { media: s.media }); words(0, 19, 18, { size, align: 'left', lead: 'l' }); }
  } else if (s.type === 'imageText') {
    const w = Math.round((s.split / 100) * 24), right = s.variant !== 'left'; words(right ? 0 : w + 1, 2, 23 - w, { size: 'm', align: al }); put('image', right ? 24 - w : 0, 0, w, Math.max(10, Math.round(w * 1.1)), { media: s.media, crop: { arch: 'arch', circle: 'circle', blob: 'blob' }[s.shape] || 'none' });
  } else if (s.type === 'text') words(al === 'center' ? 3 : al === 'right' ? 6 : 0, 0, 18, { size: s.variant === 'big' ? 'l' : 'm', align: al, lead: s.variant === 'big' ? 'xl' : 'm' });
  else {
    const inner = structuredClone(s); let y = 0; if (s.heading) { const full = style.width === 'full' ? 1 : 0; put('heading', full, 0, 24 - 2 * full, 3, { words: s.heading, size: 'm', align: al }); inner.heading = ''; y = 3; } put('section', 0, y, 24, 8, { sec: inner });
  }
  if (!blocks.length) return wrap(s); let my = 0; blocks.forEach((b, i) => { b.my = my; my += b.mh; b.ord = i; }); /* words first on phones */
  return cleanSection({ id: uid(), type: 'free', hidden: s.hidden, style, ...o, blocks });
}

// Every command that acts on chosen blocks. Returns the ids that should be chosen afterwards.
export function run(s, cmd, ids) {
  const l = s.blocks, on = (b) => ids.includes(b.id), mine = l.filter(on); if (!mine.length) return ids; const x0 = Math.min(...mine.map((b) => b.x)), x1 = Math.max(...mine.map((b) => b.x + b.w)), y0 = Math.min(...mine.map((b) => b.y)), y1 = Math.max(...mine.map((b) => b.y + b.h)), one = mine.length === 1;
  const shift = (f) => mine.forEach((b) => Object.assign(b, f(b)));
  switch (cmd) {
    case 'del': s.blocks = l.filter((b) => !on(b)); if (!s.blocks.length) s.rows = Math.max(8, s.rows); return [];
    case 'dup': { const c = copyBlocks(mine); c.forEach((b) => { b.y += 1; b.x = Math.min(b.x + 1, Math.max(b.x, 24 - b.w)); b.my += b.mh; b.ord = -1; }); if (l.some((b) => b.ord >= 0)) stackOrder(l).forEach((id, i) => { l.find((b) => b.id === id).ord = i; }); c.forEach((b, i) => { if (l.some((x) => x.ord >= 0)) b.ord = l.length + i; }); l.push(...c); return c.map((b) => b.id); }
    case 'front': s.blocks = [...l.filter((b) => !on(b)), ...mine]; return ids;
    case 'back': s.blocks = [...mine, ...l.filter((b) => !on(b))]; return ids;
    case 'fwd': for (let i = l.length - 2; i >= 0; i--) if (on(l[i]) && !on(l[i + 1])) l.splice(i, 2, l[i + 1], l[i]); return ids;
    case 'bwd': for (let i = 1; i < l.length; i++) if (on(l[i]) && !on(l[i - 1])) l.splice(i - 1, 2, l[i], l[i - 1]); return ids;
    case 'up': case 'down': { const o = stackOrder(l), i = o.indexOf(ids[0]), j = i + (cmd === 'up' ? -1 : 1); if (j >= 0 && j < o.length) [o[i], o[j]] = [o[j], o[i]]; o.forEach((id, n) => { l.find((b) => b.id === id).ord = n; }); return ids; }
    // One block lines up with the grid. Several line up with each other.
    case 'left': shift((b) => ({ x: one ? 0 : x0 })); return ids;
    case 'center': shift((b) => ({ x: Math.round(((one ? 24 : x0 + x1) - b.w) / 2) })); return ids;
    case 'right': shift((b) => ({ x: (one ? 24 : x1) - b.w })); return ids;
    case 'top': shift(() => ({ y: one ? 0 : y0 })); return ids;
    case 'middle': shift((b) => ({ y: Math.max(0, Math.round(((one ? Math.max(s.rows, bottom(l, 'y', 'h')) : y0 + y1) - b.h) / 2)) })); return ids;
    case 'bottom': shift((b) => ({ y: Math.max(0, (one ? Math.max(s.rows, bottom(l, 'y', 'h')) : y1) - b.h) })); return ids;
    case 'wide': shift(() => ({ x: 0, w: 24 })); return ids;
    case 'bleed': shift(() => ({ x: -1, w: 26 })); return ids;
    case 'across': { const o = [...mine].sort((a, b) => a.x - b.x), room = x1 - x0 - o.reduce((n, b) => n + b.w, 0); let x = x0; if (room >= 0) o.forEach((b, i) => { b.x = Math.round(x); x += b.w + room / Math.max(1, o.length - 1); }); return ids; }
    default: return ids;
  }
}
