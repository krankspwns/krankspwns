# Classic • Phases 4 and 5 on Metal

30–31 December 2026 SGT • Source `c047e5bcd94cddf131ddb394c53c3a43eba0ffba` plus the ring correction and additional browser target in this commit. Mac Studio M5 Ultra, 36 CPU and 80 GPU cores, 256 GiB unified memory, macOS 27.2.1, 3440 × 1440 at 240 Hz. Unity 6000.0.62f1, URP 17.0.4, arm64 Metal. Chrome 159, WebGL via ANGLE Metal, 4 samples.

**Keep the polished profile for development.** The overview and waterfall changes justify the added rendering cost on this Mac. I would hold visual approval for the gold, lava and obstruction camera. Phone performance and presented 4K frame pacing remain open.

[19 matched views](Gallery.md) · [39 measured samples](samples.csv)

![Water comparison](water.jpg)

## Visual review

- **Readability.** Reduced haze makes the four islands much easier to distinguish overhead. Ground views still carry a pink wash. The web sky is brighter, but the web overview loses most of the court in fog.
- **Water.** Fine vertical streaks, mist and foam replace repeating zigzags. Ice is translucent enough to reveal large background shapes. The Verdant close-up exposes a hard strip across the curtain. Check moving layers at full size before signing off.
- **Materials.** The vault coin stacks look sandy and lose the older highlights. Stone and gold have similar warm values on stair edges. The forge gains orange shading but still lacks the bright irregular lava of Three.js. Keep the existing mesh detail and address surface response first.
- **Foliage.** Individual leaves and more ground cover improve the approach. Large rounded clumps remain visible, especially in the bright pink violet canopy. No obvious collapsing trees in sampled approaches. Check grazing LOD transitions separately. Web close-ups also show proximity dithering.
- **Landing trim.** The new dark disc reached y=0.985, hiding the luminous ring at 0.984. The ring shares a mesh with taller geometry that skipped the flat-disc correction. Only upward luminous ring vertices on the four outer pads move to 1.004. Collider data and quality settings are unchanged.

![Pad regression before and after](ring.jpg)
![Vault](gold.jpg)
![Forge](forge.jpg)

## Gameplay

Both profiles passed four bridge approaches and the map crossing and vault height checks. No fall-through on those paths. This does not cover every collision edge. The runner sometimes appears to slide. The action check passed the hit, Panda camera crossing and Rabbit dodge. Windup reads clearly. The hit briefly washes the boss orange at 0.57 s and the ground wave disappears quickly. At 4.8–7.3 s the camera climbs steeply and the dithered Guardian overlaps Panda. The player remains visible but the image is busy. Compare the same motion after any camera adjustment.

![Guardian](guardian.jpg)
![Combat](action.jpg)

## Performance

Each sample has 15 seconds of warm-up and 60 measured seconds. Cells show medians per metric. Lows are reciprocals of the average slowest 1% and 0.1% frame times. Open means uncapped requested. E is the same crowded offscreen scene with 12 avatars and two Guardians in the two profiles of one enhanced build. V, T and A are polished gallery, traversal and combat. F is the full scripted web match, with different geometry, effects and presentation. No cross-engine speedup follows from these rows.

| Profile | Scene | Image | Target | n | FPS | 1% | 0.1% | p99 ms | CPU ms | GPU ms | Calls | Triangles | RSS MiB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Enhanced | E | 1080p | Open | 3 | 662.89 | 145.91 | 132.55 | 6.312 | 0.704 | 0.402 | 471 | 1,923,256 | 420 |
| Enhanced | E | 1080p | 120 | 3 | 119.38 | 95.77 | 83.91 | 9.696 | 8.335 | 0.895 | 471 | 1,923,256 | 419 |
| Enhanced | E | 2160p | Open | 3 | 1355.54 | 595.15 | 465.35 | 1.416 | 0.699 | 0.706 | 471 | 1,923,256 | 424 |
| Enhanced | E | 2160p | 120 | 3 | 119.40 | 97.76 | 85.13 | 9.698 | 8.335 | 1.738 | 471 | 1,923,256 | 419 |
| Polished | E | 1080p | Open | 3 | 643.29 | 154.32 | 132.70 | 5.979 | 0.797 | 0.430 | 609 | 2,289,308 | 460 |
| Polished | E | 1080p | 120 | 3 | 119.45 | 97.48 | 87.01 | 9.838 | 8.335 | 1.003 | 609 | 2,289,308 | 458 |
| Polished | E | 2160p | Open | 3 | 1245.69 | 559.27 | 435.72 | 1.502 | 0.790 | 0.822 | 609 | 2,289,308 | 463 |
| Polished | E | 2160p | 120 | 3 | 119.62 | 98.06 | 85.55 | 9.776 | 8.335 | 1.901 | 609 | 2,289,308 | 458 |
| Polished | A | 1080p | Open | 1 | 999.83 | 140.39 | 124.00 | 6.622 | 0.494 | 0.337 | 216 | 1,237,016 | 453 |
| Polished | A | 1080p | 120 | 1 | 119.58 | 103.97 | 92.37 | 9.123 | 8.335 | 0.712 | 217 | 1,238,332 | 463 |
| Polished | T | 1080p | Open | 1 | 1554.28 | 166.65 | 130.37 | 5.260 | 0.405 | 0.302 | 114 | 862,130 | 453 |
| Polished | T | 1080p | 120 | 1 | 119.65 | 105.40 | 93.53 | 9.095 | 8.335 | 0.629 | 110 | 880,360 | 462 |
| Polished | V | 1080p | Open | 1 | 2644.29 | 272.98 | 190.30 | 2.974 | 0.298 | 0.245 | 81 | 767,244 | 449 |
| Polished | V | 1080p | 120 | 1 | 119.60 | 107.41 | 99.71 | 9.070 | 8.335 | 0.547 | 81 | 767,244 | 460 |
| Three.js | F | 480p | Open | 1 | 558.15 | 304.43 | 265.00 | 3.100 | 1.300 | 0.817 | 199 | 1,319,222 | 1,333 |
| Three.js | F | 1080p | Open | 3 | 515.89 | 279.30 | 244.48 | 3.400 | 1.400 | 0.891 | 195 | 1,318,776 | 1,347 |
| Three.js | F | 1080p | 60 | 1 | 60.00 | 55.02 | 53.48 | 17.900 | 2.200 | 2.042 | 195 | 1,318,776 | 1,193 |
| Three.js | F | 1080p | 120 | 1 | 120.00 | 106.51 | 105.54 | 9.300 | 1.800 | 0.931 | 195 | 1,318,776 | 1,118 |
| Three.js | F | 1440p | Open | 1 | 521.95 | 287.26 | 254.57 | 3.300 | 1.600 | 0.840 | 195 | 1,318,776 | 1,347 |
| Three.js | F | 2160p | Open | 1 | 517.57 | 288.93 | 251.37 | 3.300 | 1.600 | 0.898 | 195 | 1,318,776 | 1,345 |
| Three.js | F | 2160p | 120 | 1 | 120.00 | 106.51 | 105.26 | 9.300 | 1.700 | 1.764 | 195 | 1,318,776 | 1,136 |

At the 120 target the polished crowd uses 29% more calls, 19% more triangles and about 39 MiB more resident memory. Median GPU time increased 12% at 1080p and 9% at 4K. Both profiles average close to 120 but p99 exceeds the 8.33 ms budget. Uncapped median FPS declined 3% at 1080p and 8% at 4K. The 1080p spread is larger than that difference.

**Pacing anomaly.** Uncapped polished 1080p varied from 628 to 1,253 FPS. Fresh player repeats outside the table gave 707.50 enhanced and 651.45 polished. Polished 1080p median GPU time was 0.430 ms versus 0.822 ms at 4K, while p99 frame intervals were 5.979 and 1.502 ms respectively. Intermittent long intervals at 1080p explain the inversion. Their underlying cause is unresolved. Check presentation and scheduling in a Metal System Trace before interpreting throughput as scaling.

Unity CPU and GPU come from FrameTimingManager. CPU includes pacing. The browser measures JS submission and sampled GPU timer queries. Normal Chrome supplied the capped rows. The uncapped browser requested disabled throttling and GPU VSync. All reported browser tabs stayed visible. RSS covers the player or the isolated Chrome process group. Device utilization in the CSV samples the whole device and can miss short bursts. Unity player size was 131 MiB. Logged lab readiness was 2.42 s enhanced and 2.54 s polished. Browser initialization was 1.05 s uncapped and 0.99 s normal. Startup boundaries differ.

## Reproduction and local media

Use the handoff commands with a fresh run ID. Run `fullsync` through the final 3840 × 2160 target. The original suite completed with 30 native samples, 38 Unity scenery PNGs, 20 actor views and 3,240 motion frames. Web added 19 matched PNGs. No compiler or shader errors or player exceptions in the measured run. Unity logged a licensing token refresh warning but completed the build.

On the Mac open `BenchRuns/polish-c047e5b-v2/Classic.html` under this prototype. The directory contains traversal.mp4 (48 s synchronized), combat.mp4 (4 s), smash-half-speed.mp4 (6 s), obstruction.mp4 (4 s), captureAction.mp4 (12 s), captureJourney.mp4 and Classic-walk.mp4 (48 s each), plus media/full.webm. These are scripted captures, independent of measured frame rates. Raw data, players and movies stay local.

### Player settings check

A separate instrumented copy sampled the active pipeline and global keywords after 60 frames. High reported 4× MSAA, two cascades, distance 48 and soft shadows. Balanced reported 2×, one cascade, distance 32 and hard shadows. Classic reported 4×, two cascades, distance 42 and soft shadows. The cascade and soft-shadow keywords matched each mode. The first background check paused without focus and one incremental diagnostic build hit Unity's open-file assertion. A clean isolated copy with background execution completed all three. Diagnostics were excluded from timing and Git.
