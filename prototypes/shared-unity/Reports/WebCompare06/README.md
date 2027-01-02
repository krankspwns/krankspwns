# Crown Clash in the browser: taps, card flip, avatars and attacks

Found by playing the Unity browser build on a phone. Pictures: legacy left, Unity right.

| Reported | Cause | Now |
| --- | --- | --- |
| Cards slow to react | Each tap waited for the server, and taps made meanwhile were dropped. A finger that slid 6 px cancelled the tap. | The card moves at once and moves are sent in order. A small slide still counts as a tap. |
| Tapping your card did not flip it | Only the small "Flip up" button worked. | Tap the card itself. |
| Avatars looked off | Drawn small with no edge smoothing, all facing straight ahead. | Drawn at screen sharpness, smoothed, and turned towards the middle as on the web. |
| Attacks looked blurred | The browser has no background threads, so the detailed 3D creatures never finished preparing. The older flat pictures were stretched instead. | The work runs between frames (`Later.cs`), so the real creatures appear. |

Also fixed:
- Two-player attacks use the web's colours and show the small creatures joining.
- Practice stopped with "Value cannot be null" in the browser, because nothing had been dealt. Codex fixed the same fault in WebCompare05; that version is the one kept.

## Checked in Chrome on a Mac, 844x390 at 3x
- Seven quick, slightly sliding taps in 1.3 s with 120 ms added delay: all seven placed.
- A refused move: the cards return to what the server holds, and play goes on.
- Tapping your own card opens it, online and in practice.
- No frame longer than 45 ms in the 14 s after a row opens.
- Crown Clash matches: desktop size through to the Hall of Fame on the build before the practice fix; phone size on the final build through all four rows, up to the last result card.
- A full Last Train match and part of a Hidden Alliance deal, which share the changed code. Joker Bomb and Museum Hide and Seek were only opened.
- No Unity errors, except the refusal made on purpose.

## Still different
After the last row, Unity was still on the attack and result card when the web had reached the Final Board, a few seconds later.

## Not tested
A real phone and sound by ear. Only the ninja attack was compared closely; the other creatures use the same fix but were not each checked.

![Two-player attack](fusion.jpg)
![Table](table.jpg)
![Attack in Unity](attack-unity.jpg)
![Hall of Fame, desktop](hall.jpg)
