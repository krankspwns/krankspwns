#!/bin/bash
# Run in Terminal on the Mac with the existing Vault Rush installation.
set -euo pipefail
cd "$(dirname "$0")"
base="$HOME/Library/Application Support/VaultRush"
rev=$(curl -fsS --max-time 4 http://127.0.0.1:18761/health | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).commit')
[[ "$rev" =~ ^[0-9a-f]{40}$ && -d "$base/$rev/server/vault/node_modules/ws" ]] || { echo "Start the Mac Vault Rush service first."; exit 1; }
export NODE_PATH="$base/$rev/server/vault/node_modules"
interface=$(route -n get default | awk '/interface:/{print $2;exit}')
ip=$(ipconfig getifaddr "$interface" || true)
if [[ ${1:-} == --internet ]]; then
  public=$(curl -4fsS --max-time 8 https://api.ipify.org)
  exec node direct-test.js "$ip" "$public"
fi
exec node direct-test.js "$ip"
