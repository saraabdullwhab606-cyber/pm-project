// The API. Every user-data statement runs inside asUser(), which sets the
// `authenticated` role and the caller's claims, so row level security decides
// what the answer contains. Handlers never filter by role themselves.
import { asUser, asService } from './db.js';
import { config } from '../config.js';
import {
  hashPassword, verifyPassword, newToken, tokenHash, readCookie, sessionCookie,
} from './auth.js';
import { HttpError, toHttpError } from './errors.js';
import { build } from './build.js';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const one = (rows) => rows[0] || null;
const isUuid = (v) => typeof v === 'string' && UUID.test(v);

async function sessionUser(req) {
  const token = readCookie(req, config.cookieName);
  if (!token) return null;
  const rows = await asService((tx) => tx.query(
    `select s.session_id, s.user_id, s.expires_at, u.email, u.role, u.account_status,
            u.display_name, u.visibility, u.age_band
       from auth_sessions s join users u on u.user_id = s.user_id
      where s.token_hash = $1`, [tokenHash(token)]));
  const row = one(rows);
  if (!row || new Date(row.expires_at) < new Date()) return null;
  return row;
}

function requireUser(ctx) {
  if (!ctx.user) throw new HttpError(401, 'Sign in to continue.', 'unauthenticated');
  return ctx.user;
}

function requireRole(ctx, ...roles) {
  const user = requireUser(ctx);
  if (!roles.includes(user.role)) {
    throw new HttpError(403, 'Your role cannot open this.', 'forbidden');
  }
  return user;
}

function bad(message, code = 'bad_request') {
  throw new HttpError(400, message, code);
}

const ageFrom = (dob) => {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age -= 1;
  return age;
};

// ------------------------------------------------------------------ shapes
const athleteCard = (r) => ({
  userId: r.user_id,
  name: r.display_name,
  sport: r.sport,
  position: r.position,
  skillLevel: r.skill_level,
  city: r.city,
  bio: r.bio,
  age: ageFrom(r.date_of_birth),
  visibility: r.visibility,
});

const opportunityCard = (r) => ({
  id: r.opportunity_id,
  title: r.title,
  description: r.description,
  sport: r.sport,
  category: r.category,
  eligibility: r.eligibility,
  location: r.location_text,
  minAge: r.min_age,
  maxAge: r.max_age,
  deadline: r.deadline,
  status: r.status,
  createdAt: r.created_at,
  org: r.org_name,
  orgType: r.org_type,
  orgUserId: r.owner_user_id,
  orgVerified: r.org_verified,
  applied: r.applied ?? undefined,
  applicationCount: r.application_count === undefined ? undefined : Number(r.application_count),
});

// ------------------------------------------------------------------- routes
const routes = [];
const route = (method, path, handler) => {
  const keys = [];
  const pattern = new RegExp('^' + path.replace(/:[a-zA-Z]+/g, (m) => {
    keys.push(m.slice(1));
    return '([^/]+)';
  }) + '$');
  routes.push({ method, pattern, keys, handler });
};

// ------------------------------------------------------------------- health
route('GET', '/api/health', async () => {
  const { database } = await import('../config.js');
  return { body: { ok: true, database: database.driver } };
});

// Public build identity: what this deployment is running, and since when.
// AC-11 needs the live URL to answer that without shell access.
route('GET', '/api/status', async () => {
  const { database, config } = await import('../config.js');
  let databaseOk = true;
  try {
    await asService((tx) => tx.query('select 1'));
  } catch {
    databaseOk = false;
  }
  return {
    body: {
      status: databaseOk ? 'ok' : 'degraded',
      service: 'sportsphere',
      database: { driver: database.driver, reachable: databaseOk },
      environment: config.isProduction ? 'production' : 'development',
      commit: build.commit,
      shortCommit: build.shortCommit,
      ref: build.ref,
      builtAt: build.builtAt,
      buildSource: build.source,
      features: config.features,
    },
  };
});

// Public: what this build offers. The coach/scout switch is read here so the
// navigation and the sign-up form follow one setting, not two.
route('GET', '/api/config', async () => ({
  body: {
    features: config.features,
    passwordReset: { exposesLink: config.exposeResetLink },
  },
}));

// --------------------------------------------------------------------- auth
route('POST', '/api/auth/signup', async (ctx) => {
  const b = ctx.body || {};
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  const role = b.role;
  if (!EMAIL.test(email)) bad('Enter a valid email address.');
  if (password.length < 8) bad('Use at least 8 characters for the password.');
  if (!['athlete', 'organisation', 'coach_scout'].includes(role)) bad('Choose a valid account type.');
  if (role === 'coach_scout' && !config.features.coachScout) {
    bad('Coach and scout accounts are not open yet.');
  }

  const name = String(b.displayName || '').trim();
  if (role !== 'organisation' && !name) bad('Enter a name.');
  if (role === 'organisation' && !String(b.orgName || '').trim()) bad('Enter your organisation name.');
  if (role === 'athlete' && !b.dateOfBirth) bad('Enter your date of birth.');

  const age = ageFrom(b.dateOfBirth);
  const under18 = age !== null && age < 18;
  if (under18 && !String(b.guardianEmail || '').trim()) {
    bad('An athlete under 18 needs a guardian email before the account can work.');
  }

  const payload = {
    email,
    password_hash: hashPassword(password),
    role,
    display_name: name,
    age_band: under18 ? 'under_18' : 'adult',
    guardian_email: b.guardianEmail || null,
    visibility: b.visibility || 'orgs_only',
    sport: b.sport, position: b.position, skill_level: b.skillLevel, city: b.city,
    date_of_birth: b.dateOfBirth,
    org_name: b.orgName, org_type: b.orgType, sport_focus: b.sportFocus, about: b.about,
  };

  const userId = await asService(async (tx) => {
    const rows = await tx.query('select app.create_account($1::jsonb) as id', [JSON.stringify(payload)]);
    return rows[0].id;
  });

  let consentUrl = null;
  if (under18) {
    const token = newToken();
    await asService((tx) => tx.query(
      `insert into guardian_consents (athlete_user_id, guardian_email, token_hash)
       values ($1,$2,$3)`, [userId, String(b.guardianEmail).trim(), tokenHash(token)]));
    consentUrl = `/consent/${token}`;
  }

  await startSession(ctx, userId);
  const me = await mePayload(userId);
  return { status: 201, body: { ...me, consentUrl } };
});

route('POST', '/api/auth/login', async (ctx) => {
  const email = String(ctx.body?.email || '').trim().toLowerCase();
  const password = String(ctx.body?.password || '');
  const rows = await asService((tx) => tx.query(
    'select user_id, password_hash, account_status from users where lower(email) = $1', [email]));
  const row = one(rows);
  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new HttpError(401, 'Email or password is incorrect.', 'invalid_credentials');
  }
  if (row.account_status === 'suspended') {
    throw new HttpError(403, 'This account is suspended.', 'suspended');
  }
  await startSession(ctx, row.user_id);
  return { body: await mePayload(row.user_id) };
});

route('POST', '/api/auth/logout', async (ctx) => {
  const token = readCookie(ctx.req, config.cookieName);
  if (token) {
    await asService((tx) => tx.query('delete from auth_sessions where token_hash = $1', [tokenHash(token)]));
  }
  ctx.setCookie = sessionCookie('', { clear: true });
  return { body: { ok: true } };
});

async function startSession(ctx, userId) {
  const token = newToken();
  const expires = new Date(Date.now() + config.sessionDays * 86400000);
  await asService((tx) => tx.query(
    'insert into auth_sessions (user_id, token_hash, expires_at) values ($1, $2, $3)',
    [userId, tokenHash(token), expires]));
  ctx.setCookie = sessionCookie(token);
}

async function mePayload(userId) {
  return asUser({ user_id: userId }, async (tx) => {
    const user = one(await tx.query(
      `select user_id, email, role, account_status, display_name, visibility, age_band, created_at
         from users where user_id = $1`, [userId]));
    if (!user) return null;
    let profile = null;
    if (user.role === 'athlete') {
      profile = one(await tx.query('select * from athlete_profiles where user_id = $1', [userId]));
    } else if (user.role === 'organisation') {
      profile = one(await tx.query('select * from club_profiles where user_id = $1', [userId]));
      if (profile) {
        profile.verification = one(await tx.query(
          `select verification_id, status, evidence, review_note, created_at, decided_at
             from verification_requests where target_user_id = $1
            order by created_at desc limit 1`, [userId]));
      }
    }
    return {
      user: {
        userId: user.user_id, email: user.email, role: user.role,
        status: user.account_status, name: user.display_name,
        visibility: user.visibility, ageBand: user.age_band, createdAt: user.created_at,
      },
      profile: profile && {
        name: profile.display_name || profile.org_name,
        sport: profile.sport || profile.sport_focus,
        position: profile.position, skillLevel: profile.skill_level,
        city: profile.city, bio: profile.bio || profile.about,
        dateOfBirth: profile.date_of_birth,
        orgType: profile.org_type, verified: profile.verified, verifiedAt: profile.verified_at,
        verification: profile.verification || undefined,
      },
    };
  });
}

// ------------------------------------------------------- password recovery
// No email provider is connected in this build, so the reset link is returned in
// the response when config.exposeResetLink is on (local development only). The
// same route and the same single-use token work once an email provider is added.
route('POST', '/api/auth/forgot', async (ctx) => {
  const email = String(ctx.body?.email || '').trim().toLowerCase();
  if (!EMAIL.test(email)) bad('Enter a valid email address.');
  const rows = await asService((tx) => tx.query(
    'select user_id, account_status from users where lower(email) = $1', [email]));
  const found = one(rows);
  const answer = { ok: true };
  // Always the same answer, so this cannot be used to discover which emails exist.
  if (found && found.account_status !== 'deleted') {
    const token = newToken();
    await asService((tx) => tx.query(
      `insert into password_resets (user_id, token_hash, expires_at)
       values ($1,$2, now() + interval '1 hour')`, [found.user_id, tokenHash(token)]));
    if (config.exposeResetLink) answer.resetUrl = `/reset/${token}`;
  }
  return { body: answer };
});

route('POST', '/api/auth/reset', async (ctx) => {
  const token = String(ctx.body?.token || '');
  const password = String(ctx.body?.password || '');
  if (token.length < 10) bad('That reset link is not valid.');
  if (password.length < 8) bad('Use at least 8 characters for the password.');
  const rows = await asService((tx) => tx.query(
    `select reset_id, user_id from password_resets
      where token_hash = $1 and used_at is null and expires_at > now()`, [tokenHash(token)]));
  const row = one(rows);
  if (!row) throw new HttpError(400, 'That reset link has expired or was already used.', 'invalid_reset');
  const passwordHash = await hashPassword(password);
  await asService(async (tx) => {
    await tx.query('update users set password_hash = $1 where user_id = $2', [passwordHash, row.user_id]);
    await tx.query('update password_resets set used_at = now() where reset_id = $1', [row.reset_id]);
    // every existing session ends, so a stolen session cannot outlive a reset
    await tx.query('delete from auth_sessions where user_id = $1', [row.user_id]);
  });
  return { body: { ok: true } };
});

route('GET', '/api/me', async (ctx) => {
  const user = requireUser(ctx);
  return { body: await mePayload(user.user_id) };
});

route('PATCH', '/api/me', async (ctx) => {
  const user = requireUser(ctx);
  const b = ctx.body || {};
  await asUser(user, async (tx) => {
    if (b.visibility) {
      if (!['public', 'orgs_only', 'private'].includes(b.visibility)) bad('Unknown visibility.');
      await tx.query('update users set visibility = $1 where user_id = $2', [b.visibility, user.user_id]);
    }
    if (user.role === 'athlete') {
      await tx.query(
        `update athlete_profiles set
           display_name = coalesce(nullif($1,''), display_name),
           sport = coalesce(nullif($2,''), sport),
           position = coalesce($3, position),
           skill_level = coalesce($4, skill_level),
           city = coalesce($5, city),
           bio = coalesce($6, bio)
         where user_id = $7`,
        [b.name || '', b.sport || '', b.position ?? null, b.skillLevel ?? null,
         b.city ?? null, b.bio ?? null, user.user_id]);
    } else if (user.role === 'organisation') {
      await tx.query(
        `update club_profiles set
           org_name = coalesce(nullif($1,''), org_name),
           sport_focus = coalesce($2, sport_focus),
           city = coalesce($3, city),
           about = coalesce($4, about)
         where user_id = $5`,
        [b.name || '', b.sportFocus ?? null, b.city ?? null, b.about ?? null, user.user_id]);
    } else {
      await tx.query(
        `update users set display_name = coalesce(nullif($1,''), display_name) where user_id = $2`,
        [b.name || '', user.user_id]);
    }
  });
  return { body: await mePayload(user.user_id) };
});

// -------------------------------------------------------------- season stats
route('GET', '/api/me/stats', async (ctx) => {
  const user = requireRole(ctx, 'athlete');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select stat_id, season, matches, goals, assists, minutes from season_stats
        where athlete_user_id = $1 order by season desc`, [user.user_id])).map((r) => ({
      id: r.stat_id, season: r.season, matches: r.matches, goals: r.goals,
      assists: r.assists, minutes: r.minutes,
    }))),
  };
});

route('POST', '/api/me/stats', async (ctx) => {
  const user = requireRole(ctx, 'athlete');
  const b = ctx.body || {};
  if (!b.season) bad('Enter a season, for example 2025/26.');
  const n = (v) => Math.max(0, Number.parseInt(v, 10) || 0);
  const rows = await asUser(user, (tx) => tx.query(
    `insert into season_stats (athlete_user_id, season, matches, goals, assists, minutes)
     values ($1,$2,$3,$4,$5,$6)
     on conflict (athlete_user_id, season) do update
       set matches = excluded.matches, goals = excluded.goals,
           assists = excluded.assists, minutes = excluded.minutes
     returning stat_id, season, matches, goals, assists, minutes`,
    [user.user_id, b.season, n(b.matches), n(b.goals), n(b.assists), n(b.minutes)]));
  return { status: 201, body: rows[0] };
});

route('DELETE', '/api/me/stats/:id', async (ctx) => {
  const user = requireRole(ctx, 'athlete');
  if (!isUuid(ctx.params.id)) bad('Unknown stat.');
  await asUser(user, (tx) => tx.query('delete from season_stats where stat_id = $1 and athlete_user_id = $2',
    [ctx.params.id, user.user_id]));
  return { body: { ok: true } };
});

// ------------------------------------------------------------ opportunities
route('GET', '/api/opportunities', async (ctx) => {
  const user = requireUser(ctx);
  const q = ctx.query;
  const args = [];
  const where = [];
  if (q.category && q.category !== 'all') { args.push(q.category); where.push(`o.category = $${args.length}`); }
  if (q.sport && q.sport !== 'all') { args.push(q.sport); where.push(`o.sport = $${args.length}`); }
  if (q.minAge) { args.push(Number(q.minAge)); where.push(`o.max_age >= $${args.length}`); }
  if (q.maxAge) { args.push(Number(q.maxAge)); where.push(`o.min_age <= $${args.length}`); }
  if (q.location) { args.push(`%${q.location}%`); where.push(`o.location_text ilike $${args.length}`); }
  if (q.q) { args.push(`%${q.q}%`); where.push(`(o.title ilike $${args.length} or o.description ilike $${args.length})`); }
  if (q.mine === '1') { args.push(user.user_id); where.push(`o.owner_user_id = $${args.length}`); }

  const sql = `
    select o.*, c.org_name, c.org_type, c.verified as org_verified,
           app.has_applied(o.opportunity_id) as applied
      from opportunities o join club_profiles c on c.user_id = o.owner_user_id
     ${where.length ? 'where ' + where.join(' and ') : ''}
     order by o.status = 'open' desc, o.deadline asc
     limit 200`;
  return { body: (await asUser(user, (tx) => tx.query(sql, args))).map(opportunityCard) };
});

route('GET', '/api/opportunities/:id', async (ctx) => {
  const user = requireUser(ctx);
  if (!isUuid(ctx.params.id)) bad('Unknown opportunity.');
  const rows = await asUser(user, (tx) => tx.query(
    `select o.*, c.org_name, c.org_type, c.verified as org_verified, c.city as org_city, c.about as org_about,
            app.has_applied(o.opportunity_id) as applied
       from opportunities o join club_profiles c on c.user_id = o.owner_user_id
      where o.opportunity_id = $1`, [ctx.params.id]));
  const row = one(rows);
  if (!row) throw new HttpError(404, 'This opportunity is not available.', 'not_found');
  return { body: { ...opportunityCard(row), orgAbout: row.org_about, orgCity: row.org_city } };
});

route('POST', '/api/opportunities', async (ctx) => {
  const user = requireRole(ctx, 'organisation');
  const b = ctx.body || {};
  if (!b.title || String(b.title).trim().length < 4) bad('Give the opportunity a title.');
  if (!b.location) bad('Add a location.');
  if (!b.deadline) bad('Set an application deadline.');
  if (Number(b.minAge) > Number(b.maxAge)) bad('The minimum age is above the maximum.');
  const status = b.status === 'draft' ? 'draft' : 'open';
  const rows = await asUser(user, (tx) => tx.query(
    `insert into opportunities
       (owner_user_id, title, description, sport, category, eligibility, location_text,
        min_age, max_age, deadline, status)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning opportunity_id`,
    [user.user_id, b.title, b.description || '', b.sport || 'Football', b.category || 'trial',
     b.eligibility || null, b.location, Number(b.minAge) || 16, Number(b.maxAge) || 21,
     b.deadline, status]));
  return { status: 201, body: { id: rows[0].opportunity_id } };
});

route('PATCH', '/api/opportunities/:id', async (ctx) => {
  const user = requireRole(ctx, 'organisation');
  if (!isUuid(ctx.params.id)) bad('Unknown opportunity.');
  const b = ctx.body || {};
  const rows = await asUser(user, (tx) => tx.query(
    `update opportunities set
       title = coalesce(nullif($1,''), title),
       description = coalesce($2, description),
       category = coalesce($3, category),
       location_text = coalesce(nullif($4,''), location_text),
       min_age = coalesce($5, min_age),
       max_age = coalesce($6, max_age),
       deadline = coalesce($7, deadline),
       status = coalesce($8, status)
     where opportunity_id = $9 returning opportunity_id`,
    [b.title || '', b.description ?? null, b.category ?? null, b.location || '',
     b.minAge ? Number(b.minAge) : null, b.maxAge ? Number(b.maxAge) : null,
     b.deadline ?? null, b.status ?? null, ctx.params.id]));
  if (!rows.length) throw new HttpError(404, 'Opportunity not found.', 'not_found');
  return { body: { ok: true } };
});

// ------------------------------------------------------------- applications
route('POST', '/api/opportunities/:id/applications', async (ctx) => {
  const user = requireRole(ctx, 'athlete');
  if (!isUuid(ctx.params.id)) bad('Unknown opportunity.');
  const message = String(ctx.body?.message || '').slice(0, 1000);
  const rows = await asUser(user, (tx) => tx.query(
    `insert into interests (opportunity_id, athlete_user_id, message)
     values ($1,$2,$3) returning interest_id, status, created_at`,
    [ctx.params.id, user.user_id, message]));
  return { status: 201, body: { id: rows[0].interest_id, status: rows[0].status } };
});

route('GET', '/api/applications/mine', async (ctx) => {
  const user = requireRole(ctx, 'athlete');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select i.interest_id, i.status, i.created_at, i.reviewed_at,
              o.opportunity_id, o.title, o.status as opportunity_status, o.deadline,
              c.org_name
         from interests i
         join opportunities o on o.opportunity_id = i.opportunity_id
         join club_profiles c on c.user_id = o.owner_user_id
        where i.athlete_user_id = $1 order by i.created_at desc`, [user.user_id])).map((r) => ({
      id: r.interest_id, status: r.status, createdAt: r.created_at, reviewedAt: r.reviewed_at,
      opportunityId: r.opportunity_id, title: r.title, opportunityStatus: r.opportunity_status,
      deadline: r.deadline, org: r.org_name,
    }))),
  };
});

route('GET', '/api/opportunities/:id/applications', async (ctx) => {
  const user = requireRole(ctx, 'organisation');
  if (!isUuid(ctx.params.id)) bad('Unknown opportunity.');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select i.interest_id, i.status, i.message, i.created_at,
              a.user_id, a.display_name, a.position, a.city, a.sport, a.date_of_birth,
              s.matches, s.goals, s.assists, s.minutes, s.season
         from interests i
         join athlete_profiles a on a.user_id = i.athlete_user_id
         left join lateral (
           select matches, goals, assists, minutes, season from season_stats
            where athlete_user_id = a.user_id order by season desc limit 1) s on true
        where i.opportunity_id = $1 order by i.created_at asc`, [ctx.params.id])).map((r) => ({
      id: r.interest_id, status: r.status, message: r.message, createdAt: r.created_at,
      athlete: {
        userId: r.user_id, name: r.display_name, position: r.position, city: r.city,
        sport: r.sport, age: ageFrom(r.date_of_birth),
        stats: r.season ? {
          season: r.season, matches: r.matches, goals: r.goals,
          assists: r.assists, minutes: r.minutes,
        } : null,
      },
    }))),
  };
});

route('PATCH', '/api/applications/:id', async (ctx) => {
  const user = requireRole(ctx, 'organisation');
  if (!isUuid(ctx.params.id)) bad('Unknown application.');
  const status = ctx.body?.status;
  if (!['reviewed', 'shortlisted', 'declined'].includes(status)) bad('Unknown application status.');
  const rows = await asUser(user, (tx) => tx.query(
    `update interests set status = $1, reviewed_at = now()
      where interest_id = $2 returning interest_id`, [status, ctx.params.id]));
  if (!rows.length) throw new HttpError(404, 'Application not found.', 'not_found');
  return { body: { ok: true, status } };
});

// ----------------------------------------------------------------- athletes
route('GET', '/api/athletes', async (ctx) => {
  const user = requireRole(ctx, 'organisation', 'coach_scout', 'admin');
  const q = ctx.query;
  const args = [];
  const where = [];
  if (q.q) {
    args.push(`%${q.q}%`);
    where.push(`(a.display_name ilike $${args.length} or a.position ilike $${args.length} or a.city ilike $${args.length})`);
  }
  if (q.sport && q.sport !== 'all') { args.push(q.sport); where.push(`a.sport = $${args.length}`); }
  if (q.city) { args.push(q.city); where.push(`a.city = $${args.length}`); }
  const sql = `
    select a.*, app.visibility_of(a.user_id) as visibility from athlete_profiles a
     ${where.length ? 'where ' + where.join(' and ') : ''}
     order by a.created_at desc limit 200`;
  return { body: (await asUser(user, (tx) => tx.query(sql, args))).map(athleteCard) };
});

route('GET', '/api/athletes/:id', async (ctx) => {
  const user = requireRole(ctx, 'organisation', 'coach_scout', 'admin', 'athlete');
  if (!isUuid(ctx.params.id)) bad('Unknown athlete.');
  return {
    body: await asUser(user, async (tx) => {
      const profile = one(await tx.query(
        `select a.*, app.visibility_of(a.user_id) as visibility from athlete_profiles a
          where a.user_id = $1`, [ctx.params.id]));
      if (!profile) throw new HttpError(404, 'Athlete not found.', 'not_found');
      const stats = await tx.query(
        `select stat_id, season, matches, goals, assists, minutes from season_stats
          where athlete_user_id = $1 order by season desc`, [ctx.params.id]);
      const saved = one(await tx.query(
        'select 1 as ok from shortlist_entries where owner_user_id = $1 and athlete_user_id = $2',
        [user.user_id, ctx.params.id]));
      return {
        ...athleteCard(profile),
        stats: stats.map((r) => ({
          id: r.stat_id, season: r.season, matches: r.matches,
          goals: r.goals, assists: r.assists, minutes: r.minutes,
        })),
        shortlisted: Boolean(saved),
      };
    }),
  };
});

// ---------------------------------------------------------------- shortlist
route('GET', '/api/shortlist', async (ctx) => {
  const user = requireRole(ctx, 'organisation', 'coach_scout');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select s.created_at, s.note, a.* from shortlist_entries s
         join athlete_profiles a on a.user_id = s.athlete_user_id
        where s.owner_user_id = $1 order by s.created_at desc`, [user.user_id])).map((r) => ({
      ...athleteCard(r), note: r.note, savedAt: r.created_at,
    }))),
  };
});

route('POST', '/api/shortlist', async (ctx) => {
  const user = requireRole(ctx, 'organisation', 'coach_scout');
  const id = ctx.body?.athleteUserId;
  if (!isUuid(id)) bad('Unknown athlete.');
  await asUser(user, (tx) => tx.query(
    `insert into shortlist_entries (owner_user_id, athlete_user_id, note)
     values ($1,$2,$3)
     on conflict (owner_user_id, athlete_user_id) do update set note = excluded.note`,
    [user.user_id, id, ctx.body?.note || null]));
  return { status: 201, body: { ok: true } };
});

route('DELETE', '/api/shortlist/:id', async (ctx) => {
  const user = requireRole(ctx, 'organisation', 'coach_scout');
  if (!isUuid(ctx.params.id)) bad('Unknown athlete.');
  await asUser(user, (tx) => tx.query(
    'delete from shortlist_entries where owner_user_id = $1 and athlete_user_id = $2',
    [user.user_id, ctx.params.id]));
  return { body: { ok: true } };
});

// ------------------------------------------------------------ organisation
route('GET', '/api/organisation', async (ctx) => {
  const user = requireRole(ctx, 'organisation');
  return {
    body: await asUser(user, async (tx) => {
      const profile = one(await tx.query('select * from club_profiles where user_id = $1', [user.user_id]));
      const requests = await tx.query(
        `select verification_id, status, evidence, review_note, created_at, decided_at
           from verification_requests where target_user_id = $1 order by created_at desc`,
        [user.user_id]);
      return { profile, requests };
    }),
  };
});

route('POST', '/api/organisation/verification', async (ctx) => {
  const user = requireRole(ctx, 'organisation');
  const evidence = String(ctx.body?.evidence || '').trim();
  if (evidence.length < 5) bad('Describe the documents you are submitting.');
  const rows = await asUser(user, (tx) => tx.query(
    'select app.request_verification($1) as id', [evidence]));
  return { status: 201, body: { id: rows[0].id } };
});

// ------------------------------------------------------------------- admin
route('GET', '/api/admin/verifications', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select v.verification_id, v.status, v.evidence, v.review_note, v.created_at, v.decided_at,
              c.user_id, c.org_name, c.org_type, c.city, c.sport_focus, c.verified,
              u.email, a.display_name as reviewer
         from verification_requests v
         join club_profiles c on c.user_id = v.target_user_id
         join users u on u.user_id = v.target_user_id
         left join users a on a.user_id = v.reviewer_admin_id
        order by v.status = 'pending' desc, v.created_at desc limit 100`)).map((r) => ({
      id: r.verification_id, status: r.status, evidence: r.evidence, note: r.review_note,
      createdAt: r.created_at, decidedAt: r.decided_at, orgUserId: r.user_id,
      orgName: r.org_name, orgType: r.org_type, city: r.city, sportFocus: r.sport_focus,
      verified: r.verified, email: r.email, reviewer: r.reviewer,
    }))),
  };
});

route('POST', '/api/admin/verifications/:id/decision', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  if (!isUuid(ctx.params.id)) bad('Unknown request.');
  const decision = ctx.body?.decision;
  if (!['approved', 'rejected'].includes(decision)) bad('Decision must be approved or rejected.');
  const note = String(ctx.body?.note || '').slice(0, 500);
  await asUser(user, (tx) => tx.query('select app.decide_verification($1,$2,$3)',
    [ctx.params.id, decision, note]));
  return { body: { ok: true } };
});

route('GET', '/api/admin/audit', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select l.log_id, l.action, l.target_type, l.target_id, l.reason, l.created_at, l.actor,
              u.display_name, u.email, c.org_name
         from audit_log l
         left join users u on u.user_id = l.admin_user_id
         left join club_profiles c on c.user_id = l.target_id
        order by l.created_at desc limit 100`)).map((r) => ({
      id: Number(r.log_id), action: r.action, targetType: r.target_type,
      targetId: r.target_id, reason: r.reason, createdAt: r.created_at,
      admin: r.display_name || r.email || r.actor, target: r.org_name,
    }))),
  };
});

route('GET', '/api/admin/guardians', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select u.user_id, u.email, u.account_status, u.guardian_email, u.created_at, a.display_name,
              g.consent_id, g.created_at as consent_created
         from users u join athlete_profiles a on a.user_id = u.user_id
         left join lateral (
           select consent_id, created_at from guardian_consents
            where athlete_user_id = u.user_id order by created_at desc limit 1) g on true
        where u.age_band = 'under_18' and u.guardian_confirmed_at is null
        order by u.created_at asc`)).map((r) => ({
      userId: r.user_id, email: r.email, status: r.account_status,
      guardianEmail: r.guardian_email, name: r.display_name, createdAt: r.created_at,
      consentCreatedAt: r.consent_created,
    }))),
  };
});

route('POST', '/api/admin/guardians/:id/confirm', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  if (!isUuid(ctx.params.id)) bad('Unknown athlete.');
  await asUser(user, (tx) => tx.query('select app.record_guardian_consent($1,$2)',
    [ctx.params.id, String(ctx.body?.note || 'guardian consent recorded by an administrator').slice(0, 500)]));
  return { body: { ok: true } };
});

// ------------------------------------------------------- guardian consent
route('POST', '/api/consent/:token', async (ctx) => {
  const token = String(ctx.params.token || '');
  if (token.length < 10) bad('That consent link is not valid.');
  await asService((tx) => tx.query('select app.confirm_guardian_consent($1)', [tokenHash(token)]));
  return { body: { ok: true } };
});

// ----------------------------------------------------------------- reports
route('POST', '/api/reports', async (ctx) => {
  const user = requireUser(ctx);
  const targetType = ctx.body?.targetType;
  const targetId = ctx.body?.targetId;
  const reason = String(ctx.body?.reason || '').trim();
  if (!['athlete', 'organisation', 'opportunity'].includes(targetType)) bad('Choose what you are reporting.');
  if (!isUuid(targetId)) bad('Unknown target.');
  if (reason.length < 3) bad('Say briefly what is wrong.');
  await asUser(user, (tx) => tx.query(
    `insert into reports (reporter_user_id, target_type, target_id, reason, details)
     values ($1,$2,$3,$4,$5)`,
    [user.user_id, targetType, targetId, reason, String(ctx.body?.details || '').slice(0, 1000)]));
  return { status: 201, body: { ok: true } };
});

// ------------------------------------------------------- deletion requests
route('POST', '/api/deletion-requests', async (ctx) => {
  const user = requireUser(ctx);
  const rows = await asUser(user, (tx) => tx.query(
    'select app.request_deletion($1) as id', [String(ctx.body?.reason || '').slice(0, 500)]));
  return { status: 201, body: { id: rows[0].id } };
});

route('GET', '/api/deletion-requests/mine', async (ctx) => {
  const user = requireUser(ctx);
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select request_id, status, reason, created_at from deletion_requests
        where user_id = $1 order by created_at desc`, [user.user_id])).map((r) => ({
      id: r.request_id, status: r.status, reason: r.reason, createdAt: r.created_at,
    }))),
  };
});

// -------------------------------------------------------- admin: reports
route('GET', '/api/admin/reports', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select r.*, u.email as reporter_email, a.display_name as reporter_name,
              coalesce(ap.display_name, cp.org_name, o.title) as target_label
         from reports r
         join users u on u.user_id = r.reporter_user_id
         left join athlete_profiles a on a.user_id = r.reporter_user_id
         left join athlete_profiles ap on ap.user_id = r.target_id
         left join club_profiles cp on cp.user_id = r.target_id
         left join opportunities o on o.opportunity_id = r.target_id
        order by r.status = 'open' desc, r.created_at desc limit 100`)).map((r) => ({
      id: r.report_id, targetType: r.target_type, targetId: r.target_id,
      target: r.target_label, reason: r.reason, details: r.details, status: r.status,
      reporter: r.reporter_name || r.reporter_email, note: r.outcome_note, createdAt: r.created_at,
    }))),
  };
});

route('POST', '/api/admin/reports/:id/resolve', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  if (!isUuid(ctx.params.id)) bad('Unknown report.');
  const status = ctx.body?.status;
  if (!['actioned', 'dismissed'].includes(status)) bad('Resolve the report as actioned or dismissed.');
  const note = String(ctx.body?.note || '').slice(0, 500);
  await asUser(user, async (tx) => {
    await tx.query('select app.resolve_report($1,$2,$3)', [ctx.params.id, status, note]);
    if (ctx.body?.suspend && isUuid(ctx.body?.targetId)) {
      await tx.query('select app.suspend_account($1,$2)', [ctx.body.targetId, `report ${ctx.params.id}: ${note}`]);
    }
  });
  return { body: { ok: true } };
});

// ---------------------------------------------------- admin: suspensions
route('GET', '/api/admin/suspensions', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select s.suspension_id, s.user_id, s.reason, s.created_at, s.lifted_at,
              u.email, u.role, u.account_status, a.display_name, c.org_name
         from account_suspensions s
         join users u on u.user_id = s.user_id
         left join athlete_profiles a on a.user_id = s.user_id
         left join club_profiles c on c.user_id = s.user_id
        order by s.lifted_at nulls first, s.created_at desc limit 100`)).map((r) => ({
      id: r.suspension_id, userId: r.user_id, reason: r.reason, createdAt: r.created_at,
      liftedAt: r.lifted_at, email: r.email, role: r.role, status: r.account_status,
      name: r.display_name || r.org_name || r.email,
    }))),
  };
});

route('POST', '/api/admin/accounts/:id/suspend', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  if (!isUuid(ctx.params.id)) bad('Unknown account.');
  const reason = String(ctx.body?.reason || '').trim();
  if (reason.length < 3) bad('Give a reason for the suspension.');
  await asUser(user, (tx) => tx.query('select app.suspend_account($1,$2)', [ctx.params.id, reason]));
  return { body: { ok: true } };
});

route('POST', '/api/admin/accounts/:id/restore', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  if (!isUuid(ctx.params.id)) bad('Unknown account.');
  await asUser(user, (tx) => tx.query('select app.restore_account($1,$2)',
    [ctx.params.id, String(ctx.body?.reason || 'restored').slice(0, 500)]));
  return { body: { ok: true } };
});

// ------------------------------------------------------ admin: deletions
route('GET', '/api/admin/deletions', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  return {
    body: await asUser(user, async (tx) => (await tx.query(
      `select d.request_id, d.user_id, d.reason, d.status, d.created_at,
              u.email, u.role, a.display_name, c.org_name
         from deletion_requests d
         join users u on u.user_id = d.user_id
         left join athlete_profiles a on a.user_id = d.user_id
         left join club_profiles c on c.user_id = d.user_id
        order by d.status = 'requested' desc, d.created_at desc limit 100`)).map((r) => ({
      id: r.request_id, userId: r.user_id, reason: r.reason, status: r.status,
      createdAt: r.created_at, email: r.email, role: r.role,
      name: r.display_name || r.org_name || r.email,
    }))),
  };
});

route('POST', '/api/admin/deletions/:id/complete', async (ctx) => {
  const user = requireRole(ctx, 'admin');
  if (!isUuid(ctx.params.id)) bad('Unknown request.');
  await asUser(user, (tx) => tx.query('select app.complete_deletion($1,$2)',
    [ctx.params.id, String(ctx.body?.note || 'request completed').slice(0, 500)]));
  return { body: { ok: true } };
});

// ---------------------------------------------------------------- dispatch
export async function dispatch({ method, path, query, body, req, res }) {
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.pattern.exec(path);
    if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    const ctx = { req, res, body, query, params, user: await sessionUser(req), setCookie: null };
    try {
      const out = await r.handler(ctx);
      return { status: out.status || 200, body: out.body, setCookie: ctx.setCookie };
    } catch (err) {
      const http = toHttpError(err);
      if (http) return { status: http.status, body: { error: http.message, code: http.code } };
      console.error('unhandled', err);
      return { status: 500, body: { error: 'Something went wrong on our side.', code: 'internal' } };
    }
  }
  return { status: 404, body: { error: 'No such endpoint.', code: 'not_found' } };
}
