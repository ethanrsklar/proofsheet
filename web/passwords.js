// Passwords in the editor: picking one for a page, and the Passwords page in Settings, where each password is set,
// shared across pages, timed and given a screen of its own.
import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { Icon, A, put, del, ask, toast, fail } from './ui.js';
import { Fields } from './fields.js';
import { LOCAL, BASE } from './env.js';
import { makeCtx, renderPage } from '../shared/render.js';
import { LOCK_FIELDS, lockOf, lockFrom, lockScreen, newLock } from '../shared/locks.js';

const STAYS = Object.fromEntries(LOCK_FIELDS.find((f) => f.key === 'stay').options.map(([v, l]) => [v, l.toLowerCase()]));
const askPass = (title, ok = 'Save password') => ask({ title, label: 'Password', type: 'password', ok, hint: 'At least 4 characters. Share it with the people who should get in.' });

// Saves a password's key. Returns false when the person cancels.
async function setPass(S, id, title) {
  const v = await askPass(title); if (!v) return false;
  try { const r = await put(`/sites/${S.siteId}/pw/${id}`, { password: v }); S.setKeyed(r.keyed); toast('Password saved'); return true; } catch (e) { fail(e); return false; }
}
// Makes a new password, asks for it, and hands back its id once it has one.
export async function createLock(S) {
  const l = newLock(S.doc.locks.length + 1), name = await ask({ title: 'New password', label: 'Name', ok: 'Next', hint: `Only you see this, as in Client dashboard or Proofs. Leave it empty for ${l.name}.` });
  if (name == null) return null; l.name = name.trim().slice(0, 60) || l.name;
  S.update((d) => { d.locks = [...d.locks, l]; });
  if (!(await setPass(S, l.id, `Password for ${l.name}`))) { S.update((d) => { d.locks = d.locks.filter((x) => x.id !== l.id); }); return null; }
  return l.id;
}

// The Password control in a page's or dropdown's settings.
export function PagePassword({ S, p, set, base }) {
  const own = S.doc.locks.find((l) => l.id === p.lock), got = lockOf(S.doc, p), from = !own && got && lockFrom(S.doc, p);
  const pick = async (v) => { if (v === '+') { const id = await createLock(S); if (id) set('lock', id); } else set('lock', v || undefined); };
  const kids = p.kind === 'folder' ? 'Every page in this dropdown uses it too.' : p.coll ? 'Every item on this page uses it too.' : '';
  return html`<label class="f"><span>Password</span><select onChange=${(e) => pick(e.target.value)}>
      <option value="" selected=${!own}>${from ? `Same as ${from} (${got.name})` : 'No password'}</option>
      ${S.doc.locks.map((l) => html`<option value=${l.id} selected=${own?.id === l.id}>${l.name}${S.keyed.includes(l.id) ? '' : ' (no password set)'}</option>`)}
      <option value="+">New password\u2026</option></select>
    <small>${own ? `${kids} Visitors who enter it can open every page that uses ${own.name} for ${STAYS[own.stay]}. ` : from ? `This ${p.kind === 'folder' ? 'dropdown' : 'page'} is behind ${got.name}. ` : 'Pages that share a password open together, so visitors enter it once. '}Takes effect when you publish. <${A} href=${base + '/settings/locks'}>Passwords and their screen<//></small></label>
    ${own && !S.keyed.includes(own.id) && html`<p class="warnline">${own.name} has no password yet, so nobody can open this page. <button type="button" class="lnk2" onClick=${() => setPass(S, own.id, `Password for ${own.name}`)}>Set the password</button></p>`}`;
}

// The Passwords page in Settings.
export function Passwords({ S, c }) {
  const [open, setOpen] = useState(''); const d = S.doc;
  const edit = (id, k, v, live) => S.update((x) => { const l = x.locks.find((y) => y.id === id); if (l) l[k] = v; }, live && 'lock' + id + k);
  const uses = (l) => d.pages.filter((p) => p.kind !== 'item' && lockOf(d, p)?.id === l.id && (p.lock === l.id || d.lockAll !== l.id));
  const remove = async (l) => {
    const n = d.pages.filter((p) => p.lock === l.id).length + (d.lockAll === l.id ? 1 : 0);
    if (!(await ask({ title: `Delete ${l.name}?`, text: n ? `${n === 1 ? 'One page uses' : `${n} pages use`} it. After you publish, ${n === 1 ? 'that page is' : 'those pages are'} open to everyone.` : 'Nothing uses it.', ok: 'Delete password', danger: true }))) return;
    S.update((x) => { x.locks = x.locks.filter((y) => y.id !== l.id); x.pages.forEach((p) => { if (p.lock === l.id) delete p.lock; }); if (x.lockAll === l.id) x.lockAll = ''; });
    try { const r = await del(`/sites/${S.siteId}/pw/${l.id}`); S.setKeyed(r.keyed); } catch (e) { fail(e); }
  };
  const add = async () => { const id = await createLock(S); if (id) setOpen(id); };
  return html`<h1>Passwords</h1><p class="lede">Give a password to a page, a dropdown or the whole site. Pages that share a password open together: once visitors enter it, they move between those pages without being asked again, for as long as you choose. Opening a page directly does not get around it.</p>
    <p class="lede small">${LOCAL ? 'On GitHub Pages each locked page is published encrypted, so its words and layout cannot be read without the password. Pictures are published as separate files with unguessable addresses.' : 'The server checks the password before it sends a locked page.'} Changes take effect when you publish.</p>
    <label class="f"><span>Whole site</span><select onChange=${(e) => S.update((x) => { x.lockAll = e.target.value; })}><option value="" selected=${!d.lockAll}>Open to everyone</option>${d.locks.map((l) => html`<option value=${l.id} selected=${d.lockAll === l.id}>Behind ${l.name}</option>`)}</select><small>Pages with a password of their own keep it.</small></label>
    <div class="pwl">${d.locks.map((l) => { const u = uses(l), keyed = S.keyed.includes(l.id); return html`<section class=${'pwc' + (open === l.id ? ' on' : '')} key=${l.id}>
      <div class="pwc-h"><span class="pwc-i"><${Icon} n="lock" s="20" /></span><div class="pwc-t"><strong>${l.name}</strong><small>${keyed ? `Stays unlocked ${l.stay === 'tab' ? 'until the tab closes' : 'for ' + STAYS[l.stay]}` : 'No password set yet'}. ${d.lockAll === l.id ? 'The whole site. ' : ''}${u.length ? `${u.length} ${u.length === 1 ? 'page' : 'pages'}: ${u.slice(0, 4).map((p) => p.title).join(', ')}${u.length > 4 ? ', and more' : ''}` : d.lockAll === l.id ? '' : 'No pages yet. Choose it in a page\u2019s settings.'}</small></div>
        <button type="button" class="b ghost" onClick=${() => setPass(S, l.id, keyed ? `New password for ${l.name}` : `Password for ${l.name}`)}>${keyed ? 'Change password' : 'Set password'}</button>
        <button type="button" class="b ghost" aria-expanded=${open === l.id} onClick=${() => setOpen(open === l.id ? '' : l.id)}>${open === l.id ? 'Done' : 'Edit'}</button></div>
      ${open === l.id && html`<div class="pwc-b"><div class="pwc-f"><${Fields} c=${c} value=${l} fields=${LOCK_FIELDS} onChange=${(k, v, live) => edit(l.id, k, v, live)} /><button type="button" class="b ghost red" onClick=${() => remove(l)}>Delete password</button></div><${Preview} S=${S} lock=${l} /></div>`}
    </section>`; })}</div>
    <button type="button" class="b" onClick=${add}><${Icon} n="plus" s="16" />New password</button>`;
}

// The screen visitors will see, drawn with the site's own styles. It cannot be typed into.
function Preview({ S, lock }) {
  const page = S.doc.pages.find((p) => p.lock === lock.id) || S.doc.pages.find((p) => p.id === S.doc.home);
  const shell = { ...page, kind: 'page', sections: [], head: '', hideChrome: !lock.chrome };
  const ctx = makeCtx({ doc: { ...S.doc, head: '' }, page: shell, media: S.media, siteId: S.siteId, isStatic: LOCAL, base: BASE });
  const doc = renderPage(ctx, { path: '/', title: page.title, main: lockScreen(ctx, lock, {}) }).replace(/(["'])\/_ps\/(site\.css|site\.js|extras\.js)/g, `$1${BASE}/_ps/$2`).replace(/<script[\s\S]*?<\/script>/g, '');
  const box = useRef(); const [k, setK] = useState(0.4);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setK(e.contentRect.width / 1280)); ro.observe(box.current); return () => ro.disconnect(); }, []);
  return html`<div class="pwprev"><span>What visitors see</span><div class="pwprev-f" ref=${box}><iframe title="Preview of the password screen" sandbox="allow-same-origin" tabindex="-1" srcdoc=${doc} style=${`transform:scale(${k})`}></iframe></div></div>`;
}
