STOPPED_INCOMPLETE

## Classic 6A 004 • final full Mac run

Request and tested revision for `classic-6a-004` both match `bffa15570e2bce92ccb3af0e1dbaa82b95aaba0d`. Its direct child `862895544dd2fbbb78d6789e4894ff0dd3525933` adds only this report. The [suite exited successfully](result.json). The initial cycle ends here with unresolved frame pacing and camera visibility issues.

### Performance

Recomputed arithmetic means of three offscreen High scene E runs per resolution at the 120 FPS target from [001](../classic-6a-001/high.csv) and [004](high.csv). Worst frame is the maximum.

| Resolution | Mean FPS 001 → 004 | 1% low FPS | p99 ms | Worst ms |
|---|---:|---:|---:|---:|
| 1080p | 119.43 → 112.92 | 98.24 → 68.56 | 9.82 → 13.03 | 12.05 → 41.25 |
| 4K | 119.51 → 113.33 | 100.28 → 73.18 | 9.46 → 13.03 | 12.15 → 17.41 |

[Previous](previous.csv) also slowed at both resolutions. High 4K mean reported GPU time fell from 2.23 to 2.10 ms. These measurements cannot identify a rendering cause. [Pacing data](pacing.csv) shows separate uncapped 1080p stalls of 564 and 1,001 ms. Compare raw frame indices with main thread waits and GPU traces under controlled conditions before changing quality.

### Visuals and networking

The Guardian opening still reveals a second player behind Panda at [5.13 s](combat-154.jpg) and [7.30 s](combat-219.jpg). Check occluder depth and opening width while rotating. [Lava](high-forge.jpg) has broader flow. [Ice](high-ice.jpg) hides the [previous leak](previous-ice.jpg) but lacks depth. The [Mac notes](mac.md) flag a pale Verdant ring.

Five loopback pilot logs show 22 samples each. Both [dual](dualGuest.csv) and [crowd](crowdGuest.csv) guests recovered after one retry and reached 794 packets. Hosts recorded no retries. The browser exchanged 452 frames and 35 inputs per Mac notes. WAN recovery, phone performance and sustained 120 FPS remain unverified. No new initial-cycle request.
