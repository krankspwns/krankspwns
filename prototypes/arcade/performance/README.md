# Final six-game performance handoff

This is a separate user LaunchAgent for a logged-in Mac. It never polls with a model. It checks the arcade branch every five minutes, fetches changes into its own private clone and starts one ephemeral Codex job only after acceptance. It does not install or change Vault's watcher. It cooperates with the existing VaultRushRelayWatch mutex and defers when a known Unity process or shared launcher lock is present. Keep manual work and unrelated speed tests off the Mac during the review. No login at the Mac means no pickup until login resumes.

Use macOS with Python 3.10+, Git with existing GitHub read access over HTTPS or SSH, signed-in Codex CLI supporting ephemeral workspace-write and automatic approval review, Unity and project prerequisites. Prefer existing Git write access for reports. The connected GitHub app is a fallback only if available in the local CLI. No secrets go in the repository or plist.

Run once from the directory containing the downloaded watch.py or this directory in a trusted checkout.

```sh
python3 watch.py install
```

Install probes remote access without dispatching, checks CLI login, copies this pinned script outside the checkout and verifies launchctl registration. For local status or removal use

```sh
cd "$HOME/Library/Application Support/ArcadePerformance"
python3 watch.py probe
python3 watch.py remove
```

The agent keeps private error.log and job.log files here. A started marker prevents duplicate dispatch even after interruption. Check local and remote evidence before any manual recovery. No unattended retry of a started review. For development, run python3 -B test_watch.py here in the source tree. It uses a disposable local Git fixture, no Mac job.

## Producer contract

Only after actual native, visual and functional parity for all games and shared flows, record acceptance under prototypes/arcade/performance/acceptance/ in seven Markdown files named crown-clash.md, last-train.md, bridge.md, last-laugh.md, grand-con.md, gallery.md and shared.md. First line must be ACCEPTED. Include nonempty lines starting Native:, Visual:, Functional: and Evidence: followed by a space and actual evidence, exact tested revisions and artifact references. Commit these with no runtime changes over the verified build. Use that acceptance commit as tested_sha. Freeze the branch for handoff.

In exactly one subsequent single-parent commit add ONLY prototypes/arcade/performance/request.json with this schema replacing the placeholder. Do not create this file during development.

```json
{"id":"arcade-perf-001","tested_sha":"<full acceptance commit SHA>","status":"READY_FOR_PERFORMANCE","games":["crown-clash","last-train","bridge","last-laugh","grand-con","gallery"],"shared":"passed","native":"passed","visual":"passed","functional":"passed","blockers":[]}
```

The watcher only accepts a request at the current tip. An unrelated change defers it for manual investigation. Report paths under prototypes/arcade/performance/arcade-perf-001/ are pickup.json, result.json and review.md. Match id, request_sha and tested_sha and check report-only ancestry. A queued request alone never proves pickup. Require measured evidence for acceptance. Keep the queue closed after one review.
