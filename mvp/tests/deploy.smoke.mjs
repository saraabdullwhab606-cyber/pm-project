// Smoke test for a deployed SportSphere instance. It proves the core loop and the
// role refusals on the live URL, and that the URL reports which commit it runs.
//
//   node tests/deploy.smoke.mjs https://your-app.vercel.app
//   BASE=https://your-app.vercel.app node tests/deploy.smoke.mjs
//
// With SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD set, it also walks the
// verification decision, which needs an administrator. Without them that part is
// reported as SKIP rather than quietly passing.
//
// It creates three throwaway accounts (athlete, organisation, coach) and, when the
// organisation is verified, one opportunity. Emails use the tag below so the
// records are easy to find and remove afterwards; nothing is deleted by this run.
const BASE = (process.argv[2] || process.env.BASE || '').replace(/\/$/, '');
if (!BASE) {
  console.error('Usage: node tests/deploy.smoke.mjs https://your-app.example');
  process.exit(2);
}

const tag = `smoke-${Date.now()}`;
const password = 'SmokeTest#2026';
let pass = 0;
const fails = [];
const skips = [];
const ok = (name, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  PASS  ${name}`); }
  else { fails.push(name); console.log(`  FAIL  ${name} ${detail}`); }
};
const skip = (name, why) => { skips.push(name); console.log(`  SKIP  ${name} (${why})`); };

async function call(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  const setCookie = res.headers.getSetCookie?.()[0];
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, body: json, cookie: setCookie?.split(';')[0] };
}

const signup = async (role, extra = {}) => {
  const email = `${role}-${tag}@sportsphere-smoke.test`;
  const r = await call('/api/auth/signup', {
    method: 'POST',
    body: { role, email, password, displayName: `Smoke ${role}`, ...extra },
  });
  return { email, ...r };
};

console.log(`\nSportSphere — deployed smoke test against ${BASE}\n`);

// 1. build identity (AC-11)
const status = await call('/api/status');
ok('status endpoint answers', status.status === 200, `got ${status.status}`);
ok('status reports the running commit', Boolean(status.body?.commit) && status.body.commit !== 'unknown',
  JSON.stringify(status.body?.commit));
ok('status reports the build time', Boolean(status.body?.builtAt) && status.body.builtAt !== 'unknown',
  JSON.stringify(status.body?.builtAt));
ok('status reports a reachable database', status.body?.database?.reachable === true,
  JSON.stringify(status.body?.database));
ok('status reports the coach/scout switch', typeof status.body?.features?.coachScout === 'boolean');
const isProduction = status.body?.environment === 'production';
console.log(`        commit ${status.body?.shortCommit} built ${status.body?.builtAt} (${status.body?.environment})`);

// 2. accounts
const athlete = await signup('athlete', { dateOfBirth: '2004-04-12' });
ok('athlete can register', athlete.status === 201, `got ${athlete.status} ${JSON.stringify(athlete.body?.error)}`);
const org = await signup('organisation', { orgName: `Smoke Club ${tag}`, orgType: 'club', city: 'Cairo' });
ok('organisation can register', org.status === 201, `got ${org.status} ${JSON.stringify(org.body?.error)}`);
const coach = await signup('coach_scout');
ok('coach/scout can register while the switch is on',
  status.body?.features?.coachScout ? coach.status === 201 : coach.status === 400,
  `got ${coach.status}`);

// 3. a stranger cannot reach admin functions
const adminAsAthlete = await call('/api/admin/verifications', { cookie: athlete.cookie });
ok('athlete is refused the admin queue', adminAsAthlete.status === 403, `got ${adminAsAthlete.status}`);

// 4. an unverified organisation cannot publish
const earlyPost = await call('/api/opportunities', {
  method: 'POST', cookie: org.cookie,
  body: { title: `Early post ${tag}`, location: 'Cairo', deadline: '2027-06-01' },
});
ok('unverified organisation cannot publish', earlyPost.status === 403, `got ${earlyPost.status}`);

// 5. the role refusals that do not need an administrator
const coachApplyProbe = await call('/api/opportunities/00000000-0000-0000-0000-000000000000/applications',
  { method: 'POST', cookie: coach.cookie, body: {} });
ok('coach cannot apply', [403, 404].includes(coachApplyProbe.status) && coachApplyProbe.status !== 200,
  `got ${coachApplyProbe.status}`);
const coachPost = await call('/api/opportunities', {
  method: 'POST', cookie: coach.cookie,
  body: { title: `Coach post ${tag}`, location: 'Cairo', deadline: '2027-06-01' },
});
ok('coach cannot publish', coachPost.status === 403, `got ${coachPost.status}`);
const coachVerify = await call('/api/organisation/verification',
  { method: 'POST', cookie: coach.cookie, body: { evidence: 'not a club' } });
ok('coach cannot request verification', coachVerify.status === 403, `got ${coachVerify.status}`);
const athletePost = await call('/api/opportunities', {
  method: 'POST', cookie: athlete.cookie,
  body: { title: `Athlete post ${tag}`, location: 'Cairo', deadline: '2027-06-01' },
});
ok('athlete cannot publish', athletePost.status === 403, `got ${athletePost.status}`);

// 6. password recovery does not leak a link on a production instance
const forgot = await call('/api/auth/forgot', { method: 'POST', body: { email: athlete.email } });
ok('password recovery accepts a request', forgot.status === 200, `got ${forgot.status}`);
ok('production does not return the reset link in the response',
  isProduction ? forgot.body?.resetUrl === undefined : true,
  JSON.stringify(forgot.body));

// 7. the core loop, once the organisation is verified
const adminEmail = process.env.SMOKE_ADMIN_EMAIL;
const adminPassword = process.env.SMOKE_ADMIN_PASSWORD;
let verified = false;

if (adminEmail && adminPassword) {
  const adminLogin = await call('/api/auth/login', { method: 'POST', body: { email: adminEmail, password: adminPassword } });
  ok('administrator signs in', adminLogin.status === 200, `got ${adminLogin.status}`);
  if (adminLogin.status === 200) {
    const request = await call('/api/organisation/verification', {
      method: 'POST', cookie: org.cookie,
      body: { evidence: `smoke test ${tag}: fictional evidence` },
    });
    ok('organisation can submit verification evidence', [200, 201].includes(request.status), `got ${request.status}`);
    const queue = await call('/api/admin/verifications', { cookie: adminLogin.cookie });
    const pending = (queue.body || []).find((v) => v.email === org.email && v.status === 'pending');
    ok('the request reaches the admin queue', Boolean(pending), JSON.stringify(queue.body?.length));
    if (pending) {
      const decided = await call(`/api/admin/verifications/${pending.id}/decision`, {
        method: 'POST', cookie: adminLogin.cookie,
        body: { decision: 'approved', note: `smoke test ${tag}` },
      });
      ok('administrator approves it', decided.status === 200, `got ${decided.status}`);
      const audit = await call('/api/admin/audit', { cookie: adminLogin.cookie });
      ok('the decision is in the audit log',
        (audit.body || []).some((row) => row.action === 'verification_approved' && row.reason === `smoke test ${tag}`));
      verified = true;
    }
  }
} else {
  skip('verification decision', 'set SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD to include it');
}

if (verified) {
  const title = `Smoke trial ${tag}`;
  const created = await call('/api/opportunities', {
    method: 'POST', cookie: org.cookie,
    body: { title, description: 'Created by the deployed smoke test.', category: 'trial', sport: 'Football',
            location: 'Cairo', minAge: 16, maxAge: 21, deadline: '2027-06-01' },
  });
  ok('verified organisation can publish', created.status === 201, `got ${created.status}`);
  const oppId = created.body?.id;

  const found = await call(`/api/opportunities?q=${encodeURIComponent(title)}`, { cookie: athlete.cookie });
  ok('athlete finds it', (found.body || []).some((o) => o.id === oppId), `got ${found.body?.length}`);
  const opened = await call(`/api/opportunities/${oppId}`, { cookie: athlete.cookie });
  ok('athlete can open it', opened.status === 200, `got ${opened.status}`);

  const applied = await call(`/api/opportunities/${oppId}/applications`, { method: 'POST', cookie: athlete.cookie, body: {} });
  ok('athlete applies once', applied.status === 201, `got ${applied.status}`);
  const twice = await call(`/api/opportunities/${oppId}/applications`, { method: 'POST', cookie: athlete.cookie, body: {} });
  ok('a second application is refused by the database', twice.status === 409 && twice.body?.code === 'duplicate_application',
    `got ${twice.status} ${JSON.stringify(twice.body?.code)}`);

  const applicants = await call(`/api/opportunities/${oppId}/applications`, { cookie: org.cookie });
  ok('organisation sees the applicant', (applicants.body || []).length === 1, `got ${applicants.body?.length}`);
  const applicationId = applicants.body?.[0]?.id;
  const shortlisted = await call(`/api/applications/${applicationId}`, {
    method: 'PATCH', cookie: org.cookie, body: { status: 'shortlisted' },
  });
  ok('organisation shortlists the applicant', shortlisted.status === 200, `got ${shortlisted.status}`);
  const mine = await call('/api/applications/mine', { cookie: athlete.cookie });
  ok('athlete sees the shortlist decision',
    (mine.body || []).some((a) => a.id === applicationId && a.status === 'shortlisted'));
  const coachApply = await call(`/api/opportunities/${oppId}/applications`, { method: 'POST', cookie: coach.cookie, body: {} });
  ok('coach cannot apply to a real opportunity', coachApply.status === 403, `got ${coachApply.status}`);
  const closed = await call(`/api/opportunities/${oppId}`, { method: 'PATCH', cookie: org.cookie, body: { status: 'closed' } });
  ok('organisation can close its own opportunity', closed.status === 200, `got ${closed.status}`);
} else {
  skip('core loop', 'needs a verified organisation, which needs the administrator credentials');
}

console.log(`\n${pass} passed, ${fails.length} failed, ${skips.length} skipped`);
console.log(`accounts created for this run: ${athlete.email}, ${org.email}, ${coach.email}`);
console.log('They are throwaway records; remove them through the admin deletions queue if you want a clean database.');
if (fails.length) process.exit(1);
