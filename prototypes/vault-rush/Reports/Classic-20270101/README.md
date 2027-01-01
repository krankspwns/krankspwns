# Classic map verification · 1 January 2027

Unity 6000.0.62f1 on Apple silicon, Metal, local room fixture. The Classic renderer now uses the outfit and presentation resources without loading HD terrain. The lobby, first-person view and podium below are Mac QA captures. The results fixture shortened the local round to 6.8 seconds. Capture hooks and shortened timing are absent from the releases.

![Classic lobby with dressed Fox](lobby.jpg)
![Classic first-person hands](hands.jpg)
![Classic results podium](results.jpg)

## Multiplayer

Both instrumented pilots retained their own player ID and room code on Classic → HD → Classic in the lobby. This exercised scene reload and seat transfer with an in-memory choice. It did not test clicking the menu or persistence across app restarts.

For release verification run Tools/net/local.cjs locally. Launch two Metal players at 1280 × 720 with -classicMap, then repeat with -hdMap. Give the host -pilot dualHost -seats 2 and the guest -pilot dualGuest -join CODE -drop -delayMs 45 -jitterMs 14 -lossPct 6. Set distinct writable -metrics and -logFile paths for each player. Check both logs for Native peer passed.

| Release run | Outcome | Guest p95 correction | Host p95 correction |
|---|---|---|---|
| HD first | Failed, host saw no guest input after 829 packets. Guest terminated by harness on host failure. | unavailable | see local log |
| HD unchanged retry | Both passed | 0.121 m | 0.062 m |
| Classic | Both passed | 0.079 m | 0.068 m |

Both successful runs had zero reported snaps. The first HD failure remains unexplained. Pilot failures now print peer input, own sequence, packet, retry, correction and link state. Mono also issued thread finalization warnings on exit. Retain both issues for investigation. No claim of long-session reliability or full visual parity. Matching HD captures for all three states remain outstanding.

## Mobile

Unsigned Release linked for iOS 15 with the rebuilt LiveKit library described in HANDOFF.md. The 104 newer-target warnings disappeared. This checks packaging only. Physical controls, microphone and real calls remain untested.
