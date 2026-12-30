# Quiet Vault Rush Mac watcher

Run this setup once on the Mac as the logged-in user. This is the replacement for the local five-minute **Codex** recurring task. It does not change the Cloud review or Claude schedules. The new five-minute timer runs Python and Git, using a private local checkout at ~/VaultRushRelay. Only an eligible new job or a single recovery pass can invoke Codex CLI. CLI runs use --ephemeral with workspace-write and automatic approval review. Do not bypass protection if a command is declined.

## Mac Codex setup

Keep ~/VaultRushRelay on prototypes/unity6-vault. Never merge the watcher branch. Check for local edits or an active worker before switching. If an old verification is running, let the old task finish uploading the report before replacing it. Do not interrupt it. Use Python 3.10+, Git, the logged-in Codex CLI supporting --approve-for-me and --ephemeral, and the same environment and build prerequisites as previous runs. Ensure the shell PATH includes Node, npm, ffmpeg and .NET. Use existing authorized Git access and never copy secrets. No sudo.

From the dedicated checkout, fetch the watcher commit specified by the owner. Check the hash, inspect the files, then extract only the two Python files into a temporary folder. For example, with WATCH_SHA set to the full supplied hash in the shell, run

```bash
set -eu
cd ~/VaultRushRelay
git fetch origin refs/heads/prototypes/unity6-watcher
test "$(git rev-parse FETCH_HEAD)" = "$WATCH_SHA"
D=$(mktemp -d)
for f in watch.py test_watch.py; do
    git show "$WATCH_SHA:prototypes/vault-rush/Tools/relay/$f" > "$D/$f"
done
python3 "$D/test_watch.py"
python3 "$D/watch.py" probe
codex login status
codex exec --help | grep -E -- '--ephemeral|--approve-for-me|--sandbox'
```

If preflight passes, pause only the old Mac Codex recurring Vault Rush verification task using the Mac app automation controls. Preserve its configuration. If unable to pause it, do not install a competing watcher. Only after pausing, run in the same shell

```bash
python3 "$D/watch.py" install
launchctl print "gui/$(id -u)/com.krankspwns.vaultrelay.watch"
```

Verify that the old automation is paused and the new local LaunchAgent is registered with a 300 second interval. Check the log for the first poll, allowing time for pending real work. Confirm no new scheduled Codex thread is opened on idle polls. If installation fails, check launchctl status before restoring the old task to avoid running two schedulers.

## Operation

The LaunchAgent starts on login and polls while the Mac is awake. It watches only Classic 004 and audit 001–003 in the current development cycle. It fetches Git objects without switching the checkout, only when needed. Existing verification and publication use the same Mac relay process. No jobs are dispatched for paused, reported, reviewed, unrelated or active requests. The worker and watcher are separate processes. A running worker is allowed to finish. A completed local receipt can trigger a single packaging recovery if the first session ended early.

Local state and private logs live in ~/Library/Application Support/VaultRushRelayWatch. Never publish them. Inspect watch.err and job logs on a notification. Terminal errors require investigation, not repeated unattended model runs. Clear the attention file after resolving an issue to rearm the one-time local warning. Job markers suppress duplicate invocations. Keep login active for Unity. Do not assume the job was verified until its report is on GitHub.

To stop the watcher, wait for active verification to finish and run

```bash
python3 "$HOME/Library/Application Support/VaultRushRelayWatch/watch.py" remove
```
