# Web look and controls · Mac check

Tested commit: `4f6e3babe200466ffbacdc3209bbfbe50a549b28`, branch `prototypes/unity6-train`, then again with the one-line shader fix `02d29ba6`. All results below are with the fix unless stated. Apple M5 Ultra, macOS 27.2.1, Unity 6000.0.62f1, Metal.

**Build: the app built, but one shader did not compile.**

```
Shader error in 'LastTrain/Traveller': undeclared identifier 'UNITY_SAMPLE_TEX2DARRAY_GRAD' at Assets/PartyModules/last-train/Resources/TrainTraveller.shader(34) (on metal)
```

The player then logged `Shader LastTrain/Traveller shader is not supported on this GPU`. Travellers still appeared, but without the new cloth finish ([before the fix](before-shader-fix/runoff-voting.jpg)). That Unity macro does not exist in this version.

**Only source change**, in `Native/Resources/TrainTraveller.shader` line 34, committed on its own as `02d29ba6`:

```
- UNITY_SAMPLE_TEX2DARRAY_GRAD(_TrainCloth,float3(at,kind),dx,dy)
+ _TrainCloth.SampleGrad(sampler_TrainCloth,float3(at,kind),dx,dy)
```

After it, every shader compiles and the message is gone.

**Overall: fail against the web.** The rooms look close and most controls work. In online rooms the cannon never plays, eliminated travellers stay on screen, and hiding in the corridor blacks out the picture.

| # | Item | Result |
| --- | --- | --- |
| 1 | No errors, nothing pink, flipped, washed out or black | **Fail**: shader error before the fix, footstep error and black Hide view after it |
| 2 | Reflections under feet, shadows away from the lamp | **Partial**: reflections line up, traveller shadows are hard to see |
| 3 | Morning walking | Pass: keys, floor tap and sign taps. Compass partly tested. Floor painting is wrong |
| 4 | Discussion: tags, walk, punch, pin | Controls pass. **Fail** on an eliminated traveller still standing there |
| 5 | Voting, Vote Out, Skip, runoff | Controls pass. **Fail** on the same eliminated traveller in the line |
| 6 | Night: buttons, map, plaques | Plaques and map pass. **Fail** on Hide |
| 7 | Cannon, flight, ending, play again | **Fail** in online rooms. Plays in practice. Ending and play again work |
| 8 | Frame time at 1688×780 | Recorded below |

Method: one seat in a loopback room was held by the web page and the Unity player together. Web 844×390 at 2×, Unity 1688×780. The web side is this branch's own `public/`. Several rooms were used, with seven bots, or eight test players for the runoff; waiting time was skipped with the test server's clock. A test-only script, not committed, took pictures and replayed taps and keys inside the Unity player. In each picture web is left, Unity is right. Where only one side was driven, the other may stay where it was.

## Main problems

1. **No cannon or flight in online rooms.** The web opens the doors, fires the traveller out and shows good or bad on the moon. Unity zooms in on the line and stays there for the whole result. Cause: the scene waits for `TrainBallot.departure`, which only practice creates (`TrainBallotScene.cs:150`, `TrainBallot.cs:30`). [Doors](night-result0.jpg), [cannon](night-result1.jpg), [flight](night-result2.jpg), [moon](room-result2.jpg).
2. **Eliminated travellers stay in the room.** Yuki is out but still stands in the lounge and the voting line with a name tag. Yuki cannot be voted for. Cause: Unity hides names ending in " OUT", and online rooms never add that (`TrainWebRoom.cs:169`). [Discussion](room-discussion.jpg), [voting](room-voting.jpg).
3. **Hide turns the corridor black.** Almost the whole picture is black until you press Show. The web shows you tucked behind a curtain. [Driven from the web](hall-web-hidden.jpg), [driven from Unity](hall-hidden.jpg).
4. **Morning floor colours are mostly covered by the red carpet.** Colour shows only at the outer edges, and the large 2 to 5 MIN numbers are barely readable. This view is 34% darker than the web. [Morning](room-morning.jpg).
5. **Footstep error in the corridor.** `NullReferenceException` in `TrainSteps.Tick`, called from `PartyTable.AnimateTrain`, 11 to 22 times in three corridor walks driven from Unity. None when the web page did the walking. The game kept running.
6. **No scene after entering a cabin.** The web shows the visit and the attack. Unity goes straight back to your own cabin. [Entered](hall-web-entered.jpg).

## Controls

- **Morning:** D+S keys moved to 5 min, a floor tap to 5 min, the 2 min and 5 min signs to their own quarters. Each choice reached the room. Two seconds later the spot had not moved back. The compass moved to the left side when its direction was set directly; a real drag on it was not confirmed.
- **Discussion:** walking moved the traveller in the room, a tap pinned Wei, and a punch reached the room. Tags sit under the right feet, but overlap when travellers stand close.
- **Voting:** a tap stepped Wei forward and the button read "Vote Out Wei [Bot]", then locked the vote. Skip locked a skipped vote. In the runoff a barred traveller was dimmed and ignored the tap. [Picked](room-vote-picked.jpg), [barred](runoff-runoff-barred.jpg).
- **Night:** Leave, Hide, Show, Enter & Attack and walking worked. Door numbers and names were correct and the right way up. [Corridor](hall-door0.jpg).

## Brightness

Average picture brightness, Unity against web, for pairs showing the same scene:

| Lobby | Briefing | Cabin | Corridor | Discussion | Voting | Tied vote | Morning |
| --- | --- | --- | --- | --- | --- | --- | --- |
| −10% | −3% | +7% | −7% | −16% | −13% | −16% | −34% |

These include layout differences, so treat them as a guide. Dark wood and red carpet look darker and more saturated in Unity. Lamps and faces look brighter.

## Other visible differences

- **Lobby** ([picture](room-lobby.jpg)): travellers are much smaller, in one row, with the whole train and sky in view. The web uses two large overlapping rows. Missing: coin count, crown on the host, online dots, ticks on the option icons (plain dots instead), and icons on Choose Roles and Shuffle Roles. Remove and Add a bot labels overlap their icons. Extra Hide button.
- **Briefing** ([picture](room-briefing-settled.jpg)): no "Shuffling The Roles" opening. The Bad Team text is cut off at the right edge. Two passengers show as two cards instead of ×2.
- **Boarding** ([picture](room-boarding.jpg)): travellers start later and face the camera. The train name shows through the heading. Cabin buttons are one row and do not turn gold when someone boards. Snow and steam are weaker.
- **Settling** ([picture](room-settling.jpg)): the web shows your role card. Unity shows a small cabin picture, a large empty area and a closed "Show Role" bar.
- **Cabin** ([picture](runoff-night1.jpg)): snowy mountains outside instead of a near-black window. No walking stick. For one role the web showed Use power and Scout aisle, while Unity showed Leave and More. Faint vertical bands on the wall by the lamps.
- **Corridor** ([picture](hall-web-out.jpg)): no "Your cabin" hint, no team target beside Lead, and no walking stick. Nearby travellers show late or as dark shapes. Hide shows a mask for Show instead of an eye.
- **Gathering** ([picture](night-gathering.jpg)): travellers step out later than on the web.
- **Discussion** ([picture](room-discussion.jpg)): Join voice is missing, as already noted, with Suspicion pins in its place. Some tags sit lower than the web's. The glowing ring under you is missing, as is the unread chat dot.
- **Voting** ([close-up, web above Unity](feet-closeup.jpg)): the wood floor is much shinier than the web. Web travellers have soft shadows that are hard to see in Unity. Faint vertical lines show on some faces.
- **Morning:** Morning report and View private reports buttons are missing.
- **Ending** ([picture](room-ending2.jpg)): the train icon covers the "A" in "Another Journey". Two players' bubbles and names overlap under the headline. Choose Roles and the reaction buttons are missing. The whole screen fits without scrolling, which the web does not.

Nothing was pink, upside down or mirrored.

## Practice journey

A Timed journey with eight travellers ran to a Saboteurs win in night three with no errors, and Play again dealt a new one. Waits were skipped with Continue. Cannon, flight and moon play correctly here. On the briefing screen the bottom buttons cover the travellers' feet. From settling on, practice uses the older screen: small cropped picture, plain buttons and large dark panels. The web has no matching practice page, so there is no side-by-side. [Practice](practice-journey.jpg).

## Frame time

1688×780, finishing pass on, frame cap off, milliseconds.

| Phase | Average | 95% under | Worst |
| --- | --- | --- | --- |
| Lobby | 3.01 | 3.07 | 4.12 |
| Briefing | 2.89 | 3.09 | 3.92 |
| Boarding | 2.24 | 3.09 | 3.97 |
| Night cabin | 2.01 | 2.05 | 3.06 |
| Corridor | 2.80 | 4.05 | 4.11 |
| Morning | 2.15 | 3.08 | 4.05 |
| Discussion | 2.15 | 3.07 | 9.96 |
| Voting | 2.16 | 3.07 | 9.17 |
| Ballot result, without the cannon | 2.07 | 3.04 | 3.12 |
| Ending | 2.24 | 3.09 | 3.12 |

About 1.5 seconds were measured per phase. The corridor was measured in a later run while other windows were open, so it may read slightly high.

## Console

Before the fix: the shader message above. After: only the footstep error, in the corridor. Web: no errors.

## Not tested

- Real mouse, touch or compass dragging. Taps and keys were replayed inside the player.
- Voice, sound, every role's night power, and portrait layout.
- Cannon frame time in an online room, because the scene never played.
- Shadow direction was judged by eye only.
