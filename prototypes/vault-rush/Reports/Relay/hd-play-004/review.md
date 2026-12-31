NEXT_CHECK

## HD play 004 · review

Request and tested source both match `b8b35ee2c1d4b0067bbd9383d3179481888105fc`. The quick relay stopped at log validation: both pilots passed but logged ArgumentNullException, so crowd, mixed play and the gallery did not run. The supplemental checks used an instrumented copy with the fix below.

- **Pilot exception, fixed.** The lobby's crown preload ran before any dressed avatar had loaded the runner shaders. `VaultModel.Ready` now calls `LoadCloth` first, the change the Mac tried (`c1ed854`). Needs the full quick suite.
- **Pilots finished.** No timeout or stalled thread with vsync off. Consistent with the 003 stall, not proof of its cause.
- **Lobby, passed.** Bots, Easy and Normal, mode switch, moves, removal with confirmation, inert presses under the sheet, Escape, the uneven-team start, Seat closed, Leave, both clipboard values, the browser join with its code filled, and `Tools/net/check -- lobby`.
- **Twelve seats, changed.** Rear plates overlapped and hid back rows, and rings touched. Plates now shrink with distance, cut long names (bots go by their first name past eight players), step up a row instead of covering one in front, and are hidden under an open sheet. Past eight players the rows spread from 1.69 × 1.72 to 1.9 × 2.05 units and rings shrink from 0.71 to 0.6.
- **Restart and podium, passed.** No KeyNotFoundException, lobby avatars restored. First podium 14 to 16 ms, built in 4 to 6 ms.
- **S1 and S2, passed.** Softer crest, plates clear of the banner, slam and spear camera response, no Resources/HD warnings.
- **D1 view 10, fixed.** The pale puffs on the water steps were the Classic map's cascade spray in `Feedback.Finish`, still drawn over the HD map at the old lip positions. Both that spray and the Classic forge sparks are now Classic-only. Contact shadows stay.
- **D1 view 15, no change.** `hd-inferno-mark-hammer_gold` is the gold head of the Sunbreaker hammer landmark. Its placement (`Place`, layer hammer) matches `kingdom-models.js`, and its finish matches the web's gold surface. The web gallery shot shows a smudge there because its fixed lens opens the scenery near the camera, which Unity's fixed lenses do not. hd-play-005 asks for the web in ordinary play at the same spot before anything is changed.

Merged since the request: the Classic and HD map switch (`e2c4e25`, `242db70`). Players start on Classic as on the web; pilots and lab captures stay on HD.

Next: `hd-play-005`, quick, on the commit that requests it.
