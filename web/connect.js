// Connecting a site to a GitHub repository, and its address settings, for the browser-only version.
import { html, useEffect, useState } from '../vendor/preact.js';
import { Icon, Modal, ask, copy, fail, get, patch, post, toast, useForm, when } from './ui.js';

const KEY_URL = (repo) => `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: ('Proofsheet ' + (repo.split('/')[1] || '')).slice(0, 40), description: 'Lets Proofsheet publish one portfolio. Choose "Only select repositories" and pick that one repository.', expires_in: '90', contents: 'write', pages: 'write', administration: 'write' })}`;

export function Connect({ site, onDone, onClose }) {
  const [repo, setRepo] = useState(site.repo); const [step, setStep] = useState('');
  const f = useForm(async (v) => {
    try { const r = await post(`/sites/${site.id}/publish`, { repo: v.repo, key: v.key, onProgress: setStep }); onDone(r.site); } finally { setStep(''); }
  });
  return html`<${Modal} title=${site.repo ? 'Publish to GitHub' : 'Put your site online'} onClose=${() => !f.busy && onClose()}><form class="conn" onSubmit=${f.submit}>
    ${!site.repo && html`<p class="lede">Your site is stored in your own GitHub account and served free by GitHub Pages. You do this once.</p>`}
    <ol>${!site.repo && html`<li><strong>Make a repository</strong><p>Sign in or create a free GitHub account, keep the repository public, and leave it empty.</p><a class="b ghost" target="_blank" rel="noopener noreferrer" href=${`https://github.com/new?${new URLSearchParams({ name: site.slug || 'portfolio', visibility: 'public', description: site.name })}`}>Open GitHub <${Icon} n="open" s="15" /></a></li>`}
    <li><strong>Enter its name</strong><input name="repo" aria-label="Repository" autocomplete="username" placeholder="yourname/portfolio" value=${repo} onInput=${(e) => setRepo(e.target.value)} required spellcheck=${false} autocapitalize="off" /></li>
    <li><strong>Make an access key for it</strong><p>Under <b>Repository access</b>, choose <b>Only select repositories</b> and pick this one. The permissions are already filled in. Then choose <b>Generate token</b> and copy it.</p><a class="b ghost" target="_blank" rel="noopener noreferrer" href=${KEY_URL(repo)}>Make a key on GitHub <${Icon} n="open" s="15" /></a></li>
    <li><strong>Paste the key</strong><input name="key" type="password" aria-label="Access key" autocomplete="current-password" placeholder="github_pat_" required spellcheck=${false} /><small>Treat it like a password. It stays in this tab, goes only to GitHub, and is forgotten when you close or reload the page. Your password manager can fill it in next time.</small></li></ol>
    <p class="err" role="alert">${f.err}</p><div class="row end"><span class="lede" role="status">${step}</span><button class="b" disabled=${f.busy}>${f.busy ? 'Publishing' : 'Publish'}</button></div></form><//>`;
}

const A4 = ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'];
const isApex = (d) => { const l = d.split('.'); return l.length === 2 || (l.length === 3 && /^(co|com|net|org|ac|gov|edu|or|ne)$/.test(l[1]) && l[2].length === 2); };
export function GitHubAddress({ S, setSite, publish }) {
  const s = S.site; const [st, setSt] = useState(null); const [dom, setDom] = useState(s.domain);
  const look = () => { setSt(null); get(`/sites/${s.id}/status`).then(setSt).catch((e) => { setSt({}); fail(e); }); };
  useEffect(() => { if (s.published) look(); else setSt({}); }, [s.publishedAt]);
  const save = useForm(async () => { const r = await patch(`/sites/${s.id}`, { domain: dom }); setSite((y) => ({ ...y, ...r.site, doc: y.doc })); setDom(r.site.domain); toast(r.site.domain ? 'Domain saved. Publish to use it.' : 'Domain removed. Publish to apply it.'); });
  const owner = (s.repo || 'yourname/').split('/')[0].toLowerCase(); const bare = s.domain.replace(/^www\./, ''); const apex = s.domain && isApex(bare);
  const rows = !s.domain ? [] : apex ? [...A4.map((v) => ['A', bare, v]), ['CNAME', 'www.' + bare, `${owner}.github.io`]] : [['CNAME', s.domain, `${owner}.github.io`]];
  const live = st?.cname === s.domain;
  return html`<h1>Address and domains</h1>${s.repo ? html`<div class="f"><span>Published from</span><a href=${'https://github.com/' + s.repo} target="_blank" rel="noopener">github.com/${s.repo}</a></div>` : ''}
    ${s.published ? html`<div class="f"><span>Address</span><a href=${s.url} target="_blank" rel="noopener">${s.url.replace(/^https?:\/\//, '')}</a><small>${st === null ? 'Checking with GitHub' : st.state === 'errored' ? 'GitHub could not build the site. Publish again.' : st.state === 'building' || st.state === 'queued' ? 'GitHub is updating the site. This usually takes a minute or two.' : st.state === 'built' ? 'Live' : 'GitHub has not reported a status yet.'}</small></div><button type="button" class="b ghost" onClick=${look}>Check again</button>` : html`<p class="lede">Choose Publish to pick an address. Sites get one like <code>yourname.github.io/${s.slug}</code>.</p>`}
    <h2>Your own domain</h2><p class="lede">Use a domain you already own. You need access to its DNS settings, usually at the company where you bought it.</p>
    <form class="addd" onSubmit=${save.submit}><input name="domain" aria-label="Domain" placeholder="janedoe.com" value=${dom} onInput=${(e) => setDom(e.target.value)} spellcheck=${false} autocapitalize="off" /><button class="b" disabled=${save.busy || dom === s.domain}>${!dom && s.domain ? 'Remove domain' : 'Save domain'}</button></form><p class="err" role="alert">${save.err}</p>
    ${s.domain && html`<section class="dom"><header><strong>${s.domain}</strong><span class=${'pill ' + (live && st.https === 'approved' ? 'ok' : live ? 'mid' : '')}>${st === null ? 'Checking' : live && st.https === 'approved' ? 'Connected' : live ? 'Waiting for DNS or certificate' : 'Not published yet'}</span></header>
      <p>1. Add these records where you manage DNS for the domain.${!s.repo && ' Publish once first, so the records show your GitHub name.'}</p><div class="tbw"><table class="tb dns"><thead><tr><th>Type</th><th>Name</th><th>Value</th></tr></thead><tbody>${rows.map(([t, n, v]) => html`<tr><td>${t}</td><td><button type="button" class="cp" title="Copy" onClick=${() => copy(n)}>${n}<${Icon} n="copy" s="14" /></button></td><td><button type="button" class="cp" title="Copy" onClick=${() => copy(v)}>${v}<${Icon} n="copy" s="14" /></button></td></tr>`)}</tbody></table></div><p class="lede">Some providers add your domain to the name for you. There, enter <code>@</code> for the bare domain and only the part before it for others. Remove older A or AAAA records for the same name.</p>
      <p>2. Publish. GitHub checks the records and sets up HTTPS, which can take up to a day.</p><button type="button" class="b" disabled=${!s.dirty} onClick=${publish}>Publish</button>
      <p>3. Publish once more after it says Connected, so GitHub sends every visitor to HTTPS.</p><p class="lede">To stop anyone else from claiming your domain on GitHub, also <a href="https://github.com/settings/pages" target="_blank" rel="noopener">verify it in your GitHub account</a>.</p></section>`}`;
}
export async function openSite() {
  const repo = await ask({ title: 'Open a site from GitHub', label: 'Repository', ok: 'Open site', hint: 'A Proofsheet site you published, as yourname/portfolio. This makes a copy in this browser.' }); if (!repo) return null;
  toast('Downloading the site'); return (await post('/open', { repo })).site;
}
