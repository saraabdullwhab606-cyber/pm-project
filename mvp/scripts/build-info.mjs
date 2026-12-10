// Writes build-info.json: the commit and the time of this build.
// Runs as the build step (npm run build). On Vercel the platform supplies the
// commit; locally it comes from git.
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (cmd) => {
  try { return execSync(cmd, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch { return ''; }
};

const info = {
  commit: process.env.BUILD_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA || git('git rev-parse HEAD') || 'unknown',
  ref: process.env.VERCEL_GIT_COMMIT_REF || git('git rev-parse --abbrev-ref HEAD') || 'unknown',
  builtAt: process.env.BUILD_TIME || new Date().toISOString(),
  builtOn: process.env.VERCEL ? 'vercel' : 'local',
};

writeFileSync(path.join(ROOT, 'build-info.json'), JSON.stringify(info, null, 2) + '\n');
console.log(`build-info.json: ${info.commit.slice(0, 7)} at ${info.builtAt} (${info.builtOn})`);
