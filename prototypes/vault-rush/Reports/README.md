# Vault Rush benchmark • 30 December 2026

Reference revision `58e8f2f` plus the Mac lab changes in this handoff. Unity 6000.0.62f1, URP 17.0.4, macOS 27.2.1, M5 Ultra (36 CPU cores, 80 GPU cores, 256 GB), 3440 × 1440 at 240 Hz. Chrome 159 used WebGL2 via ANGLE Metal. Unity used standalone macOS Metal players with arm64 support. All workloads ran locally.

**Decision** Keep the web game in production. Unity showed substantial rendering headroom, but WebClassic reached both 60 and 120 FPS targets and has more complete effects and gameplay. Test real phones, a sustained match and client compatibility with existing server snapshots before deciding whether to migrate.

## 1080p combat

| Renderer | Uncapped FPS | 1% low | 0.1% low | CPU ms | GPU ms | 60 target | 120 target |
|---|---:|---:|---:|---:|---:|---:|---:|
| Matched Three.js | 693.44 | 327.80 | 297.66 | 0.500 | 0.447 | 60.00 | 120.00 |
| Unity baseline | 2306.28 | 890.29 | 550.74 | 0.402 | 0.192 | 59.59 | 119.53 |
| Unity enhanced | 2071.05 | 790.41 | 499.30 | 0.484 | 0.173 | 59.75 | 119.73 |
| Separate full WebClassic match | 528.23 | 287.53 | 249.22 | 1.500 | 0.656 | 60.00 | 120.00 |

Each uncapped row shows the middle run by FPS out of three. Other combinations ran once. Every test had 15 s warm-up and at least 60 s measured. The [82 summary rows](summary.csv) include 80 primary runs and two window checks. Raw frame samples, recordings and full-size PNGs stay on the Mac.

**Contention warning** A separate local model workload started around 21:31 SGT. Treat late enhanced tests (queue index 14 onward, including 4K, both caps and two repeat runs) and both window checks as potentially affected. One late enhanced combat run had a 1001.6 ms stall. The earlier enhanced 1080p combat run measured 2284.32 FPS. Repeat under quiet conditions before attributing changes to renderer settings. Under load the supplemental 1080p windowed tests measured 1996.76 FPS baseline and 1954.16 FPS enhanced.

## How to interpret the samples

- A is court and vault. B adds three avatars and a Guardian. C adds combat. D uses twelve animated avatars. E uses twelve avatars with two Guardians and telegraphs. F uses the original WebClassic match-check workload with twelve different players, gear, two Guardians and effects, without the finishing pass or live networking.
- A–E share exported meshes, camera, light direction, positions, pose timing and 4× MSAA. Shading, shadow filtering and ring rendering differ. Unity renders into a fixed-size texture. Chrome uses a composited canvas. These are submission rates above display refresh. Avoid translating them into visible speedups. The 4K targets exceed the monitor size.
- FPS is frames divided by total time. Lows use the reciprocal of mean frame duration in the slowest 1% and 0.1%. Frame percentiles and worst are milliseconds. CPU and GPU columns are median positive samples. Unity FrameTimingManager includes CPU waits. Browser CPU covers JS update and submission. Browser GPU uses valid asynchronous timer queries only. Unity median draw counts include shadow passes. Web counts reflect the last main pass.
- RSS is sampled process memory, including summed browser processes. Device utilization is system-wide, with intermittent zero readings. These values are approximate. The regular browser scheduler delivered both caps. A separate diagnostic with uncapped flags applied to capped tests gave 96.58 FPS at 120 and was excluded.
- In E at 1080p, enhanced Unity achieved 1450.82 vs 1287.49 FPS (+12.7%) and about 353 vs 454 MiB RSS. Both players were about 109 MiB. Unity readiness was 2.45 s baseline and 2.25 s enhanced. Matched browser initialization was 189 ms and full WebClassic took 8.54 s on first load, 1.03 s later. Browser timing excludes process launch.

## Standalone Unity captures

These downsized JPEGs come from actual Metal renders at 1920 × 1080. Compare the stone highlights and gold surfaces. The enhanced shader uses an approximate sky reflection. The web game still has better environmental depth and stronger Titan Smash effects.

| Baseline | Enhanced |
|---|---|
| ![Baseline charge](baseline.jpg) | ![Enhanced charge](enhanced.jpg) |

![Enhanced Golden Guardian](guardian.jpg)
