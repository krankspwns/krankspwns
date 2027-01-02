# Classic • Enhanced Metal verification, 30 December 2026

Cloud revision `4da5270252abd545e76c9ae56f9602a443cf6871` with the local import and traversal fixes in this handoff. Unity 6000.0.62f1, URP 17.0.4, macOS 27.2.1, M5 Ultra, 256 GB unified memory. Standalone Apple silicon player using Metal. Mac run ID `classic-4da5270-v4`.

## Crowded combat • E

Classic world, twelve avatars, two Guardians and two attack rings on the combat camera. Each cell is the median of that metric over three 60-second runs after 15 seconds of warm-up per run. [All 12 aggregate rows](summary.csv). Earlier diagnostic builds are excluded.

| Resolution | Limit | FPS | 1% low | 0.1% low | P99 ms | CPU ms | GPU ms | Calls | Triangles | RSS MiB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1920 × 1080 | Open | 663.11 | 146.83 | 136.62 | 6.524 | 0.904 | 0.394 | 471 | 1,923,256 | 498.0 |
| 1920 × 1080 | 120 | 118.99 | 96.29 | 81.05 | 9.359 | 8.336 | 0.722 | 471 | 1,923,256 | 496.5 |
| 3840 × 2160 | Open | 623.73 | 136.04 | 121.68 | 6.934 | 0.772 | 0.714 | 471 | 1,923,256 | 499.1 |
| 3840 × 2160 | 120 | 119.44 | 99.75 | 84.40 | 9.305 | 8.335 | 1.722 | 471 | 1,923,256 | 496.5 |

These are offscreen 4× MSAA render targets. The cap is Application.targetFrameRate, with VSync disabled. GPU and CPU are Unity FrameTimingManager medians for valid samples. CPU includes waits. P99 uses wall-clock frame intervals. The 1% and 0.1% lows are reciprocal mean durations of the slowest frames. Calls and triangles count render passes, including shadows. RSS samples are restricted to this run's player. No comparison with displayed frames, web parity, networking or phone performance is implied.

Against [the earlier enhanced E scene](../summary.csv), Classic adds 70 draw calls and about 906,540 submitted triangles per frame (+89%). The old uncapped 1080p result was 1450.82 FPS at 0.278 ms GPU. The old 4K result was 1071.19 FPS at 0.487 ms GPU. These were single runs on the smaller map. The older 4K run also coincided with a background model workload. Neither old E measurement had a 120 cap.

Inspect CPU and render-thread stalls alongside the scenery shadow passes before reducing detail. The small change in uncapped throughput between resolutions, despite higher GPU time, suggests work outside pixel shading matters. Profile the distribution of slow frames as well as the median.

Uncapped throughput fell 54.3% at 1080p and 41.8% at 4K compared with those older samples. At the 120 FPS target both resolutions averaged within 1.1 FPS of the cap, but 1% lows were 96–100 FPS. Benchmark maximum RSS was 531 MiB and peak memory footprint was 1.78 GiB. The standalone quit logs contain Mono thread finalization warnings after completion. All 12 data files finalized normally and the process exited successfully.

## Visual and traversal review

The enhanced Apple silicon player started with the correct sky orientation and no missing material or shader errors. The 2D horizon import reduced the packaged texture from 96 to 5.3 MiB. The player was about 131 MiB. Unity logged 2.478 s to the first scripted walk frame and 2.483 s to the first 1080p capture setup. These are startup observations on a warm Mac, excluding browser and editor startup.

The 720p walk used the actual Advance controller and chase camera at 30 fixed simulation ticks per second, with a reset at 0, 12, 24 and 36 seconds. It is offline scripted gameplay. Video encoding and PNG capture ran separately from timing. Mac time -l reported about 424 MiB maximum RSS and 1.25 GiB peak footprint for the walk, and 508 MiB RSS and 1.60 GiB footprint for the ten-view process. Footprint and RSS measure different things.

- **Collisions and feet.** All four routes reached the dais, with zero stalled movement ticks. The maximum vertical change per 1/30 s tick was 0.089 units. All eight side-boundary probes remained on the map and returned inward. The automated vault check confirms 2.8 units at the stair top. It is a height assertion, not a full staircase collision survey. The avatar's Y now ends at 0.978 on the 0.976 pad. Thin trim, sloped steps and animated soles still use an approximate ground function. No full foot IK.
- **Camera and depth.** The Guardian briefly occupies a large part of the frame while turning away from the court. No persistent bridge obstruction or obvious widespread z-fighting in sampled views. Small dark flecks on the pad merit a closer moving-camera check. Haze washes out the overview, especially the vault and outer islands.
- **Lighting and materials.** Warm stone, gold, ice and purple crystals remain distinct at chase distance. The bright steps retain their contours. The tiny blue and gold trim and high-contrast platform rings can shimmer. The foliage silhouettes read clearly without rectangular alpha cards. Near leaves look angular. The current shadow pass does not alpha-test leaf textures.
- **Water.** Turquoise and ice falls animate, but the repeating white zigzags read as bands rather than spray. Consider breaking up the repeated foam pattern and reducing map-view haze before adding more effects. No art redesign was made in this pass.

## Ten Metal views

Downscaled JPEGs of the 1920 × 1080 player images. Originals, app, gameplay MP4 and raw timing traces remain on the Mac.

| Overview | Guardian charge and vault stairs |
|---|---|
| ![Map](00.jpg) | ![Court](09.jpg) |

| Bridge approach | Island landing |
|---|---|
| ![Grove approach](01.jpg) | ![Grove landing](02.jpg) |
| ![Crystal approach](03.jpg) | ![Crystal landing](04.jpg) |
| ![Ice approach](05.jpg) | ![Ice landing](06.jpg) |
| ![Hammer approach](07.jpg) | ![Hammer landing](08.jpg) |
