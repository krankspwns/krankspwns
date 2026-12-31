NEXT_CHECK

## HD play 002 • review of the first Metal run

The quick suite passed on `599a963885dab4826acfc0bd1587b4af25a32950`. Visual parity stays open. Everything below was changed after that revision and has only been checked outside Unity.

- **Flat cyan sky.** `HdSky.shader` carried a `LightMode` tag, which the skybox draw appears to skip. The older working sky has none, so the tag is gone. The far islands and clouds are painted into the same picture, so they should return too. Needs Metal confirmation.
- **Five shader warnings.** Guarded in `HdCommon.hlsl`, `HdGlobe.shader` and `HdEye.shader`.
- **Joint weights.** Rounded weights did not always add up to one, which drew thin spikes on some heads in the browser harness. `HdAvatar.cs` now evens them out.
- **Results.** The winners' podium and scoreboard replace the plain list. The host can send the room back to the lobby.

Later changes, after `hd-play-003` was requested:

- **Waterfall edge.** The web sheet ends in the same straight line. Unity now breaks it into a soft, moving crest (`HdFall.shader`).
- **Banner over names.** Name plates behind a banner step aside while it shows.
- **Landing punch.** Your own ground slam or spear landing now kicks the lens and dips the view, as on the web.
- **Low fists: no change.** The same avatar in the same pose lands in the same place on both. Dark paws over the dark compass floor hide them.
- **Forge disk: no change.** The web gallery shot has its cutaway smudge over that spot, so the two pictures do not show the same thing.

Still open: soft ice, weak contact shadows on snow, washed-out overview. Judge them again with the right sky.
