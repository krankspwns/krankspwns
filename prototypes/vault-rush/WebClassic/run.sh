#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
# Materialize a clean copy of the web version from this clone, without Unity assets.
if [[ ! -d game ]]; then
  tmp=$(mktemp -d ./web.XXXXXX)
  git -C ../../.. archive HEAD -- public api tools lib server src assets package.json package-lock.json > "$tmp/source.tar"
  tar -xf "$tmp/source.tar" -C "$tmp"
  rm "$tmp/source.tar"
  mv "$tmp" game
fi
if [[ "${1:-}" == "--extract" ]]; then exit 0; fi
cd game
[[ -d node_modules ]] || npm ci
npm run build
echo "http://127.0.0.1:3092/vault/guardian-replay.html?skill=titan"
PORT=3092 node tools/serve.js
