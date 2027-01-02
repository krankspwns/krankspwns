# Arcade: the new look for the menu, Hidden Alliance, Joker Bomb and Museum Hide and Seek

Unity 6000.0.62f1 on a Mac, 2 January 2027. Result: pass.

- The games menu, settings, language and leave boxes, and the setup, online room and results pages use the web style.
- Hidden Alliance has the oval table, painted court cards, bid and call panels, team progress, results and deal review.
- Characters, Shop, Royal Shop and the guide keep their layout, with the new colours, buttons and lettering.
- New pages are in English, Simplified Chinese and Traditional Chinese.

| Check | Result |
| --- | --- |
| `ARCADE_CHECK=1`, all five games | Pass, 270 pictures, 16 of them of the new screens |
| Scripted taps at 1688x780 | Pass: menu, setup, one full Hidden Alliance deal, results, review, leave |
| Online rooms on a local test server | Pass for all three games: create, add bots, start, leave |
| Chinese | Pages opened in Simplified Chinese |
| Separate apps for all five games | Build and open, no errors |
| C# and room tests | Pass |

Found and fixed: on a wide window, guards in Museum Hide and Seek could see past the edges of the "Eyes shut" screen.

Test ring and Test rooms are no longer offered to players. Joker Bomb always uses the Circus, and Museum Hide and Seek always uses Museum at night, in practice and online. The full check and the C# and room tests were run again after this change and passed. The separate apps were not rebuilt after it.

![One map each](one-map-each.jpg)

The menu and setup picture below was taken before the test maps were hidden.

Left as they are:

- The messages during a Joker Bomb or Museum match are still in English when the game is in Chinese.
- The Mac-only "Local rooms" keep the older layout.

Not tested: a real phone, sound by ear, a full online match to the end on the new screens, Traditional Chinese by eye.

![Menu and setup](menu-and-setup.jpg)

Hidden Alliance. The last picture is the web version.

![Hidden Alliance](hidden-alliance.jpg)
![Results](results.jpg)
