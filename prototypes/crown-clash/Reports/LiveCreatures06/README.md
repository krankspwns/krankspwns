# Crown Clash · Live creatures on Mac

Tested **8de43967a52a9ad9678b4041fc269558d0537d1c** on Apple M5 Ultra, Unity 6000.0.62f1 standalone Metal, 1688 × 780. Web was local Chrome at 844 × 390 and DPR 2, built from the same revision.

**PASS for live rendering and three simultaneous losses in all 21 combinations.** First-use hitches exceed the 60 FPS frame budget. Visual differences remain. No Unity compilation errors or player exceptions observed.

## Three simultaneous losing seats
Six seats. The first row had three tied low cards, one to three tied aces and enough middle ranks to fill the table. Each style used its own round. The room used the local game API and authenticated seats on loopback. Unity practice used a seeded local CrownMatch deal with the same high-card ranks. This is a rendering check with controlled deals, not a public multiplayer test.

Each sheet reads left to right as **web room · Unity room · Unity practice**. Read down for arrival, attack and departure at each strength. Times are nominal seconds from the start of the attack after fusion. The web driver observed AttackCast.enter and Unity sampled its own strike clock. These are phase comparisons. Exact particles, timing, practice names, avatars and calls differ. All visuals are from the actual clients. The test driver and timing probes were local, outside tracked game code.

[Wolf](wolf.jpg) · [Fox](kitsune.jpg) · [Eagle](eagle.jpg) · [Dragon](dragon.jpg) · [Kraken](kraken.jpg) · [Ninja](ninja.jpg) · [Shark](shark.jpg) · [Other table sizes](seats.jpg)

## First live frame and throughput

Separate pass without screenshots, web renderer or clock seeking. One normal playback per creature in a single player process, strength 3 with three losses. The room fixture advances prediction waits only. The game prepares assets during the card turn. Each style was new to the process, with shared resources reused after wolf.

**First frame** is the wall interval from the previous end of frame to the first end of frame with a successful live creature draw (beastsDrawn increased). Includes frame pacing and all other player work. **Onset** is game time since the attack started at that frame. The shark starts underwater with fins and the live body breaches at about 2.03 seconds. **FPS** is frames divided by summed real frame intervals from attack start to the end of the fight, at default player pacing. Draws count successful live creature calls, including multiple targets. These short samples measure the user-visible frame cadence, not GPU-only cost, process startup or sustained uncapped performance.

| Creature | Tier | Losers | First frame ms | Onset ms | Frames | FPS | Worst ms | Live draws |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| wolf | 3 | 3 | 43.20 | 12 | 232 | 58.22 | 43.20 | 355 |
| kitsune | 3 | 3 | 42.13 | 13 | 240 | 58.52 | 42.13 | 394 |
| eagle | 3 | 3 | 35.09 | 12 | 263 | 58.78 | 35.09 | 435 |
| dragon | 3 | 3 | 36.67 | 12 | 265 | 58.55 | 36.67 | 566 |
| kraken | 3 | 3 | 31.34 | 112 | 242 | 58.53 | 31.34 | 363 |
| ninja | 3 | 3 | 37.26 | 13 | 338 | 58.66 | 37.26 | 271 |
| shark | 3 | 3 | 22.93 | 2030 | 361 | 58.67 | 36.58 | 402 |

Every first live frame here exceeded a 16.67 ms budget. The average of each attack is near the 60 FPS target, but first use still has a hitch. Profile the synchronous mesh creation, texture upload, shader initialization and first draw separately before attributing cost or reducing quality.

### Additional practice samples · first live frame in ms

In a second process the practice driver advanced the reveal to 250 ms before the strike and let the first live draw run before taking pictures. Order was the rows below, completing one tier before the next. These are accelerated QA samples with less warm-up, separate from the uninterrupted playback above.

| Creature | Strength 1 | Strength 2 | Strength 3 |
|---|---:|---:|---:|
| wolf | 139.80 | 33.36 | 36.35 |
| kitsune | 43.88 | 42.18 | 36.32 |
| eagle | 36.41 | 36.43 | 34.27 |
| dragon | 37.68 | 20.16 | 25.32 |
| kraken | 31.84 | 25.34 | 27.80 |
| ninja | 27.03 | 15.87 | 13.39 |
| shark | 24.30 | 22.24 | 23.78 |

The accelerated first wolf frame took 139.80 ms. Repeating Wolf I in a fresh player with the full room reveal and no screenshots gave **68.84 ms** for the first live frame and 58.18 FPS across the attack. One run per condition cannot isolate the cause.

## Visual findings and limitations

- The three-target captures show clear changes of costume, colours and effects across tiers. Small, overlapping targets can be difficult to read. Unity darkens the table more strongly. The cards, web damage multipliers and some bright impact streaks are particularly different at departure.
- The ninja's first star appears close to the face in both clients. The far hand is partly obscured. Kraken arms reach across the play area, but exact card contact is hard to verify through overlapping bodies. The shark water reaches the bottom and the 12-player bite travels to the left edge. In the two-player stills the wolf approaches with different facing. The impact faces the same way. A frame-stepped comparison would be needed to distinguish a trajectory difference from a timing offset.
- Extra Unity practice checks covered 2, 3 and 12 seats beside corresponding web room layouts and reduced motion on Ninja III. With reduced motion the clock skipped to the verdict and the draw count stayed constant. The separate two-row and mid-attack exit checks were outside the requested open items.

## Diagnostics

- A local QA launcher file initially occupied the cold-run output path (EEXIST). Renamed the launcher before starting that player. The completed normal-speed retest logged no errors.
- CS0642 at CrownPredictionTable.cs(60,17), an empty if(late) statement before an else. No changes to game code.
- Local Chrome reported a 404 for /_vercel/insights/script.js. The local host does not serve Vercel analytics. No gameplay script exceptions observed. A web-only capture cleanup tried to read a nonexistent Unity log after the two-seat screenshots were saved. Removed the log read from that driver and verified the saved images.
- The first room fixture reused the same round number for successive tiers. GuestStrike.Bind can keep a completed row for the same deal and row. Eagle III, Kraken III and Shark II initially showed the previous tier. Those captures were excluded and repeated with distinct deal numbers. This was a test fixture issue.
- Published after the phone change at 8165cc56 landed. Only 8de43967 was tested. No mobile build is covered.
