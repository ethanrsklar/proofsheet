import { config, COOKIE } from './config.js';
import { one, run, tx, setting } from './db.js';
import { Err, bad, limit, clearLimit, cookies, hashPass, checkPass, isEmail, newId, sha, token } from './lib.js';
import { mail, canMail } from './mail.js';

const DAYS = 30;
const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: config.scheme === 'https', path: '/' };
export const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, admin: !!u.admin });
export const signupMode = () => setting('signups', config.signups);

function start(res, userId) {
  const t = token();
  run('DELETE FROM sessions WHERE expires<?', Date.now());
  run('INSERT INTO sessions VALUES(?,?,?,?)', sha(t), userId, Date.now(), Date.now() + DAYS * 864e5);
  res.cookie(COOKIE, t, { ...cookieOpts, maxAge: DAYS * 864e5 });
}
export function currentUser(req) {
  const t = cookies(req)[COOKIE];
  if (!t) return null;
  return one('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=? AND s.expires>? AND u.suspended=0', sha(t), Date.now()) || null;
}
const checkNew = (p) => { if (typeof p !== 'string' || p.length < 10) bad('Use a password with at least 10 characters.'); if (p.length > 200) bad('Use a password with up to 200 characters.'); };

export async function makeReset(userId, hours = 2) {
  const t = token();
  run('DELETE FROM resets WHERE user_id=? OR expires<?', userId, Date.now());
  run('INSERT INTO resets VALUES(?,?,?)', sha(t), userId, Date.now() + hours * 36e5);
  return `${config.baseUrl}/reset#${t}`;
}

export function authRoutes(r, auth) {
  r.post('/signup', async (req, res) => {
    const { email, password, name = '', invite = '' } = req.body;
    limit('signup:' + req.ip, 10, 3600);
    if (!isEmail(email)) bad('Enter a valid email address.');
    checkNew(password);
    const gate = () => {
      const first = !one('SELECT 1 FROM users LIMIT 1');
      const mode = signupMode();
      const code = String(invite).trim().toLowerCase();
      if (!first && mode === 'closed') throw new Err(403, 'This server is not taking new accounts.');
      if (!first && mode === 'invite' && !one('SELECT 1 FROM invites WHERE code=? AND used IS NULL', code)) throw new Err(403, 'That invite code is not valid or has been used.');
      if (one('SELECT 1 FROM users WHERE email=?', email)) throw new Err(409, 'There is already an account with that email. Log in instead.');
      return { first, code: mode === 'invite' && !first ? code : null };
    };
    gate();
    const pass = await hashPass(password);
    const id = newId();
    tx(() => {
      const g = gate();
      run('INSERT INTO users(id,email,name,pass,admin,created) VALUES(?,?,?,?,?,?)', id, email, String(name).slice(0, 100), pass, g.first ? 1 : 0, Date.now());
      if (g.code) run('UPDATE invites SET used=?, used_by=? WHERE code=?', Date.now(), id, g.code);
    });
    start(res, id);
    res.json({ user: publicUser(one('SELECT * FROM users WHERE id=?', id)) });
  });

  const DUMMY = hashPass('not a real password');
  r.post('/login', async (req, res) => {
    const { email = '', password = '' } = req.body;
    const key = `login:${String(email).toLowerCase()}`;
    limit('login:' + req.ip, 40, 900); limit(key + req.ip, 10, 900);
    const u = one('SELECT * FROM users WHERE email=?', String(email));
    const ok = await checkPass(String(password).slice(0, 200), u ? u.pass : await DUMMY);
    if (!u || !ok) throw new Err(401, 'That email and password do not match.');
    if (u.suspended) throw new Err(403, 'This account is suspended. Contact the person who runs this server.');
    clearLimit(key + req.ip);
    start(res, u.id);
    res.json({ user: publicUser(u) });
  });
  r.post('/logout', (req, res) => { const t = cookies(req)[COOKIE]; if (t) run('DELETE FROM sessions WHERE hash=?', sha(t)); res.clearCookie(COOKIE, cookieOpts); res.json({ ok: true }); });

  r.post('/forgot', async (req, res) => {
    limit('forgot:' + req.ip, 8, 3600);
    if (!canMail) throw new Err(400, `This server does not send email. Ask ${config.contact || 'the person who runs it'} for a reset link.`);
    const u = one('SELECT * FROM users WHERE email=? AND suspended=0', String(req.body.email || ''));
    if (u) { limit('forgot:' + u.id, 3, 3600); mail({ to: u.email, subject: 'Reset your Proofsheet password', text: `Open this link within 2 hours to choose a new password:\n\n${await makeReset(u.id)}\n\nIf you did not ask for this, ignore this email.` }); }
    res.json({ ok: true });
  });
  r.post('/reset', async (req, res) => {
    limit('reset:' + req.ip, 20, 3600);
    checkNew(req.body.password);
    const h = sha(String(req.body.token || ''));
    const find = () => one('SELECT * FROM resets WHERE hash=? AND expires>?', h, Date.now()) || bad('This reset link has expired or was already used. Ask for a new one.');
    find();
    const pass = await hashPass(req.body.password);
    const uid = tx(() => { const row = find(); run('DELETE FROM resets WHERE user_id=?', row.user_id); run('DELETE FROM sessions WHERE user_id=?', row.user_id); run('UPDATE users SET pass=? WHERE id=?', pass, row.user_id); return row.user_id; });
    const u = one('SELECT * FROM users WHERE id=?', uid);
    if (!u.suspended) start(res, uid);
    res.json({ ok: true });
  });

  r.patch('/me', auth, async (req, res) => {
    const { name, email, current } = req.body;
    if (email && email.toLowerCase() !== req.user.email.toLowerCase()) {
      limit('pw:' + req.user.id, 10, 900);
      if (!(await checkPass(current || '', req.user.pass))) bad('Enter your current password to change your email.');
      if (!isEmail(email)) bad('Enter a valid email address.');
      if (one('SELECT 1 FROM users WHERE email=? AND id<>?', email, req.user.id)) throw new Err(409, 'Another account uses that email.');
      run('UPDATE users SET email=? WHERE id=?', email, req.user.id);
    }
    if (typeof name === 'string') run('UPDATE users SET name=? WHERE id=?', name.slice(0, 100), req.user.id);
    res.json({ user: publicUser(one('SELECT * FROM users WHERE id=?', req.user.id)) });
  });
  r.post('/me/password', auth, async (req, res) => {
    limit('pw:' + req.user.id, 10, 900);
    if (!(await checkPass(req.body.current || '', req.user.pass))) bad('Your current password is not right.');
    checkNew(req.body.password);
    run('UPDATE users SET pass=? WHERE id=?', await hashPass(req.body.password), req.user.id);
    run('DELETE FROM sessions WHERE user_id=?', req.user.id);
    start(res, req.user.id);
    res.json({ ok: true });
  });
}
