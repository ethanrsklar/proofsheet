// Maintenance from the command line:
//   node scripts/admin.js list
//   node scripts/admin.js make-admin you@example.com
//   node scripts/admin.js reset-link you@example.com
import { all, one, run } from '../server/db.js';
import { makeReset } from '../server/auth.js';
const [cmd, email] = process.argv.slice(2);
const user = () => one('SELECT * FROM users WHERE email=?', email || '') || (console.error('No account with that email.'), process.exit(1));
if (cmd === 'list') console.table(all('SELECT email, name, admin, suspended FROM users'));
else if (cmd === 'make-admin') { run('UPDATE users SET admin=1 WHERE id=?', user().id); console.log(`${email} is now an administrator.`); }
else if (cmd === 'reset-link') console.log(await makeReset(user().id, 48));
else console.log('Commands: list, make-admin <email>, reset-link <email>');
