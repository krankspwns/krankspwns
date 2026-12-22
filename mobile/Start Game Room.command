#!/bin/bash
set -e
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! command -v npm >/dev/null || ! node -e '
  const [major, minor] = process.versions.node.split(".").map(Number);
  process.exit((major === 22 && minor >= 13) || (major === 24 && minor >= 3) || major >= 26 ? 0 : 1);
'; then
  echo "Install Node.js 24 LTS (24.3 or newer) from https://nodejs.org/ and reopen this launcher."
  exit 1
fi
if [[ ! -x node_modules/.bin/expo || ! -f node_modules/.installed-lock ]] || ! cmp -s package-lock.json node_modules/.installed-lock; then
  npm ci --no-fund --no-audit
  cp package-lock.json node_modules/.installed-lock
fi
echo "The Game Room mobile $(node -p 'require("./app.json").expo.version')"
echo "Connect your phone to this Mac's Wi-Fi. Scan the Expo QR with your iPhone Camera."
echo "Leave this window open while playing. Press Control-C to stop."
exec npm start -- "$@"
