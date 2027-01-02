# Browser parity • Crown Clash and Vault Rush

Base commit `ea50bd29` on `look/unity-web-match`. Tested Unity 6000.0.62f1 WebGL on a Mac Studio in Chrome 159 at 844 × 390. Previous and current Unity builds appear left and right. The pairs marked Legacy and Unity show the original game alongside the candidate.

## Crown Clash

The room stores the local player first, then the remaining players clockwise. The old identity lookup instead skipped the local player in an unrotated list. That disagreement affected gear, calls and profile targets for guests. Lookup now follows the same rotation as CrownWebRoom. Only the lobby walks the server’s display order. The underlying local seat stays at zero.

The test used compare/chosen-cards.cjs with ALLFACES=1 on loopback, then compare/faces.cjs with fox, phoenix, moonwolf, witch, samurai and princess. The host and test player brought the room to eight. Lobby pictures are cropped to remove room details. The new lobby shows the same seat order as legacy and a softer violet glow. The grid fits six rows in a phone viewport, so the cards remain shorter than legacy.

![Before and after in the lobby](crown-lobby.jpg)
![Legacy and Unity lobby](reference-lobby.jpg)

Wider spacing on crowded tables uses the same coordinates for the avatar, cards and effects. Both clients in the new room show the nine of hearts. The previous test dealt a different card. The original Classic view was intentionally removed.

![Before and after on the felt](crown-solid.jpg)
![Legacy and Unity at the same instant](reference-solid.jpg)

## Vault Rush HD

The loader starts the near and far mesh requests alongside one lighting bundle per zone. Larger bundles stay sequential. Map construction yields between decoding, mesh batches, foliage and effects. The original lighting files and geometry remain unchanged. Low resolution targets can use up to 1.6× render scale and keep finer mesh detail. This leaves the performance preset at native render scale. Retina canvases already above the pixel budget stay at native scale.

The original 917 ms number included startup. The targeted test measures browser animation frame intervals for 12.5 seconds from tapping HD, after 3.6 seconds idle on Classic. Capture occurs after timing. These are browser scheduling intervals, not GPU timings. Transfer finish reports the last network response, not the first playable frame. The readiness message comes from Unity before the next rendered frame.

For a repeat run, set PLAYTEST_ORIGIN to the private test origin and run `node compare/hd-load.cjs /path/to/results 1` from shared-unity. Use a fresh context and one WebGL player at a time. See Unity 6000.0 documentation on [Web memory](https://docs.unity3d.com/6000.0/Documentation/Manual/webgl-memory.html), [Web AssetBundles](https://docs.unity3d.com/6000.0/Documentation/Manual/webgl-assetbundles.html) and [URP render scale](https://docs.unity3d.com/6000.0/Documentation/Manual/urp/universalrp-asset.html).

### HD switch timing

| Build | Last HD response, ms | Unity ready, ms | Longest interval, ms | Intervals > 50 ms |
|---|---:|---:|---:|---:|
| Original 1 | 2461 | Uninstrumented | 116.7 | 2 |
| Original 2 | 2395 | Uninstrumented | 116.7 | 2 |
| Intermediate 1 | 1588 | 2718 | 133.3 | 4 |
| Intermediate 2 | 1575 | 2419 | 33.3 | 0 |
| Intermediate 3 | 1612 | 2453 | 33.4 | 0 |
| Final staged 1 | 1572 | 2298 | 50 | 0 |
| Final staged 2 | 1548 | 2282 | 33.4 | 0 |

All seven tests requested the same 48 HD files (81,574,752 transfer bytes per run). Staging substituted the Unity Build files only. The final response arrived about 36% sooner on average across the two staged runs than across the two baseline runs. This is a network phase measurement on the Mac. The first intermediate run regressed to 133.3 ms. The final revision limits shader preparation to two passes per frame and allocates the render target before the map becomes visible. Browser and driver caching can affect repeated measurements.

![HD selection](hd.jpg)
![HD match](game.jpg)
![Legacy and Unity in the same room, different positions](reference-game.jpg)

The matched HD round reached the opening, walking, stopping and a camera swipe. Both players received at least 900 WebSocket frames. The sharper distant stone and foliage silhouettes come with increased GPU work on small canvases. Background texture detail, hand lighting and first-person models still differ. Two pre-existing unsupported internal shader messages (CoreCopy and HDRDebugView) and a legacy fixture /api/platform 404 remained. No full match or physical device was tested. An 883 ms interval occurred over the whole session, including startup and captures. The timing table isolates just the map switch.

## Profile check

A separate 12-player loopback test clicked the first displayed seat while the player was second in server order. The host profile opened with the corresponding cat portrait.

![Host profile](host.png)

## Private link verification

Both served build directories passed SHA-256 checks against the staged HTML and Build files. The live HD switch check fetched all 48 assets at each pixel density and recorded no failed requests or uncaught page errors.

| Emulated density | Last HD response | Unity ready | Worst HD interval | Worst startup interval |
|---|---:|---:|---:|---:|
| 1× | 1,557 ms | 2,297 ms | 33.3 ms | 933.3 ms |
| 3× | 1,541 ms | 2,248 ms | 33.4 ms | 866.6 ms |

Initial Unity startup remains a separate source of stalls. These two tests ran locally on the Mac, so they do not predict cellular transfer times or a physical phone’s GPU performance. The remote test has the same map byte size as before.

Crown Clash also reached Chinese prediction in WebKit and placed a card at (565, 224) on the 844 × 320 layout. The obsolete tap at (528, 224) missed the relocated hand.
