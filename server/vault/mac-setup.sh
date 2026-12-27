#!/bin/bash
# Install as the logged-in Mac user. No root access or inbound ports.
set -euo pipefail
umask 077
[[ $(uname -s) == Darwin && $EUID != 0 ]] || { echo 'Run in Terminal on your Mac without sudo.'; exit 1; }
cd "$(dirname "$0")/../.."
base="$HOME/Library/Application Support/VaultRush"
agents="$HOME/Library/LaunchAgents"
domain="gui/$UID"
mkdir -p "$base" "$agents"
stop_agent() {
  launchctl bootout "$domain/com.krankspwns.vault.$1" 2>/dev/null || true
}
if [[ ${1:-} == --stop ]]; then
  for name in tunnel game; do
    stop_agent "$name"
    rm -f "$agents/com.krankspwns.vault.$name.plist"
  done
  exit 0
fi
host=${1:-}
if [[ -z $host ]]; then read -rp 'Permanent Cloudflare hostname (e.g. vault.example.com): ' host; fi
node -e 'if(!require("./server/vault/mac-host").valid(process.argv[1])||parseInt(process.versions.node)<22)throw Error("Use Node 22+ and a permanent hostname")' "$host"
if ! command -v cloudflared >/dev/null; then
  command -v brew >/dev/null || { echo 'Install cloudflared with Homebrew first.'; exit 1; }
  brew install cloudflared
fi
# Archive a dedicated copy. Do not run from macOS-protected Documents.
rev=$(git rev-parse HEAD)
release="$base/$rev"
if [[ ! -f "$release/ready" ]]; then
  mkdir -p "$release"
  git archive "$rev" server/vault lib/vault.js lib/vault-input.js public/vault/map.js public/vault/simulation.js | tar -xf - -C "$release"
  npm ci --prefix "$release/server/vault" --omit=dev --ignore-scripts --no-audit --no-fund
  node -e 'require(process.argv[1])' "$release/server/vault/index.js"
  touch "$release/ready"
fi
cred="$base/tunnel.json"
if [[ ! -e "$HOME/.cloudflared/cert.pem" ]]; then cloudflared tunnel login; fi
if [[ ! -f "$cred" ]]; then
  cloudflared tunnel --credentials-file "$cred" create vault-rush-studio
fi
id=$(node -p 'require(process.argv[1]).TunnelID' "$cred")
[[ "$id" =~ ^[0-9a-f-]{36}$ ]] || exit 1
if [[ ! -e "$base/route" || $(cat "$base/route") != "$host" ]]; then
  cloudflared tunnel route dns "$id" "$host"
  echo "$host" >"$base/route"
fi
node - "$cred" "$id" "$host" >"$base/tunnel.yml" <<'JS'
const [file,id,host]=process.argv.slice(2);
console.log('tunnel: '+id+'\ncredentials-file: '+JSON.stringify(file)+'\ningress:\n  - hostname: '+host+'\n    service: http://127.0.0.1:18761\n  - service: http_status:404');
JS
start_agent() {
  local name=$1
  shift
  local label="com.krankspwns.vault.$name"
  local file="$agents/$label.plist"
  node - "$label" "$base" "$host" "$rev" "$@" >"$base/job.json" <<'JS'
const [Label,base,host,commit,...ProgramArguments]=process.argv.slice(2);
const EnvironmentVariables=Label.endsWith('.game')?{
  VAULT_PORT:'18761',VAULT_MAC_HOST:host,VAULT_ORIGINS:'https://krankspwns.vercel.app',RENDER_GIT_COMMIT:commit
}:{};
console.log(JSON.stringify({Label,ProgramArguments,EnvironmentVariables,RunAtLoad:true,KeepAlive:true,
  ThrottleInterval:10,StandardErrorPath:base+'/'+Label+'.log'}));
JS
  plutil -convert xml1 -o "$file" "$base/job.json"
  stop_agent "$name"
  launchctl bootstrap "$domain" "$file"
}
stop_agent tunnel
start_agent game /usr/bin/caffeinate -i "$(command -v node)" "$release/server/vault/index.js"
# Do not expose another local process if startup fails or the port is taken.
node - "$rev" <<'JS'
const {setTimeout:wait}=require('node:timers/promises');
(async()=>{
  for(let i=0;i<30;i++){
    try{
      const r=await fetch('http://127.0.0.1:18761/health',{redirect:'error',signal:AbortSignal.timeout(1000)});
      const local=await r.json();
      if(local.instance&&local.commit===process.argv[2]&&local.ok)return;
    }catch{}
    await wait(500);
  }
  throw Error('Mac service did not start. Check the VaultRush logs and port 18761.');
})();
JS
start_agent tunnel "$(command -v cloudflared)" tunnel --config "$base/tunnel.yml" --no-autoupdate run "$id"
node "$release/server/vault/mac-check.js" "$host" "$rev"
