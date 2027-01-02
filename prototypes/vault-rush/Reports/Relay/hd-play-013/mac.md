# Vault Rush · hd-play-013

## Q1 · Pass

Tested 0611a9e59bc81cfe71e3b6e62cc7c5df15fd69ab on Apple M5 Ultra, 256 GiB, macOS 27.2.1, Unity 6000.0.62f1 Metal standalone. Quick suite exited 0 with no exceptions in the 18 player logs. No timed suite. All five native pilots passed with zero snaps or locked resets. Largest correction was 1.29532 m on dualGuest. The web peer received 443 frames and sent 35 inputs.

All five profiles including web produced 19 views apiece. Sampled frames from both 12 s combat and 48 s traversal sequences show clearer stonework and more detailed vegetation on High. Haze still reduces contrast in the High overview.

Both builds used the native Git/LFS launcher. Neither required the LiveKit camera metadata or native library workaround. Unity normalized the package lockfile. The generated copy was retained locally and the tracked file restored to its verified pre-run bytes.

## Loopback UI checks

A separate build of the same revision in ignored scratch space used simulated pointer and keyboard input, temporary preferences, disabled external browser launches and frame capture. The account servers used in-memory fixtures. The paired size comparisons show 1280×720 on the left and 1160×536 on the right.

### C1 · Opaque panels pass, header overlap remains

[Host, guest and bot](cards.jpg) show no Players names, Remove, + Bot or bot controls through the card at either size. The host name AlexandriaWinter fits in full. [Remove and Leave](dialogs.jpg) and the [account, Friends and shop sheets](lobby.jpg) also hide the content beneath them. The solid backing extends slightly beyond rounded edges, leaving stepped dark corners.

Separately, on the signed-in 1280×720 [Mochi card](friendship.jpg), the TestPilot chip portrait overlaps the top-right close button. RoomHUD.cs draws AccountChip after RoomLobby.cs draws Profile. Keep the header below the card layer or hide it while a card is open.

### F2 · Pass on loopback, singular case simulated

TestPilot and Mochi became friends by code and joined one lobby. [Card sequence](friendship.jpg) shows Already friends, Joined Sep 2026, 3 matches and 1 win. After Remove and Sure?, the first reopening showed Add Friend without viewing another player. TestPilot sent a new request, Mochi accepted on TestPilot’s card, and reopening Mochi showed Already friends. After that check, a client-only copy of the profile with one win in one match rendered [1 match · 1 win](profile.jpg). Neither seeded account had one match. The server records were unchanged.

### A1 · Pass

On the same fresh site.cjs instance, the [web account](profile.jpg) opened as TestPilot with 60 Crowns. Chrome reported no console errors or uncaught page errors through the stats view. No fixture edits.

### S1 · Item passes, pack visual check only

On fresh account.cjs, [both confirmations](royals.jpg) hid all underlying prices and catalogue text at both sizes. Phoenix showed 200 Royals and a projected balance of 50. The fixture disables checkout, so the isolated client selected the first listed pack directly for a visual preview of RoomShop.cs RoyalReview. It showed 100 Royals for S$1. The normal pack entry path remains unverified. [Cancel dismissed each dialog](cancels.jpg). The balance stayed at 250 Royals. No top-up, browser or purchase button was pressed.

Gray masks cover local test codes in the evidence. The five supplemental player logs also contained no exceptions.
