# Last Train • Mac verification 001

Status CLOSED for 001. See Reports/001. No performance review requested. Use a clean separate clone of prototypes/unity6-train. Wait for an idle Mac after Vault and Crown Clash. Run one Unity job at a time. The launcher holds the shared lock until the app closes.

With Node 22.18+ and licensed Unity 6000.0.62f1 with Mac support, from repository root run

```sh
npm ci --ignore-scripts --no-audit --no-fund
bash prototypes/shared-unity/play.sh last-train
```

Play as Inspector against five bots. Check all six avatars and their labels, a cabin inspection, hideable private card, focus loss, morning, suspicion or pass, scrollable statements, voting, elimination, win reveal and replay. Capture public views with the private card closed. Verify that only the local card shows a living traveller's alignment and that replay clears prior reports. The existing sequential rules run on demand with a fixed role mix. This first practice table excludes simultaneous corridor movement, real-time timers, online rooms, voice and finished environment art.

Record tested SHA, Unity version, pass/fail, issues and screenshots in prototypes/last-train/Reports/001 on this branch only. Include build errors if blocked. Keep BenchRuns, caches, player binaries, full logs and credentials out of Git. Skip if already reported. Do not edit the shared roster or any other checkout.

## Phase 7D · Mac verification

[Boarding, timed speech, patrol and test coverage](Reports/Phase7D/README.md). Use this branch's shared-unity/build-client.sh to include the Apple audio bridge and the matching loopback fixture. The new timed speech feature is enabled in PARTY_VOICE builds. Keep the public role mix separate from private seat identities. No public endpoint is configured.

## Legacy visual review · 1 January 2027

See [paired captures and test scope](Reports/Visual8/README.md). Keep the shared interface and import settings with this branch. Review the remaining native screens before declaring full visual parity.

## Second landscape pass

[Paired screenshots and measured changes](Reports/Visual9/README.md) cover the English landscape screens. Preserve native fallbacks and test on physical phones before sign-off.

## Control review

[Button-level coverage and screenshots](Reports/Controls10/README.md) describe the new landscape screens. Preserve this branch’s shared runtime and control artwork together. Verify physical touch, translated views and untested actions before release.
