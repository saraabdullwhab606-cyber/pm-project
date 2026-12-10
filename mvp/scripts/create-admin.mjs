// Creates the first administrator account. Run once, against the target database,
// with the password supplied by the person who owns the deployment.
//
//   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='...' node scripts/create-admin.mjs
//
// or leave ADMIN_PASSWORD out and the script asks for it without echoing.
// The password is hashed before it is stored and is never printed.
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { asService } from '../server/db.js';
import { hashPassword } from '../server/auth.js';

const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Set ADMIN_EMAIL to a valid email address.');
  process.exit(1);
}

let password = String(process.env.ADMIN_PASSWORD || '');
if (!password) {
  const rl = createInterface({ input: stdin, output: stdout });
  password = await rl.question('Password for the administrator account (8+ characters, not echoed to logs): ');
  rl.close();
}
if (password.length < 8) {
  console.error('Use at least 8 characters.');
  process.exit(1);
}

const passwordHash = await hashPassword(password);
const existing = await asService((tx) => tx.query('select user_id, role from users where lower(email) = $1', [email]));
if (existing.length) {
  console.error(`An account already exists for ${email} (role ${existing[0].role}). Nothing changed.`);
  process.exit(1);
}

const rows = await asService((tx) => tx.query(
  `insert into users (email, password_hash, role, account_status, display_name)
   values ($1,$2,'admin','active',$3) returning user_id`,
  [email, passwordHash, process.env.ADMIN_NAME || 'Administrator']));

await asService((tx) => tx.query(
  `insert into audit_log (admin_user_id, actor, action, target_type, target_id, reason)
   values (null,'system','admin_created','user',$1,'first administrator created by script')`,
  [rows[0].user_id]));

console.log(`administrator created: ${email} (${rows[0].user_id})`);
process.exit(0);
