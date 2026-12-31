# hd-play-002 • Mac verification

**Automated quick suite passed. Visual parity remains open.** Tested 599a963885dab4826acfc0bd1587b4af25a32950 only. Later roster, throwing elbow and robot changes are outside this run. Apple M5 Ultra, 256 GiB, macOS 27.2.1, Unity 6000.0.62f1 enhanced standalone, Metal. No timed suites. Raw footage, logs and full frames retained locally.

## HD map

- HD1. No shader errors, runtime exceptions, missing-picture diagnostics or distance-shape mismatches found in the official logs. Inspect reported “HD map ready in 511 ms” (Balanced), “HD map ready in 509 ms” (High), “HD map ready in 522 ms” (Ultra). Previous stayed on older geometry. Polished captures took 515/510/510 ms to report ready, High action 515 ms and walk 508 ms.
- HD2. [Angles 1–7](views1.jpg) · [8–14](views2.jpg) · [15–19](views3.jpg). Each row shows web HD, Previous, Balanced, High and Ultra. Stock gallery defaults to Classic, so a separate local gallery enabled HD, awaited assets and refreshed visibility at the same lenses. All three HD tiers broadly match paving, gold ornament, flowers and island layout. No obvious mirror reversal. **Flat cyan sky across Unity HD** replaces the cloudy web gradient. Background islands absent at the water arch and bridge edges. Compare sky pass, distant visibility and fog first. Overview is washed out. Leaf undersides are darker, gold pedestal is hotter. Web gallery has its own black smudges on stone and pad, absent on Metal. Lightmap equivalence and solar alignment not proven.
- HD3. Mist and bright specks render without obvious black rectangles. Turquoise falls have a conspicuous horizontal top edge against the empty sky. Ice surface is bright and soft. Forge base has a bright yellow disk where web has haze. Lamp and dust intensity need closer moving comparisons.
- HD4–5. [Walk samples](walk.jpg). Player stays readable on four approaches, with contact shadows on bridge paving, weaker contact on snow. No persistent clipping seen. 1,436 adjacent frame comparisons excluding route cuts, largest mean luminance delta 35.23/255 near frame 395 during camera motion. No obvious full-frame flash. Does not rule out subtle grass or distance popping. Exact foot contact, wall fades and shadow direction still need targeted checks.
- HD6. Separate instrumented High player matched 45 loaded HD texture names, 37 BC7 and 8 RGBA32. Unity currentTextureMemory was 239,071,005 bytes across the player (~228 MiB). Per-texture native profiler returned zeros, so no HD-only memory claim.

## Local play

Dual Unity, 12-seat crowd, reconnect and mixed browser/Unity fixtures passed on loopback. All five native pilots passed, zero snaps and locked resets. Guest p95 corrections 0.105 m dual and 0.196 m crowd, peaks 1.306 m and 1.300 m. Preserve the outliers.

[Gameplay sheet](play.jpg) · [Knockout](ko.jpg). Supplemental captures use a separate instrumented copy with two loopback peers. Lobby and match entry were live. Equipment, events, poses, boss states, results and some cameras used controlled client snapshots. These check rendering, not end-to-end input, inventory or damage logic.

- PL1. First person and HD both true on entry. Left/right punches, block, slide, hammer, spear, consumables, crown and rocket shown. No obvious inverted fists. Resting fists sit very low behind the HUD versus web. The browser fixture faces a close obstruction, so exact pose parity remains unverified.
- PL2. Character camera toggled in code. Punch, hammer, throw, jump/land, slide, KO, rocket and cheer sampled. Rear view obscures elbow and board detail. No claim of matched lean or throw timing.
- PL3. 1280×720 and 1160×536 landscape windows show lobby, game, pause and results with readable clock, radar, controls, health and score. Intro banner overlaps nameplates. No obvious missing icons or font boxes. Window simulation only.
- PL4. Golden and Obsidian both draw at rest and Titan wind-up. Gems, chest, crate area and supply parcel sampled. Crate silhouette less clear than the parcel. No full boss damage cycle tested.
- PL5. No audio import errors seen. Loaded and playing recorded for hit_heavy, coin and bank with source volumes 0.22836, 0.12386 and 0.2981. Playback flags do not establish audible loudness.
- PL6. Five Metal warnings in official build under Resources/HD. Negative-base pow risk in HdGlobe.shader line 46 and HdEye.shader lines 44, 60, 73. Floating point division by zero in HdCommon.hlsl line 11 via HD Ice. Check denominator and pow domains before changing lighting. No matching HUD or Sound warnings found.
