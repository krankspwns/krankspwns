#!/bin/sh
set -eu
node tests/web-release.cjs
node <<'NODE'
const assert = require("node:assert/strict");
const config = require("./vercel.json");
assert.deepEqual(config.git.deploymentEnabled, { "!master": false }, "Keep automatic web releases enabled on master only");
assert.equal(config.ignoreCommand, "sh tools/vercel-ignore.sh");
NODE
script="$(pwd)/tools/vercel-ignore.sh"
repo=$(mktemp -d)
trap 'rm -rf "$repo"' EXIT
cd "$repo"
git init -q
git config user.name Test
git config user.email test@example.invalid
commit(){
  mkdir -p "$(dirname "$1")"
  echo change >> "$1"
  git add -A
  git commit -qm test
}
check(){
  status=0
  VERCEL_GIT_COMMIT_REF="$1" VERCEL_GIT_PREVIOUS_SHA="$2" sh "$script" || status=$?
  [ "$status" = "$3" ] || { echo "Expected $3 for $1 from $2, got $status"; exit 1; }
}
commit public/index.html
base=$(git rev-parse HEAD)
check master "$base" 1
for file in mobile/App.js docs/setup.md tests/browser/game.js test_rules.js server/vault/index.js render.yaml; do
  commit "$file"
  check master "$base" 0
done
check master '' 1
check master deadbeef 1
for file in server/vault/cloud_shell.py public/vault/map.js public/mobile/last-train/layout.js src/app.js api/vault.js lib/vault.js vercel.json package-lock.json; do
  base=$(git rev-parse HEAD)
  commit "$file"
  commit docs/setup.md
  check master "$base" 1
  check feature/demo "$base" 0
done
git mv public/index.html docs/index.html
git commit -qm move
check master "$(git rev-parse HEAD~1)" 1
echo 'Deployment filter tests passed'
