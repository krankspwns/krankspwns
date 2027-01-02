# Vault Rush · hd-play-006

**Quick suite passed. The lobby switch exception did not recur. Nameplates still need attention at five and eight seats.**

Tested 184091027305ab94a9b74cba208fe572a220c20f on Apple M5 Ultra, 256 GiB, macOS 27.2.1, Unity 6000.0.62f1 enhanced Metal standalone. All rooms used loopback. No timed suites.

## Q1 · Pass

Exit 0. No exceptions in the 18 player logs. Both dual pilots, both crowd pilots and the mixed web host passed. The web client received 449 frames and sent 34 input packets. All five correction summaries show zero snaps and locked resets. The crowd guest had the largest correction at 1.46 m. All 19 views rendered for each of four native profiles and web. High shows more vault detail, but haze washes out the overview and foliage fills the leaf close-up. Sampled Previous and High action and journey clips showed combat and traversal across all four landings.

## M2 · Pass

A separate test build from the same revision used a test fixture with in-memory map preferences, simulated pointer down/up through the game buttons, state traces and frame capture. This checks the handlers and reloads without testing physical input or preference persistence.

Classic → HD → Classic succeeded on the entry card, then as host and as guest. No exceptions in either client or gateway logs. After each lobby reload both clients retained their room code, respective seat IDs, host ID and ordered pair of players. Both saw every subsequent count from 3 through 12. [Entry, host and guest after each switch](switches.jpg)

## L1 · Readable, with ambiguous ownership

[Party crops](parties.jpg) show 4, 5, 8, 9 and 12 seats from top to bottom, 1280×720 left and 1160×536 right. All ten Classic captures had readable names, separated rings and visible avatars inside the window clear of the panel. No plate covered another plate or another face. At 9 and 12 some plates crossed feet or ring edges. The small rear labels are tight at 1160×536.

Measured upward displacement from the projected label anchor in pixels, wide / short window. At 4, 9 and 12 all offsets were zero.

- At 5, Mochi moved 100 / 78 and Scout 83 / 48. Mochi appears above Scout's head.
- At 8, Host moved 100 / 78, Guest 99 / 78, Mochi 99 / 77, Pip 123 / 96, Scout 83 / 48, Miso 103 / 80, Bao 103 / 48 and Coco 103 / 80. Both label rows sit above the rear avatars. Guest and Mochi look attached to the wrong row.

In RoomLobby.cs, check the two-row Slot spacing and face avoidance together. Reserve a band between rows for front labels before stepping plates above the rear row. Recheck with long names and different avatars. These are snapshots of one party as it grew.

## L2 · Lens matches

[Unity host at left and web guest at right](comparison.jpg), 2 above 4, Classic at 1280×720. Ring centers, spacing and stair framing line up closely. The camera distance, aim, height and 42° / 55° fields of view agree in RoomLobby.cs and world.js after reversing Z. Web avatars appear taller and web labels sit higher. Unity's panel is larger. The clients used separate local rooms with the same seat order.
