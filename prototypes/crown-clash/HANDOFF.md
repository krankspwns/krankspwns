# Crown Clash • Mac verification 001

Status CLOSED for 001. See Reports/001. No performance review requested. Use a clean separate clone of prototypes/unity6-crown. Run first when Vault is idle, then close the app before Last Train. The shared launcher holds the same lock through player exit. Do not start another build or benchmark during a run.

With Node 22.18+ and licensed Unity 6000.0.62f1 with Mac support, from repository root run

```sh
npm ci --ignore-scripts --no-audit --no-fund
node test_rules.js
bash prototypes/shared-unity/play.sh crown-clash
```

Verify the four rendered avatars, head and arm motion, outfits, readable card names and selection, two swaps, auto arrangement, lock, four predictions, four reveals, penalty totals, shared wins and replay. Capture hand, reveal and standings. Confirm no other hand appears before its reveal. This is a single-player practice table with three bots, default multiplier and no late penalty, account rewards, room, voice or attack cinematics.

Record tested SHA, Unity version, pass/fail, issues and screenshots under prototypes/crown-clash/Reports/001 on this branch only. Include build errors if blocked. Keep BenchRuns, caches, player binaries, full logs and credentials out of Git. Skip if already reported. Do not edit the shared roster or any other checkout.

## Phase 7C · Mac verification

See [small-screen captures and room checks](Reports/Phase7C/README.md). This branch includes the matching shared CardArt sizing change. Keep covering the seven targets with both touch and mouse tests. Store, gifts and public routing remain outside this local test.

## Legacy visual review · 1 January 2027

See [paired captures and test scope](Reports/Visual8/README.md). Keep the shared interface and import settings with this branch. Review the remaining native screens before declaring full visual parity.

## Second landscape pass

[Paired screenshots and measured changes](Reports/Visual9/README.md) cover the English landscape screens. Preserve native fallbacks and test on physical phones before sign-off.

## Control review

[Button-level coverage and screenshots](Reports/Controls10/README.md) describe the new landscape screens. Preserve this branch’s shared runtime and control artwork together. Verify physical touch, translated views and untested actions before release.

## Landscape gameplay review

[Matched captures and remaining gaps](Reports/Visual11/README.md) cover 11 room checkpoints. Keep the full controls fallback accessible. Visual approval is pending.
