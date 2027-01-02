// Section types. Each one declares its editable fields (the editor builds its form from
// these) and a render function that returns HTML. Rendering runs in Node for published
// sites and in the browser for the live preview, so nothing here may touch the DOM.
import { esc, uid, clamp, safeUrl, embedInfo, embedCode, isHex, webId, webVideo, WEB_ID } from './util.js';
import { cleanRich } from './sanitize.js';
import { cleanField } from './theme.js';
import { more } from './blocks.js';

const opt = (...a) => a.map((x) => (Array.isArray(x) ? x : [x.toLowerCase().replace(/\W+/g, '-'), x]));
const RATIOS = opt(['auto', 'Original'], ['1/1', 'Square'], ['4/5', '4:5'], ['3/4', '3:4'], ['2/3', '2:3'], ['3/2', '3:2'], ['4/3', '4:3'], ['16/9', '16:9'], ['21/9', '21:9']);
const ratio = (r) => (r && r !== 'auto' ? ` style="aspect-ratio:${r}"` : '');
const HEAD = { key: 'heading', type: 'text', label: 'Heading' };
const BTN = [{ key: 'btn', type: 'text', label: 'Button text' }, { key: 'href', type: 'link', label: 'Button link' }, { key: 'newTab', type: 'toggle', label: 'Open in a new tab', def: false }];

/* ---------- shared pieces ---------- */
const heading = (c, s, tag = 'h2', cls = 'h2') => c.bare && !s.heading ? '' : c.text(s, 'heading', tag, cls, 'Heading');
const button = (c, s, p = '') => {
  const t = p ? s : s;
  return t.btn || (c.edit && t.href) ? `<a class="btn" ${c.href(t.href, !!t.newTab)}>${esc(t.btn || 'Button')}</a>` : '';
};
const buttons = (c, list) => {
  const h = (list || []).map((b) => button(c, b)).join('');
  return h ? `<div class="btns">${h}</div>` : '';
};
const empty = (c, what) => (c.edit ? `<div class="ph"><span>${esc(what)}</span></div>` : '');

// A silent, looping video that stands in for a picture. Videos on YouTube and Vimeo start from a still; site.js adds the player.
// crop is the shape to take in running text. Without one it fills the box around it.
export function clip(c, m, crop) {
  if (!m.web) return `<video src="${esc(m.src())}" autoplay muted loop playsinline${crop ? ratio(crop) : ''}></video>`;
  // On the site the box shows the section's chosen color until the video plays. Only the editor shows the video's still.
  const col = isHex(c.vcol) ? c.vcol : '#000000', st = ` style="background:${col}${crop ? `;aspect-ratio:${crop === 'auto' ? `${m.w}/${m.h}` : crop};height:auto` : ''}"`;
  const still = m.still ? c.img(m.still, { sizes: '100vw', r: '' }) : c.edit && m.poster ? `<img src="${m.poster}" alt="" loading="lazy">` : c.edit && m.oembed ? `<img data-vt="${esc(m.oembed)}" alt="">` : '';
  return `<div class="wv${m.tall ? ' tall' : ''}${m.still ? ' own' : ''}" data-wv="${m.web}" data-src="${esc(m.loop)}"${st}>${still}${c.edit ? `<span class="wvt">${m.name}, plays on your published site</span>` : ''}</div>`;
}
// A background or cover with a different picture or video on tablets (721 to 1024px wide) or phones. Each version is in the
// page, and data-dev lists the screens it shows on: d for wider screens, t for tablets, m for phones. The main one covers
// every screen without its own version, and CSS shows one. Neither image loads before it is shown. Uploaded videos keep
// their address in data-src until the site's script gives it to the one on screen, so each device downloads only its own.
// YouTube and Vimeo players load only when they come into view, which a hidden one never does.
export function devices(c, m, mm, draw, tm) {
  if (!m) return ''; if (!mm && !tm) return draw(m, false);
  const mark = (h, k) => h.replace(/^<(\w+)/, `<$1 data-dev="${k}"`).replace(/ fetchpriority="high"/, ' loading="lazy"').replace(/(<video[^>]*?) src="/, c.edit ? '$1 src="' : '$1 data-src="');
  return mark(draw(m, true), 'd' + (tm ? '' : 't') + (mm ? '' : 'm')) + (tm ? mark(draw(tm, true), 't') : '') + (mm ? mark(draw(mm, true), 'm') : '');
}
// A still with a play button. The player loads after a click.
export function playBtn(c, m, title, crop, poster) {
  return `<button type="button" class="yt" data-src="${esc(m.embed)}" aria-label="${esc(`Play ${title || 'video'}`)}" style="aspect-ratio:${crop}">${poster ? c.img(poster, { sizes: '100vw', r: '' }) : m.poster ? `<img src="${m.poster}" alt="" loading="lazy">` : ''}${PLAY}</button>`;
}

/* ---------- gallery ---------- */
function galleryItem(c, s, it, i, { sizes, r, style = '', eager } = {}) {
  const m = c.media(it.media);
  if (!m) return c.edit ? `<figure class="gi"${style}><div class="ph"${ratio(r === 'auto' ? '3/2' : r)}><span>Missing image</span></div></figure>` : '';
  const cap = it.caption ? `<figcaption>${esc(it.caption)}</figcaption>` : '';
  if (m.web) return `<figure class="gi"${style}><div class="im">${playBtn(c, m, it.caption, r === 'auto' ? `${m.w}/${m.h}` : r)}</div>${s.captions !== 'off' ? cap : ''}</figure>`;
  const pic = m.kind === 'video'
    ? `<video src="${m.src()}" muted loop playsinline autoplay preload="metadata"${ratio(r)}></video>`
    : c.img(m, { sizes, r, alt: it.caption, eager });
  const full = m.kind === 'image' ? ` data-full="${esc(m.src(2560))}" data-w="${m.w}" data-h="${m.h}" data-cap="${esc(it.caption || '')}" data-alt="${esc(m.alt || it.caption || '')}"` : '';
  const inner = it.href && !c.edit ? `<a class="im" ${c.href(it.href)}>${pic}</a>`
    : s.lightbox && full ? `<button class="im lb" type="button" aria-label="${esc('Open image' + (m.alt || it.caption ? ': ' + (m.alt || it.caption) : ''))}"${full}>${pic}</button>`
    : `<div class="im">${pic}</div>`;
  return `<figure class="gi"${style}>${inner}${s.captions !== 'off' ? cap : ''}</figure>`;
}
function gallery(c, s) {
  const items = s.images;
  const head = heading(c, s) + c.rich(s, 'text', 'intro', '');
  if (!items.length) return head + empty(c, 'Choose images in the panel on the left');
  const n = clamp(s.columns, 1, 8);
  const gap = `--gap:${s.gap}px;--n:${n};`;
  const cls = `g g-${s.variant} cap-${s.captions}`;
  const sizes = `(max-width:640px) 100vw, ${Math.ceil(100 / n)}vw`;
  const ar = (it) => { const m = c.media(it.media); return m && m.w ? m.w / m.h : 1.5; };
  let body;
  if (s.variant === 'masonry') {
    const cols = Array.from({ length: n }, () => ({ h: 0, html: '' }));
    items.forEach((it, i) => {
      const k = cols.reduce((a, b) => (b.h < a.h - 0.001 ? b : a));
      k.h += 1 / ar(it) + 0.05;
      k.html += galleryItem(c, s, it, i, { sizes, r: 'auto', style: ` style="order:${i}"` });
    });
    body = cols.map((k) => `<div class="col">${k.html}</div>`).join('');
  } else if (s.variant === 'justified') {
    const row = { 1: 620, 2: 460, 3: 340, 4: 270, 5: 220, 6: 180, 7: 150, 8: 130 }[n];
    body = items.map((it, i) => { const a = ar(it); return galleryItem(c, s, it, i, { sizes: `(max-width:640px) 100vw, ${Math.round(row * a * 1.4)}px`, r: 'auto', style: ` style="flex:${(a * 100).toFixed(1)} 1 ${Math.round(a * row)}px;max-width:${Math.round(a * row * 1.9)}px"` }); }).join('') + '<i class="fill"></i>';
  } else if (s.variant === 'slideshow') {
    body = `<div class="slides" tabindex="0" aria-label="Slideshow"${s.autoplay ? ` data-auto="${s.speed}"` : ''}>${items.map((it, i) => galleryItem(c, s, it, i, { sizes: '100vw', r: s.ratio, eager: i === 0 })).join('')}</div><div class="sctl"><button type="button" data-dir="-1" aria-label="Previous image">${ARROW_L}</button><span class="count" aria-live="polite">1 / ${items.length}</span><button type="button" data-dir="1" aria-label="Next image">${ARROW_R}</button></div>`;
  } else if (s.variant === 'strip') {
    body = `<div class="strip" tabindex="0" aria-label="Scrolling gallery">${items.map((it, i) => galleryItem(c, s, it, i, { sizes: '70vw', r: 'auto', style: ` style="--ar:${ar(it).toFixed(4)}"` })).join('')}</div>`;
  } else if (s.variant === 'drift') {
    const half = Math.ceil(items.length / 2); const rows = items.length > 5 ? [items.slice(0, half), items.slice(half)] : [items];
    const one = (l) => l.map((it, i) => galleryItem(c, s, it, i, { sizes: '40vw', r: 'auto', style: ` style="--ar:${ar(it).toFixed(4)}"` })).join('');
    body = rows.map((l, i) => `<div class="drow${i ? ' rev' : ''}" style="--t:${l.length * 9}s"><div class="dset">${one(l)}</div><div class="dset" aria-hidden="true" inert>${one(l)}</div></div>`).join('');
  } else if (s.variant === 'stack') {
    body = items.map((it, i) => galleryItem(c, s, it, i, { sizes: '100vw', r: s.ratio })).join('');
  } else if (s.variant === 'mosaic') {
    body = items.map((it, i) => galleryItem(c, s, it, i, { sizes: '(max-width:640px) 100vw, 60vw', r: 'auto' })).join('');
  } else body = items.map((it, i) => galleryItem(c, s, it, i, { sizes, r: s.ratio })).join('');
  return `${head}<div class="${cls}" style="${gap}">${body}</div>`;
}
const ARROW_L = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const ARROW_R = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const PLAY = '<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="rgba(0,0,0,.45)" stroke="#fff" stroke-width="1.5"/><path d="M26 20l20 12-20 12z" fill="#fff"/></svg>';

/* ---------- video ---------- */
export function videoItem(c, it, r) {
  const m = c.media(it.media);
  const poster = c.media(it.poster);
  const cap = (it.title ? `<strong>${esc(it.title)}</strong>` : '') + (it.caption ? `<span>${esc(it.caption)}</span>` : '');
  const fc = cap ? `<figcaption>${cap}</figcaption>` : '';
  const st = ` style="aspect-ratio:${r === 'auto' ? '16/9' : r}"`;
  // A pasted embed code: a YouTube or Vimeo player inside it is treated like a pasted link. Any other player is rebuilt as a
  // clean iframe at the grid's shape (or the embed's own shape when the grid keeps originals).
  const e = !m && !webId(it.url) ? embedCode(it.embed) : null;
  const w = m?.web ? m : webVideo(webId(it.url)) || (e?.src ? webVideo(webId(e.src)) : null);
  if (m && m.kind === 'video' && !m.web) {
    const p = poster ? ` poster="${esc(poster.src(1600))}"` : '';
    const attrs = it.loop ? 'autoplay muted loop playsinline' : `controls playsinline preload="${poster ? 'none' : 'metadata'}"`;
    return `<figure class="vi"><div class="im"><video src="${m.src()}" ${attrs}${p}${st}></video></div>${fc}</figure>`;
  }
  if (w) return `<figure class="vi"><div class="im">${it.loop ? clip(c, { ...w, still: poster }, r === 'auto' ? '16/9' : r) : playBtn(c, w, it.title, r === 'auto' ? '16/9' : r, poster)}</div>${fc}</figure>`;
  if (e) {
    const er = r === 'auto' ? e.ratio || '16/9' : r;
    // With a cover image the embedded player waits behind it, like a YouTube one, and loads when the cover is clicked.
    if (e.src && poster) return `<figure class="vi"><div class="im">${playBtn(c, { embed: e.src }, it.title || e.title, er, poster)}</div>${fc}</figure>`;
    if (e.src) return `<figure class="vi"><div class="im vemb" style="aspect-ratio:${er}"><iframe src="${esc(e.src)}" title="${esc(it.title || e.title || 'Video')}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>${fc}</figure>`;
    if (c.edit) return `<figure class="vi"><div class="ph" style="aspect-ratio:${er}"><span>This embed code runs on your published site</span></div>${fc}</figure>`;
    // A script-based player can't wait to load, so its cover sits on top and goes away when clicked.
    if (c.allowCode) return `<figure class="vi"><div class="im vemb vraw" style="aspect-ratio:${er}">${it.embed}${poster ? `<button type="button" class="yt vcov" aria-label="${esc(`Play ${it.title || 'video'}`)}">${c.img(poster, { sizes: '100vw', r: '' })}${PLAY}</button>` : ''}</div>${fc}</figure>`;
  }
  // A video that can't be embedded: the cover looks and acts like a player, but opens the link (a new tab for other sites).
  if (it.out && c.resolve(it.out)) {
    const or = r === 'auto' ? (poster?.w && poster?.h ? `${poster.w}/${poster.h}` : '16/9') : r, ext = /^https?:/i.test(c.resolve(it.out));
    return `<figure class="vi"><div class="im"><a class="yt vout" ${c.href(it.out)} aria-label="${esc(`Watch ${it.title || 'video'}${ext ? ' (opens in a new tab)' : ''}`)}" style="aspect-ratio:${or}">${poster ? c.img(poster, { sizes: '100vw', r: '' }) : ''}${PLAY}${ext ? '<i class="vx" aria-hidden="true"></i>' : ''}</a></div>${fc}</figure>`;
  }
  if (poster) return `<figure class="vi"><div class="im">${c.img(poster, { sizes: '100vw', r: r === 'auto' ? '16/9' : r })}</div>${fc}</figure>`;
  return c.edit ? `<figure class="vi"><div class="ph"${st}><span>Paste a YouTube or Vimeo link or an embed code, upload a video, or link to one</span></div>${fc}</figure>` : '';
}

/* ---------- definitions ---------- */
export const SECTIONS = {
  hero: {
    label: 'Cover', group: 'Intro', hint: 'A full-width opening image, video or statement',
    variants: opt(['cover', 'Text over image'], ['split', 'Side by side'], ['statement', 'Type only'], ['collage', 'Type with a collage'], ['below', 'Image, then text']),
    style: { width: 'full', padTop: 'none', padBottom: 'none' },
    fields: [
      { ...HEAD, max: 200 }, { key: 'text', type: 'rich', label: 'Text' },
      { key: 'media', type: 'media', label: 'Image or video', accept: 'visual', when: (s) => !['statement', 'collage'].includes(s.variant) },
      { key: 'tmedia', type: 'media', label: 'On tablets, show instead', accept: 'visual', hint: 'A different image or video for tablets. Leave empty to show the same one.', when: (s) => !!s.media && !['statement', 'collage'].includes(s.variant) },
      { key: 'mmedia', type: 'media', label: 'On phones, show instead', accept: 'visual', hint: 'A different image or video for phones, such as a vertical cut. Leave empty to show the same one.', when: (s) => !!s.media && !['statement', 'collage'].includes(s.variant) },
      { key: 'images', type: 'gallery', label: 'Collage images', max: 5, when: (s) => s.variant === 'collage' },
      { key: 'buttons', type: 'items', label: 'Buttons', max: 3, title: 'btn', fields: BTN },
      { key: 'height', type: 'range', label: 'Height', min: 30, max: 100, step: 5, unit: '% of screen', def: 90 },
      { key: 'pos', type: 'position', label: 'Text position', def: 'bl', when: (s) => ['cover', 'statement'].includes(s.variant) },
      { key: 'overlay', type: 'range', label: 'Darken image', min: 0, max: 90, step: 5, unit: '%', def: 25, when: (s) => s.variant === 'cover' },
      { key: 'treat', type: 'select', label: 'Image look', options: opt(['none', 'As shot'], ['fade', 'Fade to background'], ['duo', 'Two colors'], ['mono', 'Black and white']), def: 'none', when: (s) => !['statement', 'collage'].includes(s.variant) },
      { key: 'zoom', type: 'toggle', label: 'Slow zoom', when: (s) => s.variant === 'cover' },
      { key: 'size', type: 'select', label: 'Heading size', options: opt(['m', 'Medium'], ['l', 'Large'], ['xl', 'Huge'], ['fit', 'Fill the width']), def: 'l' },
      { key: 'flip', type: 'toggle', label: 'Image on the left', when: (s) => s.variant === 'split' }
    ],
    preset: { heading: 'Your name here', text: '<p>Say what you make in one line.</p>' },
    render(c, s) {
      const m = c.media(s.media);
      const vis = m ? devices(c, m, c.media(s.mmedia), (x) => (x.kind === 'video' ? clip(c, x) : c.img(x, { sizes: s.variant === 'split' ? '(max-width:800px) 100vw, 50vw' : '100vw', r: '', eager: true })), c.media(s.tmedia)) : empty(c, 'Add an image or video');
      const len = Math.max(4, Math.max(...(s.heading || 'x').split('\n').map((l) => l.length)));
      const txt = `<div class="ht">${c.text(s, 'heading', c.first ? 'h1' : 'h2', `h1 sz-${s.size}`, 'Heading', s.size === 'fit' ? ` style="--len:${len}"` : '')}${c.rich(s, 'text', 'lead', 'Text')}${buttons(c, s.buttons)}</div>`;
      const st = `style="--h:${s.height}"`;
      if (s.variant === 'statement') return `<div class="hero h-statement p-${s.pos}" ${st}>${txt}</div>`;
      if (s.variant === 'collage') return `<div class="hero h-collage" ${st}>${txt}<div class="clg n${Math.min(5, s.images.length)}">${s.images.length ? s.images.slice(0, 5).map((x) => { const k = c.media(x.media); return k ? `<div class="im">${k.kind === 'video' ? clip(c, k) : c.img(k, { sizes: '(max-width:800px) 60vw, 34vw', r: '', eager: true })}</div>` : ''; }).join('') : empty(c, 'Choose up to five images')}</div></div>`;
      if (s.variant === 'split') return `<div class="hero h-split${s.flip ? ' flip' : ''} tr-${s.treat}" ${st}>${txt}<div class="hv">${vis}</div></div>`;
      if (s.variant === 'below') return `<div class="hero h-below tr-${s.treat}" ${st}><div class="hv">${vis}</div>${txt}</div>`;
      return `<div class="hero h-cover p-${s.pos} tr-${s.treat}${s.zoom ? ' kb' : ''}${m ? ' has-m' : ''}" ${st}><div class="hv">${vis}${m ? `<i style="opacity:${s.overlay / 100}"></i>` : ''}</div>${txt}</div>`;
    }
  },
  gallery: {
    label: 'Gallery', group: 'Images and video', hint: 'Photos in a grid, masonry, rows, strip or slideshow',
    variants: opt('Grid', 'Masonry', ['justified', 'Justified rows'], 'Mosaic', ['strip', 'Horizontal strip'], 'Slideshow', ['stack', 'Single column'], ['scatter', 'Scattered prints'], ['drift', 'Moving rows']),
    style: { width: 'wide' },
    fields: [
      HEAD, { key: 'text', type: 'rich', label: 'Intro' },
      { key: 'images', type: 'gallery', label: 'Images', max: 400 },
      { key: 'columns', type: 'range', label: 'Columns', min: 1, max: 8, step: 1, def: 3, when: (s) => ['grid', 'masonry', 'justified', 'scatter'].includes(s.variant) },
      { key: 'gap', type: 'range', label: 'Gap', min: 0, max: 80, step: 2, unit: 'px', def: 12 },
      { key: 'ratio', type: 'select', label: 'Crop', options: RATIOS, def: 'auto', when: (s) => ['grid', 'slideshow', 'stack'].includes(s.variant) },
      { key: 'captions', type: 'select', label: 'Captions', options: opt(['off', 'Hidden'], ['below', 'Below'], ['hover', 'On hover']), def: 'off' },
      { key: 'lightbox', type: 'toggle', label: 'Open images full screen', def: true },
      { key: 'autoplay', type: 'toggle', label: 'Advance automatically', when: (s) => s.variant === 'slideshow' },
      { key: 'speed', type: 'range', label: 'Seconds per image', min: 2, max: 15, step: 1, def: 5, when: (s) => s.variant === 'slideshow' && s.autoplay }
    ],
    render: gallery
  },
  projects: {
    label: 'Project index', group: 'Images and video', hint: 'Cards that link to your project pages',
    variants: opt('Grid', ['list', 'List with image on hover'], 'Alternating', ['overlay', 'Title over image']),
    style: { width: 'wide' },
    fields: [
      HEAD,
      { key: 'items', type: 'items', label: 'Projects', max: 80, title: 'title', fields: [
        { key: 'title', type: 'text', label: 'Title' }, { key: 'meta', type: 'text', label: 'Detail', ph: 'Client, year, role' },
        { key: 'media', type: 'media', label: 'Cover', accept: 'visual' }, { key: 'href', type: 'link', label: 'Link' }] },
      { key: 'columns', type: 'range', label: 'Columns', min: 1, max: 5, step: 1, def: 2, when: (s) => s.variant === 'grid' || s.variant === 'overlay' },
      { key: 'gap', type: 'range', label: 'Gap', min: 0, max: 80, step: 2, unit: 'px', def: 28, when: (s) => s.variant !== 'list' },
      { key: 'ratio', type: 'select', label: 'Crop', options: RATIOS, def: '4/3', when: (s) => s.variant !== 'list' }
    ],
    preset: { items: [{ title: 'First project', meta: 'Client, year' }, { title: 'Second project', meta: 'Client, year' }] },
    render(c, s) {
      const it = s.items.map((p, i) => {
        const m = c.media(p.media);
        const vis = m ? (m.kind === 'video' ? clip(c, m, s.ratio) : c.img(m, { sizes: '(max-width:640px) 100vw, 60vw', r: s.variant === 'list' ? 'auto' : s.ratio })) : c.edit ? `<div class="ph"${ratio(s.ratio === 'auto' ? '4/3' : s.ratio)}><span>Add a cover</span></div>` : '';
        const t = `<span class="pt">${c.text(s, `items.${i}.title`, 'span', 'h3', 'Title')}${c.text(s, `items.${i}.meta`, 'span', 'meta', 'Detail')}</span>`;
        return `<a class="pj" ${c.href(p.href)}>${vis ? `<span class="im">${vis}</span>` : ''}${t}</a>`;
      }).join('');
      return `${heading(c, s)}${it ? `<div class="pjs pj-${s.variant}" style="--gap:${s.gap}px;--n:${s.columns}">${it}</div>` : empty(c, 'Add a project in the panel')}`;
    }
  },
  tiles: {
    label: 'Tiles', group: 'Images and video', hint: 'A patchwork of words, pictures and color', style: { width: 'content' },
    fields: [HEAD, { key: 'text', type: 'rich', label: 'Intro' },
      { key: 'items', type: 'items', label: 'Tiles', max: 24, title: 'title', fields: [{ key: 'title', type: 'text', label: 'Title' }, { key: 'body', type: 'textarea', label: 'Text' }, { key: 'media', type: 'media', label: 'Image or video', accept: 'visual' },
        { key: 'size', type: 'select', label: 'Size', options: opt(['s', 'Small'], ['w', 'Wide'], ['t', 'Tall'], ['l', 'Large'], ['f', 'Full row']), def: 's' },
        { key: 'tone', type: 'select', label: 'Color', options: opt(['tint', 'Tint'], ['accent', 'Accent'], ['second', 'Second accent'], ['deep', 'Darkest'], ['glow', 'Glow'], ['line', 'Outline']), def: 'tint' }, { key: 'href', type: 'link', label: 'Link' }] },
      { key: 'gap', type: 'range', label: 'Gap', min: 0, max: 40, step: 2, unit: 'px', def: 14 }],
    preset: { items: [{ title: 'What you do best', body: 'One line about it.', size: 'l', tone: 'glow' }, { title: 'Something else', size: 'w', tone: 'accent' }, { title: 'A fact', tone: 'tint' }, { title: 'Another', tone: 'deep' }] },
    render: (c, s) => `${heading(c, s)}${c.rich(s, 'text', 'intro', '')}<div class="tls" style="--gap:${s.gap}px">${s.items.map((q, i) => {
      const m = c.media(q.media); const vis = m ? (m.kind === 'video' ? clip(c, m) : c.img(m, { sizes: '(max-width:720px) 100vw, 50vw', r: '' })) : '';
      const tag = q.href ? 'a' : 'div';
      return `<${tag} class="tl z-${q.size} tn-${q.tone}${m ? ' has-i' : ''}"${q.href ? ' ' + c.href(q.href) : ''}>${vis}<span class="tt">${c.text(s, `items.${i}.title`, 'strong', 'h3', 'Title')}${c.text(s, `items.${i}.body`, 'span', 'pre', m ? '' : 'Text')}</span></${tag}>`;
    }).join('')}</div>`
  },
  marquee: {
    label: 'Scrolling text', group: 'Intro', hint: 'A line of type that never stops', style: { width: 'full', padTop: 's', padBottom: 's' },
    fields: [{ key: 'text', type: 'text', label: 'Words', hint: 'Separate phrases with a comma', def: 'Photography, Film, Design' }, { key: 'size', type: 'select', label: 'Size', options: opt(['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Huge']), def: 'm' },
      { key: 'mark', type: 'select', label: 'Between phrases', options: opt(['star', 'Star'], ['dot', 'Dot'], ['slash', 'Slash'], ['none', 'Space']), def: 'star' }, { key: 'speed', type: 'range', label: 'Seconds per pass', min: 6, max: 80, step: 2, def: 26 },
      { key: 'angle', type: 'range', label: 'Tilt', min: -6, max: 6, step: 1, unit: '', def: 0 }, { key: 'outline', type: 'toggle', label: 'Outlined letters' }, { key: 'reverse', type: 'toggle', label: 'Move right' }],
    render(c, s) {
      const M = { star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0l2.600 9.400L24 12l-9.400 2.600L12 24l-2.600-9.400L0 12l9.400-2.600z" fill="currentColor"/></svg>', dot: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="currentColor"/></svg>', slash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 1L9 23" stroke="currentColor" stroke-width="3"/></svg>', none: '<i></i>' }[s.mark];
      const w = s.text.split(',').map((x) => x.trim()).filter(Boolean); if (!w.length) return empty(c, 'Type some words in the panel');
      const reps = Math.max(1, Math.ceil(60 / (w.join('').length + w.length * 3))); const set = Array(reps).fill(w).flat().map((x) => `<span>${esc(x)}</span>${M}`).join('');
      return `<div class="mq mq-${s.size}${s.outline ? ' mqo' : ''}${s.reverse ? ' rev' : ''}${s.angle ? ' mqa' : ''}" style="--t:${s.speed}s;--an:${s.angle}deg"><p class="sr">${esc(w.join(', '))}</p><div class="mqt" aria-hidden="true"><div>${set}</div><div>${set}</div></div></div>`;
    }
  },
  steps: {
    label: 'Steps', group: 'Business', hint: 'How working with you goes, in order', variants: opt(['row', 'Side by side'], ['stairs', 'Staircase'], ['list', 'Large numbers']), style: { width: 'content' },
    fields: [HEAD, { key: 'items', type: 'items', label: 'Steps', max: 12, title: 'title', fields: [{ key: 'title', type: 'text', label: 'Title' }, { key: 'body', type: 'textarea', label: 'Text' }] }],
    preset: { heading: 'How it works', items: [{ title: 'Say hello', body: 'Tell me the date, the place and the idea.' }, { title: 'Plan it', body: 'We agree on shots, timing and price.' }, { title: 'Shoot', body: 'I show up early and stay calm.' }, { title: 'Get your files', body: 'Edited and ready to use.' }] },
    render: (c, s) => `${heading(c, s)}<ol class="stp st-${s.variant}" style="--n:${Math.min(4, s.items.length || 1)}">${s.items.map((q, i) => `<li style="--i:${i}"><span class="num h2" aria-hidden="true">${i + 1}</span><div>${c.text(s, `items.${i}.title`, 'h3', 'h3', 'Title')}${c.text(s, `items.${i}.body`, 'p', 'pre', 'Text')}</div></li>`).join('')}</ol>`
  },
  text: {
    label: 'Text', group: 'Text', hint: 'A heading with paragraphs',
    variants: opt(['stacked', 'Heading above'], ['aside', 'Heading at the side'], ['columns', 'Text in columns'], ['big', 'Large statement']),
    style: { width: 'content' },
    fields: [HEAD, { key: 'body', type: 'rich', label: 'Text' }, { key: 'cols', type: 'range', label: 'Columns', min: 2, max: 4, step: 1, def: 2, when: (s) => s.variant === 'columns' }, { key: 'buttons', type: 'items', label: 'Buttons', max: 3, title: 'btn', fields: BTN }],
    preset: { heading: 'A heading', body: '<p>Click here and start typing. Select words to make them bold, italic or a link.</p>' },
    render: (c, s) => `<div class="tx tx-${s.variant}" style="--n:${s.cols}">${heading(c, s)}<div class="tb">${c.rich(s, 'body', s.variant === 'big' ? 'bigt' : 'prose', 'Text')}${buttons(c, s.buttons)}</div></div>`
  },
  imageText: {
    label: 'Image and text', group: 'Text', hint: 'Good for an about page',
    variants: opt(['right', 'Image on the right'], ['left', 'Image on the left'], ['overlap', 'Text overlaps image']),
    style: { width: 'content' },
    fields: [{ key: 'media', type: 'media', label: 'Image or video', accept: 'visual' }, HEAD, { key: 'body', type: 'rich', label: 'Text' }, { key: 'buttons', type: 'items', label: 'Buttons', max: 3, title: 'btn', fields: BTN },
      { key: 'split', type: 'range', label: 'Image width', min: 25, max: 75, step: 5, unit: '%', def: 50 }, { key: 'ratio', type: 'select', label: 'Crop', options: RATIOS, def: 'auto' },
      { key: 'shape', type: 'select', label: 'Image shape', options: opt(['rect', 'Rectangle'], ['arch', 'Arch'], ['circle', 'Circle'], ['blob', 'Blob']), def: 'rect' }, { key: 'valign', type: 'select', label: 'Text position', options: opt(['start', 'Top'], ['center', 'Middle'], ['end', 'Bottom']), def: 'center' }],
    preset: { heading: 'About', body: '<p>Who you are, where you work and what you like to make.</p>' },
    render(c, s) {
      const m = c.media(s.media);
      const vis = m ? (m.kind === 'video' ? clip(c, m, s.ratio) : c.img(m, { sizes: `(max-width:800px) 100vw, ${s.split}vw`, r: s.ratio })) : empty(c, 'Add an image');
      return `<div class="it it-${s.variant}" style="--w:${s.split}%;align-items:${s.valign}"><div class="itv im sh-${s.shape}">${vis}</div><div class="itt">${heading(c, s)}${c.rich(s, 'body', 'prose', 'Text')}${buttons(c, s.buttons)}</div></div>`;
    }
  },
  video: {
    label: 'Video', group: 'Images and video', hint: 'YouTube, Vimeo or an uploaded file',
    variants: opt(['grid', 'Grid'], ['feature', 'First one large']),
    style: { width: 'wide' },
    fields: [HEAD, { key: 'items', type: 'items', label: 'Videos', max: 60, title: 'title', fields: [
      { key: 'url', type: 'text', label: 'YouTube or Vimeo link' }, { key: 'embed', type: 'textarea', label: 'Or paste an embed code', hint: 'The embed or iframe code from any video site (Loom, Wistia, Dailymotion, Streamable and more). It is resized to fit the grid.', max: 6000 }, { key: 'media', type: 'media', label: 'Or an uploaded video', accept: 'video' }, { key: 'out', type: 'link', label: 'Or link to the video', hint: 'For videos that cannot be embedded. The cover image shows with a play button and opens this link instead.' }, { key: 'poster', type: 'media', label: 'Cover image', accept: 'image' },
      { key: 'title', type: 'text', label: 'Title' }, { key: 'caption', type: 'text', label: 'Caption' }, { key: 'loop', type: 'toggle', label: 'Play silently on a loop', hint: 'Good for showreels and moving stills' }] },
      { key: 'columns', type: 'range', label: 'Columns', min: 1, max: 4, step: 1, def: 1 }, { key: 'gap', type: 'range', label: 'Gap', min: 0, max: 80, step: 2, unit: 'px', def: 28 }, { key: 'ratio', type: 'select', label: 'Shape', options: RATIOS.slice(1), def: '16/9' }],
    preset: { items: [{}] },
    render: (c, s) => `${heading(c, s)}<div class="vids v-${s.variant}" style="--n:${s.columns};--gap:${s.gap}px">${s.items.map((i) => videoItem(c, i, s.ratio)).join('')}</div>`
  },
  compare: {
    label: 'Before and after', group: 'Images and video', hint: 'Drag to compare a grade or retouch',
    style: { width: 'content' },
    fields: [HEAD, { key: 'a', type: 'media', label: 'Before', accept: 'image' }, { key: 'b', type: 'media', label: 'After', accept: 'image' }, { key: 'la', type: 'text', label: 'Left label', def: 'Before' }, { key: 'lb', type: 'text', label: 'Right label', def: 'After' }, { key: 'start', type: 'range', label: 'Starting position', min: 5, max: 95, step: 5, unit: '%', def: 50 }],
    render(c, s) {
      const a = c.media(s.a), b = c.media(s.b);
      if (!a || !b) return heading(c, s) + empty(c, 'Add a before image and an after image');
      return `${heading(c, s)}<div class="cmp" style="--x:${s.start}%;aspect-ratio:${b.w}/${b.h}">${c.img(b, { sizes: '100vw', r: '' })}<div class="cmpa">${c.img(a, { sizes: '100vw', r: '' })}</div>${s.la ? `<span class="cl">${esc(s.la)}</span>` : ''}${s.lb ? `<span class="cr">${esc(s.lb)}</span>` : ''}<i></i><input type="range" min="0" max="100" step="0.1" value="${s.start}" aria-label="Compare before and after"></div>`;
    }
  },
  quotes: {
    label: 'Testimonials', group: 'Text', hint: 'What clients say',
    variants: opt(['large', 'One per row, large'], ['columns', 'Columns']),
    style: { width: 'content' },
    fields: [HEAD, { key: 'items', type: 'items', label: 'Quotes', max: 30, title: 'name', fields: [{ key: 'quote', type: 'textarea', label: 'Quote' }, { key: 'name', type: 'text', label: 'Name' }, { key: 'role', type: 'text', label: 'Role or company' }] }, { key: 'columns', type: 'range', label: 'Columns', min: 2, max: 4, step: 1, def: 2, when: (s) => s.variant === 'columns' }],
    preset: { items: [{ quote: 'Add a real quote from someone you have worked with.', name: 'Name', role: 'Company' }] },
    render: (c, s) => `${heading(c, s)}<div class="qs q-${s.variant}" style="--n:${s.columns}">${s.items.map((q, i) => `<figure>${c.text(s, `items.${i}.quote`, 'blockquote', '', 'Quote')}<figcaption>${c.text(s, `items.${i}.name`, 'strong', '', 'Name')}${c.text(s, `items.${i}.role`, 'span', 'meta', 'Role')}</figcaption></figure>`).join('')}</div>`
  },
  services: {
    label: 'Services and prices', group: 'Business', hint: 'Packages, rates or what you offer',
    variants: opt(['columns', 'Columns'], ['list', 'List']),
    style: { width: 'content' },
    fields: [HEAD, { key: 'text', type: 'rich', label: 'Intro' }, { key: 'items', type: 'items', label: 'Services', max: 30, title: 'title', fields: [{ key: 'title', type: 'text', label: 'Name' }, { key: 'price', type: 'text', label: 'Price' }, { key: 'body', type: 'textarea', label: 'Description' }, ...BTN] }, { key: 'columns', type: 'range', label: 'Columns', min: 2, max: 4, step: 1, def: 3, when: (s) => s.variant === 'columns' }],
    preset: { heading: 'Services', items: [{ title: 'Half day', price: '$0', body: 'What is included.' }, { title: 'Full day', price: '$0', body: 'What is included.' }, { title: 'Custom', price: '', body: 'Tell people how to ask for a quote.' }] },
    render: (c, s) => `${heading(c, s)}${c.rich(s, 'text', 'intro', '')}<div class="svs sv-${s.variant}" style="--n:${s.columns}">${s.items.map((q, i) => `<div class="sv">${c.text(s, `items.${i}.title`, 'h3', 'h3', 'Name')}${c.text(s, `items.${i}.price`, 'p', 'price', 'Price')}${c.text(s, `items.${i}.body`, 'p', 'pre', 'Description')}${button(c, q)}</div>`).join('')}</div>`
  },
  credits: {
    label: 'Credits list', group: 'Text', hint: 'Exhibitions, awards, filmography, CV',
    style: { width: 'content' },
    fields: [HEAD, { key: 'items', type: 'items', label: 'Rows', max: 200, title: 'title', fields: [{ key: 'when', type: 'text', label: 'Year or date' }, { key: 'title', type: 'text', label: 'Title' }, { key: 'detail', type: 'text', label: 'Detail' }, { key: 'href', type: 'link', label: 'Link' }] }],
    preset: { heading: 'Credits', items: [{ when: '2026', title: 'Title', detail: 'Role' }] },
    render: (c, s) => `${heading(c, s)}<div class="crs">${s.items.map((q, i) => { const x = `${c.text(s, `items.${i}.when`, 'span', 'meta', 'Year')}${c.text(s, `items.${i}.title`, 'span', 'ct', 'Title')}${c.text(s, `items.${i}.detail`, 'span', 'meta cd', 'Detail')}`; return q.href ? `<a class="cr" ${c.href(q.href)}>${x}</a>` : `<div class="cr">${x}</div>`; }).join('')}</div>`
  },
  stats: {
    label: 'Numbers', group: 'Business', hint: 'A few figures worth showing', variants: opt(['plain', 'Plain'], ['ruled', 'Line above each'], ['giant', 'Giant']), style: { width: 'content' },
    fields: [HEAD, { key: 'items', type: 'items', label: 'Numbers', max: 8, title: 'value', fields: [{ key: 'value', type: 'text', label: 'Number' }, { key: 'label', type: 'text', label: 'Label' }] }],
    preset: { items: [{ value: '12', label: 'Years shooting' }, { value: '80', label: 'Projects' }, { value: '9', label: 'Countries' }] },
    render: (c, s) => `${heading(c, s)}<dl class="sts ss-${s.variant}" style="--n:${Math.min(4, s.items.length || 1)}">${s.items.map((q, i) => `<div>${c.text(s, `items.${i}.value`, 'dd', 'h1', '0')}${c.text(s, `items.${i}.label`, 'dt', 'meta', 'Label')}</div>`).join('')}</dl>`
  },
  logos: {
    label: 'Logos', group: 'Business', hint: 'Clients and press', style: { width: 'content' },
    fields: [HEAD, { key: 'images', type: 'gallery', label: 'Logos', max: 60 }, { key: 'size', type: 'range', label: 'Height', min: 20, max: 140, step: 4, unit: 'px', def: 44 }, { key: 'mono', type: 'toggle', label: 'Show in gray', def: true }],
    render: (c, s) => `${heading(c, s)}${s.images.length ? `<div class="lgs${s.mono ? ' mono' : ''}" style="--lh2:${s.size}px">${s.images.map((l) => { const m = c.media(l.media); if (!m) return ''; const im = `<img src="${esc(m.src(480))}" alt="${esc(m.alt || l.caption || '')}" loading="lazy">`; return l.href ? `<a ${c.href(l.href)}>${im}</a>` : im; }).join('')}</div>` : empty(c, 'Add logos in the panel')}`
  },
  contact: {
    label: 'Contact form', group: 'Business', hint: 'Messages arrive in your inbox here',
    variants: opt(['stacked', 'Single column'], ['split', 'Details at the side']),
    style: { width: 'content' },
    fields: [HEAD, { key: 'text', type: 'rich', label: 'Text' }, { key: 'email', type: 'text', label: 'Email shown on the page' }, { key: 'phone', type: 'text', label: 'Phone shown on the page' },
      { key: 'fields', type: 'items', label: 'Form fields', max: 40, title: 'label', fields: [{ key: 'label', type: 'text', label: 'Label' }, { key: 'kind', type: 'select', label: 'Type', options: opt(['text', 'Short text'], ['textarea', 'Long text'], ['email', 'Email'], ['tel', 'Phone'], ['url', 'Website'], ['number', 'Number'], ['money', 'Amount of money'], ['date', 'Date'], ['time', 'Time'], ['select', 'Dropdown'], ['radio', 'Choose one'], ['many', 'Choose any'], ['checkbox', 'Single checkbox'], ['scale', 'Rating from 1 to 5'], ['address', 'Address'], ['title', 'Heading'], ['hidden', 'Hidden value']), def: 'text' }, { key: 'options', type: 'textarea', label: 'Choices, one per line', when: (f) => ['select', 'radio', 'many'].includes(f.kind) }, { key: 'value', type: 'text', label: 'Value', when: (f) => f.kind === 'hidden' }, { key: 'help', type: 'text', label: 'Help text', when: (f) => f.kind !== 'hidden' }, { key: 'required', type: 'toggle', label: 'Required' }, { key: 'half', type: 'toggle', label: 'Half width' }] },
      { key: 'endpoint', type: 'text', label: 'Form service address', ph: 'https://', hint: 'GitHub Pages cannot receive messages. Paste the address from a form service such as Formspree, or leave this empty to show an email button.', when: () => !!globalThis.PROOFSHEET_LOCAL }, { key: 'btn', type: 'text', label: 'Button text', def: 'Send message' }, { key: 'done', type: 'text', label: 'Message after sending', def: 'Thanks. Your message has been sent.' }],
    preset: { heading: 'Get in touch', text: '<p>Tell me about your project.</p>', fields: [{ label: 'Name', kind: 'text', required: true, half: true }, { label: 'Email', kind: 'email', required: true, half: true }, { label: 'Message', kind: 'textarea', required: true }] },
    render(c, s) {
      const ext = c.static && /^https:\/\//i.test(s.endpoint) ? s.endpoint : '';
      const f = s.fields.map((x, i) => {
        const id = `f-${s.id}-${i}`, n = `name="${ext ? esc(x.kind === 'email' ? 'email' : x.label || 'Field ' + (i + 1)) : 'f' + i}" id="${id}"${x.required ? ' required' : ''}`;
        const help = x.help ? `<small>${esc(x.help)}</small>` : '', list = (x.options || '').split('\n').map((o) => o.trim()).filter(Boolean), req = x.required ? '' : ' <small>(optional)</small>';
        if (x.kind === 'title') return `<div class="fd"><h3 class="h3">${esc(x.label)}</h3>${help}</div>`;
        if (x.kind === 'hidden') return `<input type="hidden" ${n} value="${esc(x.value)}">`;
        if (x.kind === 'radio' || x.kind === 'scale' || x.kind === 'many') return `<fieldset class="fd${x.half ? ' half' : ''} set${x.kind === 'scale' ? ' scale' : ''}"${x.kind === 'many' && x.required ? ' data-min="1"' : ''}><legend>${esc(x.label)}${req}</legend>${(x.kind === 'scale' ? ['1', '2', '3', '4', '5'] : list).map((o, j) => `<label><input type="${x.kind === 'many' ? 'checkbox' : 'radio'}" value="${esc(o)}" ${n.replace(`id="${id}"`, `id="${id}-${j}"`).replace(x.kind === 'many' ? ' required' : '\0', '')}> ${esc(o)}</label>`).join('')}${help}</fieldset>`;
        if (x.kind === 'checkbox') return `<div class="fd chk"><input type="checkbox" value="Yes" ${n}><label for="${id}">${esc(x.label)}</label></div>`;
        const ac = x.kind === 'email' ? ' autocomplete="email"' : x.kind === 'tel' ? ' autocomplete="tel"' : /^(your )?name$/i.test(x.label) ? ' autocomplete="name"' : '';
        const ctl = x.kind === 'textarea' ? `<textarea rows="5" maxlength="5000" ${n}></textarea>`
          : x.kind === 'address' ? `<textarea rows="3" maxlength="500" autocomplete="street-address" ${n}></textarea>`
          : x.kind === 'select' ? `<select ${n}><option value="">Choose</option>${list.map((o) => `<option>${esc(o)}</option>`).join('')}</select>`
          : `<input type="${x.kind === 'money' ? 'number' : x.kind}"${x.kind === 'money' ? ' min="0" step="0.01"' : x.kind === 'number' ? ' step="any"' : ' maxlength="500"'}${ac} ${n}>`;
        return `<div class="fd${x.half ? ' half' : ''}"><label for="${id}">${esc(x.label)}${x.required ? '' : ' <small>(optional)</small>'}</label>${ctl}${help}</div>`;
      }).join('');
      const det = (s.email ? `<p><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></p>` : '') + (s.phone ? `<p><a href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}">${esc(s.phone)}</a></p>` : '');
      const form = !s.fields.length || (c.static && !s.email && !ext) ? '' : ext
        ? `<form class="cf" data-ext method="post" action="${esc(ext)}">${f}<div class="fd"><button class="btn" type="submit">${esc(s.btn)}</button></div></form>`
        : c.static
        ? `<p><a class="btn" href="mailto:${esc(s.email)}">${esc(s.btn)}</a></p>`
        : `<form class="cf" method="post" action="/_ps/form" data-done="${esc(s.done)}"><input type="hidden" name="page" value="${esc(c.page.id)}"><input type="hidden" name="section" value="${esc(s.id)}"><div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>${f}<div class="fd"><button class="btn" type="submit">${esc(s.btn)}</button><p class="fmsg" role="status"></p></div></form>`;
      return `<div class="ct ct-${s.variant}"><div class="ci">${heading(c, s)}${c.rich(s, 'text', 'prose', 'Text')}${det}</div>${form}</div>`;
    }
  },
  cta: {
    label: 'Call to action', group: 'Business', hint: 'One line and a button', style: { width: 'content', align: 'center', scheme: 'tint' },
    fields: [HEAD, { key: 'text', type: 'rich', label: 'Text' }, { key: 'buttons', type: 'items', label: 'Buttons', max: 3, title: 'btn', fields: BTN }],
    preset: { heading: 'Have something in mind?', buttons: [{ btn: 'Get in touch', href: '' }] },
    render: (c, s) => `<div class="cta">${heading(c, s)}${c.rich(s, 'text', 'prose', '')}${buttons(c, s.buttons)}</div>`
  },
  audio: {
    label: 'Audio', group: 'Images and video', hint: 'Tracks, mixes or voice reels', style: { width: 'content' },
    fields: [HEAD, { key: 'items', type: 'items', label: 'Tracks', max: 60, title: 'title', fields: [{ key: 'media', type: 'media', label: 'Audio file', accept: 'audio' }, { key: 'title', type: 'text', label: 'Title' }, { key: 'sub', type: 'text', label: 'Detail' }] }],
    preset: { items: [{ title: 'Track title' }] },
    render: (c, s) => `${heading(c, s)}<div class="aus">${s.items.map((t, i) => { const m = c.media(t.media); return `<div class="au"><div>${c.text(s, `items.${i}.title`, 'strong', '', 'Title')}${c.text(s, `items.${i}.sub`, 'span', 'meta', 'Detail')}</div>${m ? `<audio controls preload="none" src="${m.src()}"></audio>` : c.edit ? '<span class="meta">Add an audio file</span>' : ''}</div>`; }).join('')}</div>`
  },
  faq: {
    label: 'Questions', group: 'Text', hint: 'Answers that open on click', style: { width: 'narrow' },
    fields: [HEAD, { key: 'items', type: 'items', label: 'Questions', max: 60, title: 'q', fields: [{ key: 'q', type: 'text', label: 'Question' }, { key: 'a', type: 'textarea', label: 'Answer' }] }],
    preset: { heading: 'Questions', items: [{ q: 'How far ahead should I book?', a: 'Write your answer here.' }] },
    render: (c, s) => `${heading(c, s)}<div class="faq">${s.items.map((q) => `<details><summary>${esc(q.q)}</summary><p class="pre">${esc(q.a)}</p></details>`).join('')}</div>`
  },
  embed: {
    label: 'Embed', group: 'More', hint: 'Spotify, SoundCloud, YouTube, Vimeo, Google Maps', style: { width: 'content' },
    fields: [HEAD, { key: 'url', type: 'text', label: 'Link', ph: 'Paste a share link' }, { key: 'height', type: 'range', label: 'Height', min: 0, max: 900, step: 10, unit: 'px', def: 0, hint: '0 uses the standard height' }],
    render(c, s) {
      const e = embedInfo(s.url), film = webVideo(webId(s.url)); if (film) return `${heading(c, s)}<div class="im">${playBtn(c, film, s.heading, `${film.w}/${film.h}`)}</div>`;
      if (!e) return heading(c, s) + empty(c, s.url ? 'That link is not supported. Try Spotify, SoundCloud, YouTube, Vimeo or a Google Maps embed link.' : 'Paste a link in the panel');
      if (c.edit) return `${heading(c, s)}<div class="ph" style="${e.height || s.height ? `height:${s.height || e.height}px` : 'aspect-ratio:16/9'}"><span>${esc(e.type[0].toUpperCase() + e.type.slice(1))} appears here on your site</span></div>`;
      return `${heading(c, s)}<iframe class="emb" src="${esc(e.src)}" title="${esc(s.heading || e.type)}" loading="lazy" allow="encrypted-media; fullscreen; picture-in-picture" style="${e.height || s.height ? `height:${s.height || e.height}px` : 'aspect-ratio:16/9'}"></iframe>`;
    }
  },
  code: {
    label: 'Custom HTML', group: 'More', hint: 'Your own markup and scripts', style: { width: 'content' }, custom: true,
    fields: [{ key: 'html', type: 'code', label: 'HTML' }],
    render: (c, s) => (c.edit ? `<div class="ph"><span>${s.html ? 'Custom HTML runs on your published site' : 'Add HTML in the panel'}</span></div>` : c.allowCode ? s.html : '')
  },
  divider: {
    label: 'Spacer or line', group: 'More', hint: 'Room to breathe', variants: opt(['space', 'Space'], ['line', 'Line']), style: { width: 'content', padTop: 'none', padBottom: 'none' },
    fields: [{ key: 'size', type: 'range', label: 'Height', min: 8, max: 300, step: 4, unit: 'px', def: 64 }],
    render: (c, s) => `<div class="dv dv-${s.variant}" style="height:${s.size}px"></div>`
  }
};

Object.assign(SECTIONS, more({ opt, HEAD, BTN, RATIOS, heading, button, buttons, empty, videoItem, clip, playBtn, devices, SECTIONS }));

const PAD = opt(['none', 'None'], ['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Extra large']);
export const STYLE_FIELDS = [
  { key: 'scheme', type: 'scheme', label: 'Color', options: opt(['base', 'Base'], ['tint', 'Tint'], ['inverse', 'Inverse'], ['accent', 'Accent']), def: 'base' },
  { key: 'bg', type: 'color', label: 'Custom background', def: '', clear: true },
  { key: 'image', type: 'media', label: 'Background image or video', accept: 'visual' },
  { key: 'timage', type: 'media', label: 'On tablets, show instead', accept: 'visual', hint: 'A different background image or video for tablets. Leave empty to show the same one.', when: (s) => !!s.image },
  { key: 'mimage', type: 'media', label: 'On phones, show instead', accept: 'visual', hint: 'A different background image or video for phones, such as a vertical cut. Leave empty to show the same one.', when: (s) => !!s.image },
  { key: 'dim', type: 'range', label: 'Darken the image', min: 0, max: 90, step: 5, unit: '%', def: 25, when: (s) => !!s.image },
  { key: 'ink', type: 'select', label: 'Text over the image', options: opt(['light', 'Light'], ['dark', 'Dark'], ['theme', 'Same as the theme']), def: 'light', when: (s) => !!s.image },
  { key: 'look', type: 'select', label: 'Image look', options: opt(['none', 'As shot'], ['fade', 'Fade to background'], ['mono', 'Black and white'], ['duo', 'Two colors']), def: 'none', when: (s) => !!s.image },
  { key: 'kb', type: 'toggle', label: 'Slow zoom', when: (s) => !!s.image && !s.still },
  { key: 'still', type: 'toggle', label: 'Image stays still while scrolling', when: (s) => !!s.image },
  { key: 'fx', type: 'select', label: 'Background effect', options: opt(['none', 'None'], ['glow', 'Glow from a corner'], ['aurora', 'Aurora'], ['horizon', 'Horizon'], ['orbit', 'Orbit rings'], ['beams', 'Stage beams'], ['dots', 'Halftone dots'], ['grid', 'Grid'], ['stripes', 'Stripes'], ['burst', 'Sunburst']), def: 'none' },
  { key: 'edge', type: 'select', label: 'Bottom edge', options: opt(['none', 'Straight'], ['slant', 'Slant'], ['slant2', 'Slant the other way'], ['curve', 'Curve'], ['dip', 'Dip'], ['wave', 'Wave'], ['zig', 'Zigzag'], ['torn', 'Torn paper']), def: 'none' },
  { key: 'width', type: 'select', label: 'Width', options: opt(['narrow', 'Narrow'], ['content', 'Content'], ['wide', 'Wide'], ['full', 'Edge to edge']), def: 'content' },
  { key: 'align', type: 'select', label: 'Alignment', options: opt(['left', 'Left'], ['center', 'Center'], ['right', 'Right']), def: 'left' },
  { key: 'screen', type: 'toggle', label: 'As tall as the screen', hint: 'The section fills the screen on every device: desktops, tablets and phones. Its content stays where you set it below, however tall the screen is.', def: false },
  { key: 'spos', type: 'select', label: 'Content sits at the', options: opt(['start', 'Top'], ['center', 'Middle'], ['end', 'Bottom']), def: 'center', when: (st) => !!st.screen },
  { key: 'room', type: 'toggle', label: 'Space around the section', hint: 'Turn off to remove the space above, below and beside this section', def: true },
  { key: 'padTop', type: 'select', label: 'Space above', options: PAD, def: 'm', when: (s) => s.room },
  { key: 'padBottom', type: 'select', label: 'Space below', options: PAD, def: 'm', when: (s) => s.room },
  { key: 'vcol', type: 'color', label: 'Color before the video plays', hint: 'Shown until a YouTube or Vimeo video starts', def: '', clear: true },
  { key: 'line', type: 'toggle', label: 'Line above' },
  { key: 'show', type: 'select', label: 'Show on', options: opt(['all', 'All screens'], ['desktop', 'Desktop only'], ['mobile', 'Phones only']), def: 'all' },
  { key: 'anchor', type: 'text', label: 'Anchor name', ph: 'contact', hint: 'Lets links jump here with #contact' }
];

/* ---------- cleaning ---------- */
const str = (v, n) => String(v ?? '').replace(/\u0000/g, '').slice(0, n);
const mediaId = (v) => (typeof v === 'string' && (/^(demo:)?[\w-]{1,40}$/.test(v) || WEB_ID.test(v)) ? v : '');
const arr = (v, n) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object').slice(0, n);
export function cleanValue(f, v) {
  switch (f.type) {
    case 'text': return str(v ?? f.def, f.max || 500);
    case 'link': return str(v, 1000);
    case 'textarea': return str(v ?? f.def, f.max || 5000);
    case 'num': return v == null || v === '' || !Number.isFinite(+v) ? f.def ?? 0 : Math.min(f.max ?? 1e9, Math.max(f.min ?? -1e9, +v));
    case 'date': return /^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(v) ? (v.length === 10 ? v + 'T00:00' : v) : '';
    case 'coll': return /^\w{1,20}$/.test(v || '') ? v : '';
    case 'code': return str(v, 50000);
    case 'rich': return cleanRich(v, 100000);
    case 'media': return mediaId(v);
    case 'position': return /^[tcb][lcr]$/.test(v) ? v : f.def;
    case 'scheme': return cleanField({ ...f, type: 'select' }, v);
    case 'gallery': return arr(v, f.max).map((x) => ({ id: str(x.id, 20).replace(/\W/g, '') || uid(), media: mediaId(x.media), caption: str(x.caption, 500), href: str(x.href, 1000) })).filter((x) => x.media);
    case 'items': return arr(v, f.max).map((x) => ({ id: str(x.id, 20).replace(/\W/g, '') || uid(), ...cleanFields(f.fields, x) }));
    case 'section': return v && typeof v === 'object' ? cleanSection(v, true) : null;
    default: return cleanField(f, v);
  }
}
export const cleanFields = (fields, o) => Object.fromEntries(fields.map((f) => [f.key, cleanValue(f, o?.[f.key])]));

// `inside` marks a section that sits in a block. Those cannot hold blocks of their own.
export function cleanSection(s, inside) {
  const d = Object.hasOwn(SECTIONS, s?.type) && SECTIONS[s.type];
  if (!d || (inside === true && s.type === 'free')) return null;
  const out = { id: str(s.id, 20).replace(/\W/g, '') || uid(), type: s.type, hidden: !!s.hidden };
  if (d.variants) out.variant = d.variants.some(([v]) => v === s.variant) ? s.variant : d.variants[0][0];
  Object.assign(out, cleanFields(d.fields, s));
  if (s.type === 'free') { out.blocks = out.blocks.filter((b) => b.kind !== 'section' || b.sec); for (const b of out.blocks) { if (b.kind !== 'section') delete b.sec; if (!isHex(b.bg)) b.bg = ''; if (!isHex(b.ov)) b.ov = ''; b.grp = b.grp.replace(/\W/g, ''); } }
  out.style = cleanFields(STYLE_FIELDS, { ...d.style, ...(s.style || {}) });
  out.style.anchor = out.style.anchor.toLowerCase().replace(/[^\w-]/g, '');
  if (!isHex(out.style.bg)) out.style.bg = ''; if (!isHex(out.style.vcol)) out.style.vcol = '';
  if (s.type === 'free' && out.style.width !== 'content') regrid(out);
  return out;
}
// Every grid has the same cells, set by the site's content width. Grids that used to be narrower or wider are redrawn on it:
// a narrow one keeps its shape in the middle, and in an edge-to-edge one, pictures that touched the sides still reach them.
const EDGY = new Set(['image', 'shape', 'section', 'video']), SLIM = 680 / 1280;
function regrid(s) {
  const w = s.style.width; s.style.width = 'content';
  for (const b of s.blocks) {
    if (w === 'narrow') { const x = Math.round(b.x * SLIM + 12 * (1 - SLIM)); Object.assign(b, { x, w: Math.max(1, Math.min(25 - x, Math.round(b.w * SLIM))), y: Math.round(b.y * SLIM), h: Math.max(1, Math.round(b.h * SLIM)) }); }
    if (w === 'full' && EDGY.has(b.kind)) { const end = b.x + b.w; if (b.x <= 0) b.x = -1; b.w = (end >= 24 ? 25 : end) - b.x; }
  }
}
export const newSection = (type, extra = {}) => cleanSection({ type, ...structuredClone(SECTIONS[type].preset || {}), ...extra });
