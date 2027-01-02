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
  const [w, h, mw, mh] = kind === 'section' ? [WIDE.has(o.sec.type) ? 24 : 12, 6, 8, 6] : SIZE[kind]; return Object.assign(b, { w: o.w ?? w, h: o.h ?? h, mw: o.mw ?? mw, mh: o.mh ?? mh });
}
// Turns any section into a grid that holds the original as one block, so more blocks can go around or on top of it.
export function wrap(s, rows = 1) {
  if (s.type === 'free') return s; const inner = { ...structuredClone(s), hidden: false };
  /* The same section always gets the same ids, so opening a site twice gives the same page. */ return cleanSection({ id: 'g' + s.id.slice(0, 18), type: 'free', hidden: s.hidden, style: structuredClone(s.style), rows: 1, gap: 0, guide: true, blocks: [{ ...newBlock('section', { sec: inner, w: 24, h: Math.max(1, Math.min(200, Math.round(rows))) }), id: 'b' + s.id.slice(0, 18), mh: 8 }] });
}
// The opposite, for a grid that only holds one section.
export const unwrap = (s) => { const b = s.type === 'free' && s.blocks.length === 1 && s.blocks[0]; return b && b.kind === 'section' ? { ...structuredClone(b.sec), style: { ...structuredClone(s.style), width: b.sec.style.width }, hidden: s.hidden } : null; };
// Adds blocks below the others, or over the middle of a cover.
export function addBlocks(s, list, at) {
  const ty = s.tablet === 'custom' ? Math.max(0, ...s.blocks.map((b) => (b.tw > 0 ? b.ty + b.th : b.y + b.h))) : 0, top0 = Math.min(...list.map((b) => b.y));
  const over = s.blocks.find((b) => b.sec?.type === 'hero'), y = at ?? (over ? over.y + Math.max(0, Math.round(over.h / 2) - 2) : bottom(s.blocks, 'y', 'h')), my = bottom(s.blocks, 'my', 'mh'); const top = Math.min(...list.map((b) => b.y)), mtop = Math.min(...list.map((b) => b.my));
  for (const b of list) { const rel = b.y - top0; b.y += y - top; b.my += my - mtop; b.ord = -1; if (over && at == null && list.length === 1) b.x = Math.max(0, Math.round((24 - b.w) / 2)); if (s.blocks.some((x) => x.ord >= 0)) b.ord = Math.max(...s.blocks.map((x) => x.ord)) + 1; if (s.tablet === 'custom') Object.assign(b, { tx: b.x, ty: ty + rel, tw: b.w, th: b.h }); s.blocks.push(b); } return s;
}
const copyBlock = (b) => ({ ...structuredClone(b), id: uid(), ...(b.sec ? { sec: { ...structuredClone(b.sec), id: uid() } } : {}) });
export const copyBlocks = (l) => { const g = {}; return l.map(copyBlock).map((b) => (b.grp ? { ...b, grp: (g[b.grp] ||= uid()) } : b)); };
export const copySection = (s) => ({ ...structuredClone(s), id: uid(), ...(s.blocks ? { blocks: copyBlocks(s.blocks) } : {}) });

const HEADED = new Set(['gallery', 'projects', 'tiles', 'stats', 'steps', 'services', 'logos', 'audio', 'credits', 'listing', 'video', 'quotes', 'compare', 'menu', 'plans']);
export const canSplit = (s) => !!s && (s.type === 'hero' ? s.size !== 'fit' && !(['split', 'below'].includes(s.variant) && ['mono', 'duo'].includes(s.treat)) : s.type === 'text' ? s.variant !== 'columns' : ['imageText', 'cta'].includes(s.type) ? s.variant !== 'overlap' : HEADED.has(s.type) && !!s.heading);
const UP = { m: 'l', l: 'xl', xl: 'xxl' }, TALL = { s: 1, m: 1.5, l: 2.1, xl: 2.9, xxl: 4 }; // Rows per line of heading
const isBlank = (t) => !t || !t.replace(/<[^>]+>|&nbsp;|\s/g, '');
// Splits a section into separate heading, text, image and button blocks. Anything that has to stay whole, such as a gallery, stays in one block.
export function split(s) {
  const blocks = [], style = structuredClone(s.style), al = style.align; let o = { gap: 12, rows: 4 };
  const put = (kind, x, y, w, h, f) => blocks.push(newBlock(kind, { ...f, x, y, w, h }));
  const words = (x, y, w, f) => {
    let at = y; const t = s.text || s.body, btns = (s.buttons || []).filter((b) => b.btn);
    if (s.heading) { const h = Math.ceil(TALL[f.size] * s.heading.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil((l.length * TALL[f.size]) / (w * 3.1))), 0)); put('heading', x, at, w, h, { words: s.heading, size: f.size, align: f.align }); at += h + 1; }
    if (!isBlank(t)) { const big = { m: 1, l: 1.35, xl: 1.8, xxl: 2.6 }[f.lead || 'm'], tw = f.lead === 'xxl' ? w : Math.min(w, 16), h = Math.max(1, Math.ceil(((t.replace(/<[^>]+>/g, '').length / (tw * 6.2 / big)) + (t.match(/<p>/g) || []).length * 0.6) * big)); put('text', f.align === 'center' ? x + Math.floor((w - tw) / 2) : f.align === 'right' ? x + w - tw : x, at, tw, h, { body: t, size: f.lead || 'm', align: f.align }); at += h + 1; }
    const n = btns.length, wide = Math.min(12, Math.max(5, ...btns.map((b) => Math.ceil(2.4 + b.btn.length * 0.32)))); btns.forEach((b, i) => put('button', f.align === 'center' ? Math.max(0, Math.round(x + w / 2 - (wide / 2) * n + i * wide)) : f.align === 'right' ? x + w - wide * (n - i) : x + i * wide, at, wide, 2, { btn: b.btn, href: b.href, align: f.align })); return at + (n ? 2 : -1);
  };
  if (s.type === 'hero' && s.variant === 'collage') {
    Object.assign(style, { width: 'wide', padTop: 'm', padBottom: 'm' }); words(0, 6, 13, { size: UP[s.size], align: 'left', lead: 'l' }); o = { ...o, rows: 22 };
    s.images.slice(0, 5).forEach((m, i) => { const [x, y, w, h, turn] = [[14, 3, 8, 14, 0], [12, 13, 6, 9, -4], [18, 13, 6, 9, 4], [12, 0, 4, 7, -3], [19, 0, 5, 7, 5]][i]; put('image', x, y, w, h, { media: m.media, turn }); });
  } else if (s.type === 'hero') {
    const p = s.pos || 'bl', align = { l: 'left', c: 'center', r: 'right' }[p[1]], size = UP[s.size]; Object.assign(style, { width: 'content', padTop: 'm', padBottom: 'm' });
    if (s.variant === 'cover' || s.variant === 'statement') { if (s.variant === 'cover' && s.media) Object.assign(style, { image: s.media, mimage: s.mmedia || '', timage: s.tmedia || '', dim: s.overlay, kb: s.zoom, look: s.treat, ink: s.treat === 'fade' ? 'theme' : 'light' }); words(0, 0, 24, { size, align, lead: 'l' }); o = { ...o, rows: 1, fill: Math.max(30, Math.round((s.height - 14) / 5) * 5), vpos: { t: 'start', c: 'center', b: 'end' }[p[0]] }; }
    else if (s.variant === 'split') { const l = s.flip ? 13 : 0; words(l, 4, 11, { size: s.size === 'xl' ? 'l' : s.size, align: 'left', lead: 'l' }); put('image', s.flip ? -1 : 12, 0, 13, 20, { media: s.media, mmedia: s.mmedia || '', tmedia: s.tmedia || '' }); }
    else { put('image', -1, 0, 26, 18, { media: s.media, mmedia: s.mmedia || '', tmedia: s.tmedia || '' }); words(0, 19, 24, { size, align: 'left', lead: 'l' }); }
  } else if (s.type === 'imageText') {
    const w = Math.round((s.split / 100) * 24), right = s.variant !== 'left', h = Math.max(10, Math.round(w * (s.shape === 'circle' ? 1.67 : 1.9))), was = blocks.length; const end = words(right ? 0 : w + 1, 0, 23 - w, { size: 'm', align: al }); const down = s.valign === 'start' ? 0 : s.valign === 'end' ? h - end : Math.round((h - end) / 2); if (down > 0) blocks.slice(was).forEach((b) => { b.y += down; }); put('image', right ? 24 - w : 0, 0, w, h, { media: s.media, crop: { arch: 'arch', circle: 'circle', blob: 'blob' }[s.shape] || 'none' });
  } else if (s.type === 'text' && s.variant === 'aside') { const body = { ...s, heading: '' }; if (s.heading) put('heading', 0, 0, 8, 2, { words: s.heading, size: 'm' }); const b = split({ ...body, variant: 'stacked', style: { ...s.style, align: 'left' } }).blocks; b.forEach((x) => { x.x += 9; x.w = Math.min(15, x.w); blocks.push(x); }); }
  else if (s.type === 'text' || s.type === 'cta') words(al === 'center' ? 2 : al === 'right' ? 4 : 0, 0, 20, { size: s.variant === 'big' ? 'l' : 'm', align: al, lead: s.variant === 'big' ? 'xxl' : 'm' });
  else if (canSplit(s)) {
    const inner = structuredClone(s), full = style.width === 'full' ? 1 : 0, w = 24 - 2 * full, n = s.heading.split('\n').length; let y = Math.ceil(n * 1.5) + 1; put('heading', full, 0, w, y - 1, { words: s.heading, size: 'm', align: al }); inner.heading = '';
    if ('text' in s && !isBlank(s.text)) { put('text', full, y, Math.min(w, 14), 2, { body: s.text, align: al }); y += 3; inner.text = ''; } put('section', 0, y, 24, 2, { sec: inner });
  }
  if (!blocks.length) return wrap(s); let my = 0; blocks.forEach((b, i) => { b.my = my; my += b.mh; b.ord = i; }); /* words first on phones */
  return cleanSection({ id: uid(), type: 'free', hidden: s.hidden, style, ...o, blocks });
}
// What a new section looks like: separate blocks where that works, and one block where it does not.
export const toGrid = (s) => (s.type === 'free' ? s : canSplit(s) ? split(s) : wrap(s));

// Every command that acts on chosen blocks. Returns the ids that should be chosen afterwards.
export function run(s, cmd, ids) {
  const l = s.blocks, on = (b) => ids.includes(b.id), mine = l.filter(on); if (!mine.length) return ids; const x0 = Math.min(...mine.map((b) => b.x)), x1 = Math.max(...mine.map((b) => b.x + b.w)), y0 = Math.min(...mine.map((b) => b.y)), y1 = Math.max(...mine.map((b) => b.y + b.h)), one = mine.length === 1;
  const shift = (f) => mine.forEach((b) => Object.assign(b, f(b)));
  switch (cmd) {
    case 'del': s.blocks = l.filter((b) => !on(b)); if (!s.blocks.length) s.rows = Math.max(8, s.rows); return [];
    case 'dup': { const c = copyBlocks(mine); c.forEach((b) => { b.y += 1; b.x = Math.min(b.x + 1, Math.max(b.x, 24 - b.w)); b.my += b.mh; b.ord = -1; if (b.tw > 0) { b.ty += 1; b.tx = Math.min(b.tx + 1, Math.max(b.tx, 24 - b.tw)); } }); if (l.some((b) => b.ord >= 0)) stackOrder(l).forEach((id, i) => { l.find((b) => b.id === id).ord = i; }); c.forEach((b, i) => { if (l.some((x) => x.ord >= 0)) b.ord = l.length + i; }); l.push(...c); return c.map((b) => b.id); }
    case 'group': { const g = uid(); shift(() => ({ grp: g })); return ids; }
    case 'ungroup': shift(() => ({ grp: '' })); return ids;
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

// Gives a grid its own tablet layout, starting from where every block sits on desktop. Blocks that already have a tablet
// place keep it, so switching back and forth loses nothing.
export function tabletOn(s) {
  if (!s || s.type !== 'free') return s;
  s.tablet = 'custom'; if (!(s.trows > 0)) s.trows = s.rows;
  for (const b of s.blocks) if (!(b.tw > 0)) Object.assign(b, { tx: b.x, ty: b.y, tw: b.w, th: b.h });
  return s;
}
// The commands that move or size blocks act on the tablet layout when they are given in the tablet view. The others (delete,
// duplicate, layers, groups) are the same everywhere.
const PLACE = new Set(['left', 'center', 'right', 'top', 'middle', 'bottom', 'wide', 'bleed', 'across']), K = [['x', 'tx'], ['y', 'ty'], ['w', 'tw'], ['h', 'th']];
export function runOn(s, cmd, ids, tablet) {
  if (!tablet || !PLACE.has(cmd)) return run(s, cmd, ids);
  tabletOn(s); const keep = new Map(s.blocks.map((b) => [b, K.map(([d]) => b[d])])), rows = s.rows;
  for (const b of s.blocks) for (const [d, t] of K) b[d] = b[t];
  s.rows = s.trows; const out = run(s, cmd, ids); s.rows = rows;
  for (const b of s.blocks) { for (const [d, t] of K) b[t] = b[d]; const was = keep.get(b); if (was) K.forEach(([d], i) => { b[d] = was[i]; }); }
  return out;
}

// Small arrangements in the block picker.
const combo = (...l) => { let my = 0; return l.map(([kind, x, y, w, h, f]) => { const b = newBlock(kind, { ...f, x, y, w, h }); b.my = my; my += b.mh; return b; }); };
export const READY = [
  { id: 'intro', label: 'Heading, text and button', draw: [[4, 4, 26, 5], [4, 12, 34, 2, 1], [4, 16, 30, 2, 1], [4, 22, 12, 5]], make: () => combo(['heading', 0, 0, 14, 3, { words: 'New heading', size: 'l' }], ['text', 0, 4, 11, 3, { body: '<p>Say a little more here.</p>' }], ['button', 0, 7, 5, 2, { btn: 'Learn more' }]) },
  { id: 'caption', label: 'Image and caption', draw: [[4, 3, 40, 18, 1], [4, 24, 22, 3]], make: () => combo(['image', 0, 0, 12, 14, {}], ['text', 0, 14, 12, 2, { body: '<p>A caption for the image.</p>', size: 's' }]) },
  { id: 'side', label: 'Image beside text', draw: [[4, 3, 19, 24, 1], [27, 7, 16, 4], [27, 14, 17, 2, 1], [27, 18, 14, 2, 1]], make: () => combo(['image', 0, 0, 11, 16, {}], ['heading', 13, 4, 11, 2, { words: 'New heading', size: 'm' }], ['text', 13, 7, 10, 4, { body: '<p>Write something that goes with the picture.</p>' }]) },
  { id: 'pair', label: 'Overlapping images', draw: [[4, 3, 24, 18, 1], [22, 11, 22, 16]], make: () => combo(['image', 0, 0, 14, 16, {}], ['image', 11, 6, 13, 16, {}]) },
  { id: 'card', label: 'Card', draw: [[8, 3, 32, 24, 1], [13, 8, 16, 4], [13, 15, 22, 2]], make: () => { const l = combo(['shape', 0, 0, 9, 13, { shape: 'rect', tone: 'tint' }], ['heading', 1, 1, 7, 2, { words: 'Card title', size: 's' }], ['text', 1, 3, 7, 4, { body: '<p>Two lines about this.</p>', size: 's' }], ['button', 1, 10, 5, 2, { btn: 'Open' }]); const g = uid(); l.forEach((b) => { b.grp = g; }); return l; } },
  { id: 'three', label: 'Three columns', draw: [[4, 5, 11, 4], [4, 12, 11, 2, 1], [4, 16, 9, 2, 1], [18, 5, 11, 4], [18, 12, 11, 2, 1], [18, 16, 9, 2, 1], [32, 5, 11, 4], [32, 12, 11, 2, 1], [32, 16, 9, 2, 1]], make: () => combo(...[0, 8, 16].flatMap((x, i) => [['heading', x, 0, 7, 2, { words: ['First', 'Second', 'Third'][i], size: 's' }], ['text', x, 2, 7, 4, { body: '<p>A short paragraph.</p>' }]])) }
];
