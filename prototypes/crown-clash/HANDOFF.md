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

## Web card table · Mac check

Status OPEN. Results go to Reports/WebTable02. No benchmark requested.

The landscape table, locked hand, predictions, late-player banner and podium now follow the web layout (844 by 390), using art captured from it in Native/Resources/Legacy/Crown. Code: CrownTable.cs, CrownLegacy.cs, CrownPredictionTable.cs, CrownFelt.cs. Checked so far: C# compile, test.cjs, RoomTests, validate.cjs. Not checked: anything drawn in Unity. CrownInk.shader has not been compiled.

Please capture, beside the web version at the same size:
1. Lobby with 2 and 8 players, including empty chairs.
2. Arranging, locked hand, and predictions (each call picked, and skipped).
3. Every row at 3, 7 and 12 players, before, during and after the flip. Look for turned cards being clipped, hands off the cards, or overlapping panels.
4. The late-player banner, large and small.
5. The podium with a clear winner, a tie, and more than three players.

Also confirm that the avatars on the table and podium are no longer pale, that no opponent card shows before it is opened, and that there are no console errors.

Last Train's avatar finish lives in shared-unity on prototypes/unity6-train and is not on this branch until the two are merged.

## After WebTable02 · Mac check

Run `bash prototypes/shared-unity/play.sh crown-clash` and put results in `prototypes/crown-clash/Reports/WebTable03`. Web and Unity side by side, same size and moment.

1. Your hands and every opponent's hands hold their cards, left and right the correct way round.
2. Row numbers 2, 3 and 4 are readable before they are reached.
3. The large late-player banner shows for its first 2.6 seconds over the predictions too.

Still open from WebTable02: opening a row jumps to the older screen instead of staying on the green table, its title and early winner, the row result and next-row cards, and the smaller layout differences. Do not report these again.

## Row opening on the table · Mac check

Opening a row no longer leaves the green table. Cards turn one at a time, strongest first, beside a live penalty panel. The attack then plays over the dimmed table, followed by the verdict card, the marked cards and a "Next up" card. Practice uses the same table and waits for the player to open the next row.

Code: `CrownOpening.cs` (presentation, sound, 3D attack camera), `CrownGuestStrike.cs` (timeline), `CrownSeats.cs` (one source for seat positions), `CrownStrikeStage.cs`, `Resources/CrownStrikeInk.shader`, and nine backdrops painted by the web game (`Resources/Legacy/Crown/Scene*.jpg`). `RoomTests/OpeningChecks.cs` walks 640 rows with 2, 4, 7 and 12 players.

The 2D screens were drawn outside Unity from this same code through a stand-in for IMGUI. Nothing has run in the Unity player. Save results in `Reports/Opening04`, beside the web version at the same size and moment.

1. Online, 3 and 7 players, 844 by 390: cards turning, attack, verdict, "Next up", and the podium after row 4.
2. Practice, 2, 4 and 12 players, including a tie.
3. The six 3D attacks: comet, hammer, ice, cannon, saucer and swords. They use a new camera and have not been seen at all. Check that they appear, land on the right cards, are not cut off and have no dark box around them.
4. Colours of the 2D attacks and card damage. `LegacyTextures.cs` now corrects `Resources/Crown` as it does the menus. Report anything too dark or still washed out.
5. Sounds at each card, hit and verdict, with no stutter as a row opens. Mute must silence them.
6. Both Skip buttons, reduced motion, chat opened part-way through, and Classic view part-way through.
7. No result showing in the score chips before the verdict.

Known differences: attack creatures still use the earlier art rather than the web's card-style paint, the web's drifting petals and bubbles are missing, and there is no saucer lift or split-hand effect on the table cards.

## Lighting and materials · Phase 1

[Before and after captures, limits and repeatable visual checks](Reports/Phase1Lighting/README.md). Use the same room projections and frame sizes for future comparisons.
