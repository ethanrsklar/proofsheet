// Turns a site document into HTML. Used for published pages, the live preview and exports.
import { esc, safeUrl, slugify, uid, isHex, getPath } from './util.js';
import { cleanRich, plain } from './sanitize.js';
import { cleanTheme, cleanField, themeCss, readableOn, contrast, scheme, mix } from './theme.js';
import { SECTIONS, cleanSection } from './sections.js';
import { DEMO } from './demo.js';

export const MAX_PAGES = 200;
export const HEADER_FIELDS = [
  { key: 'layout', type: 'select', label: 'Layout', options: [['left', 'Name left, links right'], ['center', 'Centered, stacked'], ['split', 'Links left, name centered'], ['side', 'Sidebar'], ['float', 'Floating bar'], ['overlay', 'Menu button only']], def: 'left' },
  { key: 'sticky', type: 'toggle', label: 'Stay at the top while scrolling', def: false },
  { key: 'transparent', type: 'toggle', label: 'Sit on top of the first cover image', hint: 'Applies when a page opens with a cover', def: true },
  { key: 'navCase', type: 'select', label: 'Link case', options: [['none', 'As typed'], ['uppercase', 'Uppercase'], ['lowercase', 'Lowercase']], def: 'none' },
  { key: 'logoHeight', type: 'range', label: 'Logo height', min: 16, max: 160, step: 2, unit: 'px', def: 36 },
  { key: 'nameSize', type: 'range', label: 'Name size', min: 14, max: 64, step: 1, unit: 'px', def: 20 },
  { key: 'social', type: 'toggle', label: 'Show social links', def: false },
  { key: 'line', type: 'toggle', label: 'Line underneath', def: false }
];
export const FOOTER_FIELDS = [
  { key: 'layout', type: 'select', label: 'Layout', options: [['row', 'One row'], ['center', 'Centered'], ['big', 'Large name'], ['none', 'No footer']], def: 'row' },
  { key: 'scheme', type: 'scheme', label: 'Color', options: [['base', 'Base'], ['tint', 'Tint'], ['inverse', 'Inverse'], ['accent', 'Accent']], def: 'base' },
  { key: 'nav', type: 'toggle', label: 'Repeat page links', def: false },
  { key: 'social', type: 'toggle', label: 'Show social links', def: true },
  { key: 'credit', type: 'toggle', label: 'Show "Made with Proofsheet"', def: false }
];
export const SOCIAL = ['Instagram', 'YouTube', 'Vimeo', 'TikTok', 'Behance', 'LinkedIn', 'Facebook', 'X', 'Threads', 'Bluesky', 'Pinterest', 'SoundCloud', 'Spotify', 'Flickr', 'GitHub', 'IMDb', 'Email', 'Other'];

const str = (v, n) => String(v ?? '').replace(/\u0000/g, '').slice(0, n);
const clean = (fields, o) => Object.fromEntries(fields.map((f) => [f.key, cleanField(f.type === 'scheme' ? { ...f, type: 'select' } : f, o?.[f.key])]));
const mediaId = (v) => (typeof v === 'string' && /^(demo:)?[\w-]{1,40}$/.test(v) ? v : '');

// Accepts anything and returns a complete, well-formed document.
export function cleanDoc(d) {
  d = d && typeof d === 'object' ? d : {};
  const seen = new Set();
  const used = new Set();
  const folders = new Set((Array.isArray(d.pages) ? d.pages : []).filter((p) => p?.kind === 'folder' && typeof p.id === 'string').map((p) => p.id));
  const pages = (Array.isArray(d.pages) ? d.pages : []).filter((p) => p && typeof p === 'object').slice(0, MAX_PAGES).map((p, i) => {
    let id = str(p.id, 20).replace(/\W/g, '');
    if (!id || seen.has(id)) id = uid();
    seen.add(id);
    const kind = p.kind === 'link' || p.kind === 'folder' ? p.kind : 'page';
    const folder = kind !== 'folder' && folders.has(p.folder) ? { folder: p.folder } : {};
    const title = str(p.title, 120) || 'Untitled';
    if (kind === 'folder') return { id, kind, title, inNav: true };
    if (kind === 'link') return { id, kind, title, url: str(p.url, 1000), inNav: p.inNav !== false, ...folder };
    let slug = slugify(p.slug ?? title) || `page-${i + 1}`;
    for (let n = 2, base = slug; used.has(slug); n++) slug = `${base}-${n}`;
    used.add(slug);
    const ids = new Set();
    const sections = (Array.isArray(p.sections) ? p.sections : []).slice(0, 100).map(cleanSection).filter(Boolean);
    for (const s of sections) { if (ids.has(s.id)) s.id = uid(); ids.add(s.id); }
    return { id, kind, title, slug, ...folder, inNav: p.inNav !== false, seoTitle: str(p.seoTitle, 200), seoDesc: str(p.seoDesc, 400), seoImage: mediaId(p.seoImage), hideIndex: !!p.hideIndex, hideChrome: !!p.hideChrome, sections };
  });
  if (!pages.some((p) => p.kind === 'page')) pages.unshift({ id: uid(), kind: 'page', title: 'Home', slug: 'home', inNav: true, seoTitle: '', seoDesc: '', seoImage: '', hideIndex: false, hideChrome: false, sections: [] });
  const home = pages.some((p) => p.kind === 'page' && p.id === d.home) ? d.home : pages.find((p) => p.kind === 'page').id;
  return {
    v: 1, title: str(d.title, 120) || 'My portfolio', desc: str(d.desc, 400), lang: /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(d.lang) ? d.lang : 'en',
    logo: mediaId(d.logo), favicon: mediaId(d.favicon), shareImage: mediaId(d.shareImage), noindex: !!d.noindex,
    theme: cleanTheme(d.theme), header: clean(HEADER_FIELDS, d.header), footer: { ...clean(FOOTER_FIELDS, d.footer), text: cleanRich(d.footer?.text, 4000) },
    social: (Array.isArray(d.social) ? d.social : []).filter((s) => s && typeof s === 'object').slice(0, 20).map((s) => ({ id: str(s.id, 20).replace(/\W/g, '') || uid(), type: SOCIAL.includes(s.type) ? s.type : 'Other', label: str(s.label, 40), url: str(s.url, 500) })),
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

export function makeCtx({ doc, page, media = {}, siteId = '', edit = false, isStatic = false, allowCode = true, url, appUrl = '', base = '' }) {
  const cache = {};
  const pageUrl = url || ((p) => (p.id === doc.home ? '/' : '/' + p.slug));
  const c = {
    doc, page, edit, static: isStatic, allowCode, appUrl, base, first: false,
    media(id) { if (!id) return null; return (cache[id] ??= id.startsWith('demo:') ? demoMedia(id, base) : Object.hasOwn(media, id) ? mediaFrom(media[id], siteId) : null); },
    img(m, { sizes = '100vw', r = 'auto', alt, eager } = {}) {
      const set = m.widths.length > 1 ? ` srcset="${m.widths.map((w) => `${esc(m.src(w))} ${w}w`).join(', ')}" sizes="${sizes}"` : '';
      const st = [`background-color:${isHex(m.color) ? m.color : 'transparent'}`];
      if (r && r !== 'auto') st.push(`aspect-ratio:${r}`);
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
      const v = s[key] || '';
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
  return `<header class="hd hd-${h.layout}${h.sticky ? ' sticky' : ''}${over ? ' over' : ''}${plainOver ? ` own${first.style.scheme !== 'base' ? ' sc-' + first.style.scheme : ''}` : ''}${h.line ? ' hl' : ''}" style="--nc:${h.navCase};--ns:${h.nameSize}px">${brand}${links ? `<button class="mb" type="button" aria-expanded="false" aria-controls="nav"><span>Menu</span></button>` : ''}<nav id="nav" aria-label="Main">${links}${soc}</nav></header>`;
}
export function renderFooter(c) {
  const f = c.doc.footer;
  if (f.layout === 'none' || c.page?.hideChrome) return '';
  return `<footer class="ft ft-${f.layout}${f.scheme !== 'base' ? ' sc-' + f.scheme : ''}"><div class="in">${f.layout === 'big' ? `<p class="fbig" style="--len:${Math.max(4, c.doc.title.length)}">${esc(c.doc.title)}</p>` : ''}<div class="frow">${f.text ? c.rich(f, 'text', 'ftx', '') : `<p>${esc(c.doc.title)}</p>`}${f.nav ? `<nav aria-label="Footer">${navLinks(c, true)}</nav>` : ''}${f.social ? socials(c) : ''}${f.credit ? `<p><a href="${esc(c.appUrl || '#')}" rel="noopener" target="_blank">Made with Proofsheet</a></p>` : ''}</div></div></footer>`;
}

export const bodyClass = (doc) => ['ps', 'hv-' + doc.theme.hover, 'b-' + doc.theme.btnStyle, 'bz-' + doc.theme.btnSize, 'hl-' + doc.theme.headingLook, 'cd-' + doc.theme.card, 'is-' + doc.theme.imgShadow, doc.theme.grain ? 'grain' : '', doc.theme.motion !== 'none' ? 'mo mo-' + doc.theme.motion : '', doc.header.layout === 'side' ? 'has-side' : '', doc.theme.frame ? 'framed' : '', doc.theme.protect ? 'prot' : ''].filter(Boolean).join(' ');
const safeCss = (s) => String(s || '').replace(/<\/?(style|script)/gi, '').replace(/<!--/g, '');

export function renderParts(c) {
  return {
    css: themeCss(c.doc.theme, `${c.base}/_ps/fonts`) + '\n' + safeCss(c.doc.css), bodyClass: bodyClass(c.doc), header: renderHeader(c),
    sections: c.page.sections.map((s, i) => ({ id: s.id, html: renderSection(s, c, i) })), footer: renderFooter(c)
  };
}

export function renderPage(c, { origin = '', path = '/', version = '', title, main, status } = {}) {
  const { doc, page } = c;
  const p = renderParts({ ...c, page: page || { id: '', sections: [] } });
  const t = title || (page ? page.seoTitle || (page.id === doc.home ? doc.title : `${page.title} | ${doc.title}`) : doc.title);
  const desc = page?.seoDesc || doc.desc || (page ? plain(page.sections.flatMap((s) => [s.text, s.body]).find(Boolean) || '').slice(0, 160) : '');
  const img = c.media(page?.seoImage) || c.media(doc.shareImage) || (page ? page.sections.map((s) => c.media(s.media) || c.media(s.images?.[0]?.media)).find((m) => m?.kind === 'image') : null);
  const ico = c.media(doc.favicon);
  const abs = (u) => (/^https?:/.test(u) ? u : origin + u);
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
<style>${p.css}</style>
<script>document.documentElement.classList.add('js')</script>
<script src="/_ps/site.js${version ? `?v=${version}` : ''}" defer></script>
${c.allowCode ? doc.head : ''}
</head>
<body class="${p.bodyClass}">
<a class="skip" href="#main">Skip to content</a>
${p.header}
<main id="main">${main ?? p.sections.map((s) => s.html).join('\n')}</main>
${p.footer}
</body>
</html>`;
}
