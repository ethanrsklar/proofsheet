import { html, useEffect, useRef, useState } from '../vendor/preact.js';
import { BASE, LOCAL, BLOBS } from './env.js';
import { makeCtx, renderParts } from '../shared/render.js';

export function parts(doc, pageId, media, siteId, edit, look) {
  const page = doc.pages.find((p) => p.id === pageId && (p.kind === 'page' || p.kind === 'item')) || doc.pages.find((p) => p.id === doc.home);
  return { page: page.id, ...renderParts(makeCtx({ doc, page, media, siteId, edit, look, base: BASE })) };
}
export const FRAME = LOCAL ? BASE + '/preview.html' : '/preview';
// Posts a rendering to a preview frame. Each uploaded file it mentions is sent along once.
const sent = new WeakMap();
export const resetFrame = (frame) => sent.delete(frame);
export function show(frame, msg) {
  if (LOCAL) {
    const seen = sent.get(frame) || sent.set(frame, new Set()).get(frame); msg.blobs = {};
    for (const u of JSON.stringify([msg.css, msg.header, msg.footer, msg.sections]).match(/blob:https?:[^"'\s),\\]+/g) || []) if (!seen.has(u) && BLOBS.has(u)) { seen.add(u); msg.blobs[u] = BLOBS.get(u); }
  }
  frame.contentWindow.postMessage(msg, '*');
}

// A scaled, non-interactive rendering of a site's first page.
export function Thumb({ doc, media = {}, siteId = '', width = 1280, ratio = 0.72, negative }) {
  const box = useRef(), frame = useRef(); const [k, setK] = useState(0); const [seen, setSeen] = useState(false); const [ready, setReady] = useState(false);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setK(e.contentRect.width / width)); ro.observe(box.current);
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: '300px' }); io.observe(box.current);
    const on = (e) => { if (frame.current && e.source === frame.current.contentWindow && e.data?.type === 'ready') { resetFrame(frame.current); setReady(true); } };
    addEventListener('message', on);
    return () => { ro.disconnect(); io.disconnect(); removeEventListener('message', on); };
  }, []);
  useEffect(() => { if (ready) show(frame.current, { ps: 1, type: 'render', thumb: true, ...parts(doc, doc.home, media, siteId, false) }); }, [ready, doc]);
  return html`<div class=${'thumb' + (negative ? ' neg' : '')} ref=${box} style=${`aspect-ratio:${1 / ratio}`}>${seen && k > 0 && html`<iframe ref=${frame} src=${FRAME} sandbox="allow-scripts" tabindex="-1" aria-hidden="true" title="" scrolling="no" style=${`width:${width}px;height:${width * ratio}px;transform:scale(${k});opacity:${ready ? 1 : 0}`}></iframe>`}</div>`;
}
