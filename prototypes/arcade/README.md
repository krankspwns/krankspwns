# Unity desktop integration

Development build only. The legacy web client and production routing stay intact. No Mac performance review is queued. The earlier Crown and Train 001 reports apply only to those revisions.

| Practice game | Branch suffix after prototypes/unity6- | Local coverage |
| --- | --- | --- |
| Crown Clash | crown | Timed arrangement, editable predictions, leader strikes, scoring and session records |
| Last Train | train | Shared nights with 19 roles and 5–12 seats, sequential practice with 14 selectable roles, reports, discussion, weighted votes, ghost guesses, whispers and a journey log |
| Hidden Alliance | bridge | Bidding, partner calls, trick collection, timers, standings and deal reviews |
| Last Laugh | last-laugh | 3–10 seats, opponent swaps, draws, pairs, Joker elimination and draw history |
| The Grand Con | grand-con | First-person museum above the floor plan. Turn with Q and T or drag the view. WASD moves relative to the camera. Arrows and map taps follow the plan. E for the highlighted action, R to report, cooperative statues, tasks, bots and 45/60/90-second discussions. Practice messages stay local. Ghost messages are excluded from the final meeting record. |
| Grand Con Gallery | gallery | 4–12 seats, illustrated lots, rotating forgers, original-clue checks, editable claims, timed votes and case files |

The arcade branch assembles these six branches and the avatars branch. Shared artwork lives in ../shared-unity, including the 46 converted characters. Characters equips free looks for the current practice session. Both shops provide previews only. Keep this build private because it contains development practice for restricted titles.

In Crown Clash the four groups from left to right score high card, low card, closest to 10.5 and strongest pattern. Tap two faces to swap them. In all three card games the Joker, when present, uses JK and a crown. Each standard suit has a distinct shape.

On the arcade home screen or in **Rules**, **Language** cycles through English, Simplified Chinese and Traditional Chinese. The first launch uses the system language where supported. The player remembers the selection locally. The practice menu, collection controls, shared toolbar, rules, examples and turn hints have translations. Switching languages in the guide keeps the current example and your answers. The Grand Con also translates the briefing, private role panel, puzzle controls and map directions. Some game panels still use English. Player names and room messages keep their original text. The player falls back to English if no suitable Chinese font is available.

The **Motion** and **Effects** buttons remember your choices on this device for the current Unity player. Effects controls button taps and Last Train footsteps. Hiding the table, switching apps or pausing silences the player until you reveal the table. The functional check uses its own temporary options and leaves saved choices intact.

Select **Rules** in the practice toolbar or press **F1** for the current game’s objective and three steps. Close the private card first. Select **Try examples** or press the right arrow for three practice questions. Use the numbered buttons below the explanation or the left and right arrows to move between examples. Pick an answer with the mouse or keys 1–3. You can retry missed questions. Answers stay in the guide until you close it. To see a short reminder while you play, switch **Turn hints** on before returning. Hints replace the title during supported steps and reset when you leave the game. Choose **Return to table**, press **Esc** or press **F1** again to close the guide. Timers continue while you read.

## Reproduce

Use a clean checkout of prototypes/unity6-arcade with Node 22.18+ and locked dependencies. From the repository root run

```sh
npm ci --ignore-scripts --no-audit --no-fund
node prototypes/shared-unity/validate.cjs
node prototypes/arcade/test.cjs
env -i "$(command -v node)" prototypes/arcade/rooms-test.cjs
env -i "$(command -v node)" prototypes/arcade/letters-test.cjs
bash prototypes/arcade/native-rooms-test.sh
node test_rules.js
dotnet run --project prototypes/arcade/Tests/Arcade.csproj
```

The .NET 8 integration test loads the C# registration methods and drives the same offline menu dispatcher used by Unity. It checks a character change, restricted previews, six game entries, representative actions and returns to the menu. It does not render frames.

A licensed Unity 6000.0.62f1 Mac editor with macOS build support is required for the native player. Reserve an idle Mac first, including checking with the Vault operator. The launcher lock covers participating launchers only. Choose one launch command and close all players before another build.

```sh
bash prototypes/shared-unity/play.sh arcade
# Optional offline functional run with 28 local captures
ARCADE_CHECK=1 bash prototypes/shared-unity/play.sh arcade
# Optional functional session with two windows from one build
LOCAL_SEATS=2 bash prototypes/shared-unity/play.sh arcade
# Optional direct C# client with the same local service
NATIVE_ROOMS=1 LOCAL_SEATS=2 bash prototypes/shared-unity/play.sh arcade
```

The functional run starts one visible player. Leave it in the foreground. It writes 227 PNGs including two Chinese museum briefings, 12 translated practice examples and Simplified and Traditional Chinese home screens, six turn hint headers, retry and solved examples for each game, paired distant and close museum visitors, a synthetic Gallery private card, two pairs of Gallery reveal and finale frames, a corridor patrol and cabin visit, eight train departure frames, a Speaker vote, runoff, open and sealed train ballots, a selected seat, simulated private draws and spectator hands, three- and ten-seat Last Laugh tables, the Joker reveal, discarded pairs, the public museum briefing, Bridge bid, solo call and opening lead and a player log to a fresh check directory in `prototypes/arcade/BenchRuns/Unity6/Output`. Seven show the launcher and games. Two show Crown Clash calls and the first reveal. Three use a separate tier-three Crown fixture to check nine summoned blades, one finishing sword and zero blades with reduced motion. Four more show the hammer charge, rebound, crush and reduced motion. Four ice lance samples cover the draw, frozen hand, shatter and reduced motion. Five more cover the cannon fuse, opening volley, final volley, impact and reduced motion. Four saucer samples cover scanning, card lift, impact and reduced motion. Four comet samples cover the approach, first explosion, second explosion and reduced motion. Six meteor frames cover the small shower, the twin approach, both twin impacts, the top-tier blast and reduced motion. Eight tie frames cover the four pairs, collision, handshake, settled board and reduced motion. Seven Dragon frames cover approach, coil, charge, fireball flight, impact, climb and reduced motion. Seven Eagle frames cover the launch, Phoenix Hawk, dive, bank, talon strikes, climb and reduced motion. Seven Thunder frames cover the cloud, twin flank strikes, overlapping bolts, pillar, release, hand sparks and reduced motion. Seven Kraken frames cover the rise, four and six tentacles, eight-arm squeeze, impact, retreat and reduced motion. Seven tarot frames cover the Ace, Crown, Joker orbit, slam, impact, fade and reduced motion. Seven wolf frames cover the crescent and blood moon, eclipse lunge, bite, claw marks, fade and reduced motion. Six Kitsune frames cover the leap, orbit, foxfire volley, impact, fade and reduced motion. Six katana frames cover the draw, split, crossing cuts, hold, release and reduced motion. Five black hole frames cover opening, tile pull, collapse, impact and reduced motion. Five ninja frames cover the cast, lock, crossing blades, cuts and reduced motion. Seven shark frames cover the fins, breach, three individual bites, dive and reduced motion. These fixtures leave the live deal unchanged. Three show Gallery claims, a ballot and standings at a 12-player table. Two show the selected Vault route and a staged job list with both complete and unfinished tasks. Four cover museum inspection, a tap and witnessed knockout near the edge, a staged ghost beside its body and a simulated six-room CCTV wall with a carried exhibit. Three show museum discussion, ghost chat and the open ballot. Six show removal, a tie, a skipped vote, winners, roles and meeting history. Two show the statue handle while waiting and halfway through a paired pull. Three more show the Lobby exhibit and paired delivery views with normal light and a blackout. Four show the museum puzzles after a wire connection, memory replay, scan and tile rotation. Sixteen cover Cat, Ghost and Star Witch at idle, two points in a walk and celebration, plus full and close outfit comparisons for Cat and Ghost. It exits on routing errors, missing actors, unsupported visible materials in the fitting room, missing comparison photos, flat captures or insufficient change between paired samples. The scripted poses bypass button input. Review the captures for legibility and the log for shader issues. This check dispatches option indices and cannot validate physical input, layout quality or multiplayer. It collects no performance metrics.

Use Games to return, number keys or buttons to act and arrows to page. While editing a claim, use buttons to choose actions. Hide covers the table. Focus loss or a pause also covers the screen until you choose Show table after returning. Turn timers keep running. Test app-switcher previews on actual devices because the operating system may take a snapshot before Unity receives a focus event.

In Last Train shared night practice, select Walk every visit and Walk corridor. Use Step left or Step right to move a whole bay. For continuous movement, use WASD relative to the camera. W walks toward the center of the view. Turn with Q or E. On touchscreens drag on the left half of the upper scene to move and on the right to turn. The lower strip shows nearby figures and the remaining patrol time. Nearby strangers trigger directional footsteps. Select Steps on to mute both your own steps and warnings. Entering a cabin removes aisle sightings and silences footsteps.

In sequential Last Train practice, the Inspector checks new cabins first. Ghost whispers arrive at dawn and stay private to the recipient. A whisper cannot force a bot to vote for a named traveller.

In Last Train practice, choose Next on the role menu, then Shared night. Bots remember their own Inspector results and consider public accusations from the last two rounds. A silenced Inspector cannot announce a check. Choose a table size and role. Choose Depart for direct actions or Walk every visit for door-based targeting. As a Saboteur, open Private card to check team votes and allies’ current doors. Choose No attack to ask allies to skip. Allies already walking keep their destination if you switch targets. A submitted corridor vote stays locked. Select Walk corridor to move left or right around the train. Arrows show the direction of nearby walkers. Hiding lets you keep watching the aisle until you move. Each phase gives you 15 seconds outside, shared across trips. Moving reveals you. An Inspector can dust an empty cabin and a lead Saboteur can plant a bomb there. Choose Depart with events or Walk with events to enable random events and timed discussion and voting. Timed journey and Quick journey add automatic transitions from boarding onward, with 45 or 30 seconds per night stage. You can still act early. Receiver searches carry over into responses. Set speaking time before boarding. Pin a suspect separately from voting, use Speak for a public message, or use Last words after a vote removes you. Event effects appear above the action details. Letters stay in a practice outbox on the private card. Reactions last eight seconds and snack coins last one journey. Confirm moves first, then responses. Each stage advances locally with bots. During moves, a Passenger can search the five cabin areas for two receiver parts. Other good roles can flip for a listening clue. After heads, hold the button or Space to keep the needle centered. Check your private card at dawn. A ghost in shared practice can predict the vote with practice coins. Use Ghost whisper before starting Ghost climb or the whisper expires. Use WASD or arrows to move, drag or press Q and E to turn, Space to jump and R to face the next block. Touch players can use the left pad and Jump. Gold platforms save progress. Reach the signal after at least 12 seconds to learn one role privately. Back suspends the climb. A ghost can guess surviving Saboteurs or, on the opposing team, identify the remaining travellers with powers.

With NATIVE_ROOMS=1 the C# menu connects directly to the launcher’s private Unix socket. The shared Node service still hosts the two public games. The default launcher retains the per-player JS adapter. If the direct connection fails, the menu returns to practice. Rejoining creates a new seat. There is no automatic recovery of the previous hand.

For local multiplayer choose Local rooms in both windows, create in one and join the matching code in the other. Add four bots for a six-seat Train journey. The private socket and in-memory room service last only for this session.

Last Train hosts can fill up to 12 seats, switch between shuffled and standard roles, set timed speeches with Open lounge off, and pause or resume a journey. With Open lounge on, choose a time zone at dawn or clear your choice. During discussion, select Lounge floor to walk to an unoccupied tile. Nearby travellers appear as punch targets. Select Read messages to return to the transcript. A Speaker with an unused double vote can choose a Double action for an eligible traveller.

In Last Train local rooms, choose Letters and an eligible human traveller to send a private message. Open Private card in the letterbox to read the current page and use Mark page read to clear its unread count. Drafts stay on this client during polling. Switching recipients, leaving the editor or advancing to another phase can clear a draft. Discussion messages appear to the room. When Team chat is available at night, open Private card to read your team’s messages. Last words become public when sent.

In a Last Train local room, choose Enter hall to see your patrol. Use Left and Right for whole steps or the same WASD and touch controls as shared night practice. The room confirms each doorway crossing. Exit cabin returns to the aisle. Return takes you home. The lead Saboteur enters a cabin to commit an attack. Other Saboteurs mark their choice at a door. A role power keeps the existing attack choice. Open Private card for team choices, receiver logs, visitors and role clues. After elimination, choose Ghost guess to select targets, undo choices and lock the list. Ghost whisper lets you send one word to a living traveller with an optional subject.

In local Last Train rooms, eligible travellers can choose Listen at door during the first night phase. Flip heads and hold Space or the lean button to keep the needle in green for eight seconds. After two tails, rub 15 times for another flip, then 25 for the final attempt. Passengers search for receiver parts instead.

Eliminated travellers can choose Ghost climb. Starting closes the unused whisper option. Use WASD or arrows to move, Space to jump and Q or E to turn. Gold platforms save checkpoints. Back returns to the table and Resume climb restores the current attempt in the same session. At the peak, choose one role to reveal on the private card.

In Last Train local rooms, choose Reactions during social phases. Suspicion pins shows public totals. Your private card identifies your own pin and personal quest. After the journey, choose Journey summary for roles, awards, quests, weighted ballots, night actions and session standings.

In The Grand Con, start scanner drags inside the pad or use the arrow keys. Scan all five numbered marks in any order. Watch again clears the memory sequence input and leaves the deadline unchanged.

In The Grand Con, Inspect follows you and stops at the floor edges. A gold ring marks a tap, even when the route is blocked. A pink arc marks a knockout you witnessed or experienced. Follow the gold dots to your nearest unfinished job or the delivery point for a carried exhibit. Cyan squares mark the route you are walking. Choose Guide below the floor details to see jobs and rooms. Next changes pages. Completed jobs stay visible and cannot be selected. Numbered resets identify separate stolen displays in the Vault. Choose a destination to change the gold line without moving. Choose Automatic to resume suggestions. Motion off keeps the dots still.

In The Grand Con, discussion lasts 45, 60 or 90 seconds. Select an active guest to name a suspect without clearing your draft. Use Send or press Enter in the message field. Hold the private card button to check your role during the discussion or ballot. Ghost chat keeps unsent text when you close and reopen it in the same phase. A new meeting clears that draft. You can start voting after the first ten seconds. Choose a player or Skip, then select Seal vote to confirm. You can change the selection before sealing. An unsealed vote counts as Skip after 25 seconds. A tie removes nobody. The verdict shows ballots grouped by choice for eight seconds. Removal reveals the player’s team. Motion off skips the entrance animation. After the match, select All roles to reveal the roster or Meeting history to review reports, discussion and ballots. Play again clears the previous match.

To move a statue, approach it and select its action. Drag the handle into green or hold Space or Right Arrow. Two players must pull together for six seconds. If your helper leaves, keep pulling to preserve progress. Select Leave statue to return to the floor.

A locked door reopens after 12 seconds and power returns after 20 seconds. To restore either sooner, approach the locked door from either side or visit Security for power. Finish the repair before the displayed countdown ends. Thieves can check their shared 35-second cooldown on the private card.

Open Characters, Shop or Royal Shop to browse by name. Choose Idle, Walk or Celebrate to preview motion. Drag the 3D model to turn it and use Face forward to reset. Motion off keeps the pose still. For characters with original outfit photos, select Compare outfits and Close-up to inspect the details. View in 3D returns to the model. Browsing leaves your selection unchanged until you choose Equip.

Opening the built arcade player without the launcher selects offline practice. All six practice tables run in C#. Characters, Shop and Royal Shop work offline with session-only free equipment and preview-only paid items. Choose Characters and Equip before opening Local rooms through the launcher. Your free character follows you into Crown Clash and Last Train. Guests can choose matching characters. Return to Games to change your selection. The Grand Con is a playtest with 5–12 seats including bots. In the museum briefing choose Practice tasks to rehearse or Enter museum to play. At meetings, compare witness accounts and alibis. Bots can skip a vote, and a thief can bluff about checking an exhibit. Click a room on the map or choose its name from the actions. The build script uses Node for validation. The original JS version remains available for comparison. The tests exercise the data exchanged with Unity. They do not run the Unity player.

## Remaining acceptance work

- Verify native compilation, materials on Metal including bases, every avatar, legibility, privacy on focus loss and end-to-end controls. The new stage shader has no native sign-off.
- Match original scenes, character animation, attack library, audio, menus, help, accessibility and translations. Complete secondary modes including Train ghost activities, lounge movement and special powers.
- Complete account, guest recovery, friends, invites, inventory, progression, authorized shops, real room discovery, reconnect and voice. Local guest rooms cover Crown and Train only. Keep owner checks on the four restricted games.
- Verify the direct socket on macOS and replace the remaining local service dependency for mobile distribution. Test on devices and against isolated web peers.
- After functional and visual parity is signed off, request one Mac performance review at a time. Keep the web version available.


## Hidden Alliance practice

Choose 2, 4, 6 or 8 deals. The turn control cycles through 60 seconds, 90 seconds, unlimited and 30 seconds. Shuffle seats to move your character before play. Switch Paced bots to Instant bots for immediate moves without the collection delay.

A timeout passes the bid, calls a missing ace if available or plays the lowest legal rank. Gold outlines mark playable cards. Check the private card for the auction, last trick and known team totals. Review a completed deal to see the original hands, then return to the results. Rematch keeps the table settings.


## Crown Clash local rooms

Hosts can change the timer, joker setting, multiplier, call window, chat and drink mode. Choose Lock hand when cards are arranged. Unlock hand is available until everyone is ready. During calls, use Private card to check your picks and Edit row to change one. Table predictions opens after the window closes. Players may reveal their own row, or the host can reveal for everyone.

After four rows, the table shows penalty totals including late points. Session standings tracks wins, calls and streaks. Everyone can choose Ready again to start the next round together, or the host can choose Deal again. Table chat supports messages up to 140 characters and reactions.

## Crown Clash practice

Settings lets you set the arrangement clock and the time shared by all four calls. Deal new hand resets the session. Deal again preserves wins and streaks. The last player ready takes one extra point. When the clock expires the game locks your current arrangement. After locking, the cards stay hidden until their row opens.

Choose a player or skip each call. You can edit a completed call before the window closes or choose Reveal now. Unanswered calls count as skips. Each reveal shows the row cards, calls and penalties. Open Row details for attack leaders or the private card at standings for the session record. The Swords attack sends a separate volley at each of up to three losing seats. The top-tier Hammer strikes twice for one penalty. Ice encases each targeted hand before it shatters. Top-tier cannons fire twice from both sides and apply one penalty per losing seat. The saucer scans and lifts each targeted hand before firing. The comet launches every 450 ms and explodes twice at the top tier. Meteor showers release each hand on the final impact, including the second hit of the twin attack. The shark bites across each hand from the side it approaches. The ninja throws orbiting stars, then one or two giant blades cross the hand before the cuts land. The black hole pulls each losing tile in sequence and collapses into two shock waves. The katana draws once and cuts each losing hand one, two or four times before the final mark appears. Kitsune leaps to the losing hand and fires four, six or eight flames. The wolf pack leaps in front of the moon, then dives toward the losing cards and leaves three to five claw marks. The tarot attack sends six to ten cards into orbit before the Ace, Crown or Joker strikes the hand. The Kraken rises from the waves and draws four, six or eight tentacles around each losing hand. Thunder fires four, five or seven main bolts and adds flanking strikes at the upper tiers. Dragon charges at the mouth and launches a curved fireball before climbing away. Eagle dives toward the cards and banks away as three, five or seven talon cuts hit the losing hand. A full tie brings two summons together and ends in a handshake without a penalty. Skip clash shows the settled board without advancing the row. Motion off shows settled results immediately.


## Gallery practice

Use Private card to write a question for the seller during the clue change. Guided play allows this during discussion if the opening step was skipped. The question stays on the private card through voting. It resets for each lot and never becomes a public claim or case file entry.

At table selection, cycle Guided pace to Timed auto or choose a 60, 90 or 120 second discussion. Auto allows 10 seconds per player with a 60-second minimum. The forger has 30 seconds to seal one replacement. If they miss the deadline, the game chooses an eligible clue. Open Private card to preview the original and replacement clues, then confirm the change. During discussion, select another player on the card and confirm to see their original clue. You have one audit per match. The clock runs while the card is open. House bots can also use one private audit when claims disagree. Each report helps only its reader on that lot. Bots give quoted evidence more weight than a bare stance.

In timed play, bots post and vote at different times. A new or edited claim can prompt a private audit. Choose REAL or FAKE and confirm to lock your vote. You may switch choices before confirming. An unconfirmed choice counts as missed at timeout. The roster shows who has voted. Check your private card for your saved choice. The verdict appears when everyone has voted or the timer runs out.

Claims are optional. Type up to 180 characters, choose REAL, FAKE or Not sure, then press Share claim. Update claim replaces your message in place. Timed play requires two seconds between posts. The board stays readable during voting. Add 30 seconds once per lot or start the vote early. A missed vote counts toward the majority threshold and provides no approval. Case files show the verdict, changed clue, votes and original evidence paired with claims. Opening a case file leaves the clock running.

Use Verdict to compare the altered and original clue, Votes to see each group of voters, and True clues to compare original evidence with claims. Select Standings at the end to reveal both teams. Cycle the pace there before Play again to change the next match without changing table size.
