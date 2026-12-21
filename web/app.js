import { html, render, useState, useEffect, useRef, useCallback } from '../vendor/preact.js';
import { BASE, LOCAL } from './env.js';
import { Connect, GitHubAddress } from './connect.js';
import { openSite, saveZip } from './open.js';
import { About } from './about.js';
import { A, Icon, IconBtn, Menu, Modal, Spinner, Toasts, ask, copy, del, fail, get, go, here, patch, post, put, size, toast, useForm, when } from './ui.js';
import { Thumb } from './preview.js';
import { Workspace } from './editor.js';
import { Library, Picker, editAlt } from './library.js';
import { Fields } from './fields.js';
import { Selling, Scheduling, Contacts, Marketing, Comments, Team, Redirects, SitePassword, Region, Invite } from './manage.js';
import { ImageEditor, FocusPicker } from './image.js';
import { TEMPLATES } from '../shared/templates.js';
import { Templates, TemplatePreview, start } from './templates.js';
import { FONTS, fontFaces } from '../shared/fonts.js';
import { DEMO } from '../shared/demo.js';
import { usesForm } from '../shared/static.js';
import { uid, allSections } from '../shared/util.js';
import { copySection } from '../shared/grid.js';

let CFG = {}; let invited = ''; /* an invitation opened before logging in */ const pending = () => { const x = invited; invited = ''; return x; }; let refresh = () => {};
const title = (t) => { document.title = t ? `${t} | Proofsheet` : 'Proofsheet'; };
const Logo = () => html`<${A} href="/" cls="logo">Proofsheet<//>`;

/* ---------- landing ---------- */
const FRONT = ['overlap', 'kiln', 'encore', 'courtyard', 'dock', 'stride', 'sunrise', 'vows', 'plate'].map((id) => TEMPLATES.find((t) => t.id === id));
const ROWS = [['stage', 'arch', 'trails', 'balance', 'halo'], ['skyline', 'neon', 'vinyl', 'spheres', 'bokeh'], ['ink', 'dunes', 'chrome', 'monoliths', 'stairs']];
function Sheet() {
  const ref = useRef(); const moved = useRef(false);
  const put2 = (x, y) => { ref.current?.style.setProperty('--lx', x + 'px'); ref.current?.style.setProperty('--ly', y + 'px'); };
  useEffect(() => { const b = ref.current.getBoundingClientRect(); put2(b.width * 0.36, b.height * 0.46); const r = () => { if (!moved.current) { const q = ref.current.getBoundingClientRect(); put2(q.width * 0.36, q.height * 0.46); } }; addEventListener('resize', r); return () => removeEventListener('resize', r); }, []);
  const strip = (k) => html`<div class="strips" key=${k}>${ROWS.map((r, i) => html`<div class="film"><div class="fr">${r.map((n) => html`<img src=${`${BASE}/_ps/demo/${n}-${DEMO[n].widths[0]}.webp`} alt="" draggable=${false} />`)}</div></div>`)}</div>`;
  return html`<div class="sheet" ref=${ref} aria-hidden="true" onPointerMove=${(e) => { moved.current = true; const b = ref.current.getBoundingClientRect(); put2(e.clientX - b.left, e.clientY - b.top); }}><div class="negs">${strip('n')}</div><div class="poss">${strip('p')}</div><div class="loupe"></div></div>`;
}
const importSite = async () => { try { const s = await openSite(); if (s) { await refresh(); go('/site/' + s.id); } } catch (e) { fail(e); } };
function LocalLanding() {
  return html`<div class="land"><header class="top"><${Logo} /><nav><${A} href="/templates" cls="tl">Templates<//><${A} href="/about" cls="tl">About<//><button type="button" class="b ghost" onClick=${importSite}>Open a site</button><${A} href="/templates" cls="b">Start a site<//></nav></header>
    <main><section class="hero2"><div><h1>Build your portfolio and put it online, free</h1><p>Lay out your photographs, films and design work in a visual editor. Publish to your own GitHub account, at a free address or a domain you own.</p><div class="row"><${A} href="/templates" cls="b big">Start a site<//><${A} href="/templates" cls="b ghost big">See the templates<//></div></div><${Sheet} /></section>
    <section class="lsec" id="designs"><h2>Pick a starting design, then change all of it</h2><div class="tpg">${FRONT.map((t) => html`<figure class="tpc"><${A} href=${'/templates/' + t.id} cls="tpl" aria-label=${'Preview ' + t.name}><${Thumb} doc=${t.doc} ratio=${0.78} /><b>Preview</b><//><figcaption><div><strong>${t.name}</strong><span>${t.blurb}</span></div></figcaption></figure>`)}</div><p class="more"><${A} href="/templates" cls="b big">See all ${TEMPLATES.length - 1} templates<//></p></section>
    <section class="lsec facts"><div><h2>Nothing to sign up for here</h2><p>Open the editor and start. Drafts stay in this browser until you publish. You need a free GitHub account only to put the site online.</p></div><div><h2>Your own domain</h2><p>Copy a few DNS records from Settings. GitHub checks them and sets up the security certificate.</p></div><div><h2>Yours to take</h2><p>Your site lives in your account as plain HTML. Download it whenever you like. The software is open source.</p></div></section></main>
    <${Foot} /></div>`;
}
const Foot = () => html`<footer class="lfoot"><span>Proofsheet is free software under the AGPL.</span><span class="lfl"><${A} href="/about">About<//><a href="https://github.com/ethanrsklar/proofsheet">Source code</a>${!LOCAL && html`<${A} href="/report">Report a site<//>`}</span></footer>`;
// The About page, inside whichever header fits: the app's own bar for someone signed in, the front page's otherwise.
function AboutPage() {
  if (!LOCAL && CFG.user) return html`<${Top} /><${About} /><${Foot} />`;
  const open = !LOCAL && (CFG.signups !== 'closed' || CFG.firstRun);
  return html`<div class="land"><header class="top"><${Logo} /><nav><${A} href="/templates" cls="tl">Templates<//><${A} href="/about" cls="tl">About<//>${LOCAL ? html`<button type="button" class="b ghost" onClick=${importSite}>Open a site</button><${A} href="/templates" cls="b">Start a site<//>` : html`<${A} href="/login" cls="b ghost">Log in<//>${open && html`<${A} href="/signup" cls="b">Sign up<//>`}`}</nav></header><${About} /><${Foot} /></div>`;
}
function Landing() {
  title('');
  if (LOCAL) return html`<${LocalLanding} />`;
  const open = CFG.signups !== 'closed' || CFG.firstRun;
  return html`<div class="land"><header class="top"><${Logo} /><nav><${A} href="/templates" cls="tl">Templates<//><${A} href="/about" cls="tl">About<//><${A} href="/login" cls="b ghost">Log in<//>${open && html`<${A} href="/signup" cls="b">Sign up<//>`}</nav></header>
    <main><section class="hero2"><div><h1>Build your portfolio and host it here, free</h1><p>Lay out your photographs, films and design work in a visual editor. Publish to a free address, or connect a domain you own.</p><div class="row">${open && html`<${A} href="/signup" cls="b big">Start a site<//>`}<${A} href="/templates" cls="b ghost big">See the templates<//></div></div><${Sheet} /></section>
    <section class="lsec" id="designs"><h2>Pick a starting design, then change all of it</h2><div class="tpg">${FRONT.map((t) => html`<figure class="tpc"><${A} href=${'/templates/' + t.id} cls="tpl" aria-label=${'Preview ' + t.name}><${Thumb} doc=${t.doc} ratio=${0.78} /><b>Preview</b><//><figcaption><div><strong>${t.name}</strong><span>${t.blurb}</span></div></figcaption></figure>`)}</div><p class="more"><${A} href="/templates" cls="b big">See all ${TEMPLATES.length - 1} templates<//></p></section>
    <section class="lsec facts"><div><h2>Your own domain</h2><p>Add two or three DNS records and the server checks them, sets up the security certificate and sends visitors to your address.</p></div><div><h2>Private client galleries</h2><p>Put a password on any page. Messages from your contact form arrive in an inbox next to the editor.</p></div><div><h2>Yours to take</h2><p>The software is open source. Export any site as plain HTML files and host it somewhere else whenever you like.</p></div></section></main>
    <${Foot} /></div>`;
}

/* ---------- accounts ---------- */
const Card = ({ h, children }) => html`<div class="gatep"><header class="top"><${Logo} /></header><main class="card"><h1>${h}</h1>${children}</main></div>`;
const In = ({ label, hint, ...p }) => html`<label class="f"><span>${label}</span><input ...${p} />${hint && html`<small>${hint}</small>`}</label>`;
const Msg = ({ e }) => html`<p class="err" role="alert">${e}</p>`;
function Login() {
  title('Log in');
  const f = useForm(async (v) => { await post('/login', v); await refresh(); go(pending() || '/'); });
  return html`<${Card} h="Log in"><form onSubmit=${f.submit}><${In} label="Email" name="email" type="email" autocomplete="username" required autofocus /><${In} label="Password" name="password" type="password" autocomplete="current-password" required /><${Msg} e=${f.err} /><button class="b full big" disabled=${f.busy}>Log in</button></form><p class="alt"><${A} href="/forgot">Forgot your password?<//>${CFG.signups !== 'closed' && html`<${A} href="/signup">Create an account<//>`}</p><//>`;
}
function Signup() {
  title('Create an account');
  const inv = new URLSearchParams(location.search).get('invite') || '';
  const f = useForm(async (v) => { await post('/signup', v); await refresh(); go(pending() || '/templates'); });
  if (CFG.signups === 'closed' && !CFG.firstRun) return html`<${Card} h="Sign-ups are closed"><p class="lede">This server is not taking new accounts${CFG.operator ? html`. Ask <a href=${'mailto:' + CFG.operator}>${CFG.operator}</a> for access` : ''}.</p><//>`;
  return html`<${Card} h="Create an account">${CFG.firstRun && html`<p class="lede">This is the first account on this server, so it will be the administrator.</p>`}<form onSubmit=${f.submit}><${In} label="Your name" name="name" autocomplete="name" autofocus /><${In} label="Email" name="email" type="email" autocomplete="username" required /><${In} label="Password" name="password" type="password" autocomplete="new-password" minlength="10" required hint="At least 10 characters" />${CFG.signups === 'invite' && !CFG.firstRun && html`<${In} label="Invite code" name="invite" value=${inv} required />`}<${Msg} e=${f.err} /><button class="b full big" disabled=${f.busy}>Create account</button></form><p class="alt"><${A} href="/login">I already have an account<//></p><//>`;
}
function Forgot() {
  title('Reset your password'); const [sent, set] = useState(false);
  const f = useForm(async (v) => { await post('/forgot', v); set(true); });
  return html`<${Card} h="Reset your password">${sent ? html`<p class="lede">If there is an account with that email, a reset link is on its way. It works for 2 hours.</p>` : !CFG.canMail ? html`<p class="lede">This server does not send email. Ask ${CFG.operator ? html`<a href=${'mailto:' + CFG.operator}>${CFG.operator}</a>` : 'the person who runs it'} for a reset link.</p>` : html`<form onSubmit=${f.submit}><${In} label="Email" name="email" type="email" required autofocus /><${Msg} e=${f.err} /><button class="b full big" disabled=${f.busy}>Send reset link</button></form>`}<p class="alt"><${A} href="/login">Back to log in<//></p><//>`;
}
function Reset() {
  title('Choose a new password'); const token = useRef(location.hash.slice(1)).current;
  useEffect(() => { history.replaceState(null, '', '/reset'); }, []);
  const f = useForm(async (v) => { await post('/reset', { ...v, token }); await refresh(); go('/'); toast('Password changed'); });
  return html`<${Card} h="Choose a new password"><form onSubmit=${f.submit}><${In} label="New password" name="password" type="password" autocomplete="new-password" minlength="10" required autofocus hint="At least 10 characters" /><${Msg} e=${f.err} /><button class="b full big" disabled=${f.busy}>Save password</button></form><//>`;
}
function Report() {
  title('Report a site'); const [sent, set] = useState(false);
  const f = useForm(async (v) => { await post('/report', v); set(true); });
  return html`<${Card} h="Report a site">${sent ? html`<p class="lede">Thanks. The administrator of this server will look at it.</p>` : html`<form onSubmit=${f.submit}><${In} label="Address of the site" name="url" required /><label class="f"><span>What is wrong with it?</span><textarea name="reason" rows="5" required></textarea></label><${In} label="Your email (optional)" name="contact" type="email" /><${Msg} e=${f.err} /><button class="b full big" disabled=${f.busy}>Send report</button></form>`}<//>`;
}

/* ---------- dashboard ---------- */
const Top = ({ children }) => LOCAL ? html`<header class="top app"><${Logo} /><nav><${A} href="/templates" cls="tl">Templates<//><${A} href="/about" cls="tl">About<//></nav></header>` : html`<header class="top app"><${Logo} /><nav><${A} href="/templates" cls="tl">Templates<//><${A} href="/about" cls="tl">About<//>${children}${CFG.user.admin && html`<${A} href="/admin" cls="tl">Server<//>`}<${A} href="/account" cls="tl">Account<//><button type="button" class="tl" onClick=${async () => { await post('/logout').catch(fail); await refresh(); go('/'); }}>Log out</button></nav></header>`;
function Dashboard() {
  title('Your sites'); const [d, set] = useState(null);
  const load = () => get('/sites').then(set).catch(fail); useEffect(() => { load(); }, []);
  if (!d) return html`<${Top} /><${Spinner} />`;
  if (!d.sites.length) return html`<${Top} /><main class="wrap empty"><h1>Start your first site</h1><p class="lede">Choose a design, swap in your work and publish when it is ready.</p><div class="row"><${A} href="/templates" cls="b big">Choose a design<//><button type="button" class="b ghost big" onClick=${importSite}>Open a site</button></div></main>`;
  const act = (f, msg) => async () => { try { await f(); if (msg) toast(msg); load(); } catch (e) { fail(e); } };
  const remove = async (s) => { if (await ask({ title: `Delete ${s.name}?`, text: LOCAL ? 'This deletes the draft and its files from this browser. A published copy stays on GitHub until you delete the repository there. Type the site name to confirm.' : 'The site, its files, messages and domains are deleted for good. Type the site name to confirm.', label: 'Site name', match: s.name, ok: 'Delete site', danger: true })) act(() => del('/sites/' + s.id), 'Site deleted')(); };
  return html`<${Top} /><main class="wrap"><div class="hrow"><h1>Your sites</h1><div class="row"><button type="button" class="b ghost" onClick=${importSite}>Open a site</button><${A} href="/templates" cls="b"><${Icon} n="plus" s="16" /> New site<//></div></div>
    <div class="tgrid">${d.sites.map((s) => html`<figure key=${s.id} class="site"><${A} href=${'/site/' + s.id} cls="tlink" aria-label=${'Edit ' + s.name}><${Thumb} doc=${s.doc} media=${s.media} siteId=${s.id} negative=${!s.published} /><//><figcaption><div><strong>${s.name}</strong>${s.suspended ? html`<span class="red">Suspended by the administrator</span>` : s.published ? html`<a href=${s.url} target="_blank" rel="noopener">${s.url.replace(/^https?:\/\//, '')}</a>` : html`<span>Not published</span>`}${s.published && s.dirty && html`<span>Has unpublished changes</span>`}${s.unread > 0 && html`<${A} href=${`/site/${s.id}/inbox`}>${s.unread} new ${s.unread === 1 ? 'message' : 'messages'}<//>`}</div>
      <${Menu} label=${'Options for ' + s.name} items=${[{ label: 'Rename', run: async () => { const v = await ask({ title: 'Rename site', label: 'Name', value: s.name, ok: 'Rename', hint: 'Only you see this name. The name on the site itself is in Style.' }); if (v) act(() => patch('/sites/' + s.id, { name: v }))(); } }, { label: 'Settings', run: () => go(`/site/${s.id}/settings`) }, { label: 'Duplicate', run: act(() => post(`/sites/${s.id}/duplicate`), 'Site duplicated') }, (!s.role || ['owner', 'admin'].includes(s.role)) && { label: 'Export as a zip', run: act(() => saveZip(s.id)) }, { label: 'Delete', danger: true, run: () => remove(s) }]} /></figcaption></figure>`)}</div>
    ${LOCAL ? html`<p class="storage">Drafts are saved in this browser only. Clearing its data deletes them, so export a zip to keep a copy or to carry on at another computer. ${size(d.usage)} used.</p>` : html`<p class="storage">${size(d.usage)} of ${size(d.quota)} storage used</p>`}</main>`;
}
// Someone without an account picks a design first and gets it after signing up.
const begin = (t, theme) => { if (LOCAL || CFG.user) return start(t, theme); invited = '/templates/' + t.id; go(CFG.signups === 'closed' && !CFG.firstRun ? '/login' : '/signup'); };
function TemplatesPage({ id }) {
  title(id ? TEMPLATES.find((t) => t.id === id)?.name || 'Templates' : 'Templates');
  if (id) return html`<${TemplatePreview} key=${id} id=${id} begin=${begin} />`;
  return html`${LOCAL || CFG.user ? html`<${Top} />` : html`<header class="top"><${Logo} /><nav><${A} href="/login" cls="b ghost">Log in<//></nav></header>`}<${Templates} begin=${begin} />`;
}
function Account() {
  title('Account'); const u = CFG.user;
  const info = useForm(async (v) => { await patch('/me', v); await refresh(); toast('Saved'); });
  const pw = useForm(async (v) => { await post('/me/password', v); toast('Password changed. Other devices have been logged out.'); });
  const bye = async () => { const p = await ask({ title: 'Delete your account?', text: 'Every site, file and message you have here is deleted for good. Enter your password to confirm.', label: 'Password', type: 'password', ok: 'Delete account', danger: true }); if (!p) return; try { await del('/me', { password: p }); await refresh(); go('/'); } catch (e) { fail(e); } };
  return html`<${Top} /><main class="wrap narrow"><h1>Account</h1><form class="block" onSubmit=${info.submit}><${In} label="Name" name="name" defaultValue=${u.name} value=${u.name} /><${In} label="Email" name="email" type="email" value=${u.email} required /><${In} label="Current password" name="current" type="password" autocomplete="current-password" hint="Only needed to change your email" /><${Msg} e=${info.err} /><button class="b" disabled=${info.busy}>Save</button></form>
    <form class="block" onSubmit=${pw.submit}><h2>Change password</h2><${In} label="Current password" name="current" type="password" autocomplete="current-password" required /><${In} label="New password" name="password" type="password" autocomplete="new-password" minlength="10" required hint="At least 10 characters" /><${Msg} e=${pw.err} /><button class="b" disabled=${pw.busy}>Change password</button></form>
    <div class="block"><h2>Delete account</h2><p class="lede">Export your sites first if you want to keep them.</p><button type="button" class="b ghost red" onClick=${bye}>Delete account</button></div></main>`;
}

/* ---------- one site ---------- */
function Site({ id, tab, sub }) {
  const [site, setSite] = useState(null); const [doc, setDoc] = useState(null); const [media, setMedia] = useState({}); const [locks, setLocks] = useState([]); const [store, setStore] = useState(null);
  const [status, setStatus] = useState('saved'); const [pageId, setPageId] = useState(null); const [sel, setSel] = useState(null); const [editPage, setEditPage] = useState(null); const [picker, setPicker] = useState(null); const [, bump] = useState(0); const [gone, setGone] = useState(''); const [connecting, setConnecting] = useState(false); const [note, setNote] = useState(''); const [imgEd, setImgEd] = useState(null); const [focus, setFocus] = useState(null);
  const R = useRef({ past: [], next: [], key: '', at: 0, rev: 0, saving: null, dirty: false }).current; const scroll = useRef(null), resend = useRef(() => {}), where = useRef(() => {});
  const load = (s, l) => { setSite(s); setDoc(s.doc); R.doc = s.doc; R.rev = s.rev; R.past = []; R.next = []; R.dirty = false; setMedia(s.media); if (l) setLocks(l); setPageId(s.doc.home); setSel(null); setStatus('saved'); };
  useEffect(() => { get('/sites/' + id).then((r) => { load(r.site, r.locks); setStore({ usage: r.usage, quota: r.quota }); }).catch((e) => setGone(e.message)); }, [id]);
  useEffect(() => { const w = (e) => { if (R.dirty || R.saving) { e.preventDefault(); e.returnValue = ''; } }; addEventListener('beforeunload', w); return () => { removeEventListener('beforeunload', w); if (R.dirty) save(true); }; }, []);

  const save = useCallback(async (now) => {
    clearTimeout(R.timer);
    if (!now) { R.timer = setTimeout(() => save(true).catch(() => {}), 700); return; }
    if (R.saving) { await R.saving.catch(() => {}); }
    if (!R.dirty) return;
    R.dirty = false; setStatus('saving');
    R.saving = put(`/sites/${id}/draft`, { rev: R.rev, doc: R.doc });
    try { const r = await R.saving; R.rev = r.rev; setStatus(R.dirty ? 'saving' : 'saved'); setSite((s) => ({ ...s, dirty: true, rev: r.rev })); } catch (e) {
      R.dirty = true; setStatus('error');
      if (e.conflict) {
        if (!R.asking) { R.asking = true; const keep = await ask({ title: 'This site changed in another window', text: 'Load the other version, or close this to stay here. If you stay, your next publish is blocked until you load it.', ok: 'Load other version' }); R.asking = false; if (keep) { const r = await get('/sites/' + id); load(r.site, r.locks); } }
      } else { toast(e.message, { bad: true }); R.timer = setTimeout(() => save(true).catch(() => {}), 8000); }
      throw e;
    } finally { R.saving = null; }
  }, [id]);
  const commit = (d) => { R.doc = d; R.dirty = true; setDoc(d); setStatus('saving'); save(); };
  // Edits with the same key within a second and a half count as one undo step.
  // quiet changes are fixes the editor makes by itself, such as fitting rows to text. They do not get an undo step.
  const update = (f, key, quiet) => {
    const d = structuredClone(R.doc); f(d);
    if (quiet) { if (JSON.stringify(d) !== JSON.stringify(R.doc)) commit(d); return; }
    const same = key && R.key === key && Date.now() - R.at < 1500;
    if (!same) { R.past.push(R.doc); if (R.past.length > 100) R.past.shift(); }
    R.next = []; R.key = key || ''; R.at = Date.now(); commit(d);
  };
  const step = (a, b) => () => { if (!R[a].length) return; R[b].push(R.doc); const d = R[a].pop(); R.key = ''; if (!d.pages.some((p) => p.id === pageRef.current)) { setPageId(d.home); } commit(d); bump((x) => x + 1); };
  const pageRef = useRef(); pageRef.current = pageId;
  if (gone) return html`<${Top} /><main class="wrap empty"><h1>This site could not be opened</h1><p class="lede">${gone}</p><${A} href="/" cls="b">Your sites<//></main>`;
  if (!site) return html`<${Spinner} />`;
  title(site.name);
  const findSection = (d, sid) => { for (const p of d.pages) { const s = allSections(p).find((x) => x.id === sid); if (s) return s; } };
  const S = {
    siteId: id, site, doc, media, setMedia, locks, setLocks, pageId, sel, setSel, editPage, setEditPage, scroll, resend, where, save, update, findSection, undo: step('past', 'next'), redo: step('next', 'past'), canUndo: R.past.length > 0, canRedo: R.next.length > 0,
    openPage: (p) => { setPageId(p); setSel(null); },
    sectionAction: (a, sid) => {
      if (a === 'del' && sel === sid) setSel(null);
      update((d) => { const p = d.pages.find((x) => x.sections?.some((s) => s.id === sid)); if (!p) return; const i = p.sections.findIndex((s) => s.id === sid), s = p.sections[i]; if (a === 'up' && i) p.sections.splice(i - 1, 0, ...p.sections.splice(i, 1)); if (a === 'down') p.sections.splice(i + 1, 0, ...p.sections.splice(i, 1)); if (a === 'dup') p.sections.splice(i + 1, 0, copySection(s)); if (a === 'eye') s.hidden = !s.hidden; if (a === 'del') p.sections.splice(i, 1); });
      if (a === 'del') toast('Section deleted. Undo brings it back.');
      if (a === 'up' || a === 'down') scroll.current = sid;
    }
  };
  R.media = media;
  const lib = { siteId: id, media, setMedia, storage: store, setUsage: (usage) => setStore((s) => ({ ...s, usage })) };
  const c = { doc, media, siteId: id, pickMedia: (o) => new Promise((res) => setPicker({ ...o, done: (v) => { setPicker(null); res(v); } })), setFocus: (m, url) => setFocus({ m, url }), editImage: (m) => new Promise((res) => setImgEd({ m, done: res })),
    addFont: async () => { const r = await new Promise((res) => setPicker({ accept: 'font', done: (v) => { setPicker(null); res(v); } })); if (!r) return null; const name = (R.media[r[0]]?.name || 'Font').replace(/\.\w+$/, '').replace(/[-_]+/g, ' '); update((d) => { if (!d.fonts.some((f) => f.media === r[0])) d.fonts.push({ name, media: r[0] }); }); return 'c:' + r[0]; },
    editAlt: (m) => media[m] && editAlt(id, media[m], (x) => setMedia((y) => ({ ...y, [x.id]: x }))) };
  const published = (x) => { setSite((s) => ({ ...s, ...x })); setConnecting(false); toast('Published. GitHub can take a minute or two to show it.', { href: x.url, hrefText: 'Open site' }); };
  const publishLocal = async () => {
    try {
      await save(true);
      if (usesForm(R.doc) && !(await ask({ title: 'Your contact form needs an address', text: 'GitHub Pages cannot receive messages, so the form is left out of your published site. To keep it, open the contact section and add your email or a form service address.', ok: 'Publish without the form' }))) return;
      if (!site.connected) return setConnecting(true);
      const r = await post(`/sites/${id}/publish`, { onProgress: setNote }); published(r.site);
    } catch (e) { if (e.connect) { setSite((s) => ({ ...s, connected: false })); setConnecting(true); } if (!e.conflict) fail(e); } finally { setNote(''); }
  };
  const publish = LOCAL ? publishLocal : async () => { try { await save(true); const r = await post(`/sites/${id}/publish`); setSite((s) => ({ ...s, ...r.site })); toast('Published', { href: r.site.url, hrefText: 'Open site' }); } catch (e) { if (!e.conflict) fail(e); } };
  const dirty = !site.published || site.dirty || status !== 'saved';
  const role = site.role || 'owner', boss = role === 'owner' || role === 'admin', sell = boss || role === 'seller', edits = role !== 'seller';
  const tabs = LOCAL ? [['selling', 'Selling'], ['marketing', 'Marketing'], ['files', 'Files']] : [sell && ['selling', 'Selling'], sell && ['scheduling', 'Scheduling'], sell && ['contacts', 'Contacts'], sell && ['marketing', 'Marketing'], edits && ['files', 'Files'], edits && ['inbox', 'Inbox', site.unread], ['visits', 'Analytics']].filter(Boolean);
  const settings = [(LOCAL || boss) && ['address', 'Domains'], ['site', 'Language and time zone'], ['search', 'SEO and sharing'], !LOCAL && edits && ['password', 'Site password'], ['redirects', 'Redirects'], !LOCAL && boss && ['team', 'People who can edit'], ['versions', 'Version history'], ['code', CFG.allowCode ? 'Custom code' : 'Custom CSS'], (LOCAL || boss) && ['export', 'Export and delete']].filter(Boolean);
  S.seller = !edits;
  return html`<${Workspace} S=${S} c=${c} tab=${tab} sub=${sub || (boss ? 'address' : 'site')} tabs=${tabs} settings=${settings} allowCode=${CFG.allowCode} publish=${publish} dirty=${dirty} note=${note} status=${status}>
    ${site.suspended && html`<p class="banner">The administrator suspended this site. You can still edit and export it.</p>`}
    ${tab === 'files' && html`<main class="wrap"><h1>Files</h1><${Library} ...${lib} /></main>`}
    ${tab === 'inbox' && html`<${Inbox} S=${S} site=${site} setSite=${setSite} />`}
    ${tab === 'selling' && html`<${Selling} S=${S} c=${c} />`}${tab === 'scheduling' && html`<${Scheduling} S=${S} c=${c} />`}${tab === 'contacts' && html`<${Contacts} S=${S} c=${c} />`}${tab === 'marketing' && html`<${Marketing} S=${S} c=${c} />`}
    ${tab === 'visits' && html`<${Visits} id=${id} />`}
    ${tab === 'settings' && html`<${Settings} S=${S} c=${c} sub=${sub || (boss ? 'address' : 'site')} setSite=${setSite} load=${load} publish=${publish} />`}<//>
    ${imgEd && html`<${ImageEditor} m=${imgEd.m} siteId=${id} onClose=${() => { imgEd.done(null); setImgEd(null); }} onDone=${(r) => { setMedia((x) => ({ ...x, [r.media.id]: r.media })); lib.setUsage(r.usage); imgEd.done(r.media.id); setImgEd(null); }} />`}
    ${focus && html`<${FocusPicker} url=${focus.url} value=${doc.focus[focus.m]} onClose=${() => setFocus(null)} onDone=${(v) => { update((d) => { if (v) d.focus[focus.m] = v; else delete d.focus[focus.m]; }); setFocus(null); }} />`}
    ${connecting && html`<${Connect} site=${site} onDone=${(x) => published(x)} onClose=${() => setConnecting(false)} />`}
    ${picker && html`<${Picker} ...${lib} accept=${picker.accept} multi=${picker.multi} onPick=${picker.done} onClose=${() => picker.done(null)} />`}`;
}

function Inbox({ S, site, setSite }) {
  const [view, setView] = useState('mail'); const [list, set] = useState(null); const [open, setOpen] = useState(null);
  useEffect(() => { get(`/sites/${site.id}/messages`).then((r) => set(r.messages)).catch(fail); }, []);
  const mark = (m, read) => { if (!!m.read === read) return; set((l) => l.map((x) => (x.id === m.id ? { ...x, read: read ? 1 : 0 } : x))); setSite((s) => ({ ...s, unread: s.unread + (read ? -1 : 1) })); patch(`/sites/${site.id}/messages/${m.id}`, { read }).catch(fail); };
  const remove = async (m) => { if (!(await ask({ title: 'Delete this message?', text: 'This cannot be undone.', ok: 'Delete message', danger: true }))) return; mark(m, true); try { await del(`/sites/${site.id}/messages/${m.id}`); set((l) => l.filter((x) => x.id !== m.id)); } catch (e) { fail(e); } };
  if (!list) return html`<${Spinner} />`;
  const mailOf = (m) => m.data.find((d) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.value))?.value;
  return html`<main class="wrap narrow"><h1>Inbox</h1><div class="mtabs" role="group" aria-label="View"><button type="button" aria-pressed=${view === 'mail'} onClick=${() => setView('mail')}>Messages</button><button type="button" aria-pressed=${view === 'talk'} onClick=${() => setView('talk')}>Comments and reviews</button>${view === 'mail' && list.length > 0 && html`<a class="b ghost sm" href=${`/api/sites/${site.id}/messages/export`} download>Export CSV</a>`}</div>${view === 'talk' ? html`<${Comments} S=${S} />` : !list.length ? html`<p class="lede">Messages from the contact form on your site appear here.${CFG.canMail ? ' You also get a copy by email.' : ''}</p>` : html`<div class="inbox">${list.map((m) => html`<article key=${m.id} class=${m.read ? '' : 'new'}><button type="button" class="mh" aria-expanded=${open === m.id} onClick=${() => { setOpen(open === m.id ? null : m.id); mark(m, true); }}><strong>${m.data[0]?.value.slice(0, 80)}</strong><span>${m.data.at(-1)?.value.slice(0, 120)}</span><time>${when(m.created)}</time></button>${open === m.id && html`<div class="mbody"><dl>${m.data.map((d) => html`<dt>${d.label}</dt><dd>${d.value}</dd>`)}</dl><div class="row">${mailOf(m) && html`<a class="b" href=${'mailto:' + mailOf(m)}>Reply by email</a>`}<button type="button" class="b ghost" onClick=${() => { mark(m, false); setOpen(null); }}>Mark as new</button><button type="button" class="b ghost red" onClick=${() => remove(m)}>Delete</button></div></div>`}</article>`)}</div>`}</main>`;
}
function Visits({ id }) {
  const [d, set] = useState(null); useEffect(() => { get(`/sites/${id}/views`).then(set).catch(fail); }, []);
  if (!d) return html`<${Spinner} />`;
  const by = Object.fromEntries(d.days.map((x) => [x.day, x.n])); const days = Array.from({ length: 30 }, (_, i) => new Date(Date.parse(d.from) + i * 864e5).toISOString().slice(0, 10)); const max = Math.max(4, ...Object.values(by)); const total = Object.values(by).reduce((a, b) => a + b, 0);
  const lab = (x) => new Date(x + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return html`<main class="wrap narrow"><h1>${total.toLocaleString()} page ${total === 1 ? 'view' : 'views'} in 30 days</h1><p class="lede">Counted on this server without cookies and without storing anything about visitors.</p>
    <div class="bars" role="img" aria-label=${`Daily page views. The highest day had ${max === 4 && total < 4 ? Math.max(0, ...Object.values(by)) : max}.`}>${days.map((x) => html`<div title=${`${lab(x)}: ${by[x] || 0}`}><i style=${`height:${((by[x] || 0) / max) * 100}%`}></i></div>`)}</div><div class="barx"><span>${lab(days[0])}</span><span>${lab(days[29])}</span></div>
    ${d.pages.length > 0 && html`<table class="tb"><thead><tr><th>Page</th><th class="n">Views</th></tr></thead><tbody>${d.pages.map((p) => html`<tr><td>${p.path === '/' ? 'Home' : p.path}</td><td class="n">${p.n.toLocaleString()}</td></tr>`)}</tbody></table>`}
    ${d.facts.length > 0 && html`<div class="fcts">${[['source', 'Where visitors came from'], ['device', 'Devices'], ['campaign', 'Campaigns']].map(([k, l]) => { const r = d.facts.filter((f) => f.kind === k).slice(0, 12), top = Math.max(1, ...r.map((f) => f.n)); return r.length ? html`<section><h2 class="gh">${l}</h2>${r.map((f) => html`<p class="fct"><i style=${`width:${(f.n / top) * 100}%`}></i><span>${f.key}</span><b>${f.n.toLocaleString()}</b></p>`)}</section>` : ''; })}</div><p class="lede small">Add ?utm_source=name and &utm_campaign=name to links you share to see them here.</p>`}</main>`;
}

/* ---------- settings ---------- */
function Settings({ S, c, sub, setSite, load, publish }) {
  const set = (k, v, live) => S.update((d) => { d[k] = v; }, live && 'doc' + k);
  const id = S.siteId;
  return html`<main class="wrap sett"><div>
    ${sub === 'address' && (LOCAL ? html`<${GitHubAddress} S=${S} setSite=${setSite} publish=${publish} />` : html`<${Address} S=${S} setSite=${setSite} />`)}
    ${sub === 'search' && html`<h1>SEO and sharing</h1><${Fields} c=${c} value=${S.doc} onChange=${set} fields=${[{ key: 'desc', type: 'textarea', label: 'Site description', hint: 'Shown in search results and link previews. Pages can have their own.' }, { key: 'shareImage', type: 'media', accept: 'image', label: 'Image when shared' }, { key: 'favicon', type: 'media', accept: 'image', label: 'Browser tab icon', hint: 'A square image works best' }, { key: 'noindex', type: 'toggle', label: 'Hide the whole site from search engines' }]} />`}
    ${sub === 'site' && html`<h1>Language and time zone</h1><${Fields} c=${c} value=${S.doc} onChange=${set} fields=${[{ key: 'lang', type: 'text', label: 'Language code', hint: 'en, es, fr, pt-BR' }]} /><${Region} S=${S} />`}
    ${sub === 'password' && !LOCAL && html`<${SitePassword} S=${S} />`}${sub === 'redirects' && html`<${Redirects} S=${S} c=${c} />`}${sub === 'team' && !LOCAL && html`<${Team} S=${S} />`}
    ${sub === 'versions' && html`<${Versions} S=${S} load=${load} />`}
    ${sub === 'code' && html`<h1>${CFG.allowCode ? 'Custom code' : 'Custom CSS'}</h1><p class="lede">For people who write code. Changes go live when you publish.</p><${Fields} c=${c} value=${S.doc} onChange=${set} fields=${[{ key: 'css', type: 'code', label: 'CSS', hint: 'Applied after the theme, here and on your site. Theme colors are variables: --bg, --fg, --accent, --tint.' }, ...(CFG.allowCode ? [{ key: 'head', type: 'code', label: 'HTML for the head', hint: 'Analytics or verification tags. Runs on your published site only.' }] : [])]} />`}
    ${sub === 'export' && html`<${Leave} S=${S} setSite=${setSite} />`}</div></main>`;
}
function Address({ S, setSite }) {
  const id = S.siteId, s = S.site; const [doms, setD] = useState(null); const [busy, setBusy] = useState(''); const [slug, setSlug] = useState(s.slug); const [note, setNote] = useState({});
  useEffect(() => { get(`/sites/${id}/domains`).then((r) => setD(r.domains)).catch(fail); }, []);
  const sync = async (r) => { setD(r.domains); const x = await get('/sites/' + id); setSite((y) => ({ ...y, url: x.site.url })); };
  const saveSlug = useForm(async () => { const r = await patch('/sites/' + id, { slug }); setSite((y) => ({ ...y, ...r.site, doc: y.doc })); setSlug(r.site.slug); toast('Address changed'); });
  const add = useForm(async (v) => { await sync(await post(`/sites/${id}/domains`, v)); });
  const check = async (d) => { setBusy(d.id); try { const r = await post(`/sites/${id}/domains/${d.id}/check`); await sync(r); const x = r.result; setNote((n) => ({ ...n, [d.id]: x.verified && x.pointing ? '' : !x.verified ? 'The TXT record was not found yet. DNS changes usually appear within an hour, and can take up to a day.' : 'The domain is yours, but it does not point here yet. If you use a proxy such as Cloudflare, turn the proxy off for these records.' })); if (x.verified && x.pointing) toast('Domain connected'); } catch (e) { fail(e); } setBusy(''); };
  const act = async (f) => { try { await sync(await f()); } catch (e) { fail(e); } };
  return html`<h1>Domains</h1><form onSubmit=${saveSlug.submit}><label class="f"><span>Free address</span><div class="pre2"><i>${CFG.scheme}://</i><input value=${slug} onInput=${(e) => setSlug(e.target.value.toLowerCase())} spellcheck=${false} autocapitalize="off" /><i>.${CFG.sitesDomain}</i></div></label><${Msg} e=${saveSlug.err} /><button class="b" disabled=${slug === s.slug || saveSlug.busy}>Change address</button></form>
    <h2>Your own domain</h2><p class="lede">Use a domain you already own. You need access to its DNS settings, usually at the company where you bought it.</p>
    <form class="addd" onSubmit=${add.submit}><input name="domain" aria-label="Domain" placeholder="janedoe.com" required spellcheck=${false} autocapitalize="off" /><button class="b" disabled=${add.busy}>Connect domain</button></form><${Msg} e=${add.err} />
    ${(doms || []).map((d) => { const ok = d.verified && d.pointing; return html`<section class="dom" key=${d.id}><header><strong>${d.domain}</strong><span class=${'pill ' + (ok ? 'ok' : d.verified ? 'mid' : '')}>${ok ? 'Connected' : d.verified ? 'Verified, not pointing here yet' : 'Waiting for DNS records'}</span><${Menu} label=${'Options for ' + d.domain} items=${[d.verified && { label: d.primary ? 'Stop using as main address' : 'Use as main address', run: async () => { if (!d.primary && !d.pointing && !(await ask({ title: `Send visitors to ${d.domain}?`, text: 'This domain does not point here yet, so your site may be unreachable until it does.', ok: 'Use it anyway' }))) return; act(() => post(`/sites/${id}/domains/${d.id}/primary`, { on: !d.primary })); } }, { label: 'Remove domain', danger: true, run: async () => { if (await ask({ title: `Remove ${d.domain}?`, text: 'Your site stops answering at this domain. Your free address keeps working.', ok: 'Remove domain', danger: true })) act(() => del(`/sites/${id}/domains/${d.id}`)); } }]} /></header>
      ${d.primary && html`<p>Main address. Your other addresses send visitors here.</p>`}
      ${!ok && html`<p>Add these records where you manage DNS for the domain.</p><div class="tbw"><table class="tb dns"><thead><tr><th>Type</th><th>Name</th><th>Value</th></tr></thead><tbody>${d.records.map((r) => html`<tr><td>${r.type}</td><td><button type="button" class="cp" title="Copy" onClick=${() => copy(r.name)}>${r.name}<${Icon} n="copy" s="14" /></button></td><td><button type="button" class="cp" title="Copy" onClick=${() => copy(r.value)}>${r.value}<${Icon} n="copy" s="14" /></button><small>${r.why}</small></td></tr>`)}</tbody></table></div><p class="lede">Some providers add your domain to the name for you. There, enter only the part before it: <code>_proofsheet</code> for the first record and <code>@</code> for the bare domain. Remove any older A or AAAA records for the same name.</p>${d.noIp && html`<p class="err">This server has not been told its public IP address, so the A record is missing. The administrator can set SERVER_IPV4.</p>`}`}
      ${note[d.id] && html`<p class="err" role="status">${note[d.id]}</p>`}${!ok && html`<button type="button" class="b" disabled=${busy === d.id} onClick=${() => check(d)}>${busy === d.id ? 'Checking' : 'Check records'}</button><small class="cks">${d.checked ? `Last checked ${when(d.checked)}. ` : ''}Records are also checked every few minutes for a week.</small>`}</section>`; })}`;
}
function Versions({ S, load }) {
  const [l, set] = useState(null); useEffect(() => { get(`/sites/${S.siteId}/versions`).then((r) => set(r.versions)).catch(fail); }, []);
  const back = async (v) => { if (!(await ask({ title: 'Load this version into the editor?', text: 'It replaces your current draft. Your published site does not change until you publish.', ok: 'Load version' }))) return; try { await S.save(true).catch(() => {}); const r = await post(`/sites/${S.siteId}/versions/${v.id}/restore`); load(r.site); go('/site/' + S.siteId); toast('Version loaded'); } catch (e) { fail(e); } };
  return html`<h1>Version history</h1><p class="lede">A copy is kept each time you publish, and before you update the site from a zip. The last 30 stay.</p>${l && (l.length ? html`<ul class="vers">${l.map((v, i) => html`<li><span>${when(v.created)}${v.note ? ' (draft from before a zip was opened)' : i === l.findIndex((x) => !x.note) && S.site.published ? ' (live now)' : ''}</span><button type="button" class="b ghost sm" onClick=${() => back(v)}>Load in editor</button></li>`)}</ul>` : html`<p>Nothing published yet.</p>`)}`;
}
const MOVE = 'A zip with your whole site. To keep working on another computer, open Proofsheet there, choose Open a site and pick the zip. It also holds plain web pages that run on any web host.';
function Leave({ S, setSite }) {
  const s = S.site;
  if (LOCAL) return html`<${LocalLeave} S=${S} setSite=${setSite} />`;
  return html`<h1>Export and delete</h1><section class="block"><h2>Export</h2><p class="lede">${MOVE} Orders, messages, members and other records stay on this server, and so do page passwords and full-size originals.</p><button type="button" class="b" onClick=${async () => { try { await S.save(true); await saveZip(s.id); } catch (e) { fail(e); } }}>Download zip</button></section>
    <section class="block"><h2>Take offline</h2><p class="lede">Visitors see a notice that the site is not published. Your draft stays here.</p><button type="button" class="b ghost" disabled=${!s.published} onClick=${async () => { try { const r = await post(`/sites/${s.id}/unpublish`); setSite((x) => ({ ...x, ...r.site })); toast('Site is offline'); } catch (e) { fail(e); } }}>Unpublish site</button></section>
    <section class="block"><h2>Delete site</h2><p class="lede">Deletes the site, its files, messages and domains for good.</p><button type="button" class="b ghost red" onClick=${async () => { if (!(await ask({ title: `Delete ${s.name}?`, text: 'This cannot be undone. Type the site name to confirm.', label: 'Site name', match: s.name, ok: 'Delete site', danger: true }))) return; try { await del('/sites/' + s.id); go('/'); toast('Site deleted'); } catch (e) { fail(e); } }}>Delete site</button></section>`;
}

function LocalLeave({ S, setSite }) {
  const s = S.site;
  return html`<h1>Export and delete</h1><section class="block"><h2>Export</h2><p class="lede">${MOVE}</p><button type="button" class="b" onClick=${async () => { try { await S.save(true); await saveZip(s.id); } catch (e) { fail(e); } }}>Download zip</button></section>
    <section class="block"><h2>Take offline</h2><p class="lede">Turns off GitHub Pages for this site. The files stay in your repository, which you can delete on GitHub. Your draft stays here.</p><button type="button" class="b ghost" disabled=${!s.published} onClick=${async () => { try { const r = await post(`/sites/${s.id}/unpublish`); setSite((x) => ({ ...x, ...r.site, doc: x.doc })); toast('Site is offline'); } catch (e) { if (e.connect) toast('Publish once in this tab first, so Proofsheet has your access key. You can also turn off Pages in the repository settings on GitHub.', { bad: true }); else fail(e); } }}>Unpublish site</button></section>
    <section class="block"><h2>Delete from this browser</h2><p class="lede">Deletes the draft and its files here. A published copy stays on GitHub.</p><button type="button" class="b ghost red" onClick=${async () => { if (!(await ask({ title: `Delete ${s.name}?`, text: 'This cannot be undone. Type the site name to confirm.', label: 'Site name', match: s.name, ok: 'Delete site', danger: true }))) return; try { await del('/sites/' + s.id); await refresh(); go('/'); toast('Site deleted'); } catch (e) { fail(e); } }}>Delete site</button></section>`;
}

/* ---------- administration ---------- */
function Admin() {
  title('Server'); const [d, set] = useState(null); const [q, setQ] = useState('');
  const load = () => get('/admin').then(set).catch(fail); useEffect(() => { load(); }, []);
  if (!CFG.user.admin) return html`<${Top} /><main class="wrap empty"><h1>Only administrators can open this page</h1></main>`;
  if (!d) return html`<${Top} /><${Spinner} />`;
  const act = (f, m) => async () => { try { await f(); if (m) toast(m); load(); } catch (e) { fail(e); } };
  const link = (c) => `${location.origin}/signup?invite=${c}`; const hit = (...a) => a.join(' ').toLowerCase().includes(q.toLowerCase());
  return html`<${Top} /><main class="wrap"><h1>Server</h1>
    ${d.reports.length > 0 && html`<section class="block"><h2>Reports</h2>${d.reports.map((r) => html`<div class="rep"><div><strong>${r.url}</strong><p>${r.reason}</p><small>${when(r.created)}${r.contact && `, from ${r.contact}`}</small></div><button type="button" class="b ghost sm" onClick=${act(() => patch('/admin/reports/' + r.id, {}))}>Close</button></div>`)}</section>`}
    <section class="block"><h2>Who can sign up</h2><div class="seg">${[['open', 'Anyone'], ['invite', 'People with an invite'], ['closed', 'Nobody']].map(([k, l]) => html`<button type="button" aria-pressed=${d.signups === k} onClick=${act(async () => { await patch('/admin/settings', { signups: k }); refresh(); })}>${l}</button>`)}</div>
      <div class="row"><button type="button" class="b ghost" onClick=${async () => { const note = await ask({ title: 'Create an invite', label: 'Who is it for?', ok: 'Create', hint: 'A note for yourself. Each invite works once.' }); if (note == null) return; try { const r = await post('/admin/invites', { note }); await copy(link(r.code)); load(); } catch (e) { fail(e); } }}>Create an invite link</button></div>
      ${d.invites.length > 0 && html`<div class="tbw"><table class="tb"><thead><tr><th>Invite</th><th>For</th><th>Status</th><th></th></tr></thead><tbody>${d.invites.map((i) => html`<tr><td><button type="button" class="cp" onClick=${() => copy(link(i.code))}>${i.code}<${Icon} n="copy" s="14" /></button></td><td>${i.note}</td><td>${i.used ? `Used by ${i.usedBy || 'a deleted account'}` : 'Not used'}</td><td>${!i.used && html`<button type="button" class="b ghost sm" onClick=${act(() => del('/admin/invites/' + i.code))}>Revoke</button>`}</td></tr>`)}</tbody></table></div>`}</section>
    <label class="f find"><span>Find an account or site</span><input type="search" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>
    <section class="block"><h2>Accounts</h2><div class="tbw"><table class="tb"><thead><tr><th>Email</th><th>Name</th><th class="n">Sites</th><th class="n">Storage</th><th>Status</th><th></th></tr></thead><tbody>${d.users.filter((u) => hit(u.email, u.name)).map((u) => html`<tr key=${u.id}><td>${u.email}</td><td>${u.name}</td><td class="n">${u.sites}</td><td class="n">${size(u.bytes)} of ${size((u.quota_mb ?? d.quotaMb) * 1048576)}</td><td>${u.suspended ? 'Suspended' : u.admin ? 'Administrator' : 'Active'}</td><td><${Menu} label=${'Options for ' + u.email} items=${[
      { label: 'Change storage limit', run: async () => { const v = await ask({ title: 'Storage limit', label: 'Megabytes', value: String(u.quota_mb ?? d.quotaMb), ok: 'Save', hint: `Leave empty for the default of ${d.quotaMb} MB` }); if (v != null) act(() => patch('/admin/users/' + u.id, { quotaMb: v }), 'Saved')(); } },
      { label: 'Create password reset link', run: async () => { try { const r = await post(`/admin/users/${u.id}/reset`); await ask({ title: 'Password reset link', text: `Send this to ${u.email}. It works once, for 48 hours.`, label: 'Link', value: r.url, ok: 'Done' }); } catch (e) { fail(e); } } },
      u.id !== CFG.user.id && { label: u.admin ? 'Remove administrator' : 'Make administrator', run: act(() => patch('/admin/users/' + u.id, { admin: !u.admin }), 'Saved') },
      u.id !== CFG.user.id && { label: u.suspended ? 'Lift suspension' : 'Suspend account', run: act(() => patch('/admin/users/' + u.id, { suspended: !u.suspended }), 'Saved') },
      u.id !== CFG.user.id && { label: 'Delete account', danger: true, run: async () => { if (await ask({ title: `Delete ${u.email}?`, text: 'All of their sites and files are deleted for good. Type the email to confirm.', label: 'Email', match: u.email, ok: 'Delete account', danger: true })) act(() => del('/admin/users/' + u.id), 'Account deleted')(); } }]} /></td></tr>`)}</tbody></table></div></section>
    <section class="block"><h2>Sites</h2><div class="tbw"><table class="tb"><thead><tr><th>Site</th><th>Owner</th><th>Status</th><th></th></tr></thead><tbody>${d.sites.filter((s) => hit(s.name, s.email, s.url)).map((s) => html`<tr key=${s.id}><td>${s.published && !s.suspended ? html`<a href=${s.url} target="_blank" rel="noopener">${s.url.replace(/^https?:\/\//, '')}</a>` : s.url.replace(/^https?:\/\//, '')}</td><td>${s.email}</td><td>${s.suspended ? 'Suspended' : s.published ? 'Published' : 'Draft'}</td><td><button type="button" class="b ghost sm" onClick=${act(() => patch('/admin/sites/' + s.id, { suspended: !s.suspended }), 'Saved')}>${s.suspended ? 'Lift suspension' : 'Suspend'}</button></td></tr>`)}</tbody></table></div></section></main>`;
}

/* ---------- router ---------- */
function App() {
  const [ready, setReady] = useState(false); const [, tick] = useState(0);
  refresh = async () => { CFG = await get('/config'); tick((x) => x + 1); };
  useEffect(() => { refresh().then(() => setReady(true)).catch((e) => { fail(e); }); const f = () => tick((x) => x + 1); addEventListener('route', f); addEventListener('popstate', f); return () => { removeEventListener('route', f); removeEventListener('popstate', f); }; }, []);
  if (!ready) return html`<${Spinner} /><${Toasts} />`;
  const p = here(); const m = p.match(/^\/site\/(\w+)(?:\/(\w+))?(?:\/(\w+))?$/);
  const tp = p.match(/^\/(?:new|templates)(?:\/(\w+))?$/); let view;
  if (LOCAL) {
    view = p === '/about' ? html`<${AboutPage} />` : m ? html`<${Site} key=${m[1]} id=${m[1]} tab=${['files', 'settings', 'selling', 'marketing'].includes(m[2]) ? m[2] : ''} sub=${m[3]} />` : tp ? html`<${TemplatesPage} id=${tp[1]} />` : p === '/sites' || (p === '/' && CFG.sites) ? html`<${Dashboard} />` : html`<${Landing} />`;
    return html`${view}<${Toasts} />`;
  }
  const inv = p.match(/^\/invite\/([\w-]+)$/); if (inv && !CFG.user) invited = p;
  if (p === '/report') view = html`<${Report} />`;
  else if (p === '/about') view = html`<${AboutPage} />`;
  else if (p === '/reset') view = html`<${Reset} />`;
  else if (tp) view = html`<${TemplatesPage} id=${tp[1]} />`;
  else if (!CFG.user) view = p === '/login' ? html`<${Login} />` : p === '/signup' ? html`<${Signup} />` : p === '/forgot' ? html`<${Forgot} />` : p === '/' ? (CFG.firstRun ? html`<${Signup} />` : html`<${Landing} />`) : html`<${Login} />`;
  else if (m) view = html`<${Site} key=${m[1]} id=${m[1]} tab=${m[2] || ''} sub=${m[3]} />`;
  else if (inv) view = html`<${Invite} token=${inv[1]} />`;
  else if (p === '/account') view = html`<${Account} />`;
  else if (p === '/admin') view = html`<${Admin} />`;
  else view = html`<${Dashboard} />`;
  return html`${view}<${Toasts} />`;
}
// Every site typeface, so the pickers can show themselves. Browsers fetch only the ones on screen.
const st = document.createElement('style'); st.textContent = fontFaces(FONTS.map((f) => f.id), `${BASE}/_ps/fonts`); document.head.append(st);
const root = document.getElementById('app'); root.textContent = ''; render(html`<${App} />`, root);
