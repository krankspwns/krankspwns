NEXT_CHECK

## HD play 003 · review

Request and tested source both match `f5e909f04ce9b413be52b9a4539834028a3683ee`. The relay failed at the dual-client pilot, so the timed path did not finish. The supplemental checks are useful but do not replace it. Later commits (`63bff2f` waterfall crest, name plates, landing camera; `c5950a7` full lobby; `1e71189` podium teardown) were not in this build.

- **Pilot stall.** Both windowed pilots stopped on the locked Mac with the main and graphics threads waiting; players with vsync off kept going. Automated pilots now turn vsync off and cap at 60 FPS in `InitializeRoom` (`RoomPlay.cs`), as Lab does. A mitigation; the cause is not proven.
- **R2 restart race.** The podium teardown ran in LateUpdate after RoomFrame had built the new run's avatars. RoomFrame now closes the podium first (`CloseStage`, `1e71189`), so DrawHands never looks up a cleared pose. Needs the same fast-restart run again.
- **P1 first podium.** 55 ms host and 160 ms guest on the rapid pass, about 15 ms when paced, under 9 ms afterwards. The backdrop picture and the crown are now loaded in the lobby (`HdStage.Prepare`), and the podium logs how long it took to build. Any first-use shader compile is still on that frame.
- **S3 warnings.** The 1-minus-dot terms before the fractional powers are saturated in `HdGlobe.shader` and `HdItem.shader`.
- **Overview: no change.** In `sky.jpg` the web HD overview is paler than Unity 003, so matching it would mean more wash, not less.
- **Forge base disk and water-landing mist: not changed.** Neither source has been identified from here. The lava material matches the web formula, and the falls, lamp glows and valley mist are drawn the same way as the web. hd-play-004 asks the Mac to name the draw calls.
- **Avatars, effects, results.** All 46 load dressed. Feet and transparency need longer clips and contrasting backgrounds before any verdict.

Next: `hd-play-004`, quick, on the commit that requests it.
