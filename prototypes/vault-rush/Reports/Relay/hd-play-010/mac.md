# Vault Rush · hd-play-010

**Quick suite passed. Player card needs a rendering fix.** Tested 30065b402b079ad111018379bb223f0e86c94171 on Apple M5 Ultra, macOS 27.2.1, Unity 6000.0.62f1 enhanced Metal standalone. All multiplayer was loopback. No timed suites. The separate Classic lobby audit used an isolated build with a local input and screenshot fixture alongside unchanged game code.

## Q1 · Pass

Worker exited 0. No player exception in 18 player logs, build or relay output, or the separate lobby logs. All five pilots passed with zero snaps and locked resets. Largest correction was 1.38061 m on dualGuest. Web received 443 frames and sent 33 input packets. All four native profiles and web produced 19 views each. Previous and High clip samples show combat and traversal to all four landings. High adds vault detail but haze reduces overview contrast and foliage obstructs the leaves view.

## P1 · Correct data, obstructed presentation

[Same seats at 1280×720](cards.jpg) show Unity left and web right, host, guest and bot from top to bottom. Tapping the host portrait, guest name and bot portrait opened AlexandriaWinter (Fox), Guest (Panda) and Mochi • Bot (Panda). Both empty fields showed None on all three. No equipped items were tested. Unity showed Guest for self, the signed-in account limitation for the other human and Practice bot for the bot. Unity was host and web was guest, so self changes sides. Web showed Try again for the remote host in this local room.

Players text draws over the portrait and controls. At 720p, Remove overlaps the Accessory value. In Unity6/Assets/RoomLobby.cs, Roster and Profile both call Over. Unity6/Assets/HudPaint.cs directs both to the same layer with text above art. Give the card a layer above all roster text or suppress the underlying text while open.

## P2 · Pass

Taps on the underlying sheet close, + Bot, Remove, guest name, Leave and Players left the same card open with three seats and no confirmation. The card × and Escape each returned to Players. A second Escape closed Players. Reopening after Escape or the sheet × showed no card.

[Before and after](closing.jpg) shows the guest watching the host remove a bot above, and the host watching a guest leave below. Both cards closed automatically and Players stayed open. The web Leave button was hidden, so these transitions were verified with two native clients.

## P3 · Bounds pass, readability fails

AlexandriaWinter displayed all 16 letters at 1280×720 and [1160×536](compact.jpg). The card's own text, portrait and close control fit within the edges at both sizes. At the smaller size the roster name runs across the portrait and + Bot intrudes beside ×. The underlying labels remain visible across all three cards.
