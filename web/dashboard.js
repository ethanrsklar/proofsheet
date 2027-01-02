// The dashboard: a photo banner with the account's name, pinned sites, and every site as large cards or a table you can
// search, sort and filter by tag. Pins and tags are saved with each site, so they follow it to every browser that opens it.
import { html, useState, useEffect } from '../vendor/preact.js';
import { BASE, LOCAL } from './env.js';
import { A, Icon, Menu, Modal, Spinner, ask, del, fail, get, go, here, patch, post, size, toast } from './ui.js';
import { Thumb } from './preview.js';
import { saveZip, updateSite } from './open.js';
import { DEMO } from '../shared/demo.js';

const PER = 10;
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const day = (t) => t ? new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const host = (s) => s.published && s.url ? s.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : '';
const boss = (s) => !s.role || ['owner', 'admin'].includes(s.role);
const ROLE = { owner: 'Owner', admin: 'Administrator', editor: 'Editor', seller: 'Store manager' };
// One line on where the site stands, the way a client would ask about it.
const status = (s) => s.suspended ? 'Suspended by the administrator' : !s.published ? `Edited ${day(s.updated)}` : s.dirty ? `Has unpublished changes. Published ${day(s.publishedAt)}` : `Published ${day(s.publishedAt || s.updated)}`;
const art = (n) => `${BASE}/_ps/demo/${n}-${DEMO[n].widths.at(-1)}.webp`;

// The photo banner, with the app's links along its top and the account's name and counts over the picture.
export function Banner({ name, badges = [], tabs, right }) {
  const at = (href) => here() === href || (href === '/' && here() === '/sites');
  return html`<div class="dban" style=${`--ban:url(${art('dunes')})`}>
    <header class="dtop"><${A} href="/" cls="logo">Proofsheet<//><nav>${right}</nav></header>
    <div class="dwho"><h1>${name}</h1>${badges.length > 0 && html`<p class="dbadges">${badges.map((b) => html`<span>${b}</span>`)}</p>`}</div>
    <nav class="dtabs" aria-label="Sections">${tabs.filter(Boolean).map(([href, label]) => html`<${A} href=${href} cls=${at(href) ? 'on' : ''} aria-current=${at(href) ? 'page' : undefined}>${label}<//>`)}</nav></div>`;
}

export function Dashboard({ cfg, importSite, logout }) {
  document.title = 'Dashboard | Proofsheet';
  const [d, set] = useState(null); const [view, setView] = useState(() => keep('ps-dash-view') || 'cards'); const [q, setQ] = useState('');
  const [tag, setTag] = useState(''); const [sort, setSort] = useState(['', 1]); const [page, setPage] = useState(0); const [folded, setFolded] = useState(() => keep('ps-dash-pins') === 'closed'); const [manage, setManage] = useState(false);
  const load = () => get('/sites').then(set).catch(fail); useEffect(() => { load(); }, []);
  useEffect(() => setPage(0), [q, tag, view, sort]);
  const user = cfg.user;
  const right = LOCAL ? html`<${A} href="/templates" cls="tl">Templates<//><${A} href="/about" cls="tl">About<//>`
    : html`<${A} href="/about" cls="tl">About<//><${Menu} text=${user.name || user.email} cls="tl who" align="end" label="Account" items=${[{ label: 'Account', run: () => go('/account') }, user.admin && { label: 'Server settings', run: () => go('/admin') }, { label: 'Log out', run: logout }]} />`;
  const tabs = [['/', 'Dashboard'], ['/templates', 'Templates'], !LOCAL && ['/account', 'Account'], !LOCAL && user.admin && ['/admin', 'Server']];
  const sites = d?.sites || [];
  const name = LOCAL ? 'Your sites' : (user.name || 'Your sites');
  const badges = d ? [`${sites.length} ${sites.length === 1 ? 'site' : 'sites'}`, `${sites.filter((s) => s.published).length} published`] : [];
  const banner = html`<${Banner} name=${name} badges=${badges} tabs=${tabs} right=${right} />`;
  if (!d) return html`${banner}<${Spinner} />`;

  const act = (f, msg) => async () => { try { await f(); if (msg) toast(msg); load(); } catch (e) { fail(e); } };
  const save = (s, v) => act(() => patch('/sites/' + s.id, v))();
  const remove = async (s) => { if (await ask({ title: `Delete ${s.name}?`, text: LOCAL ? 'This deletes the draft and its files from this browser. A published copy stays on GitHub until you delete the repository there. Type the site name to confirm.' : 'The site, its files, messages and domains are deleted for good. Type the site name to confirm.', label: 'Site name', match: s.name, ok: 'Delete site', danger: true })) act(() => del('/sites/' + s.id), 'Site deleted')(); };
  const editTags = async (s) => { const v = await ask({ title: `Tags for ${s.name}`, label: 'Tags', value: s.tags.join(', '), ok: 'Save tags', hint: 'Separate tags with commas, like Client, Band, 2027. Only you see them.' }); if (v != null) save(s, { tags: v.split(',') }); };
  const menu = (s) => html`<${Menu} label=${'Options for ' + s.name} items=${[
    boss(s) && { label: s.pinned ? 'Unpin' : 'Pin to the top', run: () => save(s, { pinned: !s.pinned }) },
    boss(s) && { label: 'Edit tags', run: () => editTags(s) },
    { label: 'Rename', run: async () => { const v = await ask({ title: 'Rename site', label: 'Name', value: s.name, ok: 'Rename', hint: 'Only you see this name. The name on the site itself is in Style.' }); if (v) save(s, { name: v }); } },
    { label: 'Settings', run: () => go(`/site/${s.id}/settings`) },
    { label: 'Duplicate', run: act(() => post(`/sites/${s.id}/duplicate`), 'Site duplicated') },
    boss(s) && { label: 'Export as a zip', run: act(() => saveZip(s.id)) },
    boss(s) && { label: 'Update from a zip', run: async () => { try { if (await updateSite(s)) { toast(`${s.name} is up to date with the zip`); load(); } } catch (e) { fail(e); } } },
    s.role !== 'editor' && s.role !== 'seller' && { label: 'Delete', danger: true, run: () => remove(s) }]} />`;
  const create = html`<${Menu} text="Create website" cls="b dcreate" align="end" label="Create website" items=${[{ label: 'Start from a design', run: () => go('/templates') }, { label: 'Open a site from a zip', run: importSite }]} />`;

  if (!sites.length) return html`${banner}<main class="dash"><div class="dhead"><h1>Dashboard</h1>${create}</div>
    <div class="dempty"><h2>Start your first site</h2><p>Choose a design, swap in your work and publish when it is ready.</p><div class="row"><${A} href="/templates" cls="b big">Choose a design<//><button type="button" class="b ghost big" onClick=${importSite}>Open a site</button></div></div></main>`;

  // Buttons into each part of a site, as far as this person's role reaches.
  const sell = (s) => LOCAL || boss(s) || s.role === 'seller';
  const jumps = (s) => [
    html`<${A} href=${'/site/' + s.id} cls="djump">Website${s.published && s.dirty && html`<i class="ddot" title="Has unpublished changes"></i>`}<//>`,
    sell(s) && html`<${A} href=${`/site/${s.id}/selling`} cls="djump">Selling<//>`,
    boss(s) && html`<${A} href=${`/site/${s.id}/settings/address`} cls="djump">Domains<//>`,
    s.unread > 0 && html`<${A} href=${`/site/${s.id}/inbox`} cls="djump">Inbox<i class="dnum">${s.unread}</i><//>`];

  const pins = sites.filter((s) => s.pinned);
  const all = [...new Set(sites.flatMap((s) => s.tags))].sort((a, b) => a.localeCompare(b));
  const words = q.trim().toLowerCase();
  let list = sites.filter((s) => (!tag || s.tags.includes(tag)) && (!words || [s.name, host(s), ...s.tags].join(' ').toLowerCase().includes(words)));
  if (sort[0]) { const k = { name: (s) => s.name.toLowerCase(), domain: (s) => host(s) || '~', role: (s) => ROLE[s.role] || '' }[sort[0]]; list = [...list].sort((a, b) => k(a).localeCompare(k(b)) * sort[1]); }
  const pages = Math.max(1, Math.ceil(list.length / PER)), at = Math.min(page, pages - 1), shown = list.slice(at * PER, at * PER + PER);
  const pick = (v) => { setView(v); keep('ps-dash-view', v); };
  const fold = () => { setFolded(!folded); keep('ps-dash-pins', folded ? 'open' : 'closed'); };
  const head = (k, label) => html`<th scope="col" aria-sort=${sort[0] === k ? (sort[1] > 0 ? 'ascending' : 'descending') : undefined}><button type="button" class="dsort" onClick=${() => setSort(sort[0] === k ? [k, -sort[1]] : [k, 1])}>${label}<span aria-hidden="true">${sort[0] === k ? (sort[1] > 0 ? '\u2191' : '\u2193') : '\u2195'}</span></button></th>`;
  // Cards stretch the preview to the card's height, so it is rendered taller and cropped from the top.
  const thumb = (s, tall) => html`<${A} href=${'/site/' + s.id} cls="dthumb" aria-label=${'Edit ' + s.name} tabindex="-1"><${Thumb} doc=${s.doc} media=${s.media} siteId=${s.id} ratio=${tall ? 1 : 0.57} /><//>`;
  const address = (s) => host(s) ? html`<a class="dhost" href=${s.url} target="_blank" rel="noopener">${host(s)}</a>` : html`<span class="dhost">Not published</span>`;

  return html`${banner}<main class="dash">
    <div class="dhead"><h1>Dashboard</h1>${create}</div>
    ${pins.length > 0 && html`<section class="dpins" aria-labelledby="pins-h"><div class="dpins-h"><h2 id="pins-h"><${Icon} n="pin" s="18" />Pinned sites<small>${pins.length} ${pins.length === 1 ? 'site' : 'sites'}</small></h2><button type="button" class="dfold" aria-expanded=${!folded} onClick=${fold}>${folded ? 'Show' : 'Hide'}<${Icon} n=${folded ? 'down' : 'up'} s="14" /></button></div>
      ${!folded && html`<div class="dpin-grid">${pins.map((s) => html`<div class="dpin" key=${s.id}>${thumb(s, true)}<div class="dpin-t"><${A} href=${'/site/' + s.id} cls="dname">${s.name}<//>${address(s)}<span class="dstat">${status(s)}</span></div>${menu(s)}</div>`)}</div>`}</section>`}
    <section class="dall" aria-labelledby="all-h">
      <div class="dbar"><h2 id="all-h">All sites</h2><div class="dtools"><div class="dviews" role="group" aria-label="Show sites as"><button type="button" aria-pressed=${view === 'cards'} title="Large cards" aria-label="Large cards" onClick=${() => pick('cards')}><${Icon} n="cards" /></button><button type="button" aria-pressed=${view === 'rows'} title="Table" aria-label="Table" onClick=${() => pick('rows')}><${Icon} n="rows" /></button></div>
        <label class="dsearch"><${Icon} n="search" s="18" /><input type="search" placeholder="Search" aria-label="Search sites" value=${q} onInput=${(e) => setQ(e.target.value)} /></label></div></div>
      ${(view === 'rows' || tag) && html`<div class="dfilter"><span>Filter by</span><${Menu} text=${tag || 'Tag'} cls="dchip" label="Filter by tag" items=${[{ label: 'All sites', on: !tag, run: () => setTag('') }, ...all.map((t) => ({ label: t, on: tag === t, run: () => setTag(t) }))]} />${all.length > 0 && html`<button type="button" class="dchip" onClick=${() => setManage(true)}>Manage tags</button>`}</div>`}
      ${!shown.length ? html`<p class="dnone">No sites match${words ? ` \u201c${q.trim()}\u201d` : ''}${tag ? ` with the tag ${tag}` : ''}.</p>`
        : view === 'cards' ? html`<div class="dcards">${shown.map((s) => html`<article class="dcard" key=${s.id}>${thumb(s, true)}<div class="dcard-t"><div class="dcard-h"><h3><${A} href=${'/site/' + s.id} cls="dname">${s.name}<//></h3>${menu(s)}</div>${address(s)}<p class=${'dstat' + (s.suspended ? ' red' : '')}>${status(s)}</p>${s.tags.length > 0 && html`<p class="dtags">${s.tags.map((t) => html`<button type="button" class="dtag" onClick=${() => setTag(t)}>${t}</button>`)}</p>`}<div class="djumps">${jumps(s)}</div></div></article>`)}</div>`
        : html`<table class="dtable"><thead><tr><th scope="col"><span class="sr">Preview</span></th>${head('name', 'Name')}<th scope="col">Tags</th>${head('domain', 'Address')}${!LOCAL && head('role', 'Role')}<th scope="col"><span class="sr">Options</span></th></tr></thead>
          <tbody>${shown.map((s) => html`<tr key=${s.id}><td class="dtd-th">${thumb(s)}</td><td><${A} href=${'/site/' + s.id} cls="dname">${s.name}<//><span class=${'dstat' + (s.suspended ? ' red' : '')}>${status(s)}</span></td>
            <td><div class="dtags">${s.tags.map((t) => html`<button type="button" class="dtag" onClick=${() => setTag(t)}>${t}</button>`)}</div>${boss(s) && html`<button type="button" class="dadd" onClick=${() => editTags(s)}>${s.tags.length ? 'Edit tags' : 'Add tags'}</button>`}</td>
            <td>${address(s)}</td>${!LOCAL && html`<td>${ROLE[s.role] || ''}</td>`}<td class="dtd-m">${menu(s)}</td></tr>`)}</tbody></table>`}
      <div class="dpage"><button type="button" class="ib" aria-label="Previous page" disabled=${at === 0} onClick=${() => setPage(at - 1)}><${Icon} n="left" /></button><span><b>${list.length ? at * PER + 1 : 0}\u2013${at * PER + shown.length}</b> of ${list.length} ${list.length === 1 ? 'site' : 'sites'}</span><button type="button" class="ib" aria-label="Next page" disabled=${at >= pages - 1} onClick=${() => setPage(at + 1)}><${Icon} n="right" /></button></div>
    </section>
    ${LOCAL ? html`<p class="storage">Drafts are saved in this browser only. Clearing its data deletes them, so export a zip to keep a copy or to carry on at another computer. ${size(d.usage)} used.</p>` : html`<p class="storage">${size(d.usage)} of ${size(d.quota)} storage used</p>`}
    ${manage && html`<${Tags} sites=${sites} onClose=${() => setManage(false)} done=${() => { load(); }} clear=${(t) => tag === t && setTag('')} />`}
  </main>`;
}

// Rename or remove a tag on every site that has it.
function Tags({ sites, onClose, done, clear }) {
  const all = [...new Set(sites.flatMap((s) => s.tags))].sort((a, b) => a.localeCompare(b));
  const each = async (t, f) => { try { await Promise.all(sites.filter((s) => s.tags.includes(t) && boss(s)).map((s) => patch('/sites/' + s.id, { tags: f(s.tags) }))); clear(t); done(); } catch (e) { fail(e); } };
  const rename = async (t) => { const v = (await ask({ title: 'Rename tag', label: 'Tag', value: t, ok: 'Rename' }))?.trim(); if (v && v !== t) each(t, (l) => l.map((x) => (x === t ? v : x))); };
  const drop = async (t) => { if (await ask({ title: `Remove the tag ${t}?`, text: 'It comes off every site that has it. The sites stay as they are.', ok: 'Remove tag', danger: true })) each(t, (l) => l.filter((x) => x !== t)); };
  return html`<${Modal} title="Manage tags" onClose=${onClose}><h2>Manage tags</h2>${!all.length ? html`<p>No tags yet.</p>` : html`<ul class="dtaglist">${all.map((t) => html`<li><span class="dtag">${t}</span><small>${sites.filter((s) => s.tags.includes(t)).length} ${sites.filter((s) => s.tags.includes(t)).length === 1 ? 'site' : 'sites'}</small><button type="button" class="b ghost" onClick=${() => rename(t)}>Rename</button><button type="button" class="b ghost red" onClick=${() => drop(t)}>Remove</button></li>`)}</ul>`}<div class="row end"><button type="button" class="b" onClick=${onClose}>Done</button></div><//>`;
}
