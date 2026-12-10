// End-to-end check of the core loop over HTTP, against a running server.
//   node server/index.js   (in one shell)
//   node tests/loop.smoke.mjs
const BASE = process.env.BASE || 'http://localhost:3000';
const PASSWORD = 'SportSphere#2026';

let pass = 0;
const fails = [];
const check = (name, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  PASS  ${name}`); }
  else { fails.push(`${name} ${detail}`); console.log(`  FAIL  ${name} ${detail}`); }
};

async function call(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  const setCookie = res.headers.getSetCookie?.()[0];
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, body: json, cookie: setCookie?.split(';')[0] };
}

const login = async (email) => {
  const r = await call('/api/auth/login', { method: 'POST', body: { email, password: PASSWORD } });
  if (r.status !== 200) throw new Error(`login failed for ${email}: ${r.status} ${JSON.stringify(r.body)}`);
  return r.cookie;
};

console.log('\nSportSphere — core loop over HTTP\n');

const health = await call('/api/health');
check('health endpoint answers', health.status === 200 && health.body.ok === true);

const admin = await login('admin@sportsphere.demo');
const athlete = await login('omar.hassan@sportsphere.demo');
const club = await login('club@smouha.sportsphere.demo');
const sponsor = await login('partners@nilesportswear.sportsphere.demo');
const scout = await login('karim.adel@sportsphere.demo');
check('all five demo accounts sign in', Boolean(admin && athlete && club && sponsor && scout));

// 1. admin sees the queue
const queue = await call('/api/admin/verifications', { cookie: admin });
check('admin sees the pending verification queue',
  queue.status === 200 && queue.body.some((v) => v.status === 'pending'),
  JSON.stringify(queue.body?.[0] || {}));

// 2. athlete cannot
const forbidden = await call('/api/admin/verifications', { cookie: athlete });
check('athlete is refused the admin queue', forbidden.status === 403, `got ${forbidden.status}`);
const forbidden2 = await call('/api/admin/audit', { cookie: scout });
check('coach/scout is refused the audit log', forbidden2.status === 403, `got ${forbidden2.status}`);

// 3. unverified organisation cannot post
const blocked = await call('/api/opportunities', {
  method: 'POST', cookie: sponsor,
  body: { title: 'Kit deal before verification', location: 'Cairo', deadline: '2027-01-30', minAge: 16, maxAge: 21 },
});
check('unverified organisation cannot post', blocked.status === 403, `got ${blocked.status}`);

// 4. admin approves
const pending = queue.body.find((v) => v.status === 'pending');
const decision = await call(`/api/admin/verifications/${pending.id}/decision`, {
  method: 'POST', cookie: admin, body: { decision: 'approved', note: 'Commercial register checked.' },
});
check('admin approves the organisation', decision.status === 200, JSON.stringify(decision.body));

const audit = await call('/api/admin/audit', { cookie: admin });
check('the decision wrote an audit row naming the admin and the time',
  audit.status === 200 && audit.body[0]?.action === 'verification_approved' && audit.body[0]?.createdAt,
  JSON.stringify(audit.body?.[0] || {}));

// 5. now the organisation can post
const posted = await call('/api/opportunities', {
  method: 'POST', cookie: sponsor,
  body: {
    title: 'Boot and kit deal for academy players', category: 'sponsorship', sport: 'Football',
    location: 'Egypt-wide', minAge: 16, maxAge: 21, deadline: '2027-01-30',
    description: 'A seasonal boot and kit partnership for emerging athletes.',
  },
});
check('verified organisation publishes an opportunity', posted.status === 201, JSON.stringify(posted.body));
const oppId = posted.body.id;

// 6. athlete finds it
const feed = await call('/api/opportunities', { cookie: athlete });
const found = feed.body.find((o) => o.id === oppId);
check('athlete finds the new opportunity', Boolean(found), `saw ${feed.body.length} opportunities`);
const detail = await call(`/api/opportunities/${oppId}`, { cookie: athlete });
check('athlete opens it', detail.status === 200 && detail.body.org === 'Nile Sportswear');

// 7. apply once, then again
const first = await call(`/api/opportunities/${oppId}/applications`, {
  method: 'POST', cookie: athlete, body: { message: 'I would like to be considered.' },
});
check('athlete applies once', first.status === 201, JSON.stringify(first.body));
const second = await call(`/api/opportunities/${oppId}/applications`, {
  method: 'POST', cookie: athlete, body: { message: 'Applying again.' },
});
check('a second application is refused by the database',
  second.status === 409 && second.body.code === 'duplicate_application', JSON.stringify(second.body));

// 8. organisation reviews and shortlists
const applicants = await call(`/api/opportunities/${oppId}/applications`, { cookie: sponsor });
check('organisation sees the applicant', applicants.status === 200 && applicants.body.length === 1,
  JSON.stringify(applicants.body));
const shortlisted = await call(`/api/applications/${applicants.body[0].id}`, {
  method: 'PATCH', cookie: sponsor, body: { status: 'shortlisted' },
});
check('organisation shortlists the applicant', shortlisted.status === 200, JSON.stringify(shortlisted.body));

const mine = await call('/api/applications/mine', { cookie: athlete });
check('athlete sees the shortlist decision on their application',
  mine.body.some((a) => a.opportunityId === oppId && a.status === 'shortlisted'),
  JSON.stringify(mine.body));

// 9. cross-role data
const clubApplicants = await call('/api/opportunities/55555555-5555-5555-5555-555555555501/applications', { cookie: sponsor });
check("a sponsor cannot read another organisation's applicants", clubApplicants.body.length === 0,
  JSON.stringify(clubApplicants.body));

// 10. closing hides it from athletes
const closed = await call(`/api/opportunities/${oppId}`, { method: 'PATCH', cookie: sponsor, body: { status: 'closed' } });
check('organisation closes the opportunity', closed.status === 200);
const afterClose = await call(`/api/opportunities/${oppId}`, { cookie: scout });
check('a closed opportunity is gone for other roles', afterClose.status === 404, `got ${afterClose.status}`);

// 11. signup + under-18 gate
const minor = await call('/api/auth/signup', {
  method: 'POST',
  body: { role: 'athlete', email: `minor${Date.now()}@example.com`, password: 'TestPass#2026',
          displayName: 'Test Minor', dateOfBirth: '2010-05-01' },
});
check('under-18 signup without a guardian email is refused', minor.status === 400, JSON.stringify(minor.body));


// 12. the build's switches are published and the coach/scout role is on
const cfg = await call('/api/config');
check('config reports the coach/scout role as offered', cfg.status === 200 && cfg.body.features.coachScout === true,
  JSON.stringify(cfg.body));

// 13. a coach can search athletes and keep a shortlist, and nothing else
const coachSearch = await call('/api/athletes', { cookie: scout });
check('coach can search athlete profiles', coachSearch.status === 200 && coachSearch.body.length > 0, `got ${coachSearch.status}`);
check('coach search carries no contact details',
  coachSearch.status === 200 && coachSearch.body.every((a) => !a.email && !a.phone));
const saved = await call('/api/shortlist', { method: 'POST', cookie: scout, body: { athleteUserId: coachSearch.body[0].userId } });
check('coach can add an athlete to a shortlist', saved.status === 200 || saved.status === 201, `got ${saved.status}`);
const myList = await call('/api/shortlist', { cookie: scout });
check('coach reads back their own shortlist', myList.status === 200 && myList.body.length > 0);
const coachApply = await call('/api/opportunities/55555555-5555-5555-5555-555555555501/applications',
  { method: 'POST', cookie: scout, body: {} });
check('coach cannot apply to an opportunity', coachApply.status === 403, `got ${coachApply.status}`);
const coachPost = await call('/api/opportunities', { method: 'POST', cookie: scout,
  body: { title: 'Coach post', location: 'Cairo', deadline: '2027-01-01' } });
check('coach cannot publish an opportunity', coachPost.status === 403, `got ${coachPost.status}`);
const coachVerify = await call('/api/organisation/verification', { method: 'POST', cookie: scout, body: { evidence: 'x' } });
check('coach cannot request organisation verification', coachVerify.status === 403, `got ${coachVerify.status}`);

// 14. editing an opportunity, and the ownership check around it
const myOpps = await call('/api/opportunities?mine=1', { cookie: club });
const own = myOpps.body[0];
const edited = await call(`/api/opportunities/${own.id}`, { method: 'PATCH', cookie: club, body: { title: 'Edited title' } });
check('owner can edit its own opportunity', edited.status === 200, `got ${edited.status}`);
const reread = await call(`/api/opportunities/${own.id}`, { cookie: club });
check('the edit persisted', reread.body.title === 'Edited title', JSON.stringify(reread.body.title));
const otherOrg = await call(`/api/opportunities/${own.id}`, { method: 'PATCH', cookie: sponsor, body: { title: 'Hijacked' } });
check('another organisation cannot edit it', otherOrg.status === 404 || otherOrg.status === 403, `got ${otherOrg.status}`);
await call(`/api/opportunities/${own.id}`, { method: 'PATCH', cookie: club, body: { title: own.title } });

// 15. discovery filters
const filtered = await call('/api/opportunities?category=trial&sport=Football&minAge=16&maxAge=21', { cookie: athlete });
check('discovery filters answer with matching records only',
  filtered.status === 200 && filtered.body.every((o) => o.category === 'trial' && o.sport === 'Football'),
  JSON.stringify(filtered.body.map((o) => [o.category, o.sport])));

// 16. password recovery, end to end
const forgot = await call('/api/auth/forgot', { method: 'POST', body: { email: 'hassan.tarek@sportsphere.demo' } });
check('password recovery issues a single-use link', forgot.status === 200 && typeof forgot.body.resetUrl === 'string',
  JSON.stringify(forgot.body));
const token = String(forgot.body.resetUrl || '').split('/').pop();
const reset = await call('/api/auth/reset', { method: 'POST', body: { token, password: 'NewPass#2026' } });
check('the reset link sets a new password', reset.status === 200, `got ${reset.status}`);
const reuse = await call('/api/auth/reset', { method: 'POST', body: { token, password: 'Another#2026' } });
check('the same reset link cannot be used twice', reuse.status === 400, `got ${reuse.status}`);
const newLogin = await call('/api/auth/login', { method: 'POST', body: { email: 'hassan.tarek@sportsphere.demo', password: 'NewPass#2026' } });
check('the new password signs in', newLogin.status === 200, `got ${newLogin.status}`);
const oldLogin = await call('/api/auth/login', { method: 'POST', body: { email: 'hassan.tarek@sportsphere.demo', password: PASSWORD } });
check('the old password no longer works', oldLogin.status === 401, `got ${oldLogin.status}`);

// 17. removing an applicant from the shortlist
const applicantList = await call('/api/opportunities/55555555-5555-5555-5555-555555555501/applications', { cookie: club });
const chosen = applicantList.body.find((a) => a.status === 'shortlisted') || applicantList.body[0];
const back = await call(`/api/applications/${chosen.id}`, { method: 'PATCH', cookie: club, body: { status: 'reviewed' } });
check('an organisation can take an applicant off the shortlist', back.status === 200 && back.body.status === 'reviewed');
const again = await call(`/api/applications/${chosen.id}`, { method: 'PATCH', cookie: club, body: { status: 'shortlisted' } });
check('and put them back', again.status === 200);

console.log(`\n${pass} passed, ${fails.length} failed\n`);
if (fails.length) process.exit(1);
