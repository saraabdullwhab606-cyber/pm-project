// Build identity. AC-11 needs the live URL to prove which commit it is running,
// so the commit and build time are read in this order:
//   1. environment variables set by the host (Vercel sets VERCEL_GIT_COMMIT_SHA)
//   2. build-info.json, written by `npm run build` (scripts/build-info.mjs)
//   3. the git checkout, when the app runs from a repository
//   4. "unknown", so a missing value is visible instead of silently blank
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');

function readBuildFile() {
  try {
    return JSON.parse(readFileSync(path.join(ROOT, 'build-info.json'), 'utf8'));
  } catch {
    return {};
  }
}

function gitValue(command) {
  try {
    return execSync(command, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

const file = readBuildFile();
const env = process.env;

const commit = env.BUILD_COMMIT
  || env.VERCEL_GIT_COMMIT_SHA
  || file.commit
  || gitValue('git rev-parse HEAD')
  || 'unknown';

const builtAt = env.BUILD_TIME
  || env.VERCEL_GIT_COMMIT_CREATED_AT
  || file.builtAt
  || gitValue('git log -1 --format=%cI')
  || 'unknown';

const ref = env.VERCEL_GIT_COMMIT_REF || file.ref || gitValue('git rev-parse --abbrev-ref HEAD') || 'unknown';
const shortCommit = commit === 'unknown' ? 'unknown' : commit.slice(0, 7);

export const build = {
  commit,
  shortCommit,
  ref,
  builtAt,
  // Where the identity came from, so a wrong value is diagnosable in one look.
  source: env.BUILD_COMMIT || env.VERCEL_GIT_COMMIT_SHA ? 'environment' : (file.commit ? 'build-info.json' : (commit === 'unknown' ? 'none' : 'git')),
};

export const buildLine = () => `build ${build.shortCommit} · ${build.builtAt}`;
