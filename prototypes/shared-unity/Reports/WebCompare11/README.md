# Vault Rush Web · First render and HD delivery

Build v23b1b4f527 replaces the private test build from ab35f50d. The previous late 150 ms gap went away. The engine still has a shorter interruption earlier in the loading screen. Median time to the first room frame stayed effectively flat.

![Startup and HD transfer](timing.png)

## Three fresh loads per build

Mac Studio, Chrome 159.0.8154.113 using Metal, 844 × 390 touch emulation at pixel ratio 1. Each run used a new browser and context on the same private HTTPS endpoint. This tests host-side delivery. It cannot predict cellular throughput or physical iPhone performance.

| Measure | Before, individual runs | After, individual runs | Median before → after |
|---|---|---|---|
| Longest animation frame gap (ms) | 149.9, 150, 150 | 83.3, 100, 83.3 | 150 → 83.3 |
| Longest main thread task (ms) | 161, 159, 159 | 103, 101, 101 | 159 → 101 |
| Entry ready log from navigation (ms) | 1600, 1580, 1563 | 1576, 1585, 1618 | 1580 → 1585 |

We sampled requestAnimationFrame from page initialization through three seconds after the loader disappeared, observed long tasks separately and timestamped the Unity entry-ready log. Frame timestamps and task durations measure different things. The earlier engine task happens before the Vault render profile log. The active lobby no longer has to initialize the sky, court, shadow shaders, podium and preview actor in one frame. Web-only staging restores the camera mask before play. No preset or shadow settings changed.

![Classic entry](entry.jpg)

## Exact HD content

| HD map only | Bytes excluding headers |
|---|---:|
| Previous gzip delivery | 75,867,949 |
| New gzip fallback | 75,385,581 |
| New Brotli delivery | 69,460,399 |

The build lets HTTP compression see the full Unity bundle without an inner LZ4 layer. All 28 extracted Unity asset files matched byte for byte across versions, including texture data. All 20 mesh files matched as stored. The private gateway selects Brotli for lighting when the browser advertises support and sends Vary and Content-Encoding headers. Gzip remains available on the same URLs. Both representations were checked, including explicit refusal of Brotli. The 6,407,550 byte saving excludes the base game. Keeping both encodings costs additional server disk space.

To repeat, build with vault-rush/build-web.sh using fresh staging paths, serve with Web/tailnet.cjs and run `node compare/hd-load.cjs /path/to/results 3` from shared-unity with PLAYTEST_ORIGIN set to the private test origin. Use encodedBodyBytes for payload comparisons. The bytes field includes browser estimates for headers.

## Private browser verification

A separate 3× pixel density run recorded an 83.4 ms peak during startup and a 101 ms main thread task. All 48 requests completed. HD was ready after 2,265 ms, with a 33.3 ms worst frame gap and no gaps over 50 ms during the 12.5 seconds following the tap. The comparable previous run took 2,514 ms. A single switch per build does not establish a general speedup.

![HD before and after](play.jpg)

In the separate HD room check the Unity and legacy guests each received at least 900 WebSocket frames. Touch movement changed distance to the bank from 3 m to 11 m. The Unity trace peaked at 116.7 ms across the full 42.8 s capture including startup and screenshots. We did not finish a match. The previous shader warnings for Hidden/CoreSRP/CoreCopy and Hidden/Universal/HDRDebugView and the legacy fixture's /api/platform 404 persisted. No pink materials were visible in these captures.
