// Turns a site document into HTML. Used for published pages, the live preview and exports.
import { esc, safeUrl, slugify, uid, isHex, getPath, isTz, allSections, wordsOf, webVideo, WEB_ID } from './util.js';
import { cleanRich, plain } from './sanitize.js';
import { cleanTheme, cleanField, themeCss, readableOn, contrast, scheme, mix } from './theme.js';
import { SECTIONS, cleanSection, cleanFields, clip, devices } from './sections.js';
import { wrap } from './grid.js';
import { COLLECTIONS, GROUPS, itemTop, itemEnd, isLive, accessOf, pathOf, parentOf, usesStore, jsonLd } from './collections.js';
import { cleanLocks } from './locks.js';
import { DEMO } from './demo.js';
import { SOCIAL_ICONS, OUTLINE } from './social-icons.js';

export const MAX_PAGES = 2000; // Pages, posts, products and events together.
const o2 = (...a) => a, tabbed = (tab, l) => l.map((f) => ({ ...f, tab }));
const TONES = [['base', 'Base'], ['tint', 'Tint'], ['inverse', 'Inverse'], ['accent', 'Accent']];
const side = (h) => h.layout === 'side', menuOnly = (h) => h.layout === 'overlay';
// Each field names the tab it belongs to in the editor.
export const HEADER_FIELDS = [
  ...tabbed('Content', [
    { key: 'sub', type: 'text', label: 'Line under the name', max: 120, ph: 'Photographer, Philadelphia' }, { key: 'both', type: 'toggle', label: 'Show the name beside the logo', def: false },
    { key: 'cta', type: 'text', label: 'Button text', hint: 'Empty for no button' }, { key: 'ctaHref', type: 'link', label: 'Button link', when: (h) => !!h.cta }, { key: 'ctaNew', type: 'toggle', label: 'Open in a new tab', def: false, when: (h) => !!h.cta }, { key: 'cta2', type: 'text', label: 'Second button', when: (h) => !!h.cta }, { key: 'cta2Href', type: 'link', label: 'Second button link', when: (h) => !!h.cta && !!h.cta2 }, { key: 'cta2New', type: 'toggle', label: 'Open the second button in a new tab', def: false, when: (h) => !!h.cta && !!h.cta2 },
    { key: 'social', type: 'toggle', label: 'Show social links', def: false }, { key: 'search', type: 'toggle', label: 'Show search', def: false }, { key: 'account', type: 'toggle', label: 'Show a link to member accounts', def: false, server: true }, { key: 'cart', type: 'select', label: 'Cart', options: o2(['icon', 'Icon'], ['word', 'The word Cart']), def: 'icon' }]),
  ...tabbed('Layout', [
    { key: 'layout', type: 'select', label: 'Layout', options: [['left', 'Name left, links right'], ['center', 'Centered, stacked'], ['split', 'Links left, name centered'], ['side', 'Sidebar'], ['float', 'Floating bar'], ['overlay', 'Menu button only']], def: 'left' },
    { key: 'place', type: 'select', label: 'Links sit', options: o2(['right', 'At the right'], ['center', 'In the middle'], ['left', 'Beside the name']), def: 'right', when: (h) => ['left', 'float'].includes(h.layout) },
    { key: 'width', type: 'select', label: 'Width', options: o2(['full', 'Edge to edge'], ['inset', 'Same as the page content']), def: 'full', when: (h) => !side(h) && h.layout !== 'float' },
    { key: 'tall', type: 'select', label: 'Height', options: o2(['auto', 'Standard'], ['s', 'Slim'], ['l', 'Roomy'], ['xl', 'Tall']), def: 'auto', when: (h) => !side(h) },
    { key: 'space', type: 'range', label: 'Space between links', min: 6, max: 80, step: 1, unit: 'px', def: 26 },
    { key: 'sticky', type: 'toggle', label: 'Stay at the top while scrolling', def: false, when: (h) => !side(h) }, { key: 'stick', type: 'select', label: 'While scrolling', options: o2(['always', 'Always in view'], ['back', 'Hide going down, return going up']), def: 'always', when: (h) => h.sticky && !side(h) }, { key: 'shrink', type: 'toggle', label: 'Get smaller while scrolling', def: false, when: (h) => h.sticky && !side(h) },
    { key: 'transparent', type: 'toggle', label: 'Sit on top of the first cover image', hint: 'Applies when a page opens with a cover or a background image', def: true, when: (h) => h.layout === 'float' }]),
  ...tabbed('Style', [
    { key: 'look', type: 'select', view: 'looks', label: 'Background', options: o2(['solid', 'Solid'], ['gradient', 'Gradient'], ['adaptive', 'Adaptive']), def: 'solid', hint: 'Gradient fades into the page. Adaptive has no background and takes its colors from the section underneath.', when: (h) => !side(h) && h.layout !== 'float' },
    { key: 'scheme', type: 'scheme', label: 'Color', options: TONES, def: 'base' }, { key: 'bg', type: 'color', label: 'Custom background', def: '', clear: true, when: (h) => h.look !== 'adaptive' || side(h) || h.layout === 'float' }, { key: 'glass', type: 'toggle', label: 'See-through with blur', def: false, when: (h) => !side(h) && h.layout !== 'float' && h.look === 'solid' }, { key: 'shadow', type: 'toggle', label: 'Shadow', def: false, when: (h) => !side(h) && h.look === 'solid' },
    { key: 'line', type: 'toggle', label: 'Line underneath', def: false }, { key: 'lineW', type: 'range', label: 'Line thickness', min: 1, max: 10, step: 1, unit: 'px', def: 1, when: (h) => h.line },
    { key: 'logoHeight', type: 'range', label: 'Logo height', min: 16, max: 160, step: 2, unit: 'px', def: 36 }, { key: 'nameSize', type: 'range', label: 'Name size', min: 14, max: 64, step: 1, unit: 'px', def: 20 },
    { key: 'sep', type: 'select', label: 'Between links', options: o2(['none', 'Nothing'], ['line', 'Line'], ['slash', 'Slash'], ['dot', 'Dot']), def: 'none', when: (h) => !side(h) && h.layout !== 'overlay' }, { key: 'navFont', type: 'select', label: 'Link font', options: o2(['body', 'Body font'], ['heading', 'Heading font']), def: 'body' }, { key: 'navSize', type: 'range', label: 'Link size', min: 70, max: 160, step: 5, unit: '%', def: 100 }, { key: 'navWeight', type: 'select', label: 'Link weight', options: o2(['inherit', 'Standard'], ['400', 'Regular'], ['500', 'Medium'], ['700', 'Bold']), def: 'inherit' },
    { key: 'navTrack', type: 'range', label: 'Link letter spacing', min: -5, max: 30, step: 1, def: 0 }, { key: 'navCase', type: 'select', label: 'Link case', options: [['none', 'As typed'], ['uppercase', 'Uppercase'], ['lowercase', 'Lowercase']], def: 'none' },
    { key: 'ctaLook', type: 'select', label: 'Button style', options: o2(['theme', 'Same as the site'], ['fill', 'Filled'], ['line', 'Outline'], ['text', 'Text only']), def: 'theme', when: (h) => !!h.cta }]),
  ...tabbed('Hover', [
    { key: 'active', type: 'select', label: 'Links', hint: 'Point at a link in the page to see it', options: o2(['line', 'Underline'], ['draw', 'Underline draws in'], ['mid', 'Underline grows from the middle'], ['both', 'Lines above and below'], ['mark', 'Highlighter'], ['color', 'Change color'], ['fill', 'Fill from below'], ['pill', 'Pill'], ['box', 'Outline'], ['dot', 'Dot underneath'], ['brk', 'Brackets'], ['lift', 'Lift'], ['big', 'Grow'], ['slant', 'Lean'], ['roll', 'Text rolls over'], ['shine', 'Shine'], ['glow', 'Glow'], ['fade', 'Others fade'], ['none', 'No change']), def: 'line' },
    { key: 'hovC', type: 'color', label: 'Effect color', def: '', clear: true, when: (h) => !['line', 'pill', 'lift', 'big', 'slant', 'roll', 'fade', 'none'].includes(h.active) }, { key: 'hovT', type: 'color', label: 'Text color on hover', def: '', clear: true, when: (h) => h.active !== 'shine' },
    { key: 'hovW', type: 'range', label: 'Line thickness', min: 1, max: 8, step: 1, unit: 'px', def: 2, when: (h) => ['draw', 'mid', 'both', 'box'].includes(h.active) }, { key: 'hovMs', type: 'range', label: 'Speed', hint: 'Lower is faster', min: 0, max: 800, step: 50, unit: 'ms', def: 250, when: (h) => !['line', 'none'].includes(h.active) },
    { key: 'cur', type: 'select', label: 'Current page', options: o2(['same', 'Same as hover'], ['color', 'Accent color'], ['bold', 'Bold'], ['none', 'Not marked']), def: 'same' },
    { key: 'brandFx', type: 'select', label: 'Name or logo', options: o2(['none', 'No change'], ['fade', 'Fade'], ['color', 'Accent color'], ['big', 'Grow'], ['tilt', 'Tilt'], ['nudge', 'Slide over'], ['spin', 'Spin once']), def: 'none' },
    { key: 'ctaFx', type: 'select', label: 'Button', options: o2(['theme', 'Same as the site'], ['lift', 'Lift'], ['big', 'Grow'], ['sweep', 'Color sweeps across'], ['arrow', 'Arrow slides in'], ['ring', 'Ring'], ['glow', 'Glow']), def: 'theme', when: (h) => !!h.cta },
    { key: 'dropFx', type: 'select', label: 'Folder menus open', options: o2(['slide', 'Slide down'], ['fade', 'Fade in'], ['grow', 'Grow'], ['flip', 'Flip down'], ['none', 'At once']), def: 'slide', when: (h) => !side(h) && h.layout !== 'overlay' }, { key: 'dropLook', type: 'select', label: 'Folder menu style', options: o2(['card', 'Card'], ['plain', 'Flat'], ['accent', 'Accent color'], ['glass', 'See-through with blur']), def: 'card', when: (h) => !side(h) && h.layout !== 'overlay' },
    { key: 'intro', type: 'select', label: 'When a page opens', hint: 'Choose Preview in the top bar to see it', options: o2(['none', 'Already there'], ['fade', 'Fades in'], ['down', 'Drops in'], ['links', 'Links arrive one by one']), def: 'none' }]),
  ...tabbed('Phones', [
    { key: 'menuFx', type: 'select', label: 'Menu opens', options: o2(['fade', 'Fade in'], ['right', 'From the right'], ['down', 'From the top'], ['circle', 'Spreading circle'], ['rise', 'Links rise one by one']), def: 'fade' },
    { key: 'logoPhone', type: 'media', accept: 'image', label: 'Logo for phones', hint: 'Empty uses the main logo' }, { key: 'logoPhoneHeight', type: 'range', label: 'Logo height on phones', min: 16, max: 120, step: 2, unit: 'px', def: 32 }, { key: 'burger', type: 'select', label: 'Menu button', options: o2(['word', 'The word Menu'], ['icon', 'Lines'], ['both', 'Lines and word']), def: 'icon' }, { key: 'burgerSize', type: 'range', label: 'Menu icon size', hint: '0 sizes it to match the logo', min: 0, max: 48, step: 1, unit: 'px', def: 0, when: (h) => h.burger !== 'word' },
    { key: 'menuAlign', type: 'select', label: 'Open menu', options: o2(['left', 'Left'], ['center', 'Centered']), def: 'left' }, { key: 'menuSize', type: 'select', label: 'Open menu text', options: o2(['m', 'Standard'], ['l', 'Large'], ['xl', 'Huge']), def: 'm' }, { key: 'ctaPhone', type: 'toggle', label: 'Keep the button outside the menu', def: false, when: (h) => !!h.cta }])
];
const rights = (f) => f.rights;
export const FOOTER_FIELDS = [
  ...tabbed('Content', [
    { key: 'logo', type: 'toggle', label: 'Show the logo', def: false }, { key: 'nav', type: 'toggle', label: 'Repeat page links', def: false }, { key: 'navTitle', type: 'text', label: 'Heading for page links', def: 'Pages', when: (f) => f.nav && f.layout === 'columns' }, { key: 'social', type: 'toggle', label: 'Show social links', def: true },
    { key: 'conTitle', type: 'text', label: 'Heading for contact details', def: 'Contact', when: (f) => f.layout === 'columns' }, { key: 'email', type: 'text', label: 'Email' }, { key: 'tel', type: 'text', label: 'Phone' }, { key: 'address', type: 'textarea', label: 'Address', max: 400 }, { key: 'hours', type: 'textarea', label: 'Hours', max: 600, ph: 'Mon to Fri, 9 to 5' },
    { key: 'join', type: 'toggle', label: 'Newsletter signup', def: false, server: true }, { key: 'joinText', type: 'text', label: 'Line above the signup', def: 'Get occasional news by email', when: (f) => f.join, server: true },
    { key: 'links', type: 'items', label: 'Small links', max: 12, title: 'name', fields: [{ key: 'name', type: 'text', label: 'Text', ph: 'Privacy' }, { key: 'href', type: 'link', label: 'Link' }] }, { key: 'top', type: 'toggle', label: 'Back to top link', def: false }, { key: 'credit', type: 'toggle', label: 'Show "Made with Proofsheet"', def: false },
    { key: 'groups', type: 'items', label: 'Link columns', hint: 'Your own groups of links, each with a heading', max: 4, title: 'title', fields: [{ key: 'title', type: 'text', label: 'Heading', ph: 'Services' }, { key: 'links', type: 'items', label: 'Links', max: 12, title: 'name', fields: [{ key: 'name', type: 'text', label: 'Text' }, { key: 'href', type: 'link', label: 'Link' }] }] },
    { key: 'bigText', type: 'text', label: 'Large name text', hint: 'Empty uses the site title', when: (f) => f.layout === 'big' }]),
  // A line crediting whoever designed the site, such as "Website by Blue Eye Visual", with an optional link.
  ...tabbed('Credit', [
    { key: 'dc', type: 'toggle', label: 'Show a designer credit', hint: 'A line in the bottom row, such as "Website by" and the designer\u2019s name', def: false }, { key: 'dcText', type: 'text', label: 'Words before the name', def: 'Website by', when: (f) => f.dc }, { key: 'dcName', type: 'text', label: 'Designer or studio', ph: 'Studio name', when: (f) => f.dc },
    { key: 'dcHref', type: 'link', label: 'Link', when: (f) => f.dc }, { key: 'dcNew', type: 'toggle', label: 'Open the link in a new tab', def: true, when: (f) => f.dc && !!f.dcHref }, { key: 'dcAt', type: 'select', label: 'Place', options: o2(['end', 'End of the bottom row'], ['start', 'Start of the bottom row'], ['own', 'A line of its own under everything']), def: 'end', when: (f) => f.dc }]),
  ...tabbed('Copyright', [
    { key: 'rights', type: 'toggle', label: 'Show a copyright line', def: true }, { key: 'auto', type: 'toggle', label: 'Update the year by itself', hint: 'Changes on January 1. You do not need to publish again.', def: true, when: rights }, { key: 'year', type: 'num', label: 'Year', min: 1900, max: 2200, def: 2026, when: (f) => f.rights && !f.auto },
    { key: 'since', type: 'num', label: 'First year', min: 0, max: 2200, def: 0, hint: 'Shows a range, such as 2019–2026. 0 shows one year.', when: rights }, { key: 'owner', type: 'text', label: 'Owner', hint: 'Empty uses the site title', when: rights }, { key: 'claim', type: 'text', label: 'Text after it', def: 'All rights reserved.', when: rights }]),
  ...tabbed('Layout', [
    { key: 'layout', type: 'select', label: 'Layout', options: [['row', 'One row'], ['columns', 'Columns'], ['center', 'Centered'], ['big', 'Large name'], ['none', 'No footer']], def: 'row' }, { key: 'width', type: 'select', label: 'Width', options: o2(['full', 'Edge to edge'], ['inset', 'Same as the page content']), def: 'full' }, { key: 'pad', type: 'select', label: 'Space above and below', options: o2(['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Extra large']), def: 'm' },
    { key: 'botAlign', type: 'select', label: 'Bottom row', options: o2(['spread', 'Spread across'], ['left', 'Left'], ['center', 'Centered'], ['right', 'Right']), def: 'spread' }, { key: 'mCenter', type: 'toggle', label: 'Center everything on phones', def: false }]),
  ...tabbed('Style', [
    { key: 'scheme', type: 'scheme', label: 'Color', options: TONES, def: 'base' }, { key: 'bg', type: 'color', label: 'Custom background', def: '', clear: true }, { key: 'line', type: 'toggle', label: 'Line above', def: false }, { key: 'rule', type: 'toggle', label: 'Line above the copyright row', def: false }, { key: 'size', type: 'range', label: 'Text size', min: 70, max: 130, step: 5, unit: '%', def: 95 }, { key: 'fg', type: 'color', label: 'Custom text color', def: '', clear: true }, { key: 'link', type: 'color', label: 'Custom link color', def: '', clear: true },
    { key: 'font', type: 'select', label: 'Font', options: o2(['body', 'Body font'], ['heading', 'Heading font']), def: 'body' }, { key: 'caps', type: 'toggle', label: 'Uppercase bottom row', def: false }, { key: 'dim', type: 'toggle', label: 'Softer bottom row', def: false },
    { key: 'sep', type: 'select', label: 'Between small links', options: o2(['space', 'Space'], ['dot', 'Dot'], ['bar', 'Line']), def: 'space' }, { key: 'iconSize', type: 'range', label: 'Social icon size', min: 14, max: 40, step: 1, unit: 'px', def: 20, when: (f) => f.social }, { key: 'logoHeight', type: 'range', label: 'Logo height', min: 16, max: 200, step: 2, unit: 'px', def: 40, when: (f) => f.logo }])
];
export { isLive, accessOf, pathOf };
export const SOCIAL = ['Instagram', 'YouTube', 'Vimeo', 'TikTok', 'Behance', 'LinkedIn', 'Facebook', 'X', 'Threads', 'Bluesky', 'Pinterest', 'SoundCloud', 'Spotify', 'Flickr', 'GitHub', 'IMDb', 'Email', 'Other'];

const str = (v, n) => String(v ?? '').replace(/\u0000/g, '').slice(0, n);
const clean = cleanFields;
const mediaId = (v) => (typeof v === 'string' && (/^(demo:)?[\w-]{1,40}$/.test(v) || WEB_ID.test(v)) ? v : '');

// Accepts anything and returns a complete, well-formed document.
export function cleanDoc(d) {
  d = d && typeof d === 'object' ? d : {};
  const seen = new Set();
  const used = new Set();
  const folders = new Set((Array.isArray(d.pages) ? d.pages : []).filter((p) => p?.kind === 'folder' && typeof p.id === 'string').map((p) => p.id));
  const colls = new Map((Array.isArray(d.pages) ? d.pages : []).filter((p) => p && typeof p.id === 'string' && Object.hasOwn(COLLECTIONS, p.coll) && (p.kind || 'page') === 'page').map((p) => [p.id, p.coll]));
  const day = /^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/;
  const pages = (Array.isArray(d.pages) ? d.pages : []).filter((p) => p?.kind !== 'item' || colls.has(p.parent)).filter((p) => p && typeof p === 'object').slice(0, MAX_PAGES).map((p, i) => {
    let id = str(p.id, 20).replace(/\W/g, '');
    if (!id || seen.has(id)) id = uid();
    seen.add(id);
    const kind = ['link', 'folder', 'item'].includes(p.kind) ? p.kind : 'page'; const item = kind === 'item';
    const folder = kind !== 'folder' && !item && folders.has(p.folder) ? { folder: p.folder } : {};
    const title = str(p.title, 120) || 'Untitled';
    if (kind === 'folder') return { id, kind, title, inNav: true, ...(/^\w{4,20}$/.test(p.lock || '') ? { lock: p.lock } : {}) };
    if (kind === 'link') return { id, kind, title, url: str(p.url, 1000), inNav: p.inNav !== false, ...folder };
    let slug = slugify(p.slug ?? title) || `page-${i + 1}`;
    const sp = item ? p.parent + '/' : ''; // Items only need to be unique inside their collection.
    for (let n = 2, base = slug; used.has(sp + slug) || (!item && /^(media|_ps|account|cart|order|search)$/.test(slug)); n++) slug = `${base}-${n}`;
    used.add(sp + slug);
    const ids = new Set();
    const sections = (Array.isArray(p.sections) ? p.sections : []).slice(0, 100).map((s) => cleanSection(s)).filter(Boolean).map((s) => wrap(s)); // Every section is a block grid. Older ones become a grid that holds the original.
    for (const s of allSections({ sections })) { if (ids.has(s.id)) s.id = uid(); ids.add(s.id); }
    const coll = !item && colls.get(p.id) ? { coll: colls.get(p.id) } : {}; const access = /^(members|\w{4,20})$/.test(p.access || '') && p.access !== 'public' ? { access: p.access } : {};
    const own = item ? { parent: p.parent, status: p.status === 'live' ? 'live' : 'draft', date: day.test(p.date) ? p.date : '2026-01-01T09:00', data: cleanFields(COLLECTIONS[colls.get(p.parent)].fields, p.data) } : {};
    return { id, kind, title, slug, ...folder, ...coll, ...access, ...(/^\w{4,20}$/.test(p.lock || '') && kind !== 'item' ? { lock: p.lock } : {}), ...own, inNav: !item && p.inNav !== false, ...(p.head ? { head: str(p.head, 50000) } : {}), seoTitle: str(p.seoTitle, 200), seoDesc: str(p.seoDesc, 400), seoImage: mediaId(p.seoImage), hideIndex: !!p.hideIndex, hideChrome: !!p.hideChrome, sections };
  });
  if (!pages.some((p) => p.kind === 'page')) pages.unshift({ id: uid(), kind: 'page', title: 'Home', slug: 'home', inNav: true, seoTitle: '', seoDesc: '', seoImage: '', hideIndex: false, hideChrome: false, sections: [] });
  const home = pages.some((p) => p.kind === 'page' && p.id === d.home) ? d.home : pages.find((p) => p.kind === 'page').id;
  return {
    v: 1, title: str(d.title, 120) || 'My portfolio', desc: str(d.desc, 400), lang: /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(d.lang) ? d.lang : 'en',
    logo: mediaId(d.logo), favicon: mediaId(d.favicon), shareImage: mediaId(d.shareImage), noindex: !!d.noindex,
    theme: cleanTheme(d.theme), header: clean(HEADER_FIELDS, d.header), footer: { ...clean(FOOTER_FIELDS, { ...d.footer, rights: d.footer?.rights ?? !/©|&copy;|copyright/i.test(d.footer?.text || '') }), text: cleanRich(d.footer?.text, 4000) },
    social: (Array.isArray(d.social) ? d.social : []).filter((s) => s && typeof s === 'object').slice(0, 20).map((s) => ({ id: str(s.id, 20).replace(/\W/g, '') || uid(), type: SOCIAL.includes(s.type) ? s.type : 'Other', label: str(s.label, 40), url: str(s.url, 500) })),
    tz: isTz(d.tz) ? d.tz : 'UTC', ...Object.fromEntries(Object.entries(GROUPS).map(([k, f]) => [k, cleanFields(f, d[k])])),
    redirects: (Array.isArray(d.redirects) ? d.redirects : []).filter((r) => r && typeof r === 'object').slice(0, 500).map((r) => ({ id: str(r.id, 20).replace(/\W/g, '') || uid(), from: str(r.from, 300), to: str(r.to, 1000), temp: !!r.temp })),
    fonts: (Array.isArray(d.fonts) ? d.fonts : []).filter((f) => f && /^\w{4,40}$/.test(f.media)).slice(0, 12).map((f) => ({ name: str(f.name, 60).replace(/["\\<>;{}]/g, '') || 'Font', media: f.media })), focus: Object.fromEntries(Object.entries(d.focus && typeof d.focus === 'object' ? d.focus : {}).filter(([k, v]) => mediaId(k) && /^\d{1,3} \d{1,3}$/.test(v)).slice(0, 5000)),
    notFound: pages.some((p) => p.kind === 'page' && p.id === d.notFound) ? d.notFound : '',
    locks: cleanLocks(d.locks), lockAll: /^\w{4,20}$/.test(d.lockAll || '') ? d.lockAll : '',
    css: str(d.css, 100000), head: str(d.head, 50000), home, pages
  };
}

const demoMedia = (id, base) => {
  const n = id.slice(5), m = Object.hasOwn(DEMO, n) ? DEMO[n] : null;
  const pick = (w) => m.widths.find((x) => x >= w) || m.widths.at(-1);
  return m && { id, kind: 'image', w: m.w, h: m.h, color: m.color, alt: '', widths: m.widths, src: (w = 1600) => `${base}/_ps/demo/${n}-${pick(w)}.webp` };
};
export function mediaFrom(row, siteId) {
  const base = `/media/${siteId}/${row.id}/`;
  const widths = row.widths || [];
  // `urls` is set by the browser-only version, where files live in IndexedDB rather than on a server.
  const at = (name) => row.urls?.[name] || base + name;
  return { ...row, widths, src: (w = 1600) => at(row.kind === 'image' && widths.length ? `${widths.find((x) => x >= w) || widths.at(-1)}.${row.fmt || 'webp'}` : `file.${row.ext}`) };
}

export function makeCtx({ doc, page, media = {}, siteId = '', edit = false, isStatic = false, allowCode = true, url, appUrl = '', base = '', live, look = false }) {
  const cache = {};
  const pageUrl = url || ((p) => '/' + pathOf(doc, p));
  const c = {
    doc, page, edit, static: isStatic, allowCode, appUrl, base, first: false, live: !!live, ...(live || {}), // `live` carries what only a server knows: stock, comments, totals raised.
    socials: () => socials(c), video: (d) => (d.video || d.media ? SECTIONS.video.render(c, { variant: 'grid', columns: 1, gap: 0, ratio: '16/9', items: [{ url: d.video, media: d.media, poster: d.image, title: '', caption: '' }] }) : ''),
    media(id) { if (!id) return null; return (cache[id] ??= id.startsWith('demo:') ? demoMedia(id, base) : webVideo(id) || ( Object.hasOwn(media, id) ? mediaFrom(media[id], siteId) : null)); },
    img(m, { sizes = '100vw', r = 'auto', alt, eager } = {}) {
      const set = m.widths.length > 1 ? ` srcset="${m.widths.map((w) => `${esc(m.src(w))} ${w}w`).join(', ')}" sizes="${sizes}"` : '';
      const st = [`background-color:${isHex(m.color) ? m.color : 'transparent'}`];
      if (r && r !== 'auto') st.push(`aspect-ratio:${r}`);
      if (doc.focus?.[m.id]) st.push(`object-position:${doc.focus[m.id].replace(/(\d+)/g, '$1%')}`);
      return `<img src="${esc(m.src(1600))}"${set} width="${m.w || 1600}" height="${m.h || 1067}" alt="${esc(m.alt || alt || '')}" style="${st.join(';')}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
    },
    resolve(link) {
      const s = String(link || '');
      let m;
      if ((m = s.match(/^page:(\w+)(#[\w-]+)?$/))) { const p = doc.pages.find((x) => x.id === m[1]); return p ? (p.kind === 'link' ? safeUrl(p.url) : pageUrl(p) + (m[2] || '')) : ''; }
      if ((m = s.match(/^media:([\w-]+)$/))) { const f = c.media(m[1]); return f ? f.src(2560) : ''; }
      return safeUrl(s);
    },
    // newTab: true or false decides for this link (buttons have their own setting); left out, links to other sites open in a new tab.
    href(link, newTab) {
      const u = c.resolve(link);
      const pg = (edit || look) && /^page:(\w+)/.exec(link || '');
      const nt = u && (newTab === undefined ? /^https?:/i.test(u) : !!newTab);
      return `${u ? `href="${esc(u)}"` : edit ? 'href="#"' : ''}${pg ? ` data-page="${pg[1]}"` : ''}${nt ? ' target="_blank" rel="noopener"' : ''}`;
    },
    text(s, key, tag, cls, ph, extra = '') {
      const v = getPath(s, key) || '';
      if (!v && (!edit || !ph)) return '';
      return `<${tag}${cls ? ` class="${cls}"` : ''}${edit ? ` data-e="${esc(key)}" data-ph="${esc(ph || '')}"` : ''}${extra}>${(() => { const l = esc(v).split('\n'); return l.length > 1 && /\bh[12]\b/.test(cls) ? `${l[0]}<br><span class="l2">${l.slice(1).join('<br>')}</span>` : l.join('<br>'); })()}</${tag}>`;
    },
    rich(s, key, cls, ph) {
      const v = getPath(s, key) || '';
      if (!v && (!edit || !ph)) return '';
      const html = v.replace(/<a href="([^"]*)">/g, (x, h) => `<a ${c.href(h.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'"))}>`);
      return `<div class="${cls} rt"${edit ? ` data-r="${esc(key)}" data-ph="${esc(ph || '')}"` : ''}>${html}</div>`;
    }
  };
  return c;
}

export function renderSection(s, c, i) {
  const d = SECTIONS[s.type];
  const st = s.style;
  c.first = i === 0; c.vcol = st.vcol;
  if (s.hidden && !c.edit) return '';
  const inner = d.render(c, s);
  if (!inner && !c.edit) return '';
  const pic = c.media(st.image); let css = '';
  if (st.bg) {
    const t = c.doc.theme;
    const fg = readableOn(st.bg, t.fg, t.bg);
    css = ` style="${scheme(st.bg, fg, contrast(t.accent, st.bg) >= 3 ? t.accent : fg, mix(st.bg, fg, 0.08))}"`;
  }
  const cls = ['s', 's-' + s.type, st.scheme !== 'base' ? 'sc-' + st.scheme : '', 'w-' + st.width, 'al-' + st.align, st.room ? 'pt-' + st.padTop : 'tight', st.room ? 'pb-' + st.padBottom : '', st.line ? 'ln' : '', st.edge !== 'none' ? 'eg eg-' + st.edge : '', pic ? `has-bg ink-${st.ink}${st.still ? ' still' : ''} lk-${st.look}${st.kb && !st.still ? ' bkb' : ''}` : '', st.show !== 'all' ? 'on-' + st.show : '', st.screen ? 'scr scr-' + st.spos : '', s.hidden ? 'is-hidden' : ''].filter(Boolean).join(' ');
  if (st.edge !== 'none') css = css ? css.replace('style="', `style="z-index:${120 - i};`) : ` style="z-index:${120 - i}"`;
  const fx = st.fx && st.fx !== 'none' ? `<div class="fx fx-${st.fx}" aria-hidden="true"><i></i><b></b></div>` : '';
  // data-section-id and the block ids below are fixed for the life of a section or block, so custom CSS can target them.
  return `<section class="${cls}" data-section-id="${esc(s.id)}"${st.anchor ? ` id="${esc(st.anchor)}"` : ''}${c.edit ? ` data-s="${s.id}" data-label="${esc(d.label)}"` : ''}${css}>${pic ? `<div class="bgi">${devices(c, pic, c.media(st.mimage), (x) => (x.kind === 'video' ? clip(c, x) : c.img(x, { r: '', eager: i === 0 })), c.media(st.timage))}${st.dim ? `<i style="opacity:${st.dim / 100}"></i>` : ''}</div>` : ''}${fx}<div class="in">${inner || `<div class="ph"><span>${esc(d.label)}</span></div>`}</div></section>`;
}

const socials = (c) => {
  const l = c.doc.social.filter((s) => s.url).map((s) => {
    const u = s.type === 'Email' && !/^mailto:/i.test(s.url) ? 'mailto:' + s.url : s.url;
    const name = s.label || (s.type === 'Other' ? 'Link' : s.type), out = OUTLINE.has(s.type);
    return `<a class="si" ${c.href(u)} aria-label="${esc(name)}" title="${esc(name)}"><svg viewBox="0 0 24 24" aria-hidden="true" ${out ? 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' : 'fill="currentColor"'}>${SOCIAL_ICONS[s.type] || SOCIAL_ICONS.Other}</svg></a>`;
  }).join('');
  return l ? `<div class="soc">${l}</div>` : '';
};
const ico = (p) => `<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON = { find: ico('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>'), user: ico('<circle cx="12" cy="8.500" r="3.800"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/>'), bag: ico('<path d="M5 8h14l1 12H4zM9 8V6.500a3 3 0 016 0V8"/>') };
const hasCart = (c) => usesStore(c.doc) && (!c.static || !!c.doc.store.email);
// Announcement bar, pop-up and cookie notice. All are plain HTML until extras.js shows them.
const schCls = (s) => (s !== 'base' ? ' sc-' + s : '');
export function renderBar(c) {
  const b = c.doc.bar; if (!b.on || !b.text || c.page?.hideChrome) return '';
  const t = esc(b.text); return `<div class="abar${schCls(b.scheme)}" data-bar="${slugify(b.text).slice(0, 30)}" role="region" aria-label="Announcement"><p>${b.href ? `<a ${c.href(b.href)}>${t}</a>` : t}</p>${b.close ? '<button type="button" aria-label="Close announcement">&times;</button>' : ''}</div>`;
}
export function renderOverlays(c) {
  const p = c.doc.popup, k = c.doc.cookie; let h = '';
  if (p.on && (p.heading || p.text)) { const m = c.media(p.media); h += `<dialog class="pops${schCls(p.scheme)}${m ? ' has-i' : ''}" data-delay="${p.delay}" data-days="${p.days}" data-key="${slugify(p.heading + p.text).slice(0, 30)}" aria-label="${esc(p.heading || 'Announcement')}">${m ? `<div class="im">${c.img(m, { sizes: '400px', r: '' })}</div>` : ''}<div><button type="button" class="px" aria-label="Close">&times;</button>${p.heading ? `<h2 class="h2">${esc(p.heading)}</h2>` : ''}${p.text ? `<p class="pre">${esc(p.text)}</p>` : ''}${p.join && !c.static ? `<form class="cf nl" method="post" action="/_ps/join" data-join="popup" data-done="Thanks. You are on the list."><div class="hp" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div><div class="fd"><label for="ppe">Email</label><input type="email" id="ppe" name="email" required autocomplete="email"></div><div class="fd"><button class="btn">${esc(p.btn || 'Sign up')}</button></div><p class="fmsg" role="status"></p></form>` : p.btn ? `<p><a class="btn" ${c.href(p.href)}>${esc(p.btn)}</a></p>` : ''}</div></dialog>`; }
  if (k.on) h += `<div class="ckn" role="region" aria-label="Cookies" hidden><p>${esc(k.text)}${k.href ? ` <a ${c.href(k.href)}>Read more</a>` : ''}</p><div><button type="button" class="btn" data-ck="yes">Accept</button><button type="button" class="alt2" data-ck="no">Decline</button></div></div>`;
  return h;
}
const EXTRA = new Set(['listing', 'newsletter', 'booking', 'plans', 'donate', 'search', 'calendar', 'countdown', 'tabs', 'archive']);
export const needsExtras = (c, extra) => !!extra || c.doc.bar.on || c.doc.popup.on || c.doc.cookie.on || c.doc.header.search || c.page?.kind === 'item' || hasCart(c) || (c.doc.footer.join && !c.static) || allSections(c.page).some((s) => EXTRA.has(s.type));
// Dropdown links wrap their words in a span, so a link style can draw under or around the words alone.
const navLink = (c, p, top, drop) => `<a ${top ? 'class="nk" ' : ''}${c.href('page:' + p.id)}${p.id === c.page?.id ? ' aria-current="page"' : ''}>${top ? nkText(c, p.title) : drop ? `<span class="dt">${esc(p.title)}</span>` : esc(p.title)}</a>`;
// The rolling effect shows the same words twice, the second time from an attribute so that they are read out once.
const nkText = (c, t) => (c.doc.header.active === 'roll' ? `<span class="rl"><span data-t="${esc(t)}">${esc(t)}</span></span>` : esc(t));
const navLinks = (c, flat) => c.doc.pages.filter((p) => p.inNav && (flat ? p.kind !== 'folder' : !p.folder)).map((p) => {
  if (p.kind !== 'folder') return navLink(c, p, !flat);
  const kids = c.doc.pages.filter((x) => x.folder === p.id && x.inNav);
  // On phones the dropdown opens as its own panel over the menu, with a Back button that only shows there.
  return kids.length ? `<div class="fold"><button type="button" class="nk" aria-expanded="false">${nkText(c, p.title)}<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button><div class="drop">${flat ? '' : `<button type="button" class="dback" hidden><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M8 2 4 6l4 4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg><span>Back</span></button>`}${kids.map((k) => navLink(c, k, false, true)).join('')}</div></div>` : '';
}).filter(Boolean).join(!flat && SEP[c.doc.header.sep] ? `<i class="sp" aria-hidden="true">${SEP[c.doc.header.sep]}</i>` : '');
const SEP = { line: '|', slash: '/', dot: '·' };

const toneOf = (c, bg) => { const t = c.doc.theme, fg = readableOn(bg, t.fg, t.bg); return scheme(bg, fg, contrast(t.accent, bg) >= 3 ? t.accent : fg, mix(bg, fg, 0.08)); };
const burger = { word: '', icon: ' mb-i', both: ' mb-i mb-b' };
export function renderHeader(c) {
  const { doc } = c, h = doc.header;
  if (c.page?.hideChrome) return '';
  const logo = c.media(doc.logo), small = c.media(h.logoPhone);
  const open = c.page?.sections?.find((s) => !s.hidden), lead = open?.type === 'free' && open.blocks.find((b) => b.sec?.type === 'hero' && b.y === 0), first = lead ? { ...lead.sec, style: open.style } : open, back = !!first && !!c.media(first.style.image);
  const tallFx = open?.type === 'free' && open.fill > 0 && open.style.fx !== 'none';
  // Gradient and Adaptive headers float over the top of every page. Adaptive starts in the colors of the first section.
  const flo = h.look !== 'solid' && h.layout !== 'side' && h.layout !== 'float' ? h.look : '';
  // Only the floating bar sits over a cover. A Solid header always keeps its own background; see-through is Adaptive's job.
  const over = h.layout === 'float' && h.transparent && (back || tallFx || (first?.type === 'hero' && ((first.variant === 'cover' && !!c.media(first.media)) || (first.variant === 'statement' && first.style.fx !== 'none'))));
  const plainOver = over && (back ? first.style.ink !== 'light' : tallFx || first.variant === 'statement' || first.treat === 'fade');
  const pic = (m, cls, px) => `<img${cls ? ` class="${cls}"` : ''} src="${esc(m.src(960))}" alt="${esc(m.alt || doc.title)}" style="height:${px}px">`;
  const mark = logo || small ? (small && logo ? pic(logo, 'lg-d', h.logoHeight) + pic(small, 'lg-m', h.logoPhoneHeight) : small ? `<span class="lg-d">${esc(doc.title)}</span>` + pic(small, 'lg-m', h.logoPhoneHeight) : pic(logo, '', h.logoHeight)) : '';
  const name = mark ? mark + (h.both && logo ? `<span>${esc(doc.title)}</span>` : '') : esc(doc.title);
  const brand = `<a class="brand${h.both && logo ? ' both' : ''}" ${c.href('page:' + doc.home)}>${h.sub ? `<span class="bn">${name}</span><small>${esc(h.sub)}</small>` : name}</a>`;
  const links = navLinks(c);
  const soc = h.social ? socials(c) : '';
  const cta = h.cta ? `<a class="btn hcta" ${c.href(h.ctaHref, h.ctaNew)}>${esc(h.cta)}</a>${h.cta2 ? `<a class="btn hcta two" ${c.href(h.cta2Href, h.cta2New)}>${esc(h.cta2)}</a>` : ''}` : '';
  const tools = (cta && h.ctaPhone ? `<a class="btn hcta mob" ${c.href(h.ctaHref, h.ctaNew)}>${esc(h.cta)}</a>` : '') + (h.search ? `<button type="button" data-find aria-label="Search">${ICON.find}</button>` : '') + (h.account && !c.static && doc.members.on ? `<a href="/account" aria-label="Your account">${ICON.user}</a>` : '') + (hasCart(c) ? `<button type="button" data-cart aria-label="Cart">${h.cart === 'word' ? 'Cart' : ICON.bag}<b hidden></b></button>` : '');
  const ad = flo === 'adaptive', dark = ad && back && first.style.ink === 'light';
  const own = (plainOver || (ad && !dark)) && first && first.style.scheme !== 'base' ? ' sc-' + first.style.scheme : '', tone = own || (plainOver || ad || h.scheme === 'base' ? '' : ' sc-' + h.scheme);
  const cls = [`hd hd-${h.layout}`, h.sticky && 'sticky', h.sticky && h.stick === 'back' && 'back', over && 'over', plainOver && 'own', flo && 'flo hg-' + flo, dark && 'ondark', h.line && 'hl', h.width === 'inset' && 'inset', h.tall !== 'auto' && 'ht-' + h.tall, h.place !== 'right' && 'np-' + h.place, h.glass && h.layout !== 'float' && h.layout !== 'side' && 'glass', h.shadow && 'hsh', h.active !== 'line' && 'ha-' + h.active, h.ctaLook !== 'theme' && 'hb-' + h.ctaLook, h.menuAlign === 'center' && 'mc', h.menuSize !== 'm' && 'ms-' + h.menuSize, h.navFont === 'heading' && 'nf', h.cur === 'same' ? 'hcs' : 'hc-' + h.cur, isHex(h.hovT) && 'hvt', h.brandFx !== 'none' && 'bf-' + h.brandFx, h.cta && h.ctaFx !== 'theme' && 'cf-' + h.ctaFx, h.dropFx !== 'slide' && 'df-' + h.dropFx, h.dropLook !== 'card' && 'dl-' + h.dropLook, h.menuFx !== 'fade' && 'mf-' + h.menuFx, h.sticky && h.shrink && h.layout !== 'side' && 'shr', h.intro !== 'none' && !c.edit && 'in-' + h.intro].filter(Boolean).join(' ') + tone;
  // The phone menu icon is sized from the logo the phone shows (or the site name), so the two stay in proportion.
  const markH = small ? h.logoPhoneHeight : logo ? h.logoHeight : Math.round(h.nameSize * 1.6), iconW = h.burgerSize > 0 ? `;--bw:${h.burgerSize}px` : '';
  const vars = `${isHex(h.bg) && !plainOver && !ad ? toneOf(c, h.bg) : ''}--mh:${markH}px${iconW};--nc:${h.navCase};--ns:${h.nameSize}px${h.space !== 26 ? `;--ng:${h.space}px` : ''}${h.navSize !== 100 ? `;--nz:${h.navSize / 100}` : ''}${h.navWeight !== 'inherit' ? `;--nw:${h.navWeight}` : ''}${h.navTrack ? `;--nt:${h.navTrack / 100}em` : ''}${h.lineW !== 1 ? `;--lw:${h.lineW}px` : ''}${isHex(h.hovC) ? `;--vc:${h.hovC};--vt:${readableOn(h.hovC, doc.theme.fg, doc.theme.bg)}` : ''}${isHex(h.hovT) ? `;--vx:${h.hovT}` : ''}${h.hovW !== 2 ? `;--vw:${h.hovW}px` : ''}${h.hovMs !== 250 ? `;--vs:${h.hovMs}ms` : ''}`;
  return `<header class="${cls}" style="${vars}">${brand}${links ? `<button class="mb${burger[h.burger]}" type="button" aria-expanded="false" aria-controls="nav"><span>Menu</span>${h.burger !== 'word' ? '<i class="mbl" aria-hidden="true"></i>' : ''}</button>` : ''}<nav id="nav" aria-label="Main">${links}${soc}${cta}</nav>${tools ? `<div class="tools">${tools}</div>` : ''}</header>`;
}
// The year is right when the page is made. site.js moves it forward after that, so it never needs a new publish.
export function copyright(c, now = Date.now()) {
  const f = c.doc.footer; if (!f.rights) return ''; const y = f.auto ? zonedYear(now, c.doc.tz) : Math.round(f.year), from = f.since > 0 && f.since < y ? Math.round(f.since) : 0;
  const years = `<span${f.auto ? ` data-year="${y}"${f.since > 0 ? ` data-from="${Math.round(f.since)}"` : ''}` : ''}>${from ? `${from}–` : ''}${y}</span>`;
  return `<p class="cpy">© ${years} ${esc(f.owner || c.doc.title)}${f.claim ? `. ${esc(f.claim)}` : ''}</p>`;
}
const zonedYear = (t, tz) => +new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', calendar: 'gregory' }).format(t);
export function renderFooter(c) {
  const f = c.doc.footer, { doc } = c;
  if (f.layout === 'none' || c.page?.hideChrome) return '';
  const logo = f.logo && c.media(doc.logo), cols = f.layout === 'columns';
  const credit = f.credit ? `<p><a href="${esc(c.appUrl || '#')}" rel="noopener" target="_blank">Made with Proofsheet</a></p>` : '';
  // The designer credit: "Website by" plus a name, which links when it has an address.
  const dcl = f.dc && (f.dcName || f.dcText) ? (() => { const u = f.dcHref && c.resolve(f.dcHref), ext = u && f.dcNew; const at = c.href(f.dcHref).replace(/ target="_blank" rel="noopener"/, ''), name = f.dcName ? (u ? `<a ${at}${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(f.dcName)}</a>` : esc(f.dcName)) : ''; return `<p class="fdc">${f.dcText ? esc(f.dcText) + (name ? ' ' : '') : ''}${name}</p>`; })() : '';
  const dcIn = f.dcAt === 'own' ? '' : dcl;
  const mark = logo ? `<a class="flogo" ${c.href('page:' + doc.home)}><img src="${esc(logo.src(960))}" alt="${esc(logo.alt || doc.title)}" style="height:${f.logoHeight}px"></a>` : cols ? `<p class="fname">${esc(doc.title)}</p>` : '';
  const text = f.text ? c.rich(f, 'text', 'ftx', '') : mark || f.rights ? '' : `<p>${esc(doc.title)}</p>`;
  const lines = (t) => esc(t).split('\n').join('<br>'), tel = f.tel.replace(/[^\d+]/g, '');
  const reach = [f.email && `<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`, f.tel && (tel ? `<a href="tel:${tel}">${esc(f.tel)}</a>` : esc(f.tel)), f.address && `<address>${lines(f.address)}</address>`].filter(Boolean).join('<br>');
  const contact = reach && `<div class="fcon">${reach}</div>`, hours = f.hours && `<div class="fcon">${lines(f.hours)}</div>`;
  const nav = f.nav ? `<nav aria-label="Footer">${navLinks(c, true)}</nav>` : '', soc = f.social ? socials(c) : '';
  const groups = f.groups.map((g) => [g.title, g.links.filter((l) => l.name).map((l) => `<a ${c.href(l.href)}>${esc(l.name)}</a>`).join('')]).filter(([t, h]) => h);
  const join = f.join && !c.static ? `<form class="cf nl fjoin" method="post" action="/_ps/join" data-join="footer" data-done="Thanks. You are on the list.">${f.joinText ? `<p>${esc(f.joinText)}</p>` : ''}<div class="hp" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div><div class="fjr"><input type="email" name="email" required autocomplete="email" placeholder="Email" aria-label="Email"><button class="btn">Sign up</button></div><p class="fmsg" role="status"></p></form>` : '';
  const small = f.links.filter((l) => l.name).map((l) => `<a ${c.href(l.href)}>${esc(l.name)}</a>`).join(''), top = f.top ? '<a href="#" data-top>Back to top</a>' : '';
  const low = f.rights || small || top || dcIn ? `<div class="fbot${f.rule ? ' rule' : ''}">${f.dcAt === 'start' ? dcIn : ''}${copyright(c)}${small || top ? `<div class="flk">${small}${top}</div>` : ''}${f.dcAt === 'end' ? dcIn : ''}${credit}</div>` : '';
  const col = (t, h) => (h ? `<div class="fcol">${t ? `<h2 class="h3">${esc(t)}</h2>` : ''}${h}</div>` : '');
  const gcol = groups.map(([t, h]) => col(t, `<nav aria-label="${esc(t || 'Links')}">${h}</nav>`)).join(''), grow = groups.map(([t, h]) => `<div class="fgrp">${t ? `<p class="fgt">${esc(t)}</p>` : ''}<nav aria-label="${esc(t || 'Links')}">${h}</nav></div>`).join('');
  const body = cols ? `<div class="fcols"><div class="fcol fmain">${mark}${text}${soc}${low ? '' : credit}</div>${col(f.navTitle, nav)}${gcol}${col(f.conTitle, contact)}${col('Hours', hours)}${col('', join)}</div>`
    : [mark, text, contact, hours, nav, grow, soc, join, low ? '' : credit].some(Boolean) ? `<div class="frow">${mark}${text}${contact}${hours}${nav}${grow}${soc}${join}${low ? '' : credit}</div>` : '';
  const own = f.dcAt === 'own' && dcl ? `<div class="fown">${dcl}</div>` : '';
  const cls = [`ft ft-${f.layout}`, f.scheme !== 'base' && 'sc-' + f.scheme, f.width === 'inset' && 'inset', f.pad !== 'm' && 'fp-' + f.pad, f.line && 'ftl', f.botAlign !== 'spread' && 'fb-' + f.botAlign, f.mCenter && 'fmc', f.font === 'heading' && 'ffh', f.caps && 'fcaps', f.dim && 'fdim', f.sep !== 'space' && 'fsep-' + f.sep].filter(Boolean).join(' ');
  const st = [isHex(f.bg) && toneOf(c, f.bg), f.size !== 95 && `--fz:${(f.size / 100).toFixed(2)}em`, isHex(f.fg) && `--fg:${f.fg};color:${f.fg}`, isHex(f.link) && `--flink:${f.link}`, f.social && f.iconSize !== 20 && `--sis:${f.iconSize}px`].filter(Boolean).join(';');
  const big = f.bigText || doc.title;
  return `<footer class="${cls}"${st ? ` style="${st}"` : ''}><div class="in">${f.layout === 'big' ? `<p class="fbig" style="--len:${Math.max(4, big.length)}">${esc(big)}</p>` : ''}${body}${low}${own}</div></footer>`;
}

export const bodyClass = (doc) => ['ps', 'hv-' + doc.theme.hover, 'b-' + doc.theme.btnStyle, 'bz-' + doc.theme.btnSize, 'hl-' + doc.theme.headingLook, 'cd-' + doc.theme.card, 'is-' + doc.theme.imgShadow, doc.theme.grain ? 'grain' : '', doc.theme.motion !== 'none' ? 'mo mo-' + doc.theme.motion : '', doc.header.layout === 'side' ? 'has-side' : '', doc.theme.frame ? 'framed' : '', doc.theme.protect ? 'prot' : ''].filter(Boolean).join(' ');
const safeCss = (s) => String(s || '').replace(/<\/?(style|script)/gi, '').replace(/<!--/g, '');

const customFonts = (c) => c.doc.fonts.map((f) => { const m = c.media(f.media); return m ? `@font-face{font-family:"c-${f.media}";src:url("${esc(m.src())}");font-display:swap;font-weight:100 900}` : ''; }).join('');
// Under an announcement bar, a header that sits on the cover image gets a holder, so that it starts below the bar.
const head = (c) => { const b = renderBar(c), h = renderHeader(c); return b + (b && / (over|flo)\b/.test(/class="([^"]*)"/.exec(h)?.[1] || '') ? `<div class="hw">${h}</div>` : h); };
// The loading screen: the logo (or the site name) alone on one of the site's colors, drawn first on the page and taken away
// by site.js once the page has loaded. Never in the editor.
export function loader(c) {
  const t = c.doc.theme; if (!t.loader || c.edit) return '';
  const bg = t[t.loaderBg] || t.bg, m = c.media(t.loaderLogo) || c.media(c.doc.logo), ink = readableOn(bg, t.fg, t.bg);
  const mark = m ? `<img src="${esc(m.src(Math.min(1600, t.loaderSize * 3)))}" alt="" style="width:${t.loaderSize}px">` : `<span class="ldt" style="font-size:${Math.round(t.loaderSize / 3)}px">${esc(c.doc.title)}</span>`;
  return `<div class="ldr ld-${t.loaderAnim} lo-${t.loaderOut}" role="status" aria-label="Loading" data-min="${t.loaderMin}"${t.loaderOnce ? ' data-once' : ''} style="background:${bg};color:${ink}"><div class="ldm">${mark}</div></div>\n`;
}
export function renderParts(c) {
  const item = c.page.kind === 'item', pre = item ? [{ id: 'itop', html: itemTop(c) }] : [], post = item ? [{ id: 'iend', html: itemEnd(c) }].filter((x) => x.html) : [];
  return {
    css: customFonts(c) + themeCss(c.doc.theme, `${c.base}/_ps/fonts`) + '\n' + safeCss(c.doc.css), bodyClass: bodyClass(c.doc), header: head(c),
    sections: [...pre, ...c.page.sections.map((s, i) => ({ id: s.id, html: renderSection(s, c, item ? i + 1 : i) })), ...post], footer: renderFooter(c)
  };
}

export function renderPage(c, { origin = '', path = '/', version = '', title, main, status, extras, search = '/search.json', unlock } = {}) {
  const { doc, page } = c;
  const p = renderParts({ ...c, page: page || { id: '', sections: [] } });
  const t = title || (page ? page.seoTitle || (page.id === doc.home ? doc.title : `${page.title} | ${doc.title}`) : doc.title);
  const desc = page?.seoDesc || page?.data?.excerpt || doc.desc || (page ? plain(wordsOf(page)[0] || '').slice(0, 160) : '');
  const img = c.media(page?.seoImage) || (page?.kind === 'item' && c.media(page.data.image || page.data.images?.[0]?.media)) || c.media(doc.shareImage) || (page ? page.sections.flatMap((s) => [s.style.image, s.media, s.images?.[0]?.media, ...(s.blocks || []).flatMap((b) => [b.media, b.sec?.media, b.sec?.images?.[0]?.media])]).map((id) => c.media(id)).find((m) => m?.kind === 'image') : null);
  const ico = c.media(doc.favicon);
  const abs = (u) => (/^https?:/.test(u) ? u : origin + u);
  const rss = page && (page.coll === 'blog' ? page : page.kind === 'item' && parentOf(doc, page)?.coll === 'blog' && parentOf(doc, page));
  const ex = needsExtras({ ...c, page }, extras); const code = c.allowCode ? doc.head + (page?.head || '') : ''; const held = doc.cookie.on && doc.cookie.gate && code;
  const noindex = doc.noindex || page?.hideIndex || status || !page || unlock;
  return `<!doctype html>
<html lang="${esc(doc.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">\n` : ''}${noindex ? '<meta name="robots" content="noindex">\n' : origin ? `<link rel="canonical" href="${esc(origin + path)}">\n` : ''}<meta property="og:title" content="${esc(t)}">
<meta property="og:type" content="website">
${desc ? `<meta property="og:description" content="${esc(desc)}">\n` : ''}${img ? `<meta property="og:image" content="${esc(abs(img.src(1600)))}">\n<meta name="twitter:card" content="summary_large_image">\n` : ''}${ico ? `<link rel="icon" href="${esc(ico.src(480))}">\n` : ''}<link rel="stylesheet" href="/_ps/site.css${version ? `?v=${version}` : ''}">
${rss && origin ? `<link rel="alternate" type="application/rss+xml" title="${esc(rss.title)}" href="${esc(origin + '/' + rss.slug + '/rss.xml')}">\n` : ''}${status ? '' : jsonLd(c, origin, path)}<style>${p.css}</style>
<script>document.documentElement.classList.add('js')${doc.theme.loader && doc.theme.loaderOnce && !c.edit ? ";try{if(sessionStorage.getItem('ps-ld'))document.documentElement.classList.add('ps-ld')}catch(e){}" : ''}</script>${unlock ? `\n<script>try{var x=JSON.parse(${unlock.stay === 'tab' ? 'sessionStorage' : 'localStorage'}.getItem('ps-lock-${unlock.id}'));if(x&&(!x.u||x.u>Date.now()))document.documentElement.classList.add('ps-opening')}catch(e){}</script>` : ''}
<script src="/_ps/site.js${version ? `?v=${version}` : ''}" defer></script>
${ex ? `<script src="/_ps/extras.js${version ? `?v=${version}` : ''}" defer data-mode="${c.static ? 'static' : 'live'}" data-search="${esc(search)}" data-cur="${esc(doc.store.currency)}" data-lang="${esc(doc.lang)}"${doc.store.note ? ' data-note' : ''}${doc.store.terms ? ` data-terms="${esc(c.resolve(doc.store.terms))}"` : ''}${c.static && doc.store.email ? ` data-email="${esc(doc.store.email)}" data-shop="${esc(doc.title)}"` : ''}></script>` : ''}${held ? '' : code}
</head>
<body class="${p.bodyClass}">
${unlock ? '' : loader(c)}<a class="skip" href="#main">Skip to content</a>
${p.header}
<main id="main">${main ?? p.sections.map((s) => s.html).join('\n')}</main>
${p.footer}
${renderOverlays(c)}${held ? `<template id="held">${code}</template>` : ''}
</body>
</html>`;
}
