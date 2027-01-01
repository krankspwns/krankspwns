# hd-play-016 · Mac quick verification

Apple M5 Ultra, 256 GiB, macOS 27.2.1, Unity 6000.0.62f1, Metal. The quick runner passed. The interactive audit remains incomplete and S1 has a timing defect. No timed suite, live account or external multiplayer server was used.

## Q1 — Pass

The default build without LiveKit succeeded. No change to com.unity.modules.video 1.0.0 was needed. The native Git/LFS launcher recorded no LiveKit workaround. It preserved a generated ProjectSettings.asset line wrap. Unity normalized the package lock (Android JNI, UI depth, Newtonsoft registry URL and ordering). Generated copies remain local and the tracked inputs match the request.

Fixtures, native protocol, loopback movement and rejoin, and all five pilots passed. No player exception found in the logs. Some players logged thread finalization warnings at shutdown. Across the five correction summaries there were zero snaps or locked resets. Crowd guest had the largest correction (1.381 m, p95 0.147 m).

Each native profile and web produced 19 views. Compared web, previous and high across the set. High adds detailed masonry and foliage but haze reduces island contrast in overview and the canopy obscures the arch in leaves. Sampled both action and journey movies on previous and high. The guardian and runners move through successive poses and the bridge crossings remain visible.

## G1 — Content verified, layout unverified

Both desktop and touch data in HUD/guide.json match the local web guide.js for all 7 Play, 10 Items and 7 Arena topics, including titles, both paragraphs, icon keys and film references. All keys resolve in the index and all 24 stills are present. Mac Computer Use denied access to the local player window. No paired guide captures at 1280×720 or 1160×536, so pre-run and in-run opening, clipping, icon rendering and readability remain unverified.

## G2 — Media verified, interaction unverified

All 24 MP4s in the built player matched the web files byte for byte and decoded fully with FFmpeg. RoomGuide.cs enables looping, starts Gentle mode paused on a still and releases the previous render texture in EndTopic. The window restriction prevented testing playback, displayed colour, pause/resume, expand/shrink, ten rapid switches, five reopenings, stuck frames and texture growth. The suite does not exercise those controls.

## M1 — Partial by inspection

RoomMenu.cs and RoomHUD.cs gate underlying input with MenuCovers and inert. Players requires a room and a run or results, Leave requires a room, and PerfPill runs only during play. The full before/during/after matrix is therefore unavailable. Opening and dismissing the drawer, Settings, Players, Leave and monitor, and checking click-through remain unverified. No settings were changed.

## S1 — Timing defect by numerical reproduction

RoomPoses.cs line 140 converts epoch milliseconds to float for contact and subtracts from now at float precision. At a sampled pilot timestamp the float spacing is 131072 ms. With contact at that timestamp and now 100 ms later, both round identically. Age becomes zero, so lift and lean vanish where healing.js predicts about 0.283 m of lift. The radial shell displacement uses elapsed time separately and can still work. Subtract the long timestamps first and compute contact relative to start, then check a closing shell in a live loopback scene.

The sampled clips do not isolate a spring collision or establish unchanged running, punching, throwing and landing poses. The pose diff also disables landing squash, drive and turn in reduced motion. No in-game spring pass claimed.
