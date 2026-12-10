// Database access. Two drivers, one interface:
//   pglite  embedded PostgreSQL for local development (no account, no Docker)
//   pg      any PostgreSQL server, including a Supabase connection string
// The driver is chosen by DATABASE_URL in config.js.
import { readFile } from 'node:fs/promises';

let driver = null;

export async function getDb() {
  if (driver) return driver;
  const { database, config } = await import('../config.js');
  if (database.driver === 'pglite') {
    const { PGlite } = await import('@electric-sql/pglite');
    const pg = new PGlite(database.dir);
    await pg.waitReady;
    let chain = Promise.resolve();
    driver = {
      kind: 'pglite',
      async query(sql, params = []) {
        const res = await pg.query(sql, params);
        return res.rows;
      },
      // One connection, so transactions are serialised explicitly.
      async transaction(fn) {
        const run = chain.then(() => pg.transaction((tx) => fn({
          query: async (sql, params = []) => (await tx.query(sql, params)).rows,
        })));
        chain = run.catch(() => {});
        return run;
      },
      async exec(sql) { await pg.exec(sql); },
      async close() { await pg.close(); },
    };
  } else {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({
      connectionString: database.url,
      // Serverless instances are many and short-lived, so keep the pool small: a
      // managed Postgres counts connections per project, not per instance.
      max: config.isProduction ? 4 : 8,
      // Supabase (and any managed Postgres) terminates TLS with a certificate the
      // platform rotates, so the chain is not verified here. The connection is
      // still encrypted, and DATABASE_URL never leaves the server.
      ssl: database.ssl ? { rejectUnauthorized: false } : undefined,
    });
    driver = {
      kind: 'pg',
      async query(sql, params = []) { return (await pool.query(sql, params)).rows; },
      async transaction(fn) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const out = await fn({ query: async (sql, params = []) => (await client.query(sql, params)).rows });
          await client.query('COMMIT');
          return out;
        } catch (err) {
          await client.query('ROLLBACK').catch(() => {});
          throw err;
        } finally {
          client.release();
        }
      },
      async exec(sql) { await pool.query(sql); },
      async close() { await pool.end(); },
    };
  }
  return driver;
}

// Runs a statement as the signed-in user, so row level security applies.
// This is the only path any request handler may use for user data.
export async function asUser(user, fn) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    await tx.query('set local role authenticated');
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true),
                           set_config('request.jwt.claims', $2, true)`,
                   [user.user_id, JSON.stringify({ sub: user.user_id, role: user.role })]);
    return fn(tx);
  });
}

// Statements that must run outside row level security: sign-up, sign-in,
// session lookup. Never call this with a query built from request data.
export async function asService(fn) {
  const db = await getDb();
  return fn({ query: (sql, params = []) => db.query(sql, params) });
}

export async function runSqlFile(path) {
  const db = await getDb();
  const sql = await readFile(path, 'utf8');
  await db.exec(sql);
}
