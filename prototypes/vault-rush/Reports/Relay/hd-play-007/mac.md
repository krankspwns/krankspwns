# Vault Rush · hd-play-007

**Quick suite passed. L1 failed.** The two-step limit still lets front labels cover rear faces.

Tested 45c0dad9efb32b0c0bee3522df255918f091c680 on Apple M5 Ultra, 256 GiB, macOS 27.2.1, Unity 6000.0.62f1 enhanced Metal standalone. Loopback only. No timed suites.

## Q1 · Pass

Exit 0, no player exceptions in 18 player logs or the relay output. Dual and crowd hosts and guests plus the native web-session host passed. The browser received 447 frames and sent 33 input packets. All five pilots recorded zero snaps and locked resets. The largest correction was 1.29 m on dualGuest. All four native profiles and web produced 19 views each. Previous and High clip samples showed combat and traversal to all four landings. High adds vault detail but haze reduces overview contrast and foliage obscures the leaves view.

## L1 · Fail

[Classic lobby crops](lobby.jpg) follow the table from top to bottom. An isolated build of the same revision added a test fixture for simulated input, in-memory map selection, screenshots and reads of the existing plate and face rectangles. Both clients remained exception-free. One party grew from two players with bots. These are snapshots, so camera movement and other rosters may change which labels move.

Upward shift in pixels from projected anchor to plate center, rounded. Every unlisted plate measured zero. A is AlexandriaWinter, the 16-letter host.

| Seats | 1280×720 | 1160×536 |
| --- | --- | --- |
| 4 | All zero | All zero |
| 5 | A 49, Mochi 50 | A 39, Mochi 39 |
| 6 | A 50, Mochi 50, Scout 42 | Guest 39, Pip 39, Miso 33 |
| 8 | Guest 50, Pip 49, Miso 42, Coco 41 | Guest 39, Pip 39, Miso 32, Coco 32 |
| 9 | Guest 43 | Guest 34 |
| 12 | Guest 43 | Guest 34 |

Of 88 plates, 66 stayed at their anchors and 22 rose 1.10 plate heights. None overlapped another plate. Twelve intersected another face rectangle. At five seats Mochi hides Scout's face. At six the wide view puts Mochi over Miso and the shorter view puts Guest over Scout. At eight Pip covers Coco and Guest crosses Miso. Guest still crosses Miso at nine and twelve. These placements make ownership ambiguous.

Avatars and rings stayed in the window clear of the panel. Visible text was legible, but Unity shortened the host to Alexandria… or Alexandr…. At 720p the host plate reaches under the panel edge at 4–8 seats, most noticeably at five.

In RoomLobby.cs, Lobby applies two 0.55-height steps and accepts the last box even when Taken still holds. Reserve horizontal space for adjacent long names and a band between rows for front labels. Recheck faces and the panel after placement.

## L2 · Framing passes

[Unity host left and web guest right](comparison.jpg), two above four at 1280×720 in separate local Classic rooms. Ring positions, stair framing and spacing align. RoomLobby.cs and world.js agree on distance, aim and 42° / 55° fields of view after reversing Z. Web avatars look taller and labels sit higher. Web shows the full host name. Unity's panel is larger.
