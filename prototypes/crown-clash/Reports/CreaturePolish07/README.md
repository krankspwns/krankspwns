# Crown Clash · creature effects and first-use timing

Mac Studio, Apple M5 Ultra · Unity 6000.0.62f1 native Metal · 1688 × 780 · base 623e423a compared with the game code in this commit.

![Web reference, before, after](overview.jpg)

[Wolf](wolf.jpg) · [Fox](kitsune.jpg) · [Eagle](eagle.jpg) · [Dragon](dragon.jpg) · [Kraken](kraken.jpg) · [Ninja](ninja.jpg) · [Shark](shark.jpg)

### What changed

- Keep more card detail behind the attack, reveal it on the first hit and display the penalty at each struck hand. Match the central hand's facing threshold for the wolf. Match the shark's first-bite feedback, swelling wave, depth colours and breach spray. No scoring or seat rules changed.
- Prepare geometry and sound samples on workers. Start during the card reveal, stagger preparation past initial board layout and submit a hidden draw before the strike. Unity mesh, material, audio clip and GPU operations stay on the main thread. The visible draw counter excludes the offscreen pass. A late load can still use the existing painted fallback. No quality settings or resolution reductions.

### Normal-speed local room · before → after

One fresh process per build, one high-card reveal per creature, strength III, six seats with three losers. Local room API, identical first-row ranks and style order, prediction waits advanced, normal attack timing. No screenshots in these measurements. Default pacing. Live frame means the wall interval between the two end-of-frame callbacks around the first successful visible live draw. It includes pacing, CPU and GPU scheduling. It does not isolate GPU cost. Shark breaching comes after a fin sequence.

Worst reveal includes row setup, card flips and fusion before the cast. Worst attack and FPS span the cast to the scheduled end of the fight, excluding the verdict. The last column counts all intervals over 25 ms in the entire measured row. Short single passes can vary with OS scheduling.

| Creature | First live frame ms | Worst reveal ms | Worst attack ms | Attack FPS | Frames >25 ms incl. reveal |
|---|---:|---:|---:|---:|---:|
| wolf | 41.28 → 19.09 | 51.59 → 43.71 | 41.28 → 31.11 | 58.21 → 58.73 | 7 → 3 |
| kitsune | 43.99 → 18.36 | 23.28 → 21.88 | 43.99 → 21.38 | 58.53 → 58.99 | 2 → 0 |
| eagle | 39.39 → 20.36 | 24.01 → 23.26 | 39.39 → 20.56 | 58.75 → 59.01 | 1 → 0 |
| dragon | 29.55 → 18.16 | 22.71 → 23.95 | 29.55 → 20.00 | 58.78 → 59.00 | 2 → 0 |
| kraken | 28.67 → 17.60 | 23.02 → 24.62 | 30.23 → 21.67 | 58.76 → 59.01 | 3 → 0 |
| ninja | 36.51 → 20.01 | 24.11 → 24.71 | 36.51 → 22.14 | 58.65 → 59.00 | 2 → 0 |
| shark | 24.13 → 16.97 | 28.02 → 23.62 | 34.42 → 23.61 | 58.86 → 58.99 | 3 → 0 |

Mean first live frame 34.79 → 18.65 ms (46.4% reduction). Median 36.51 → 18.36 ms. 7 samples per build.

### Accelerated practice · first live frame in ms

Same scripted Unity practice deals before and after. Each reveal jumps to 250 ms before the attack, then runs through the first live frame before any screenshots. This stresses short preparation windows. Order is down each column. The first wolf is the first creature in the process. These numbers cover the first live frame only. Capturing PNGs later in the sequence makes whole-attack FPS unsuitable here.

| Creature | I before → after | II before → after | III before → after |
|---|---:|---:|---:|
| wolf | 66.51 → 43.61 | 33.90 → 17.84 | 34.78 → 18.08 |
| kitsune | 43.62 → 20.12 | 39.94 → 17.00 | 42.47 → 21.72 |
| eagle | 38.42 → 19.63 | 26.72 → 19.66 | 35.40 → 17.61 |
| dragon | 19.13 → 20.00 | 24.20 → 17.21 | 26.60 → 17.35 |
| kraken | 31.20 → 18.41 | 29.00 → 17.32 | 27.58 → 17.16 |
| ninja | 29.02 → 13.22 | 16.11 → 17.21 | 27.64 → 17.12 |
| shark | 20.81 → 17.33 | 22.39 → 16.74 | 22.67 → 17.78 |

Mean first live frame 31.34 → 19.15 ms (38.9% reduction). Median 29.00 → 17.61 ms. 21 samples per build.

### Visual comparisons

Each sheet has the prior local Chrome room reference, original Unity practice and revised Unity practice. Both Unity versions use the same seed, 21 creature and tier combinations, three targets and three nominal attack times. The room reference is from the preceding verification at 8de43967. Character names, seats, independently animated particles and clocks differ. Each set of original PNGs is 1688 × 780. Compare the two Unity columns for changes.

Mean absolute RGB difference to the web reference in 8-bit channel values, downsampled by box filter to 422 × 195. Lower is closer in colour and composition. This is sensitive to motion, layout and the different room occupants. It cannot establish art or animation parity.

| Creature | Before | After | Frames closer |
|---|---:|---:|---:|
| wolf | 37.73 | 33.42 | 7/9 |
| kitsune | 39.15 | 35.74 | 8/9 |
| eagle | 33.25 | 31.23 | 7/9 |
| dragon | 39.35 | 34.83 | 9/9 |
| kraken | 29.46 | 28.77 | 6/9 |
| ninja | 38.24 | 35.63 | 9/9 |
| shark | 30.22 | 32.35 | 6/9 |
| Overall | 35.34 | 33.14 | 52/63 |

### Final shark check and remaining differences

The full seven-creature benchmark was recorded before the final shark-only colour and depth adjustment. A test image showed Metal applying an extra transfer to the water. The corrected texture uses sRGB sampling and compensates for overlapping waves. The comparison sheets and RGB measurements use the revised water. The follow-up shark room pass starts in a fresh process without any preceding creature. The first draw is after the fin sequence. The sample covers the frame containing that draw, not startup time.

- Every creature registered successful live draws in practice at all three strengths and in the three-loser room check at strength III. The 2-, 3- and 12-seat practice samples also ran. Reduced motion skipped Ninja III. No compile errors or player exceptions observed. CS0642 in CrownPredictionTable.cs remains.
- Attack onset is noticeably cheaper. Hitching is still possible. The first wolf reveal remains above budget and the practice wolf was sensitive to shortening the warm-up. Keep first use under review on mobile.
- Exact particles, hand occlusion, the underlying characters and the fading of each strike still differ from web. The score uses the native font and a simpler backing. The seven-creature checks cover effects and rendering. They do not certify full game parity.

The fresh shark III run after the colour adjustment registered 403 live draws, 19.30 ms for the first live frame at 2.046 seconds, 58.97 FPS over 363 attack frames and 26.18 ms for its worst attack frame. This single-creature run has a different warm-up order and is reported separately. All three shark arrivals and attack frames moved closer by RGB difference. All three departures moved farther away. The earlier number timing, bright burst, overlap and colour of the fading water remain visible differences.

Across the seven paired normal-speed tests, frame intervals longer than 25 ms fell from 20 to 3, including the reveal. The worst remaining interval was 43.71 ms during the first wolf reveal.
