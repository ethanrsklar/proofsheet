// More section types: content lists, the free layout, and everything that sells, books or signs people up.
import { esc, clamp, isHex, safeUrl, embedInfo, words, money, minor, zoned, fmtDate, slugify, webId, webVideo } from './util.js';
import { scheme, readableOn, contrast, mix } from './theme.js';
import { renderList, itemsOf, COLLECTIONS, eventWhen } from './collections.js';

const num = (v, d = 0) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : d);
const trap = '<div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>';
export const COLS = 24;
// The order blocks stack in on phones: top to bottom and left to right, unless the owner has rearranged them.
export const stackOrder = (l) => [...l].sort((a, b) => (a.ord >= 0 && b.ord >= 0 ? a.ord - b.ord : 0) || a.y - b.y || a.x - b.x).map((b) => b.id);
const SHAPES = { rect: '<rect width="100" height="100"/>', circle: '<ellipse cx="50" cy="50" rx="50" ry="50"/>', arch: '<path d="M0 100V50A50 50 0 0 1 100 50V100z"/>', tri: '<path d="M50 0L100 100H0z"/>', star: '<path d="M50 0L61 35 98 35 68 57 79 92 50 70 21 92 32 57 2 35 39 35z"/>', blob: '<path d="M58 3C78 6 98 22 97 46S84 92 56 97 8 84 3 56 12 14 30 6 46 1 58 3z"/>', drop: '<path d="M50 0C70 30 92 48 92 66A42 34 0 0 1 8 66C8 48 30 30 50 0z"/>' };
const TONE = { accent: 'var(--a1)', accent2: 'var(--a2)', fg: 'var(--fg)', bg: 'var(--pg)', tint: 'var(--tint)', line: 'var(--line)' };

export const more = ({ opt, HEAD, BTN, RATIOS, heading, button, buttons, empty, videoItem, clip, playBtn, devices, SECTIONS }) => {
  const tones = (d) => ({ key: 'tone', type: 'select', label: 'Color', options: opt(['accent', 'Accent'], ['accent2', 'Second accent'], ['fg', 'Text'], ['bg', 'Background'], ['tint', 'Tint'], ['line', 'Line']), def: d });
  const k = (...a) => (b) => a.includes(b.kind), not = (...a) => (b) => !a.includes(b.kind);
  const hid = (key, def) => ({ key, type: 'num', def, min: -20, max: 400, hidden: true });
  return {
    listing: {
      label: 'Content list', group: 'Collections', hint: 'Posts, products, events or projects from any collection on your site', style: { width: 'content' },
      variants: opt(['grid', 'Grid'], ['list', 'List'], ['wall', 'Wall'], ['carousel', 'Carousel'], ['lines', 'Lines'], ['feature', 'First one large'], ['chapters', 'Course chapters']),
      fields: [HEAD, { key: 'source', type: 'coll', label: 'Show items from' }, { key: 'count', type: 'range', label: 'How many', min: 1, max: 60, step: 1, def: 12 }, { key: 'more', type: 'toggle', label: 'Show more button', def: true }, { key: 'filter', type: 'toggle', label: 'Category buttons' }, { key: 'cat', type: 'text', label: 'Only this category' }, { key: 'tag', type: 'text', label: 'Only this tag' }, { key: 'featured', type: 'toggle', label: 'Only featured items' },
        { key: 'when', type: 'select', label: 'Events', options: opt(['next', 'Upcoming'], ['past', 'Past'], ['all', 'All']), def: 'next' }, { key: 'order', type: 'select', label: 'Order', options: opt(['auto', 'As in the collection'], ['reverse', 'Reversed'], ['az', 'By name'], ['mix', 'Mixed']), def: 'auto' },
        { key: 'columns', type: 'range', label: 'Columns', min: 1, max: 6, step: 1, def: 3, when: (s) => ['grid', 'wall', 'carousel', 'feature'].includes(s.variant) }, { key: 'gap', type: 'range', label: 'Gap', min: 0, max: 80, step: 2, unit: 'px', def: 28 }, { key: 'ratio', type: 'select', label: 'Crop', options: RATIOS, def: '4/3' },
        { key: 'showImage', type: 'toggle', label: 'Show images', def: true }, { key: 'swap', type: 'toggle', label: 'Show the second photo on hover', hint: 'For products with more than one photo', def: false, when: (s) => s.showImage !== false }, { key: 'showText', type: 'toggle', label: 'Show descriptions', def: true }, { key: 'showDate', type: 'toggle', label: 'Show dates and authors', def: true }, { key: 'showPrice', type: 'toggle', label: 'Show prices', def: true }],
      render: (c, s) => { const b = renderList(c, s); return heading(c, s) + (b || empty(c, 'Choose a collection in the panel')); }
    },
    free: {
      label: 'Blocks', group: 'Intro', hint: 'A grid you can put anything on', style: { width: 'content' },
      variants: opt(['grid', 'Blocks']),
      fields: [{ key: 'blocks', type: 'items', label: 'Blocks', max: 80, title: 'name', hidden: true, fields: [
        { key: 'kind', type: 'select', label: 'Type', options: opt(['heading', 'Heading'], ['text', 'Text'], ['image', 'Image'], ['video', 'Video'], ['button', 'Button'], ['quote', 'Quote'], ['shape', 'Shape'], ['line', 'Line'], ['social', 'Social links'], ['embed', 'Embed'], ['code', 'Custom HTML'], ['section', 'Section']), def: 'text', hidden: true }, { key: 'sec', type: 'section', hidden: true },
        { key: 'words', type: 'textarea', label: 'Heading', when: k('heading') }, { key: 'body', type: 'rich', label: 'Text', when: k('text') }, { key: 'quote', type: 'textarea', label: 'Quote', when: k('quote') }, { key: 'by', type: 'text', label: 'Said by', when: k('quote') }, { key: 'html', type: 'code', label: 'HTML', when: k('code') },
        { key: 'media', type: 'media', label: 'Image or video', accept: 'visual', when: k('image') }, { key: 'mmedia', type: 'media', label: 'On phones, show instead', accept: 'visual', hint: 'A different image or video for phones, such as a vertical cut. Leave empty to show the same one.', when: (b) => b.kind === 'image' && !!b.media }, { key: 'url', type: 'text', label: 'Link to show', ph: 'YouTube, Vimeo, Spotify, Maps', when: k('video', 'embed') }, { key: 'loop', type: 'toggle', label: 'Play silently on a loop', when: k('video') }, { key: 'btn', type: 'text', label: 'Button text', def: 'Button', when: k('button') }, { key: 'href', type: 'link', label: 'Link', when: k('button', 'image', 'shape') }, { key: 'newTab', type: 'toggle', label: 'Open in a new tab', def: false, when: k('button') }, { key: 'name', type: 'text', label: 'Name', hint: 'Shown in the list of blocks. Only you see it.' },
        ...[{ key: 'size', type: 'select', label: 'Size', options: opt(['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Huge'], ['xxl', 'Giant']), def: 'm', when: k('heading', 'text', 'quote') }, { key: 'align', type: 'select', label: 'Align', options: opt(['left', 'Left'], ['center', 'Center'], ['right', 'Right']), def: 'left', when: k('heading', 'text', 'button', 'quote', 'social') }, { key: 'stretch', type: 'toggle', label: 'Fill the block', def: true, when: k('button') },
          { key: 'fit', type: 'select', label: 'Fit', options: opt(['cover', 'Fill'], ['contain', 'Whole']), def: 'cover', when: k('image') }, { key: 'crop', type: 'select', label: 'Cut-out', options: opt(['none', 'None'], ['circle', 'Circle'], ['arch', 'Arch'], ['blob', 'Blob']), def: 'none', when: k('image') },
          { key: 'ov', type: 'color', label: 'Color over the image', def: '', clear: true, when: k('image') }, { key: 'ova', type: 'range', label: 'Strength', min: 5, max: 100, step: 5, unit: '%', def: 40, when: (b) => b.kind === 'image' && !!b.ov }, { key: 'mix', type: 'select', label: 'Blend', options: opt(['normal', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['color', 'Color']), def: 'normal', when: (b) => b.kind === 'image' && !!b.ov },
          { key: 'shape', type: 'select', label: 'Shape', options: opt(['rect', 'Rectangle'], ['circle', 'Circle'], ['arch', 'Arch'], ['tri', 'Triangle'], ['star', 'Star'], ['blob', 'Blob'], ['drop', 'Drop']), def: 'rect', when: k('shape') }, { ...tones('accent'), when: k('shape', 'line') },
          { key: 'bg', type: 'color', label: 'Background', def: '', clear: true, when: not('shape', 'line', 'image') }, { key: 'pad', type: 'range', label: 'Padding', min: 0, max: 100, step: 2, unit: 'px', def: 0, when: not('shape', 'line', 'image') }, { key: 'rad', type: 'range', label: 'Rounded corners', min: 0, max: 100, step: 2, unit: 'px', def: 0, when: not('shape', 'line') }, { key: 'rim', type: 'toggle', label: 'Outline', when: not('shape', 'line') }, { key: 'lift', type: 'toggle', label: 'Shadow', when: not('shape', 'line') },
          { key: 'fade', type: 'range', label: 'Opacity', min: 5, max: 100, step: 5, unit: '%', def: 100 }, { key: 'turn', type: 'range', label: 'Rotate', min: -180, max: 180, step: 1, unit: '°', def: 0 }].map((f) => ({ ...f, tab: 'Design' })),
        ...[{ key: 'va', type: 'select', label: 'Vertical alignment', options: opt(['top', 'Top'], ['mid', 'Middle'], ['end', 'Bottom']), def: 'top', when: not('shape', 'line', 'image') }, { key: 'pin', type: 'toggle', label: 'Stay in view while scrolling' }, { key: 'on', type: 'select', label: 'Show on', options: opt(['all', 'All screens'], ['desktop', 'Desktop only'], ['mobile', 'Phones only']), def: 'all' }].map((f) => ({ ...f, tab: 'Layout' })),
        ...[{ key: 'anim', type: 'select', label: 'Animation', hint: 'Plays once, when the block scrolls into view. Visitors who ask for less motion see the block straight away.', options: opt(['none', 'None'], ['fade', 'Fade in'], ['rise', 'Rise'], ['drop', 'Drop in'], ['left', 'Slide from the left'], ['right', 'Slide from the right'], ['zoom', 'Zoom in'], ['pop', 'Pop'], ['blur', 'Come into focus'], ['wipe', 'Wipe'], ['tilt', 'Tilt in']), def: 'none' },
          { key: 'animd', type: 'range', label: 'Delay', min: 0, max: 2, step: 0.1, unit: 's', def: 0, when: (b) => b.anim && b.anim !== 'none' },
          { key: 'animt', type: 'select', label: 'Speed', options: opt(['quick', 'Quick'], ['normal', 'Normal'], ['slow', 'Slow']), def: 'normal', when: (b) => b.anim && b.anim !== 'none' }].map((f) => ({ ...f, tab: 'Animation' })),
        hid('x', 0), hid('y', 0), hid('w', 8), hid('h', 6), hid('tx', 0), hid('ty', 0), hid('tw', 0), hid('th', 0), hid('mx', 0), hid('my', 0), hid('mw', 8), hid('mh', 4), hid('ord', -1), { key: 'grp', type: 'text', max: 12, hidden: true }] },
        { key: 'rows', type: 'range', label: 'Rows', min: 1, max: 120, step: 1, def: 16, hint: 'The grid grows when blocks need more' }, { key: 'mrows', type: 'range', label: 'Height on phones', min: 0, max: 120, step: 1, unit: ' rows', def: 0, hint: '0 fits the blocks. Or drag the height handle in phone view.' }, { key: 'gap', type: 'range', hidden: true, label: 'Gap between blocks', min: 0, max: 40, step: 1, unit: 'px', def: 0 }, { key: 'fill', type: 'range', label: 'Section height', min: 0, max: 100, step: 5, unit: '% of screen', def: 0, hint: '0 fits the blocks. 100 fills the screen.' }, { key: 'vpos', type: 'select', label: 'Blocks sit at the', options: opt(['start', 'Top'], ['center', 'Middle'], ['end', 'Bottom']), def: 'center', when: (s) => s.fill > 0 },
        { key: 'guide', type: 'toggle', label: 'Show the grid while editing', def: true, hint: 'Or press G' }, { key: 'tablet', type: 'select', label: 'On tablets', options: opt(['auto', 'Follow the desktop layout'], ['custom', 'My own layout']), def: 'auto', hint: 'Moving or resizing a block in the tablet view switches this to your own layout. Tablet changes leave the desktop layout alone, and desktop changes leave it alone too.' }, { key: 'trows', type: 'num', min: 0, max: 120, def: 0, hidden: true }, { key: 'phone', type: 'select', label: 'On phones', options: opt(['auto', 'Stack blocks'], ['custom', 'My own layout']), def: 'auto', hint: 'Dragging in the phone view switches this to your own layout' }, { key: 'stack', type: 'range', label: 'Gap when stacked', min: 0, max: 80, step: 2, unit: 'px', def: 22, when: (s) => s.phone !== 'custom' }],
      preset: { gap: 12, blocks: [{ kind: 'heading', name: 'Heading', words: 'Put it\nanywhere', size: 'xl', x: 0, y: 2, w: 13, h: 6, ord: 0 }, { kind: 'text', name: 'Text', body: '<p>Drag these blocks around. Pull an edge or a corner to resize.</p>', x: 0, y: 9, w: 9, h: 3, ord: 1 }, { kind: 'button', name: 'Button', btn: 'Say hello', x: 0, y: 12, w: 5, h: 2, ord: 2 }, { kind: 'shape', name: 'Shape', shape: 'blob', tone: 'accent2', x: 14, y: 1, w: 10, h: 14, ord: 3 }] },
      render(c, s) {
        const order = stackOrder(s.blocks), first = c.first, full = s.style.width === 'full', tab = s.tablet === 'custom'; let titled = false;
        const html = s.blocks.map((b, i) => {
          const m = b.kind === 'image' && c.media(b.media); let x = '';
          if (b.kind === 'heading') { x = c.text(s, `blocks.${i}.words`, first && !titled ? 'h1' : 'h2', `h1 sz-${b.size} ${b.size === 's' ? 'h3' : ''}`, 'Heading'); titled = true; }
          if (b.kind === 'text') x = c.rich(s, `blocks.${i}.body`, `fz-${b.size}`, 'Text');
          if (b.kind === 'quote') x = b.quote || c.edit ? `<figure class="fq">${c.text(s, `blocks.${i}.quote`, 'blockquote', `h3 fz-${b.size}`, 'Quote')}${b.by || c.edit ? `<figcaption>${c.text(s, `blocks.${i}.by`, 'span', 'meta', 'Name')}</figcaption>` : ''}</figure>` : '';
          if (b.kind === 'image') { const v = m ? devices(c, m, c.media(b.mmedia), (x) => (x.kind === 'video' ? clip(c, x) : c.img(x, { sizes: `(max-width:720px) 100vw, ${Math.round((b.w / COLS) * 100)}vw`, r: '', eager: first }))) : empty(c, 'Choose an image'); x = `<div class="im fit-${b.fit} cr-${b.crop}">${b.href && !c.edit ? `<a ${c.href(b.href)}>${v}</a>` : v}${isHex(b.ov) ? `<i class="ov" style="background:${b.ov};opacity:${b.ova / 100};mix-blend-mode:${b.mix}"></i>` : ''}</div>`; }
          if (b.kind === 'button') x = `<div class="fbtn${b.stretch ? '' : ' own'}">${button(c, b)}</div>`;
          if (b.kind === 'shape') { x = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style="fill:${TONE[b.tone]}">${SHAPES[b.shape]}</svg>`; if (b.href && !c.edit) x = `<a ${c.href(b.href)} aria-label="${esc(b.name || 'Link')}">${x}</a>`; }
          if (b.kind === 'line') x = `<hr style="border-color:${TONE[b.tone]}">`;
          if (b.kind === 'social') x = c.socials() || empty(c, 'Add social links in the footer settings');
          if (b.kind === 'video') x = videoItem(c, { url: b.url, loop: b.loop }, '16/9');
          if (b.kind === 'embed' && webId(b.url)) { const w = webVideo(webId(b.url)); x = `<div class="im">${playBtn(c, w, b.name, `${w.w}/${w.h}`)}</div>`; } else if (b.kind === 'embed') { const e = embedInfo(b.url); x = e && !c.edit ? `<iframe class="emb" src="${esc(e.src)}" title="${esc(e.type)}" loading="lazy"></iframe>` : empty(c, e ? e.type[0].toUpperCase() + e.type.slice(1) : 'Paste a link in the panel'); }
          if (b.kind === 'code') x = c.edit ? empty(c, b.html ? 'Custom HTML runs on your published site' : 'Add HTML in the panel') : c.allowCode ? b.html : '';
          if (b.kind === 'section') {
            const q = b.sec, d = q && SECTIONS[q.type]; if (!d) return ''; c.first = first && !titled; if (q.type === 'hero') titled = true; c.bare = true; x = d.render(c, q); c.bare = false; c.first = first;
            if (x || c.edit) x = `<div class="nest s-${q.type} w-${q.type === 'hero' || full ? 'full' : 'content'} al-${q.style.align}"${c.edit ? ` data-n="${q.id}"` : ''}>${x || empty(c, d.label)}</div>`;
          }
          if (!x && !c.edit) return '';
          const z = (a, lo, hi) => Math.round(clamp(a, lo, hi)), mob = s.phone === 'custom'; const bx = z(b.x, -1, COLS), bw = z(b.w, 1, COLS + 1 - bx), mx = z(b.mx, -1, 8), mw = z(b.mw, 1, 9 - mx);
          // Tablets have their own place for the block once the section has a tablet layout. A block without one yet uses its desktop place.
          const own = tab && b.tw > 0, kx = own ? z(b.tx, -1, COLS) : bx, kw = own ? z(b.tw, 1, COLS + 1 - kx) : bw, ky = z(own ? b.ty : b.y, 0, 400), kh = z(own ? b.th : b.h, 1, 400); const edge = full && ['image', 'shape', 'section', 'video'].includes(b.kind);
          const bg = isHex(b.bg) ? scheme(b.bg, readableOn(b.bg, c.doc.theme.fg, c.doc.theme.bg), contrast(c.doc.theme.accent, b.bg) >= 3 ? c.doc.theme.accent : readableOn(b.bg, c.doc.theme.fg, c.doc.theme.bg), mix(b.bg, readableOn(b.bg, c.doc.theme.fg, c.doc.theme.bg), 0.08)) + 'background:var(--bg);color:var(--fg);' : '';
          const cls = ['fb', 'fb-' + b.kind, b.anim && b.anim !== 'none' && 'an an-' + b.anim, 'al-' + b.align, b.pin && 'pin', b.va !== 'top' && 'va-' + b.va, b.rim && 'rim', b.lift && 'lift', b.rad && 'rnd', b.on !== 'all' && 'on-' + b.on, (bx < 0 || (edge && bx === 0)) && 'bl', (bx + bw > COLS || (edge && bx + bw === COLS)) && 'br', b.kind === 'button' && b.w >= 16 && 'bw'].filter(Boolean).join(' ');
          return `<div class="${cls}" id="block-${esc(b.id)}"${c.edit ? ` data-b="${b.id}" data-k="${b.kind}" data-sz="${b.size}"${b.grp ? ` data-g="${b.grp}"` : ''}` : ''} style="${b.anim && b.anim !== 'none' ? `--ad:${Math.round(clamp(+b.animd || 0, 0, 2) * 10) / 10}s;--at:${{ quick: 0.5, slow: 1.4 }[b.animt] || 0.85}s;` : ''}--x:${bx + 2};--y:${z(b.y, 0, 400) + 1};--w:${bw};--h:${z(b.h, 1, 400)};${tab ? `--kx:${kx + 2};--ky:${ky + 1};--kw:${kw};--kh:${kh};` : ''}${b.kind === 'heading' ? `--wl:${Math.max(1, ...b.words.split(/\s+/).map((w) => w.length))};` : ''}${mob ? `--mx:${mx + 2};--my:${z(b.my, 0, 600) + 1};--mw:${mw};--mh:${z(b.mh, 1, 400)};` : `--o:${order.indexOf(b.id)};--mr:${(b.w / Math.max(1, b.h) / 0.6).toFixed(3)};`}${bg}${b.pad && !['shape', 'line', 'image'].includes(b.kind) ? `padding:${b.pad}px;` : ''}${b.rad && b.kind !== 'shape' && b.kind !== 'line' ? `border-radius:${b.rad}px;` : ''}${b.fade < 100 ? `opacity:${b.fade / 100};` : ''}${b.turn ? `rotate:${b.turn}deg;` : ''}">${x}</div>`;
        }).join('');
        return html || c.edit ? `<div class="fgw"><div class="fg ph-${s.phone}${s.tablet === 'custom' ? ' tb-custom' : ''}${c.edit && s.guide ? ' guide' : ''}${s.fill ? ' fill' + (s.vpos !== 'start' ? ' vp-' + s.vpos : '') : ''}"${c.edit ? ' data-free' : ''} style="--rows:${s.rows};${s.tablet === 'custom' ? `--trows:${s.trows || s.rows};` : ''}${s.mrows ? `--mrows:${s.mrows};` : ''}--sg:${s.stack}px;${s.fill ? `--fill:${s.fill};--vp:${s.vpos}` : ''}">${html}</div></div>` : '';
      }
    },
    newsletter: {
      label: 'Newsletter sign-up', group: 'Business', hint: 'Collects email addresses for your mailing list', style: { width: 'content', scheme: 'tint' }, variants: opt(['row', 'One line'], ['stack', 'Stacked']),
      fields: [HEAD, { key: 'text', type: 'rich', label: 'Text' }, { key: 'name', type: 'toggle', label: 'Ask for a name' }, { key: 'btn', type: 'text', label: 'Button text', def: 'Sign up' }, { key: 'done', type: 'text', label: 'Message after signing up', def: 'Thanks. You are on the list.' }, { key: 'endpoint', type: 'text', label: 'Sign-up form address', ph: 'https://', hint: 'GitHub Pages cannot store addresses. Paste the form address from Mailchimp, Buttondown or similar.', when: () => !!globalThis.PROOFSHEET_LOCAL }],
      preset: { heading: 'Stay in the loop', text: '<p>New work and dates, now and then.</p>' },
      render(c, s) {
        const ext = c.static ? safeUrl(s.endpoint) : ''; const id = 'n-' + s.id;
        const f = c.static && !ext ? empty(c, 'Add your sign-up form address in the panel') : `<form class="cf nl nl-${s.variant}" method="post" ${ext ? `data-ext action="${esc(ext)}"` : `action="/_ps/join" data-join="newsletter" data-done="${esc(s.done)}"`}>${trap}${s.name ? `<div class="fd"><label for="${id}n">Name</label><input id="${id}n" name="name" autocomplete="name" maxlength="80"></div>` : ''}<div class="fd"><label for="${id}">Email</label><input type="email" id="${id}" name="email" required autocomplete="email"></div><div class="fd"><button class="btn">${esc(s.btn)}</button></div><p class="fmsg" role="status"></p></form>`;
        return f || c.edit ? heading(c, s) + c.rich(s, 'text', 'prose', '') + f : '';
      }
    },
    booking: {
      label: 'Appointments', group: 'Business', hint: 'Visitors choose a service and a free time', style: { width: 'content' }, server: true,
      fields: [HEAD, { key: 'text', type: 'rich', label: 'Text' }, { key: 'only', type: 'text', label: 'Only these types', hint: 'Names from Scheduling, separated by commas. Empty shows all.' }], preset: { heading: 'Book a time' },
      render(c, s) {
        const only = words(s.only).map((x) => x.toLowerCase()); const l = c.doc.booking.services.filter((x) => x.name && (!only.length || only.includes(x.name.toLowerCase()))); const cur = c.doc.store.currency;
        if (c.static) return ''; if (!l.length) return heading(c, s) + empty(c, 'Add appointment types under Scheduling');
        return `${heading(c, s)}${c.rich(s, 'text', 'prose', '')}<div class="bk" data-booking><div class="bkl">${l.map((x) => `<button type="button" data-service="${x.id}" data-ask="${esc(x.ask)}"><strong>${esc(x.name)}</strong><span class="meta">${x.mins} minutes${x.price > 0 ? `, ${esc(money(minor(x.price, cur), cur, c.doc.lang))}` : ''}${x.place ? `, ${esc(x.place)}` : ''}</span>${x.body ? `<span class="pre">${esc(x.body)}</span>` : ''}</button>`).join('')}</div><div class="bkt" hidden></div></div>`;
      }
    },
    plans: {
      label: 'Membership plans', group: 'Business', hint: 'Join buttons for each of your plans', style: { width: 'content' }, server: true, fields: [HEAD, { key: 'text', type: 'rich', label: 'Text' }, { key: 'btn', type: 'text', label: 'Button text', def: 'Join' }], preset: { heading: 'Become a member' },
      render(c, s) {
        const l = c.doc.members.plans.filter((p) => p.name && !p.off), cur = c.doc.store.currency; if (c.static) return ''; if (!c.doc.members.on || !l.length) return c.edit ? heading(c, s) + empty(c, 'Turn on members and add plans under Contacts') : '';
        return `${heading(c, s)}${c.rich(s, 'text', 'intro', '')}<div class="svs sv-columns" style="--n:${Math.min(4, l.length)}">${l.map((p) => `<div class="sv"><h3 class="h3">${esc(p.name)}</h3><p class="price">${p.price > 0 ? `${esc(money(minor(p.price, cur), cur, c.doc.lang))}${{ month: ' a month', year: ' a year' }[p.every] || ''}` : 'Free'}</p><ul class="tick">${p.body.split('\n').filter((x) => x.trim()).map((x) => `<li>${esc(x)}</li>`).join('')}</ul><a class="btn" href="/account?plan=${p.id}">${esc(s.btn)}</a></div>`).join('')}</div>`;
      }
    },
    donate: {
      label: 'Donations', group: 'Business', hint: 'Set amounts, or let people choose', style: { width: 'narrow', align: 'center' },
      fields: [HEAD, { key: 'text', type: 'rich', label: 'Text' }, { key: 'amounts', type: 'text', label: 'Amounts', def: '10, 25, 50, 100' }, { key: 'own', type: 'toggle', label: 'Let people enter an amount', def: true }, { key: 'monthly', type: 'toggle', label: 'Offer monthly donations', server: true }, { key: 'goal', type: 'num', label: 'Goal', min: 0, max: 1e9, hint: 'Shows a progress bar. 0 hides it.', server: true }, { key: 'btn', type: 'text', label: 'Button text', def: 'Donate' }, { key: 'pay', type: 'text', label: 'Donation link', ph: 'https://', hint: 'From PayPal, Stripe or similar. The button opens it.' }], preset: { heading: 'Support the work' },
      render(c, s) {
        const cur = c.doc.store.currency, am = words(s.amounts).map(Number).filter((n) => n > 0), pay = safeUrl(s.pay), got = c.raised?.[s.id] || 0; const head = heading(c, s) + c.rich(s, 'text', 'prose', '');
        if (pay) return `${head}<div class="btns"><a class="btn" href="${esc(pay)}" target="_blank" rel="noopener">${esc(s.btn)}</a></div>`; if (c.static) return c.edit ? head + empty(c, 'Add a donation link in the panel') : '';
        const g = minor(s.goal, cur);
        return `${head}${g ? `<div class="goal"><i style="width:${Math.min(100, (got / g) * 100).toFixed(1)}%"></i></div><p class="meta">${esc(money(got, cur, c.doc.lang))} of ${esc(money(g, cur, c.doc.lang))}</p>` : ''}<form class="dn" data-donate="${s.id}" data-page="${c.page?.id || ''}"><div class="dna">${am.map((n, i) => `<label><input type="radio" name="amount" value="${minor(n, cur)}"${i ? '' : ' checked'}><span>${esc(money(minor(n, cur), cur, c.doc.lang))}</span></label>`).join('')}${s.own ? `<label class="own"><input type="number" name="own" min="1" step="any" placeholder="Other" aria-label="Other amount"></label>` : ''}</div>${s.monthly ? '<label class="mon"><input type="checkbox" name="monthly"> Give every month</label>' : ''}<button class="btn">${esc(s.btn)}</button><p class="fmsg" role="status"></p></form>`;
      }
    },
    search: {
      label: 'Search', group: 'Collections', hint: 'Finds pages, posts and products on your site', style: { width: 'narrow' }, fields: [HEAD, { key: 'ph', type: 'text', label: 'Hint text', def: 'Search this site' }],
      render: (c, s) => `${heading(c, s)}<form class="sf" role="search" data-search><input type="search" name="q" placeholder="${esc(s.ph)}" aria-label="${esc(s.ph)}"><button class="btn">Search</button></form><div class="sr2" aria-live="polite"></div>`
    },
    archive: {
      label: 'Archive', group: 'Collections', hint: 'Links to categories, tags or months', style: { width: 'content' }, variants: opt(['cats', 'Categories'], ['tags', 'Tag cloud'], ['months', 'Months']), fields: [HEAD, { key: 'source', type: 'coll', label: 'From' }],
      render(c, s) {
        const id = s.source || c.page?.id, coll = c.doc.pages.find((p) => p.id === id); if (!coll?.coll) return heading(c, s) + empty(c, 'Choose a collection in the panel');
        const n = new Map(); const add = (key, label) => { const x = n.get(key) || [label, 0]; x[1]++; n.set(key, x); };
        for (const p of itemsOf(c.doc, id)) { if (s.variant === 'months') { const d = coll.coll === 'events' ? p.data.start : p.date; if (d) add(d.slice(0, 7), fmtDate(zoned(d.slice(0, 7) + '-15', 'UTC'), 'UTC', c.doc.lang, { month: 'long', year: 'numeric' })); } else for (const x of words(s.variant === 'tags' ? p.data.tags : p.data.cats)) add(slugify(x), x); }
        const l = [...n].sort((a, b) => (s.variant === 'months' ? (a[0] < b[0] ? 1 : -1) : a[1][0].localeCompare(b[1][0]))), top = Math.max(1, ...l.map((x) => x[1][1]));
        return heading(c, s) + (l.length ? `<ul class="arc arc-${s.variant}">${l.map(([key, [label, q]]) => `<li><a ${c.href(`page:${id}#${{ cats: 'cat', tags: 'tag', months: 'month' }[s.variant]}-${key}`)}${s.variant === 'tags' ? ` style="font-size:${(0.9 + (q / top) * 0.9).toFixed(2)}em"` : ''}>${esc(label)}</a> <span class="meta">${q}</span></li>`).join('')}</ul>` : empty(c, 'Nothing to show yet'));
      }
    },
    calendar: {
      label: 'Calendar', group: 'Collections', hint: 'A month view of your events', style: { width: 'content' }, fields: [HEAD, { key: 'source', type: 'coll', label: 'Events from', only: 'events' }, { key: 'monday', type: 'toggle', label: 'Start weeks on Monday' }],
      render(c, s) {
        const id = s.source || c.page?.id, coll = c.doc.pages.find((p) => p.id === id); if (coll?.coll !== 'events') return heading(c, s) + empty(c, 'Choose an events page in the panel');
        const l = itemsOf(c.doc, id).filter((p) => p.data.start);
        return `${heading(c, s)}<div class="cal" data-cal="${s.monday ? 1 : 0}" data-lang="${esc(c.doc.lang)}">${l.length ? `<ul class="crs">${l.map((p) => `<li><a class="cr" ${c.href('page:' + p.id)} data-day="${esc(p.data.start.slice(0, 10))}" data-end="${esc((p.data.end || p.data.start).slice(0, 10))}"><span class="meta">${esc(eventWhen(c, p.data))}</span><span class="ct">${esc(p.title)}</span><span class="meta cd">${esc(p.data.venue)}</span></a></li>`).join('')}</ul>` : '<p class="meta">No events yet.</p>'}</div>`;
      }
    },
    chart: {
      label: 'Chart', group: 'Business', hint: 'Bars, a line or a pie from your own numbers', style: { width: 'content' }, variants: opt(['bar', 'Bars'], ['line', 'Line'], ['pie', 'Pie']), fields: [HEAD, { key: 'rows', type: 'textarea', label: 'Numbers', hint: 'One on each line: label, value', def: 'Spring, 12\nSummer, 30\nFall, 22\nWinter, 9' }, { key: 'unit', type: 'text', label: 'Unit after each number' }],
      render(c, s) {
        const d = s.rows.split('\n').map((x) => { const i = x.lastIndexOf(','); return [x.slice(0, i).trim(), num(x.slice(i + 1))]; }).filter((x) => x[0]).slice(0, 40); if (!d.length) return heading(c, s) + empty(c, 'Add some numbers in the panel');
        const max = Math.max(...d.map((x) => x[1]), 1e-9), f = (n) => esc(n.toLocaleString(c.doc.lang) + (s.unit ? (/^[%a-z]/i.test(s.unit) && s.unit !== '%' ? ' ' : '') + s.unit : '')); let g = '';
        if (s.variant === 'bar') g = `<ul class="chb" style="--n:${d.length}">${d.map(([l, v]) => `<li><b>${f(v)}</b><i style="height:${Math.max(1, (Math.max(0, v) / max) * 100).toFixed(1)}%"></i><span>${esc(l)}</span></li>`).join('')}</ul>`;
        else if (s.variant === 'line') { const X = (i) => (d.length > 1 ? 4 + (i / (d.length - 1)) * 92 : 50), Y = (v) => 92 - (Math.max(0, v) / max) * 78; g = `<div class="chl"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M${d.map((x, i) => `${X(i).toFixed(2)} ${Y(x[1]).toFixed(2)}`).join('L')}" fill="none" stroke="var(--a1)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>${d.map(([l, v], i) => `<span style="left:${X(i).toFixed(2)}%;top:${Y(v).toFixed(2)}%"><b>${f(v)}</b><em>${esc(l)}</em></span>`).join('')}</div>`; }
        else { const sum = d.reduce((a, x) => a + Math.max(0, x[1]), 0) || 1; let at = 0; const col = (i) => `color-mix(in srgb,var(--a1) ${100 - (i / Math.max(1, d.length - 1)) * 100}%,var(--a2))`; g = `<div class="chp"><div style="background:conic-gradient(${d.map(([, v], i) => { const a = at; at += (Math.max(0, v) / sum) * 100; return `var(--bg) ${a.toFixed(2)}% ${(a + 0.3).toFixed(2)}%,${col(i)} ${(a + 0.3).toFixed(2)}% ${at.toFixed(2)}%`; }).join(',')})"></div><ul>${d.map(([l, v], i) => `<li><i style="background:${col(i)}"></i>${esc(l)} <span class="meta">${f(v)}</span></li>`).join('')}</ul></div>`; }
        return heading(c, s) + g;
      }
    },
    countdown: {
      label: 'Countdown', group: 'More', hint: 'Days, hours and minutes until a date', style: { width: 'content', align: 'center' }, fields: [HEAD, { key: 'at', type: 'date', label: 'Counts down to' }, { key: 'over', type: 'text', label: 'Message when it ends', def: 'It is here.' }, { key: 'buttons', type: 'items', label: 'Buttons', max: 2, title: 'btn', fields: BTN }],
      render(c, s) { const t = zoned(s.at, c.doc.tz); if (!Number.isFinite(t)) return heading(c, s) + empty(c, 'Choose a date in the panel'); const l = Math.max(0, t - Date.now()); const p = [['Days', l / 864e5], ['Hours', (l / 36e5) % 24], ['Minutes', (l / 6e4) % 60], ['Seconds', (l / 1e3) % 60]]; return `${heading(c, s)}<div class="cdn" data-to="${t}" data-over="${esc(s.over)}" role="timer">${p.map(([n, v]) => `<div><b class="h1 sz-m">${String(Math.floor(v)).padStart(2, '0')}</b><span class="meta">${n}</span></div>`).join('')}</div>${buttons(c, s.buttons)}`; }
    },
    tabs: {
      label: 'Tabs', group: 'Text', hint: 'Several texts in one place', style: { width: 'content' }, fields: [HEAD, { key: 'items', type: 'items', label: 'Tabs', max: 10, title: 'title', fields: [{ key: 'title', type: 'text', label: 'Title' }, { key: 'body', type: 'textarea', label: 'Text' }, { key: 'media', type: 'media', label: 'Image', accept: 'image' }] }], preset: { items: [{ title: 'First', body: 'Text for the first tab.' }, { title: 'Second', body: 'Text for the second tab.' }] },
      render: (c, s) => `${heading(c, s)}<div class="tabs" data-tabs><div class="cfil" role="tablist">${s.items.map((t, i) => `<button type="button" role="tab" id="t${s.id}${i}" aria-controls="p${s.id}${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${esc(t.title || 'Tab')}</button>`).join('')}</div>${s.items.map((t, i) => { const m = c.media(t.media); return `<div role="tabpanel" id="p${s.id}${i}" aria-labelledby="t${s.id}${i}"${i ? ' hidden' : ''}>${m ? `<div class="im">${c.img(m, { sizes: '(max-width:800px) 100vw, 50vw' })}</div>` : ''}${c.text(s, `items.${i}.body`, 'p', 'pre prose', 'Text')}</div>`; }).join('')}</div>`
    },
    menu: {
      label: 'Menu or price list', group: 'Business', hint: 'For food, drinks or long price lists', style: { width: 'content' }, variants: opt(['one', 'One column'], ['two', 'Two columns']), fields: [HEAD, { key: 'body', type: 'textarea', label: 'Items', max: 20000, hint: 'Start a group with #. Write each item as: name | price | description', def: '# Small plates\nOlives | 6 | Warm, with orange\nBread | 5\n# Large plates\nRoast squash | 18 | Sage, brown butter' }],
      render(c, s) { const g = []; for (const l of s.body.split('\n').map((x) => x.trim()).filter(Boolean)) { if (l[0] === '#') g.push([l.replace(/^#+\s*/, ''), []]); else { if (!g.length) g.push(['', []]); g.at(-1)[1].push(l.split('|').map((x) => x.trim())); } } return `${heading(c, s)}<div class="mnu mnu-${s.variant}">${g.map(([t, l]) => `<section>${t ? `<h3 class="h3">${esc(t)}</h3>` : ''}<ul>${l.map(([n, p, d]) => `<li><p><span>${esc(n)}</span>${p ? `<i></i><span>${esc(p)}</span>` : ''}</p>${d ? `<p class="meta">${esc(d)}</p>` : ''}</li>`).join('')}</ul></section>`).join('')}</div>`; }
    },
    map: {
      label: 'Map', group: 'More', hint: 'Shows an address on Google Maps', style: { width: 'content' }, fields: [HEAD, { key: 'address', type: 'text', label: 'Address' }, { key: 'zoom', type: 'range', label: 'Zoom', min: 3, max: 20, step: 1, def: 14 }, { key: 'height', type: 'range', label: 'Height', min: 200, max: 900, step: 20, unit: 'px', def: 420 }],
      render: (c, s) => heading(c, s) + (!s.address ? empty(c, 'Type an address in the panel') : c.edit ? `<div class="ph" style="height:${s.height}px"><span>${esc(s.address)} appears on a map here on your site</span></div>` : `<iframe class="emb" style="height:${s.height}px" src="https://maps.google.com/maps?q=${encodeURIComponent(s.address)}&amp;z=${s.zoom}&amp;output=embed" title="Map of ${esc(s.address)}" loading="lazy"></iframe>`)
    },
    // A link list: a page of links to put in place of a link-in-bio service on social profiles. Added from the Pages panel it
    // lives at /links, out of the menu and without the site's header and footer, in the site's own fonts and colors.
    links: {
      label: 'Link list', group: 'Business', hint: 'Your photo, a short bio and a stack of link buttons, for social profiles', style: { width: 'narrow', align: 'center' },
      fields: [
        { key: 'media', type: 'media', label: 'Photo or logo', accept: 'image' },
        { key: 'pshape', type: 'select', label: 'Photo shape', options: opt(['circle', 'Circle'], ['round', 'Rounded square'], ['square', 'Square']), def: 'circle', when: (s) => !!s.media },
        { ...HEAD, label: 'Name', hint: 'Empty uses the site title' },
        { key: 'text', type: 'rich', label: 'Bio' },
        { key: 'items', type: 'items', label: 'Links', max: 60, title: 'title', fields: [{ key: 'title', type: 'text', label: 'Title' }, { key: 'href', type: 'link', label: 'Link' }, { key: 'sub', type: 'text', label: 'Small line under the title' }, { key: 'media', type: 'media', label: 'Picture beside it', accept: 'image' }, { key: 'hi', type: 'toggle', label: 'Make it stand out' }, { key: 'off', type: 'toggle', label: 'Hide for now' }] },
        { key: 'social', type: 'toggle', label: 'Show social icons', hint: 'The links from your site\u2019s social settings', def: true },
        { key: 'socAt', type: 'select', label: 'Icons go', options: opt(['top', 'Under the bio'], ['bottom', 'Under the links']), def: 'top', when: (s) => s.social },
        { key: 'bshape', type: 'select', label: 'Button shape', options: opt(['pill', 'Pill'], ['round', 'Rounded'], ['square', 'Square']), def: 'pill' },
        { key: 'look', type: 'select', label: 'Button style', options: opt(['solid', 'Solid'], ['outline', 'Outline'], ['soft', 'Soft'], ['shadow', 'Raised']), def: 'solid' },
        { key: 'site', type: 'toggle', label: 'Link to the full site at the bottom', def: true },
        { key: 'siteLabel', type: 'text', label: 'That link says', def: 'Visit the website', when: (s) => s.site },
      ],
      preset: { text: '<p>What you do, in a line.</p>', items: [{ title: 'See the latest work', hi: true }, { title: 'Book a session', sub: 'Spring dates are open' }, { title: 'Shop prints' }, { title: 'Say hello' }] },
      render(c, s) {
        const a = c.media(s.media), soc = s.social ? c.socials() : '', home = c.doc.pages.find((p) => p.id === c.doc.home);
        const list = s.items.map((l, i) => (l.off && !c.edit ? '' : `<li style="--i:${i}"${l.off ? ' class="off"' : ''}><a class="ll-a${l.hi ? ' hi' : ''}${c.media(l.media) ? ' pic' : ''}" ${c.href(l.href)}>${(() => { const m = c.media(l.media); return m ? `<img src="${esc(m.src(160))}" alt="" loading="lazy">` : ''; })()}<span class="ll-t">${c.text(s, `items.${i}.title`, 'span', '', 'Title') || '<span>Link</span>'}${c.text(s, `items.${i}.sub`, 'small', '', '')}</span></a></li>`)).join('');
        return `<div class="ll ll-${s.bshape} ll-${s.look}">${a ? `<img class="ll-photo ll-${s.pshape}" src="${esc(a.src(400))}" alt="${esc(a.alt || s.heading || c.doc.title)}">` : ''}${c.text(s.heading || !c.edit ? s : { ...s, heading: c.doc.title }, 'heading', 'h1', 'll-name h3', 'Your name') || `<h1 class="ll-name h3">${esc(c.doc.title)}</h1>`}${c.rich(s, 'text', 'll-bio prose', 'A line about you')}${s.socAt === 'top' ? soc : ''}${list ? `<ul class="ll-list">${list}</ul>` : c.edit ? empty(c, 'Add links in the panel') : ''}${s.socAt === 'bottom' ? soc : ''}${s.site && home && c.page?.id !== home.id ? `<a class="ll-site" ${c.href('page:' + home.id)}>${esc(s.siteLabel || 'Visit the website')}</a>` : ''}</div>`;
      }
    },
  };
};
export { COLLECTIONS };
