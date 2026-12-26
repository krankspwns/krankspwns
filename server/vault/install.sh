#!/usr/bin/env bash
# For a fresh, dedicated Ubuntu 24.04 VM only. Does not create cloud resources.
set -euo pipefail
cd "$(dirname "$0")/../.."
host=${1:-}
[[ $EUID == 0 && "$host" =~ ^[a-z0-9][a-z0-9.-]+\.[a-z]+$ ]] || { echo 'Usage: sudo bash server/vault/install.sh server.example.com'; exit 1; }
. /etc/os-release
[[ $ID == ubuntu && $VERSION_ID == 24.04 ]] || { echo 'Expected Ubuntu 24.04'; exit 1; }
case "$(uname -m)" in aarch64) arch=arm64;; x86_64) arch=x64;; *) exit 1;; esac
if [[ -f /etc/caddy/Caddyfile ]] && ! grep -qx '# Vault Rush' /etc/caddy/Caddyfile; then
  echo 'Existing Caddy configuration found. Use a fresh VM.'; exit 1
fi
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends curl ca-certificates xz-utils openssl caddy iptables-persistent
base=/opt/vault-rush
install -d -m 755 "$base"/{server/vault,lib,public/vault,runtime}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
(
  cd "$tmp"
  dist=https://nodejs.org/dist/latest-v24.x
  curl -fsSLO "$dist/SHASUMS256.txt"
  file=$(awk -v suffix="linux-$arch.tar.xz" 'index($2,suffix){print $2}' SHASUMS256.txt)
  [[ "$file" =~ ^node-v24\.[0-9]+\.[0-9]+-linux-(arm64|x64)\.tar\.xz$ ]]
  curl -fsSLO "$dist/$file"
  sha256sum -c --ignore-missing SHASUMS256.txt
  tar -xJf "$file" --strip-components=1 -C "$base/runtime"
)
install -m 644 server/vault/{index.js,package.json,package-lock.json} "$base/server/vault/"
install -m 644 lib/{vault.js,vault-input.js} "$base/lib/"
install -m 644 public/vault/{map,simulation}.js "$base/public/vault/"
export PATH="$base/runtime/bin:$PATH"
npm ci --prefix "$base/server/vault" --omit=dev --ignore-scripts --no-audit --no-fund
if [[ ! -e /etc/vault-rush.env ]]; then
  (umask 077; printf 'VAULT_SERVER_SECRET=%s\nVAULT_ORIGINS=https://krankspwns.vercel.app\n' "$(openssl rand -hex 32)" >/etc/vault-rush.env)
fi
cat >/etc/systemd/system/vault-rush.service <<'UNIT'
[Unit]
Description=Vault Rush game server
After=network.target
[Service]
DynamicUser=yes
EnvironmentFile=/etc/vault-rush.env
WorkingDirectory=/opt/vault-rush
ExecStart=/opt/vault-rush/runtime/bin/node server/vault/index.js
Restart=on-failure
RestartSec=3
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
MemoryMax=512M
[Install]
WantedBy=multi-user.target
UNIT
cat >/etc/caddy/Caddyfile <<CADDY
# Vault Rush
$host {
  reverse_proxy 127.0.0.1:8080
}
CADDY
caddy validate --config /etc/caddy/Caddyfile
# Preserve OCI's other firewall rules, in particular its iSCSI restrictions.
for port in 80 443; do
  iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || iptables -I INPUT -p tcp --dport "$port" -j ACCEPT
done
netfilter-persistent save
systemctl daemon-reload
systemctl enable vault-rush caddy
systemctl restart vault-rush caddy
curl -fsS --retry 8 --retry-connrefused http://127.0.0.1:8080/health
echo
echo "Verify https://$host/health from outside the VM before connecting Vercel."
