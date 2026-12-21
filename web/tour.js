// A short guided tour of the editor. It runs once, right after someone creates their first site.
import { html, useState, useEffect, useRef, useLayoutEffect } from '../vendor/preact.js';
import { LOCAL } from './env.js';

const SEEN = 'ps-tour-seen', NEXT = 'ps-tour-site';
const store = (s, k, v) => { try { return v === undefined ? s.getItem(k) : v === null ? s.removeItem(k) : s.setItem(k, v); } catch { return null; } };
// Called before a new site is created. Only a first site, in a browser that has not seen the tour, gets one.
export const tourFor = (first) => first && !store(localStorage, SEEN);
export const planTour = (siteId) => store(sessionStorage, NEXT, siteId);
// True once, when the editor opens the site the tour was planned for.
export function takeTour(siteId) { if (store(sessionStorage, NEXT) !== siteId) return false; store(sessionStorage, NEXT, null); return true; }
const finish = () => store(localStorage, SEEN, '1');

// sel is what to point at. edit says whether the editor should be in editing mode for the step.
export const STEPS = [
  { title: 'Welcome to your new site', text: 'Here is a quick look around the editor. It takes about a minute, and you can leave at any time.' },
  { sel: '.qrows.big', title: 'Your site menu', text: 'Pages holds every page and the order of your menu. Styles sets fonts, colors and buttons for the whole site. Settings has your address, search engines and more.' },
  { sel: '.qtop .ql .tx', title: 'Edit this page', text: 'Choose Edit to change what is on the page you are looking at. Everything saves as you go.' },
  { sel: '.stage', edit: true, title: 'Click anything to change it', text: 'Click a section to change its layout and background. Click a block to choose it, then drag it, or its blue Move handle, to move it. Pull the dots to resize it. Click its text again to type. The grid shows on the section you are working in, and dashed lines appear when something is centered.', pad: -24 },
  { sel: '.qtop .tadd', edit: true, title: 'Add blocks', text: 'Text, images, buttons, video, forms and more. Every block snaps to the same grid, so things line up on their own.' },
  { sel: '.qtop [aria-label="Styles"]', edit: true, title: 'Styles', text: 'Fonts, colors, spacing and buttons, for the whole site at once.' },
  { sel: '.qtop .devs', edit: true, title: 'Check phones and tablets', text: 'See the page at each size. Blocks stack on phones by themselves, or you can arrange them yourself.' },
  { sel: '.qtop [aria-label="Undo"]', edit: true, title: 'Undo and redo', text: 'Made a change you do not like? Step back, or press Ctrl Z (Command Z on a Mac).' },
  { sel: '.qtop .ql .tx', edit: true, title: 'Done editing', text: 'Exit takes you back to the site menu. Your changes are already saved.' },
  { sel: '.qtop [aria-label="Preview"]', title: 'Preview', text: 'Try your site the way visitors will see it, with every link and menu working.' },
  { sel: '.qtop [aria-label="Export"]', title: 'Export: the best way to save your site', text: 'Export downloads your whole site as one zip file: every page, image and setting. Open it in Proofsheet on any computer to keep working, or put its plain web pages on any web host.', tip: LOCAL ? 'Your drafts live only in this browser, and clearing its data deletes them. Export after each session and keep the zip somewhere safe, like a cloud drive.' : 'Export after big changes and keep the zip somewhere safe, like a cloud drive. It is your copy, and it goes wherever you go.' },
  { sel: '.qtop .qr > .b', title: 'Publish', text: 'Nobody sees your changes until you publish. Publish whenever you are ready, as often as you like.' },
  { title: 'You are all set', text: 'Start with Edit, click anything on the page, and make it yours. Remember to export a copy when you finish. You can replay this tour from Settings at any time.', last: true }
];

export function Tour({ setEdit, onClose }) {
  const [i, setI] = useState(0), [r, setR] = useState(null), card = useRef(), next = useRef(); const s = STEPS[i];
  const close = () => { finish(); setEdit(false); onClose(); };
  useEffect(() => { setEdit(!!s.edit); }, [i]);
  // Finds the thing the step points at, once the editor has drawn it, and follows it when the window changes size.
  useLayoutEffect(() => {
    let t = 0, n = 0;
    const find = () => { const el = s.sel && document.querySelector(s.sel); if (s.sel && !el && n++ < 20) { t = setTimeout(find, 60); return; } if (!el) return setR(null); const b = el.getBoundingClientRect(), p = s.pad ?? 6; setR({ x: b.left - p, y: b.top - p, w: b.width + 2 * p, h: b.height + 2 * p }); };
    // Measured again once the editor has finished sliding its panels into place.
    find(); const t2 = setTimeout(find, 450), t3 = setTimeout(find, 900); addEventListener('resize', find); return () => { clearTimeout(t); clearTimeout(t2); clearTimeout(t3); removeEventListener('resize', find); };
  }, [i]);
  useEffect(() => { next.current?.focus(); }, [i, r]);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } if (e.key === 'ArrowRight' && i < STEPS.length - 1) setI(i + 1); if (e.key === 'ArrowLeft' && i) setI(i - 1); }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [i]);
  // The card sits beside the spotlight where there is room: below, above, to the left or right, or in the middle.
  const [pos, setPos] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const c = card.current; if (!c) return; const W = innerWidth, H = innerHeight, cw = c.offsetWidth, ch = c.offsetHeight, m = 14;
    if (!r) return setPos({ left: (W - cw) / 2, top: (H - ch) / 2 });
    const clampX = (x) => Math.max(m, Math.min(W - cw - m, x)), clampY = (y) => Math.max(m, Math.min(H - ch - m, y));
    if (W < 700) return setPos({ left: m, top: r.y + r.h / 2 > H / 2 ? m : H - ch - m });
    if (r.y + r.h + m + ch < H) return setPos({ left: clampX(r.x + r.w / 2 - cw / 2), top: r.y + r.h + m });
    if (r.y - m - ch > 0) return setPos({ left: clampX(r.x + r.w / 2 - cw / 2), top: r.y - m - ch });
    if (r.x + r.w + m + cw < W) return setPos({ left: r.x + r.w + m, top: clampY(r.y) });
    if (r.x - m - cw > 0) return setPos({ left: r.x - m - cw, top: clampY(r.y) });
    setPos({ left: (W - cw) / 2, top: H - ch - 24 });
  }, [r, i]);
  return html`<div class="tour" role="dialog" aria-modal="true" aria-labelledby="tour-t" aria-describedby="tour-x">
    <div class=${'tspot' + (r ? '' : ' none')} style=${r ? `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px` : ''}></div>
    <div class="tcard" ref=${card} style=${`left:${pos.left}px;top:${pos.top}px`}>
      <p class="tstep">${i + 1} of ${STEPS.length}</p><h2 id="tour-t">${s.title}</h2><p id="tour-x">${s.text}</p>${s.tip && html`<p class="ttip"><strong>Save often.</strong> ${s.tip}</p>`}
      <div class="tbtns">${!s.last && html`<button type="button" class="tskip" onClick=${close}>Skip tour</button>`}<span>${i > 0 && html`<button type="button" class="b ghost" onClick=${() => setI(i - 1)}>Back</button>`}<button type="button" class="b" ref=${next} onClick=${() => (s.last ? close() : setI(i + 1))}>${s.last ? 'Start editing' : i ? 'Next' : 'Show me around'}</button></span></div>
      <div class="tdots" aria-hidden="true">${STEPS.map((_, k) => html`<i class=${k === i ? 'on' : ''}></i>`)}</div></div></div>`;
}
