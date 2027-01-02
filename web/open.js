// "Open a site": brings a site in from an exported zip, or from GitHub in the browser-only version.
import { html, render, useState, useRef } from '../vendor/preact.js';
import { LOCAL } from './env.js';
import { Icon, Modal, Spinner, call, get, post, size, toast, when } from './ui.js';
import { openBundle } from '../shared/bundle.js';
import { source, zip } from './zip.js';

// Safari unpacks zips as it downloads them, so a folder works too. It is packed again before it is read.
const keep = (p) => /(^|\/)(proofsheet-site\.json|index\.html)$|(^|\/)(media|proofsheet-files)\//.test(p);
const repack = async (files) => { const f = files.filter(([p]) => keep(p)); if (!f.length) throw new Error('That folder does not hold a Proofsheet site.'); return zip(Object.fromEntries(f)); };
const walk = async (e, at = '') => {
  if (e.isFile) return [[at + e.name, await new Promise((ok, no) => e.file(ok, no))]];
  const r = e.createReader(), out = []; for (;;) { const l = await new Promise((ok, no) => r.readEntries(ok, no)); if (!l.length) break; for (const x of l) out.push(...await walk(x, at + e.name + '/')); } return out;
};
const send = (file, into, step) => LOCAL ? call('POST', '/import', { file, into }) : new Promise((ok, no) => {
  const x = new XMLHttpRequest(); x.open('POST', '/api/import' + (into ? '?into=' + into : '')); x.setRequestHeader('x-proofsheet', '1'); x.setRequestHeader('content-type', 'application/zip');
  x.upload.onprogress = (e) => e.lengthComputable && step(e.loaded < e.total ? `Uploading, ${Math.round((e.loaded / e.total) * 100)}%` : 'Opening the site');
  x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status < 300 ? ok(j) : no(new Error(j.error || 'The site could not be opened. Try again.')); };
  x.onerror = () => no(new Error('The upload was interrupted. Try again.')); x.send(file);
});
const list = (l) => (l.length < 4 ? l.join(', ') : `${l.slice(0, 3).join(', ')} and ${l.length - 3} more`);

// With target, the window updates that site from a zip instead of opening one.
function Open({ done, target }) {
  const [step, setStep] = useState(''), [err, setErr] = useState(''), [got, setGot] = useState(null), [into, setInto] = useState(''), [over, setOver] = useState(false), [repo, setRepo] = useState(''); const one = useRef(), dir = useRef();
  const run = async (first, f) => { setErr(''); setStep(first); try { await f(); } catch (e) { setErr(e.message); } setStep(''); };
  const look = (make) => run('Reading the file', async () => {
    const file = await make(); if (!file) return; const z = await openBundle(source(file));
    if (target) { setInto(target.id); setGot({ file, z, same: target }); return; }
    const { sites } = await get('/sites');
    const same = z.from ? sites.filter((s) => s.from === z.from && (!s.role || s.role === 'owner')).sort((a, b) => b.updated - a.updated)[0] : null; setInto(same && z.updated >= same.updated ? same.id : ''); setGot({ file, z, same });
  });
  const drop = (e) => { e.preventDefault(); setOver(false); const it = e.dataTransfer.items?.[0]?.webkitGetAsEntry?.(), f = e.dataTransfer.files[0]; look(async () => (it?.isDirectory ? repack(await walk(it)) : f)); };
  const finish = (r) => {
    if (r.locked?.length) toast(r.locked.includes('*') ? (LOCAL ? 'This site had a password. It stays off the web until you allow it in the page settings.' : 'This site had a password. Nobody can open it until you set a new one in Settings.') : LOCAL ? `These pages had a password and stay off your published site: ${list(r.locked)}.` : `Set new passwords for: ${list(r.locked)}. Until then nobody can open them.`);
    if (r.lost) toast(`${r.lost} ${r.lost === 1 ? 'file was' : 'files were'} not in the zip or could not be read. Add ${r.lost === 1 ? 'it' : 'them'} again in Files.`, { bad: true }); if (r.big?.length) toast(`Too large for this version, so left out: ${list(r.big)}. Files can be up to 25 MB.`, { bad: true });
    if (r.code) toast('This site contains custom code. If somebody else sent you the file, check the code before you publish.'); done(r.site);
  };
  const open = () => run('Opening the site', async () => finish(await send(got.file, into, setStep)));
  const z = got?.z, same = got?.same;
  const other = target && z && z.from && z.from !== (target.from || target.id); // A zip carries the first site's id, shared by every copy of it.
  return html`<${Modal} title=${target ? `Update ${target.name} from a zip` : 'Open a site'} onClose=${() => !step && done(null)}><div class="opn">
    ${step ? html`<div class="opw"><${Spinner} /><p role="status">${step}</p></div>` : got ? html`
      <dl><dt>Site</dt><dd>${z.name}</dd>${z.updated > 0 && html`<dt>Last changed</dt><dd>${when(z.updated)}</dd>`}<dt>Contents</dt><dd>${z.pages} ${z.pages === 1 ? 'page' : 'pages'}${z.media.length > 0 && `, ${z.media.length} ${z.media.length === 1 ? 'file' : 'files'}, ${size(z.bytes)}`}</dd></dl>
      ${target ? html`<div class="f note"><small>The pages, styles, settings and files in this zip replace the draft of ${target.name}. The draft here is saved in Version history first, so you can go back to it. Your published site changes when you publish.${z.updated > 0 && target.updated > z.updated ? ` The copy here was changed ${when(target.updated)}, after this zip was made, so those changes go to Version history too.` : ''}</small></div>${(other || (z.name && z.name.trim() !== target.name)) && html`<p class="err" role="alert">This zip is ${other ? 'from a different site' : `for a site named ${z.name}`}. Check it is the right one before you update.</p>`}`
      : same && html`<fieldset><legend>${same.name} is already here</legend>
        <label><input type="radio" name="into" checked=${!!into} onChange=${() => setInto(same.id)} /><span><strong>Update it with this zip</strong><small>${z.updated < same.updated ? `The copy here is newer. It was changed ${when(same.updated)}.` : `The copy here was last changed ${when(same.updated)}.`} It is saved in Version history first.</small></span></label>
        <label><input type="radio" name="into" checked=${!into} onChange=${() => setInto('')} /><span><strong>Add it as a separate site</strong><small>The copy here stays as it is.</small></span></label></fieldset>`}
      ${err && html`<p class="err" role="alert">${err}</p>`}<div class="row end"><button type="button" class="b ghost" onClick=${() => { setGot(null); setErr(''); }}>Choose another</button><button type="button" class="b" onClick=${open}>${into ? 'Update site' : 'Open site'}</button></div>`
    : html`<p class="lede">${target ? `Pick a zip of ${target.name}, exported from Proofsheet by you or by someone on your team. It brings this site up to date with their copy.` : 'Pick a zip you exported from Proofsheet, on this computer or another one.'}</p>
      <div class=${'opd' + (over ? ' over' : '')} onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)} onDrop=${drop}><button type="button" class="b" onClick=${() => one.current.click()}>Choose a zip</button><p>or drop it here</p></div>
      <input ref=${one} type="file" hidden accept=".zip,application/zip" aria-label="Zip file" onChange=${(e) => { const f = e.target.files[0]; e.target.value = ''; look(async () => f); }} /><input ref=${dir} type="file" hidden webkitdirectory aria-label="Folder" onChange=${(e) => { const f = [...e.target.files].map((x) => [x.webkitRelativePath, x]); e.target.value = ''; if (f.length) look(() => repack(f)); }} />
      <p class="opf">Did your browser unpack the zip? <button type="button" class="tl" onClick=${() => dir.current.click()}>Choose the folder</button></p>${err && html`<p class="err" role="alert">${err}</p>`}
      ${LOCAL && !target && html`<form onSubmit=${(e) => { e.preventDefault(); run('Downloading the site', async () => finish(await post('/open', { repo }))); }}><label class="f"><span>Or open one you published to GitHub</span><div class="row"><input value=${repo} onInput=${(e) => setRepo(e.target.value)} placeholder="yourname/portfolio" required spellcheck=${false} autocapitalize="off" /><button class="b ghost">Open</button></div></label></form>`}`}</div><//>`;
}
// Resolves with the opened site, or null when the person closes the window.
export const openSite = (target) => new Promise((ok) => { const host = document.body.appendChild(document.createElement('div')); const done = (s) => { render(null, host); host.remove(); ok(s); }; render(html`<${Open} done=${done} target=${target} />`, host); });
// Updates one site from a zip a teammate sent, or one you exported elsewhere. Resolves with the site, or null.
export const updateSite = (site) => openSite(site);

// Saves a site as a zip.
export async function saveZip(id) {
  if (!LOCAL) { location.href = `/api/sites/${id}/export`; return; }
  const r = await get(`/sites/${id}/export`), a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = r.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
