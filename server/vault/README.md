# Vault Rush on a Mac Studio with Render backup

The public website, accounts, lobby and checkpoints stay on Vercel. Only the authoritative simulation and live game sockets move to the Mac. Render stays eligible as the backup. Keep the Render deployment workflow and existing Vercel signing key and server URL. The Mac uses the public verification key and signatures scoped to its exact HTTPS origin.

## Mac setup without a purchased domain

Install [Tailscale for macOS](https://tailscale.com/download/mac), connect your account and enable MagicDNS. Use a plan appropriate for your use. Funnel is public, has bandwidth limits and requires HTTPS certificates and Funnel permission. The Mac name and tailnet DNS name become public. Choose a non-personal machine name before setup. Players need no Tailscale account.

From the repository root on the Mac with Node 22+, npm and Git, run `bash server/vault/mac-setup.sh --tailscale`. Follow any Tailscale authorization link in Terminal. The installer discovers the ts.net hostname, selects a free Funnel port from 443, 8443 and 10000, starts the game LaunchAgent and publishes the loopback service through background Funnel. Keep Tailscale connected. No Cloudflare setup is used in this mode.

Wait for **Verified Mac HTTPS and WebSocket** and use the complete printed address including any port for activation below. To update, rerun the same command after pulling master between matches. To stop, use `bash server/vault/mac-setup.sh --stop` while connected. This disables the game Funnel and unloads the game LaunchAgent.

## Add Cloudflare alongside a working Tailscale Funnel

First check eligibility and renewal costs at your domain provider. For a free DNSHE registration, select the requested name only if available for zero cost and the applicable terms permit your game. Add the registered domain itself as a zone in Cloudflare Free. Preserve any existing records, delegate the zone to the exact nameservers assigned by Cloudflare and wait for Active status.

On the Mac, run this from the updated repository root, replacing the example with your game hostname.

```sh
bash server/vault/mac-setup.sh --cloudflare vault.example.com
```

This uses separate Cloudflare LaunchAgents and credentials, a named tunnel and a second Vault Rush process on loopback port 18763. Approve the correct zone in the Cloudflare login window. No router changes are needed. Only the game hostname is routed. Keep the public site on Vercel. Wait for the HTTPS and WebSocket check to succeed before following the activation instructions below. The original game on 18761 and Tailscale Funnel remain available until explicitly retired. Keep both through testing.

For manual updates, rerun the same command with automatic checks disabled. To roll back after activation, restore the previous Tailscale address with mac-host.js, publish both routing files and verify the restored endpoint. Then use `bash server/vault/mac-setup.sh --stop-cloudflare` to unload just the parallel Cloudflare services. This retains DNS and credentials. The ordinary `--stop` command affects the original installation only.

## Keep the Cloudflare Mac server current

After the parallel Cloudflare setup above, run once between matches in a logged-in Mac Terminal with Node 22+, Git and npm. The first upgrade replaces a legacy server that cannot report active rooms. Use a trusted checkout of krankspwns/krankspwns.

```sh
cd ~/Documents/krankspwns &&
git fetch origin master &&
git show FETCH_HEAD:server/vault/mac-update.js | node - install
```

This installs the server from the public master branch and verifies that the local game and Cloudflare report the same instance and commit. It leaves working files, the current branch, DNS, credentials, tunnel and Tailscale alone. Anyone able to change the server code on master can run code as this Mac user. Protect master and review server changes.

While logged in, launchd checks master at login and every two minutes. The updater downloads only the game runtime files at a single commit, skips identical releases, installs locked dependencies with npm scripts disabled and validates the staged module. New rooms can use Render while current matches finish. If startup fails, the previous game agent is restored. Checks resume after sleep. Unrelated pushes leave the game commit unchanged. Rerun installation to refresh the updater itself or after changing Node installation paths.

```sh
# Inspect recent checks and the public server
cd "$HOME/Library/Application Support/VaultRush/cloudflare"
tail -20 updates.log
curl -fsS https://vault.krankspwns.cc.cd/health

# Disable checks only, leaving the game and tunnel running
node mac-update.js stop
```

## Alternative Cloudflare setup from Mac Terminal

Use a logged-in non-admin shell, Node 22 or newer, npm, Git and Homebrew or an existing cloudflared installation. Choose an unused hostname on a domain you control in Cloudflare DNS. A temporary Quick Tunnel URL is unsuitable. No router port forwarding is needed. The installer creates a named Cloudflare tunnel and DNS route and may open your browser for Cloudflare authorization. It installs cloudflared via Homebrew if missing. Keep the certificate and tunnel credentials on the Mac.

```sh
cd ~/Documents/krankspwns
git switch master && git pull --ff-only origin master && bash server/vault/mac-setup.sh
```

Enter the hostname only when prompted. Wait for **Verified Mac HTTPS and WebSocket**. This compares a per-process identifier and Git revision with the local service and checks that the public socket rejects an invalid ticket. If DNS or TLS is still propagating, rerun the check with the same checkout.

```sh
node server/vault/mac-check.js vault.example.com "$(git rev-parse HEAD)"
```

The two user LaunchAgents restart after a crash and at login. They stop on logout. The Mac must stay powered, connected and logged in. Locking the screen is fine. The service prevents idle system sleep and listens only on 127.0.0.1 port 18761. Releases, tunnel configuration and logs live under `~/Library/Application Support/VaultRush`. Rerun the installation after pulling game server updates between matches. Render continues to deploy from master automatically.

## Activate or roll back

Only after verification, run `node server/vault/mac-host.js vault.example.com` with the real hostname from the repository root. Review and publish both lib/vault-primary.json and vercel.json on master. This pins the hostname and permits its specific WebSocket origin alongside Render. Check https://krankspwns.vercel.app/api/vault?health=1 for authenticated true and server mac. Confirm a new match uses the Mac in the browser Network tab. Test a second seat. Existing Render runs stay there until completion.

An unavailable, incompatible or full Mac sends new runs to Render. A failed Mac sync moves the room from its last saved checkpoint to Render, with HTTP recovery if Render is waking. Some recent actions can be lost. If neither node can allocate a new match, the lobby remains open. Cloudflare and home internet availability affect connection quality.

For rollback use `node server/vault/mac-host.js --disable` and publish the same two files. Then run `bash server/vault/mac-setup.sh --stop` on the Mac to unload and remove its LaunchAgents. The DNS route, tunnel and local files are retained. Remove the route and tunnel in Cloudflare if retiring this host.

### Compare the live servers

From the repository root on the Mac, run this with Node 22 or newer.

```sh
git fetch origin master &&
git show FETCH_HEAD:tools/vault-peer-check.cjs | node -
```

This also works from a developer checkout with server dependencies installed. It needs no signing key and never drains matchmaking. Each server allows one temporary pair on `/benchmark` every 30 seconds. The first socket receives a random pairing token. Only the partner holding that token can join. Both seats use the regular simulation and wire encoder, with movement only. They close together on disconnect, server update or after 20 seconds. They never join a real room, claim a production seat or persist scores.

The command measures WebSocket RTT and the time between sending an input and decoding its sequence on the other socket. It excludes rendering and touch delay. Jitter is mean absolute change between consecutive observations per direction. Run from the same network for before/after comparisons.

Run `node server/vault/benchmark.js` after installing server dependencies to compare full snapshots and negotiated updates locally. This measures JSON payload bytes and verifies reconstructed frames. It excludes TLS, tunnel overhead, voice and HTTP.

# Vault Rush on Render Free

[Deploy the Render blueprint](https://render.com/deploy?repo=https://github.com/krankspwns/krankspwns) once, or select **New → Blueprint** on Render and connect the repository on master. Check that the proposed service is a single **Free** Node web service in **Singapore** without additional resources before applying it. If Free is unavailable, stop. Avoid duplicating an existing service. The service needs repository-root access because it imports the same simulation and input validation used on Vercel.

1. Wait for Live and open `https://YOUR-SERVICE.onrender.com/health`. Expect `{"ok":true,"protocol":1}`. Render assigns the final hostname.
2. Run `node server/vault/allow-host.js YOUR-SERVICE.onrender.com` from the repo root. Verify the exact HTTPS and WSS entries in vercel.json. Deploy that change before activation.
3. In Vercel project **row-of-reckoning**, set production VAULT_SERVER_URL to the verified HTTPS origin. For krankspwns-vault-rush.onrender.com, production uses a sensitive VAULT_SIGNING_KEY (base64 Ed25519 PKCS8 DER) matching the public SPKI key in server/vault/index.js. That host rejects bearer authentication. Other deployments use matching sensitive VAULT_SERVER_SECRET values on both hosts. Never put the key in source, chat or client code. Redeploy, check /api/vault?health=1 on Vercel for a successful signed probe, then test a new room as described below.
4. Check Render usage and free limits. An idle service can sleep. Opening Vault Rush checks /api/vault?health=1. The lobby refreshes every 30 seconds while visible and retries failed checks every five seconds. After 90 seconds it offers manual retry and keeps checking every 15 seconds. Start requires a signed probe with matching protocol and map. The gateway then requires successful allocation for that roster before saving the match. Failed starts leave the room open.

Render supplies PORT and RENDER=true. The process listens publicly on that port only in Render mode. Render handles TLS. No VM installer or Oracle credentials are required.

# Vault Rush on OCI Singapore

The static game, lobby, sign-in, invitations, voice signalling, durable checkpoints and final scores stay on Vercel. Only active runs use the Node WebSocket service. Current realtime rooms simulate and broadcast at 60 Hz. Congested sockets fall back to 30 Hz independently. Original HTTP rooms retain 20 ms simulation steps. Melee misses can use up to 90 ms of server position history based on socket RTT. Current shields and invulnerability still apply. Each browser gets a one-use 12-second ticket through the existing authenticated API. The VM needs no database, payment or Google credentials.

## Free Tier preflight

1. Use a Free Tier tenancy with Singapore as its **home region**. Check the console's current Always Free allowances, usage and capacity. Trial credit does not establish Always Free eligibility. Do not upgrade, select a paid alternative or continue if there is a charge or uncertainty.
2. In Compute, choose a fresh Ubuntu 24.04 ARM VM on an **Always Free eligible** VM.Standard.A1.Flex shape. Start with one OCPU and 4 GB RAM if they fit the remaining allowance. Check the boot disk (default size, balanced), IPv4 and transfer allowances too. Skip extra disks, backups and load balancers. Review the cost estimate before creating. Capacity may be unavailable and idle instances may be reclaimed.
3. Use a public subnet with an internet gateway, a public IPv4 and your SSH public key. Keep the private key local. Allow TCP 22 only from your current IP /32, TCP 80 and 443 from the internet. Check default security lists too. Keep 8080 private. Point a DNS A record for your server hostname to its IP. For testing without a domain, a name like vault-203-0-113-42.sslip.io can resolve the embedded IP via a third party. Substitute the actual address. Confirm DNS and public certificate issuance before use.

## Cloud Shell option for a new, empty tenancy

Open Oracle Cloud Shell with public network access in Singapore. Run `python3 server/vault/cloud_shell.py YOUR_CLOUD_ACCOUNT_NAME` from a checkout, or download the script from a reviewed commit. It checks the tenancy, region and existing compute/storage, fetches SHA-256 pinned server files and proposes the resources before writing to OCI. Only type FREE after independently verifying Always Free coverage. It cannot determine billing eligibility or guarantee capacity. The script uses checkip.amazonaws.com to restrict SSH to the shell's source IPv4, and sslip.io for the public hostname.

The script creates a VCN, gateway, route table, firewall rules, subnet and a single A1 VM. Keys and tracked resource IDs remain under `~/.vault-rush-sg` in Cloud Shell. Re-run from the same shell to resume on failure. A changed Cloud Shell egress IP may require updating the SSH /32. If provisioning fails, check for partial resources before retrying. If abandoning the setup, review the vault-rush-sg resources in Oracle and remove unused ones, including any boot volume. After a successful HTTPS check, proceed directly to Connect and roll back below. Keep secrets out of chat.

## Manual install

Build the small bundle from the repository root, replacing VM_IP with your VM address. The bundle contains no credentials.

```sh
git archive -o vault-rush.tar.gz HEAD server/vault lib/vault.js lib/vault-input.js public/vault/map.js public/vault/simulation.js
scp -i ~/.ssh/oci vault-rush.tar.gz ubuntu@VM_IP:
ssh -i ~/.ssh/oci ubuntu@VM_IP
mkdir -p ~/vault && tar -xzf vault-rush.tar.gz -C ~/vault
cd ~/vault
sudo bash server/vault/install.sh HOSTNAME
```

The installer targets a dedicated Ubuntu 24.04 VM. It installs Node 24, Caddy, firewall rules and a restricted systemd service. It generates a root-only shared key. Verify `https://HOSTNAME/health` externally for HTTP 200 and protocol 1. Inspect failures with `sudo journalctl -u vault-rush -u caddy -n 60`.

## Connect and roll back

1. Run `node server/vault/allow-host.js HOSTNAME` in the repository. Review the single exact WSS destination added to vercel.json. Commit and deploy it. Check the hostname again if the VM address changes.
2. In Vercel project **row-of-reckoning** add production VAULT_SERVER_URL set to https://HOSTNAME and sensitive VAULT_SERVER_SECRET using the matching value from `sudo cat /etc/vault-rush.env` in a private SSH terminal. Do not paste it in chat or source control. Redeploy. For a different frontend origin, update VAULT_ORIGINS in that file (comma-separated exact HTTPS origins) and restart vault-rush.
3. Start a new room with two browsers. Verify /play returns 101, game frames arrive continuously, movement works in both directions and the results return to the lobby. Check Oracle usage during tests. The 12-room limit is a safety cap, not a tested capacity.
4. Removing VAULT_SERVER_URL blocks all new runs. A failed server sync switches the current match back to HTTP from the last saved checkpoint. Recent moves may be lost. A socket-only disconnect uses HTTP updates and retries the socket. Keep the server running until active matches finish when possible.

Local verification from repository root uses `npm ci && npm ci --prefix server/vault && node server/vault/test.js`. Start manually with VAULT_SERVER_SECRET (random, at least 32 characters), VAULT_ORIGINS and optionally VAULT_PORT (default 8080) using `node server/vault/index.js`. Loopback HTTP is accepted for local tests only. For local play run tools/serve.js with VAULT_SERVER_URL=http://127.0.0.1:8080 and the same VAULT_SERVER_SECRET.

## Run the retries on a Mac Studio instead

Stop other retry processes before switching machines. The process lock is local to each computer. Wait for any in-flight launch to finish. This option expects an existing Vault Rush VCN and subnet from the Cloud Shell installer, with no VM yet. It verifies their names and configuration before using them. No SSH private key transfer is needed.

Download [mac.py](https://krankspwns.vercel.app/mac.py) on the Mac and run `python3 ~/Downloads/mac.py` in Terminal with a current Python 3 installation. Enter the cloud account name and use Oracle's browser sign-in. If OCI CLI is missing the launcher offers to install it in a local Python virtual environment. The temporary profile is separate from the normal Oracle configuration. The Mac generates its own SSH key. MOVE changes the allowed SSH /32 from Cloud Shell to your current public IP.

Keep Terminal open and the Mac connected. Safari can close after sign-in. The launcher runs caffeinate to prevent idle system sleep during setup. Ctrl+C during the countdown stops retries. It refreshes the temporary Oracle session while allowed. If Oracle requires a new sign-in, run the same command to resume. See below for pricing checks and retry intervals.

## Background retries from a phone

Upload [bg.py](https://krankspwns.vercel.app/bg.py) to the same Singapore Cloud Shell home. If a foreground retry is already waiting, stop it with Ctrl+C during its countdown. Avoid interrupting an in-flight launch. Run `python3 bg.py YOUR_CLOUD_ACCOUNT_NAME bg`. Confirm only after checking the Always Free coverage described below. Wait for **Background started** before closing Safari. All interactive prompts happen before detaching.

- `python3 bg.py status` checks the worker lock and shows recent log lines. The final HTTPS URL appears here after successful installation.
- `python3 bg.py stop` requests a stop before the next launch. A request already submitted or an installation in progress may finish. This does not terminate any VM.
- The detached worker runs only while the Oracle Cloud Shell environment and credentials remain active. Closing Safari can disconnect the terminal. Oracle can reclaim or time out the environment independently. If status says the worker has stopped, check the log before rerunning the same start command to resume. Do not share the entire log or any credentials.

## Automatic capacity retries in Singapore

Download [retry.py](https://krankspwns.vercel.app/retry.py) and upload it into the same Oracle Cloud Shell home. Run `python3 retry.py YOUR_CLOUD_ACCOUNT_NAME auto`. Confirm both shapes and the 50 GB boot disk, public IPv4 and transfer are covered by your Always Free allowance before typing FREE. Account tier and available quota alone do not prove pricing.

Auto mode requests one VM at a time. It starts with A1 (1 OCPU, 4 GB) and alternates with AMD Micro (1 GB). Capacity failures wait 5, 10, 20 and then 30 minutes between attempts. A launch rate limit waits at least 20 minutes. Other failures stop the loop. Once Oracle accepts one launch the installer saves its ID, stops retries and proceeds to provisioning and installation. The program never upgrades the account.

Run a single copy in Cloud Shell. Ctrl+C stops foreground mode. The process cannot run while the shell is shut down. Rerun the same command to resume after a session ends. State, the next shape and the retry deadline are saved under `~/.vault-rush-sg`. Do not delete this directory or run an older installer in parallel. If a launch reply is lost the script checks a unique VM tag and refuses another launch if the result is ambiguous. Check Compute → Instances before doing anything else. A VM that already exists can be reinstalled via the REINSTALL prompt without another launch.

## Single attempts

An out-of-capacity response means the launch did not succeed. Keep the Cloud Shell home directory and its saved network IDs. Use the updated [sg.py download](https://krankspwns.vercel.app/sg.py) in the same Cloud Shell. Run `python3 sg.py YOUR_CLOUD_ACCOUNT_NAME micro` to request a single fixed AMD VM.Standard.E2.1.Micro (1 GB RAM), or omit `micro` to retry A1 later. The Micro option is for small playtests. Check Always Free eligibility and the remaining allowances for the selected shape, boot disk, IPv4 and transfer before typing FREE. If the Cloud Shell address changed, MOVE replaces only the SSH source /32 on the saved standard firewall. Single-attempt modes never switch shapes.

Test with `python3 -B server/vault/test_cloud_shell.py` using mock OCI responses.

The Vault Rush health workflow checks Render and the signed Vercel gateway on a five-minute schedule without creating a match. Disable it in GitHub Actions to let the service sleep. A continuously active service uses up to 744 instance hours in a 31-day month, shared against the Render workspace allowance. Check remaining hours before adding another free service. GitHub can delay or skip scheduled jobs and can disable schedules after 60 days of repository inactivity. This provides best-effort monitoring only.

## Automatic deployments

Every push to master runs **Vault Rush deploy**. Render's native On Commit trigger gets 45 seconds to publish the push. The workflow compares the running server's /health commit with the GitHub SHA. If they differ, the backup hook requests the latest master build, then checks the running revision and the signed Vercel gateway. A newer push cancels the previous check. Rerun only the latest revision.

For the backup, copy the **Deploy Hook** from the Singapore service's Build & Deploy settings into the repository Actions secret named RENDER_DEPLOY_HOOK. Use the complete URL and keep it private. After adding or rotating the secret, verify the next push to master. Confirm Render records a hook deployment for that commit and both workflow checks pass. Rerunning a commit that is already live skips the hook and cannot validate the secret. No Render account API key is required. If native delivery is reliable again, remove the secret to disable the backup. A slow native build can overlap the backup.

## Optional direct latency test on the Mac

In a checkout with Node 22+ and the installed Mac game running, use
`bash server/vault/mac-direct.sh`. Open the printed Same Wi-Fi link on a
phone connected to your home network. Keep the link private. Tap Start test.
This measures the time from sending a move on one socket until the other
socket decodes the update. It excludes display and touch latency.

For a separate internet trial, first confirm your router has a public IPv4
matching your home connection. Run `bash server/vault/mac-direct.sh --internet`
to get the public address from api.ipify.org and print both test links.
Only if you choose to allow temporary external access, forward TCP 18762 to
the LAN address in the first link on the same port. Use the second link on
mobile data with Wi-Fi off. No other ports, DMZ, login or firewall shutdown
are needed. Never forward the production control port 18761.

This disposable HTTP/WS test uses no account data, TLS, live game rooms or
production keys. It is for synthetic measurements only. The listener allows up to four trials
and stops after ten minutes or immediately
on Ctrl+C. Remove any forwarding rule manually when done. A mobile run uses
a different network from the Singapore data center comparison.
