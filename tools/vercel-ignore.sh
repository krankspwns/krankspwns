#!/bin/sh
# Vercel Ignored Build Step for the web app. 0 skips, 1 builds.
# Compare to the last successful deploy, including every push since then.
case "${VERCEL_GIT_COMMIT_REF:-}" in
  master) ;;
  '') exit 1 ;;
  *) exit 0 ;;
esac
base=${VERCEL_GIT_PREVIOUS_SHA:-}
case "$base" in
  ''|*[!0-9a-fA-F]*) exit 1 ;;
esac
# Missing shallow history, first deploy or a manual rebuild must stay buildable.
git cat-file -e "$base^{commit}" 2>/dev/null || exit 1
[ "$(git rev-parse HEAD)" != "$(git rev-parse "$base")" ] || exit 1
# This installer is copied to public/ by tools/build.js.
git diff --quiet "$base" HEAD -- server/vault/cloud_shell.py || exit 1
git diff --quiet "$base" HEAD -- . \
  ':!mobile/' ':!docs/' ':!tests/' ':!test.js' ':!test_rules.js' ':!playwright.config.js' \
  ':!AGENTS.md' ':!DEVELOPMENT.md' ':!README.md' ':!.github/workflows/' \
  ':!server/vault/' ':!render.yaml' || exit 1
exit 0
