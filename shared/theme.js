import { clamp, isHex } from './util.js';
import { FONTS, fontById, fontStack, fontFaces } from './fonts.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) => '#' + a.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v * (1 - t) + y[i] * t)); };
const lum = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const readableOn = (bg, ...c) => [...c, '#ffffff', '#111111'].find((x) => contrast(x, bg) >= 4.5) || (lum(bg) > 0.3 ? '#111111' : '#ffffff');

export const PALETTES = [
  { name: 'Gallery', bg: '#ffffff', fg: '#16181a', accent: '#16181a', accent2: '#8a9aa3', tint: '#f1f2f2' },
  { name: 'Blackout', bg: '#000000', fg: '#f2f2f2', accent: '#ffffff', accent2: '#8a8a8a', tint: '#161616' },
  { name: 'Plaster', bg: '#eceae6', fg: '#2a2825', accent: '#7c3f2c', accent2: '#c9a27c', tint: '#dedbd4' },
  { name: 'Cyanotype', bg: '#12325c', fg: '#e9f1f7', accent: '#f2d8a7', accent2: '#7fb6e6', tint: '#1b406f' },
  { name: 'Overcast', bg: '#e4e9ec', fg: '#22323c', accent: '#2d5d7b', accent2: '#8fb4c9', tint: '#d5dde1' },
  { name: 'Safelight', bg: '#2a0b0c', fg: '#f7ded7', accent: '#ff6a55', accent2: '#ffb199', tint: '#3b1213' },
  { name: 'Lichen', bg: '#eef1e6', fg: '#26301f', accent: '#55702f', accent2: '#c3cf7a', tint: '#dfe5d1' },
  { name: 'Tungsten', bg: '#fff4de', fg: '#3b2a14', accent: '#b4530a', accent2: '#ffc25e', tint: '#fbe6bd' },
  { name: 'Slate', bg: '#262c33', fg: '#e6e9ec', accent: '#9fc3d9', accent2: '#5f7f95', tint: '#323a43' },
  { name: 'Lilac', bg: '#eeeaf6', fg: '#2c2342', accent: '#6a3fc0', accent2: '#f08ab8', tint: '#dfd7ef' },
  { name: 'Marigold', bg: '#f6c445', fg: '#231a05', accent: '#231a05', accent2: '#e8442e', tint: '#ecb52b' },
  { name: 'Pine', bg: '#12291f', fg: '#e5eee4', accent: '#c6dd8c', accent2: '#5fae86', tint: '#1b392c' },
  { name: 'Encore', bg: '#03071a', fg: '#f3f8ff', accent: '#6fc3f7', accent2: '#e0246a', tint: '#ffffff' },
  { name: 'Sunrise', bg: '#ffffff', fg: '#1c0f2b', accent: '#ff4a2b', accent2: '#ffb454', tint: '#fff0e8' },
  { name: 'Afterhours', bg: '#0a0410', fg: '#fdeffb', accent: '#ff2d8e', accent2: '#4a5cff', tint: '#1b0a26' },
  { name: 'Two ink', bg: '#f6f3fb', fg: '#24309b', accent: '#ff4f6d', accent2: '#24309b', tint: '#ffd9de' },
  { name: 'Chrome', bg: '#dfe2ef', fg: '#15132c', accent: '#4b3df0', accent2: '#ff9d7a', tint: '#cfd3e8' },
  { name: 'Asphalt', bg: '#131519', fg: '#f7f5f0', accent: '#ff5a1f', accent2: '#ffc400', tint: '#22262d' },
  { name: 'Velvet', bg: '#3a0a1e', fg: '#fbe6dc', accent: '#f2a98c', accent2: '#8f1d43', tint: '#4d1029' },
  { name: 'Saturday', bg: '#ffd23f', fg: '#1b2a6b', accent: '#ff5a5f', accent2: '#3ec1f3', tint: '#fff6d8' },
  { name: 'Bone and blood', bg: '#e9e4d8', fg: '#15110f', accent: '#a8141b', accent2: '#15110f', tint: '#d9d2c2' },
  { name: 'Pool', bg: '#b8dcff', fg: '#0b0b0b', accent: '#ff4d24', accent2: '#ffe14d', tint: '#ffffff' }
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
  { name: 'Film title', heading: 'oswald', body: 'lora', headingWeight: 500, tracking: 0 },
  { name: 'Marquee lights', heading: 'righteous', body: 'comfortaa', headingWeight: 400, tracking: -1 },
  { name: 'Tight', heading: 'plus-jakarta-sans', body: 'nunito', headingWeight: 800, tracking: -5 },
  { name: 'Headliner', heading: 'anton', body: 'rubik', headingWeight: 400, tracking: -1 },
  { name: 'Slab', heading: 'dela-gothic-one', body: 'space-grotesk', headingWeight: 400, tracking: -4 },
  { name: 'Plush', heading: 'caprasimo', body: 'karla', headingWeight: 400, tracking: -2 },
  { name: 'Machine', heading: 'michroma', body: 'sora', headingWeight: 400, tracking: -4 },
  { name: 'Blackletter', heading: 'pirata-one', body: 'eb-garamond', headingWeight: 400, tracking: 0 },
  { name: 'Bubble', heading: 'fredoka', body: 'nunito', headingWeight: 600, tracking: -2 }
];

export const THEME_FIELDS = [
  { group: 'Colors', fields: [
    { key: 'bg', type: 'color', label: 'Background', def: '#ffffff' },
    { key: 'fg', type: 'color', label: 'Text', def: '#16181a' },
    { key: 'accent', type: 'color', label: 'Accent', def: '#16181a' },
    { key: 'accent2', type: 'color', label: 'Second accent', hint: 'Used by glows, tiles and duotones', def: '#5b8def' },
    { key: 'tint', type: 'color', label: 'Tinted sections', def: '#f1f2f2' }] },
  { group: 'Type', fields: [
    { key: 'heading', type: 'font', label: 'Headings', def: 'inter' },
    { key: 'body', type: 'font', label: 'Body', def: 'inter' },
    { key: 'headingWeight', type: 'range', label: 'Heading weight', min: 100, max: 900, step: 50, def: 600 },
    { key: 'headingScale', type: 'range', label: 'Heading size', min: 60, max: 180, step: 5, unit: '%', def: 100 },
    { key: 'tracking', type: 'range', label: 'Heading letter spacing', min: -8, max: 20, step: 1, def: -2 },
    { key: 'headingCase', type: 'select', label: 'Heading case', options: [['none', 'As typed'], ['uppercase', 'Uppercase'], ['lowercase', 'Lowercase']], def: 'none' },
    { key: 'headingLook', type: 'select', label: 'Heading look', options: [['solid', 'Solid'], ['twotone', 'Second line faded'], ['outline', 'Second line outlined'], ['shadow', 'Hard shadow']], def: 'solid' },
    { key: 'bodySize', type: 'range', label: 'Body size', min: 14, max: 22, step: 1, unit: 'px', def: 17 },
    { key: 'lineHeight', type: 'range', label: 'Body line height', min: 130, max: 200, step: 5, unit: '%', def: 160 }] },
  { group: 'Layout', fields: [
    { key: 'pageWidth', type: 'range', label: 'Content width', min: 880, max: 1800, step: 20, unit: 'px', def: 1280 },
    { key: 'gutter', type: 'range', label: 'Side margin', min: 12, max: 96, step: 4, unit: 'px', def: 40 },
    { key: 'spacing', type: 'range', label: 'Space between sections', min: 40, max: 200, step: 5, unit: '%', def: 100 },
    { key: 'card', type: 'select', label: 'Cards', hint: 'Services, testimonials, steps and numbers', options: [['none', 'Plain'], ['fill', 'Filled'], ['outline', 'Outlined'], ['hard', 'Hard shadow']], def: 'none' },
    { key: 'grain', type: 'toggle', label: 'Film grain', def: false },
    { key: 'frame', type: 'range', label: 'Frame around the page', min: 0, max: 40, step: 2, unit: 'px', def: 0 }] },
  { group: 'Images', fields: [
    { key: 'radius', type: 'range', label: 'Corner radius', min: 0, max: 40, step: 1, unit: 'px', def: 0 },
    { key: 'hover', type: 'select', label: 'On hover', options: [['none', 'Nothing'], ['zoom', 'Zoom in'], ['dim', 'Dim'], ['color', 'Black and white to color'], ['tilt', 'Tilt']], def: 'none' },
    { key: 'imgShadow', type: 'select', label: 'Shadow', options: [['none', 'None'], ['soft', 'Soft'], ['hard', 'Hard']], def: 'none' },
    { key: 'protect', type: 'toggle', label: 'Discourage saving images', hint: 'Blocks right-click and drag on images. A determined visitor can still save them.', def: false }] },
  { group: 'Buttons', fields: [
    { key: 'btnStyle', type: 'select', label: 'Style', options: [['solid', 'Solid'], ['outline', 'Outline'], ['text', 'Underlined text'], ['hard', 'Hard shadow']], def: 'solid' },
    { key: 'btnCase', type: 'select', label: 'Letters', options: [['none', 'As typed'], ['uppercase', 'Uppercase'], ['lowercase', 'Lowercase']], def: 'none' },
    { key: 'btnRadius', type: 'range', label: 'Corner radius', min: 0, max: 40, step: 1, unit: 'px', def: 0 },
    { key: 'btnSize', type: 'select', label: 'Size', options: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], def: 'm' }] },
  // A loading screen: the logo alone on one of the site's colors while a page loads.
  { group: 'Loading', fields: [
    { key: 'loader', type: 'toggle', label: 'Show a loading screen', hint: 'Your logo on one of your colors while the page loads', def: false },
    { key: 'loaderLogo', type: 'media', label: 'Logo', accept: 'image', hint: 'Empty uses the site logo, or the site name if there is none', when: (t) => t.loader },
    { key: 'loaderBg', type: 'select', label: 'Background', options: [['bg', 'Background color'], ['fg', 'Text color'], ['accent', 'Accent'], ['accent2', 'Second accent'], ['tint', 'Tint']], def: 'bg', when: (t) => t.loader },
    { key: 'loaderAnim', type: 'select', label: 'Logo animation', options: [['pulse', 'Pulse'], ['breathe', 'Fade in and out'], ['spin', 'Spin'], ['bounce', 'Bounce'], ['flip', 'Flip'], ['wipe', 'Wipe in'], ['rise', 'Rise in'], ['zoom', 'Zoom in'], ['none', 'Still']], def: 'pulse', when: (t) => t.loader },
    { key: 'loaderOut', type: 'select', label: 'Leaves by', options: [['fade', 'Fading away'], ['up', 'Sliding up'], ['zoom', 'Zooming through'], ['wipe', 'Wiping away']], def: 'fade', when: (t) => t.loader },
    { key: 'loaderSize', type: 'range', label: 'Logo size', min: 32, max: 320, step: 4, unit: 'px', def: 120, when: (t) => t.loader },
    { key: 'loaderMin', type: 'range', label: 'Show for at least', min: 0, max: 3000, step: 100, unit: 'ms', def: 800, when: (t) => t.loader },
    { key: 'loaderOnce', type: 'toggle', label: 'Only on the first page of a visit', def: true, when: (t) => t.loader }]},
  { group: 'Motion', fields: [
    { key: 'motion', type: 'select', label: 'As sections scroll in', options: [['none', 'Nothing'], ['fade', 'Fade'], ['rise', 'Rise'], ['wipe', 'Wipe images'], ['pop', 'Pop'], ['slide', 'Slide in']], def: 'none' }] }
];
export const ALL_THEME_FIELDS = THEME_FIELDS.flatMap((g) => g.fields);

export function cleanField(f, v) {
  switch (f.type) {
    case 'color': return isHex(v) ? v.toLowerCase() : f.def ?? '';
    case 'font': return FONTS.some((x) => x.id === v) || /^c:\w{4,40}$/.test(v || '') ? v : f.def;
    case 'range': return v == null || !Number.isFinite(+v) ? f.def : clamp(v, f.min, f.max);
    case 'toggle': return v == null ? !!f.def : !!v;
    case 'media': return typeof v === 'string' && /^(demo:)?[\w-]{1,40}$/.test(v) ? v : '';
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
:root{${scheme(t.bg, t.fg, t.accent, t.tint)}--font-h:${fontStack(t.heading)};--font-b:${fontStack(t.body)};--hw:${hw};--hs:${t.headingScale / 100};--ht:${t.tracking / 100}em;--hc:${t.headingCase};--fs:${t.bodySize}px;--lh:${t.lineHeight / 100};--pw:${t.pageWidth}px;--gut:${t.gutter}px;--sp:${t.spacing / 100};--frame:${t.frame}px;--rad:${t.radius}px;--brad:${t.btnRadius}px;--a1:${t.accent};--a2:${t.accent2};--on-a1:${readableOn(t.accent, t.bg)};--on-a2:${readableOn(t.accent2, t.bg, t.fg)};--bc:${t.btnCase};--pg:${t.bg};--tx:${t.fg};--lite:${lum(t.bg) < lum(t.fg) ? t.fg : t.bg};--deep:${lum(t.bg) < lum(t.fg) ? t.bg : t.fg};}
.sc-tint{${scheme(t.tint, readableOn(t.tint, t.fg, t.bg), t.accent, mix(t.tint, t.fg, 0.08))}}
.sc-inverse{${scheme(t.fg, readableOn(t.fg, t.bg), contrast(t.accent, t.fg) >= 3 ? t.accent : t.bg, mix(t.fg, t.bg, 0.1))}}
.sc-accent{${scheme(t.accent, readableOn(t.accent, t.bg, t.fg), readableOn(t.accent, t.bg, t.fg), mix(t.accent, t.bg, 0.12))}}`;
}
