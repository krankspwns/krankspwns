# Crown Clash · fixes after WebTable02

Tested code: `d34319c0`. Unity 6000.0.62f1, macOS Metal, 844×390, local rooms only. Left is web, right is Unity. Cards turn in real time, so some pairs are a moment apart.

| Check | Result |
| --- | --- |
| Online, 3 players, full round ([pictures](online-3.jpg)) | Pass, 37 pairs, no Unity errors |
| Online, 7 players ([pictures](online-7.jpg)) | Pass, 36 pairs, no Unity errors |
| Online, 12 players ([pictures](online-12.jpg)) | Pass, 36 pairs, no Unity errors |
| Winner's podium, and the late-player banner | Pass, no Unity errors |
| Practice, 4 and 12 players, all four rows to standings ([pictures](practice.jpg)) | Pass, no Unity errors |

The web page logged one 404 for a missing file in each run.

Fixed: rows open on the table, hands hold the cards, the title no longer runs ahead, each row ends with a result card, and the large late-player banner shows.

Two versions of the opening were compared on the same scenarios. HANDOFF.md says what was kept and why.

Still different from the web: some attack art, no confetti or sweat drops, no "Switch game" or theme button, no "Open the shop" card for the winner, the prediction timer label, and some lobby icons. Practice standings still use the older blue screen.

Not tested: sound by ear, real mouse or touch dragging, practice with 2 players, and the RoomTests project (no .NET SDK on this Mac).
