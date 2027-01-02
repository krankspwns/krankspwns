# Vault Rush · hd-play-008

Quick suite passed. Lobby framing matches closely. Unity still crowds names and draws the host plate across the panel edge.

Tested 1f5e410b9c1139d3afea70da55999d15959525c1 on Apple M5 Ultra, 256 GiB, macOS 27.2.1, Unity 6000.0.62f1 enhanced Metal standalone. Loopback only. No timed suites.

## Q1 · Pass

Exit 0. No player exception in 18 player logs, relay output or the separate lobby capture. Five native pilots passed with zero snaps and locked resets. Largest correction 1.34235 m on crowdGuest. Web received 448 frames and sent 34 inputs. All four native profiles and web produced 19 inspection views each. Previous and High movie samples show combat and traversal to four landings. High adds vault detail, with reduced overview contrast in haze and a canopy blocking much of the leaves view.

## L1 · Framing matches, labels differ

[1280×720](lobby-720.jpg) and [1160×536](lobby-536.jpg) show Unity host left and web guest right, 2, 4, 8 and 12 seats from top to bottom. Same Classic room, same order, AlexandriaWinter hosting. Reduced for publication. An isolated build used a local input and capture fixture with the request's unchanged lobby code. Captures are sequential so idle sway and poses differ.

Both sizes show matching vault framing, feet and ring placement, with four seats per row. Web characters look taller and turn more. Unity rings look brighter and thicker. Cyan follows the local seat on each client. RoomLobby.cs and world.js agree on lens, spacing and ring radius after reversing Z.

- 2 and 4 seats · Clear faces and separate names. Unity plates are larger and lower.
- 8 seats · Unity rear pills touch or overlap at 720p while web leaves gaps. Front labels crowd rear heads more in Unity. At 536p the rear pills nearly touch.
- 12 seats · Both clients overlap rows, especially web at 536p. Shared vertical overlap is excluded from the difference. Unity also runs adjacent text together at both sizes, especially AlexandriaWinter and Guest, and Scout and Miso. At 720p the web keeps those pairs separated. Unity labels obscure more of the rear avatars.

## L2 · Anchors pass, readability and panel clearance fail

All 52 Unity plate centers matched their own projected anchors and used the full names including bot suffixes. At 12 seats the text is difficult to separate. At 720p the host pill extends about 42 px and 37 px inside the panel layout at 4 and 8 seats. The initial letters remain visible across the translucent edge. At 12 it just clears the layout in this frame. At 2 and in all 536p views it clears comfortably. Web cleared the panel in all eight captures by at least 88 px.

Compare RoomLobby.cs Lobby's fixed 12-unit text and 26-unit plate with web label sizing and world.js's higher label anchor. Check panel width and horizontal padding before changing the lens.

## L3 · Pass

[Players and Remove Guest](overlays.jpg) at 12 seats, Unity 1280×720. No floating plates show through either overlay. The underlying panel and avatars remain dimly visible. No removal confirmed.
