import { html, useState, useRef, useEffect } from '../vendor/preact.js';
import { Icon, IconBtn, Modal, Menu, upload, del, patch, ask, toast, fail, size } from './ui.js';
import { LOCAL } from './env.js';
import { thumbUrl, VideoLink } from './fields.js';
import { DEMO } from '../shared/demo.js';

const FITS = { visual: ['image', 'video'], image: ['image'], video: ['video'], audio: ['audio'], any: ['file', 'image', 'audio', 'video', 'font'], font: ['font'] };
const ACCEPT = { visual: 'image/*,video/mp4,video/webm,video/quicktime', image: 'image/*', video: 'video/mp4,video/webm,video/quicktime', audio: 'audio/*', any: '', font: '.woff2,.woff,.ttf,.otf' };

export async function editAlt(siteId, m, done) {
  const v = await ask({ title: 'Describe this image', label: 'Description', value: m.alt, ok: 'Save', hint: 'Read aloud to people who cannot see it, and used by search engines.' });
  if (v == null) return;
  try { done((await patch(`/sites/${siteId}/media/${m.id}`, { alt: v })).media); } catch (e) { fail(e); }
}

// Upload, browse and pick files. With onPick it acts as a chooser; without it, as a file manager.
export function Library({ siteId, media, setMedia, storage, setUsage, accept = 'any', multi, onPick }) {
  const [jobs, setJobs] = useState([]); const [over, setOver] = useState(false); const [sel, setSel] = useState([]); const [demo, setDemo] = useState(false); const input = useRef();
  const list = Object.values(media).filter((m) => FITS[accept].includes(m.kind)).sort((a, b) => b.created - a.created);
  const full = storage && storage.usage >= storage.quota;
  async function add(files) {
    const q = [...files].map((file, n) => ({ file, n, id: Math.random(), p: 0 }));
    if (!q.length) return;
    setJobs((j) => [...j, ...q]);
    const ids = [];
    const work = async () => {
      for (let job; (job = q.shift());) {
        try {
          const r = await upload(siteId, job.file, (p) => setJobs((j) => j.map((x) => (x.id === job.id ? { ...x, p } : x))));
          setMedia((m) => ({ ...m, [r.media.id]: r.media })); setUsage(r.usage); if (FITS[accept].includes(r.media.kind)) ids[job.n] = r.media.id;
          setJobs((j) => j.filter((x) => x.id !== job.id));
        } catch (e) { setJobs((j) => j.map((x) => (x.id === job.id ? { ...x, err: e.message } : x))); }
      }
    };
    await Promise.all([work(), work(), work()]);
    const got = ids.filter(Boolean); // Keep the order the files were chosen in, not the order they finished.
    if (onPick && got.length) setSel((s) => (multi ? [...s, ...got] : [got[0]]));
  }
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : multi ? [...s, id] : [id]));
  const remove = async (m) => { if (!(await ask({ title: `Delete ${m.name}?`, text: 'It disappears from every page that uses it, including your published site. This cannot be undone.', ok: 'Delete file', danger: true }))) return; try { const r = await del(`/sites/${siteId}/media/${m.id}`); setUsage(r.usage); setMedia(({ [m.id]: _, ...x }) => x); toast('File deleted'); } catch (e) { fail(e); } };
  const cell = (m, u) => html`<div key=${m.id} class=${'mcell' + (sel.includes(m.id) ? ' on' : '')}><button type="button" class="mimg" aria-pressed=${onPick ? sel.includes(m.id) : undefined} aria-label=${m.name} onClick=${() => (onPick ? toggle(m.id) : m.kind === 'image' ? editAlt(siteId, m, (x) => setMedia((y) => ({ ...y, [x.id]: x }))) : window.open(m.urls?.[`file.${m.ext}`] || `/media/${siteId}/${m.id}/file.${m.ext}`, '_blank'))} onDblClick=${() => onPick && !multi && onPick([m.id])}>${u ? html`<img src=${u} alt="" loading="lazy" />` : html`<span class="ext">${m.ext}</span>`}${multi && sel.includes(m.id) && html`<b>${sel.indexOf(m.id) + 1}</b>`}</button>
    ${!m.demo && html`<div class="mcap"><span title=${m.name}>${m.name}</span><${Menu} label=${'Options for ' + m.name} items=${[m.kind === 'image' && { label: 'Describe image', run: () => editAlt(siteId, m, (x) => setMedia((y) => ({ ...y, [x.id]: x }))) }, !LOCAL && { label: 'Download original', href: `/api/sites/${siteId}/media/${m.id}/original`, download: true }, { label: 'Delete', danger: true, run: () => remove(m) }]} /></div>`}</div>`;
  return html`<div class=${'lib' + (over ? ' over' : '')} onDragOver=${(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave=${(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }} onDrop=${(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setOver(false); add(e.dataTransfer.files); } }}>
    <div class="libbar"><button type="button" class="b" disabled=${full} onClick=${() => input.current.click()}><${Icon} n="plus" s="16" /> Upload files</button><input ref=${input} type="file" multiple hidden accept=${ACCEPT[accept]} onChange=${(e) => { add(e.target.files); e.target.value = ''; }} />
      ${onPick && (accept === 'visual' || accept === 'image') && html`<button type="button" class="b ghost" aria-pressed=${demo} onClick=${() => setDemo(!demo)}>${demo ? 'Your files' : 'Placeholder images'}</button>`}
      ${storage && html`<span class="stor"><i style=${`width:${Math.min(100, (storage.usage / storage.quota) * 100)}%`}></i></span><small>${LOCAL ? `${size(storage.usage)} used, ${size(storage.quota)} free in this browser` : `${size(storage.usage)} of ${size(storage.quota)} used`}</small>`}
      ${onPick && html`<button type="button" class="b push" disabled=${!sel.length} onClick=${() => onPick(sel)}>${multi && sel.length > 1 ? `Use ${sel.length} files` : 'Use this file'}</button>`}</div>
    ${onPick && (accept === 'visual' || accept === 'video') && html`<${VideoLink} onAdd=${(id) => onPick([...(multi ? sel : []), id])} />`}
    ${jobs.length > 0 && html`<ul class="jobs">${jobs.map((j) => html`<li key=${j.id} class=${j.err ? 'bad' : ''}><span>${j.file.name}</span>${j.err ? html`<em>${j.err}</em><${IconBtn} n="x" label="Dismiss" onClick=${() => setJobs(jobs.filter((x) => x !== j))} />` : html`<progress max="1" value=${j.p}></progress><em>${j.p >= 1 ? 'Processing' : Math.round(j.p * 100) + '%'}</em>`}</li>`)}</ul>`}
    ${demo ? html`<div class="mgrid">${Object.keys(DEMO).map((k) => cell({ id: 'demo:' + k, name: k, kind: 'image', demo: true }, thumbUrl('demo:' + k)))}</div>`
      : list.length ? html`<div class="mgrid">${list.map((m) => cell(m, thumbUrl(m.id, media, siteId)))}</div>`
      : html`<div class="drop"><p>Drop files here, or use the upload button.</p><small>JPG, PNG, WebP, GIF, TIFF, SVG, MP4, WebM, MP3, WAV, PDF and font files. Location data is removed from the photos visitors see.</small></div>`}</div>`;
}
export const Picker = ({ onClose, ...p }) => html`<${Modal} title=${p.multi ? 'Choose files' : 'Choose a file'} wide onClose=${onClose}><${Library} ...${p} /><//>`;
