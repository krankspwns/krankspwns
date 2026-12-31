NEXT_CHECK

## HD play 002 • review of the first Metal run

The quick suite passed on `599a963885dab4826acfc0bd1587b4af25a32950`. Visual parity stays open. Everything below was changed after that revision and has only been checked outside Unity.

- **Flat cyan sky.** `HdSky.shader` carried a `LightMode` tag, which the skybox draw appears to skip. The older working sky has none, so the tag is gone. The far islands and clouds are painted into the same picture, so they should return too. Needs Metal confirmation.
- **Five shader warnings.** Guarded in `HdCommon.hlsl`, `HdGlobe.shader` and `HdEye.shader`.
- **Joint weights.** Rounded weights did not always add up to one, which drew thin spikes on some heads in the browser harness. `HdAvatar.cs` now evens them out.
- **Results.** The winners' podium and scoreboard replace the plain list. The host can send the room back to the lobby.

Not changed yet: low resting fists, intro banner over nameplates, waterfall top edge, forge disk, soft ice, weak contact shadows on snow. Look at the waterfall and overview again once the sky is right.
