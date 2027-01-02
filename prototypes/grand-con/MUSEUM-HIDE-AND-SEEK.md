# Museum Hide and Seek: the new Grand Con

Status: built, never run in Unity 6 yet. Waiting on Mac check 005 in [HANDOFF.md](../arcade/HANDOFF.md). Chosen by the owner on 2 January 2027 from the Private games proposal. The existing Grand Con game stays in place until the owner decides to retire it.

**Goal:** steal more treasure than the other team.

1. Two teams of two to six. One starts as thieves, the other as guards. The guards wait 12 seconds with their eyes shut while the thieves hide.
2. Thieves copy any exhibit within 3 m and can creep at walking pace while disguised. They take a treasure by standing out of disguise at its plinth for two seconds.
3. Guards search with a torch. Running into a thief in the open catches them. They can also check an exhibit within reach: a disguised thief is caught, but a real exhibit rings the alarm and freezes the guard for 4 seconds, 2 more each time in that half, 10 at most.
4. A caught thief joins the guards after 4 seconds, so nobody sits out.
5. After three minutes, or once every thief is caught, the teams swap. Most treasure wins, then fewest thieves caught, then it is a draw.

There are always fewer treasures than rooms and one to a room. A stolen one comes back in another room, and one that a guard stands beside for 10 seconds moves, so waiting at a plinth does not pay.

Two museums. **Test rooms** is three plain rooms off a hallway with three kinds of exhibit, for judging the rules. **Museum at night** has six rooms around a Grand Hall, five kinds of exhibit, moonlight, and red lasers on four doors (on for 3 s, off for 3 s) that light up a thief who trips them. The treasures are Gallery's artwork.

## Where to play

In the arcade or the Grand Con player, open The Grand Con and choose **Museum Hide and Seek (new)**. Setup has Start, two more or two fewer players (4–12), the museum, which side you start on, and Online room when a room service address exists. WASD or arrows move, drag or Q and E turn, and the stick sits at the bottom left for touch. Space or the gold button hides, steps out or checks the exhibit in reach.

## Keeping secrets and staying fair online

The room ([api/museum-hide.js](../../api/museum-hide.js), rules in [lib/museum-hide-rules.js](../../lib/museum-hide-rules.js)) decides everything that matters:

- A guard's phone is never told where an unseen thief is, and a disguised thief arrives as one more exhibit with no mark on it. Thieves see everyone.
- Each phone moves its own player at once. The room caps how far a report may move and blocks walls.
- A guard's catch and check are accepted if they were in reach during the last 300 ms, so a slow connection does not lose them.
- Every phone holds the same exhibits. A modified app could compare the list at the start with the list later and spot the new one. Stopping that needs the room to send only the exhibits a guard can see, which is better done on the planned shared game server.

Rooms use today's polling service. Like Joker Bomb, full rooms at scale belong on the shared game server.

## Files

- [Native/HuntRules.cs](Native/HuntRules.cs), [HuntBots.cs](Native/HuntBots.cs): rules, museums and bots in 50 ms steps, matching the room's rules exactly.
- [Native/HuntPractice.cs](Native/HuntPractice.cs): setup, practice against bots, results and the staged moments for screenshots.
- [Native/HuntRoom.cs](Native/HuntRoom.cs): a web room seat.
- [Native/HuntTable.cs](Native/HuntTable.cs): the Unity museum, players, torches, lasers, camera, input and HUD. Unity only. Hooks in through `UpdateHunt` and `DrawHunt` in [PartyTable.cs](../shared-unity/Runtime/PartyTable.cs).
- [Native/HuntTags.cs](Native/HuntTags.cs): name tags that never overlap each other or a panel.
- [Native/HuntSounds.cs](Native/HuntSounds.cs): sounds made in code. [Native/Resources/Museum](Native/Resources/Museum): shaders and the treasure art.

## Checks

```sh
dotnet run --project prototypes/grand-con/HuntTests/Hunt.csproj          # rules, museums, 60 bot matches, practice from both sides, staged moments
dotnet run --project prototypes/grand-con/HuntTests/Hunt.csproj -- room  # two C# phones and two bots play a whole match through the room
node prototypes/grand-con/hunt-parity.cjs                                # room and Unity rules agree on 24 bot matches
node tests/museum-hide.js                                                # room API: secrets, reach, walls, a full match, rematch, leaving
dotnet run --project prototypes/arcade/Tests/Arcade.csproj               # includes opening it from The Grand Con and returning, and name tags
```

The functional check saves nine screenshots (hunt-*.png). `ARCADE_ONLY=grand-con ARCADE_CHECK=1` runs it for The Grand Con alone, after the character checks that always run first.

## Not done yet

- Real Unity 6 has not compiled or drawn any of this. The Unity-only code was compiled in the cloud against Unity 2021.3 reference libraries, and the shaders were only checked for syntax.
- Balance. Among bots the guards often catch everyone in 75 to 140 seconds. Real groups need to show whether disguises, the alarm freeze and two-second thefts feel fair. The numbers sit together at the top of both rules files.
- No web client. Rooms are playable from the Unity player only.
- Only the guide, its hints and the menu button are translated.
