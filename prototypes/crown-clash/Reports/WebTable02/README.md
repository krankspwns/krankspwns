# Web card table · Mac check

Tested commit: `6e94dbce4a81637f7aac3b46bc5957ec24d9610d`, branch `prototypes/unity6-crown`. Apple M5 Ultra, macOS 27.2.1, Unity 6000.0.62f1, Metal.

**Build: pass.** `bash prototypes/shared-unity/play.sh crown-clash` compiled first time with no errors. `CrownInk.shader` compiled and was included. No source was changed.

**Overall: fail against the web.** The table, lobby, predictions and podium are close. Two things stand out: no hands hold the cards, and every reveal leaves the table for an older screen.

| # | Item | Result |
| --- | --- | --- |
| 1 | Lobby, 2 and 8 players, empty chairs | Pass, with differences |
| 2 | Arranging, locked hand, predictions picked and skipped | Pass, with differences |
| 3 | Every row at 3, 7 and 12 players | **Fail**: hands missing, reveal uses the old screen |
| 4 | Late-player banner, large and small | **Partial**: small works, large was never seen |
| 5 | Podium: winner, tie, more than three players | Pass, with differences |
| – | Avatars no longer pale | Pass by eye |
| – | No opponent card visible before it opens | Pass |
| – | No console errors | Pass |

Method: one seat in a loopback room was held by the web page and the Unity player together, so both show the same view. Web 844×390 at 2×, Unity 1688×780. The web side is this branch's own `public/`, which matches current master for this game. Moves were sent through the room. A test-only capture script, not committed, took the Unity pictures. In each picture web is left, Unity is right.

## Main problems

1. **No hands on the cards.** Opponents show a small gold block left of each card. Your own hands are missing. Every table size and row is affected. Likely cause: in `CrownTable.cs:128` the texture start for the left and right hand is swapped (`side<0?0:1` should read `side<0?1:0`), so both sides sample outside the picture. Not changed, not tested. [Close-up](hands-closeup.jpg).
2. **Opening a row jumps to the older screen.** It has "Motion on / Effects on" buttons, blue-grey boxes, tiny cards and black bars at both sides. The web stays on the green table, turns each card in place, then plays a full-screen attack scene. Unopened cards are plain cream rectangles. [3 players](n3-r1-during.jpg), [7 players](n7-r1-during.jpg), [12 players](n12-r1-during.jpg), [attack](n12-r4-after.jpg).
3. **The old screen's title is one row ahead.** It says "Reveal / Low" while row 1 (High) is still opening, and names the winner before the last row has opened. [Row 1](n7-r1-during.jpg), [row 4](n7-r4-during.jpg).
4. **No row result.** The web shows who lost, the penalty, who called it and the coin change. Unity goes straight to the next row. The "Next up: Row 2" card is missing too. [Row 1 to 2](n7-r2-before.jpg).
5. **Large late-player banner not seen.** It only shows on the table in the first 2.6 seconds after everyone is ready. Predictions still covered the screen at that point, even when everyone answered at once. The web shows it large for the whole time. [Web large, Unity small](late-t2.jpg).

## Other visible differences

**Lobby** ([1](lobby-p1.jpg), [2](lobby-p2.jpg), [8](lobby-p8.jpg))
- Shop button with the coin count is missing. Unity shows your avatar there and again in the right-hand rail.
- "Switch game" is missing.
- Icons are missing on No timer, Jokers on and Edit rules. The avatar-change badge is missing.
- Unity has Start game in view. The web needs scrolling. Chairs are smaller, and all 12 fit.
- The background is darker, with only one faint card symbol. Room code gold is darker and browner.

**Arranging and locked** ([arranging](n3-arrange-half.jpg), [locked](n3-locked.jpg))
- No "ROUND 1" opening title.
- Trophy counts under the names are nearly invisible.
- Ready panel names who is missing ("Waiting for Bo, Cy"). The web says "Waiting for 2 more players". The HOST tag is gone once ready.
- Unity fits the cards on screen. The web cuts them off at the bottom.

**Predictions** ([open](n3-predict.jpg), [picked](n3-predict-picked.jpg), [12 players](n12-predict.jpg))
- Picked and skipped calls show correctly. Skipping does not fade the row's players, as the web does.
- Unity adds a Hide button, seconds left and Table chat. The web shows "No guesses yet".
- Row 3 text is "10.5 · Over Loses" instead of "Closest To 10.5 (Over Loses)".
- Panel is flat grey instead of blue glass. Chat buttons cover its right edge.

**Table** ([3](n3-r1-before.jpg), [7](n7-r1-before.jpg), [12](n12-r1-before.jpg))
- Numbers 2, 3 and 4 in the row tracker cannot be read until reached.
- "Your calls" / "Everyone's calls" is missing.
- HIDDEN and OPENED tags overlap the bottom of the card and are faint. OPENED has no tick.
- Opponent panels have hard edges and look darker. Avatars are smaller, and names are yellow instead of white.
- At 12 players Unity uses two rows with small round portraits and small cards. The web uses one row with full figures and larger cards, but its last player is hidden behind the chat buttons. Unity shows all 12.
- No turned card was cut off, and no panels overlapped on the table.

**Podium** ([winner](win-podium.jpg), [tie](tie-podium.jpg), [7](n7-podium.jpg), [12](n12-podium.jpg))
- Coin rewards (+10 C, +5 C) and the second-place trophy are missing. The winner has no glow.
- More than three players: the rest are a small grey text line at the top. With 12, it runs into the light beam.
- In a tie the two winners can stand on opposite sides from the web.
- Unity fits the podium on screen and adds Deal now. The "Final Board" title and round recap are missing.

Nothing was pink or blank.

## Timing

Unity picked up new lobby players about 2 seconds after they joined. Some pairs therefore show Unity one step behind: see [12 locked](n12-locked.jpg). During reveals the web plays its full attack scene while Unity has already moved on, so "strike" and "after" pictures are the same moment in time but not the same step.

## Console

Unity: no errors, exceptions or missing-resource messages. Web: one 404 for the hosting analytics script, which the local test server does not have. No script errors.

## Not tested

- Real clicks and dragging cards in the Unity window.
- A late player joining mid-round, the timer version of the banner, voice and sound.
- Avatar colour was judged by eye, not measured. Last Train's avatar finish is not on this branch.
- Each row at every table size was captured, but the turning animation itself is not shown frame by frame.
