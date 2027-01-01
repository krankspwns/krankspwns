# Last Train · fixes after WebLook12

Tested code: `49722358`. Unity 6000.0.62f1, macOS Metal, 844×390, local rooms only. Left is web, right is Unity. Unity played the actions, so in the corridor pictures the web page still shows the cabin.

| Check | Result |
| --- | --- |
| Full online journey, lobby to ending and play again ([pictures](match.jpg)) | Pass, 28 pairs, no web or Unity errors |
| Eight players with a tied vote and runoff | Pass, 25 pairs, no web or Unity errors |
| Corridor: walking, doors, hiding ([pictures](corridor-and-vote.jpg)) | Pass, 7 pairs, no web or Unity errors |
| Medic's poison choice | Passed on the build before the last merge. On this build the medic role never came up in six runs, so it was not repeated |

Average frame time was 1.6 to 3.4 ms in every phase, uncapped. Other games were running on the same Mac.

Fixed: the cannon and flight play online, eliminated travellers leave the lounge and the vote, hiding no longer blacks out the screen, the carpet no longer covers the morning floor, and the repeated footstep error is gone.

Still different from the web: no Join voice button in this build, no reactions or side icons on the ending, the cannon flash is brighter and greyer, the web's vote detail page is replaced by the flight, and some practice screens after settling use the older layout.

Not tested: sound and voice by ear, and real mouse or touch dragging.
