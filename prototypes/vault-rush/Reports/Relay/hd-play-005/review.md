NEXT_CHECK

## HD play 005 · review

Request and tested source both match `6f62d70bed488aebc7020f2a83669d2ba8b09f57`. The quick suite passed end to end: five pilots, crowd and mixed play, zero snaps and locked resets, no player exceptions. The crown preload error from 004 is gone.

- **M1 and M3, passed.** Clean launches open Classic, the pick survives relaunch, flags fix the map and grey the button, unforced pilots stay on HD.
- **M2 switch exception, fixed.** `SwitchMap` hands the link to the next scene, and the lobby went on to read `link.failed`. `MapButton` now reports a switch and the lobby and entry card stop drawing that frame. Seats, host and party were already kept.
- **L1 big parties, changed.** Plates were readable but front plates and bodies crossed the faces behind. With five to eight players the lens now rises to 7 m and the rows sit 2.2 m apart; past eight it rises to 10 m with rows 2.6 m apart. Up to four players it is still the web's lens. The second row sits half a place over, and in parties over four a plate also steps off any other player's face, not only other plates. Checked by projecting the lens and plates for 8 and 12 seats at 1280×720 and 1160×536: at 12 seats front plates now clear the next row's faces by 2 to 4 units, and at 8 they come within 4 units, where the step-off moves them. Before, they overlapped by 17 to 25 units. A projection only, not a render.
- **L2, D1, passed.** Plates hidden under the sheets; HD steps clear, Classic spray and sparks kept.
- **D2 Sunbreaker, closed.** The web shows the gold hammer head too. No change.

Next: `hd-play-006`, quick, on the commit that requests it.
