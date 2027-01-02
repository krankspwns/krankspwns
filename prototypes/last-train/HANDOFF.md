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

## Phone test · Mac check

Build without voice and without a room address, so the phone plays practice only and contacts nothing. From `prototypes/shared-unity`, one platform at a time:

    bash build-client.sh last-train iOS       # then open Output/last-train-Xcode, choose your team, and Run
    bash build-client.sh last-train Android   # then adb install -r Output/last-train.apk

The phone now stays awake during a game, hides the status bar, and lets drags from the bottom edge reach the game before the iPhone home swipe. None of this has run on a phone. Check on the device: opens in landscape and turns both ways, nothing under the notch or home bar, smallest text readable and buttons easy to hit, a whole practice game, sound with the silent switch on and off, backgrounding for 20 seconds (the table is covered, then returns), and frame rate and heat after ten minutes. Also check walking by touch in the cabin, corridor and morning hall, tapping a traveller to vote, and the cannon and ending scenes. Report the phone model, system version, tested commit, app size and any errors.

## Build without voice · Mac check

Since Online14 or so the player only compiled with voice chat switched on (`LIVEKIT_UNITY` set). `TrainSound.cs` and `TrainJourneyOverlay.cs` used voice code unconditionally. Fixed. Build once with `LIVEKIT_UNITY` unset and once with it set, and open the lounge in each: without voice there is no Voice button and the hint text starts where the button was.

The .NET tests that the Mac cannot run were run on Linux against `131333fc` plus this fix: full online match, rule and notebook comparison, timed speech, 100 practice journeys and the shared checks all pass.

## Online fixes after WebLook12 · Mac check

Status CLOSED by Online13 to Online18.

Run `bash prototypes/shared-unity/play.sh last-train` and put results in `prototypes/last-train/Reports/Online13`. Web and Unity side by side, same size and moment, in an **online room**.

1. Ballot result: the doors open, the cannon fires the chosen traveller out, and the moon turns to the good or bad colour when the room reveals it. Also a result where nobody leaves.
2. An eliminated traveller is gone from the morning, the lounge and the voting line, and no name shows "OUT".
3. Hide: the corridor stays visible, with you in the alcove on the left. Show returns to the normal view. Drag to look around while hidden.
4. Morning floor: the four colours and the 2 to 5 MIN numbers lie over the carpet, as on the web.
5. Corridor: footsteps play and `TrainSteps.Tick` raises no error.

Still open from WebLook12: the scene after entering a cabin, lobby layout, briefing extras, the settling role card, cabin extras and the shiny floor.

## Web look and controls · Mac check

Status OPEN. This replaces the "3D rooms" request. Target: at least the web version's look. None of it has run in a Unity player; the C# type-checks, every shader compiles for vertex and fragment, and the room tests pass.

What is new:

- The web's finishing pass (`TrainLook.cs`, `TrainDisplay.shader`): recorded room light on the travellers, real shadows, mirrored floor, contact shading, bloom and film curve, in half-float. The display texture is pre-darkened twice because IMGUI encodes it twice.
- Avatar cloth, bump and glow (`AvatarFinish.cs`, `TrainTraveller.shader`).
- The web's painted quarters, planet, moon, cannon and door plaques with names.
- New controls in `TrainPlay.cs`: icon buttons, walking compass, name tags that follow travellers, speech bubbles, corridor map, punch, tap to pin, and pick-then-confirm voting. Each phase draws its picture at the web's own shape.

From a clean checkout run `bash prototypes/shared-unity/play.sh last-train`. Play one Timed journey in a `WEB_ROOMS=1` room with seven bots in landscape, and one practice journey. Check:

1. No shader, missing-resource or "scenes unavailable" errors; nothing magenta, upside down, mirrored, washed out or black. If brightness is off, say by how much against the web picture of the same phase.
2. Floor reflections sit under the feet, and shadows fall away from the lamp.
3. Morning: walk with WASD, the compass, a tap on the floor and a tap on a sign. The chosen quarter reaches the room, and the room's own position does not pull you back.
4. Discussion: name tags stay under the right feet, walking and punching work, tapping a traveller pins them.
5. Voting: tapping a traveller steps them forward, Vote Out confirms, Skip skips, a runoff dims barred travellers.
6. Night: round buttons, corridor map, plaques show the right name and number the right way up.
7. Cannon, flight and ending, then play again.
8. Frame time of each phase at 1688×780 with the finishing pass on.

Record the tested SHA, pass or fail, issues, and one screenshot per phase beside the web version in Reports/WebLook12 on this branch. Known gap: joining voice from the lounge floor has no button here yet.

## Landscape gameplay review

[Matched captures and remaining gaps](Reports/Visual11/README.md) cover 15 room checkpoints. Keep the full controls fallback accessible. Visual approval is pending.

## Lighting and materials · Phase 1

[Before and after captures, limits and repeatable visual checks](Reports/Phase1Lighting/README.md). Use the same room projections and frame sizes for future comparisons.

## Fixes from the Mac check · 2 January 2027

[What was fixed, side-by-side pictures and what still differs](Reports/Online13/README.md).

## After Online13 · remaining visual differences

[What was fixed, side-by-side pictures and what still differs](Reports/Online14/README.md).

## After Online14 · closing the list

[What was done, side-by-side pictures and what was not tested](Reports/Online15/README.md). `export-sounds.cjs` and `export-medals.cjs` make the sounds and pictures again from the web version.

[Practice played on the scene by tapping travellers](Reports/Online18/README.md). `export-notes.cjs` makes the notebook icons again from the web version.

Latest: [Legacy checklist: what was missing, what was left out and what was not tested](Reports/Online19/README.md). After editing `words-unity.zh.txt`, run `export-words.cjs`.
