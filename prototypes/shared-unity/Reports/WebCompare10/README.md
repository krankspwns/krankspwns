# Vault Rush browser startup and HD transfer

The private test site now loads the court in stages and keeps the loading indicator visible until Unity draws the room. The longest observed startup gap fell by 82.7%. The remaining 150 ms interruption still exceeds a 60 Hz frame budget.

![Startup and map bytes](timing.png)

## How we measured

We compared the previous private build from 00aace84 with the WebGL build vb189f3e9ad from this change. Both ran over the same private HTTPS route on the host Mac Studio using Chrome 159 with Metal, emulated touch at 844 × 390 and device pixel ratio 1. Each column contains one fresh browser run. The network path stayed on the host. These results do not predict cellular transfer times or Safari performance on a physical iPhone.

| Measurement | Before | After |
|---|---:|---:|
| Largest gap between animation frames before tapping HD | 866.6 ms | 149.9 ms |
| Longest main thread task at startup | 870 ms | 155 ms |
| Additional HD payload for 48 files, excluding headers | 81,560,352 B | 75,867,949 B |
| Unity HD selection to ready | 2,266 ms | 2,182 ms |
| Worst animation frame gap during HD switch | 33.3 ms | 33.3 ms |
| HD render scale | 1.6 | 1.6 |

The old loading bar disappeared at 828 ms, before a long task that ran from 2,692 to 3,562 ms. The new entry logged ready at 1,601 ms. The old build lacked this marker, so the bar alone cannot measure time to play. An additional profiled baseline showed a 924 ms task. The first intermediate build had a 216.7 ms gap on loopback. Those runs are excluded from the paired table. The small difference in HD readiness needs more runs to separate it from normal variation.

## Changes and checks

- Split Classic court decoding and mesh construction across frames. Copy packed vertex data in blocks. Stage the characters, items and Guardians before enabling input. In the browser build we disabled the [Unity splash](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/PlayerSettings.SplashScreen-show.html) and show progress through the first room frame.
- Serve the 28 lighting bundles with gzip encoding. Keep all 20 other map downloads unchanged. All 48 files matched the previous payload byte for byte after reversing the new compression. No texture resizing, mesh simplification or rendering preset changes. Savings apply to the HD map only.
- To repeat, build with prototypes/vault-rush/build-web.sh. Use a private fixture with gzip response headers. Record requestAnimationFrame intervals and PerformanceObserver long tasks from navigation through three seconds after the loading bar disappears, then tap HD and record a separate trace. Run compare/hd-load.cjs with PLAYTEST_ORIGIN set to the test origin and arguments for output folder and pixel ratio.

![Classic lobby before and after](entry.jpg)

![HD lobby before and after](hd.jpg)

## Gameplay and higher pixel density

The gameplay pair uses the prior WebCompare09 HD capture and a fresh private build capture at the same spawn and clock time. Player names are local test aliases. Animation, particles and live room state can differ between matches.

![HD gameplay before and after](play.jpg)

A separate 844 × 390 run at pixel ratio 3 recorded a 150 ms startup gap and a 33.4 ms peak during HD selection. No frame gap exceeded 50 ms in the 12.5 seconds following the tap. Unity reported HD ready in 2,514 ms. The test fetched all 48 files with no request errors. A second check fetched every HD payload over private HTTPS with gzip accepted and compared it against the previous copy.

Chrome repeated two pre-existing unsupported shader warnings for Hidden/CoreSRP/CoreCopy and Hidden/Universal/HDRDebugView. The legacy local fixture returned 404 for /api/platform. No visible pink surfaces appeared in the captured scenes. Full matches, physical phones and native builds were outside this pass.

On Classic and HD, a Unity guest created a room, a legacy browser guest joined, and both received over 800 WebSocket frames per map. Touch movement changed the Unity distance indicator from 3 m to 11 m on both maps.
