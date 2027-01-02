# Crown Clash: attacks and avatars measured against the web

Both versions play side by side as the same player, in the same room, with the same cards (tool: `../../compare`).
In every picture the web is above or on the left, and Unity is below or on the right.

## What was wrong

- **Blurry attacks:** Unity was resizing and compressing the attack pictures. They are now exact copies.
- **Effects:** sparks, smoke, rings, lightning, seals and the joining of hands were soft stand-ins. They now use the web's own numbers, order and timing (`CrownSparks.cs`, `CrownSeals.cs`, `export-sparks.cjs`, `export-seals.cjs`, `export-fuse.cjs`).
- **3D avatars:** they had their own light and poses, and were brightened twice in browsers. They now use the web's lighting, eye and pose data (`export-studio.cjs`).
- **Flat avatars:** redrawn from the web's pictures at a higher resolution (`export-faces.cjs`).
- **Seats** now run in the web's order. The loser's card keeps its damage and the winner's card its gold edge.

## Measured

Tone and position match, averaged over the attack, then fine detail against the web (100% is equal).

| Attack | Rank | Match | Detail |
| --- | --- | --- | --- |
| Dragon | 1 | 95.1% | 109% |
| Dragon | 2 | 93.9% | 106% |
| Hammer | 1 | 92.6% | 111% |
| Ice | 3 | 93.0% | 104% |
| UFO | 2 | 93.4% | 106% |
| Swords | 3 | 92.0% | 113% |
| Comet | 1 | 92.1% | 117% |
| Eagle | 1 | 94.6% | 109% |
| Thunder | 2 | 93.1% | 104% |
| Meteors | 1 | 92.9% | 126% |
| Shark | 1 | 95.0% | 113% |
| Ninja | 2 | 93.9% | 106% |
| Black hole | 3 | 91.6% | 102% |
| Cannon | 3 | 92.0% | 106% |
| Katana | 2 | 93.3% | 106% |
| Foxfire | 3 | 92.1% | 114% |
| Wolf | 1 | 95.3% | 120% |
| Cards | 2 | 94.2% | 113% |
| Kraken | 3 | 92.8% | 110% |
| Foxfire, Safari engine | 1 | 94.1% | 97% |
| Hammer, Safari engine | 2 | 93.3% | 93% |

Each attack was measured at one or two of its three ranks, over several builds during this work; small fixes to rings, the gold edge and your own avatar's place came after some of them. Sparks are random in both versions, so 100% is not possible.

## Avatars

All 45 avatars a player can use were captured flat and in 3D in both versions and compared by eye. The Spade King, for game masters only, was not.

## Also run

No Unity errors in: a four-player round of four rows, practice, seven quick taps and turning your own card, a Last Train match, twelve cards of Hidden Alliance. Joker Bomb and Museum Hide and Seek were only opened.

## Still different

- While two or three hands join, glows are a little paler than on the web.
- Seats leave room for the buttons on the right; on the web the last seat goes under them.
- "Everyone's calls" stands where the web has "Classic view", which was removed on purpose.
- Legendary flat avatars have a grey rim where the web has a soft purple glow.

## Download

The start-up download is about the same as before (86 MB). The large attack pictures, 40 MB, come separately in the background once the table opens.

## Not tested

A real phone, sound by ear, and the Mac, iPhone and Android builds of this change.
