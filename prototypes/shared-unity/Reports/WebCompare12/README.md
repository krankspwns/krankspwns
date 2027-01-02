# Joker Bomb: Ziyi's version in the browser build

Merges `prototypes/unity6-arcade` (`872d15bf`) into the browser branch. Her gameplay, arena and screens are kept.

- `1-online-match.jpg`: one online match. The first two pictures are the host in Chrome, then the guest in Safari's engine, then both podiums.
- `2-practice.jpg`: first screen and practice. The second and third pictures are Safari's engine.

## Changed while merging

- The top strip in a match is gone. The message, scores and buttons sit on small dark plates at the edges of the screen.
- Scores, names over heads, messages and hints are larger. "[Bot]" is left off names during a match.
- The "Card game" button is gone, because that game was retired.
- Vibration works in Android browsers. iPhone browsers don't offer it, so the setting is hidden there.
- The old test ring and its checks are gone with her new arena.

## Checked on a Mac, at phone size (844 x 390)

| Check | Result |
| --- | --- |
| Online match, Chrome host and Safari-engine guest, two bots, one round | Finished, same podium on both, no console errors |
| Practice in Chrome and in Safari's engine | No console errors |
| Frame rate in the browser | 60 a second on this Mac. Slowest 1% of frames: 17 ms Chrome, 31 ms Safari's engine |
| Joker Bomb rules: room against Unity | 12 bot matches agree |
| Joker Bomb room test | Failed once while eight suites ran together ("a slow phone's jump is never cut short"), then passed three times |
| Arcade practice checks, shared room tests, Museum tests | Passed |
| Crown Clash, Last Train and Hidden Alliance online beside the web | No console errors |
| Museum Hide and Seek | Opened only |

## Not tested

- A real phone, sound by ear, and vibration on a device.
- The five-game arcade app itself was not rebuilt.
- The Chinese text of the new Joker Bomb screens was not looked at.

## To know

- A private test server that was started before this merge keeps the old rules until it is restarted. Practice works without it.
- The room rules changed (`lib/joker-bomb-rules.js`, `api/joker-bomb.js`). The live site keeps the old rules until this reaches `master`, so this version can't play online there yet.
- When the camera is near the wall, scenery can still block part of the view.
- The menus still have circus curtains, while the arena is a casino.
