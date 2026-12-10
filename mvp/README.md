# SportSphere MVP

A working first version of SportSphere: verified organisations publish opportunities, athletes find them and apply once, organisations review and shortlist, and an administrator keeps the platform credible.

This folder is self-contained: the app, its database schema, its tests and its deploy notes all live under `mvp/`. The earlier clickable prototype is unchanged in the repository's `prototype/` folder.

- Live site: https://sportsphere-alpha.vercel.app
- Database: Supabase Postgres. The schema, functions and row level security policies are in `db/`.
- The rules live in the database, not the interface: every read and write goes through row level security and security-definer functions, so the boundaries hold even if someone calls the API directly.

## Run it locally

Requirements: Node 20 or newer. No Docker, no cloud account, no database server needed.

```bash
cd mvp
npm install
npm run db:reset     # create the schema and load the demo data
npm run dev          # http://localhost:3000
```

The app runs on an embedded Postgres (PGlite) and keeps its data in `./.data`, so a restart keeps your data. `npm run db:reset` wipes it and reloads the demo data. To use a real Postgres instead, copy `.env.example` to `.env` and set `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`).

### Demo accounts

Password for every account: `SportSphere#2026`

| Account | Email | What it shows |
| --- | --- | --- |
| Athlete | `omar.hassan@sportsphere.demo` | a normal athlete with an application and a shortlist entry |
| Athlete (under 18) | `youssef.samir@sportsphere.demo` | inactive until guardian consent is recorded |
| Athlete | `adham.fathy@sportsphere.demo` | private profile, invisible to organisations |
| Organisation (verified) | `club@smouha.sportsphere.demo` | posting, applicants, shortlisting |
| Organisation (pending) | `partners@nilesportswear.sportsphere.demo` | cannot post until an admin verifies it |
| Administrator | `admin@sportsphere.demo` | verification, reports, suspensions, deletions, audit log |

The seeded guardian consent link for the under-18 account is `/#/consent/demo-guardian-consent-token`.

## What is implemented

**Accounts and roles.** Four roles: athlete, organisation, coach/scout, administrator. Sign-up creates the account and its profile in one transaction. A coach/scout searches athlete profiles and keeps a private shortlist, and cannot post, apply or verify anything; the database refuses those. The role sits behind one switch, `FEATURE_COACH_SCOUT` (on by default); `FEATURE_COACH_SCOUT=off` withdraws it from sign-up and the navigation without touching code.

**Password recovery.** `#/forgot` creates a single-use, one-hour reset link and `#/reset/<token>` sets the new password and ends every existing session. No email provider is connected, so locally the link is shown in the page; in production the link is never returned and the route is ready for an email provider to deliver it.

**Verification.** An organisation submits evidence, an administrator approves or rejects it, and the decision is written to the audit log with the reason, the actor and the time. Posting is refused by the database for an unverified organisation, not just hidden in the interface.

**The core loop.** A verified organisation publishes an opportunity and can edit or close it afterwards. Athletes see only open, in-date opportunities and can narrow them by type, sport, location and age range. Applying inserts a row; a second application is refused by a unique constraint and comes back as `409 duplicate_application`. The organisation sees its applicants, shortlists one, and the athlete sees the decision on their dashboard.

**Safety, enforced in SQL.** Guardian consent is a record with a single-use token, not a field, and an under-18 account stays inactive until it is confirmed. Reports are their own table and their own queue, and never touch verification or suspend anyone by themselves. Suspension is reversible and logged. Deletion requests are completed by an administrator and logged. A private athlete profile and its statistics are invisible to organisations and coaches, and athlete contact details are never returned to another athlete.

**Interface.** The twelve prototype screens, rebuilt on the reference design: dark navy ground, electric blue for primary actions and state, the orbit-and-ball wordmark as SVG. Every colour, radius, shadow and type size is in `web/assets/tokens.css`.

## Tests

Node's built-in test runner and plain HTTP calls, no extra tooling.

```bash
npm test             # boundary tests: roles, privacy, consent, verification, suspension (41 checks)
npm run test:loop    # end-to-end HTTP loop against a running server (39 checks)
npm run test:deploy  # smoke test against a deployed URL (31 checks)
```

`npm run test:loop` changes data, so run `npm run db:reset` before it. The deploy smoke test takes a URL:

```bash
node tests/deploy.smoke.mjs https://sportsphere-alpha.vercel.app
```

With `SMOKE_ADMIN_EMAIL` and `SMOKE_ADMIN_PASSWORD` set it also walks the administrator verification decision; without them that part is reported as SKIP.

## Deploying

The live site runs on Vercel against a Supabase Postgres database. `docs/DEPLOY.md` has the ordered steps, the environment variables and the details of the current deployment. `scripts/deploy.sh` pushes the environment variables and deploys with the commit stamped in, so `/api/status` names the commit that is live.

If this folder is ever connected to Vercel as a Git project, set the project's root directory to `mvp`.
