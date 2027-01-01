# hd-play-016 · interactive follow-up

Tested commit: `3089124f8f038a2a7c1cacb4b2ab63ff3fae342d`. Mac Apple M5 Ultra, macOS 27.2.1, Unity 6000.0.62f1, Metal. This finishes what [mac.md](mac.md) left unverified. The relay's own run was not repeated.

**Compile: no errors.** One warning: `RoomLobby.cs(16)` CS0414, `Encounter.movingAt` is assigned but never used. No source was changed.

| Item | Result |
| --- | --- |
| Q1 Quick suite | Pass (relay run) |
| G1 Guide, 24 topics at two sizes | Pass for content, with visual differences |
| G2 Guide replays | Pass |
| M1 Menus before, during and after a run | Pass for presses, with one overlap |
| S1 Springs | **Fail**: no lift, no tilt, no sideways kick |
| Not in the request: islands and minimap | **Fail**: Unity shows islands in the wrong corners |

Method: the web page and the Unity player sat in the same loopback room, 1280×720 each, and were captured together. Unity is the host (Pilot) and the web is the guest (Webby), so the two cameras stand one step apart. The web side is this branch's own `public/`. Current master differs only by 36 added lines in `warm.js` and `world.js`. Clicks and keys were fed to the player by a test-only driver in a scratch copy, which is not committed. Each picture in [pairs](pairs) is web on the left, Unity on the right.

## Problems that affect play

1. **Classic map ignores the island deal.** The server shuffles the four islands every match. Unity always builds ice ahead-left and lava ahead-right. Example: the room dealt `[2,1,3,0]`, the web showed lava and Verdant, Unity showed ice and lava. Two players in one room see different islands. Classic is the default map. `HdPlay.cs:92` deals islands only when the HD map is on. [Example 1](pairs/classic-islands-1.jpg), [example 2](pairs/classic-islands-2.jpg).
2. **Minimap corners are wrong on both maps** in most matches. `RoomHUD.cs:528` picks one of four pictures from the first island only, but there are 24 possible deals, so it can be right in 4 of 24. With HD on, the 3D islands are right and the minimap still disagrees with them. [HD example](pairs/hd-start.jpg).
3. **S1, springs.** With real clock times, `SpringRecoil` returns lift 0 and lean 0 at every step, has no sideways kick, and still reports active 900 ms later. The same inputs with small times give lift up to 0.28 and lean up to 0.40. `RoomPoses.cs:140` turns epoch milliseconds into a float and loses the difference. This was measured by calling the function in the built player, not by watching a live collision.
4. **Performance monitor is drawn on top of the Gold Rush timer**, so neither can be read. The web shows one or the other. [Picture](pairs/unity-monitor-and-poses.jpg).
5. **HD island signs cover the minimap** at the start of a run. [Picture](pairs/hd-start.jpg).

## Checks

**G1.** All 7 Play, 10 Items and 7 Arena topics were compared at [1280×720](pairs/guide-all-1280.jpg) and [1160×536](pairs/guide-all-1160.jpg). Icons, titles and both paragraphs are complete, inside the panel and readable. Unity fits long topics that scroll on the web. Opening the guide during a run works too.

**G2.** Replays loop, pause on a held frame, resume, expand and shrink. Ten quick switches and five reopenings gave no error and no stuck picture. Render textures stayed at 20 closed and 21 open. With reduced motion on, replays start paused on the still. Colours look the same by eye. They were not measured.

**M1.** Menu, Settings, Players, How to play and Leave each open and close. Before a run: entry and lobby. During a run: with the menu closed, the test keys moved the runner 7.70 m, slid and punched. With each panel open, the same keys moved 0.00 m, with no slide or punch. After a run: all four open and close on the results screen. The monitor setting stays on from lobby to run.

**S1, poses.** Running, punching, jumping, sliding and landing look normal in stills. They were not compared frame by frame with the previous build.

## Visible differences from the web

- **Classic scene is washed out.** Floor is peach instead of pale lilac-grey, the navy star is grey-brown, gold is flat and hazy, and door colour is lost. [Lobby](pairs/classic-lobby.jpg), [run](pairs/classic-run.jpg).
- **Classic pickups are simplified.** Gems are small plain ovals instead of faceted blue and pink gems. The supply chest near the start and the readable island signs are missing. [Run](pairs/classic-run.jpg).
- **HD is much closer to the web**, but still brighter, hazier and lower in contrast. Banners are greyer. [Lobby](pairs/hd-lobby.jpg), [walking](pairs/hd-walk.jpg).
- **HUD is larger** and covers more of the view. The rank badge says "RANK 1st" instead of showing a trophy. There is no on-screen movement stick on desktop.
- **Menu** has centred teal pills without icons. The web has dark blue rows with icons. [Menu](pairs/classic-run-menu.jpg).
- **Settings** is a dark panel with switches. The web is a light sheet with checkboxes. Look speed is −/+ instead of a slider. [Settings](pairs/classic-settings.jpg).
- **Guide**: the chosen tab is dark brown with almost invisible text (web: bright gold), and the chosen topic is barely highlighted (web: bright teal). The background is less dimmed. Small notches show at the right end of topic buttons. At 1160×536 the entry card shows under the panel. [Example](pairs/guide-1160-play-01.jpg).
- **Entry and lobby**: the web's extra gems, crown icon on Create room, and "‹ Games" button are missing. Name is prefilled with "Pilot". Icons are missing on Invite, Players and the room code. Ring colours are swapped between host and guest, which may only mean "you" on each screen. [Entry](pairs/entry.jpg).
- **Players** rows are plain grey boxes. **Leave** is centred with a darker gold button.
- **Results** match well. Coin icons are missing, the title is upright instead of slanted, and the standings panel has a stray line above it. [Results](pairs/hd-results.jpg).
- Nothing was pink or blank.

## Console

Web: no errors. Unity: no exceptions or errors. Some players log "prematurely finalized" thread warnings at shutdown.

## Not tested

- A live spring shell hitting a runner, and a frame-by-frame pose comparison with the previous build.
- Measured colour difference, sound by ear, touch screens, and joining voice.
- Live servers and accounts, by instruction.
