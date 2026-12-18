import { clamp, isHex } from './util.js';
import { FONTS, fontById, fontStack, fontFaces } from './fonts.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) => '#' + a.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v * (1 - t) + y[i] * t)); };
const lum = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const readableOn = (bg, ...c) => [...c, '#ffffff', '#111111'].find((x) => contrast(x, bg) >= 4.5) || (lum(bg) > 0.3 ? '#111111' : '#ffffff');

export const PALETTES = [
  { name: 'Gallery', bg: '#ffffff', fg: '#16181a', accent: '#16181a', tint: '#f1f2f2' },
  { name: 'Blackout', bg: '#000000', fg: '#f2f2f2', accent: '#ffffff', tint: '#161616' },
  { name: 'Plaster', bg: '#eceae6', fg: '#2a2825', accent: '#7c3f2c', tint: '#dedbd4' },
  { name: 'Cyanotype', bg: '#12325c', fg: '#e9f1f7', accent: '#f2d8a7', tint: '#1b406f' },
  { name: 'Overcast', bg: '#e4e9ec', fg: '#22323c', accent: '#2d5d7b', tint: '#d5dde1' },
  { name: 'Safelight', bg: '#2a0b0c', fg: '#f7ded7', accent: '#ff6a55', tint: '#3b1213' },
  { name: 'Lichen', bg: '#eef1e6', fg: '#26301f', accent: '#55702f', tint: '#dfe5d1' },
  { name: 'Tungsten', bg: '#fff4de', fg: '#3b2a14', accent: '#b4530a', tint: '#fbe6bd' },
  { name: 'Slate', bg: '#262c33', fg: '#e6e9ec', accent: '#9fc3d9', tint: '#323a43' },
  { name: 'Lilac', bg: '#eeeaf6', fg: '#2c2342', accent: '#6a3fc0', tint: '#dfd7ef' },
  { name: 'Marigold', bg: '#f6c445', fg: '#231a05', accent: '#231a05', tint: '#ecb52b' },
  { name: 'Pine', bg: '#12291f', fg: '#e5eee4', accent: '#c6dd8c', tint: '#1b392c' }
];
export const FONT_PAIRS = [
  { name: 'Clean', heading: 'inter', body: 'inter', headingWeight: 600, tracking: -2 },
  { name: 'Editorial', heading: 'instrument-serif', body: 'instrument-sans', headingWeight: 400, tracking: -1 },
  { name: 'Studio', heading: 'space-grotesk', body: 'work-sans', headingWeight: 500, tracking: -3 },
  { name: 'Fashion', heading: 'bodoni-moda', body: 'jost', headingWeight: 400, tracking: -1 },
  { name: 'Wide', heading: 'syne', body: 'dm-sans', headingWeight: 700, tracking: -2 },
  { name: 'Poster', heading: 'big-shoulders', body: 'karla', headingWeight: 800, tracking: 0 },
  { name: 'Classic', heading: 'eb-garamond', body: 'eb-garamond', headingWeight: 400, tracking: -1 },
  { name: 'Soft', heading: 'fraunces', body: 'dm-sans', headingWeight: 400, tracking: -2 },
  { name: 'Technical', heading: 'jetbrains-mono', body: 'jetbrains-mono', headingWeight: 500, tracking: -4 },
  { name: 'Loud', heading: 'unbounded', body: 'outfit', headingWeight: 600, tracking: -3 },
  { name: 'Literary', heading: 'newsreader', body: 'source-serif-4', headingWeight: 400, tracking: -2 },
  { name: 'Film title', heading: 'oswald', body: 'lora', headingWeight: 500, tracking: 0 }
];

export const THEME_FIELDS = [
  { group: 'Colors', fields: [
    { key: 'bg', type: 'color', label: 'Background', def: '#ffffff' },
    { key: 'fg', type: 'color', label: 'Text', def: '#16181a' },
    { key: 'accent', type: 'color', label: 'Accent', def: '#16181a' },
    { key: 'tint', type: 'color', label: 'Tinted sections', def: '#f1f2f2' }] },
  { group: 'Type', fields: [
    { key: 'heading', type: 'font', label: 'Headings', def: 'inter' },
    { key: 'body', type: 'font', label: 'Body', def: 'inter' },
    { key: 'headingWeight', type: 'range', label: 'Heading weight', min: 100, max: 900, step: 50, def: 600 },
    { key: 'headingScale', type: 'range', label: 'Heading size', min: 60, max: 180, step: 5, unit: '%', def: 100 },
    { key: 'tracking', type: 'range', label: 'Heading letter spacing', min: -8, max: 20, step: 1, def: -2 },
    { key: 'headingCase', type: 'select', label: 'Heading case', options: [['none', 'As typed'], ['uppercase', 'Uppercase'], ['lowercase', 'Lowercase']], def: 'none' },
    { key: 'bodySize', type: 'range', label: 'Body size', min: 14, max: 22, step: 1, unit: 'px', def: 17 },
    { key: 'lineHeight', type: 'range', label: 'Body line height', min: 130, max: 200, step: 5, unit: '%', def: 160 }] },
  { group: 'Layout', fields: [
    { key: 'pageWidth', type: 'range', label: 'Content width', min: 880, max: 1800, step: 20, unit: 'px', def: 1280 },
    { key: 'gutter', type: 'range', label: 'Side margin', min: 12, max: 96, step: 4, unit: 'px', def: 40 },
    { key: 'spacing', type: 'range', label: 'Space between sections', min: 40, max: 200, step: 5, unit: '%', def: 100 },
    { key: 'frame', type: 'range', label: 'Frame around the page', min: 0, max: 40, step: 2, unit: 'px', def: 0 }] },
  { group: 'Images', fields: [
    { key: 'radius', type: 'range', label: 'Corner radius', min: 0, max: 40, step: 1, unit: 'px', def: 0 },
    { key: 'hover', type: 'select', label: 'On hover', options: [['none', 'Nothing'], ['zoom', 'Zoom in'], ['dim', 'Dim'], ['lift', 'Brighten'], ['color', 'Black and white to color']], def: 'none' },
    { key: 'protect', type: 'toggle', label: 'Discourage saving images', hint: 'Blocks right-click and drag on images. A determined visitor can still save them.', def: false }] },
  { group: 'Buttons', fields: [
    { key: 'btnStyle', type: 'select', label: 'Style', options: [['solid', 'Solid'], ['outline', 'Outline'], ['text', 'Underlined text']], def: 'solid' },
    { key: 'btnRadius', type: 'range', label: 'Corner radius', min: 0, max: 40, step: 1, unit: 'px', def: 0 },
    { key: 'btnSize', type: 'select', label: 'Size', options: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], def: 'm' }] },
  { group: 'Motion', fields: [
    { key: 'motion', type: 'select', label: 'As sections scroll in', options: [['none', 'Nothing'], ['fade', 'Fade'], ['rise', 'Rise'], ['wipe', 'Wipe images']], def: 'none' }] }
];
export const ALL_THEME_FIELDS = THEME_FIELDS.flatMap((g) => g.fields);

export function cleanField(f, v) {
  switch (f.type) {
    case 'color': return isHex(v) ? v.toLowerCase() : f.def ?? '';
    case 'font': return FONTS.some((x) => x.id === v) ? v : f.def;
    case 'range': return v == null || !Number.isFinite(+v) ? f.def : clamp(v, f.min, f.max);
    case 'toggle': return v == null ? !!f.def : !!v;
    case 'select': return f.options.some(([o]) => o === v) ? v : f.def ?? f.options[0][0];
    default: return v;
  }
}
export const cleanTheme = (t = {}) => Object.fromEntries(ALL_THEME_FIELDS.map((f) => [f.key, cleanField(f, t?.[f.key])]));

export const scheme = (bg, fg, accent, tint) => {
  const line = mix(bg, fg, 0.18);
  let muted = mix(bg, fg, 0.62);
  if (contrast(muted, bg) < 4.5) muted = mix(bg, fg, 0.8);
  return `--bg:${bg};--fg:${fg};--accent:${accent};--on-accent:${readableOn(accent, bg)};--link:${contrast(accent, bg) >= 3 ? accent : fg};--muted:${muted};--line:${line};--tint:${tint};`;
};

export function themeCss(t, fontBase) {
  const w = fontById(t.heading).w;
  const hw = clamp(t.headingWeight, w[0], w[1]);
  return `${fontFaces([t.heading, t.body], fontBase)}
:root{${scheme(t.bg, t.fg, t.accent, t.tint)}--font-h:${fontStack(t.heading)};--font-b:${fontStack(t.body)};--hw:${hw};--hs:${t.headingScale / 100};--ht:${t.tracking / 100}em;--hc:${t.headingCase};--fs:${t.bodySize}px;--lh:${t.lineHeight / 100};--pw:${t.pageWidth}px;--gut:${t.gutter}px;--sp:${t.spacing / 100};--frame:${t.frame}px;--rad:${t.radius}px;--brad:${t.btnRadius}px;}
.sc-tint{${scheme(t.tint, readableOn(t.tint, t.fg, t.bg), t.accent, mix(t.tint, t.fg, 0.08))}}
.sc-inverse{${scheme(t.fg, readableOn(t.fg, t.bg), contrast(t.accent, t.fg) >= 3 ? t.accent : t.bg, mix(t.fg, t.bg, 0.1))}}
.sc-accent{${scheme(t.accent, readableOn(t.accent, t.bg, t.fg), readableOn(t.accent, t.bg, t.fg), mix(t.accent, t.bg, 0.12))}}`;
}
