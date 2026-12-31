# Arcade • Mac verification 002

Status OPEN. Functional and visual checks only. Do not measure performance. Do not use the Vault queue or the ArcadePerformance watcher. Use a clean separate clone of the current prototypes/unity6-arcade tip, on an idle Mac with no other Unity build or player running. The launcher lock serializes Unity jobs.

With Node 22.18+ and licensed Unity 6000.0.62f1 with Mac support, from the repository root run

```sh
npm ci --ignore-scripts --no-audit --no-fund
node test_rules.js
ARCADE_CHECK=1 bash prototypes/shared-unity/play.sh arcade
WEB_ROOMS=1 LOCAL_SEATS=2 bash prototypes/shared-unity/play.sh arcade
```

1. Functional check: record whether ARCADE_CHECK_PASS appears and the ARCADE_MAGENTA lines for crown-clash and last-train. Inspect the Crown Clash and Last Train captures and confirm the seat bases are gold or wood, not magenta.
2. Web rooms, two windows: in Last Laugh choose Online room, create a room in one window and join with its code in the other. Add a bot, start, draw, drag a card in your hand, play to the end and deal again. Repeat in Hidden Alliance with two bots through one deal, including a bid, the partner call, a played card and the results screen. In Crown Clash (Settings, then Online room) play one deal with a bot, including a drag in the hand, a call and the reveals. In Last Train (Online room) ride one journey with four bots in quick play. Confirm each window shows only its own hand and private card.
3. Note any build errors, shader warnings in the player log, unreadable text, misplaced buttons or input that did not respond.

Record the tested SHA, Unity version, pass or fail, issues and up to 12 screenshots under prototypes/arcade/Reports/002 on prototypes/unity6-arcade only. Keep BenchRuns, caches, players, full logs and credentials out of Git. Skip if a 002 report already exists.
