// Builds the browser-only version of Proofsheet into /dist, for GitHub Pages or any static host.
// Everything but index.html goes in a folder named after its contents. Browsers keep files for a while, and a page
// that mixes old and new files breaks, so each release has addresses of its own.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..'), dist = path.join(root, 'dist');
const sum = crypto.createHash('sha256'); for (const d of ['web', 'shared', 'runtime', 'scripts', 'package-lock.json']) { const add = (f) => { if (fs.statSync(f).isDirectory()) return fs.readdirSync(f).sort().forEach((x) => add(path.join(f, x))); sum.update(path.relative(root, f)).update(fs.readFileSync(f)); }; add(path.join(root, d)); }
const ver = 'v/' + sum.digest('hex').slice(0, 10), out = path.join(dist, ver);
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(path.join(out, '_ps'), { recursive: true }); fs.mkdirSync(path.join(out, 'vendor'));
const cp = (a, b) => fs.cpSync(path.join(root, a), path.join(out, b), { recursive: true });
const edit = (a, b, f) => fs.writeFileSync(path.join(out, b), f(fs.readFileSync(path.join(root, a), 'utf8')));
cp('web', 'web'); cp('shared', 'shared'); cp('fonts', '_ps/fonts'); cp('demo', '_ps/demo'); fs.copyFileSync(path.join(root, 'LICENSE'), path.join(dist, 'LICENSE.txt'));
for (const f of ['site.css', 'site.js', 'extras.js', 'preview.css', 'preview.js', 'live.js']) cp('runtime/' + f, '_ps/' + f);
fs.rmSync(path.join(out, 'web/index.html'));
cp('node_modules/htm/preact/standalone.module.js', 'vendor/preact.js');
const rel = (s) => s.replace(/(href|src)="\//g, '$1="');
edit('runtime/preview.html', 'preview.html', rel); edit('runtime/live.html', 'live.html', rel);
// Scripts may only come from this site and may only talk to GitHub, so a flaw elsewhere could not send an access key away.
const csp = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://i.ytimg.com https://i.vimeocdn.com; media-src 'self' blob:; font-src 'self'; connect-src 'self' https://api.github.com https://raw.githubusercontent.com https://vimeo.com; frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com; base-uri 'none'; form-action 'none'";
const page = (s) => rel(s).replace('<html lang="en">', '<html lang="en" data-local>').replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<meta name="referrer" content="no-referrer">`)
  .replace(/Build a portfolio website and host it here, free\.[^"]*/, 'Build a portfolio website in your browser and publish it free with GitHub Pages. Open source, with your own domain and no ads.');
fs.writeFileSync(path.join(dist, 'index.html'), page(fs.readFileSync(path.join(root, 'web/index.html'), 'utf8')).replace(/(href|src)="(web|_ps)\//g, `$1="${ver}/$2/`));
// Copies of the page from before releases had their own folder still ask for these two files.
fs.mkdirSync(path.join(dist, 'web')); fs.writeFileSync(path.join(dist, 'web/app.js'), `import '../${ver}/web/app.js';\n`); fs.copyFileSync(path.join(out, 'web/app.css'), path.join(dist, 'web/app.css'));
fs.writeFileSync(path.join(dist, '404.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Page not found</title><p>Page not found. <a href="https://ethanrsklar.github.io/proofsheet/">Open Proofsheet</a></p></html>');
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('Built dist/');
