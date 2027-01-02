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

## Phone test · Mac check

Build without voice and without a room address, so the phone plays practice only and contacts nothing. From `prototypes/shared-unity`, one platform at a time:

    bash build-client.sh crown-clash iOS       # then open Output/crown-clash-Xcode, choose your team, and Run
    bash build-client.sh crown-clash Android   # then adb install -r Output/crown-clash.apk

The phone now stays awake during a game, hides the status bar, and lets drags from the bottom edge reach the game before the iPhone home swipe. None of this has run on a phone. Check on the device: opens in landscape and turns both ways, nothing under the notch or home bar, smallest text readable and buttons easy to hit, a whole practice game, sound with the silent switch on and off, backgrounding for 20 seconds (the table is covered, then returns), and frame rate and heat after ten minutes. Also check dragging cards between rows, including from the bottom edge, and the seven creature attacks and six 3D attacks for pink, blank or slow frames. Report the phone model, system version, tested commit, app size and any errors.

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

## Row opening on the table

Two versions of the row opening were written at the same time. Both were built and played in Unity with 3, 7 and 12 players ([results](Reports/WebTable03/README.md)). The branch keeps `CrownReveal.cs` and `CrownTable.cs`, which sit closer to the web: one arc of seats at 12 players, the same verdict card and the calls button. From the other version it takes the smooth table and podium backdrops (`CrownSurface.shader`) and practice opening on the same table (`CrownShowdown.board`). `CrownOpening.cs`, `CrownSeats.cs`, `CrownStrikeStage.cs`, `CrownStrikeInk.shader`, the `Scene*.jpg` backdrops and `OpeningChecks.cs` are superseded and remain in history.

## Live creatures · Mac check

Status: seen on Metal and matched to the web in WebTable04 and WebTable05. Still open: strengths 1 to 3 of every creature, several losers at once, and first-frame time. The .NET room tests pass on Linux against `2cc06b5c`.

The wolf, fox, dragon, eagle, kraken, shark and ninja are now the web's own sculpts, joints and card-style paint, moved live (`CrownBeast*.cs`, `Resources/CrownBeast*.shader`, `Resources/Crown/Beasts`). The old sheets still draw the moon, gate, fireballs, waves and stars, and draw the creature too if the live one cannot load. Checked without Unity: joints equal the web's for every creature and strength, and the translated shader matches the web picture. **Not yet seen on Metal.**

Capture web and Unity at the same size and moment, in practice and in an online room:

1. All seven creatures at strengths 1, 2 and 3: arriving, striking, leaving. Look for a missing, pink, black, upside-down, mirrored or inside-out creature, washed-out colours, dark edges, and old sheet art appearing instead.
2. Targets on the left, the right and your own hand, with 2, 3 and 12 players and with three losers. The creature stays in view.
3. Shark: it bites from the middle of the table outwards, and the water reaches the bottom of the screen.
4. Ninja: the first star sits in the throwing hand. Kraken: an arm wraps the cards.
5. Time the first frame of each creature, and frame rate at strength 3 with three losers.
6. Table text, cards and panels are unchanged in the same frames. Two rows running with different creatures, leaving mid-attack, and reduced motion all give no Console errors.

## Lighting and materials · Phase 1

[Before and after captures, limits and repeatable visual checks](Reports/Phase1Lighting/README.md). Use the same room projections and frame sizes for future comparisons.

## After WebTable03 · remaining visual differences

[What was fixed, side-by-side pictures and what still differs](Reports/WebTable04/README.md). New art under `Resources/Crown/` is converted on import by `shared-unity/Editor/LegacyTextures.cs`; painted scenes go through `CrownSurface.shader`. Do not brighten or tint them by hand.

## After WebTable04 · closing the list

[What was done, side-by-side pictures and what was not tested](Reports/WebTable05/README.md). `export-strikes.cjs` and `export-shop.cjs` make the attack and shop pictures again from the web version.

[Podium light and ready faces](Reports/WebTable07/README.md).

Latest: [Drink page, sharing and the advert break](Reports/WebTable09/README.md). Classic view was removed at the owner's request. Earlier: [legacy checklist](Reports/WebTable08/README.md). After editing `words-unity.zh.txt`, run `export-words.cjs`.
