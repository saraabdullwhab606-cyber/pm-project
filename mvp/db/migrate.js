// Applies the database migrations in order, then optionally the fictional seed.
//
//   node db/migrate.js                 apply any migration that has not run yet
//   node db/migrate.js --status        list applied and pending migrations
//   node db/migrate.js --seed          also load db/seed.sql (fictional demo data)
//   node db/migrate.js --reset         drop public/app first (local only)
//   node db/migrate.js --force         allow --reset against a remote database
//   node db/migrate.js --allow-seed-in-production
//                                      the only way --seed runs with NODE_ENV=production
//
// A `schema_migrations` ledger records what has been applied, so running this
// twice is safe and a new migration is the only thing that runs the second time.
// Production is meant to start empty: the seed is separate and guarded.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { getDb } from '../server/db.js';
import { database, config } from '../config.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));

// Order matters: schema, then the functions the policies call, then the policies,
// then the safety layer that references both.
const MIGRATIONS = ['schema.sql', 'functions.sql', 'policies.sql', 'safety.sql'];

const db = await getDb();

if (args.has('--reset')) {
  if (database.driver !== 'pglite' && !args.has('--force')) {
    console.error('Refusing to reset a remote database without --force.');
    process.exit(1);
  }
  await db.exec('drop schema if exists public cascade; drop schema if exists app cascade; create schema public;');
  console.log('dropped public and app schemas');
}

await db.exec(`
  create table if not exists public.schema_migrations (
    name        text primary key,
    applied_at  timestamptz not null default now()
  )`);

const applied = new Set((await db.query('select name from public.schema_migrations')).map((r) => r.name));
const pending = MIGRATIONS.filter((name) => !applied.has(name));

if (args.has('--status')) {
  for (const name of MIGRATIONS) {
    console.log(`${applied.has(name) ? 'applied' : 'pending'}  ${name}`);
  }
  console.log(`database driver: ${database.driver}`);
  await db.close();
  process.exit(0);
}

for (const name of pending) {
  try {
    await db.exec(await readFile(path.join(here, name), 'utf8'));
    await db.query('insert into public.schema_migrations (name) values ($1)', [name]);
  } catch (err) {
    console.error(`failed in ${name}:`, err.message);
    process.exit(1);
  }
  console.log('applied', name);
}
if (!pending.length) console.log('no pending migrations');

if (args.has('--seed')) {
  if (config.isProduction && !args.has('--allow-seed-in-production')) {
    console.error('Refusing to load fictional seed data in production.');
    console.error('Production starts empty by design. Pass --allow-seed-in-production only for a demo instance.');
    process.exit(1);
  }
  try {
    await db.exec(await readFile(path.join(here, 'seed.sql'), 'utf8'));
  } catch (err) {
    console.error('failed in seed.sql:', err.message);
    process.exit(1);
  }
  console.log('applied seed.sql (fictional demo data)');
}

console.log('migration complete');
await db.close();
