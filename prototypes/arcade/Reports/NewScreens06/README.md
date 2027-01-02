# Arcade: five games and the new screens

Unity 6000.0.62f1 on a Mac, 2 January 2027. Result: pass.

- Last Laugh, The Grand Con and Gallery are gone. Joker Bomb and Museum Hide and Seek open from the games menu.
- Crown Clash and Last Train use the same screens in the arcade as in their own players. No "Step left", "Step right" or name buttons.
- "← Games" sits in the margin and asks before ending a game. On a window with no margin (844 by 390 shape), use the back arrow in Crown Clash, or Settings then Leave in Last Train.

| Check | Result |
| --- | --- |
| `ARCADE_CHECK=1`, all five games | Pass, 260 pictures |
| Crown Clash practice, scripted, 1280x800 and 1688x780 | Pass: arrange, lock, calls, leave, menu |
| Last Train practice, scripted, with a simulated stick drag, both sizes | Pass: boarding, night, corridor, vote, leave, menu |
| Online rooms on a local test server | Pass: join Crown Clash, leave, menu, join Last Train, start |
| Errors in the player log | None |

The staged attack and ballot pictures in the automatic check still measure the older panel layout. Six `screen-*` pictures cover the new one. The Mac-only "Local rooms" keep the older layout.

A script chose most actions directly. Only the Games and Leave buttons and the stick were pressed through simulated touches.

Not tested: a real phone, sound by ear.

![Last Train](last-train.jpg)
![Crown Clash and online rooms](crown-and-rooms.jpg)
