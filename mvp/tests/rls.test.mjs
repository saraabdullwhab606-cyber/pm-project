// Proves the four role boundaries at the database, not in the interface.
// Each check runs as a real seeded account through the same path the API uses:
// a transaction that sets role `authenticated` and the caller's claims.
//
//   node tests/rls.test.mjs
process.env.PGLITE_DIR = 'memory://';

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { asUser, asService, getDb } = await import('../server/db.js');

const db = await getDb();
for (const f of ['schema.sql', 'functions.sql', 'policies.sql', 'safety.sql', 'seed.sql']) {
  await db.exec(await readFile(path.join(here, '..', 'db', f), 'utf8'));
}

const U = {
  admin: '99999999-9999-9999-9999-999999999901',
  athleteOmar: '11111111-1111-1111-1111-111111111101',
  athleteYoussef: '11111111-1111-1111-1111-111111111102',
  athleteAli: '11111111-1111-1111-1111-111111111103',
  athleteAdham: '11111111-1111-1111-1111-111111111105',
  orgSmouha: '22222222-2222-2222-2222-222222222201',
  orgNile: '22222222-2222-2222-2222-222222222202',
  scout: '33333333-3333-3333-3333-333333333301',
};
const as = (key) => ({ user_id: U[key] });
const OPEN_TRIAL = '55555555-5555-5555-5555-555555555501';
const CLOSED_TRIAL = '55555555-5555-5555-5555-555555555505';
const PENDING_VERIFICATION = '44444444-4444-4444-4444-444444444401';

let passed = 0;
const failures = [];

async function ok(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failures.push({ name, message: err.message });
    console.log(`  FAIL  ${name}\n        ${err.message}`);
  }
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

// Runs a statement as a user and expects PostgreSQL to refuse it.
async function refuses(user, sql, params, label) {
  try {
    await asUser(user, (tx) => tx.query(sql, params));
  } catch (err) {
    return err;
  }
  throw new Error(`expected the database to refuse: ${label}`);
}

const rows = (user, sql, params = []) => asUser(user, (tx) => tx.query(sql, params));

console.log('\nSportSphere — role boundary tests\n');

// ------------------------------------------------------------ athlete role
await ok('athlete sees open opportunities only (closed one is invisible)', async () => {
  const list = await rows(as('athleteOmar'), 'select opportunity_id, status from opportunities');
  assert(list.length > 0, 'athlete saw no opportunities at all');
  assert(!list.some((r) => r.opportunity_id === CLOSED_TRIAL), 'a closed opportunity leaked to an athlete');
  assert(list.every((r) => r.status === 'open'), 'a non-open opportunity leaked to an athlete');
});

await ok('athlete cannot post an opportunity', async () => {
  const err = await refuses(as('athleteOmar'),
    `insert into opportunities (owner_user_id, title, location_text, deadline)
     values ($1,'Self-posted','Cairo', current_date + 5)`, [U.athleteOmar], 'athlete inserts opportunity');
  assert(err.code === '42501' || err.code === '23503', `unexpected error ${err.code}`);
});

await ok('athlete cannot read the audit log', async () => {
  const r = await rows(as('athleteOmar'), 'select * from audit_log');
  assert(r.length === 0, `audit log leaked ${r.length} rows to an athlete`);
});

await ok('athlete cannot read verification requests', async () => {
  const r = await rows(as('athleteOmar'), 'select * from verification_requests');
  assert(r.length === 0, 'verification queue leaked to an athlete');
});

await ok("athlete cannot read another athlete's application", async () => {
  const r = await rows(as('athleteOmar'), 'select * from interests');
  assert(r.every((x) => x.athlete_user_id === U.athleteOmar), 'another athlete application leaked');
});

await ok("athlete cannot read a private athlete's profile", async () => {
  const r = await rows(as('athleteOmar'), 'select * from athlete_profiles where user_id = $1', [U.athleteAdham]);
  assert(r.length === 0, 'a private profile leaked to another athlete');
});

await ok('athlete cannot read a private athlete season stats', async () => {
  const r = await rows(as('athleteOmar'), 'select * from season_stats where athlete_user_id = $1', [U.athleteAdham]);
  assert(r.length === 0, 'private season stats leaked');
});

await ok('athlete cannot edit an organisation profile', async () => {
  const r = await rows(as('athleteOmar'),
    `update club_profiles set org_name = 'Hijacked' where user_id = $1 returning user_id`, [U.orgSmouha]);
  assert(r.length === 0, 'athlete updated an organisation profile');
});

await ok('athlete cannot change their own role', async () => {
  const err = await refuses(as('athleteOmar'),
    `update users set role = 'admin' where user_id = $1`, [U.athleteOmar], 'athlete promotes itself');
  assert(err.code === '42501', `unexpected error ${err.code}`);
});

// ------------------------------------------- the duplicate application rule
await ok('the database refuses a second application to the same opportunity', async () => {
  const err = await refuses(as('athleteOmar'),
    `insert into interests (opportunity_id, athlete_user_id, message) values ($1,$2,'again')`,
    [OPEN_TRIAL, U.athleteOmar], 'duplicate application');
  assert(err.code === '23505', `expected unique violation, got ${err.code}`);
  assert(err.constraint === 'interests_one_per_opportunity', `wrong constraint ${err.constraint}`);
});

await ok('a different athlete can still apply to the same opportunity', async () => {
  const r = await asUser(as('athleteAli'), (tx) => tx.query(
    `insert into interests (opportunity_id, athlete_user_id, message) values ($1,$2,'first') returning interest_id`,
    ['55555555-5555-5555-5555-555555555503', U.athleteAli]));
  assert(r.length === 1, 'a first application was refused');
});

// -------------------------------------------------------- under-18 safeguard
await ok('an under-18 account awaiting guardian consent cannot apply', async () => {
  const err = await refuses(as('athleteYoussef'),
    `insert into interests (opportunity_id, athlete_user_id) values ($1,$2)`,
    ['55555555-5555-5555-5555-555555555503', U.athleteYoussef], 'pending guardian applies');
  assert(err.code === '42501', `expected RLS refusal, got ${err.code}`);
});

// ------------------------------------------------------- organisation role
await ok('an unverified organisation cannot post an opportunity', async () => {
  const err = await refuses(as('orgNile'),
    `insert into opportunities (owner_user_id, title, location_text, deadline)
     values ($1,'Unverified post','Cairo', current_date + 5)`, [U.orgNile], 'unverified org posts');
  assert(err.code === '42501', `expected RLS refusal, got ${err.code}`);
});

await ok('a verified organisation can post an opportunity', async () => {
  const r = await asUser(as('orgSmouha'), (tx) => tx.query(
    `insert into opportunities (owner_user_id, title, location_text, deadline)
     values ($1,'New verified post','Alexandria', current_date + 9) returning opportunity_id`, [U.orgSmouha]));
  assert(r.length === 1, 'a verified organisation was blocked');
});

await ok("an organisation cannot see another organisation's applicants", async () => {
  const r = await rows(as('orgNile'), 'select * from interests');
  assert(r.length === 0, `${r.length} applications leaked across organisations`);
});

await ok("an organisation cannot edit another organisation's opportunity", async () => {
  const r = await rows(as('orgNile'),
    `update opportunities set title = 'Taken over' where opportunity_id = $1 returning opportunity_id`, [OPEN_TRIAL]);
  assert(r.length === 0, 'another organisation edited the opportunity');
});

await ok('an organisation cannot mark itself verified', async () => {
  const err = await refuses(as('orgNile'),
    `update club_profiles set verified = true where user_id = $1`, [U.orgNile], 'org self-verifies');
  assert(err.code === '42501', `expected trigger refusal, got ${err.code}`);
});

await ok('an organisation can read its own applicants and shortlist one', async () => {
  const applicants = await rows(as('orgSmouha'),
    'select * from interests where opportunity_id = $1', [OPEN_TRIAL]);
  assert(applicants.length >= 2, `expected applicants, saw ${applicants.length}`);
  const r = await asUser(as('orgSmouha'), (tx) => tx.query(
    `update interests set status = 'shortlisted', reviewed_at = now()
      where interest_id = $1 returning status`, [applicants[0].interest_id]));
  assert(r[0].status === 'shortlisted', 'shortlisting did not stick');
});

// ---------------------------------------------------------- coach/scout role
await ok('a coach or scout can browse athlete profiles but cannot post', async () => {
  const profiles = await rows(as('scout'), 'select * from athlete_profiles');
  assert(profiles.length >= 4, `scout saw only ${profiles.length} profiles`);
  const err = await refuses(as('scout'),
    `insert into opportunities (owner_user_id, title, location_text, deadline)
     values ($1,'Scout post','Cairo', current_date + 5)`, [U.orgSmouha], 'scout posts');
  assert(err.code === '42501', `expected RLS refusal, got ${err.code}`);
});

await ok('a coach or scout cannot read the audit log', async () => {
  const r = await rows(as('scout'), 'select * from audit_log');
  assert(r.length === 0, 'audit log leaked to a scout');
});

// ---------------------------------------------------------------- admin role
await ok('a non-admin cannot decide a verification request', async () => {
  const err = await refuses(as('orgNile'),
    `select app.decide_verification($1,'approved','self approved')`, [PENDING_VERIFICATION],
    'org approves itself through the function');
  assert(err.code === '42501', `expected 42501, got ${err.code}`);
});

await ok('a non-admin cannot write an audit row directly', async () => {
  const err = await refuses(as('athleteOmar'),
    `insert into audit_log (admin_user_id, action, target_type) values ($1,'fake','organisation')`,
    [U.athleteOmar], 'athlete writes audit');
  assert(err.code === '42501', `expected RLS refusal, got ${err.code}`);
});

await ok('an admin can decide a verification, and the decision is audited', async () => {
  await asUser(as('admin'), (tx) => tx.query(
    `select app.decide_verification($1,'approved','Commercial register verified')`, [PENDING_VERIFICATION]));

  const org = await rows(as('admin'), 'select verified from club_profiles where user_id = $1', [U.orgNile]);
  assert(org[0].verified === true, 'the organisation was not marked verified');

  const audit = await rows(as('admin'), 'select * from audit_log order by created_at desc limit 1');
  assert(audit.length === 1, 'no audit row was written');
  assert(audit[0].admin_user_id === U.admin, 'the audit row does not name the admin');
  assert(audit[0].action === 'verification_approved', `unexpected action ${audit[0].action}`);
  assert(audit[0].target_id === U.orgNile, 'the audit row does not name the organisation');
  assert(audit[0].created_at instanceof Date, 'the audit row has no timestamp');
});

await ok('the same request cannot be decided twice', async () => {
  const err = await refuses(as('admin'),
    `select app.decide_verification($1,'rejected','second try')`, [PENDING_VERIFICATION], 'double decision');
  assert(err.code === '23505', `expected 23505, got ${err.code}`);
});

await ok('an admin sees every opportunity, including closed ones', async () => {
  const r = await rows(as('admin'), 'select * from opportunities');
  assert(r.some((x) => x.opportunity_id === CLOSED_TRIAL), 'admin cannot see the closed opportunity');
});

await ok('an admin can read the audit log', async () => {
  const r = await rows(as('admin'), 'select * from audit_log');
  assert(r.length >= 2, `admin saw ${r.length} audit rows`);
});

// ------------------------------------------------------- safety boundaries
await ok('guardian consent records are invisible to other users', async () => {
  const mine = await rows(as('athleteAli'), 'select * from guardian_consents');
  assert(mine.length === 0, `an athlete saw ${mine.length} consent records`);
  const all = await rows(as('admin'), 'select * from guardian_consents');
  assert(all.length >= 1, 'the admin cannot see the consent record');
});

await ok('an under-18 account without consent cannot apply', async () => {
  const list = await rows(as('athleteYoussef'), 'select opportunity_id from opportunities');
  assert(list.length === 0, 'an inactive account could see opportunities');
  const err = await refuses(as('athleteYoussef'),
    `insert into interests (opportunity_id, athlete_user_id) values ($1,$2)`,
    [OPEN_TRIAL, U.athleteYoussef], 'inactive account applies');
  assert(['42501', '23514'].includes(err.code), `unexpected error ${err.code}`);
});

await ok('a guardian link confirms consent once and activates the account', async () => {
  const token = 'demo-guardian-consent-token';
  const { createHash } = await import('node:crypto');
  const hash = createHash('sha256').update(token).digest('hex');
  const before = await rows(as('athleteYoussef'), 'select * from opportunities');
  assert(before.length === 0, 'account was already active');
  const out = await asUser(as('athleteYoussef'),
    (tx) => tx.query('select app.confirm_guardian_consent($1) as ok', [hash]));
  assert(out[0].ok === U.athleteYoussef, `consent was not recorded (${out[0].ok})`);
  const after = await rows(as('athleteYoussef'), 'select opportunity_id from opportunities');
  assert(after.length > 0, 'the account is still inactive after consent');
});

await ok('a non-admin cannot resolve a report', async () => {
  const open = await rows(as('admin'), `select report_id from reports where status = 'open' limit 1`);
  assert(open.length === 1, 'no open report to test with');
  const err = await refuses(as('athleteOmar'),
    `select app.resolve_report($1,'dismissed','nope')`, [open[0].report_id], 'athlete resolves a report');
  assert(err.code === '42501' || err.code === 'P0002', `unexpected error ${err.code}`);
});

await ok('an athlete sees only their own reports', async () => {
  const others = await rows(as('athleteOmar'), 'select * from reports');
  assert(others.every((r) => r.reporter_user_id === U.athleteOmar),
    'an athlete saw a report filed by someone else');
});

await ok('a non-admin cannot suspend an account', async () => {
  const err = await refuses(as('orgSmouha'),
    `select app.suspend_account($1,'testing')`, [U.athleteAli], 'organisation suspends an athlete');
  assert(err.code === '42501' || err.code === 'P0002', `unexpected error ${err.code}`);
});

await ok('suspension and restoration are recorded and reversible', async () => {
  await rows(as('admin'), `select app.suspend_account($1,'boundary test')`, [U.athleteAdham]);
  const seen = await rows(as('athleteAdham'), 'select * from opportunities');
  assert(seen.length === 0, 'a suspended account could still see opportunities');
  await rows(as('admin'), `select app.restore_account($1,'boundary test')`, [U.athleteAdham]);
  const back = await rows(as('athleteAdham'), 'select * from opportunities');
  assert(back.length > 0, 'the account did not come back after restoration');
});

await ok('a user can request deletion but cannot complete it', async () => {
  const created = await rows(as('athleteAli'), `select app.request_deletion('boundary test') as id`);
  assert(created[0].id, 'no deletion request was created');
  const err = await refuses(as('athleteAli'),
    `select app.complete_deletion($1,'self service')`, [created[0].id], 'athlete completes a deletion');
  assert(err.code === '42501' || err.code === 'P0002', `unexpected error ${err.code}`);
  await rows(as('admin'), `select app.complete_deletion($1,'boundary test')`, [created[0].id]);
  const left = await asService((tx) => tx.query('select 1 from users where user_id = $1', [U.athleteAli]));
  assert(left.length === 0, 'the admin could not complete the deletion');
  const gone = await rows(as('athleteAli'), 'select * from opportunities');
  assert(gone.length === 0, 'a deleted account can still use the platform');
});

// ------------------------------------------------------ coach/scout role
// D-01 settled on four roles: a coach may search athletes and keep a shortlist,
// and nothing else. These are the refusals that make that boundary real.
await ok('coach can search athletes but never sees a private profile', async () => {
  const list = await rows(as('scout'), 'select user_id from athlete_profiles');
  assert(list.length > 0, 'the coach saw no athletes at all');
  assert(!list.some((r) => r.user_id === U.athleteAdham), 'a private athlete profile leaked to a coach');
});

await ok("coach never sees another user's email or contact details", async () => {
  const people = await rows(as('scout'), 'select user_id, email from users');
  assert(people.every((r) => r.user_id === U.scout), `a coach saw ${people.length - 1} other account rows`);
  const profiles = await rows(as('scout'), 'select * from athlete_profiles');
  assert(profiles.every((p) => !('email' in p) && !('phone' in p)), 'a contact column came back in a profile');
});

await ok('coach can shortlist an athlete and sees only their own list', async () => {
  await rows(as('scout'), 'insert into shortlist_entries (owner_user_id, athlete_user_id) values ($1,$2)',
    [U.scout, U.athleteOmar]);
  const mine = await rows(as('scout'), 'select owner_user_id from shortlist_entries');
  assert(mine.length >= 1, 'the shortlist entry was not saved');
  assert(mine.every((r) => r.owner_user_id === U.scout), "a coach saw someone else's shortlist");
});

await ok('coach cannot apply to an opportunity', async () => {
  const err = await refuses(as('scout'),
    'insert into interests (opportunity_id, athlete_user_id) values ($1,$2)',
    [OPEN_TRIAL, U.scout], 'coach applies');
  assert(['42501', '23503', '23514'].includes(err.code), `unexpected error ${err.code}`);
});

await ok('coach cannot publish an opportunity', async () => {
  const err = await refuses(as('scout'),
    `insert into opportunities (owner_user_id, title, location_text, deadline)
     values ($1,'Coach post','Cairo', current_date + 5)`, [U.scout], 'coach inserts opportunity');
  assert(['42501', '23503'].includes(err.code), `unexpected error ${err.code}`);
});

await ok('coach cannot ask for organisation verification', async () => {
  const err = await refuses(as('scout'),
    'insert into verification_requests (target_user_id, evidence) values ($1,$2)',
    [U.scout, 'pretending to be a club'], 'coach requests verification');
  assert(['42501', '23514'].includes(err.code), `unexpected error ${err.code}`);
});

// ------------------------------------------------------------ no session
await ok('a request with no claims sees nothing at all', async () => {
  const db2 = await getDb();
  const r = await db2.transaction(async (tx) => {
    await tx.query('set local role authenticated');
    await tx.query(`select set_config('request.jwt.claim.sub','',true), set_config('request.jwt.claims','',true)`);
    return tx.query('select * from opportunities');
  });
  assert(r.length === 0, `${r.length} rows leaked without a session`);
});

// ------------------------------------------------------------------ report
console.log(`\n${passed} passed, ${failures.length} failed\n`);
if (failures.length) {
  for (const f of failures) console.error(`FAILED: ${f.name} — ${f.message}`);
  process.exit(1);
}
