# Crown Clash · Shark departure and first use

The baseline is b2e52784 on prototypes/unity6-crown. These captures come from local games on Apple silicon, Unity 6000.0.62f1 Metal and Chrome. No production rooms were used.

![Three departure samples](overview.jpg)

[Strength I](shark-1.jpg) · [Strength II](shark-2.jpg) · [Strength III](shark-3.jpg)

## What changed

- Each shark now observes the other targets’ bite pauses and speed recovery. Simultaneous bites share a pause. The three-loser high-card sequence lasts 6.592 s instead of 6.151 s. The one-target schedule stays intact.
- Each dive leaves a splash and trailing bubbles. The bite uses a water ring and fragments instead of the general bright flash. The penalty appears 300 ms after contact.
- Prepare the avatar strip while arranging cards. Bake mask pixels on a worker, upload textures on the main thread, prepare the backdrop and include verdict sounds in the cue preparation.
- Warm the pure scoring and reveal planner on Mono using isolated inputs. Calculate the 256 × 256 water field off-thread after reading the palette on the main thread. Late joins have a synchronous fallback.

## Reading the images

Each row compares web, previous Metal and revised Metal at the same nominal point after fusion. Six seats, three losers, seven samples per strength from 3.16 to 5.68 s. Unity practice and web use independent clocks, names, avatars and particle seeds. The late dives are still worth checking by eye. Water tint, table exposure, spray density and individual particle paths differ. Full-frame mean absolute RGB error against web at 422 × 195 using box downsampling of 1688 × 780 captures is a directional check only. Lower is closer.

## Frame timing

Fresh player per run, same six-seat local room scenario, Wolf III first then Shark III, three targets each. No screenshots during timing. Disk and driver caches were left intact. Frame intervals in ms include scheduling and presentation. Merge is the maximum around the champions’ merge, −2.05 to −1.90 seconds before attack. Live is the first observed creature render. Overall peak and counts include the initial reveal through 450 ms past verdict. FPS and attack peak cover only the attack before verdict. This is a roughly 60 Hz test, with no separate GPU timings.

Base is the prior build. Check adds visual fixes and early asset preparation. Surf is the final build with planner warmup and asynchronous water preparation. One intermediate trial with planner warmup alone measured 42.69 ms first reveal, 22.25 ms merge and 32.10 ms peak during the shark round. It is excluded from the three-run medians.

| Build | Round | Reveal | Merge | Live | Overall peak | Attack FPS | Attack peak | >25 ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Base 1 | wolf | 47.26 | 34.41 | 21.95 | 47.26 | 58.89 | 21.95 | 4 |
| Base 2 | wolf | 48.44 | 33.37 | 20.21 | 48.44 | 58.97 | 26.25 | 6 |
| Base 3 | wolf | 47.09 | 41.92 | 20.54 | 47.09 | 58.99 | 27.35 | 5 |
| Base median | wolf | 47.26 | 34.41 | 20.54 | 47.26 | 58.97 | 26.25 | 5 |
| Base 1 | shark | 22.72 | 20.89 | 18.66 | 23.90 | 58.99 | 21.34 | 0 |
| Base 2 | shark | 18.37 | 20.98 | 17.49 | 24.87 | 58.99 | 21.58 | 0 |
| Base 3 | shark | 19.73 | 19.75 | 17.34 | 39.27 | 58.99 | 22.67 | 1 |
| Base median | shark | 19.73 | 20.89 | 17.49 | 24.87 | 58.99 | 21.58 | 0 |
| Check 1 | wolf | 44.61 | 26.67 | 21.05 | 44.61 | 59.00 | 24.07 | 2 |
| Check 2 | wolf | 50.48 | 23.93 | 23.33 | 50.48 | 58.97 | 23.33 | 3 |
| Check 3 | wolf | 46.53 | 26.43 | 20.17 | 46.53 | 58.95 | 20.67 | 3 |
| Check median | wolf | 46.53 | 26.43 | 21.05 | 46.53 | 58.97 | 23.33 | 3 |
| Check 1 | shark | 18.59 | 19.01 | 16.98 | 31.61 | 58.99 | 21.35 | 2 |
| Check 2 | shark | 17.56 | 19.14 | 17.60 | 24.35 | 58.99 | 21.34 | 0 |
| Check 3 | shark | 20.10 | 18.27 | 16.95 | 25.41 | 59.00 | 21.39 | 1 |
| Check median | shark | 18.59 | 19.01 | 16.98 | 25.41 | 58.99 | 21.35 | 1 |
| Surf 1 | wolf | 42.94 | 21.13 | 24.64 | 42.94 | 58.75 | 28.02 | 4 |
| Surf 2 | wolf | 39.83 | 27.34 | 20.49 | 39.83 | 58.92 | 23.88 | 3 |
| Surf 3 | wolf | 42.84 | 26.48 | 22.04 | 42.84 | 58.97 | 22.04 | 4 |
| Surf median | wolf | 42.84 | 26.48 | 22.04 | 42.84 | 58.92 | 23.88 | 4 |
| Surf 1 | shark | 19.06 | 21.38 | 18.88 | 22.61 | 59.00 | 21.71 | 0 |
| Surf 2 | shark | 19.36 | 21.21 | 17.55 | 30.43 | 59.04 | 21.55 | 1 |
| Surf 3 | shark | 18.57 | 19.46 | 18.99 | 24.63 | 59.05 | 22.72 | 0 |
| Surf median | shark | 19.06 | 21.21 | 18.88 | 24.63 | 59.04 | 21.71 | 0 |

## Findings

- All 21 samples reduced the web image difference. Strength I averaged 34.59 → 29.76, II 34.39 → 31.48 and III 41.86 → 37.58. Bright white impact flashes no longer obscure the sharks. The last dive is still earlier in some samples and the web spray is denser.
- Median cold reveal improved 9% and merge improved 23%. A visible 40–43 ms cold reveal remains. The median first visible creature frame actually increased by about 1.5 ms for wolf and 1.4 ms for shark. Attack throughput was effectively unchanged. The second final run had one 30.43 ms shark setup interval. Do not treat this as a hitch-free result.
- Verified the 12-seat single-target strength III path separately. An independent 1 ms formula sweep checked monotonic time and bite alignment across 198 combinations of target counts, indices and card counts.
- Build and smoke checks passed for 46 roster assets, 14 gear assets and 30 deals. Existing CS0642 in CrownPredictionTable.cs line 60. No player exceptions observed. Chrome’s local analytics script was unavailable. No mobile timing claim.
