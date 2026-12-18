// Work that happens on a timer: unpaid orders, reminders, newsletters.
import { config } from './config.js';
import { one, all, run } from './db.js';
import { mail, canMail } from './mail.js';
import { siteUrl } from './domains.js';
import { settle, cancelOrder, docOfSite } from './shop.js';
import { whenText } from './booking.js';
import { decode } from '../shared/sanitize.js';
import { esc } from '../shared/util.js';

const site = (id) => one('SELECT * FROM sites WHERE id=?', id);
export async function tidy() {
  for (const o of all("SELECT * FROM orders WHERE status='pending' AND method='stripe' AND created<? LIMIT 50", Date.now() - 35 * 6e4)) {
    const s = site(o.site_id); try { if (o.ref) await settle(s, o); if (one('SELECT status FROM orders WHERE id=?', o.id).status === 'pending' && (!o.ref || Date.now() - o.created > 2 * 864e5)) cancelOrder(s, o.id); } catch (e) { console.error('order check failed:', e.message); }
  }
  for (const b of all("SELECT * FROM bookings WHERE status='booked' AND reminded=0 AND start>? AND start<? LIMIT 200", Date.now(), Date.now() + 864e5)) {
    run('UPDATE bookings SET reminded=1 WHERE id=?', b.id); if (!canMail || b.start - b.created < 864e5) continue; const s = site(b.site_id), doc = docOfSite(s);
    mail({ to: b.email, subject: `Reminder: ${b.label}`.replace(/[\r\n]/g, ' '), text: `${b.label}\n${whenText(doc, b)}\n\nSee or cancel it: ${siteUrl(s)}/booking/${b.token}` });
  }
  run('DELETE FROM psessions WHERE expires<?', Date.now()); run('DELETE FROM team_invites WHERE expires<?', Date.now());
}
export function letter(doc, c, url, token) {
  const t = doc.theme, off = `${url}/_ps/leave?t=${token}`, body = c.body.replace(/href="page:(\w+)"/g, `href="${esc(url)}"`);
  return { html: `<!doctype html><html><body style="margin:0;background:${t.tint};padding:24px 12px"><div style="max-width:600px;margin:auto;background:${t.bg};color:${t.fg};padding:32px;font:16px/1.6 Helvetica,Arial,sans-serif"><p style="font-size:20px;font-weight:bold;margin:0 0 24px"><a href="${esc(url)}" style="color:${t.fg};text-decoration:none">${esc(doc.title)}</a></p>${body}<p style="font-size:13px;opacity:.7;margin:36px 0 0;border-top:1px solid;padding-top:16px">${esc(doc.mail.address).replace(/\n/g, '<br>')}<br><a href="${esc(off)}" style="color:${t.fg}">Unsubscribe</a></p></div></body></html>`, text: `${decode(c.body.replace(/<\/(p|h2|h3|li)>|<br>/g, '\n\n').replace(/<a href="([^"]*)">([^<]*)<\/a>/g, '$2 ($1)').replace(/<[^>]+>/g, '')).trim()}\n\n${doc.mail.address}\nUnsubscribe: ${off}`, headers: { 'List-Unsubscribe': `<${off}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } };
}
export const audience = (s, who) => (who === 'members' ? "SELECT c.* FROM contacts c JOIN people p ON p.site_id=c.site_id AND p.email=c.email AND p.status='active'" : 'SELECT c.* FROM contacts c') + " WHERE c.site_id=? AND c.status='on'";
let sending = false;
export async function sendLetters(pause = 150) {
  if (sending || !canMail) return; sending = true;
  try {
    for (const c of all("SELECT * FROM campaigns WHERE status='sending' ORDER BY created")) {
      const s = site(c.site_id); if (s.suspended) continue; const doc = docOfSite(s), url = siteUrl(s), from = doc.mail.from && config.mailFrom.match(/<([^>]+)>/) ? { name: doc.mail.from, address: config.mailFrom.match(/<([^>]+)>/)[1] } : undefined, owner = one('SELECT email FROM users WHERE id=?', s.user_id).email, day = new Date().toISOString().slice(0, 10); let at = c.cursor;
      for (;;) {
        if ((one("SELECT n FROM facts WHERE site_id=? AND day=? AND kind='mail' AND key=''", s.id, day)?.n || 0) >= config.mailDaily) break; // The rest goes out tomorrow.
        const p = one(audience(s, c.audience) + ' AND c.email>? ORDER BY c.email LIMIT 1', s.id, at); if (!p) { run("UPDATE campaigns SET status='sent', done=? WHERE id=?", Date.now(), c.id); break; } if (one('SELECT status FROM campaigns WHERE id=?', c.id)?.status !== 'sending') break;
        at = p.email; run('UPDATE campaigns SET cursor=? WHERE id=?', at, c.id); const ok = await mail({ to: p.email, ...(from ? { from } : {}), replyTo: owner, subject: c.subject, ...letter(doc, c, url, p.token) });
        run(`UPDATE campaigns SET ${ok ? 'sent=sent+1' : 'failed=failed+1'} WHERE id=?`, c.id); run("INSERT INTO facts VALUES(?,?,'mail','',1) ON CONFLICT DO UPDATE SET n=n+1", s.id, day); await new Promise((r) => setTimeout(r, pause));
      }
    }
  } finally { sending = false; }
}
export function startJobs() { const go = () => { tidy().catch(console.error); sendLetters().catch(console.error); }; setTimeout(go, 5000).unref(); setInterval(go, 5 * 6e4).unref(); }
