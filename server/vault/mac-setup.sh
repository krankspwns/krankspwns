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
tailscale_cli() {
  if command -v tailscale >/dev/null; then tailscale "$@"
  elif [[ -x /Applications/Tailscale.app/Contents/MacOS/Tailscale ]]; then
    /Applications/Tailscale.app/Contents/MacOS/Tailscale "$@"
  else
    echo 'Install Tailscale from https://tailscale.com/download/mac, sign in and rerun setup.' >&2
    return 1
  fi
}
check_routes() {
  tailscale_cli serve status --json | node -e '
    const config=JSON.parse(require("fs").readFileSync(0,"utf8"))||{};
    const routes=Object.entries(config.Web||{}).filter(([key])=>key.endsWith(":443"));
    if(!routes.length&&!config.TCP?.["443"])process.exit(0);
    const handlers=routes[0]?.[1]?.Handlers||{};
    if(routes.length!==1||routes[0][0]!==process.argv[1]+":443"||
       Object.keys(handlers).length!==1||handlers["/"]?.Proxy?.replace(/\/$/,"")!=="http://127.0.0.1:18761"||
       !config.AllowFunnel?.[routes[0][0]])throw Error("Existing Tailscale service on 443. Leaving it unchanged.");
  ' "$1"
}
if [[ -f "$base/funnel" && ${1:-} != --tailscale ]]; then
  [[ ${1:-} == --stop ]] || { echo "Stop the current Funnel with --stop before switching providers."; exit 1; }
  saved=$(cat "$base/funnel")
  check_routes "$saved"
  tailscale_cli funnel --https=443 off
  rm "$base/funnel"
fi
if [[ ${1:-} == --stop ]]; then
  for name in tunnel game; do
    stop_agent "$name"
    rm -f "$agents/com.krankspwns.vault.$name.plist"
  done
  exit 0
fi
host=${1:-}
mode=cloudflare
if [[ $host == --tailscale ]]; then
  mode=tailscale
  host=$(tailscale_cli status --json | node -e '
    const s=JSON.parse(require("fs").readFileSync(0,"utf8"));
    const name=s.Self?.DNSName?.replace(/\.$/,"").toLowerCase();
    if(s.BackendState!=="Running"||!name?.endsWith(".ts.net"))throw Error("Connect Tailscale and enable MagicDNS first.");
    console.log(name);
  ')
  check_routes "$host"
fi
if [[ -z $host ]]; then read -rp 'Permanent Cloudflare hostname (e.g. vault.example.com): ' host; fi
node -e 'if(!require("./server/vault/mac-host").valid(process.argv[1])||parseInt(process.versions.node)<22)throw Error("Use Node 22+ and a permanent hostname")' "$host"
if [[ $mode == cloudflare ]] && ! command -v cloudflared >/dev/null; then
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
if [[ $mode == cloudflare ]]; then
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
fi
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
if [[ $mode == tailscale ]]; then
  rm -f "$agents/com.krankspwns.vault.tunnel.plist"
  tailscale_cli funnel --bg --https=443 http://127.0.0.1:18761
  echo "$host" >"$base/funnel"
else
  start_agent tunnel "$(command -v cloudflared)" tunnel --config "$base/tunnel.yml" --no-autoupdate run "$id"
fi
node "$release/server/vault/mac-check.js" "$host" "$rev"
