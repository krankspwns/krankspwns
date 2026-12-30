# Classic 6A 004 · Full Mac verification

The worker finished with exit 0 on the requested revision. The Unity project matches 003. Apple M5 Ultra, 256 GiB, macOS 27.2.1, native arm64 Unity 6000.0.62f1 with Metal. A licensing refresh error in build-plus.log and Node module warnings did not prevent completion. Unity reordered the lockfile and added the Newtonsoft registry URL. Versions were unchanged.

## Frame pacing regressed at the 120 FPS cap

Scene E on High. Each figure is the arithmetic mean of three runs except the worst frame, which is the maximum. The comparison uses the original high.csv rows from both reports.

|Resolution|Run|FPS|1% low FPS|p99 ms|Worst ms|
|---|---|---:|---:|---:|---:|
|1080p|001|119.43|98.24|9.82|12.05|
|1080p|004|112.92|68.56|13.03|41.25|
|4K|001|119.51|100.28|9.46|12.15|
|4K|004|113.33|73.18|13.03|17.41|

High exceeded 16.67 ms on 12 capped frames at 1080p and two at 4K. Previous, Balanced and Ultra also fell from over 119 FPS to 113–115 FPS on average at both resolutions. This includes the reference profile, so the measurements alone cannot isolate a gameplay or rendering cause.

Uncapped High averaged 794.14 FPS at 1080p and 744.89 at 4K, up from 759.90 and 433.64. The averages hide severe stalls. In pacing.csv, polished-E-1920-0-0.csv hit 564.34 ms at index 28371 and polished-E-1920-0-1.csv hit 1001.28 ms at 11139. Correlate Lab.cs frame timings with main-thread scheduling and GPU traces before attributing the stalls. All 55 native and nine web runs are retained. Raw traces and movies remain local.

## Movement and visibility

Sampled High traversal frames show all four approaches reaching their pads. In captureAction.mp4 at 5.13 and 7.30 seconds, Panda remains readable, but the Guardian cutout exposes the orange player behind Panda. The silhouette recovers by 8 seconds. Narrow the mask to the occluded player and check its edges during rotation.

High shows broader bright lava flows than Previous. The ice cascade hides the background leak but reads as one flat cyan sheet. Vary foam and shading in Rapids.shader while preserving coverage. In inspect-verdant-landing.png the ring is nearly white against the dark pad compared with the greener Previous view. Check its emissive tint in daylight.

## Loopback recovery

All five native pilots passed with 22 samples each. dualGuest.csv and crowdGuest.csv each record one retry followed by packet growth to 794. Peak corrections were 0.1125 and 0.1430 respectively. The three hosts recorded zero retries and ended at 828–829 packets. The browser check passed with 452 frames and 35 inputs. These are short local tests. WAN recovery, physical mobile devices and sustained 120 FPS remain unverified.
