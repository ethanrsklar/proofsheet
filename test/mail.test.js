// Newsletters against a small local mail server.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const got = [];
const smtp = net.createServer((s) => { let data = null, to = ''; s.write('220 x\r\n'); let buf = ''; s.on('error', () => {}); s.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\r\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2); if (data !== null) { if (l === '.') { got.push({ to, text: data }); data = null; s.write('250 ok\r\n'); } else data += l + '\n'; } else if (/^EHLO|^HELO/i.test(l)) s.write('250 x\r\n'); else if (/^DATA/i.test(l)) { data = ''; s.write('354 go\r\n'); } else if (/^QUIT/i.test(l)) s.end('221 bye\r\n'); else { const m = l.match(/^RCPT TO:<(.+?)>/i); if (m) to = m[1]; s.write('250 ok\r\n'); } } }); });
await new Promise((r) => smtp.listen(0, '127.0.0.1', r));
Object.assign(process.env, { DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'ps-mail-')), BASE_URL: 'http://app.test', SITES_DOMAIN: 'sites.test', SMTP_URL: `smtp://127.0.0.1:${smtp.address().port}`, MAIL_DAILY: '2' });
const { run, one } = await import('../server/db.js'), { sendLetters } = await import('../server/jobs.js'), shop = await import('../server/shop.js'), { cleanDoc } = await import('../shared/render.js');
test.after(() => { smtp.close(); setTimeout(() => process.exit(0), 50).unref(); });
test('sign-ups confirm by email, letters carry an unsubscribe link, and the daily limit holds', async () => {
  const doc = cleanDoc({ title: 'Ada', mail: { from: 'Ada Lumen', address: '1 Main St' } }), raw = JSON.stringify(doc); run("INSERT INTO users(id,email,pass,created) VALUES('u','o@x.co','x',1)"); run("INSERT INTO sites(id,user_id,name,slug,draft,published,published_at,created,updated) VALUES('s','u','Ada','ada',?,?,1,1,1)", raw, raw); const site = one("SELECT * FROM sites WHERE id='s'");
  assert.match(shop.join(site, doc, { email: 'a@x.co' }, '1'), /Open the link/); for (let i = 0; i < 40 && !got.length; i++) await new Promise((r) => setTimeout(r, 25)); assert.equal(got[0].to, 'a@x.co'); assert.match(got[0].text.replace(/=\n/g, ''), /\/_ps\/confirm\?t/); assert.equal(one("SELECT status FROM contacts WHERE email='a@x.co'").status, 'wait');
  got.length = 0; for (const e of ['b@x.co', 'c@x.co', 'd@x.co']) shop.addContact(site, e, '', 'form', 'on'); run("INSERT INTO campaigns(id,site_id,subject,body,status,created) VALUES('c','s','News','<p>Hi</p>','sending',1)"); await sendLetters(0); assert.deepEqual(got.map((g) => g.to), ['b@x.co', 'c@x.co']); assert.equal(one("SELECT status FROM campaigns").status, 'sending'); assert.match(got[0].text, /List-Unsubscribe:\s+<http:\/\/ada\.sites\.test\/_ps\/leave\?t=/); assert.match(got[0].text, /1 Main St/); assert.match(got[0].text, /From: Ada Lumen/);
  run("DELETE FROM facts"); await sendLetters(0); assert.equal(got.length, 3); assert.equal(one("SELECT status FROM campaigns").status, 'sent');
});
