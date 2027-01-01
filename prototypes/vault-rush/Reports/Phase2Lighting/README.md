# Vault Rush · Phase 2 lighting review

2 January 2027 · Apple M5 Ultra · Unity 6000.0.62f1 · macOS Metal standalone

## Findings

Keep the High lighting changes. The HD overhead camera gains the most. Reduced distance haze brings the islands, their links and the vault back into view together. In close shots the deeper shadows are subtle. The court telegraph and character faces remain readable. Classic retains its stylized palette. Near-black coverage in the forge rose from 2.92% to 3.88% (display luma ≤5/255). The hot spot under the HD diamond and the soft water at the arch still need art review.

The 4K uncapped runs drifted down in both groups. The ranges overlap (820–866 and 797–868 FPS). No convincing throughput win or sustained slowdown. The 1080p capped 0.1% low slipped despite stable averages. Capped 4K also lost 2.7 FPS at the 1% low. See [individual runs](runs.csv) for all spikes, including the worst frame in each sample.

|HD High|Before FPS|After FPS|Change|1% low|0.1% low|GPU ms|P99 wall ms|
|---|---:|---:|---:|---:|---:|---:|---:|
|1080p uncapped|1054.50|1068.34|+1.31%|480.9 → 491.7|347.7 → 366.5|0.798 → 0.797|1.74 → 1.72|
|1080p 120|118.98|119.18|+0.16%|94.0 → 94.0|82.7 → 78.5|1.354 → 1.358|9.61 → 9.47|
|4K uncapped|857.46|845.85|-1.35%|464.4 → 472.3|358.6 → 362.8|2.032 → 2.066|1.83 → 1.82|
|4K 120|118.57|117.60|-0.81%|92.1 → 89.4|83.4 → 81.4|3.100 → 3.096|10.12 → 10.72|

## Method

Baseline at 4621d9b3 reused the hd-play-017 release binary from deaf08fe. Unity6 and Tools/benchmark were identical between those commits. Run each revision in a separate clean copy. Set VAULT_PHASE6=1 and run `bash Tools/benchmark/lab.sh lighting build plus`. Use VAULT_PROFILE=high and VAULT_MAP=hd with `bash Tools/benchmark/lab.sh lighting native plus polished`. For screenshots use modes inspect and capturePolished, then inspect with VAULT_MAP=classic in a separate output folder.

Lab.cs workload E animates 12 avatars, two Guardians and attack effects. Each test warms up for 15 seconds and samples 60 seconds three times. The camera targets a 4× MSAA 1920×1080 or 3840×2160 texture. VSync is off. FPS is frame count divided by elapsed time. Low FPS uses the reciprocal of mean frame time in the slowest 1% or 0.1% of samples, rounded up in count. Table values are medians across runs. CPU/GPU values use positive Unity FrameTimingManager samples. GPU readings exceed wall intervals in 4K uncapped, so treat these counters as diagnostics and use wall time for FPS. Results measure offscreen rendering. Display presentation, multiplayer, phones and thermal attribution are untested. Classic is visual only. Both builds emitted thread finalization messages on player exit.

## Rendering changes

High and Ultra use height-sensitive haze, a narrower sky reflection on exposed HD gold, lower baked lamp and halo intensity, adjusted Classic gold, and tighter shadow bias. High places its first split at 34%. The runtime volume keeps the existing film curve with bloom intensity 0.15, scatter 0.42, exposure −0.09 EV, contrast +6, saturation −2 and vignette 0.095. No additional tone mapper, scene geometry or external post-processing package. Guidance from Unity light-scene and urp-postprocessing at e1193de. High was the measured profile. Ultra remains unverified.

## Matched captures

![hd-overview comparison](hd-overview.jpg)

![hd-verdant-bridge comparison](hd-verdant-bridge.jpg)

![hd-gold comparison](hd-gold.jpg)

![action-9 comparison](action-9.jpg)

![classic-gold comparison](classic-gold.jpg)
