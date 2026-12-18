// Turns a site document into HTML. Used for published pages, the live preview and exports.
import { esc, safeUrl, slugify, uid, isHex, getPath, isTz } from './util.js';
import { cleanRich, plain } from './sanitize.js';
import { cleanTheme, cleanField, themeCss, readableOn, contrast, scheme, mix } from './theme.js';
import { SECTIONS, cleanSection, cleanFields } from './sections.js';
import { COLLECTIONS, GROUPS, itemTop, itemEnd, isLive, accessOf, pathOf, parentOf, usesStore, jsonLd } from './collections.js';
import { DEMO } from './demo.js';

export const MAX_PAGES = 2000; // Pages, posts, products and events together.
export const HEADER_FIELDS = [
  { key: 'layout', type: 'select', label: 'Layout', options: [['left', 'Name left, links right'], ['center', 'Centered, stacked'], ['split', 'Links left, name centered'], ['side', 'Sidebar'], ['float', 'Floating bar'], ['overlay', 'Menu button only']], def: 'left' },
  { key: 'sticky', type: 'toggle', label: 'Stay at the top while scrolling', def: false },
  { key: 'transparent', type: 'toggle', label: 'Sit on top of the first cover image', hint: 'Applies when a page opens with a cover', def: true },
  { key: 'navCase', type: 'select', label: 'Link case', options: [['none', 'As typed'], ['uppercase', 'Uppercase'], ['lowercase', 'Lowercase']], def: 'none' },
  { key: 'logoHeight', type: 'range', label: 'Logo height', min: 16, max: 160, step: 2, unit: 'px', def: 36 },
  { key: 'nameSize', type: 'range', label: 'Name size', min: 14, max: 64, step: 1, unit: 'px', def: 20 },
  { key: 'social', type: 'toggle', label: 'Show social links', def: false },
  { key: 'line', type: 'toggle', label: 'Line underneath', def: false },
  { key: 'cta', type: 'text', label: 'Button text', hint: 'Empty for no button' }, { key: 'ctaHref', type: 'link', label: 'Button link', when: (h) => !!h.cta },
  { key: 'search', type: 'toggle', label: 'Show search', def: false }, { key: 'account', type: 'toggle', label: 'Show a link to member accounts', def: false, server: true }
];
export const FOOTER_FIELDS = [
  { key: 'layout', type: 'select', label: 'Layout', options: [['row', 'One row'], ['center', 'Centered'], ['big', 'Large name'], ['none', 'No footer']], def: 'row' },
  { key: 'scheme', type: 'scheme', label: 'Color', options: [['base', 'Base'], ['tint', 'Tint'], ['inverse', 'Inverse'], ['accent', 'Accent']], def: 'base' },
  { key: 'nav', type: 'toggle', label: 'Repeat page links', def: false },
  { key: 'social', type: 'toggle', label: 'Show social links', def: true },
  { key: 'credit', type: 'toggle', label: 'Show "Made with Proofsheet"', def: false }
];
export { isLive, accessOf, pathOf };
export const SOCIAL = ['Instagram', 'YouTube', 'Vimeo', 'TikTok', 'Behance', 'LinkedIn', 'Facebook', 'X', 'Threads', 'Bluesky', 'Pinterest', 'SoundCloud', 'Spotify', 'Flickr', 'GitHub', 'IMDb', 'Email', 'Other'];

const str = (v, n) => String(v ?? '').replace(/\u0000/g, '').slice(0, n);
const clean = cleanFields;
const mediaId = (v) => (typeof v === 'string' && /^(demo:)?[\w-]{1,40}$/.test(v) ? v : '');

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
    if (kind === 'folder') return { id, kind, title, inNav: true };
    if (kind === 'link') return { id, kind, title, url: str(p.url, 1000), inNav: p.inNav !== false, ...folder };
    let slug = slugify(p.slug ?? title) || `page-${i + 1}`;
    const sp = item ? p.parent + '/' : ''; // Items only need to be unique inside their collection.
    for (let n = 2, base = slug; used.has(sp + slug) || (!item && /^(media|_ps|account|cart|order|search)$/.test(slug)); n++) slug = `${base}-${n}`;
    used.add(sp + slug);
    const ids = new Set();
    const sections = (Array.isArray(p.sections) ? p.sections : []).slice(0, 100).map(cleanSection).filter(Boolean);
    for (const s of sections) { if (ids.has(s.id)) s.id = uid(); ids.add(s.id); }
    const coll = !item && colls.get(p.id) ? { coll: colls.get(p.id) } : {}; const access = /^(members|\w{4,20})$/.test(p.access || '') && p.access !== 'public' ? { access: p.access } : {};
    const own = item ? { parent: p.parent, status: p.status === 'live' ? 'live' : 'draft', date: day.test(p.date) ? p.date : '2026-01-01T09:00', data: cleanFields(COLLECTIONS[colls.get(p.parent)].fields, p.data) } : {};
    return { id, kind, title, slug, ...folder, ...coll, ...access, ...own, inNav: !item && p.inNav !== false, ...(p.head ? { head: str(p.head, 50000) } : {}), seoTitle: str(p.seoTitle, 200), seoDesc: str(p.seoDesc, 400), seoImage: mediaId(p.seoImage), hideIndex: !!p.hideIndex, hideChrome: !!p.hideChrome, sections };
  });
  if (!pages.some((p) => p.kind === 'page')) pages.unshift({ id: uid(), kind: 'page', title: 'Home', slug: 'home', inNav: true, seoTitle: '', seoDesc: '', seoImage: '', hideIndex: false, hideChrome: false, sections: [] });
  const home = pages.some((p) => p.kind === 'page' && p.id === d.home) ? d.home : pages.find((p) => p.kind === 'page').id;
  return {
    v: 1, title: str(d.title, 120) || 'My portfolio', desc: str(d.desc, 400), lang: /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(d.lang) ? d.lang : 'en',
    logo: mediaId(d.logo), favicon: mediaId(d.favicon), shareImage: mediaId(d.shareImage), noindex: !!d.noindex,
    theme: cleanTheme(d.theme), header: clean(HEADER_FIELDS, d.header), footer: { ...clean(FOOTER_FIELDS, d.footer), text: cleanRich(d.footer?.text, 4000) },
    social: (Array.isArray(d.social) ? d.social : []).filter((s) => s && typeof s === 'object').slice(0, 20).map((s) => ({ id: str(s.id, 20).replace(/\W/g, '') || uid(), type: SOCIAL.includes(s.type) ? s.type : 'Other', label: str(s.label, 40), url: str(s.url, 500) })),
    tz: isTz(d.tz) ? d.tz : 'UTC', ...Object.fromEntries(Object.entries(GROUPS).map(([k, f]) => [k, cleanFields(f, d[k])])),
    redirects: (Array.isArray(d.redirects) ? d.redirects : []).filter((r) => r && typeof r === 'object').slice(0, 500).map((r) => ({ id: str(r.id, 20).replace(/\W/g, '') || uid(), from: str(r.from, 300), to: str(r.to, 1000), temp: !!r.temp })),
    fonts: (Array.isArray(d.fonts) ? d.fonts : []).filter((f) => f && /^\w{4,40}$/.test(f.media)).slice(0, 12).map((f) => ({ name: str(f.name, 60).replace(/["\\<>;{}]/g, '') || 'Font', media: f.media })), focus: Object.fromEntries(Object.entries(d.focus && typeof d.focus === 'object' ? d.focus : {}).filter(([k, v]) => mediaId(k) && /^\d{1,3} \d{1,3}$/.test(v)).slice(0, 5000)),
    notFound: pages.some((p) => p.kind === 'page' && p.id === d.notFound) ? d.notFound : '',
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

export function makeCtx({ doc, page, media = {}, siteId = '', edit = false, isStatic = false, allowCode = true, url, appUrl = '', base = '', live }) {
  const cache = {};
  const pageUrl = url || ((p) => '/' + pathOf(doc, p));
  const c = {
    doc, page, edit, static: isStatic, allowCode, appUrl, base, first: false, live: !!live, ...(live || {}), // `live` carries what only a server knows: stock, comments, totals raised.
    socials: () => socials(c), video: (d) => (d.video || d.media ? SECTIONS.video.render(c, { variant: 'grid', columns: 1, gap: 0, ratio: '16/9', items: [{ url: d.video, media: d.media, poster: d.image, title: '', caption: '' }] }) : ''),
    media(id) { if (!id) return null; return (cache[id] ??= id.startsWith('demo:') ? demoMedia(id, base) : Object.hasOwn(media, id) ? mediaFrom(media[id], siteId) : null); },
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
    href(link) {
      const u = c.resolve(link);
      const pg = edit && /^page:(\w+)/.exec(link || '');
      return `${u ? `href="${esc(u)}"` : edit ? 'href="#"' : ''}${pg ? ` data-page="${pg[1]}"` : ''}${/^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : ''}`;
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
  c.first = i === 0;
  if (s.hidden && !c.edit) return '';
  const inner = d.render(c, s);
  if (!inner && !c.edit) return '';
  let css = '';
  if (st.bg) {
    const t = c.doc.theme;
    const fg = readableOn(st.bg, t.fg, t.bg);
    css = ` style="${scheme(st.bg, fg, contrast(t.accent, st.bg) >= 3 ? t.accent : fg, mix(st.bg, fg, 0.08))}"`;
  }
  const cls = ['s', 's-' + s.type, st.scheme !== 'base' ? 'sc-' + st.scheme : '', 'w-' + st.width, 'al-' + st.align, 'pt-' + st.padTop, 'pb-' + st.padBottom, st.line ? 'ln' : '', st.edge !== 'none' ? 'eg eg-' + st.edge : '', st.show !== 'all' ? 'on-' + st.show : '', s.hidden ? 'is-hidden' : ''].filter(Boolean).join(' ');
  if (st.edge !== 'none') css = css ? css.replace('style="', `style="z-index:${120 - i};`) : ` style="z-index:${120 - i}"`;
  const fx = st.fx && st.fx !== 'none' ? `<div class="fx fx-${st.fx}" aria-hidden="true"><i></i><b></b></div>` : '';
  return `<section class="${cls}"${st.anchor ? ` id="${esc(st.anchor)}"` : ''}${c.edit ? ` data-s="${s.id}" data-label="${esc(d.label)}"` : ''}${css}>${fx}<div class="in">${inner || `<div class="ph"><span>${esc(d.label)}</span></div>`}</div></section>`;
}

const socials = (c) => {
  const l = c.doc.social.filter((s) => s.url).map((s) => {
    const u = s.type === 'Email' && !/^mailto:/i.test(s.url) ? 'mailto:' + s.url : s.url;
    return `<a ${c.href(u)}>${esc(s.label || s.type)}</a>`;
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
export const needsExtras = (c, extra) => !!extra || c.doc.bar.on || c.doc.popup.on || c.doc.cookie.on || c.doc.header.search || c.page?.kind === 'item' || hasCart(c) || !!c.page?.sections?.some((s) => EXTRA.has(s.type));
const navLink = (c, p) => `<a ${c.href('page:' + p.id)}${p.id === c.page?.id ? ' aria-current="page"' : ''}>${esc(p.title)}</a>`;
const navLinks = (c, flat) => c.doc.pages.filter((p) => p.inNav && (flat ? p.kind !== 'folder' : !p.folder)).map((p) => {
  if (p.kind !== 'folder') return navLink(c, p);
  const kids = c.doc.pages.filter((x) => x.folder === p.id && x.inNav);
  return kids.length ? `<div class="fold"><button type="button" aria-expanded="false">${esc(p.title)}<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button><div class="drop">${kids.map((k) => navLink(c, k)).join('')}</div></div>` : '';
}).join('');

export function renderHeader(c) {
  const { doc } = c, h = doc.header;
  if (c.page?.hideChrome) return '';
  const logo = c.media(doc.logo);
  const first = c.page?.sections?.find((s) => !s.hidden);
  const over = h.transparent && h.layout !== 'side' && first?.type === 'hero' && ((first.variant === 'cover' && !!c.media(first.media)) || (first.variant === 'statement' && first.style.fx !== 'none'));
  const plainOver = over && (first.variant === 'statement' || first.treat === 'fade');
  const brand = `<a class="brand" ${c.href('page:' + doc.home)}>${logo ? `<img src="${esc(logo.src(960))}" alt="${esc(logo.alt || doc.title)}" style="height:${h.logoHeight}px">` : esc(doc.title)}</a>`;
  const links = navLinks(c);
  const soc = h.social ? socials(c) : '';
  const tools = (h.search ? `<button type="button" data-find aria-label="Search">${ICON.find}</button>` : '') + (h.account && !c.static && doc.members.on ? `<a href="/account" aria-label="Your account">${ICON.user}</a>` : '') + (hasCart(c) ? `<button type="button" data-cart aria-label="Cart">${ICON.bag}<b hidden></b></button>` : '');
  return `<header class="hd hd-${h.layout}${h.sticky ? ' sticky' : ''}${over ? ' over' : ''}${plainOver ? ` own${first.style.scheme !== 'base' ? ' sc-' + first.style.scheme : ''}` : ''}${h.line ? ' hl' : ''}" style="--nc:${h.navCase};--ns:${h.nameSize}px">${brand}${links ? `<button class="mb" type="button" aria-expanded="false" aria-controls="nav"><span>Menu</span></button>` : ''}<nav id="nav" aria-label="Main">${links}${soc}${h.cta ? `<a class="btn hcta" ${c.href(h.ctaHref)}>${esc(h.cta)}</a>` : ''}</nav>${tools ? `<div class="tools">${tools}</div>` : ''}</header>`;
}
export function renderFooter(c) {
  const f = c.doc.footer;
  if (f.layout === 'none' || c.page?.hideChrome) return '';
  return `<footer class="ft ft-${f.layout}${f.scheme !== 'base' ? ' sc-' + f.scheme : ''}"><div class="in">${f.layout === 'big' ? `<p class="fbig" style="--len:${Math.max(4, c.doc.title.length)}">${esc(c.doc.title)}</p>` : ''}<div class="frow">${f.text ? c.rich(f, 'text', 'ftx', '') : `<p>${esc(c.doc.title)}</p>`}${f.nav ? `<nav aria-label="Footer">${navLinks(c, true)}</nav>` : ''}${f.social ? socials(c) : ''}${f.credit ? `<p><a href="${esc(c.appUrl || '#')}" rel="noopener" target="_blank">Made with Proofsheet</a></p>` : ''}</div></div></footer>`;
}

export const bodyClass = (doc) => ['ps', 'hv-' + doc.theme.hover, 'b-' + doc.theme.btnStyle, 'bz-' + doc.theme.btnSize, 'hl-' + doc.theme.headingLook, 'cd-' + doc.theme.card, 'is-' + doc.theme.imgShadow, doc.theme.grain ? 'grain' : '', doc.theme.motion !== 'none' ? 'mo mo-' + doc.theme.motion : '', doc.header.layout === 'side' ? 'has-side' : '', doc.theme.frame ? 'framed' : '', doc.theme.protect ? 'prot' : ''].filter(Boolean).join(' ');
const safeCss = (s) => String(s || '').replace(/<\/?(style|script)/gi, '').replace(/<!--/g, '');

const customFonts = (c) => c.doc.fonts.map((f) => { const m = c.media(f.media); return m ? `@font-face{font-family:"c-${f.media}";src:url("${esc(m.src())}");font-display:swap;font-weight:100 900}` : ''; }).join('');
export function renderParts(c) {
  const item = c.page.kind === 'item', pre = item ? [{ id: 'itop', html: itemTop(c) }] : [], post = item ? [{ id: 'iend', html: itemEnd(c) }].filter((x) => x.html) : [];
  return {
    css: customFonts(c) + themeCss(c.doc.theme, `${c.base}/_ps/fonts`) + '\n' + safeCss(c.doc.css), bodyClass: bodyClass(c.doc), header: renderBar(c) + renderHeader(c),
    sections: [...pre, ...c.page.sections.map((s, i) => ({ id: s.id, html: renderSection(s, c, item ? i + 1 : i) })), ...post], footer: renderFooter(c)
  };
}

export function renderPage(c, { origin = '', path = '/', version = '', title, main, status, extras, search = '/search.json' } = {}) {
  const { doc, page } = c;
  const p = renderParts({ ...c, page: page || { id: '', sections: [] } });
  const t = title || (page ? page.seoTitle || (page.id === doc.home ? doc.title : `${page.title} | ${doc.title}`) : doc.title);
  const desc = page?.seoDesc || page?.data?.excerpt || doc.desc || (page ? plain(page.sections.flatMap((s) => [s.text, s.body]).find(Boolean) || '').slice(0, 160) : '');
  const img = c.media(page?.seoImage) || (page?.kind === 'item' && c.media(page.data.image || page.data.images?.[0]?.media)) || c.media(doc.shareImage) || (page ? page.sections.map((s) => c.media(s.media) || c.media(s.images?.[0]?.media)).find((m) => m?.kind === 'image') : null);
  const ico = c.media(doc.favicon);
  const abs = (u) => (/^https?:/.test(u) ? u : origin + u);
  const rss = page && (page.coll === 'blog' ? page : page.kind === 'item' && parentOf(doc, page)?.coll === 'blog' && parentOf(doc, page));
  const ex = needsExtras({ ...c, page }, extras); const code = c.allowCode ? doc.head + (page?.head || '') : ''; const held = doc.cookie.on && doc.cookie.gate && code;
  const noindex = doc.noindex || page?.hideIndex || status || !page;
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
<script>document.documentElement.classList.add('js')</script>
<script src="/_ps/site.js${version ? `?v=${version}` : ''}" defer></script>
${ex ? `<script src="/_ps/extras.js${version ? `?v=${version}` : ''}" defer data-mode="${c.static ? 'static' : 'live'}" data-search="${esc(search)}" data-cur="${esc(doc.store.currency)}" data-lang="${esc(doc.lang)}"${doc.store.note ? ' data-note' : ''}${doc.store.terms ? ` data-terms="${esc(c.resolve(doc.store.terms))}"` : ''}${c.static && doc.store.email ? ` data-email="${esc(doc.store.email)}" data-shop="${esc(doc.title)}"` : ''}></script>` : ''}${held ? '' : code}
</head>
<body class="${p.bodyClass}">
<a class="skip" href="#main">Skip to content</a>
${p.header}
<main id="main">${main ?? p.sections.map((s) => s.html).join('\n')}</main>
${p.footer}
${renderOverlays(c)}${held ? `<template id="held">${code}</template>` : ''}
</body>
</html>`;
}
