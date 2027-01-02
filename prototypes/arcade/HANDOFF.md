# Arcade • Mac verification 002

Status OPEN. Functional and visual checks only. Do not measure performance. Do not use the Vault queue or the ArcadePerformance watcher. Use a clean separate clone of the current prototypes/unity6-arcade tip, on an idle Mac with no other Unity build or player running. The launcher lock serializes Unity jobs.

With Node 22.18+ and licensed Unity 6000.0.62f1 with Mac support, from the repository root run

```sh
npm ci --ignore-scripts --no-audit --no-fund
node test_rules.js
ARCADE_CHECK=1 bash prototypes/shared-unity/play.sh arcade
WEB_ROOMS=1 LOCAL_SEATS=2 bash prototypes/shared-unity/play.sh arcade
```

1. Functional check: record whether ARCADE_CHECK_PASS appears and the ARCADE_MAGENTA lines for crown-clash and last-train. Inspect the Crown Clash and Last Train captures and confirm the seat bases are gold or wood, not magenta.
2. Web rooms, two windows: in Last Laugh choose Online room, create a room in one window and join with its code in the other. Add a bot, start, draw, drag a card in your hand, play to the end and deal again. Repeat in Hidden Alliance with two bots through one deal, including a bid, the partner call, a played card and the results screen. In Crown Clash (Settings, then Online room) play one deal with a bot, including a drag in the hand, a call and the reveals. In Last Train (Online room) ride one journey with four bots in quick play. Confirm each window shows only its own hand and private card.
3. Note any build errors, shader warnings in the player log, unreadable text, misplaced buttons or input that did not respond.

Record the tested SHA, Unity version, pass or fail, issues and up to 12 screenshots under prototypes/arcade/Reports/002 on prototypes/unity6-arcade only. Keep BenchRuns, caches, players, full logs and credentials out of Git. Skip if a 002 report already exists.

# Arcade • Mac verification 003: Joker Bomb

Status DONE. Report in Reports/003. First Unity build of Joker Bomb, the new Last Laugh (see prototypes/last-laugh/JOKER-BOMB.md). Functional and visual checks only, no performance measurements. Same setup as 002: a clean separate clone of the current prototypes/unity6-arcade tip on an idle Mac, Node 22.18+, Unity 6000.0.62f1.

```sh
npm ci --ignore-scripts --no-audit --no-fund
dotnet run --project prototypes/last-laugh/BombTests/Bomb.csproj
ARCADE_CHECK=1 bash prototypes/shared-unity/play.sh arcade
bash prototypes/shared-unity/play.sh arcade
WEB_ROOMS=1 LOCAL_SEATS=2 bash prototypes/shared-unity/play.sh arcade
```

1. Build and functional check: record any compile errors in the player build log, especially from last-laugh/Native/BombTable.cs (it has never been compiled by Unity), and shader warnings in the player log. Record whether ARCADE_CHECK_PASS appears. The functional check now saves seven Joker Bomb frames: bomb-setup, bomb-ring, bomb-holding, bomb-stands, bomb-result, bomb-circus and bomb-jump. Put all seven in the report; they count toward its 12 screenshots.
2. Practice, test ring: open Last Laugh, choose Joker Bomb (new), keep six players and Start. Run with WASD and the on-screen stick, turn with drag and Q / E. Catch and pass the Joker, lose a round on purpose, then throw a pie and a banana peel from the stands. Play one match to the result screen, then Play again and End match.
3. Practice, circus: choose Arena: Circus with ten players. Ride the carousel, use a trampoline, run behind a curtain, and confirm two Jokers appear while six or more players remain.
4. Web rooms, two windows: in Joker Bomb choose Online room, create a room in one window and join with its code in the other. Add two bots, switch to the circus, Start, and pass the Joker between the two windows at least once. Check that each window moves its own runner smoothly, the other window's runner follows without jumps, and passes feel fair at the moment of touch. Play to the result and play again.
5. Note unreadable text, name tags that collide or float off, camera clipping through walls or stands, missing sounds (tick, laugh, blast, pass, pie, peel, trampoline), the Hide and Games buttons, and the Rules guide (F1) for Joker Bomb.

Record the tested SHA, Unity version, pass or fail, issues and up to 12 screenshots under prototypes/arcade/Reports/003 on prototypes/unity6-arcade only. Keep BenchRuns, caches, players, full logs and credentials out of Git. Skip if a 003 report already exists.

# Arcade • Mac verification 004: Joker Bomb fixes and the Last Train patrol check

Status OPEN. Follows the 003 report. Same setup: a clean separate clone of the current prototypes/unity6-arcade tip on an idle Mac, Node 22.18+, Unity 6000.0.62f1. Functional and visual checks only.

```sh
npm ci --ignore-scripts --no-audit --no-fund
dotnet run --project prototypes/last-laugh/BombTests/Bomb.csproj
dotnet run --project prototypes/last-laugh/BombTests/Bomb.csproj -- room
ARCADE_CHECK=1 bash prototypes/shared-unity/play.sh arcade
bash prototypes/shared-unity/play.sh arcade
```

The two Bomb.csproj runs matter here: the finger checks, the danger arrow checks and the 400 ms connection check have so far only run inside the Unity editor on Windows, not with dotnet or on a Mac. Copy any failure exactly.

1. Functional check: record whether ARCADE_CHECK_PASS appears. If it stops at train-aisle or train-cabin again, the error now ends with the failing condition (for example "hall camera inactive" or "corridor wall scenery not visible"). Copy that exact line into the report. If it gets past Last Train, put the seven bomb-*.png frames in the report.
2. Camera near the rim: in Joker Bomb practice (Last Laugh, then Joker Bomb (new), now the first option on the page), run along the ring wall on both arenas and turn the camera toward the wall. The view should stay inside the ring and never go blank.
3. Name tags: tags now sit just above heads (above the Joker for a holder), nearest first. Check that they no longer overlap each other or the score box under Hide, and that runners behind a pillar or curtain show no tag.
4. Standing together: get caught and stay pressed against the runner who passed you the Joker for more than three seconds. It must not go back to them until they have moved about two metres away.
5. Controls: drag the round joystick at the bottom left, slide well outside its ring and keep holding. The runner must keep going that way and stop on release. Press elsewhere on the lower left: the joystick should come to that spot, then go home. Drag on the right to turn, and hold the joystick sideways to see the camera follow. Get out: a Throw pad must take the joystick's place, and nobody moves.
6. Danger arrow: in the circus, turn away from the Joker. An arrow should point to the holder, growing and reddening as they come closer, and never cover the stick. With headphones, the ticking should come from that side. Right after you pass the Joker, its new holder should not set off the arrow.
7. The Joker: it should read as a laughing jester from across the ring, with a different face for calm, angry and about to blow. While you hold it, three lamps and one line show its mood. Your own name tag should not cover it.
8. The blast: get caught out on purpose. You should be thrown into the stands while the view follows you, then settles above the ring. Check that nothing jumps or goes blank, and that Reduced motion skips the flight and the shaking.
9. Setup opens on Circus, and only Start or Play again is gold.
10. Curtains and crowd: run through each circus curtain from both sides. It should push out, swing back, hide runners behind it and turn see-through when it hangs between you and the camera. The crowd should hop, and leap at a blast. Nothing should stutter with ten players.
11. Results: finish a match with ten players and one with four. The top three should step onto a podium, third first, with everyone else beside it in order and your own place marked. Every place should fit without scrolling, the winner should jump with raised paws in front of confetti that stops after about nine seconds, and the next match should start cleanly.
12. Small ring: with four players the setup line says "Small ring" and with five it does not. Play both arenas with four. Trampolines should land inside the ring, runners should stop at the wall, and the view from the stands should sit closer.
13. Stands: get out early in a ten-player match and keep throwing. The seconds on the Throw button should start at 4 to 5 s and grow to about 9 s as more players go out.
14. Running: characters should face the way they run, with legs and arms swinging, feet not sliding, and a shadow underneath. Try slow and fast on the joystick, a pie, a banana peel and Reduced motion. A trampoline should carry you across the ring, round the carousel's pole.
15. Pass: with the Joker, a faint Pass button waits at the bottom right. Get close to someone: it should turn gold, and pressing it should send the Joker across to them. On a phone, press it while the other thumb holds the joystick. Then run into people without pressing: the Joker must stay with you, in practice and in an online room.
16. Throwing: get out. Your character should be near the bottom right of the view, holding the pie or the peel you chose. Drag Throw and watch the dotted path: sideways should change the direction, and up should go further and higher. Switch to Peel with the other thumb while you hold it. A tap, or letting go back in the middle, must throw nothing. Let go anywhere else: they should turn, wind up and throw it, and it should fly from the hand to the ring you aimed at. Throw should then count down. A peel should trip nobody until it lands. In an online room the throw should not stall or happen twice.
17. Dodge: without the Joker the button at the bottom right says Dodge. Use it as a holder closes in: you should roll about 3 m, a pass should miss, and the button should count down from 3. Standing still, you should roll away from the Joker.
18. Missed Pass: press Pass with nobody near. You should stumble for a moment and see "Missed!". Right after the button changes between Pass and Dodge, a press should do nothing.
19. Assists: from the stands, hit a runner just before the Joker reaches them. "Your pie got ...!" should appear on your screen and name you on the others, and the results should count the point.
20. The last two: the wall should slide in smoothly with the floor behind it dark, push you along without trapping you, and open again next round. Try both arenas, and watch it from the stands.
21. Modes: round one should be plain, and each later round should open with a card naming a different mode and how it works. A number should count down before every round, with a beep for each of the last three seconds, then "GO!". In Lights out, only the floor near you should be lit, a Joker should be invisible until its holder comes close, with no arrow or name pointing to it, and the lights should come back when the round ends or you leave. Everything further off should be nearly black, but the joystick and buttons stay easy to see. In Ice rink you should run faster, slide a long way and bounce off the wall. In Pie rain, a shadow should show where each of many pies lands, and a hit should make you stumble. In Speed tracks there should be no trampolines and no track should cross another. The arrows should carry you their way, glow yellow before they turn round and feel smooth to ride.
22. Vibration, on a real iPhone and a real Android phone: catch the Joker (strong), hold it until it is about to blow (ticks), pass it (light), dodge (light), blow up (strong). Turn Vibration off (on the first screen of the arcade, or in the header of the Last Laugh player) and check that it all stops. On a Mac the setting should not appear. Check that the iPhone build includes PartyBuzz.mm and that the Android manifest asks for VIBRATE.
23. Setup and rooms: Joker Bomb should open on a first screen with Create room, Join room and Practice (only Practice without a room service). Create a room, press Invite and check that the code is on the clipboard, and join with it from a second window. Both should show the same ten stands. Only the host should be able to change the rounds (1, 3 or 5, starting on 3), the arena and the bots. Play a 1 round match, then press Change setup. The gold buttons should look gold in a built game, not orange or washed out: the colours were only checked in the editor. No round wins should show over heads during a match.
24. Note anything else that looks wrong.

Record the tested SHA, Unity version, pass or fail, issues and up to 12 screenshots under prototypes/arcade/Reports/004 on prototypes/unity6-arcade only. Keep BenchRuns, caches, players, full logs and credentials out of Git. Skip if a 004 report already exists.

# Arcade • Mac verification 005: Museum Hide and Seek

Status OPEN. First Unity build of Museum Hide and Seek, the new Grand Con (see prototypes/grand-con/MUSEUM-HIDE-AND-SEEK.md). Independent of 004. Same setup: a clean separate clone of the current prototypes/unity6-arcade tip on an idle Mac, Node 22.18+, Unity 6000.0.62f1. Functional and visual checks only.

```sh
npm ci --ignore-scripts --no-audit --no-fund
dotnet run --project prototypes/grand-con/HuntTests/Hunt.csproj
ARCADE_ONLY=grand-con ARCADE_CHECK=1 bash prototypes/shared-unity/play.sh arcade
bash prototypes/shared-unity/play.sh arcade
WEB_ROOMS=1 LOCAL_SEATS=2 bash prototypes/shared-unity/play.sh arcade
```

ARCADE_ONLY=grand-con runs the automatic check for The Grand Con alone, so it does not depend on Last Train.

1. Build and automatic check: copy any compile error exactly, above all from grand-con/Native/HuntTable.cs (Unity has never compiled it), and any shader error or warning naming HuntStone, HuntVisitor or HuntBeam. Record whether ARCADE_CHECK_PASS appears, and the exact error if not. The check saves hunt-setup, hunt-rooms, hunt-hidden, hunt-steal, hunt-torch, hunt-alarm, hunt-result, hunt-museum and hunt-laser. Put all nine in the report; they count toward its 12 screenshots.
2. Practice, test rooms: open The Grand Con and choose Museum Hide and Seek (new). The button should fit beside Practice tasks. Start as a thief. Hide beside each kind of exhibit, creep, step out, and steal a treasure. Get caught once and play on as a guard. After the teams swap, catch a thief by running into them, and check a real exhibit so the alarm freezes you. Play to the result, then Play again and End match.
3. Practice, museum: choose Museum: Museum at night with 12 players. Walk every room and the Grand Hall, and cross a doorway while its laser is on.
4. Look for: the camera going through walls or blank when you back into one, torch beams shining through walls, name tags overlapping each other or a panel, exhibits or players floating or sinking, a picture, plinth or treasure drawn as a solid square, magenta surfaces, missing sounds, unreadable text, and the Hide and Games buttons. Open the Rules guide (F1) from a running match.
5. Web room, two windows: choose Online room, create a room in one window and join with its code in the other, then Start. Hide in the thief's window while the guard's window looks at the same spot after the 12 seconds. The guard must see only an ordinary exhibit, with no name tag or mark, and must not see unlit thieves on the map. Then check it from the guard's window to catch the thief.
6. Say in a line or two whether hiding and searching feel fair, and how long each half lasted.

Record the tested SHA, Unity version, pass or fail, issues and up to 12 screenshots under prototypes/arcade/Reports/005 on prototypes/unity6-arcade only. Keep BenchRuns, caches, players, full logs and credentials out of Git. Skip if a 005 report already exists.
