# Deploying SportSphere

Two services: a Postgres database and a host that runs Node. The build has no other dependency, and every value comes from environment variables.

Nothing in this document has been run yet. It is the ordered plan, ready to execute the moment the accounts exist.

## What the build expects

| Variable | Required | What it is |
| --- | --- | --- |
| `DATABASE_URL` | yes in production | Postgres connection string. The process refuses to start without it when `NODE_ENV=production`. |
| `SESSION_SECRET` | yes in production | Signs the session cookie. `openssl rand -hex 32`. Changing it signs everyone out. |
| `NODE_ENV` | yes | `production` on the host. Turns on secure cookies, hides the password-reset link, requires the two values above. |
| `FEATURE_COACH_SCOUT` | no | `on` (default) or `off`. One switch for the coach/scout role. |
| `BUILD_COMMIT`, `BUILD_TIME` | no | Filled by the build step, never typed by hand. |

`config.js` is the only file that reads the environment, and it validates the two required values at startup instead of falling back to a local default.

## What the host must do

- Run `npm ci`, then `npm run build` (writes `build-info.json` with the commit and build time), then serve `web/` as static files and `api/index.js` as the function behind `/api/*`. `vercel.json` already states this.
- Node 20 or newer.
- No persistent local disk is used: the database is the only state, so any number of instances can run.

## Ordered steps

### 1. Database (Supabase)

1. Create a project. Region closest to the users (EU or Middle East for Egypt). Save the database password in the password manager.
2. Project Settings > Database > Connection string > **Transaction pooler**, port **6543**. Use the transaction pooler, not the session pooler: the session pooler allows only 15 client connections per project, and every warm serverless instance holds one for as long as it lives, so a handful of concurrent visitors exhausts it and the whole app starts returning 500s until the pool drains. The transaction pooler multiplexes many app connections onto a few database ones and does not have that ceiling. The app's queries are all transaction-scoped (`set local role` plus transaction-local settings), so they run unchanged in transaction mode. You can give the connection either way:
   - as one string, `DATABASE_URL='postgres://user:password@host:6543/postgres'` (a password with symbols has to be percent-encoded by hand), or
   - as the parts the pooler panel shows separately: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`. `config.js` builds and escapes the URL at run time, so nothing has to be encoded by hand. If both are present, `DATABASE_URL` wins.
3. From a machine with the repository and Node 20, point the app at it and apply the migrations:

   ```bash
   DB_HOST='...pooler.supabase.com' DB_USER='postgres.<ref>' DB_PASSWORD='...' \
     NODE_ENV=production SESSION_SECRET='placeholder' npm run db:migrate
   DB_HOST='...' DB_USER='postgres.<ref>' DB_PASSWORD='...' \
     NODE_ENV=production SESSION_SECRET='placeholder' npm run db:status   # every migration says "applied"
   ```

   This creates the schema, the functions, every row level security policy and the `schema_migrations` ledger. It creates **no accounts and no demo data**. Running it twice applies nothing the second time.
4. Create the first administrator:

   ```bash
   DB_HOST='...' DB_USER='postgres.<ref>' DB_PASSWORD='...' \
     NODE_ENV=production SESSION_SECRET='placeholder' \
     ADMIN_EMAIL='her address' ADMIN_PASSWORD='...' npm run admin:create
   ```

   It asks for the password without echoing it, stores only the hash, and writes an audit row. It refuses if the email already exists.

   The placeholder secret in steps 3 and 4 is only there because production validation wants it; the migration and the admin script never sign a cookie.

### 2. Host (Vercel)

5. Create the project from the repository. Framework preset: **Other**. Root directory: the repository root.
6. Project settings > Environment Variables, for Production (and Preview if wanted):

   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` — the transaction-pooler parts from step 2, with `DB_PORT=6543` (or `DATABASE_URL` instead, as one string)
   - `SESSION_SECRET` — a fresh `openssl rand -hex 32`
   - `NODE_ENV` — `production`
   - `FEATURE_COACH_SCOUT` — `on` unless the role is withdrawn

7. Deploy. The build runs `node scripts/build-info.mjs`, so `build-info.json` carries the commit and the build time, and Vercel also supplies `VERCEL_GIT_COMMIT_SHA`.
8. Open `https://<project>.vercel.app/api/status`. It must report `status: ok`, the commit, the build time and `database.reachable: true`. That is the AC-11 evidence: the URL states the commit it runs.

### 3. Verify the live site

9. Run the deployed smoke test against the public URL, with the administrator credentials so the verification step is included:

   ```bash
   node tests/deploy.smoke.mjs https://<project>.vercel.app
   SMOKE_ADMIN_EMAIL='...' SMOKE_ADMIN_PASSWORD='...' node tests/deploy.smoke.mjs https://<project>.vercel.app
   ```

   It checks the build identity, registration for all four roles, the role refusals (athlete, coach and unverified organisation), password recovery not leaking a link in production, and the whole core loop: verify, publish, discover, apply, duplicate refused with 409, shortlist, close.

10. Record the result next to the commit it ran against. That record plus `/api/status` is the release evidence.
11. Sign in as the administrator on the live site, verify the first real organisation, and change any throwaway accounts.

## Smoke-test data

`tests/deploy.smoke.mjs` creates three throwaway accounts (`*-smoke-<timestamp>@sportsphere-smoke.test`) and, when it gets through verification, one opportunity titled `Smoke trial <timestamp>`. It never deletes anything. Remove them through the admin deletion queue, or leave them: the emails are clearly test addresses.

## Rollback

The host keeps every deployment. If a release is wrong, promote the previous one in the host's deployment list; no database change is needed because migrations are additive and already applied. If a migration itself is wrong, restore the database from the provider's backup, then fix the migration and re-run `npm run db:migrate`.

## Production rules this build enforces

- No seed data in production: `--seed` refuses when `NODE_ENV=production` unless `--allow-seed-in-production` is passed for a demo instance.
- No reset against a remote database without `--force`.
- No password-reset link in an API response in production; the route is ready for an email provider to deliver the same single-use token.
- Cookies are `Secure` and `HttpOnly` in production, and every mutating request is checked for same-origin.

## This deployment

What the live deployment actually uses, so nobody has to guess later. No secrets
are recorded here.

| | |
| --- | --- |
| Supabase organization | SportSphere, Free plan |
| Supabase project | `sportsphere`, region eu-west-1 (Ireland); the project ref is in the Supabase dashboard |
| Database connection | transaction pooler on port 6543, user `postgres.<project-ref>`, database `postgres`; the session pooler on 5432 is capped at 15 client connections and ran the database out of them under a handful of concurrent visitors, so it is not used; the full string is in the Supabase dashboard |
| Migrations | `schema.sql`, `functions.sql`, `policies.sql`, `safety.sql` applied, recorded in `schema_migrations` |
| Administrator | the project owner's account, held in the password manager |
| Vercel | team `SportSphere`, Hobby plan (no card, no trial) |
| Live URL | https://sportsphere-alpha.vercel.app (deployment: sportsphere-euj7aa3hk-sport-sphere.vercel.app) |
| Vercel project | `sportsphere`, team `sport-sphere` |
| Database and admin passwords | kept in the owner's password manager, never in this repository |

Deploying again after a change:

```bash
npx vercel login          # once per machine
./scripts/deploy.sh       # links the project, sets the env vars, deploys, stamps the commit
node tests/deploy.smoke.mjs https://<the deployment url>
```

`scripts/deploy.sh` reads the database settings and `SESSION_SECRET` from `.env`
and pushes them to the Vercel project as production environment variables, then
deploys with `BUILD_COMMIT` and `BUILD_TIME` set so `/api/status` names the commit
that is live.
