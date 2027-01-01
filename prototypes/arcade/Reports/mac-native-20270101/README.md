# Crown Clash and Last Train · Mac native checks

Mac Studio, Apple M5 Ultra, Unity 6000.0.62f1, Metal, 1280 × 800 practice captures. The earlier stage-only captures and startup checks are in b8c2fb2b. This follow-up covers the two requested table games. Keep 002 open for the remaining titles and manual interaction checks.

## Two windows on loopback

A separate test player ran in two windowed processes, one seat per process. Scripted actions used the native table dispatch, UnityWebRequest and the existing web handlers with in-memory data. The tests did not use production accounts, external matchmaking or voice. No live room cards or tokens are attached.

- Crown Clash completed a deal with one bot. Both players placed seven cards, swapped two through CrownArrange, verified the changed hand, locked it, submitted four predictions each and reached results. Both checked that opponents' face-down cards remained masked.
- Last Train completed a quick journey with four bots. Both reached voting and opened the journey summary. The server's local test clock advanced phase timers. The first test incorrectly expected a role in briefing. The web rules intentionally withhold it during briefing and boarding. The corrected check verified concealment before introduction and matched the card to each seat's private role after introduction.
- These were scripted gameplay runs, not physical mouse or touch tests. Practice images below are independent of these matches. The standalone menu checks found gold and wood bases with zero saturated magenta pixels in each 1,024,000-pixel image.
- The .NET suite passed 24 six-game practice checks with 3,621 actions. No performance benchmarks ran.

## UI findings

The macOS Chinese font fallback now displays translated guide labels instead of repeating the last English label. The Stay button was visible. The image check needed to compare the sampled gold in linear color space. Live polls can replace the practice view while reading a guide, so the test now compares the views immediately before and after cancelling. It waits for a fresh frame before reading the uncovered cards. The tie capture samples after the floating-point boundary where the caption finishes fading.

![Crown Clash](crown-clash.png)
![Predictions](crown-grid.png)
![Traditional Chinese guide](guide-zht-crown-clash.png)
![Stay button](leave-crown-clash.png)
![Last Train](last-train.png)

Wolf impact used a zero-radius stamp during the hit pause. The resulting non-invertible GUI matrix stopped the Metal run. Skipping the invisible stamp resolved it. The replay passed the bite and continued through the remaining attacks. The cabin check now samples the visible sheet below the pillow and left of the blanket. It had been counting a larger region, including the blanket, against an impossible white-area target.

![Wolf attack](wolf-bite.png)
![Role manifest](roles-zht.png)
![Corridor](train-aisle.png)

The final integration run used the source in 9e10a50 with Crown 4195c7b, Train 96a73aa and shared runtime 6209b41. It completed both requested games and advanced to Hidden Alliance. The functional player logged the following results.

`ARCADE_MAGENTA crown-clash 0/1024000`
`ARCADE_MAGENTA last-train 0/1024000`

![Cabin](train-cabin.png)
![Morning](morning.png)

The subsequent Hidden Alliance check stopped at “Trick pile on wrong seat”. No ARCADE_CHECK_PASS. Hidden Alliance and Last Laugh interactive verification remain outside this three-game pass.

## Voice and landscape checks

Shared runtime 6690929. Crown Clash and Last Train built as native macOS players and exported iOS projects in Unity 6000.0.62f1. Each run reported zero errors and 11 warnings. LiveKit Unity 2.2.0 was staged locally. The first Mac players had managed assemblies only. Both rebuilt clients include a universal signed liblivekit_ffi.dylib using the Vault packaging hook. Both iOS projects contain the ARM64 static library and a microphone description. No release signing or device testing.

Separate QA players at 844 × 390 and 694 × 320 on desktop opened practice and created local rooms through the native menus. Crown joined and left the signalling channel and returned the unavailable message without a grant. Train rejected a private team join in the lobby. The existing grant and Last Train recording suites also passed locally. A LiveKit call with people, audio quality, headset handling and permission prompts remain untested. The compact layouts fit but the labels and top controls are small at 320 pixels high.

The separate Arcade pass fixed linear-color sampling for the Hidden Alliance score strip and Last Laugh seat selector. Both routes now complete. It wrote 258 frames before stopping at the paused Grand Con museum-guide visitor camera check. No overall pass or full interactive sign-off.

![Crown compact practice](crown-clash-694-practice.png)
![Train compact practice](last-train-694-practice.png)
