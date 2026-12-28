#!/bin/bash
# Install as the logged-in Mac user. No root access or inbound ports.
set -euo pipefail
umask 077
[[ $(uname -s) == Darwin && $EUID != 0 ]] || { echo 'Run in Terminal on your Mac without sudo.'; exit 1; }
cd "$(dirname "$0")/../.."
base="$HOME/Library/Application Support/VaultRush"
agents="$HOME/Library/LaunchAgents"
domain="gui/$UID"
label_root=com.krankspwns.vault
game_port=18761
tunnel_name=vault-rush-studio
# A parallel instance keeps the signed Tailscale endpoint alive during cutover.
case "${1:-}" in
  --cloudflare|--stop-cloudflare)
    base="$base/cloudflare"
    label_root="$label_root.cloudflare"
    game_port=18763
    tunnel_name=vault-rush-cloudflare
    if [[ $1 == --stop-cloudflare ]]; then
      set -- --stop
    else
      [[ $# == 2 && $2 != -* && $2 != *:* && -n $2 ]] || { echo 'Usage: --cloudflare vault.example.com'; exit 1; }
      shift
    fi
    ;;
esac
mkdir -p "$base" "$agents"
stop_agent() {
  launchctl bootout "$domain/$label_root.$1" 2>/dev/null || true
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
select_port() {
  tailscale_cli serve status --json | node server/vault/mac-funnel.js "$@"
}
if [[ -f "$base/funnel" && ${1:-} != --tailscale ]]; then
  [[ ${1:-} == --stop ]] || { echo "Stop the current Funnel with --stop before switching providers."; exit 1; }
  saved=$(cat "$base/funnel")
  port=$(select_port "${saved%%:*}" "$saved" stop)
  if [[ $port != 0 ]]; then tailscale_cli funnel --https="$port" off; fi
  rm "$base/funnel"
fi
if [[ ${1:-} == --stop ]]; then
  for name in update tunnel game; do
    stop_agent "$name"
    rm -f "$agents/$label_root.$name.plist"
  done
  exit 0
fi
if [[ -f "$agents/$label_root.update.plist" ]]; then
  echo "Automatic updates are enabled. Stop the updater before manual setup." >&2
  exit 1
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
  dns=$host
  saved=''
  if [[ -f "$base/funnel" ]]; then saved=$(cat "$base/funnel"); fi
  port=$(select_port "$dns" "$saved")
  if [[ $port != 443 ]]; then host="$dns:$port"; fi
  echo "Vault Rush will use Tailscale HTTPS port $port."
elif [[ $host == *:* ]]; then
  echo 'Cloudflare setup requires a hostname without a port.'
  exit 1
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
  cloudflared tunnel --credentials-file "$cred" create "$tunnel_name"
fi
id=$(node -p 'require(process.argv[1]).TunnelID' "$cred")
[[ "$id" =~ ^[0-9a-f-]{36}$ ]] || exit 1
if [[ ! -e "$base/route" || $(cat "$base/route") != "$host" ]]; then
  cloudflared tunnel route dns "$id" "$host"
  echo "$host" >"$base/route"
fi
node - "$cred" "$id" "$host" "$game_port" >"$base/tunnel.yml" <<'JS'
const [file,id,host,port]=process.argv.slice(2);
console.log('tunnel: '+id+'\ncredentials-file: '+JSON.stringify(file)+'\ningress:\n  - hostname: '+host+'\n    service: http://127.0.0.1:'+port+'\n  - service: http_status:404');
JS
fi
start_agent() {
  local name=$1
  shift
  local label="$label_root.$name"
  local file="$agents/$label.plist"
  node - "$label" "$base" "$host" "$rev" "$game_port" "$@" >"$base/job.json" <<'JS'
const [Label,base,host,commit,port,...ProgramArguments]=process.argv.slice(2);
const EnvironmentVariables=Label.endsWith('.game')?{
  VAULT_PORT:port,VAULT_MAC_HOST:host,VAULT_ORIGINS:'https://krankspwns.vercel.app',RENDER_GIT_COMMIT:commit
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
node - "$rev" "$game_port" <<'JS'
const {setTimeout:wait}=require('node:timers/promises');
(async()=>{
  for(let i=0;i<30;i++){
    try{
      const r=await fetch('http://127.0.0.1:'+process.argv[3]+'/health',{redirect:'error',signal:AbortSignal.timeout(1000)});
      const local=await r.json();
      if(local.instance&&local.commit===process.argv[2]&&local.ok)return;
    }catch{}
    await wait(500);
  }
  throw Error('Mac service did not start. Check the VaultRush logs and port '+process.argv[3]+'.');
})();
JS
if [[ $mode == tailscale ]]; then
  rm -f "$agents/$label_root.tunnel.plist"
  # Recheck after npm and launchd to avoid replacing a newly occupied route.
  select_port "$dns" "$host" >/dev/null
  tailscale_cli funnel --bg --https="$port" http://127.0.0.1:18761
  echo "$host" >"$base/funnel"
else
  start_agent tunnel "$(command -v cloudflared)" tunnel --config "$base/tunnel.yml" --no-autoupdate run "$id"
fi
node "$release/server/vault/mac-check.js" "$host" "$rev" "$game_port"
