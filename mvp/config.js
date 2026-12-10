// -----------------------------------------------------------------------------
// The single place configuration lives. Local development works with no account.
//
//   Local (default):   embedded PostgreSQL, data in ./.data, nothing to configure.
//   Supabase + Vercel: set these environment variables in the Vercel project:
//
//     DATABASE_URL   Supabase > Project Settings > Database > Connection string
//                    (use the "Session pooler" string, port 5432)
//                    or give the parts instead, which avoids hand-encoding a
//                    password with symbols into a URL:
//                    DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
//     SESSION_SECRET any long random string (openssl rand -hex 32)
//     NODE_ENV       production
//     FEATURE_COACH_SCOUT  on | off   (default on)
//
// FEATURE_COACH_SCOUT is the single switch for the coach/scout role: it decides
// whether the role can be chosen at sign-up and whether its screens appear in
// the navigation. Supervisor decision D-01 settled on the four-role model, so it
// ships on. Set FEATURE_COACH_SCOUT=off to withdraw the role without a rebuild.
//
// Nothing else in the codebase reads process.env.
// -----------------------------------------------------------------------------
const env = process.env;
const url = env.DATABASE_URL || urlFromParts(env);

// The same connection can be given as separate variables. Supabase's pooler
// shows host, port, user and database apart from the password, so this keeps a
// password containing symbols out of a hand-built URL: encodeURIComponent does
// the escaping here, at run time, where the value already lives.
function urlFromParts(env) {
  const host = env.DB_HOST || '';
  const user = env.DB_USER || '';
  const password = env.DB_PASSWORD || '';
  if (!host || !user || !password) return '';
  const port = env.DB_PORT || '5432';
  const name = env.DB_NAME || 'postgres';
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${name}`;
}

export const config = {
  port: Number(env.PORT || 3000),
  sessionSecret: env.SESSION_SECRET || 'dev-only-secret-change-me',
  cookieName: 'ss_session',
  sessionDays: 30,
  isProduction: env.NODE_ENV === 'production',
  // Password recovery has no email provider in this build, so the reset link is
  // returned in the response for local use only. Never in production.
  exposeResetLink: env.NODE_ENV !== 'production',
  features: {
    coachScout: !/^(off|false|0)$/i.test(String(env.FEATURE_COACH_SCOUT || 'on')),
  },
};

const isProduction = env.NODE_ENV === 'production';

// Production has no fallbacks on purpose: a missing value stops the process with
// a message that names the variable, instead of running on a local default.
if (isProduction) {
  const missing = [];
  if (!url) missing.push('DATABASE_URL (or DB_HOST/DB_USER/DB_PASSWORD)');
  if (!env.SESSION_SECRET) missing.push('SESSION_SECRET');
  if (missing.length) {
    throw new Error(`Missing required environment variable(s) in production: ${missing.join(', ')}. See docs/DEPLOY.md.`);
  }
}

export const database = url
  ? { driver: 'pg', url, ssl: needsSsl(url) }
  : { driver: 'pglite', dir: env.PGLITE_DIR || './.data' };

// Managed Postgres (Supabase included) requires TLS. Local Postgres does not, and
// a plain localhost connection would fail if TLS were forced on. Decided by the
// host, not by NODE_ENV, so a migration run from a laptop still encrypts.
function needsSsl(connectionString) {
  if (/[?&]sslmode=disable/.test(connectionString)) return false;
  if (/[?&]sslmode=(require|verify-ca|verify-full)/.test(connectionString)) return true;
  if (/@(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test(connectionString)) return false;
  return true;
}
