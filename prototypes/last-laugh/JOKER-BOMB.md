# Joker Bomb: the new Last Laugh

Status: builds and plays on the Mac (Mac check 003, 2 January 2027). Fixes from that check are waiting on Mac check 004. Chosen by the owner on 2 January 2027 from the Private games proposal to replace the Old Maid rules. The card game stays in place until the owner decides to retire it.

**Goal:** don't be holding the Joker when it explodes.

1. Everyone runs around a 3D arena. One player holds a ticking Joker, shown over their head.
2. Get within 2.2 m of someone and press Pass. Running into them does nothing. You can't pass it straight back to whoever passed it to you for 2.5 seconds, and not until they have moved away (2.5 m apart), so two runners standing together don't swap it back and forth. A new holder can't pass for 0.4 seconds.
3. It goes from calm to angry to about to blow as the fuse burns, ticking faster and laughing louder. Nobody sees the exact second: the room only ever sends those three moods. When it goes off, the holder is blown into the stands and is out.
4. A new Joker starts at once. Six or more players left get two.
5. The last player standing wins the round. A match is 1, 3 or 5 rounds, three unless the host picks otherwise. Most round wins takes it, so it ends early once someone has more than half. Ties go to whoever has more points: one for each player you outlasted, and one for each assist from the stands.

**Dodge.** A runner without the Joker has a Dodge button: a 3 m roll in 0.3 s the way they are running, or away from the Joker when standing still. Nobody can pass to them for 0.45 s, and it comes back after 3 s. The room clears the spots they stood on before the dodge, so a slow phone can't catch them there. Bots dodge too, usually within a second of a holder coming closer than 3 m.

**A missed Pass.** Pressing Pass with nobody in reach for the next 0.3 s makes the holder stumble: 40% speed for 0.7 s, and no passing. The same happens when the runner dodges it, and both players are told who dodged whom.

**Assists.** A pie or peel that hits a runner in the 3 s before they are passed the Joker earns its thrower a point and a line on every screen, such as "Pip's peel got Maple!".

**The last two.** With two players left the wall waits 1.5 s, then slides in over 8 s to 55% of the ring. It pushes runners in, and shuts each trampoline as it reaches it. The ring opens again for the next round.

In bot matches rounds last as long as before. Passes drop by about a quarter with ten players, with 17 dodges a round, and the last two take about 11 s.

**Modes.** The first round is plain. Each later round draws one of six modes at random, and none comes twice in a match. A card says what it is called and how it works, and a small label stays in the top left corner.

**Countdown.** A big number counts down over your runner before every round, 3 s for the first and 5 s for the others, then "GO!". The last three seconds beep.

| Mode | What changes |
| --- | --- |
| Lights out | You see about 4.2 m around you, and the rest is as good as black. Out there the Joker is invisible too, with no name tag or danger arrow for its holder. You can still hear it tick from its side. Bots see less far too. The stands see the whole ring, dimly |
| Quick fuse | Fuses run 6–9 s |
| Turbo | Everyone runs 25% faster, with a wider view |
| Ice rink | Everyone runs 1.45 times faster, but speeds up, turns and stops slowly. They slide about 4 m from a run and bounce off the wall |
| Pie rain | A pie falls from the sky every 0.1 s, or 0.2 s in the small ring. Half are aimed near someone. Each shows a growing shadow for 1.2 s. A hit covers you in cream and makes you stumble for 0.7 s, though not again for a second after that, and a dodge rolls clear. Nobody scores for them |
| Speed tracks | Four tracks round the middle, none crossing another, take the place of the trampolines. They carry anyone on them 6 m a second along their arrows, on top of their own running. Every 8 s each one turns round, 2 s after the last, and glows yellow for the second before |

**Secret cards.** Before every round each player picks one of five poker cards. It works once that round, from a small card above the Dodge button (F at a desk). Nobody is told what anyone else holds, not even by the room's replies. Everyone has the countdown plus 8 s to pick, and once the last player has picked only the 3 s countdown is left. Until then a tap on the card changes it. Without a pick you keep your last card, or get a random one the first time. Bots pick at random and play theirs when a holder is close or there is someone to catch.

| Card | What it does | What you see |
| --- | --- | --- |
| Shield | Nobody can pass to you for 5 s. Not while you hold the Joker | A blue bubble of hexagons, which flashes when a pass hits it and flickers in its last second |
| Vanish | You are invisible for 3 s, with your name, your Joker and the arrow to it. You can still be caught, and your shadow stays | Purple smoke. You see yourself as a ghost, and so do players who are out |
| Long Arm | Your next pass within 5 s reaches 6.6 m, three times as far. Only with the Joker | A red circle on the floor, and a boxing glove on a folding arm that shoots out |
| Freeze | Everyone within 4 m is stuck for 1.5 s, unless they are in the air or in a dodge | A wave of frost and ice spikes, and a block of ice round each of them that shatters |
| Return to Sender | For 3 s, a pass to you goes back to its sender, who stumbles. Not while you hold the Joker | Gold arrows that only you can see. Nobody is told until it springs, and then the Joker flies there and back |

In bot matches rounds last about as long as they did without the cards.

**Vibration.** Phones buzz for what happens to you: hardest when you catch the Joker, blow up or win, medium for a stumble, a pie, a peel, someone else's blast or the last two, and lightly for a pass, a dodge, a trampoline, a throw or an assist. While you hold the Joker you feel it tick, harder when it is about to blow. **Vibration on / off** is next to the sound setting, on phones only. iPads and some Android tablets have no motor. [PartyBuzz](../shared-unity/Runtime/PartyBuzz.cs) sends them, with a small [iPhone plug-in](../shared-unity/Runtime/Plugins/iOS/PartyBuzz.mm). Nobody has felt them on a real phone yet.

While you don't hold the Joker, an arrow at the edge of the screen points to a holder you can't see, and grows and reddens as they close in. The ticking comes from their side. There is no arrow for a holder who can't pass it back to you yet.

Players who are out stand in the stands and throw pies (slow a runner for 1.5 s) and banana peels (a 0.9 s slide). Both take 0.7 s to land, and a peel trips nobody until then. The thrower turns to the spot, winds up for the first 0.24 s with the pie or peel in hand, then throws it overarm. Your own character holds whichever one you have chosen, and the camera in the stands starts just behind them. The arena is the Joker's Casino: a card table of plain green felt under a neon city. It has a spinning roulette wheel, four poker chip trampolines that throw you across the ring (nobody can tag or be tagged in the air) and three giant playing cards. A card swings round on its pin as a runner pushes through, and it hides whoever is behind it. One that stands between you and your camera turns see-through.

The ring is 13 m from the middle to the wall. Matches with three or four seats use one three quarters that size, with the trampolines and cards moved in to fit, and the setup screen says "Small ring". In bot matches that gives about 35% more passes. The size is set by the seats at the start and never changes during a match.

After a throw, a player in the stands waits 3.5 s, plus 0.75 s for every other player who is out, up to 8.75 s. In ten-player bot matches pies land about 17 times a round instead of 28, and the last three runners spend 25% of their time slowed or sliding instead of 41%.

Fuses run 8–13 s, except in a Quick fuse round. In bot matches a round lasts about 20 s with three players and 50–80 s with ten.

## Where to play

In the arcade or the Last Laugh player, open Last Laugh and choose **Joker Bomb (new)**. The first screen has **Create room**, **Join room** with a friend's four-letter code, **Practice** and your name. Without a room service address only Practice is offered. Both ways lead to the same lobby: ten stands with the characters on them, and a card with the rounds (1, 3 or 5), the bots and Start. In a room the card also shows the code. Invite, or any empty stand, copies it. Only the host can change the match. After a match, Change setup goes back to the lobby. Drag the joystick at the bottom left to run, and drag anywhere else to turn. A thumb that lands elsewhere on the lower left brings the joystick to it. The camera also swings round after you, so one thumb is enough. While you hold the Joker a Pass button waits at the bottom right. It is faint until someone is within reach, then turns gold. It works under your other thumb while you run, and a press up to 0.3 second early still counts. Without the Joker the same button is Dodge: it throbs when a holder is close and counts down the seconds after you use it. When the button changes, presses are ignored for 0.35 s, so a late Dodge is never a missed Pass. Bots have no button, so they pass when they get within 1.25 m. Nobody moves in the stands, so a Throw pad takes the joystick's place there. Drag it to aim and let go to throw. The pad is a small map of the ring as you see it: sideways sets the direction, and up throws further and higher. While you drag, a dotted path runs from your hand to a ring as wide as what the throw will hit. Letting go back in the middle cancels, and a tap throws nothing. Throw shows the seconds left until your next one. Pie and Peel sit at the bottom right, under the other thumb. Dragging anywhere else turns the view. Keys still work at a desk (WASD or arrows, Q and E, 1, 2 and Space, which passes or dodges, or aims from the stands while held) but the game no longer mentions them.

## Trampolines on slow connections

Your phone throws you the moment you touch a trampoline. Replies written before the room heard of it no longer pull you back, and your phone reports the trampoline, then the landing spot, until both agree. The trampoline spot is sent unrounded, because rounding could put a runner at its very edge just outside, and the room would refuse the jump. If the room throws you first, you take off from where you stand. A trampoline the closing wall is about to cover waits for the room. The check plays two phones 400 ms away and fails if either runner moves more than 1.2 m in a frame or a jump is cut short.

## Fair tagging on slow connections

The proposal's main risk. The room ([api/joker-bomb.js](../../api/joker-bomb.js), rules in [lib/joker-bomb-rules.js](../../lib/joker-bomb-rules.js)) decides every pass and blast:

- Each phone moves its own runner at once, so your own movement never waits for the network. It reports position and speed about ten times a second. The room caps how far a report may move (6.6 m/s plus 0.8 m), keeps runners inside the ring and out of posts, and stops anyone who falls silent for two seconds.
- A holder's phone reports a press of Pass and the room time of the reply it was drawing. The room ignores anything that was not a press, and accepts a press if the target was within 2.55 m of the holder in the last 300 ms, or since that moment on a slower connection, 800 ms at most. A press is not lost to lag, and nobody can be passed the Joker from across the ring. Quick phones keep the 300 ms window.
- A phone remembers the spots it reported in the last four seconds. Its own runner jumps back only when the room holds it somewhere it never was, not because the room's copy is behind.
- A fuse counts 250 ms after it ends, so a press sent just in time still passes the Joker.
- Every move request succeeds. A late or stale report is ignored, so a slow phone never shows an error mid-chase.
- Other runners are drawn a little ahead of their last report and smoothed.

Measured before passing needed a press, in a simulation of two phones and two bots using the room's rules: with up to 40% random extra delay, touches that passed the Joker within a second went from 61% to 94% at a 300 ms round trip, 15% to 79% at 400 ms and 11% to 53% at 500 ms. They stayed at 96–99% at 200 ms and below. The price: on slow connections the holder is further away on the caught player's own screen (about 5 m at 400 ms). Beyond 400 ms, touches still go missing until matches move off request-and-reply HTTP.

The web room protocol polls over HTTP, and every report saves the room. That is fine on loopback and for testing. Full rooms of ten phones on the production Redis store would mean about 100 writes a second to one room, so real play at scale belongs on the planned shared game server.

## Files

- [Native/BombRules.cs](Native/BombRules.cs): the rules, arenas and bots. Steps in 50 ms slices with mulberry32 numbers and written-out constants, so a bot-only match plays out exactly as the room's rules do.
- [Native/BombPractice.cs](Native/BombPractice.cs): practice setup, the match against bots and results. Opened from [LastLaugh.cs](Native/LastLaugh.cs).
- [Native/BombRoom.cs](Native/BombRoom.cs): a web room seat, with local movement, touch claims and throws.
- [Native/BombTable.cs](Native/BombTable.cs): the Unity arena, runners, Joker, stands, effects, camera, input and HUD. Unity only. Hooks in through `UpdateArena` and `DrawArena` in [PartyTable.cs](../shared-unity/Runtime/PartyTable.cs).
- [Native/BombFx.cs](Native/BombFx.cs): the Joker's three faces, the blast and the flight into the stands, the danger arrow and the fuse lamps. Unity only.
- [Native/BombHand.cs](Native/BombHand.cs): the hand of secret cards, their pictures (drawn in code) and the card button. Unity only.
- [Native/BombPower.cs](Native/BombPower.cs): what each secret card looks like in the arena. The bubble, the ice and the ghost share [BombAura.shader](Native/Resources/BombAura.shader). Unity only.
- [Native/BombRunner.cs](Native/BombRunner.cs): one runner. The run is made from the character's own walk clip, with longer strides, a lean and steps timed to the ground speed, so every roster character can run. Unity only.
- [Native/BombCrowd.cs](Native/BombCrowd.cs): the audience. The crowd and the city behind it are one mesh that its shader bounces. Unity only.
- [Native/BombCasino.cs](Native/BombCasino.cs): the casino itself: the felt, chip wall, roulette wheel, chip trampolines, swinging cards, skyline and dice. Unity only.
- [Native/BombSetup.cs](Native/BombSetup.cs): what the first screen and the lobby show. No Unity calls, so the checks cover it.
- [Native/BombLobby.cs](Native/BombLobby.cs): draws the first screen, the name and code entry, the lobby and the game's buttons. Unity only.
- [Native/BombResults.cs](Native/BombResults.cs): the results screen: the top three on a podium, everyone else standing beside it with their scores, and confetti. Unity only.
- [Native/BombPodium.cs](Native/BombPodium.cs): the curtains, round stage and fluted podium behind the setup and the results, turned in code and merged by colour. Unity only.
- [Native/Resources/BombGlow.shader](Native/Resources/BombGlow.shader): soft fire, flash, shock ring and scorch marks. BombCrowd, BombCard and BombConfetti sit beside it.
- [Native/BombJoker.cs](Native/BombJoker.cs): the Jester Bomb, swept in code into one mesh for each mood and drawn by its own shader, BombJoker. About to blow, the shell burns red and throbs on every second tick (2.5 times a second, steady with reduced motion). Unity only.
- [Native/BombLook.cs](Native/BombLook.cs): the fuse moods and where the danger is. No Unity calls, so the checks cover it.
- [Native/BombTouch.cs](Native/BombTouch.cs): which finger runs, looks, taps or presses a button. No Unity calls, so the checks cover it.
- [Native/BombSounds.cs](Native/BombSounds.cs): tick, laugh, blast, pass, pie, peel and trampoline sounds, made in code.

## Checks

```sh
dotnet run --project prototypes/last-laugh/BombTests/Bomb.csproj          # rules, 192 bot matches, a practice match from your seat, secret cards, fingers, smooth running, ring sizes, throw waits, danger arrow, sounds
dotnet run --project prototypes/last-laugh/BombTests/Bomb.csproj -- room  # two C# phones and two bots play a whole casino match through the room, then a match with 400 ms of delay
node prototypes/last-laugh/bomb-parity.cjs                                # room and Unity rules agree event for event on 24 bot matches
node tests/joker-bomb.js                                                  # room API: secret cards and who hears of them, fair tags, speed checks, hidden fuses, ring sizes, throw waits, a full match, rematch, leaving
dotnet run --project prototypes/arcade/Tests/Arcade.csproj                # includes opening Joker Bomb from Last Laugh and returning
```

## Not done yet

- Mac check 003 found the camera sinking into the ring wall, crowded name tags and swaps back and forth between runners standing together. Fixed in code; Mac check 004 in [HANDOFF.md](../arcade/HANDOFF.md) confirms.
- The Joker, blast, flight, danger arrow, fuse lamps and reduced motion were checked in pictures from Unity 6000.7.1f1 on Windows, 2 January 2027. Not yet seen on the Mac's Unity 6000.0.62f1 or a phone, and nobody has listened to the ticking's side. The C# danger checks compile but have not run.
- The crowd, curtains and results were checked the same way. With ten players in the old circus arena, draw calls went from about 490 to 155 in the ring and 710 to 195 from the stands, because still scenery is merged and the table behind the arena is no longer drawn. Not measured on a phone.
- The casino replaced the circus on 3 January 2027. With ten players on a Windows PC a frame takes 1.8 ms in the ring (1.8 ms before) and 1.8 ms from the stands (2.4 ms before). The city and dice share the crowd's draw, and a card blends only while it is in your way. Not measured on a phone.
- The run, shadows, trampoline flights and joystick were checked in pictures on Windows, 2 January 2027. Until then practice drew runners only at the rules' 50 ms steps, which restarted the walk on most frames, and characters faced backwards. Nobody has used the joystick with a real thumb yet. The C# checks, with a whole online match and the 400 ms connection, first ran on Windows on 2 January 2027, as scripts inside the Unity editor.
- The secret cards were checked in pictures and with two C# phones in a room on Windows, 3 January 2027. With ten players and every effect on at once a frame takes as long as without them (1.8 ms). Nobody has heard their sounds or tried them on a phone, and no people have played them against each other yet, so the times and distances are first guesses.
- No web client. Rooms are playable from the Unity player only.
- No emotes, gifts or room translations yet. Only the guide and its hints are translated.
- The functional check (`ARCADE_CHECK=1`) saves seven Joker Bomb screenshots (bomb-*.png), staged with [BombStage](Native/BombPractice.cs), but has not run on the Mac yet.
- Human playtests: whether tagging feels fair at real latencies, whether 8–13 s fuses and two Jokers at six players keep rounds near a minute, and whether the stands stay fun when a throw can take almost nine seconds to come back.
