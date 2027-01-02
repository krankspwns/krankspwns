# Classic 6A • Mac verification • 31 December 2026

**Full suite passed.** Request `1eac2ec21d2edc2d17a7bdbaddcceed636447bb3` adopted the completed clean-source `d42e5c13563803ab66c49fde502769cc3c852721` run. Only handoff and relay files changed between them. The generated Unity lockfile normalized ordering and added the Newtonsoft registry URL. No package version changed. No source fixes needed.

Mac Studio M5 Ultra, 36 CPU and 80 GPU cores, 256 GiB, macOS 27.2.1, 3440 × 1440 at 240 Hz. Unity 6000.0.62f1 arm64 Metal, URP 17, .NET 8.0.428, Node 22.23.5 and Chrome 159 WebGL on ANGLE Metal. No compiler, shader or player errors. Editor licensing refresh and Node module classification warnings did not prevent execution.

## Graphics and movement

[All 19 five-way comparisons](gallery.md) • [Combat frames](combat.jpg) • [Four approaches](routes.jpg)

Use High by default on this Mac. Ultra adds visible reflections on the vault steps and gold but relatively little on distant islands. Preserve Balanced for real device testing. The 19 previous views reproduced the Phase 5 images within 0.000016 mean absolute channel units out of 255 per image. The new daylight removes most of the pink wash. The overhead map remains far easier to navigate than the foggy WebGL overview.

- **Materials.** Coin edges read better but the door, stacks and stairs share a yellow wash. Increase midtone contrast on the vault and separate gold from stone in Terraces.shader. The forge now glows, though its fine speckle competes with the smoother bright and dark lava shapes visible on web. Look at the left and right streams in forge.
- **Water and foliage.** The previous background leak through ice is covered. The solid cyan curtain now lacks depth. Vary opacity and foam in Rapids.shader without reopening that seam. Trees retain rounded crowns. Violet foliage remains saturated. All landing rings are present but the Verdant green looks pale. Check emissive tint in sunlight.
- **Ultra checks.** Repeated all 19 views with each of -noProbe and -noBloom independently. Both changed all 19 images. Gold had a mean absolute RGB delta of 5.36/255 with probe disabled. The maximum per-image mean change from -noBloom was 0.85/255. Refinement.cs disables the whole camera post path with that flag, so the latter establishes a subtle post effect, not isolated bloom contribution. AO remains approximate.
- **Movement and camera.** Seven movement fixtures and native protocol checks passed. All four High bridge approaches reached the pads with zero stationary ticks and maximum logged step 0.089. Some foot glide remains on steps. The 0.57 s hit preserves armour shading. Titan windup reads well, impact at ~3.37 s is brief. At 4.77–7.30 s the camera stays lower, but Panda appears embedded in the Guardian and dither still distracts. Review the visibility mask and camera recovery. The mixed browser screenshot shows extreme Guardian proximity. Check the web camera separately. Recordings cover 48 s traversal and 12 s combat per profile at 720p30. Movies stay on the Mac.

## Multiplayer

Isolated loopback only. Two native clients, two native plus ten synthetic peers, a separate twelve-peer simulation and one native with one real Three.js client all passed. The browser logged 450 frames and 31 input packets. Native pilots checked remote input, acknowledged local controls and live status. Both impaired guests rejoined once with 45 ms delay, 14 ms jitter and 6% message loss configured. This is application-level impairment. Measured loopback ping does not represent WAN latency. Last sampled packet counts are not totals for an entire match.

|Pilot|Samples|Packets|Median ping ms|Median variance|Median correction|Peak correction|Retries|
|---|---|---|---|---|---|---|---|
| dualHost | 42 | 823 | 0 | 1.94 | 0.1384 | 0.3127 | 0 |
| dualGuest | 42 | 787 | 0 | 10.27 | 0.0524 | 0.2781 | 1 |
| crowdHost | 40 | 826 | 1 | 2.21 | 0.0290 | 0.1703 | 0 |
| crowdGuest | 40 | 797 | 0.5 | 11.21 | 0.0482 | 0.3596 | 1 |
| webHost | 41 | 824 | 0 | 2.45 | 0.0514 | 0.1818 | 0 |

## Performance

55 native and nine visible-tab browser samples, 15 s warm-up and 60 s measured each. Per-metric medians across repeats, except ¹ worst is maximum. E is offscreen crowd with 12 avatars and two Guardians. A, T and V are combat, traversal and gallery. Web F runs a different full match. Do not infer engine speedup. GPU ms comes from FrameTimingManager or sampled WebGL timer queries. Open requests uncapped. Normal Chrome supplied the target rows. Balanced 480p is a desktop proxy.

|Profile|Scene|Height|Target|Runs|FPS|1% low|0.1% low|GPU ms|Calls|Triangles|p99 ms|Worst ms¹|
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| previous | E | 1080 | Open | 3 | 941.39 | 132.82 | 120.89 | 0.442 | 609 | 2,289,308 | 7.15 | 8.65 |
| previous | E | 1080 | 120 | 3 | 119.31 | 95.32 | 83.04 | 1.020 | 609 | 2,289,308 | 9.89 | 13.84 |
| previous | E | 2160 | Open | 3 | 839.54 | 148.07 | 129.52 | 0.785 | 609 | 2,289,308 | 5.92 | 17.64 |
| previous | E | 2160 | 120 | 3 | 119.52 | 100.91 | 89.95 | 1.892 | 609 | 2,289,308 | 9.33 | 53.07 |
| balanced | E | 480 | 60 | 1 | 59.52 | 52.18 | 48.27 | 0.965 | 440 | 1,601,330 | 18.43 | 21.53 |
| balanced | E | 1080 | Open | 3 | 982.69 | 223.96 | 171.42 | 0.451 | 428 | 1,597,642 | 3.78 | 19.91 |
| balanced | E | 1080 | 120 | 3 | 119.69 | 101.21 | 90.73 | 1.005 | 428 | 1,597,642 | 9.51 | 13.06 |
| balanced | E | 2160 | Open | 3 | 807.35 | 370.53 | 269.48 | 2.790 | 428 | 1,597,642 | 2.37 | 23.60 |
| balanced | E | 2160 | 120 | 3 | 119.45 | 99.82 | 88.17 | 1.694 | 428 | 1,597,642 | 9.66 | 15.94 |
| high | E | 1080 | Open | 3 | 847.97 | 169.96 | 131.79 | 0.683 | 629 | 2,318,448 | 5.08 | 15.21 |
| high | E | 1080 | 120 | 3 | 119.37 | 98.71 | 89.40 | 1.549 | 629 | 2,318,448 | 9.80 | 12.05 |
| high | E | 2160 | Open | 3 | 424.72 | 133.87 | 122.21 | 1.810 | 629 | 2,318,448 | 7.26 | 9.19 |
| high | E | 2160 | 120 | 3 | 119.50 | 100.61 | 91.03 | 2.236 | 629 | 2,318,448 | 9.46 | 12.15 |
| high | A | 1080 | Open | 1 | 1788.54 | 896.94 | 588.92 | 0.582 | 246 | 1,493,540 | 0.90 | 13.11 |
| high | A | 1080 | 120 | 1 | 119.57 | 101.76 | 93.50 | 1.339 | 246 | 1,492,810 | 9.47 | 11.13 |
| high | T | 1080 | Open | 1 | 1971.89 | 858.16 | 551.04 | 0.502 | 130 | 893,122 | 0.98 | 10.33 |
| high | T | 1080 | 120 | 1 | 119.53 | 102.45 | 95.20 | 1.114 | 130 | 909,636 | 9.50 | 11.13 |
| high | V | 1080 | Open | 1 | 2380.98 | 832.37 | 264.49 | 0.515 | 98 | 792,116 | 0.74 | 13.76 |
| high | V | 1080 | 120 | 1 | 119.40 | 104.29 | 97.03 | 1.013 | 101 | 817,798 | 9.27 | 10.63 |
| ultra | E | 1080 | Open | 3 | 1048.62 | 477.31 | 320.83 | 0.718 | 661 | 2,947,240 | 1.71 | 12.98 |
| ultra | E | 1080 | 120 | 3 | 119.48 | 98.04 | 87.09 | 1.679 | 661 | 2,947,240 | 9.61 | 13.87 |
| ultra | E | 2160 | Open | 3 | 436.02 | 152.41 | 138.09 | 1.887 | 661 | 2,947,240 | 6.39 | 8.57 |
| ultra | E | 2160 | 120 | 3 | 119.58 | 101.51 | 90.99 | 2.140 | 661 | 2,947,240 | 9.35 | 11.90 |
| web | F | 1080 | Open | 3 | 535.55 | 297.27 | 264.64 | 0.596 | 195 | 1,318,776 | 3.20 | 9.70 |
| web | F | 1440 | Open | 1 | 535.37 | 295.30 | 252.29 | 0.766 | 195 | 1,318,776 | 3.20 | 7.20 |
| web | F | 2160 | Open | 1 | 506.73 | 284.78 | 251.42 | 0.838 | 195 | 1,318,776 | 3.30 | 6.20 |
| web | F | 480 | Open | 1 | 549.07 | 297.57 | 265.70 | 0.816 | 199 | 1,319,222 | 3.20 | 4.80 |
| web | F | 1080 | 120 | 1 | 120.00 | 108.55 | 106.24 | 0.919 | 227 | 1,491,370 | 8.90 | 9.50 |
| web | F | 1080 | 60 | 1 | 60.00 | 57.88 | 57.72 | 2.177 | 204 | 1,352,772 | 17.20 | 17.40 |
| web | F | 2160 | 120 | 1 | 120.00 | 107.10 | 106.24 | 1.752 | 195 | 1,318,776 | 9.30 | 9.50 |

**Pacing remains unresolved.** At 4K High averaged 119.50 FPS with 100.61 FPS 1% lows. No profile guarantees a locked 120. Previous 4K at 120 had a 53.07 ms frame. Previous uncapped 1080p varied from 499.63 to 1219.55 FPS. Ultra exceeded High at 1080p uncapped despite greater geometry and higher median GPU time. Balanced 4K uncapped returned GPU timing samples longer than its mean wall interval. Treat these asynchronous counters cautiously. Keep all samples. Inspect Lab.cs timing and repeat with Instruments on a quiet desktop. Xcode xctrace was unavailable. Physical phones, controller and touch input, hosted accounts, WAN, full match results and release readiness remain unverified.
