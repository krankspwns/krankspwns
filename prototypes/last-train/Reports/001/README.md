# Last Train • Mac verification 001

**Practice flow passed with a shared rendering issue.** Tested `d1f73b389603e1796005ef95067c8435070bb146` on 31 December 2026. Unity 6000.0.62f1 Metal, Mac Studio M5 Ultra, 1280 × 800, Node 22.23.5. This is local Inspector practice with five bots.

- The launcher's first attempt correctly stopped because a previous player was still open. After closing that player, play.sh validated all 46 shared assets and passed 100 journeys with 122 private checks and 213 ballots. The stock app built and launched. A separate local capture build exercised PartyTable.Send and read the actual framebuffer. All shared sources and the roster were left intact.
- Cat, Owl, Panda, Ghost, Fox and Rabbit rendered with readable labels, including OUT. **All six bases are bright magenta** instead of the intended brown. The same issue appears in Crown. Inspect the primitive renderer material and included shaders in shared-unity/Runtime/PartyTable.cs. No explicit shader error in the player log.
- Exercised inspection, morning roll call, discussion, voting, a tie and runoff, elimination, both outcomes and replay. The first vote followed a pass. Ollie was marked OUT after the runoff and was absent from the next cabin list. Wrapped statements reach the viewport boundary. The scroll position advanced to 40 and exposed the final line. See the paired voting images below.
- Eleven in-player checks set privateOpen, let the UI render and invoked the focus-loss callback. All closed the card. No private image was saved. Actual OS focus switching, pointer hit targets and wheel input remain unverified. The test drove the focus handler and scroll state directly.
- Additional rules check across 100 completed games saw 73 Saboteur and 27 Traveller wins. Living players' authoritative alignments were absent from public morning text. Bot statements can contain claims. The Inspector's local field carried inspection clues. All 100 replays cleared past reports. No online, device or simultaneous movement testing.

[Morning](morning.jpg) · [Discussion](lounge.jpg) · [Vote](vote.jpg) · [Scrolled](scroll.jpg) · [Ballot](ballot.jpg) · [Next night](elimination.jpg) · [Saboteur outcome](saboteur.jpg) · [Replay](replay.jpg)

![Public cabin selection](cabin.jpg)
![Public end-of-game reveal](travellers.jpg)
