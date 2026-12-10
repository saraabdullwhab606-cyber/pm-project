#!/usr/bin/env bash
# One-shot production deploy to Vercel.
#
# Run it from the repository root, after `vercel login` has been done once on
# this machine and .env holds the database settings and SESSION_SECRET.
#
#   ./scripts/deploy.sh
#
# It links the project, pushes the environment variables the app needs, and
# deploys with the commit and build time stamped into the build, so /api/status
# can name the exact commit the live site is running.
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT="${VERCEL_PROJECT:-sportsphere}"
SCOPE="${VERCEL_SCOPE:-sport-sphere}"

# Read one value out of .env without sourcing it: a generated password may hold
# characters the shell would otherwise interpret.
env_value() {
  python3 - "$1" <<'PY'
import pathlib, sys
key = sys.argv[1]
for line in pathlib.Path('.env').read_text().splitlines():
    if line.startswith(key + '='):
        print(line.split('=', 1)[1], end='')
        break
PY
}

for key in DB_HOST DB_PORT DB_USER DB_PASSWORD DB_NAME SESSION_SECRET; do
  value="$(env_value "$key")"
  if [ -z "$value" ]; then
    echo "missing $key in .env" >&2
    exit 1
  fi
done

vercel link --yes --project "$PROJECT" --scope "$SCOPE"

# Environment variables first: a deploy only sees the values that exist when it
# starts. --force overwrites an earlier value instead of failing.
for key in DB_HOST DB_PORT DB_USER DB_PASSWORD DB_NAME SESSION_SECRET; do
  env_value "$key" | vercel env add "$key" --environment production --force --scope "$SCOPE" >/dev/null
  echo "set $key"
done
printf 'production' | vercel env add NODE_ENV --environment production --force --scope "$SCOPE" >/dev/null
echo "set NODE_ENV"

COMMIT="$(git rev-parse HEAD)"
BUILT_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
vercel deploy --prod --yes --scope "$SCOPE" \
  --build-env BUILD_COMMIT="$COMMIT" \
  --build-env BUILD_TIME="$BUILT_AT"

echo
echo "deployed commit $COMMIT, built $BUILT_AT"
echo "check: curl -s <url>/api/status | jq .shortCommit"
