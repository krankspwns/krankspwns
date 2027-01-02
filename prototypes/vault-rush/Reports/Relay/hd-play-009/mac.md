# Vault Rush · hd-play-009

Quick verification passed at 7a04df29f93da0fae7a13c58288eba38c1c32b59. The host clears the panel throughout. No Unity-only plate collisions observed. Twelve seats still crowd both clients.

Apple M5 Ultra, 256 GiB, macOS 27.2.1, Unity 6000.0.62f1 enhanced Metal standalone. Loopback multiplayer only. No timed suites.

## Q1 · Pass

Worker exited 0. No player exception found in 18 player logs, build and relay output or the separate lobby capture. All five native pilots passed with zero snaps and zero locked resets. Largest correction 1.37859 m on crowdGuest. Web received 442 frames and sent 34 inputs. Each of four native profiles and web produced 19 inspection views. Previous and High video samples show combat and traversal to four landings. High adds vault detail but haze reduces overview contrast and foliage obscures much of the leaves view.

## L1 · No extra Unity collisions

[1280×720](lobby-720.jpg) and [1160×536](lobby-536.jpg) show native-resolution crops. Unity host on left, web guest on right, 2, 4, 8 and 12 seats from top to bottom. Same Classic room with AlexandriaWinter hosting. All 52 seat labels matched in order. An isolated build added a local input and measurement fixture alongside unchanged game code. Captures were sequential, so idle poses differ.

Both clients use 14 px text and 23.6 px layout height. Unity lettering looks lighter and the visible dark backing is thinner and more translucent (roughly 17–18 px versus 22–23 px). The host plate center is 1–3 px higher on screen in Unity. Unity leaves more air over the shorter avatars. At two seats the visible gap to the host's ears is roughly 100 vs 65 px at 720p and 80 vs 45 px at 536p.

- 2 and 4 seats · Clear names and separate pills at both sizes.
- 8 seats · Both rows remain distinct at both sizes. At 536p the closest same-row layout gap is about 13 px in Unity and 10 px on web.
- 12 seats · Both clients overlap vertically. Web hides more of the middle row. At 720p all same-row gaps exceed 10 px. At 536p Juno/Pop and Scout/Miso overlap horizontally in both layouts by about 7 and 2 px in Unity and 8 and 4 px on web. Pop/Fig nearly touch in Unity and overlap on web. AlexandriaWinter and Guest stay separate.

For closer visual parity inspect the note sprite's transparent padding in HudPaint.cs Pill and RoomLobby.cs opacity. Increasing backing coverage could further obscure the middle row at 12 seats.

## L2 · Pass

Horizontal distance in px from panel right to host pill left, using layout bounds. Unity uses rendered label centers and RoomLobby.cs widths, web uses DOM bounds. Shift is measured from each player's projected anchor.

| View | Seats | Unity gap | Web gap | Unity host shift right |
|---|---:|---:|---:|---:|
| 1280×720 | 2 | 185.3 | 300.2 | 0 |
| 1280×720 | 4 | 14.0 | 115.2 | 10.8 |
| 1280×720 | 8 | 14.0 | 121.2 | 6.4 |
| 1280×720 | 12 | 44.7 | 158.2 | 0 |
| 1160×536 | 2 | 242.1 | 240.8 | 0 |
| 1160×536 | 4 | 89.8 | 87.8 | 0 |
| 1160×536 | 8 | 88.4 | 88.8 | 0 |
| 1160×536 | 12 | 119.9 | 118.8 | 0 |

The other 50 Unity labels stayed centered. These are single-frame observations at desktop pixel density.
