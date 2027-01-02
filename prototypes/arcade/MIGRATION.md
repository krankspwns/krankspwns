# Six-game migration progress

Active migration covers Last Laugh, Hidden Alliance, Crown Clash and Last Train. Work on Gallery and The Grand Con is paused by owner request. No game has native player sign-off yet. Offline checks cover rules and menu routing. Keep the web client available and the Mac performance queue closed.

| Area | Implemented and checked in source | Remaining work |
|---|---|---|
| Last Laugh | C# practice for 3–10 seats, clockwise draw circle, safe placements, spectator hands after going out, private draw notices, paged pair cards, final Joker reveal, clockwise seating including your own seat, the last 60 draw records, drag or tap to swap seats and move cards, left and right controls, shuffle, locked hands, edge-biased bots, 20/40/60 second turns, timed bot draws, pair removal, placements, rematch seating with bot controls and per-player loss counts. Both standalone and arcade route to the native module. Same-card tap checks for face-down draws, tap-to-move hand, staggered dealing, face-down handoff and public discard flights are implemented with reduced motion. | Unity visual and interaction checks, native touch cancellation and owner-authorized rooms |
| Crown Clash | C# 2–12 seat practice with timed tap and drag arrangement and editable calls in any order, interrupted press checks, wildcards, leader-directed strikes, deal and session standings and replay plus isolated guest room tests through predictions, reveals and redeal | Unity player checks, multiplayer recovery, themed attacks and stage parity |
| Last Train | C# shared night practice with 19 roles for 5–12 seats, standard and quick clocks, nine optional events, eight private side quests, private notebooks with drawing and reports, pins, text speeches, role-specific statements in shared and sequential practice, last words, practice letters and reactions, timed corridor visits with camera-relative walking, stereo footstep cues, nearby silhouettes and cabin views, receiver searches, coin and balance activities, sequential practice with 14 roles, ghost guesses, seeded 3D climbing, role reveals, whispers, ballot predictions, keyboard and pointer confirmation for practice votes and runoffs, public and sealed result panels, timed 3D carriage exit and moon reveal, a public record, journey log, awards, rematch standings and private guest room team votes and corridor positions | Team coordination, native room verification, complete role and event coverage, cabin and corridor scenes, lounge, ghost presentation and voice |
| Hidden Alliance | C# seat-aligned bidding with level and suit controls, public scores and tricks, partner card grid, interrupted touch guards, keyboard selection and confirmation, confirmed plays, 2–8 deal sets, optional turn clocks, paced bots, seat shuffling, staggered dealing, played card motion, public hand counts and role labels, animated trick collection and won trick piles, localized contract results and final standings, original hands, rematches and bot decisions compared with the legacy game | Player and touch checks, presentation parity and owner-authorized rooms |
| The Grand Con | C# 5–12 seat playtest with a guest roster, private role cards, first-person interior with visible hands and carried exhibits, analog touch movement, two-axis look, route arrows, a compass and floor plan, four interactive puzzle panels, transport, statues, six CCTV feeds, theft, rescues, sabotage, optional medic, local meeting and ghost messages, individual bot testimony, sealed ballots, verdicts, team results, meeting history and replay | Live group timing, network chat, detailed museum scenes, native input checks, real group tests and owner-authorized rooms |
| Gallery | C# practice for 4–12 seats with eight illustrated cases, opening artwork and seller statements, rotating forgers, guided and timed turns, editable claims, private bot audits, animated verdicts and clue reveals, case files and team standings with confetti | Unity player checks, artwork and reveal animation review, live room timing and owner-authorized rooms |
| Shared | 46 converted avatars with four fitting room clips each, 14 priced accessories with animated try-on and simulated owned equipment, prototype stages, private views, six practice guides with 18 interactive examples and optional turn hints, saved motion and effects choices, privacy muting, English and Chinese practice menus, native practice routing, desktop menu, saved free guest character, shop previews, local room service with desktop JS and direct C# seat recovery | Native socket verification, legacy UI and animation parity, avatar equipment, accessibility, audio, guided turns on the table, per-game translations, touch and mobile builds, guest/account access, inventory, progression, friends, invites, shops and room services |

## Last Train 3D rooms (1 January)

[export-sets.py](../last-train/Tools/export-sets.py) converts the web version's six baked rooms (station, hall, inner, cabin, lounge, exit), their atlases and the five painted mountain pass layers into [TrainSets](../last-train/Native/Resources/TrainSets); `--check` confirms they match public/models/last-train. [TrainScenery](../last-train/Native/TrainScenery.cs) picks a scene per rules phase (practice, sequential and web room names) and renders it with its own perspective camera and roster travellers: [station](../last-train/Native/TrainStationScene.cs) for lobby, briefing and boarding, [lounge](../last-train/Native/TrainLounge.cs) walk-in, [night](../last-train/Native/TrainNightScene.cs) corridor and cabin from the existing patrol and walk state, [ballot](../last-train/Native/TrainBallotScene.cs) line-up with the cannon and truth moon, and the [ending](../last-train/Native/TrainEnding.cs) on the roof. The landscape web screens draw the live station in place of their still art. Any failure falls back to the portrait stage. All Unity files type-check against UnityEngine 2021.3 reference assemblies; none has run in a Unity player yet. The Mac check is in the Last Train HANDOFF.

## Crown Clash local chat recovery

The [room adapter](rooms.cjs) now requests all retained Crown messages when replacing a seat snapshot. It refreshes after rejected chat and reaction actions without resending them. Disabling chat invalidates the previous editor.

[Two-seat tests](rooms-test.cjs) reproduced loss of the first message after 31 more posts and a stale composer after the host disabled chat. Both passed after the fix. Dropping a send reply kept exactly one copy. Reacting to a message after its eviction returned the current 50 messages without applying the reaction elsewhere. The suite passed 24 practice scenarios with 3,610 actions, shared asset checks, rules and both isolated C# room clients. Unity reference compilation passed. This covers local room recovery. Online play and native scrolling through long chats remain unverified.

## Hidden Alliance private partner card

The [local hand](../bridge/Native/BridgeTable.cs) outlines the called card in violet for its secret holder, matching the web hand. Solo calls have no partner marker. The gold selection border remains separate. [Private cards](../bridge/Native/BridgeMatch.cs) now show role, auction, scores, targets and the last completed trick in English and both Chinese scripts. Team totals stay hidden until reveal except for the holder.

[Seat and role checks](../bridge/Tests/MatchChecks.cs) covered 60 table deals, 208 trick collections and 589 hidden partner views. Legacy comparisons passed 5,539 moves across 120 deals. Integration passed 24 scenarios with 3,606 actions, shared asset checks and both isolated C# room clients. Unity reference compilation produced 16 warnings and zero errors. Native outline visibility, text fit, touch and owner-authorized Hidden Alliance rooms remain unverified.

## Independent parity audit (1 January)

Compared against the legacy clients (public/hot-joker.js, public/bridge.js, src/ for Crown Clash, public/last-train*.js), their room handlers in api/ and lib/room-api.js. Rule and bot parity is strong. The largest remaining gaps are multiplayer transport, shared platform services and any native evidence. Completion is below the informal 50% estimate when weighted by these gaps, because no game or flow has native verification yet.

| Area | Done in source with tests | Missing against legacy |
|---|---|---|
| Last Laugh | Practice rules, bots, seating, draws, pairs, history, standings. Web room seat through the real protocol (below) | Native render and touch checks of the room table, room screen translations, emotes and gifts, results payouts, deal and pair animation timing on device |
| Hidden Alliance | Practice rules, bots, auction, partner call, tricks, results, review. Web room seat through the real protocol (below) | Native checks, room deal and play flight animation (room table draws without deal motion), room screen translations, emotes and gifts, payouts |
| Crown Clash | Practice, predictions, reveals, standings, 15 strike effects. Web room seat with no Node helper (below) | Native checks of the room table, attack cinematics and camera work from src/showdown.js and src/attack-*.js, arena and stage art, gifts and shop in rooms, voice |
| Last Train | Practice for both modes, 19 roles, events, quests, notebooks, ballots, corridor, climb. Web room seat with no Node helper (below) | Native checks of the room table, voice and lounge chat timing on devices, a native run of the ported 3D rooms (below), observer bets, host restart, real team coordination in live rooms |
| Shared | 46 avatars, 14 accessories, menus, routing, guides, preferences, languages, guest character, web room client for the two card games | Accounts and sign-in, inventory and purchases, WP progression and payouts, friends, invites and room finder, party switching between games, emotes and gifts, voice, accessibility audit, audio parity, mobile builds, safe areas and touch on devices |

Rooms for Hidden Alliance and Last Laugh are owner-only in production (lib/game-access.js). The Unity client keeps that: it only reaches a service address the player configures, and the production check is unchanged. A live connection would need the owner's signed-in session, which this work does not use.

## Web rooms for Crown Clash and Last Train

[CrownWebRoom](../crown-clash/Native/CrownWebRoom.cs) and [TrainWebRoom](../last-train/Native/TrainWebRoom.cs) port the desktop room adapters ([rooms.cjs](rooms.cjs), [crown-room.cjs](crown-room.cjs), [night.cjs](night.cjs), [activities.cjs](activities.cjs), [ghost.cjs](ghost.cjs), [lounge.cjs](lounge.cjs), [train-social.cjs](train-social.cjs)) to C# on the shared RoomLink. The table therefore receives the same arrangement, call grid, reveal, prediction sheet, patrol, journal, map and quest packets as a desktop local room, straight from the unchanged api/game.js and api/last-train.js handlers, with no Node helper. Crown practice settings and the Last Train menu show Online room only when a service address exists. All four practice entries now open the room on the same press.

- [Crown Clash room checks](../crown-clash/RoomTests/RoomChecks.cs) passed 5 of 5 repeated runs and once more on the final tree. Two seats and a bot covered settings, a replayed lost placement, card placement and a drag swap, hand locks, predictions for every row, host reveals, strike packets, results, the prediction sheet, chat with a reaction, a second deal and leaving. The player's own packet binding accepted every arrangement, call grid, reveal and prediction sheet view.
- [Last Train room checks](../last-train/RoomTests/RoomChecks.cs) passed 3 of 3 repeated runs and once more on the final tree, with the loopback host's test clock moving phase timers. Two seats and four bots covered a letter before boarding, quick play, briefing, night choices, corridor walks, discussion, votes, the journey's end, every summary tab and leaving. Each view went through the player's own room binding, and each private card matched only the local seat's role.
- Practice parity still passed for all four games.

The Unity-only transport is still uncompiled here, and the room tables have no native evidence. Room screens are English only, as in the desktop local rooms. Voice, buying and gifting are not offered in these rooms.

## Mac 001 shader fix review

The Mac 001 builds (tested `3a6537e`) created seat bases with `GameObject.CreatePrimitive` and set `material.color`, which uses Unity's default material. A player built from script carries no scene that references that shader, so it was most likely stripped, which shows as magenta. `242f77d` and later draw every stage part, base and Crown or Train effect primitive with `Resources/StageMetal.shader`. Resources shaders are always included in a build, and `PartyStage` refuses to start if the shader is unsupported. A search of the four games and the shared runtime found no other runtime primitive or renderer left on a default material. This is source review, not native proof. The capture check added in `f84431e` flags magenta coverage in the next native run.

## Joker Bomb, the new Last Laugh

The owner picked Joker Bomb on 2 January 2027 to replace the Old Maid rules. It opens from the Last Laugh practice menu as Joker Bomb (new); the card game is unchanged. Rules, bots, both arenas (a plain test ring and the circus), practice, a web room ([api/joker-bomb.js](../../api/joker-bomb.js)) and the Unity arena are in place. The room and Unity rules agree event for event on bot matches. Not yet compiled or run in Unity: Mac verification 003 in [HANDOFF.md](HANDOFF.md). Details, fair tagging and checks: [JOKER-BOMB.md](../last-laugh/JOKER-BOMB.md).

## Museum Hide and Seek, the new Grand Con

The owner picked Museum Hide and Seek on 2 January 2027. It opens from the Grand Con briefing as Museum Hide and Seek (new); the existing game is unchanged. Rules, bots, both museums (plain test rooms and the museum at night), practice, a web room ([api/museum-hide.js](../../api/museum-hide.js)) and the Unity museum are in place. The room and Unity rules agree on bot matches. Not yet compiled or run in Unity 6: Mac verification 005 in [HANDOFF.md](HANDOFF.md). Details: [MUSEUM-HIDE-AND-SEEK.md](../grand-con/MUSEUM-HIDE-AND-SEEK.md).

## Web rooms for Last Laugh and Hidden Alliance

[RoomLink](../shared-unity/Runtime/RoomLink.cs) speaks the same HTTP protocol as public/table-kit.js: create, join, rejoin code, state polls at the legacy cadence, host settings and game actions carrying match, board and deal step. A lost action reply is retried once with the same request ID, which the room receipts make idempotent. A second loss flags the interrupted move and the next poll shows what was saved. [RoomWeb](../shared-unity/Runtime/RoomWeb.cs) sends it with UnityWebRequest, so rooms need no Node helper and can run on mobile. It contacts nothing unless `PARTY_ROOMS_URL` or a saved address is set, and accepts only https or loopback http. Joining wears the player's chosen character through the legacy equip action.

[Last Laugh](../last-laugh/Native/JokerRoom.cs) and [Hidden Alliance](../bridge/Native/BridgeRoom.cs) turn the room view into the practice tables, standings and deal review. Hidden hands are placeholders. Only the local hand, a safe player's watch view and a partner's own role reach the table. Both practice lobbies show Online room only when a service address exists.

[web-rooms.cjs](../shared-unity/web-rooms.cjs) hosts the unchanged api/ handlers on loopback with in-memory storage and refuses to start with storage, voice or account settings in the environment. The two private titles stay closed unless `--owner-fixture` is given for local tests.

- [Protocol checks](../shared-unity/web-rooms-test.cjs) confirmed both private titles stay closed by default, then finished a three-seat Last Laugh game with a replayed take and a rejoin, and two Hidden Alliance deals.
- [Last Laugh room checks](../last-laugh/RoomTests/RoomChecks.cs) passed 10 of 10 repeated runs. Two C# seats and a bot covered the code editor, host-only controls, turn time, own-seat swaps, the chosen character, picks, hand moves, a replayed lost reply, an interrupted pick, rejoin by code with the old token refused, standings, history, a second deal and leaving.
- [Hidden Alliance room checks](../bridge/RoomTests/RoomChecks.cs) passed 5 of 5 repeated runs. Two seats and two bots covered host settings, bidding, the partner call, plays with replayed and interrupted replies, the hidden partner, results buttons in renderer order, review of all original hands, a host-only rematch and leaving.
- Practice parity still passed for both games, plus Crown Clash and Last Train builds, the shared collection, the six-game .NET scenario (24 runs, 3,611 actions; 3,610 on the latest tree), local rooms, letters, native socket rooms and test_rules.js.

RoomWeb.cs is Unity-only and was not compiled here, because no Unity reference assemblies are available in this environment. Native rendering, input and real network timing of both room tables are unverified. Room screens are English only. Crown Clash and Last Train rooms still use the Node helper.

## Last Laugh setup and draw history

[Setup and history](../last-laugh/Native/LastLaugh.cs) now use the selected English, Simplified Chinese or Traditional Chinese display language. The newest 60 entries preserve the names from the finished deal even after editing the next lineup. Draw entries contain only turn, players and any publicly discarded pair rank. Opening history clears the separate last-draw banner.

[Practice checks](../last-laugh/Tests/Parity.cs) exercised both Chinese scripts across 3–10 seats, three clock settings, history limits and reopening after rematch edits. Legacy comparisons passed 240 games and 16,117 draws. The integrated suite passed 24 scenarios with 3,617 actions, shared asset validation and both isolated C# room clients. Unity reference compilation produced 16 warnings and zero errors. Native scrolling, glyphs, touch and owner-authorized rooms remain unverified.

## Last Laugh practice table languages

[Turn prompts](../last-laugh/Native/LastLaugh.cs) now use the same countdown, seat order, timeout and public pair data in English and both Chinese scripts. The [table](../last-laugh/Native/JokerTable.cs) translates the draw circle, hand controls, private draw notices, safe spectator instructions and pair pages. Names stay intact. Public notices omit the identity of the hidden card.

[Parity checks](../last-laugh/Tests/Parity.cs) compared English hints and checked both Chinese scripts for countdowns, timeouts, locked hands and public pair ranks. Legacy comparisons passed 240 games and 16,117 draws. The integration suite passed 24 scenarios with 3,618 actions, shared asset validation and both isolated room clients. Unity reference compilation had 16 warnings and zero errors. Native layout, glyphs, touch and owner-authorized room play remain unverified.

## Last Train team votes

[Practice](../last-train/Native/TrainTeam.cs) uses one patrol timestamp for English and both Chinese scripts. [Guest cards and team chat](night.cjs) distinguish pending choices from skips, show current doors and replace proposals with the settled attack. The notebook preserves typed messages and falls back to the original log on a mismatched prefix.

[Team tests](../last-train/Tests/TeamChecks.cs) covered 144 combinations of table size, role and delay. [Guest tests](night-test.cjs) checked doors, executor disclosure and clearing of team data. All 441 shared journeys, 420 sequential completions, 24 integrated practice scenarios with 3,634 actions, shared asset checks and both isolated room clients passed. Unity reference compilation produced 16 warnings and zero errors. Native rendering, online rooms and translation of social notices remain open.

## Mac 001 rendering regression check

[Player capture](Native/ArcadePlayerCheck.cs) now saves the Crown Clash and Last Train main frames before flagging near-magenta coverage of at least 0.25%. The extracted C# counter flagged 14,113 pixels in [Crown selection](../crown-clash/Reports/001/selected.jpg) and 8,667 in [Train morning](../last-train/Reports/001/morning.jpg) at 1280 × 800. The hand and cabin controls each returned zero. Unity reference compilation passed with 16 warnings. This heuristic can flag genuine bright art or miss smaller errors. A new native run and visual inspection of base colors remain necessary.

## Last Train private cards

[Practice cards](../last-train/Native/TrainPrivateCopy.cs) and the notebook role page show Simplified or Traditional Chinese role instructions and report deliveries. Shared practice includes quest progress and medicine status. Sequential practice keeps the five-entry limit and Medic-only succession. [Guest cards](../last-train/Native/TrainRoomTable.cs) translate role names and report rows in reverse delivery order when the full English report section matches the packet. The shared renderer measures the same text it draws.

[Practice tests](../last-train/Tests/NotebookChecks.cs) covered all 14 sequential roles and four inherited supply combinations. [Guest tests](Tests/Activities.cs) covered emoji in the header, report-like team text, appended letters, stale panels and mismatched reports. The [room adapter](night-test.cjs) retained private chat after two reports and cleared it on role change. Checks passed across 441 shared journeys, 420 completed sequential games and 24 integrated scenarios with 3,602 actions. Unity reference compilation produced 16 warnings and zero errors.

[Guest quest and supply checks](Tests/Activities.cs) now cover both Chinese scripts, a pending end-of-journey quest and a mismatched card. [Quest tests](../last-train/Tests/QuestChecks.cs) covered all eight quests and four medicine states. The room adapter withholds interim counts for pending end-only quests. The integration rerun passed 24 scenarios with 3,603 actions and both local C# room clients. Unity reference compilation had 16 warnings and zero errors.

Some text remains English, including social notices and public history. Native layout, font coverage, touch and online rooms still need verification.

## Last Train notebook languages

[Notebook reports](../last-train/Native/TrainReportText.cs) now use Simplified or Traditional Chinese for practice and guest results. A check describes apparent alignment. Lost luggage excludes a role and a ghost reveal confirms it. [Guest packets](night.cjs) carry only facts already shown to the reader. Blocked checks omit the target and result. Player names and quoted whispers stay verbatim. Older packets retain their English message.

[Practice checks](../last-train/Tests/NotebookChecks.cs) covered both scripts for all 19 role exclusions and reveals, medicine availability, unknown values and legacy fallback. [Guest checks](night-test.cjs) covered filtered facts and [room binding](Tests/Activities.cs) retained the dust trace after refresh. The suite passed 441 shared journeys, 420 sequential completions and 24 integrated scenarios with 3,604 actions. Unity reference compilation produced 16 warnings and zero errors. Native glyph coverage, wrapping, scrolling, and online rooms remain unverified.

## Last Train private reports and role changes

[Practice reports](../last-train/Native/TrainReports.cs) explain when an inherited power starts, distinguish a five-player backup from a Trainee promotion and record inherited medicine. The [guest notebook](night.cjs) now distinguishes role exclusions from reveals and hides blocked results. A living Medic sees current supplies separately from past reports. Changing seat, role or survival status ends the current private draft.

[Notebook checks](../last-train/Tests/NotebookChecks.cs) covered all four medicine combinations and promotion privacy. [Guest checks](night-test.cjs) covered a rules-driven Trainee promotion, synthetic backup and blocked reports, and a simulated role change during team chat. Both room clients, 441 shared journeys, 420 sequential completions and 24 integrated scenarios with 3,634 actions passed. Unity reference compilation produced 16 warnings and zero errors. Native text wrapping and online rooms still need verification.

## Last Train guest team coordination

The [local guest adapter](night.cjs) now shows living Saboteurs their team lead, pending votes, explicit skips, chosen targets and available teammate door positions in the private card and team chat. The response phase replaces votes with the settled target and executor when available. A skipped attack has no executor. Existing corridor and attack rules are unchanged.

[Room checks](night-test.cjs) exercised ally movement, marking a door, skips, response and morning transitions, chat and notebook privacy. Passenger, observer, departed, paused and eliminated views did not receive this summary. Both room clients, 24 integrated scenarios with 3,599 actions, the reference build and rules checks passed. Native layout and timing, full team interactions and online rooms remain unverified.

## Last Train sequential discussions

[Sequential practice bots](../last-train/Native/SequentialBots.cs) now make full statements as Inspectors, Medics, Saboteurs and Passengers. Claims use each speaker’s own information. The Saboteur chooses a cover from the original role mix. Public claims enter the discussion history and can influence later bot decisions. Replaying text consumes no game randomness. The player still chooses a suspect or passes.

[Comparison tests](../last-train/Tests/sequential.cjs) matched 685 lines against the browser strategy across 140 scenarios, including a synthetic poison fixture. Shared practice retained all 661 exact matches. The rules suite completed 420 sequential games. Integration passed 24 scenarios with 3,592 actions plus local rooms and rules checks. Unity reference compilation had 16 warnings and zero errors. Native text wrapping, live room parity and team coordination still need verification.

## Last Train discussion personalities

[Shared practice dialogue](../last-train/Native/TrainPersona.cs) now uses the four browser speaking styles. A bot keeps its style across the table and varies wording by journey and round. Offline practice uses the avatar ID as the stable speaker ID. Each opinion excludes the speaker, eliminated players and people already named in the claim. Saboteurs also exclude allies. Reopening a statement does not consume game randomness.

[Legacy comparisons](../last-train/Tests/dialogue.cjs) matched full lines for 133 role scenarios and 528 additional cases spanning 11 bot IDs, both sides, three journeys and eight rounds. The suite also covered 96 speaking orders, 441 shared journeys and 420 sequential completions. Integration passed 24 scenarios with 3,620 actions, local rooms and rules checks. Unity reference compilation had 16 warnings and zero errors. Native text wrapping and full team coordination remain open.

## Hidden Alliance keyboard confirmation

[Turn controls](../bridge/Native/BridgeChoice.cs) now handle keyboard drafts before generic number shortcuts. Arrows move between legal bids, partner cards or legal plays. Enter confirms the displayed selection. Existing pointer choices and automatic timeout rules remain unchanged.

[Choice tests](../bridge/Tests/ChoiceChecks.cs) covered pass and level changes, wraparound across all 52 call cells, repeated number selection and illegal hand positions. Legacy comparison passed 5,539 moves in 120 deals. Integration passed 24 practice scenarios with 3,609 actions plus room and rules tests. The Unity reference build reported 16 warnings and zero errors. Physical key delivery and native presentation still need verification.

## Last Train practice ballot confirmation

[Practice ballots](../last-train/Native/TrainVote.cs) capture number keys before the generic option shortcuts can submit a vote. Numbers and arrows select, S drafts a skip, D toggles the Speaker option and Enter confirms. The on-screen choice and confirmation remain available. Presses cannot carry over from a previous ballot view. Ordinary Last Train polls defer during pointer release, while live activities keep polling.

[Ballot checks](../last-train/Tests/BallotChecks.cs) covered 512 seeds with 74 runoffs, 73 signal stops and 439 departures. Interrupted presses, stale releases, candidate cycling, double votes and timeouts passed. The integrated suite passed 24 scenarios with 3,613 actions, room tests and rules checks. Unity reference compilation had 16 warnings and zero errors. Native key and touch delivery, localized label fit and guest voting parity still need verification.

## Crown Clash prediction and hand buttons

The [prediction grid](../crown-clash/Native/CrownCallPanel.cs) and [arrangement controls](../crown-clash/Native/CrownArrange.cs) check for one uninterrupted press on the same control. A different finger, cancelled contact, lost focus or drag of eight table units invalidates the press. Releasing on a new prediction board cannot reuse an old press.

[Clock and input checks](../crown-clash/Tests/ClockChecks.cs) verified the room action mapping for all 308 prediction cells across 2–12 seats, including Skip. The comparison suite checked 12,320 public call cells in 110 deals. Integration passed 24 practice scenarios with 3,619 actions, both room clients and rules checks. Unity reference compilation had 16 warnings and zero errors. Actual device input, timing and layouts still need native verification.

## Hidden Alliance touch controls

[Turn controls](../bridge/Native/BridgeChoice.cs) and [hand cards](../bridge/Native/BridgeTable.cs) require the same pointer and target on press and release. A cancelled or replaced contact, multiple touches, or movement of eight table units cancels the press. A new turn discards the old press. Tapping a selected card again still plays it.

[Choice checks](../bridge/Tests/ChoiceChecks.cs) exercised mouse and finger input, cancelled gestures, replacement fingers, repeated releases and turn changes. Legacy comparison passed 5,539 moves across 120 deals. Integrated practice, room and rules checks passed. Unity reference compilation had 16 warnings and zero errors. Native event ordering, tap tolerance and visual parity still require device checks.

## Last Laugh face-down draws

The [table](../last-laugh/Native/JokerTable.cs) now accepts a pointer draw only when the press and release belong to the same contact and card in the current view. Moving eight table units cancels the choice even if the pointer returns. A cancelled touch, second finger or release outside the card leaves the choice open until the normal deadline.

[Offline checks](../last-laugh/Tests/Parity.cs) covered mouse and touch identities, interrupted and repeated releases, small movements, drags and replacement contacts. Last Laugh passed 240 games with 16,117 draws. The integrated suite passed 24 scenarios with 3,631 actions, room and rules checks. Unity reference compilation produced 16 warnings and zero errors. Real touch events, native layouts and the movement threshold still need device checks.

## Interrupted move feedback

After reconnecting during a move, both local clients flag that response once. The [Unity header](../shared-unity/Runtime/PartyTable.cs) shows a six-second reminder in English, Simplified Chinese or Traditional Chinese to check the table before retrying. Routine polls do not trigger it. A lost reply cannot establish whether the move was committed.

[Desktop tests](rooms-test.cjs) passed for lost reorder, call and pause replies. [C# socket tests](Tests/SocketChecks.cs) distinguished interrupted actions from polls and checked the flag clears on the next response. Integration passed 24 scenarios with 3,597 actions. The reference build had 16 warnings and zero errors. Header fit and timing still need native player inspection. An isolated Node stream test reproduced the abrupt closure gap below. The stream closed while the line reader kept waiting, which can prevent seat detachment. No service changes.

## Desktop guest recovery

The default desktop adapter now resumes a detached seat and polls the table once. It never resends a move after a missing reply. The service holds detached seats for up to 12 seconds. The adapter limits a single exchange including recovery to eight seconds.

- [Local rooms](rooms-test.cjs) dropped replies after a Crown Clash reorder and prediction and a Last Train pause by closing the service write side. The recovered seat retained its character, hand, call and pause state where applicable. The other player could not see private cards or calls.
- [Recovery checks](recovery-test.cjs) destroyed the client socket before Add bot. The room stayed unchanged until an explicit retry. Expired seats were refused. [Direct C# checks](Tests/SocketChecks.cs) covered a disconnect before a second call toggle and peer privacy.
- Linux checks passed for three-process letters, the rules suite, both room adapters, 24 practice scenarios with 3,595 actions and the Unity reference build. Abruptly destroying the service socket in a separate test did not restore the seat. Recovery depends on service detachment and both processes staying alive. Native Unity player checks remain open. The performance request stays on hold.

## Shared guest character selection

Shared runtime `65ec4ba` remembers a confirmed free character in Unity player preferences. Both native arcade and desktop menus validate the catalog key. Invalid keys fall back to Fox. The local seat handshake reuses the free selection. Functional checks and launcher sessions with multiple windows ignore the saved key and skip writes so other seats cannot replace it. Accessories and shop previews are excluded.

Restoration tests passed for 20 free characters. The tests rejected 26 preview-only items and malformed values. The integrated run passed 24 scenarios with 3,613 actions, 40 local character pairings, asset validation, launch checks, local rooms and legacy rules. A random Crown Clash draw exposed an incorrect test assumption. The test now checks each rank and win against the deal totals, including zero wins for a complete draw.

The Unity reference build had 16 existing warnings and zero errors. A native relaunch and device storage failure checks remain outstanding. The functional script checks that it leaves the saved character unchanged. Account profiles, inventory and the Mac performance handoff remain unchanged.

## Last Laugh rematch seating

Last Laugh `8253a17` and `5bb736e` preserve the finished roster, pair record and scores when a player edits the next lineup. Add bot and Remove bot keep the table at 3–10 seats. The previous result remains available through Standings. Deal again uses the edited lineup. Number keys follow the displayed control order. Returning practice bots keep their identity and Joker tally.

The legacy comparison passed 240 games and 16,117 draws. Seat checks covered every local position at each table size, including removal with the local player last. The rematch tests checked the prior winner order, Joker holder, totals and avatars across 80 games. The integrated run passed 24 scenarios with 3,599 actions. Assets, launch paths, local room tests and legacy rules passed. Unity reference compilation reported 16 existing warnings and zero errors.

The 310-frame script now checks the two bot controls at four seats. Native visual and touch confirmation, remaining translations and owner-authorized room play are pending. No Mac performance request was sent.

## Last Train side quest results

Train `a7e3a9d` adds a shared results screen for completed practice journeys and local guest rooms. Completed goals come first. The screen supports English and both Chinese scripts. Guest private cards now distinguish goals scored at the end from live progress. The guest summary sends only the display name, quest key and count for each seat. No account or wallet was changed.

Checks passed across 441 shared practice journeys. Two isolated guests verified briefing privacy, night visibility, end-only results for six seats and independent navigation. All 24 integrated scenarios passed with 3,564 actions. Asset, launch, room and legacy rule checks passed. Unity reference compilation produced 16 existing warnings and zero errors.

The 309-frame player script adds a twelve-seat sample with completion markers. It has not run in a Unity player here. Native layout, touch and the English-only private card still need work. No Mac performance request was sent.

## Last Train private side quests

Train `20a7d86` assigns one eligible quest per seat in shared practice. The private card tracks progress. Clean Ticket, Saboteur Hunter and Sharp Nose settle only at journey end, including sealed votes. The journey log then shows all goals. Each completion grants ten local practice coins once. No account or wallet service is involved.

All 16 team and table size combinations matched the legacy pools. Comparisons covered letters, pins, removals and six end scoring cases. C# tests also checked third-night survival, duplicate recipients, runoffs, privacy, reset and single rewards. The Train suite passed 441 shared journeys and 1,358 nights. All 24 integrated scenarios passed with 3,540 actions. Local rooms, assets, launch paths and legacy rules passed. Unity reference compilation had 16 existing warnings and zero errors.

The 308-frame script uses a synthetic private card for the new capture. Native rendering and touch still need a player run. Quest text is English. Practice bots do not send letters or pin suspects. Guest rooms already showed basic private progress and a final fraction. Account rewards remain outside this change. The Mac performance request stays on hold.

## Hidden Alliance results and champions

Bridge `6c71e8e` separates the winning side of the latest deal from overall match leaders. The practice screen shows the called card, team progress, unplayed tricks on early endings, roles, tricks, points and totals. An all-pass deal highlights nobody. Joint champions share first place. Players can review any completed deal before advancing or starting another match.

Checks passed for 60 practice deals, 208 trick collections and 589 hidden partner views. Separate legacy comparisons passed 120 deals and 5,539 moves. The integrated run passed 24 scenarios with 3,582 actions, the local room and launch checks, assets and legacy rules. The Unity reference build had 16 existing warnings and zero errors.

The player script now includes a solo result capture with a check for the winning side. Rendering, touch, translated layout, celebration effects and owner-authorized rooms remain open. The Mac performance request stays on hold.

## Crown Clash deal standings

Crown `ff34f14` shows practice placements, penalty totals, rows lost, late penalties, successful calls over attempts, wins and localized titles. Equal scores share a place and a full draw awards no win. The session board remains separate.

The browser comparison passed 50 consecutive deals. The 2–12 seat checks covered 110 deals and 12,320 public call cells, including redeal checks. All 24 integrated practice scenarios passed with 3,581 actions. Asset, launch, local room and legacy rule checks passed. The Unity reference build had 16 existing warnings and no errors.

The 306-frame player script now checks the winner stripes before opening the session board. No native capture was run here. Label fit at twelve seats, touch, room results and account integration still need verification. The Mac performance handoff remains on hold.

## Last Laugh hand motion

Last Laugh `7b30775` slides cards after a move, nudge or shuffle using the browser’s 280 ms easing curve. A second move starts at the visible positions. Polling keeps the motion in progress. A new draw clears it and reduced motion shows the final order immediately. Pointer targeting follows the drawn cards, with the top card taking priority where they overlap.

Checks covered 29,224 card positions, 2,837 hand moves, 2,468 expired drops and 16,117 draws in 240 comparison games. All 24 integrated scenarios passed with 3,582 actions. Unity reference compilation returned zero errors and 16 existing warnings. The joker-slide fixture samples a three-card hand at 77 ms. The capture, actual pointer interaction and touch cancellation still require Unity player checks.

## Equipment after shuffling seats

Shared runtime `afff44c` and Hidden Alliance `1ef0b08` carry the local practice seat through setup, play and review. Equipment lookup and attachment use that seat even when a bot leads. The stage refreshes after the seat changes. Missing, invalid and mismatched seats cannot inherit the selected appearance item. Guest inventory stays empty and room messages are unchanged.

The C# host verified 14 simulated owned items at all four shuffled seats, including wrong-seat and room isolation. Collection checks covered 46 models and 184 preview clips. Hidden Alliance passed 60 table deals and 5,539 move comparisons. All four active host projects compiled. The combined suite passed 24 scenarios, launches, local rooms, rules and assets. Unity reference compilation completed with 16 existing warnings. The new outfit-bridge-shuffled player check targets the fourth seat and checks the attachment socket. Native captures and real inventory integration remain outstanding.

## Hidden Alliance auction and private roles

Bridge `b3bd64a` keeps the high bidder and bid visible through passes and partner selection. The private card explains solo, declarer, partner and defender roles. The public score strip still withholds team totals until the called card appears. Bid, partner selection and play controls now use the selected English, Simplified Chinese or Traditional Chinese captions.

The rotated auction test exercised all 35 bids from each dealer. All 128 combinations of declarer, holder, viewer and reveal state passed. The match suite covered 60 deals, 208 collections and 589 hidden partner views. The comparison covered 5,539 moves across 120 deals. Arcade scenarios, assets, isolated room, legacy launch and rule checks passed. The existing bridge-call capture now checks the winning bid underline after three passes. Native rendering, translated label fit and room play remain unverified. Private role text and some table messages remain in English.

## Last Train timed lounge

Train `095cd7f` gives living, unsilenced speakers individual turns in Timed journey and Quick journey. Bots use the browser practice delay range of 1,000–2,799 ms. Next speaker advances one turn early. Other practice modes still show the full transcript immediately after the local turn.

All 96 speaking orders matched the legacy discussion rules across 5–12 seats. Clock tests exercised delayed taps, suspending between turns, drafts, pins and ballot opening. All 133 statement comparisons passed. Integrated practice, reference compilation, assets, launches, isolated room checks and rules passed. Speaker pacing and readability on device still need Unity player checks. These local discussion tests do not cover open-floor rooms or voice.

## Last Train shared practice discussion

Train `9c2e37f` adds role statements to the lounge transcript. Bots use their own actions and reports. Witness sightings are sampled once at dawn. Saboteurs choose cover stories from the public role mix and avoid accusing allies. A silenced bot makes no claim. Public statements can influence later votes.

The comparison matched the body of 133 statements across 19 roles against the browser strategy. Additional checks covered silencing, stable Witness sightings and clearing match memory. The rules suite covered 441 shared journeys and 420 sequential completions. All 24 integrated scenarios passed with 3,539 actions, along with isolated room, asset, launch and legacy rule checks. The Unity reference build passed.

This covers core statements in shared practice. Shared practice introductions and opinions were added later. Cover stories use stable practice avatar IDs. Native player text wrapping, input and live room parity still need verification.

## Crown Clash reveal language

Crown `566ca54` restores the legacy tier names in practice and guest strikes. The reveal controls, outcome badges and call labels follow the language setting. The guest view tracks explicit skips by seat so a player named Skip keeps their name in every language.

The comparison matched all 162 attack titles in `src/i18n.js` across 18 styles, three tiers and three languages. It also passed 2,360 rows, 500 bot evaluations and 12,320 call cells. Guest fixtures checked spectator gaps, unanswered calls and a player named Skip. All 24 integrated practice checks passed with 3,574 actions. Assets, legacy launches, isolated rooms and rules passed. Unity reference compilation returned zero errors and 16 existing warnings. Native glyph coverage and label fit still need player verification. Detailed row descriptions and other screens still need translation.

## Last Laugh pair animation

Last Laugh `962343b` shows both cards from the public discard pile after the draw lands, staggered by 140 ms. It suppresses the flight in reduced motion and while browsing pairs. Returning from history no longer replays the final transfer.

The C# comparison passed 240 games and 16,117 draws, checking card identities against discards, timing, privacy and history navigation. All 24 integrated practice checks passed with 3,574 actions. Legacy launch, isolated room and rule checks passed. Unity reference compilation returned zero errors and 16 existing warnings. The new `joker-landing` fixture brings the planned player run to 303 frames. Native rendering, motion and owner-authorized rooms still need verification.

## Hidden Alliance trick collection

Bridge through `91b17e8` and shared card rendering `c539b45` gather the four public plays into a stack and carry it to the winner’s score strip. The animation follows the browser’s 1.6-second clock and timing curve. The strip shows up to six card backs and the full count. Timeout notices no longer replace scores. Reduced motion leaves the cards stationary until the next turn.

The timing checks sampled 25,616 card positions across four winning seats, including the stack hold, destination, fade and reduced motion. The practice suite passed 60 deals, 208 collections and 589 hidden partner views. Reference comparisons passed 5,539 moves across 120 deals. All 24 arcade scenarios passed with 3,547 actions. Assets, launches, rooms and rules passed. Integrated Unity reference compilation had 16 warnings and no errors.

The bridge-progress capture now checks for a stack and a single winning pile at 460 ms. Actual player capture and visual comparison remain pending. Live rooms for Hidden Alliance and Last Laugh still require owner access. No performance handoff.

## Local guest seat recovery

Shared runtime `115e28c` and arcade `87a4992` support a short reconnect attempt for the direct C# client in Crown Clash and Last Train. The local service retains a detached seat for up to 12 seconds. The client fetches the current state without resending the failed input. The service rotates the in-memory handle on recovery and refuses connected, expired and explicitly released seats. The four active branches now carry the same shared runtime.

The C# socket harness recovered both host and guest seats, Crown pockets and an unsent draft. Its hand test now checks private pockets and places all seven cards before locking. The service test covered a lost response after adding a bot, expiry with a shortened test timer, rotation, explicit leave and lobby cleanup. All four standalone source sets and the integrated source compiled against Unity references. Collection, asset, arcade practice, launch, isolated room and rules checks passed.

These tests used Linux local sockets. The optional direct client still needs macOS player checks. Recovery does not span process restarts. The desktop adapter gained recovery in the later checks above. Hidden Alliance and Last Laugh still need authorized room support. No performance handoff.

## Last Train private team messages

Train `2d01df2` and the arcade adapter add an unread badge and newest-first Team chat tab for living saboteurs on their night turn. Viewing the tab marks incoming messages read locally. Own replies do not count. A new night or journey resets the count. A rejected message triggers a room refresh without resubmission.

The rules fixture verified six sends, rejection of a seventh, passenger isolation and closed turns. The adapter fixture forced a private submission across a phase change, verified that its text stayed out of the new editor, and delivered public last words separately. The socket rerun exercised whispers and discussion. Last words were covered by the fixture only. C# checks covered polling, badges and journey resets. Practice passed 420 completed journeys and 226 runoffs. All 24 integrated scenarios passed with 3,561 actions. Launch, asset, room and rule tests passed. Unity reference compilation produced 16 warnings and no errors.

Private screen rendering, scrolling, touch and live timing need native verification. The Mac performance request stays on hold.

## Crown Clash spectator seats

Crown `c13342a` and the arcade guest adapter now evaluate the active roster and map verdicts, calls and effects back to displayed seats. Spectators keep a labelled place without a hand or a strike target. Tied rows start at the first and last participating tiles. Duplicate verdict entries and changed seat maps fall back to the public board.

The host exercised 18 styles with spectator gaps, multiple losers and leaders, and a tie. Tests covered 66 tie endpoint pairs on a 12-seat grid, 2,360 practice rows, 500 bot decisions and 12,320 public call cells. The adapter fixture checked reordered seats, duplicate names, hidden values and observers at three positions. Arcade scenarios, assets, launches, local rooms and rules passed. Unity reference compilation produced 16 warnings and no errors. Spectator coverage used fixtures. A native multi-client session still needs to check effect alignment, timing and reconnects. Performance remains on hold.

## Last Laugh draw feedback

Last Laugh `614af0c` keeps the dimmed numbered card backs around the empty slot while a local pick flips and lands. The retained row accepts no input and disappears on landing, interrupted motion, reduced motion or entry into spectator view. Other players' draws do not display a retained row.

Checks passed across 240 games and 16,117 draws including 11,619 withheld identities, 2,438 observer views and 2,420 expired drops. All 24 integration scenarios passed with 3,554 actions. Asset, launch, rules and room checks passed. This room run did not exercise whispers or last words. Unity reference compilation produced 16 warnings and no errors. Player motion, touch and room parity still need verification.

## Hidden Alliance public notices

Hidden Alliance `4097814` adds 1.5-second notices over player seats for passes, bids, the contract, a revealed partner or solo player, open trumps and trick wins. The called card creates no partner notice until played. Reduced motion keeps the text stationary. A new deal clears the notices.

The tests checked timing, simultaneous events, hidden partners, both reveal types and trick winners. They passed 60 table deals with 208 collections and 589 hidden partner views, plus 5,539 actions across 120 reference deals. The arcade scenarios, asset, launch, room and rules suites passed. The room run observed discussion and whispers but did not exercise last words. Unity reference compilation produced 16 warnings and no errors. Native seat alignment, text overlap, translation and touch still need review. Next, compare Last Laugh draw feedback with the browser game. Performance remains on hold.

## Gallery private countdown

Gallery `c058de7` shows the legacy minutes and seconds clock and final ten-second warning on the phase rail and inside the private card, independent of practice hints. Dossier tests cover rounding at 10.001 seconds, the warning boundary, the last millisecond, the two-minute discussion, an expired private check, a missed ballot and clearing the timer at reveal.

The comparison passed 180 guided matches and 36 timed matches across 779 lots. All 24 arcade scenarios passed with 3,562 actions. Launch, asset, room and rule tests passed. Unity reference compilation produced 16 warnings and no errors. Native readability, interaction and live room timing still need verification. Next, check Hidden Alliance public call feedback. No performance request.

## The Grand Con museum controls

Grand Con `1bb47fd` adds keyboard selection and activation for wires, memory and circuits. Wires show progress in all three languages. Live tasks explain how to retry after the 90-second limit. Tests cover keyboard completion, replay during memory play, flash input locking, translations, expiry and reopening.

All 4,096 circuit configurations, 400 puzzle completions and 48 match comparisons passed. The integrated suite passed 24 scenarios with 3,569 actions, launch, asset, room and rule tests. Unity reference compilation produced 16 warnings and no errors. Keyboard focus, touch, timing and layout still need player checks. Gallery private evidence and phase timing are next. Performance remains on hold.

## The Grand Con meeting deadlines

Grand Con `2845a33` resolves an expired vote before bots can act. The regression test reproduced late bot votes after a gap in polling. Sealed votes now count and all missing ballots become skips. Discussion shows the countdown to the host's early voting control. Ghost chat shows the remaining public phase time without receiving meeting messages or individual votes.

All 18 delayed cases matched the legacy heist rules across 45, 60 and 90 second discussions, 5, 8 and 12 players, and both empty and partly submitted votes. The suite also passed 500 vote comparisons, 48 matches with 156 meetings and localized countdown checks. All 24 arcade scenarios passed with 3,552 actions. Launch, asset, rules and room tests passed. Unity reference compilation produced 16 warnings and no errors.

Actual player suspension, text layout and networked group timing still need verification. Next, compare The Grand Con museum task controls and visual feedback with the legacy client. No performance handoff.

## Crown Clash guest strikes

Crown `c0109d1` reuses practice effects for newly settled public rows. The guest checks the public cards against the room's losers, uses the room penalty and preserves table order across different seat views. Late arrivals at 1.5 seconds or more, reduced motion, inconsistent results and tables with spectators keep the card grid. Back to table skips only the local effect.

Host tests exercised all 18 strike selections, ties, multiple losers and leaders, invalid verdicts, expiry and skip persistence. Two socket clients checked seat order, calls, penalties and result age after each reveal. The 24 arcade scenarios passed with 3,558 actions. All launch paths, asset, rules and local room checks passed. Compilation against Unity references returned 16 warnings and no errors.

Native timing, visual alignment, spectator effects and reconnect remain unverified. Next, return to The Grand Con and check meeting timing against legacy play. No performance request.

## Crown Clash animated guest cards

Crown `424bb07` renders each active player's seven positions in four groups with running penalties and red borders on losing rows. Row details retains the text summary. Each socket tracks the first public appearance of each card for that deal. Face-down values stay out of the animation data. Reduced motion shows public cards immediately.

The two-seat test checked hidden hands during voting, a partial reveal, a second poll 600 ms later, a newly flipped opponent card, the full four-row sequence, seat-relative scores and redeal. C# tests checked 2,695 card positions across 2–12 seats, reduced motion, future rows, malformed faces and repeated seats. All 24 arcade scenarios passed with 3,566 actions. Asset, room, launcher and rules checks passed. Compilation against Unity references returned 16 warnings and no errors.

The native player still needs visual checks for flip timing, text and spacing at maximum capacity. Guest attack effects and reconnect remain open. No performance request.

## Crown Clash guest reveals and scoring

Crown `f0b39bf` displays public predictions by active seat with pending, hit, miss, tie and skip states. An unanswered row displays a dash. Penalty totals include every late player. Local room text now shows face-up cards as soon as a player reveals them, before the row settles.

Two socket clients checked that predictions stayed private until close, that each seat saw the same losses in its own display order and that final penalties matched the public sheet. A partial three-card fixture checked that hidden values never entered shared text. C# checks covered spectator offsets, shared losses, ties, multiple late penalties and invalid packets. Crown parity passed 2,360 rows and 500 bot comparisons. All 24 arcade practice scenarios passed with 3,543 actions. Asset, room, launch and rules checks passed. Unity reference compilation returned 16 warnings and no errors.

See the subsequent animated guest card update for face rendering. Native layout, reconnect and touch checks remain open. Next, compare guest card presentation with the practice table. No performance handoff.

## Crown Clash private guest predictions

Crown `9fe0786` brings the four-row practice grid into local guest rooms. The room controls the deadline and early close. Each player sees their own choices and an aggregate completion count. Chat and numbered shortcuts remain available. Spectators cannot submit predictions.

Two local clients tested out-of-order picks, replacement, clearing a player or skip, privacy, chat, shortened voting and reopening before expiry. A 12-seat fixture checked all 44 choices with duplicate names, a non-host caller and a spectator. C# tested all 308 grid cells across 2–12 active seats and rejected invalid packets. Crown parity covered 2,360 rows and 500 bot evaluations. All 24 practice scenarios passed with 3,552 actions. Launch, room, asset and rules tests passed. Unity reference compilation returned 16 warnings and no errors.

Native touch, readability with 12 seats and room recovery remain unverified. Next, compare guest reveal and scoring displays with the legacy table. No performance request.

## Crown Clash local room placement

Crown `688ecf5` binds the private guest hand and board to the practice gesture controls. Shared `ffb593e` defers polling through pointer release. The arcade sends each placement, move and return through the existing isolated game handler. A rejected drop now refreshes the seat before drawing again. The new deadline test initially reproduced an expired hand remaining visible and passed after the fix.

Two socket clients checked independent hands, occupied replacements, swaps, returns, chat, polling, lock and unlock, redeal and a late drop after 31 seconds on a 30-second deal. C# checks covered move routing, invalid packets and shortcut bounds. Crown parity passed 2,360 rows and 500 bot comparisons. Shared display and privacy checks, 24 arcade scenarios with 3,563 actions, six launch paths, model checks and rules passed. Unity reference compilation returned 16 warnings and no errors.

Unity player input, touch cancellation, room recovery and visual comparison remain unverified. Next, compare the local prediction controls with the practice grid. No performance handoff.

## Crown Clash practice placement

Crown `113dc26` starts practice with seven unplaced cards. Tap to fill the first gap or return a placed card. Drag to place, replace, move, swap or return. Replacement appends the displaced card to the hand. Manual locking requires a full board. Expiry fills gaps in hand order. Shared `5530c4b` updates the three language guides.

Placement tests covered conservation, replacement order, incomplete locking, timeout during a drag and auto arrangement. The Crown suite passed 2,360 rows, 500 bot comparisons, 18 attack styles and 12,320 public call cells. All 24 arcade practice scenarios, local rooms, asset checks and launch paths passed. Unity reference compilation produced 16 warnings and no errors.

The 302-frame player check now includes face coverage for all seven unplaced cards. Rendering and touch delivery await native verification. See the subsequent local room placement checks above. No performance request.

## Last Train guest notebooks

Train commit `089e0e0` connects the practice notebook to local guest journeys. Notes, marks and sketches remain in memory on the device. Each poll replaces the report history from the current seat's private view. Anonymous passenger slots preserve notes after a departure.

Host tests covered a shrinking roster, duplicate slots, repeated reports, hidden panels, a fresh journey and a disconnect. Two local clients passed room tests including pause and finish. The Train parity suite covered 441 journeys. All six launch paths and 24 practice scenarios passed with 3,396 actions. Unity reference compilation returned 16 warnings and no errors.

Native editing, sketch input during polling, keyboard focus after departure and on-device privacy still need player verification. The performance queue remains closed. Next, check Crown Clash's return-to-hand controls.

## Shared practice accessories

Shared commit `74d8b59` displays Crowns or Royals prices from the legacy catalog. Practice equipment reuses the fitting room socket transforms and hides conflicting headpieces. An empty guest inventory permits previews only. No account sync, purchases or grants are implemented. The check player temporarily supplies a separate simulated inventory, then restores the guest.

The collection tests checked guest restrictions, changing characters, removing items, an unchanged room handshake, 46 models and 184 clips. All 84 accessory and practice route combinations passed with a simulated owner. The arcade suite passed 24 scenarios with 3,382 actions after checking guest restoration. Asset checks, all launch paths, local rooms and rule checks passed. Compilation against Unity references returned 16 warnings and no errors.

The 301-frame player check now stages a hat on the selected local character in each game. Native attachment, clipping and removal remain unverified. No real inventory is connected. Next, review Last Train's practice and local room interaction differences.

## The Grand Con first-person guidance

Commit `eb1b9a8` adds floor arrows and a compass for the selected destination. The compass points toward the next turn and shows walking distance along the route. Arrow spacing continues around corners. Reduced motion holds the arrows still. Guidance disappears on arrival, during statue controls and on CCTV.

The web comparison covered 88 station routes with open and locked doors, checking arrow coordinates, opacity, heading and total distance. Tests also covered repeated waypoints, heading wraparound and the 26-unit arrival threshold. Arcade passed 24 scenarios with 3,378 actions, all six launch paths, local rooms, assets and rules. Unity reference compilation reported 16 warnings and no errors.

The station capture checks compass pixels and arrow count, then checks cleanup in the next scene. Native presentation, contrast and input remain unverified. Next, review shared character equipment and how it carries into practice games.

## The Grand Con footprint trails and destination pulse

Commit `efb3f28` draws four staggered gold prints for each visible trail in the first-person museum. They fade over 18 seconds. Ghost, CCTV and statue views suppress the prints. The destination ring lasts 700 ms in the room and 600 ms on the plan. Reduced motion keeps the room ring at a fixed size.

The museum suite passed the web trail comparisons across 48 combinations of time, distance, ghost state and lighting. It also passed 126 routes, 800 bot checks and 48 matches. Arcade passed 24 scenarios with 3,409 actions, local rooms, all six launch paths, assets and rules. Unity reference compilation reported 16 warnings and no errors.

The player fixture checks trail color, four active prints, a tap ring and clearing on the next guest view. Native rendering, depth and camera placement remain unverified. Next, review directional guidance in the first-person museum.

## The Grand Con first-person task markers

Commit `fe772d9` adds colored rings and beams for unfinished tasks, shared statues, recovery work and exhibit pickups. A larger mint ring indicates delivery. Nearby labels use the guide translations and share space with visitor names. Reduced motion holds the rings and beams steady.

Checks covered the 130-unit label boundary, delivery and task pulses, duplicate markers, camera and statue screens, blackout range and task completion. Museum checks passed 126 routes, 800 bot cases and 48 matches. Arcade passed 24 scenarios with 3,383 actions, all six launch paths, asset validation, local rooms and rules. Unity reference compilation returned 16 warnings and no errors.

The 301-frame player suite includes a station label and checks marker counts before and during blackout. Rendering, label fit and occlusion still need native verification. Next, review the museum's first-person footprint trails.

## The Grand Con witnessed knockouts

Commit `e339560` adds the web game's pink floor ring to the first-person view. It expands and fades over 1.2 seconds. Reduced motion fixes the size until expiry. The effect follows the current witnessed incident, respects vision range and stays off CCTV and statue controls. The separate plan arc remains intact.

Tests covered witness eligibility, blackout distance, expiry, reduced motion and hidden views. The museum suite passed 126 routes, 800 bot checks and 48 matches. Arcade passed 24 scenarios with 3,407 actions, all six launch paths, local room tests and rule checks. C# compilation against Unity references returned 16 warnings and zero errors.

The player check now looks for the ring in the camera and the arc on the plan, then checks that the next guest scene clears the ring. Unity shader import, native pixels and depth occlusion remain unverified. Only the latest witnessed impact is retained. Next, compare the museum's task markers with the web version.

## The Grand Con guest movement

Commit `4d09930` smooths visible guests between known positions. Shutters, obstacles, visibility changes, long jumps, reduced motion and changes between a guest and a body bypass smoothing. Labels follow the rendered model and stay hidden near the viewer. Practice interactions, CCTV and the floor plan still use the latest simulation position.

Simulated 30, 60 and 120 Hz frames reached each 10 Hz position without overshoot. The museum tests passed 38,240 boundary samples, 126 routes, 800 bot checks, 48 matches and 156 meetings. The six-game suite, launch checks, asset validation, local rooms and rules passed. Compilation against Unity references returned 16 warnings and zero errors.

The web renderer can predict movement beyond the latest sample. Unity deliberately stops at the last visible position to avoid guessing through a wall. Native motion, perceived delay, label placement and live networking remain unverified. Next, review the museum's interaction cues and event effects.

## Gallery opening

Gallery commit `ed08a8f` presents the lot artwork, round number and seller’s claim together during clue changes. Timed games show the remaining fraction of the 30 seconds. Guided games explain immediate delivery after confirmation. Personal questions and team instructions stay on the private card. Guided rounds with a bot forger still go straight to discussion.

Gallery passed 180 guided games with 641 lots and 36 timed games with 138 lots. Tests checked opening privacy, localized claims, both pace modes and 3,301 animation offsets. Arcade passed 24 scenarios with 3,398 actions, local room checks, roster validation and all six launch paths. Unity reference compilation reported 16 warnings and zero errors.

The new player check samples the artwork and half-time bar at 15 seconds. Native rendering, text fit and touch behavior remain unverified. Next, compare The Grand Con guest interaction with the web version.

## Crown Clash practice hand

Crown commits `9bfa0d3` and `9384c47` add drag swaps to the seven practice slots. The hand keeps a single pointer through clock refreshes. Changing fingers, cancelling or releasing outside the hand leaves cards in place. A release at the deadline locks the previous arrangement. The original keyboard and tap actions still work.

All 49 slot pairs, tap selection, early touch movement, interruption, selection replacement and deadline checks passed. The Crown suite passed 12,320 call cells, 2,360 rows, 500 bot cases and 18 styles. Arcade passed 24 scenarios with 3,411 actions, six launch paths, local room and rule checks. Unity reference compilation passed with 16 warnings. The existing player frame now checks all seven card faces.

Native pointer delivery and the rendered frame remain unverified. The later placement update supersedes this initial filled-board implementation. Room gestures are covered by the later local room update. Next, compare Gallery's live auction presentation with the web version.

## Fitting room rotation and input

Shared commit `1613499` uses one pointer for character, accessory and try-on rotation. The angle follows the legacy viewer's 1.6π radians per canvas width. Dragging can continue outside the preview. Interrupted or replaced touches release control. Arrow keys browse, Shift plus an arrow turns the model and Home restores the front view. The viewer ignores keyboard navigation while dragging.

Offline checks covered drag boundaries, repeated positions, leaving the preview, interrupted touches, finger changes and full keyboard rotations. Shared tests passed for 46 characters and 184 clips. The arcade suite passed 24 scenarios with 3,284 actions. Local room checks passed. Compilation against Unity references reported 16 warnings and no errors.

Three profile captures compare rotated models with their earlier poses. These fixtures drive the rotation logic directly. Native touch capture, keyboard event delivery and rendered profiles remain unverified. Next, review Crown Clash's live table presentation against the legacy game.

## Animated accessory try-on

Shared commit `bb1d39f` adds Idle, Walk, Celebrate and Jump to the accessory viewer. A separate playback clock keeps the original preview intact. Changing accessories keeps the selected clip. Jump uses its own framing. Motion off shows a still pose and hiding the table pauses playback.

The Chromium try-on check covered 644 fits, comparing 77,007,588 positions across rest and 17 samples per clip against the legacy socket matrices. Maximum position error was below 0.000001 units. The separate motion check compared 25,466 joint samples with maximum matrix element error below 0.000085. Offline C# tests passed for 184 clips and 1,498 tracks. All 24 integrated scenarios passed with 3,282 actions. Unity reference compilation had 16 warnings and no errors. The local room suite passed.

Six try-on captures include Cat jumping with the Party Hat, Dragon walking with Flame Wings and Star Witch celebrating with Angel Halo. Native screenshots, touch and clipping between sampled poses still need verification. Next, compare the fitting room's drag and keyboard behavior with the legacy viewer.

## Shared accessory try-on

Shared commit `6dd5673` adds Try on and Item only in the accessory viewer. Try-on uses the selected character’s rest pose, preserves the previous fitting room clip and temporarily hides conflicting headpieces. Browsing changes only the preview. Inventory, balances and room messages stay unchanged.

The Chromium export check compared 1,116,052 vertex positions across 644 character and item combinations with the legacy fitting function. Maximum position error was below 0.000001 units. Keeping two transforms preserves the rotation of Flame Wings on Dragon’s nonuniform socket. C# checks covered socket names, 208 headpiece replacements, transform values and all 184 preview clips.

The integrated run passed 24 scenarios with 3,296 actions and all local room checks. Unity reference compilation reported 16 warnings and no errors. Player fixtures cover Cat, Ghost, Dragon and Star Witch. Native rendering, touch and clipping checks remain open.

## Shared accessory inspection

Shared commit `c9bf0fd` adds a 3D accessory viewer under Characters, Shop and Royal Shop. The viewer loads one piece at a time, supports drag, pause and arrow navigation, and restores the original character on close. Motion off disables automatic rotation. The viewer has no purchase or equip action.

Chromium reproduced all 14 models from the legacy accessory GLBs with `export.cjs --gear --check`. Validation checked triangle counts, bounds, textures and indices. Shared tests passed for 46 characters, 184 clips and 1,498 tracks. The integrated run passed 24 scenarios with 3,277 actions and local room checks. Unity reference compilation had 16 warnings and no errors.

The player check now includes 14 accessory captures. Native rendering and touch verification remain open. Actual ownership and equipment changes require authorized inventory support.

## The Grand Con first-person hands

Grand Con `894b2b6` shows hands and sleeves matching the local guest, walking motion, camera bob and the held exhibit. Reduced motion keeps the camera and hands steady. The pose uses the legacy 74° hand projection within Unity's 36° museum view. The movement hint moves aside to leave the exhibit visible.

Offline tests covered 12 guest appearances, another guest carrying a bag, CCTV and ghost transitions. Rules checks passed 48 matches, 156 meetings, 500 votes and 800 bot comparisons. Integration passed 24 scenarios with 3,270 actions, 46 roster checks and local room checks. Compilation against Unity references had 16 warnings and no errors.

The new `museum-carry` fixture checks hand ownership and samples the exhibit's screen area. Native capture, device framing near walls and visual comparison with the web camera are pending.

## Last Laugh interrupted drags

Last Laugh `79e251b` cancels a seat or hand drag when its touch is canceled, disappears, changes identity or is joined by another finger. Shared runtime `80ea474` defers a local Last Laugh poll on the release frame so Unity can deliver the drop before refreshing the hand. The rules still check the turn deadline first.

Offline parity passed 240 games with 16,117 draws. Interaction tests exercised 2,732 hand moves and 2,375 expired drops. Canceled drags preserved seat and card order. The shared display, privacy and roster checks passed. All 24 integrated scenarios passed with 3,254 actions, including canceled swaps at three and ten seats. Unity reference compilation and local room tests passed. Real touch cancellation, focus loss and release timing still need a native device check.

## Hidden Alliance card motion and seat information

Bridge commit `99f2a26` uses the web game's 55 ms spacing and 420 ms curves for the deal and card plays. Local plays start at the old hand position. Opponent cards start at public score plates. The partner and defenders appear only after the call is played. Reduced motion skips the transitions.

Checks passed for 120 deals with 5,539 decisions, 60 table deals, 208 collections and 589 views with a hidden partner. The 24 integrated scenarios passed with 3,238 actions. Local room checks and 46 avatar validations passed. Unity reference compilation produced 16 warnings and no errors.

The `bridge-flight` and `bridge-calm` fixtures stage the same lead at 160 ms. Native capture and touch checks are pending. The web deal's fade and rotation, avatar anchoring and call bubbles remain open.

## Last Train private reports

Train commit `c8650f2` groups delivered private clues by night in both practice notebooks. Listening preserves anonymous labels and separates lock sounds. Sender confirmations and wagers stay out of the report list. Reports reset on replay.

Offline checks covered 441 shared journeys, 420 sequential finishes, repeat polling, sketch and report isolation, listening, luggage and ghost signals. The arcade suite passed 24 scenarios with 3,222 actions, local room checks and all 46 avatar validations. Compilation against Unity references had 16 warnings and no errors. The isolated `train-reports` two-night capture awaits a native run. Report bodies still use the practice card language. Live room history and device scrolling remain unverified.

## Last Train private drawing

Train commit `301643e` adds a drawing page to both practice notebooks with six legacy ink colors, a round eraser, stroke undo and reversible clearing. A new journey resets the drawing. Closing the notebook releases its display texture. The `train-sketch` player check uses a separate sample book and checks two lines, an erased gap and release on close.

Offline tests passed for every ink, edge clipping, isolated pointer input, the 6,000-point stroke cap, erasing, undo, clear recovery and replay isolation. Last Train passed 441 shared journeys and 420 sequential finishes. All 24 arcade scenarios passed with 3,244 actions alongside the roster, launch, local room and rules tests. Compilation against Unity references produced 16 warnings and zero errors. The player capture has yet to run. Real touch and stylus input, visual accuracy, focus changes while drawing and timing under sustained input need native verification.

## Last Train private notebook

Train commit `d8c0907` adds a People page and a free-text page to the private card in sequential and shared night practice. Each traveller has a trust mark, two independent tags and an 80-unit note. The general page accepts 10,000 UTF-16 units. Practice keeps these entries in memory per journey. A new journey starts blank. The public manifest and serialized view exclude the book. Timed play continues during editing.

Tests covered 5–12 seats, replay resets, surrogate boundaries, private report isolation and clock advancement. Last Train simulations passed 441 shared journeys and 420 sequential finishes. All 24 integrated scenarios passed with 3,217 actions plus six launch paths, roster, local room and rules checks. Unity reference compilation returned 16 warnings and zero errors.

The `train-notebook` capture uses an isolated example for the twelfth seat. Native privacy transitions, mobile typing and touch scrolling still need verification. Device persistence and multiplayer notebook ownership remain open.

## Crown Clash call grid

Crown Clash commit `fd22f08` lets practice players choose, replace or clear predictions in any order. The board keeps skips separate from unanswered rows, shows the decision count and retains a visible clock when turn hints occupy the header. Clearing a completed pick restores the original deadline. Replacing one directly preserves the earlier cutoff. The board exposes only the local player's predictions.

Tests covered invalid targets, simultaneous submissions on one snapshot, keyboard input after clearing, partial calls, reopening one millisecond before cutoff, deadline expiry and redeal. The Crown suite passed 12,320 public call cells across 110 deals, 2,360 row comparisons, 500 bot checks and all 18 attack styles. The integrated run passed 24 scenarios with 3,243 actions, all six launch paths, roster validation, local room tests and rule checks. Unity reference compilation returned 16 warnings and zero errors.

The new `crown-grid` player capture checks selected and unselected cells before reveal. Native rendering, touch accuracy at 12 seats and room timing under network delay remain unverified.

## Gallery discussion and voting

Gallery commits `e9c9e98` and `6559f64` add a scrolling claim editor, a countdown for the two-second edit delay and confirmation of the one-time discussion extension. Turn hints leave the live deadline visible. Ballots show the required REAL count before confirmation in English and both Chinese scripts. The waiting message remains visible when case files are available. Individual saved choices stay on the private card.

Gallery passed 180 guided and 36 timed matches across 779 lots, with 989 private audits. Tests covered the final millisecond of edit lockout, draft preservation, majority thresholds for 4–12 seats, extension timing, clock reset and archive isolation. Both translated catalogs passed. All 24 integrated scenarios passed with 3,156 actions. Roster, launch, local room and rules checks passed. The Unity reference build had 16 warnings and zero errors.

The new `gallery-edit` player sample stages a nine-line draft and an eight-second discussion countdown alongside a hint. Native rendering, touch scrolling, text selection, keyboard focus and Chinese glyph checks remain outstanding.

## The Grand Con touch movement

Grand Con commit `7bdbc79` adds a touch stick and independent look control to the museum. The stick follows the camera heading and supports partial speed with the legacy 18% dead zone. The look control clamps pitch to ±0.7 radians. Mouse dragging now includes vertical look. Existing plan taps, arrow movement and WASD remain available.

Checks covered simultaneous pointer tracking, reordered fingers, release and cancellation, privacy reset, pitch bounds, half-speed walking, diagonal limits, blocked doors and obstacles. The Grand Con comparison passed 48 matches, 156 meetings and 800 bot checks. Integration passed 24 practice scenarios with 3,139 actions, all six launch paths, 46 roster assets, room checks and rule tests. Unity reference compilation produced 16 warnings and zero errors.

The new `museum-touch` player capture stages two simulated fingers and checks the displaced knob and camera rotation. Native capture, real device multitouch, safe-area placement and visual review still need verification. In particular, test lifting either finger independently while walking through a doorway and switching away during a drag.

## Shared card sounds

Shared commits `d389196` and `dac4666` add synthesized paper sounds for deals in Crown Clash, Hidden Alliance and Last Laugh, local Hidden Alliance plays and public Last Laugh draws. The table uses visible counts and the draw number. Muting or covering the table stops playback. Rearranging cards, polling unchanged hands and switching games produce no card cue.

The first integrated check missed the sound when instant bots settled a solo contract on the first trick. The fix checks for a legal play before the transition to results. The rerun passed all 24 scenarios with 3,154 actions, including deal and play assertions. Shared sample bounds, silence between strokes, final draws, privacy, all 46 avatars, six launch paths, local room tests and rules passed. Unity reference compilation returned 16 warnings and zero errors. The player check now verifies clip sizes and the separate effects source. Listening on device, mix balance, visual review and native sign-off are still pending.

## The Grand Con floor cooldowns

Grand Con commit `1a6ca01` shows the first eligible nearby knockout target during the longer of the personal and team delays. A separate badge shows CCTV recharge at the console. Both are read-only and leave the action order intact. The meeting return test checks the 15-second delay after a skipped vote, the final millisecond of a longer team delay, expiry, carrying a bag, and the camera feed and recharge boundaries.

The Grand Con comparison passed 48 matches, 156 meetings, 500 votes and 800 bot checks. The arcade suite passed 24 scenarios with 3,166 actions, all six launch paths, roster validation and local room checks. Unity reference compilation had 16 warnings and zero errors. The new `museum-cooldown` capture checks text and background pixels for both badges. A licensed player run and visual review remain pending, including long names and touch controls.

## Shared fitting room jump previews

Shared commit `4f60b91` adds the original Jump clip for all 46 characters. Jump has separate framing so existing Idle, Walk and Celebrate data and bounds remain byte-for-byte intact. Jump and Celebrate return to Idle after one playback. Motion off freezes playback. The shop previews retain the existing equipment restrictions.

The exporter reproduced 184 clips and 1,498 tracks. Across 25,466 sampled transforms the largest absolute matrix difference from the Three.js mixer was below 0.000085. Collection tests covered playback transitions, all previews and equipment restrictions. All 24 integrated scenarios passed with 3,174 actions and the Unity reference build had zero errors. The native checks now compare two jump poses each for Cat, Ghost and Star Witch. Actual framing, landing transitions and touch interaction still need player verification.

## Last Laugh seating and rematches

Last Laugh `6cbea16` replaces the fixed local seat with a clockwise arrangement. Drag any player onto another seat or tap two names. The view rotates to keep your hand at the bottom. Seat numbers preserve the dealing order, and avatars and loss totals follow the players. Rearrange after a game to change the next deal.

Checks covered every local position for 3–10 seats, seat hit areas, tap undo, card distribution, opening pairs and loss totals across 80 practice runs. The legacy comparison passed 240 games and 16,117 draws. All 24 integrated scenarios passed with 3,150 actions and zero Unity reference build errors. The native seating check now samples the selected tile after a local swap. Player rendering, touch cancellation, seating portraits and live room controls remain unverified.

## Hidden Alliance contract progress

Bridge `b18a0ad` shows goals for the declaring side and defenders, plus tricks remaining. Until the called card appears, both team totals stay hidden publicly, including when the declarer calls their own card. The holder can still see totals on their private card. After reveal, the bars show won tricks and how many more each side needs.

The legacy comparison passed 120 deals and 5,539 moves. Separate table checks covered 60 deals, 208 collections and 589 hidden partner views. The integrated suite passed 24 scenarios with 3,122 actions and compiled against Unity references. The native check samples the empty bars at the lead and a separate seeded deal during first trick collection. Actual rendering, readability and touch controls still need player verification.

## Last Train public boarding roles

Train `286f726` adds Roles This Journey to shared night practice before departure. It groups powers by Passengers, Crew and Saboteurs in a fixed order. Select a role for its rule in English, Simplified Chinese or Traditional Chinese. Returning to boarding preserves the original private card.

The shared suite passed 441 journeys and 1,355 nights, with role counts, reversed seat order, private card removal and restoration checked at boarding. The integrated suite passed 24 scenarios with 3,110 actions and compiled against Unity references. Native checks now stage all three languages at 12 seats and verify the selected role and Chinese glyphs. Native execution, portrait art, text fit and live room access to this screen remain open.

## Crown Clash session scoreboard

Crown Clash `c9f828f` adds a scoreboard at practice standings. Equal wins and penalties share rank. Hits and then names order tied players. Most Wins, Best Caller and Fewest Penalties can each name two winners. Larger ties suppress the award. The board shows practice rows lost and best streak. It omits account balances, room identifiers and sharing.

The Crown suite checked 50 consecutive session deals, shared awards, 12,320 public prediction cells across 110 deals, 2,360 row results and 18 attack styles. Integrated checks passed 24 six-game scenarios with 3,059 actions and zero Unity reference compilation errors. The native scenario stages the board after closing All calls and checks the first medal. Native input, medal rendering, long names, 12-seat readability and live room parity remain open.

## Gallery round progress and score

Gallery `7e60db6` shows Ready, Talk, Vote and Answer, with three point markers per team. Archived cases preserve the score when the lot settled. The strip uses the public phase and team totals alone, and hides during private card review. Both Chinese scripts include the new labels.

Legacy comparisons passed 180 guided games (641 lots, 53 ties) and 36 timed games (138 lots). The 24 integrated scenarios passed with 3,060 actions and zero Unity reference compilation errors. The native check now samples the selected step and both teams’ points through claims, ballots, reveal, final standings and the first archived case. Player execution, avatar clearance and visual review remain pending.

## The Grand Con guest roster

Grand Con `9e5df94` shows the public staff and thief counts, team objectives, host and bot labels and the 5–12 guest limits in English and both Chinese scripts. The count follows the legacy threshold of two thieves starting at seven seats. Medic counts toward staff. The public display uses seat count alone.

Briefing checks covered each table size with and without Medic. The rules comparison passed 48 matches, 500 votes and 800 bot checks. The integrated test ran 24 six-game scenarios with 3,085 actions and compiled against Unity references with zero errors. The new `museum-full` fixture fills a separate practice roster and checks the twelfth portrait over the existing stage. Native screenshots, text fit, real guest connections and recovery remain open.

## Shared practice and local room exits

Shared runtime through `f485f89` adds English and both Chinese scripts for exit confirmation. Games asks before ending practice or vacating a local seat. The explicit local Leave option also asks, including number shortcuts. Stay and Esc cancel. Room polling continues and a change of phase invalidates a pending room action. The room supplies the action position so a changing option list or a player named Leave cannot redirect confirmation.

The 24 six-game scenario runs covered 3,077 actions, including cancellation and confirmed practice returns. Routing tests covered reordered options, phase changes, disconnect and collection navigation. The integrated Unity reference build had zero errors. The six new `leave-*` player captures still need native execution and visual review. Check focus loss, touch input and two local players during a live room transition. There is no seat recovery after leaving.

## Last Laugh private draw and recent pairs

Last Laugh `22e6794` flips the locally drawn card at the selected slot before moving it to the hand or private notice. A card drawn from the local player turns face down on the way to the other seat. Uninvolved players’ draws carry no private slot, destination or face. Reduced motion skips the flight. The pairs panel now includes the public rank, seat and turn for pairs made within the last 60 draws.

The legacy comparison passed 16,117 draws across 240 games. Checks covered 2,248 received cards, 2,250 given cards, 11,619 withheld draw details and both motion directions at millisecond intervals. All 24 integrated runs passed across 3,038 actions. Unity reference compilation passed with 16 warnings. Three native fixture captures still need player verification. Check fast consecutive draws, taps during the flip and the recent-pairs page on a device.

## Hidden Alliance deal review

Bridge `212f506` and shared runtime `89d733e` add four original hands, the highlighted called card, seat roles, trick counts, points and a paged bidding history. Players can review completed deals on their turn without stopping the clock. The active deal stays out of the viewer through collection. Private scores now agree with the public strip during the last trick.

The table suite covered 60 deals, 208 collections and 589 hidden partner views. Additional checks covered rotated dealers, a passed auction, solo play, partnerships, multiple bid pages and snapshot isolation. Legacy comparisons passed 5,539 moves across 120 deals. All 24 integrated runs passed across 3,059 actions. Unity reference compilation passed with 16 warnings. Two scripted native captures still need verification for card readability, navigation and timer behavior. Live room testing remains open.

## Last Train public record and journey awards

Last Train `42f3549` adds a public record to the shared night practice card. It omits hidden moves, holds back sealed ballots until the final log and delays departing players’ alignment until the reveal. Sharpest Eye, Best Liar and Guardian use vote and night outcomes. Playing again retains local standings and changing tables clears them. No account or wallet operations are involved.

The legacy comparison covered 441 shared journeys and 1,355 nights. It checked saver attribution against night resolution and award winners against the legacy finish function using the recorded statistics. Ballot checks covered 297 sealed and 296 open results, including 81 runoffs. All 24 integrated runs passed across 2,981 actions. Unity reference compilation passed with 16 warnings. The new 12-seat awards fixture still needs a native capture and a scrolling and layout check. This work covers shared night practice only.

## Crown Clash prediction review

Crown `6bc48db` adds **All calls** during practice reveals and standings. Like the legacy stage, it keeps opponents’ choices hidden until the call window closes, then shows all four predictions per seat. Running points include the late penalty. Current results stay pending until impact or the end of a tie. A new deal clears the sheet.

Tests checked 12,320 call cells over 110 deals with 2–12 players, plus tied rows, multiple losses, skipped calls, hidden scores and snapshot stability. The legacy comparison passed 2,360 rows, 500 bot evaluations and 18 attack styles. All 24 integrated runs passed across 2,999 actions. Unity reference compilation passed with 16 warnings. First-row and final-sheet captures were added to the native script. Device readability at 12 seats, input and live room parity still need verification.

## Gallery evidence in both Chinese scripts

Gallery `0f58cad` uses the legacy dictionaries for all 460 distinct catalog strings across eight lots and 96 clue records. Local claims and scratch notes stay verbatim, even if they match a generated bot statement. Shared runtime `f577f54` supports local game titles and detail text. English action keys, case ordering and bot inputs are unchanged.

`node prototypes/gallery/export-cases.cjs --check` verified both generated catalogs. Gallery checks passed 180 guided matches, 36 timed matches and 989 audits. All 24 integrated runs passed across 2,988 actions. Unity reference compilation passed with 16 warnings. The native ballot checks now include seller and bot glyphs. Private card layout, text entry, scrolling and device font coverage still need a native player. No native acceptance or performance request.

## Gallery controls and ballots

Gallery `49ec9b6` translates table choices, lot titles, claims controls, private prompts, ballot previews, standings and case navigation in Simplified and Traditional Chinese. Claim text and player names stay unchanged.

The comparison with legacy rules passed 180 matches and 641 lots, including 53 ties, plus 36 timed matches. The integrated suite passed 24 runs across 2,988 actions, including both ballot previews with an unsealed selection and the original claim. Unity reference compilation passed with 16 warnings. Native rendering, text entry and touch checks are pending.

## The Grand Con live floor and testimony

Shared runtime `4e72b1d` allows local activities to translate phase and option labels while preserving action keys. Grand Con `99cf5ab` translates floor directions, rescue and theft actions, camera incidents and generated bot testimony in both Chinese scripts. Player messages and guest names remain verbatim.

The parity suite passed 2,973 ticks, 800 bot checks and 48 matches across 156 meetings. All 24 integrated runs passed across 2,978 actions. Unity reference compilation passed with 16 warnings. The two new floor captures still need native checks for glyphs, fit and input. Network chat and live groups remain open.

## The Grand Con meeting and results translations

Grand Con `0c97c5f` stores public meeting facts, chat lines and resolved votes separately for display in Simplified and Traditional Chinese. A voting screen only receives public seal status and the local choice until resolution. History shows the removed player's team while the all-roles screen stays separate. Original English text, posted messages and names are preserved. The interface caches the displayed transcript per history page.

Checks passed for 48 matches, 156 meetings and 500 vote cases, including deadline skips and exclusion of unsent drafts and ghost chat. All 24 integrated runs passed across 2,962 actions. Unity reference compilation passed with 16 warnings. Two scripted history captures still require a native player. Check text fit, scrolling and glyphs there.

## The Grand Con language controls

Grand Con `c8cfc92` incorporates the shared language selector from `40e8b2a`. The briefing, private role panel, puzzle instructions, destination picker, statue controls and selected ballot and chat labels now use Simplified and Traditional Chinese. Traditional copy was converted with ICU. The player still looks up actions by their original keys. Player messages and names bypass the caption catalog.

The role and briefing tests covered 5–12 seats with the medic enabled and disabled. All four timed puzzles, 4,096 circuits, 48 simulated matches and 156 meetings passed. All 24 integrated runs passed across 2,990 actions. Unity reference compilation passed with 16 warnings. Two public briefing captures are scheduled in the player suite. No private card is captured. Native rendering, language review and dynamic floor events remain open.

## Translated practice guides

Shared commit `40e8b2a` adds Simplified and Traditional Chinese for six guides, 18 worked examples, 47 turn hints and guide controls. Simplified copy was written for this interface and Traditional text was converted with ICU. Both use the English answer order and action IDs. Translation runs on authored text at display time, leaving player content and the current answer alone.

Collection tests checked guide coverage, distinct choices, retry retention and resets. All 24 integrated runs passed across 2,987 actions. The C# build against Unity references passed with 16 warnings. Twelve native cases now switch scripts after a missed answer and before a retry. Glyphs, text wrapping, the saved language on restart and wording in context still need review. Changes to English guide copy require matching catalog updates.

## Language selection

Shared commit `1a49253` adds English, Simplified Chinese and Traditional Chinese to the offline arcade menu, character browser controls and shared toolbar. The choice persists locally. Game keys, action indices, avatar names, chat, private content and card codes stay unchanged. The picker uses installed system fonts. Game screens and room interfaces still need localization.

The collection checks covered both Chinese scripts for all 46 characters and the six launch options. The 24 integrated runs passed across 2,983 actions. The two new native cases check glyph availability and preference isolation before capturing the menu. Actual font rendering, text fit, language persistence across restarts and native screenshots are unverified.

## Practice turn hints

Shared commit `bbfa94a` adds an optional Turn hints button to Rules. Returning to a practice table shows a short instruction for the current step in place of its title. Hints update after actions, stay out of private cards and switch off when leaving the game. Only fixed text is displayed. Unknown steps show the usual title.

The six initial screens and six later situations passed in 24 integrated runs across 3,000 actions. Coverage includes Crown calls, corridor entry, bidding, drawing, museum briefing and Gallery ballot confirmation. Shared display, collection, roster, launcher, room and rules checks passed. Unity reference compilation passed with 16 warnings. The player suite includes six new header captures. Actual header readability, touch operation and further guided turns still need review. Hint selection depends on English phase and option labels and needs stable keys before translation.

## Shared rules examples

Shared commit `933cb6d` adds three worked decisions to every practice guide. Each example uses fixed public facts, accepts a choice and explains the answer. Players can retry, revisit earlier pages or return to play. The guide clears its selections when it closes. It never asks for a player's hand or role. Timers keep running.

All 18 examples passed bounds, retry, completion and reset tests. All 24 integrated practice runs passed across 2,979 actions. The player check adds 12 planned captures for incorrect and corrected choices across the six routes. Actual rendering, keyboard and touch behaviour still need Unity verification. Turn hints are covered above.

## Shared motion and effects preferences

Shared commits `283633c` through `a115429` add a local preference for reduced motion and a separate effects switch. The arcade player remembers both across all six tables. Each standalone player has its own settings. The effects switch covers the new short button tap and Last Train footfalls. Privacy cover silences the listener until the player reveals the table. Other sound effects, music and broader accessibility work remain open.

Headless tests covered all four option combinations, invalid stored values, the tap envelope, privacy transitions and 1,000 display layouts. The 24 integrated runs passed across 2,983 actions. All 46 roster previews, launch routes, local rooms and rule checks passed. Unity reference compilation passed with 16 warnings. The native check tests mute, reveal and preference isolation before the visual scenarios. Verify actual playback, persisted choices after restart and toolbar layout in Unity.

## The Grand Con visitor visibility

Grand Con `39a44a4` projects standing guests’ names beyond 30 map units and fades nearby figures over the same distance range as the web game. The shader uses an ordered 4 × 4 mask across all parts of each visitor. This keeps the view through a layered figure clear but may show a grainier edge than the browser blend. Body markers stay opaque and unnamed.

Distance, blackout, anchor clipping, 48 simulated matches and the six-game suite passed, including 24 practice runs with 2,989 actions. The mask calculation gave 2, 8 and 16 covered pixels at 12%, 50% and 100%. C# compiled against Unity references with 16 warnings and zero errors. Roster, launcher, local rooms and rules passed. The native scenarios now compare label counts and renderer settings for the same carrier at 90 and 25 units. Shader compilation, the two player captures and visual comparison still require Unity.

## The Grand Con visitors

Grand Con `c4161b3` replaces the first-person placeholders with twelve guest appearances. Visible guests retain their own outfit and facing when the list changes. Arms and legs move in opposition, satchels follow the carrier, and downed guests have closed eyes and empty hands. Losing sight or opening a privacy screen clears the motion history.

Stride, orientation, reduced motion, bag and rest tests passed alongside 48 simulated matches and 4,096 circuits. All 24 integrated runs passed across 2,997 actions. Unity reference compilation, roster, launch, local room and rules checks passed. The native check now includes a walking guest, a carrier and a downed guest in one capture. That capture still needs a Unity player. Verify silhouettes, lighting and occlusion against the browser. See the newer visibility checks above.

## The Grand Con first-person museum

Grand Con `4a37fa2` uses the shared scene update in `9bdd9ab`. The visitor camera follows the practice position above the existing map. Room edges, passages, obstacles and shutter placement come from the same layout as movement. The renderer receives the visible guest list and separately limits range. CCTV and statue controls suspend the first-person view. WASD follows the camera, arrows follow the map, and manual travel checks wall clearance and slides along unobstructed axes.

Tests passed for 38,240 boundary points, 52 wall spans, all seven passage closures, wall recovery, blackout filtering, 48 simulated matches and 4,096 circuits. All 24 integrated runs passed across 2,979 actions. Unity reference compilation, roster, launch, local room and rules checks passed. The reference build cannot compile the new canvas shader or verify actual frames. The native check now inspects the camera, six art materials, guest count, shutters and blackout brightness. Simplified guest figures, room decorations, lighting, touch controls and camera framing still need comparison with the legacy game.

## Gallery private questions and team cards

Gallery `e4facd6` adds a 180-character private question during clue changes. Guided players who skip that turn can write during discussion. The private card keeps the question through voting and resets it at the next lot. It stays in memory and is excluded from public posts, saved cases and bot input. The team banner and clue text open over 320 ms with a motion-off option. Selecting a clue scrolls to the preview.

Tests passed across 180 guided and 36 timed matches, including draft separation, Unicode limits, sealed notes, expiry and archive privacy. All 24 integrated runs passed across 2,983 actions. The Unity reference build had 16 warnings and zero errors. Roster, launch, local room and rules checks passed. The native check uses a fictional dossier and checks that the card closes before the public claims capture. Native rendering, long-text scrolling, keyboard focus and touch still need verification.

## Gallery verdict and finale

Gallery `8ea37fa` adds the angled verdict stamp, point emphasis, delayed clue reveal and 16 staggered pieces of confetti using the web timings. Case history and reduced motion show the settled verdict. The Unity invitation, lot atlas and trophy PNGs had zero differing pixels against the three decoded WebP sources using ImageMagick AE. All eight case IDs matched the web atlas order. This checks source images only.

The Gallery suite passed 3,301 motion timestamps, 180 guided matches with 641 lots and 36 timed matches with 138 lots. The case export matched. All 24 integrated runs passed across 2,986 actions. Unity reference compilation reported 16 warnings and zero errors. Roster, launch, local room and rules checks passed. The native check now compares pairs of frames for stamp visibility and finale confetti. These captures, texture import quality, clipping and touch behavior still need player verification.

## Last Train steering and footsteps

Train `07eb379` projects keyboard and touch movement onto the current camera axes. Looking down the aisle and walking forward gently straightens the view when motion is enabled. The local step rhythm follows walking speed. A separate stereo warning uses the first visible stranger within 1.6 doors and a 900 ms cooldown. Allies never trigger warnings. The patrol mute control, cabin entry and leaving the patrol silence the sources.

Checks covered 221 headings, 176,967 camera rays, 816 crossings, stereo orientation, cadence, cabin privacy and the generated 90 ms effect. The 24 six-game runs, roster, launch, local rooms and rules passed. Unity reference compilation reported 16 warnings and zero errors. The native check now inspects both audio sources, listener, clip dimensions and cabin silence. Native playback, touch steering and camera comparison still need an actual player.

## Last Train continuous walking and camera clearance

Train through `9ebbed8` supports movement along and across the corridor in shared practice and local rooms. The traveller crosses the angled join before requesting one step, waits for confirmation, and keeps the position within the new bay. Turning back within 0.4 units of the join avoids a false footstep. The camera shortens its reach near walls. Discrete door buttons remain available.

Tests covered 816 crossings across 5–12 seats at 30, 60 and 120 simulated updates per second, 75,843 camera rays, pending requests, hidden exits, reversal and rejection. All 24 six-game checks passed across 2,970 actions. The Unity reference build passed with 16 warnings. Roster, launch, local room and rules checks passed. Native input and camera framing remain unverified. Check touch drags during polls, tight turns, close camera visibility and restoration after a cabin visit. Camera-relative steering and directional sound still differ from the web hall.

## Last Train local patrol view

Train `90652f9` and shared `cd99185` connect local room patrols to the 3D hall. Each connection sends only its own corridor projection. Sighting records contain a door, direction and ally flag. Closed doors retain their seat numbers when the displayed roster shrinks. Successful occupied visits are tracked per connection because the rules projection flags only empty cabins. Both cabin states clear the aisle and offer Exit cabin and Return.

Rules tests covered hidden walkers, occupied and empty entry, exit, pause, resume and return. C# tests checked wrapping, invalid and expired snapshots, closed doors, cabin privacy and distant sightings. The 24 six-game runs passed across 2,989 actions. All 46 roster assets, launch paths, isolated local room and rules checks passed. Unity reference compilation reported 16 warnings and zero errors. Native socket, rendering and touch checks are pending. Validate two simultaneous seats with different sightings, a departing traveller and a paused visit on the native player.

## Last Train 3D patrol

Train `649247f` adds an upper perspective view for offline shared nights. The selected avatar moves through sleeper bays with the two carriage bends, enters a curtained compartment and returns to the table. The camera accepts keyboard and swipe turns. Held travel uses the legacy 4.4-unit door spacing and 5.4-unit speed to pace existing step actions. The lower diagram remains available with motion off.

Geometry checks passed 408 inner and outer joins for 5–12 seats. The patrol comparison passed 1,692 samples. All 24 integrated checks passed across 2,956 actions. Unity reference compilation reported 16 warnings and zero errors. Native checks now inspect the camera, traveller framing, visible scenery, cabin privacy and table restoration. These checks still require a Unity player. Remaining gaps include continuous movement within bays, camera collision, directional audio, local room integration and visual comparison against the legacy scene.

## Last Train corridor and cabin

Train `30a33cf` uses the shared map hook in `234b448`. The aisle centers on the current door, wraps at either end, and shows up to three neighboring bays per side. Only allies can be named. A warning appears for a stranger within one door. Entering a compartment drops all aisle figures. The 15-second patrol budget, hiding and target rules remain in the journey model.

Checks covered wraparound, hiding, anonymous sightings, empty rooms, planting and dusting. The comparison passed 1,692 patrol samples and 441 shared journeys. The Steward now walks to Ollie in the integrated scenario. All 24 runs passed across 2,995 actions. Unity reference compilation had 16 warnings and zero errors. Roster, launch, local room and rules checks passed. The two new native frame checks remain unrun. The illustrated strip still lacks the legacy free-moving 3D hall, camera turns and directional footstep audio.

## Last Train shared night departure

Train commits `b3d8db7` and `c4eb234` use the shared pose hook in `2fdef49`. The removed traveller walks to the carriage door, jumps into the cannon, launches at 4.7 seconds and reaches space at 5.75 seconds. Smoke, recoil and the moon use stage-owned objects. The moon changes color only once the public ballot supplies the alignment. Reduced motion skips the launch and uses a stationary pose. A result with no removal leaves the group in place.

The Train suite checked the exponential flight curve at 1,050 millisecond offsets, the walk and jump windows, and the journey clock across refreshes for 415 departures. All 24 integrated runs passed across 2,895 actions. Unity reference compilation reported 16 warnings and zero errors. The arcade test now permits a shared empty array for empty Last Laugh hands and checks populated spectator hands for isolation.

Eight scripted player poses cover the walk through the reveal and reduced motion. No native screenshots have been validated. The fixed table camera, moon shading and traveller reactions still need comparison with the web sequence. Check avatar clearance, visibility of the door behind the lineup, and restoration after advancing. This sequence is limited to shared night practice.

## Last Train voting controls

Train commit `c3b414c` uses shared runtime hook `ee67ce1` for shared night and sequential practice. Choose a traveller from the eligible nameplates or buttons, or explicitly select Skip. Confirmation shows the choice and any Speaker multiplier. The Speaker can change the multiplier before submitting. Skipping never spends it. A shared night draft survives polling and the pin menu. A runoff starts empty and includes only eligible tied seats. Eliminated players keep the watch and ghost actions.

The 512 ballot simulations exercised selection and confirmation, including 81 runoffs. Tests covered an expired double vote, spectator eligibility, changes of target and both practice modes' different action orders. The Train suite passed 441 shared journeys and 420 sequential games. All 24 integrated runs passed across 2,904 actions. Unity reference compilation reported 16 warnings and zero errors.

The player script adds two synthetic screens for a selected twelfth seat and a runoff skip. Native checks remain for tapping nameplates, confirming choices, timer transitions and the private card overlay. See the departure section for the current scene.

## Last Train shared night ballot results

Train commit `fe30fd5` and shared runtime commit `9ff3004` add a ballot panel beside event text, timers and last words. Open results show each voter, target or abstention, and Speaker weight. Sealed panels omit the rows entirely. Votes are available in the final journey log. Results distinguish runoffs, a Signal Stop, abstention and a random tiebreak. A removed traveller’s alignment becomes public after seven seconds while the panel remains open. Manual practice still allows continuing early.

Across 512 simulated votes at 5–12 seats, the suite checked 81 runoffs, 97 Signal Stops and 415 departures at 6,999 and 7,000 milliseconds. It checked 296 open and 297 sealed views including runoff attempts, Speaker use and the end log. The broader Train tests passed 441 shared journeys and 420 sequential games. All 24 integrated practice runs passed across 2,938 actions. Unity reference compilation reported 16 warnings and zero errors.

The two scripted native examples use synthetic ballots. Check the full 12-seat ledger, event text and alignment timing in Unity.

## Last Laugh seating and hand controls

Last Laugh commit `6e21415` shows up to ten seating tiles with the local seat fixed. Dragging one opponent onto another swaps seats. Tapping two tiles remains available. Cards can be dragged, tapped into position or moved one slot at a time with the selected card following the move. The gesture belongs to a single view and the rules check the draw deadline before committing it.

The practice suite exercised 3,129 hand moves and rejected 2,701 expired drops in this run. It checked the eight-unit drag threshold, invalid destinations, cancellation, hand locks, seat swaps and avatar continuity. The legacy comparison passed 240 games and 16,117 draws. All 24 integrated runs passed across 2,915 actions. The Unity reference build had 16 warnings and zero errors.

The player script stages a selected tenth seat and checks cancellation. The headless tests drive the gesture model directly. Verify touch and mouse capture, focus loss, target highlights, deadline transitions and small-screen sizing in Unity.

## Last Laugh spectator hands and draw notices

Last Laugh commit `44fcc9f` gives the local practice player a read-only view of the remaining hands once they have placed and hold no cards. The view shows three seats per page and identifies both participants in the current draw. The previous card is shown only to the local player who took it or lost it. Another draw replaces or clears that note, and the result screen clears both private views. The public circle and history still exclude private card identities.

Across 240 games the suite checked 2,438 spectator views, including 1,861 needing pagination. Of 16,117 draws, 2,248 gave the local player a card, 2,250 took one and 11,619 withheld the note because the player was uninvolved or play ended. The legacy hand and discard comparisons passed. All 24 arcade runs passed across 2,795 actions. Unity reference compilation reported 16 warnings and zero errors.

The player script uses isolated simulated deals for the two notices and spectator screen. These fixtures require native review for private card legibility, page changes as players go out, and screen covering on focus loss. Network spectators remain outside this offline implementation.

## Last Laugh discarded pairs and Joker reveal

Last Laugh commit `bcc79ed` groups discarded cards by seat and retains both suits in legacy order. Players can browse the pairs during play without suspending the turn clock. The final panel flips the Joker, shows the losing player, finish order and cumulative losses, and keeps access to all pairs, seat changes, history and replay. Reduced motion skips the flip.

The previous replay inferred insertion from the surviving hand, which lost the position of a card that immediately formed a pair. The comparison now replays the actual insertion. All 240 games and 16,117 draws matched the legacy sets, including the order of the two suits. The practice suite checked all 52 discarded cards at the end, page retention, and Joker ownership. All 24 arcade runs passed across 2,822 actions. The Unity reference build had 16 warnings and zero errors.

Two isolated ten-seat player fixtures cover the settled reveal and first page of pairs. Native verification remains for flip timing, card legibility, page changes while draws continue, and the result controls.

## Last Laugh draw circle

Last Laugh commit `a6e589f` places the local player at the bottom and arranges the other seats clockwise. A gold arrow runs from the source to the player taking a card. Tiles show covered cards, hand sizes and safe placements. The center tracks all 26 pairs, including opening discards. The circle only receives public counts, places and the two active seat indices.

The legacy comparison matched each player's pair count, hands and placements over 240 games and 16,117 draws. Layout checks covered 3–10 seats, including the space around the pair counter. All 24 integrated practice runs passed across 2,846 actions. The Unity reference build reported 16 warnings and zero errors.

The player script checks three- and ten-seat tables and looks for text in the pair counter. Native checks remain for legibility, draw direction, card spacing on large hands, and touch.

## Crown Clash ties

Crown commit `2f68a61` selects the legacy Dragon/Eagle, Wolf/Kitsune, Katana/Swords or Ice/Comet pair by round and row. The first and last seats light up and send illustrated summons to the center. The impact freezes the burst for 90 ms while the tie caption and handshake use wall time. The table pulses gold. Skip clash settles the board without advancing. Reduced motion goes straight to the result.

The Crown suite checked all four pairs at 2–12 seats, paths, pulse, freeze, captions and no damage. It distinguished a full draw from a tied lead with a loser. The legacy comparison passed 2,360 rows and 500 bot evaluations. Chromium 156 reproduced the atlas with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-clash.cjs --check`.

All 24 integrated practice checks passed across 2,556 actions. The Unity reference build reported 16 warnings and no errors. Eight native captures are scripted. Inspect contact, caption readability, the drawn handshake, settled and reduced states on a player. The fixed board uses deterministic particles, a sampled cast, no camera shake and no audio. The skip button needs an interactive check.

## Crown Clash Dragon attack

Crown commit `fafa699` adds all three Dragon tiers. The dragon flies from the leader or combined origin, draws back, charges at the jaw and fires along a curved path. The shared clock pauses on each of up to three impacts. Further losers get their burn marks after the last climb. Settled scores and reduced motion use the existing reveal rules.

Chromium 156 reproduced all three illustrated sheets with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-dragon.cjs --check`. Each uses 16 body poses, eight jaw poses and eight fire samples. The Crown suite covered mirrored targets, staggered starts, charge and shot continuity, freeze, additional losers and repeat scoring. The legacy comparison passed 2,360 rows including 310 joker cases and 500 bot evaluations.

All 24 integrated practice checks passed across 2,534 actions. The Unity reference build, local room checks, launch paths and rule comparisons passed.

Seven captures await native verification. Check jaw alignment, tail clearance, fire and recoil timing and reduced motion. The sampled body approximates spine motion and turning. Sparks are deterministic and the player omits the browser's one-frame presentation delay. The articulated rig, camera, sound and visual parity remain open.

## Crown Clash Eagle attack

Crown commit `6b6ae08` adds Sky Eagle, Phoenix Hawk and Solar Thunderbird. A quadratic flight path connects the revealed cards or combined leader position to each losing hand. Up to three birds launch 450 ms apart. The dive pauses the shared animation clock while three, five or seven talon strikes follow wall time. Each cut triggers recoil. The mark appears after the bank and the bird climbs away.

Chromium 156 reproduced the three sheets pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-eagle.cjs --check`. Each contains 30 sampled poses and the talon and feather effects. C# checks covered flight endpoints, shared freezes, bank timing, cut order, single scoring and extra losses. Legacy comparison passed 2,360 rows and 500 bot cases. All 24 practice checks passed. The Unity reference build reported 16 warnings and no errors.

Seven scripted captures await a Unity player. Check the mirrored flight, wing clearance, shadows, talon placement and reduced motion. The illustrated fallback samples wing motion and uses deterministic feather, lightning and trail effects. The articulated rig, explosive flash, camera and sound remain open.

## Crown Clash Thunder attack

Crown commit `edd349d` adds three rotating cloud layers, rain, lightning, impact rings and residual arcs across the losing hand. The legacy loop fires four, five or seven main strikes. Upper tiers add two flanking bolts and Skyfall adds a pillar. Each strike triggers recoil. The hand receives its mark 200 ms after the finale, at 2.32, 2.70 or 2.89 seconds for the first target. Later wind-ups account for earlier freezes and wall-time waits.

Chromium 156 reproduced nine cloud wheels and sixteen seeded lightning paths pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-thunder.cjs --check`. C# checks covered shared pauses, wind-ups, recoil, single scoring and extra losses. Legacy comparison passed 2,360 rows and 500 bot cases. All 24 practice checks passed. The Unity reference build reported 16 warnings and no errors.

Seven scripted captures await a Unity player. Check cloud clearance near the header, branching, overlapping bolts, pillar alignment and reduced motion. The fixed board omits camera travel. Rain, flicker, branch placement, hand arcs and bursts use deterministic approximations. Smoke, camera effects and audio remain open.

## Crown Clash Kraken attack

Crown commit `3692aa0` adds the Abyssal Kraken, Coral Empress and Eldritch Leviathan. The attack rises over 900 ms and constricts for 410 ms. Four, six or eight tentacles follow cubic curves toward each target. The strike triggers ink, spray and a shock wave. Up to three attacks start 450 ms apart and share the impact pauses. Further losses settle after the last retreat and hold.

Chromium 156 reproduced the sheet pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-kraken.cjs --check`. It contains 24 body poses, 24 wave frames and the three pool and arm designs. The C# half-squeeze sample matched the legacy coordinates within 0.002 board units for all 18 arm paths across the three tiers. Tests also checked single scoring, impact pauses, extra losses and retreat. Legacy comparison passed 2,360 rows and 500 bot cases. All 24 practice checks passed. The Unity reference build reported 16 warnings and no errors.

Seven scripted captures await a Unity player. Inspect tentacle seams and bends, foam coverage, overlapping targets and reduced motion. The illustrated fallback uses painted strips along 16 segments per arm, sampled waves and deterministic spray. The 3D rig, camera effects and sound remain open.

## Crown Clash cards attack

Crown commit `9840ff2` adds the Winged Ace, Royal Crown and Sovereign Joker. Six, eight or ten cards orbit for 760 ms, then converge on the hand over 300 ms. Upper tiers add a counter-rotating inner orbit. Up to three launches start 450 ms apart. The impacts pause the shared animation clock while the suit ring and hero frames keep moving. Remaining losses settle after the final fade and hold.

Chromium 156 reproduced the tarot sheet pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-tarot.cjs --check`. It includes 24 hero frames, 24 orbiting faces, three suit rings and four stages of each cut. C# checks covered both orbit directions, radii, slam positions, freezes, extra losses and single scoring. Legacy comparison passed 2,360 rows and 500 bot cases. All 24 practice checks passed. The Unity reference build reported 16 warnings and no errors.

Seven scripted captures await a Unity player. Check ring placement, trails, readability during overlapping attacks and reduced motion. The ribbons sample recent positions at 60 Hz. Compositing, cuts and explosions approximate the web animation. Camera effects and audio remain open.

## Crown Clash wolf attack

Crown commit `38bd342` adds Frostfang, Bloodmoon and Eclipse Fenrir. The alpha rises for 760 ms and lunges for 390 ms. Two spectral wolves flank the alpha in the upper tiers. Up to three targets start 450 ms apart. Wolf and Kitsune share the freeze recovery calculation. The three to five claws start at 45 ms intervals on the wall clock, including during the pause.

Chromium 156 reproduced all three sheets pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-wolf.cjs --check`. Each includes twenty wolf poses, four moon frames and impact effects. C# checks covered both directions, bite placement, shared freezes, staggered claws, extra losers and single scoring. Legacy comparison passed 2,360 rows and 500 bot cases. All 24 practice checks passed. The Unity reference build reported 16 warnings and no errors.

Seven scripted frames await a Unity player. Verify jaw alignment, spectral wolves, lunar clipping, impact readability and reduced motion. The illustrated fallback samples strides and moon movement. Pack animation, lightning, particles and explosion are approximate. The 3D rig, camera and audio remain open.

## Crown Clash Kitsune attack

Crown commit `270c056` adds the illustrated fox, shrine, orbiting flames and curved volley. A single leader launches from the revealed hand. Joint leaders launch from the center. Up to three foxes start 450 ms apart. Each leaps for 660–860 ms depending on distance, then fires four, six or eight flames over 620 ms. Impact pauses and recovery affect the shared clock. Additional losses settle 840 ms after the last impact.

Chromium 156 reproduced all three sheets pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-kitsune.cjs --check`. Each includes 16 poses, four shrine frames and eight flames. C# checks covered overlapping flights, long and short leaps, all flame endpoints, freezes, extra losses and single scoring. Legacy comparison passed 2,360 rows and 500 bot cases. All 24 practice checks passed. The Unity reference build reported 16 warnings and no errors.

Six scripted frames await a Unity player. Check tail clearance, shrine alignment, glow, overlapping targets and motion settings. The illustrated fallback uses sampled poses, deterministic arcs, an orbit based on 60 frames per second and simplified bursts. The 3D rig, detailed explosion, camera and audio remain open.

## Crown Clash katana attack

Crown commit `bad2c1d` adds the ceremonial draw, mirrored wrist arcs, diagonal hand split and one, two or four cuts per target. First release occurs at 1.805, 1.990 or 2.360 seconds after the reveal cascade. A 160 ms pause between opponents overlaps the 105 ms freeze and speed recovery. Remaining losses settle after the final 650 ms hold. Reduced motion shows the result immediately.

Chromium 156 reproduced the three tier sheets pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-katana.cjs --check`. Each contains ten draw poses, eight exposed blade frames, twelve ink swipes and a fault line. C# checks covered mirrored sweeps, release order, four losses, freeze, hand restoration and single scoring. Legacy comparison passed 2,360 rows and 500 bot cases. All 24 practice checks passed.

Six scripted captures await the Unity player. Inspect the diagonal join, rank and suit clipping, hand restoration and crossing arcs. The split uses three-pixel strips and an approximate ease-out. Frame sampling, seat projection and sparks approximate the web animation. Camera punch, screen shake and audio remain open.

## Crown Clash black hole attack

Crown commit `d652a0f` draws the three disk sizes and tier halos, pulls each losing tile through the legacy tilt and scale keyframes, then collapses the disk at 1.82 seconds. Up to three targets play in sequence at 2.47-second intervals. Additional losses settle after the final 1.5-second hold. Reduced motion bypasses the effect.

Chromium 156 reproduced 24 disk frames, both rings and the glow pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-blackhole.cjs --check`. C# checks covered all tiers, sequential release, extra losses, collapse, freeze and single scoring. Legacy comparison passed 2,360 rows and 500 bot cases. All 24 practice checks passed.

Five scripted frames await a Unity player. Check tile alignment, legibility near the screen edges, both rings and reduced motion. The fixed board omits camera travel. Orbit flecks are sampled with the disk frames, particles use deterministic paths and shading approximates tile opacity. Lightning, the extra tier-three explosion, screen shake and sound remain open.

## Crown Clash ninja attack

Crown commit `e616af0` adds 10, 16 or 22 orbiting stars, a targeting ring, crossing blades and three to seven cuts. Damage lands at 3.193, 3.263 or 3.353 seconds after each target starts. Up to three casts start 450 ms apart. Additional losing hands settle with the third. Reduced motion skips the cast.

Chromium 156 reproduced 24 poses and eight star frames pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-ninja.cjs --check`. The C# checks covered both pauses, orbit radii, convergence, cut timing, extra losers and single scoring. Legacy comparison passed 2,360 rows and 500 bot cases. All 24 arcade practice checks passed and the Unity reference build had 16 warnings and zero errors.

Five scripted captures await a Unity player. Check the hand origin, mirroring, clipping, crossing blades, sliced overlay and motion toggle. This uses the illustrated fallback, estimated seat projection, deterministic scatter and independent clocks. The 3D character, particles, camera and sound are outstanding.

## Crown Clash shark attack

Crown branch `2cce2f7` adds the illustrated shark in three tiers, with one to three fins, a breach, sequential card bites and a dive. Up to three sharks start 450 ms apart. The first bite lands after 3.11 seconds. Each bite pauses for 120 ms and the following speed ramp uses the continuous integral of the legacy curve. Bite marks appear one by one from the approach side. The penalty is still scored once at reveal.

With Playwright and ImageMagick available, run `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-shark.cjs --check`. Chromium 156 reproduced all 96 poses from the legacy illustrated renderer. Tests covered both directions, one through three cards, all tiers, jaw alignment, release timing, overlapping targets and single scoring. All 2,360 row comparisons, 500 bot comparisons and 24 integrated scenario runs passed. Unity reference compilation passed with 16 serialization warnings.

Seven scripted frames use a three-card losing hand. They have not run on a Unity player. Check the mirrored pose, fin visibility, per-card cuts and reduced motion. The articulated 3D shark, detailed water, torn edges, sound and camera effects still need work. Simultaneous attacks use independent clocks, so pauses can differ from the shared web animation clock.

## Crown Clash meteor showers

Crown branch `21222ad` draws the original eight rotating meteor frames over the targeted hands. The tiers launch 13, 20 or 28 small meteors. Tier two adds twin impacts at 1.88 and 1.96 seconds. Other tiers land the final meteor at two seconds. Each of up to three targets starts 450 ms apart. The final hit reveals the cracked overlay. Scores change once on row reveal. Motion off settles immediately.

With Playwright and ImageMagick available, run `CHROMIUM_PATH=/usr/bin/chromium node prototypes/crown-clash/export-meteors.cjs --check`. Decoded meteor pixels matched the legacy WebP and Chromium 156 reproduced the trail sheet. Checks passed for three tiers, overlapping targets, extra losers, flight timing and single penalties. The suite passed 2,360 rows, 500 bot comparisons and 24 integrated runs. Unity reference compilation passed with 16 serialization warnings.

Six scripted player frames check draw counts, including both twin hits and reduced motion. They have not run in Unity. Verify texture import, readability and framing on a native player. Scatter is deterministic. Sparks and rings approximate the web effects. Sound, camera shake and hit pauses remain open.

## The Grand Con briefing and private cards

Grand Con commit `d922c05` adds the public guest portraits and discussion, roster and Medic controls. Each guest can privately check their role before entry and during play. Thieves see their teammate or solo status, Staff see ghost rules and the Medic sees the rescue window and whether it has been used. Practice keeps manual entry.

Tests checked every local seat at 5–12 guests with Medic enabled and disabled, role privacy, the three discussion durations, and continuity into the museum. The legacy comparisons passed 126 cases and 16 repairs, plus 48 matches and 156 meetings. All 24 arcade practice runs passed across 2,529 actions. The Unity reference build produced 16 warnings and zero errors.

The new player check requires a closed private card before capturing the public roster. Check card wrapping, touch and privacy manually in Unity. The synchronized multiplayer opening remains pending.

## The Grand Con verdicts and match history

Grand Con commit `8367764` groups voters by choice in the order each choice first appeared. A removed guest appears with their team. Ties and skips show distinct explanations. The 1.6-second entrance follows the legacy easing curve and settles immediately with motion off. Winners, the complete role list and past ballots use the same guest portraits as the discussion. Each meeting stores its own ballot groups alongside the existing text record.

Tests checked animation endpoints and midpoint, all 2,048 ordered group sizes for a 12-seat ledger, individual voter coverage, timeout skips and role disclosure. The legacy suite passed 500 vote counts and 48 matches with 156 meetings. History navigation checked each saved ballot and portrait mapping.

All 24 integrated practice checks passed across 2,558 actions. The Unity reference build reported 16 warnings and zero errors. Six scripted native captures cover removal, tie, skip, winners, roles and history. The Unity player still needs visual checks for names, animation timing, the largest ledgers, scrolling and touch navigation.

## The Grand Con discussions and voting

Grand Con commit `70317e7` uses all 12 legacy guest portraits in the discussion roster and voting tiles. A scrollable message panel accepts Send or Enter. Naming a suspect preserves typed text. Ghost drafts survive closing and reopening the panel within a phase. Phase and life changes clear the editor. Voting shows public seal status and the local choice until resolution. Holding the private card button shows the local role.

Chromium 156 reproduced the meeting artwork with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/grand-con/export-meeting.cjs --check`. C# tests checked roster identity, ghost status, out-player exclusion, quick messages, draft isolation, sealed choices and timeouts. Legacy comparisons covered 500 vote counts and 48 matches with 156 meetings.

All 24 practice checks passed across 2,545 actions. The Unity reference build reported 16 warnings and zero errors. Scripted player captures cover discussion, ghost chat and voting. Verify portrait visibility, message scrolling, keyboard composition, touch and role concealment on a native player. Practice chat is local. Live group communication remains open.

## The Grand Con cooperative statue panel

Grand Con commit `331a0ff` isolates the handle from unrelated room actions, restores the rook and progress gradient and shows when a partner joins. The slider uses integer percentages. Releasing the handle or leaving the panel ends local input. The last pull expires after 1.5 seconds. The floor now clears the holding label at expiry.

Chromium 156 reproduced the artwork with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/grand-con/export-statue.cjs --check`. The simulation matched all 36 legacy samples. Tests covered the 80% threshold, irregular polling, keyboard and pointer release, leaving and returning, and completing the job with a bot. All 48 matches finished with 156 meetings.

All 24 integrated practice checks passed across 2,557 actions. The Unity reference build reported 16 warnings and no errors. Scripted native captures for a waiting helper and two helpers at half progress check the rook, fill and handle positions. Touch and keyboard interaction and group timing still require native verification.

## The Grand Con puzzle presentation and input

Grand Con commit `8543880` adds the legacy crown artwork, numbered scanner marks, reticle, curved connections, memory progress indicators and rotating gold circuit tracks. The scanner accepts drags that start inside the pad, clamps coordinates during the drag and releases on mouse-up, focus loss or opening the guide. Arrow keys remain available.

Chromium 156 reproduced the sheet pixel for pixel with `CHROMIUM_PATH=/usr/bin/chromium node prototypes/grand-con/export-puzzles.cjs --check`. The C# checks cover all 36 wire routes, scan drag boundaries and replay after a mistake. Legacy comparisons passed 400 puzzles, 4,096 circuit layouts and 48 matches. All 24 integrated practice checks passed across 2,549 actions. The Unity reference build reported 16 warnings and no errors. Local room and launcher tests passed.

The four existing player captures now check pixels for the connected wire, scanned mark, memory pad borders and circuit tracks. Native validation of these checks, pointer behavior, scaling and animation timing remains open. The controls use the Unity table layout.

## The Grand Con movement and knockout feedback

Grand Con commit `aa79689` keeps Inspect within the museum, smooths tracking at the legacy 60 Hz rate and maps taps through the displayed camera. A tap shows a gold ring for 600 ms. A knockout shows a pink arc for 1.2 seconds and text for five seconds. The attacker now sees the same event as in the web game. Witness eligibility is captured at the time of the attack. Reduced motion fixes marker sizes and snaps the camera.

The C# and JavaScript comparison passed 30 event cases across attacker, victim, nearby witness, distant observer and CCTV at six timestamps. Tests covered map edges, pan rate and tap expiry, plus 48 matches, 400 puzzle completions and 4,096 circuit layouts. All 24 integrated practice checks passed across 2,552 actions. The Unity reference build reported 16 warnings and zero errors. The new player capture checks arc and ring pixels by the left wall. Verify touch targeting while moving, reduced motion and readability on an actual player. The floor remains a 2D view and live group timing remains open.

## The Grand Con job list

Grand Con branch `85e4552` keeps personal jobs, statues and stolen display resets in the list after completion. Completed entries are disabled. The selected destination shows Guiding. Each job has a separate identity even when a personal alarm and multiple shared resets occupy the same Vault station. Stable numbered reset actions prevent a late click from starting another puzzle. Thieves receive the cover job explanation on their private card.

C# checks passed for list order, completion states, duplicate locations, selection continuity, late input and private role information. The museum suite passed 48 matches and 156 meetings. All 24 arcade runs verified the selected room and a staged mixed job list without changing the live match. Unity reference compilation passed with 16 serialization warnings. Native pointer input, pagination and text fit remain unverified.

## The Grand Con route guidance

Grand Con branch `b74fb69` adds automatic guidance, manual job and room selection, and a return to automatic mode. Carried exhibits take priority in automatic mode. Otherwise distance determines the nearest unfinished personal or recovery job. Staff fall back to shared statues. Guidance recalculates from the current position when the destination or door state changes. It never starts a walk. Cyan squares preserve the separate movement route.

All 88 guidance paths matched the legacy route function across 11 starting points with each of seven closed doors and with all doors open. Tests covered a shared job completing during selection, arrival boundaries, the delivery override, staff and thief behavior, and motion off. The museum suite passed 48 matches and 156 meetings. All 24 integrated runs selected the Vault, checked the route without movement, then restored automatic mode. Unity reference compilation passed with 16 serialization warnings.

The player check schedules an overview with the picker open. Native pointer input, small-screen labels, animation and route visibility remain unverified.

## The Grand Con exhibits and lighting

Grand Con branch `6cd579b` adds the six room exhibits from the original lot sheet. Inspection uses the web wall positions. The overview moves the pictures below the room titles. Jobs, statues and pickup points have separate badges. A green ring shows where to deliver an exhibit. Motion off stops marker pulses. The light radius now uses the same rule as local sight, with 260 world units normally and 110 for non-thieves during a blackout. Job markers remain above the shading. CCTV stays independent of local lighting.

With Playwright and the legacy lot WebP available, run `CHROMIUM_PATH=/usr/bin/chromium node prototypes/grand-con/export-exhibits.cjs --check`. Chromium 156.0.8078.79 reproduced the exhibit and badge sheet and both light masks. C# checks covered all room assignments, marker states, pulse limits, motion off, both projections, thief sight and restoration. Vision matched the legacy rules across 48 trail samples. The museum suite passed 48 matches and 156 meetings. All 24 integrated scenario runs passed.

The scripted player check includes a Lobby close-up and compares delivery views before and during a blackout. The native brightness and ring checks remain unrun. Verify thumbnail legibility, texture filtering and marker overlap on the player. The detailed 3D environment remains open.

## The Grand Con guest artwork

Grand Con branch `76486c8` adds all 12 legacy 2D museum guests. Each match shuffles looks independently of roles. Local sight and CCTV use the same guest identity and separate visibility checks. Carriers show a bag, the local guest has a gold outline, ghosts use 38% opacity and bodies lie sideways. Walking uses three sampled poses and stops with reduced motion. Inspect shows individual names. The overview keeps other players’ names in the nearby list to limit overlap.

With the legacy guest WebP and Playwright available, run `CHROMIUM_PATH=/usr/bin/chromium node prototypes/grand-con/export-guests.cjs --check`. Chromium 156.0.8078.79 verified 156 distinct sprites and matched the decoded export to the legacy drawing. Checks passed for 12 unique looks, bag visibility, ghost and body state, remote sight isolation, walking and reduced motion. The Grand Con suite passed 48 matches and 156 meetings. The arcade suite passed 24 runs. Unity reference compilation passed with 16 serialization warnings.

The player check adds a staged ghost frame and checks texture loading. Native rendering, marker crowding and touch interaction remain unverified. The sampled walk does not reproduce continuous interpolation. These guests are the legacy museum map illustrations. The shared 3D roster remains unchanged.

## The Grand Con museum floor and camera framing

Grand Con branch `230cdcc` now uses the legacy 2D museum floor for navigation, inspection and all six CCTV screens. Room colors, lights, display cases, pillars, benches, the emergency button and the security wall come from the same static image. Private tasks, paths, closed doors and live people remain simulation overlays. Each camera uses the web crop with 12 units of margin and uniform scale.

With Playwright available, run `CHROMIUM_PATH=/usr/bin/chromium node prototypes/grand-con/export-floor.cjs --check`. Chromium 156.0.8078.79 matched all 1,814,400 decoded pixels against a fresh legacy render. Projection checks covered six room centers and corners. The parity suite passed 48 matches, 156 meetings, 800 bot checks, 500 votes, 400 puzzles and all 4,096 circuit states. The 24 integrated runs checked that simulated CCTV occupants stay separate from the live practice match.

Two additional scripted player frames cover inspection and a simulated CCTV wall. Neither frame has been captured in Unity here. Check texture import, legibility and input alignment on a native player. The 3D museum remains open.

## Crown Clash comet

Crown branch `b7986cd4` adds overlapping flights for up to three losing seats. Each starts 450 ms apart and accelerates for 1.7 seconds. The crater appears after a further 110 ms. The top tier repeats the blast 220 ms later. Scoring happens once on reveal. Motion off settles the board immediately.

Checks passed for all tiers, staggered hits, a fourth loser, single scoring, 2,360 legacy rows, 500 bot evaluations and 24 integrated scenarios. Unity reference compilation passed with 16 serialization warnings. Four player captures are scripted but unrun. Procedural geometry still needs visual comparison against the web art, including trails, debris and framing. Audio and camera effects remain open.

## Crown Clash orbital strike

The saucer enters in 760 ms, scans for one second, then lifts the target cards for 1.1 seconds. The center beam lasts 300 ms and the two extra beams at tiers two and three last 280 ms. Tier three adds two escorts. The third target can take longer than ten seconds to settle. Reduced motion now bypasses the full sequence for every target.

C# checks cover all three tiers, aim and fleet bounds at every seat for two through twelve players, the third target and reduced motion. All 2,360 row comparisons, 500 bot evaluations and 24 integrated scenarios passed. The player check schedules four additional frames for scanning, lifting, impact and reduced motion. Native framing and beam visibility remain unverified. Models and scanning light use procedural geometry. Particle effects, audio and camera motion remain open.

## Crown Clash cannon volleys

One cannon fires from opposite the losing seat at tier one. Higher tiers fire from both sides. The guns roll in for 520 ms and charge for 580 ms. Tier three adds a 340 ms opening volley before the 540 ms final shot. Both hits trigger recoil. The final shot reveals the card damage. A nearby cannon sits higher to give edge seats clearance.

The C# trajectory checks sampled each path at 101 points across all seats at tables of two through twelve. They checked muzzle clearance, arrival position, recoil, the delay between targets and reduced motion. A scripted top-tier deal retained one penalty across both volleys. All 2,360 row comparisons, 500 bot evaluations and 24 integrated runs passed. The player check now schedules five artillery frames. Native alignment, readability and visibility still need review. These procedural models lack the full legacy particle effects, camera motion and audio.

## Crown Clash ice lance

The first lance forms in 760 ms and subsequent ones take 410 ms. Each draws back for 220 ms and accelerates for 350 ms. The target freezes for 860 ms and holds for 145 ms before the shatter triggers recoil and the penalty mark. A shared faceted mesh forms the lance, orbiting shards, glacier peaks and falling fragments. Reduced motion shows the settled cards.

Timing checks cover all three tiers, four losing seats with three animated targets, the shorter repeat charge, delayed damage and reduced motion. The 2,360 row comparisons, 500 bot evaluations and 24 six-game runs passed. The Unity reference build compiled. Four new player samples bring the capture plan to 43 frames. Native checks still need to confirm visibility, card alignment, motion and transitions. The effect uses a procedural 3D glacier and a shorter particle lifetime than the web version. Audio and camera effects remain open.

## Crown Clash hammer

The hammer spins around its grip for 1.05 seconds and accelerates toward the target for 390 ms. The top tier rebounds for 240 ms and falls again for 220 ms. Both hits trigger recoil. The final impact marks the cards and starts the fracture effect. A 320 ms hold and 480 ms retreat precede the next target. The practice score remains independent of animation.

C# checks covered all three tiers, four losers with three animated seats, reduced motion and one penalty during a two-hit reveal. All 2,360 row comparisons and 500 bot evaluations passed. The 24 integrated runs scheduled 39 frames including hammer charge, rebound, crush and reduced motion. The Unity reference build passed. A native player still needs to check model framing, contact, visible fractures and transitions. The prototype uses a procedural hammer and shorter fracture fade. Legacy electrical effects, sound and camera motion remain open.

## Crown Clash sword volley

The Swords style now summons five, seven or nine blades, releases them from the center outward and follows with a larger sword. Recoil and the card mark start at the finishing hit. Up to three targets receive consecutive volleys. Other losers retain their full penalties and receive their marks at the final hit. Reduced motion skips the animation and displays settled results.

The C# checks cover three tiers with four losers, staggered arrival, impact at 1.74 seconds, recovery and a 2.72-second interval between targets. They also sample reduced motion every 10 ms through 8.4 seconds. The existing 2,360 row and 500 bot comparisons passed. Across 24 six-game runs the check constructed the isolated tier-three fixture and scheduled all 35 captures. The Unity reference build passed. The player still needs to verify actual visible blade counts, alignment, legibility and the reduced-motion frame. The legacy wing effects, audio, other attack themes and tie clashes remain open.

## Crown Clash calls and row reveals

The practice call grid fits all eleven opponents and Skip on one page. It shows only the local predictions. Each revealed row displays the cards, joker substitutions, calls, leaders and penalties. Cards turn over at 90 ms intervals with a 700 ms cap on the stagger. Up to three losing seats receive animated strikes. All losses still count. Reduced motion shows the settled board immediately.

The C# suite checked 2,360 rows and 500 bot evaluations, including 310 rows with jokers. It covered the 18 style selections and repeated deals, plus seat counts from two to twelve. The shared player check now selects an opponent, checks the public prediction and requests captures of calls and the reveal. The 34 overlay and glow PNGs match the legacy files byte for byte. Shark bites use a procedural edge. All 18 styles now have individual strikes. Themed figures, damage masks and native visual verification remain open.

## Gallery public claims

The discussion board shows each player’s public opinion and text in publication order. Choosing an opinion preserves the draft. Sharing or updating requires text and resets the editor on success. A rejected edit preserves both the draft and the published claim. Discussion can end without a claim. Voting keeps the board readable and closes editing.

The 180 guided matches covered unpublished selections, normalized text, updates in place and quoted clues. The 36 timed matches covered the 180-character limit, blank submissions and edits at 1,999 and 2,000 ms. Bot replay matched 5,337 claims. The 24 integrated runs covered publishing and skipping claims at 12 seats. The reference build, local rooms, shared collection and six launch checks passed. Two new capture points cover the board and a pending ballot. Native screenshots, multiline entry and touch scrolling remain unverified.

## Gallery ballot confirmation

Players can switch between REAL and FAKE before confirming. The roster displays who has voted. The saved choice is available on the private card until the verdict. Unconfirmed choices expire as missed votes. Guided claim edits clear the pending choice.

The parity suite exercised changes of mind across 641 guided lots and deadline handling across 138 timed lots, including 78 missed player votes. The integrated scenario changed the opening choice at a 12-seat table and confirmed subsequent votes across 24 runs. The Unity reference build, six launch paths, avatar checks and local room tests passed. Verify ballot layout, input and vote visibility in a native player.

## Gallery private actions

In practice, the rotating forger previews a replacement on the private card. Players can change targets before confirming. A private check reveals one other player’s original clue and keeps the current claim draft intact. The clock continues while the card is open.

Across 180 guided matches the tests exercised one check per match and compared forgery previews with the delivered clues. The 36 timed matches covered sealed choices and forger eligibility. A separate 12-seat test verified that a pending choice survived polling and that confirmation at expiry spent no check. All 24 arcade scenarios exercised private checks through the local controller. Unity still needs a hands-on check for scrolling, visibility, target selection and card closure on phase changes.

## Gallery results and case files

Each settled lot preserves the explanation, vote groups, changed clue, original documents and claims independently of later rounds. Verdict, Votes and True clues share the same archived record. Standings reveal the Truth Team and Lie Team, highlight winning seats, clear the private dossier and allow pace changes before replay.

The C# tests checked 180 guided matches against the legacy rules across 641 lots, including 53 ties. They compared team assignments and winners, verified that earlier records remained unchanged and checked the archived claims against the claims at settlement. All 138 timed lots in 36 matches matched the legacy ballots, including 78 missed human votes. The integrated scenario reached 12-seat standings and reopened the first lot in 24 runs. The optional Unity check now requests a standings capture. The layout, tabs and scrolling still need native verification.

## The Grand Con results

The finale shows the winning team, including eliminated teammates, and refreshes the final job count. Players can reveal every role, browse previous meetings and replay. The standalone museum module uses its own copy of the Gallery trophy texture. Its decoded 640 × 640 RGBA pixels matched the original web trophy.

The legacy rules and C# agreed on winning seats, reasons, roles and final job counts in 48 seeded matches. Thieves took control in 42, staff completed the museum in four and caught every thief in two. These runs exercise all three endings and do not measure balance. Tests traversed 156 meeting records and checked that replay cleared the reveal. The Unity reference build passed with 16 warnings. Native trophy loading, scrolling and full-roster legibility still need player checks.

## The Grand Con meeting votes

Practice now allows the host to open voting after ten seconds of discussion. A player can change their choice until they seal it. During the 25-second vote, other seats show only whether they have voted. The eight-second verdict groups voters by choice and distinguishes ties from a winning Skip. The meeting report stays visible even when older messages scroll out of the chat history.

The rules agreed with the legacy game on the outcome and reason for 500 tallies. All eight table sizes passed a timeout comparison in which an unsealed choice counted as Skip. Checks also covered changing a selection, locking it, hiding choices until reveal, excluding ghosts and clearing the editor. The C# harness finished 48 matches with 156 meetings. Local bots seal after 650 ms. The pace of individual network votes, native layout and touch targets remain unverified.

## The Grand Con puzzle panels

In native practice and museum jobs, players can connect six wire pairs in any order, replay seven memory flashes, drag a scanner over five marks or use the arrow keys, and rotate a two-row circuit. Incorrect wire matches retain prior connections. The memory sequence uses 400 ms flashes at 600 ms intervals. Watch again clears input without extending the deadline.

The .NET test exercised 400 timed attempts and checked the resulting answers against the legacy validator, including actual scanner hit coordinates. All 4,096 circuit states matched. Sixteen repair scenarios and 48 seeded matches passed. The integrated scenario visited each puzzle in 24 runs. The optional player check requests four additional frames for visual review. It has not run here. Native pointer capture, keyboard response, flash cadence and presentation still need verification. The player submits solved tasks automatically after calibration. Native submission timing remains unverified.

## The Grand Con nearby actions

The E key and the highlighted map button use the displayed action. A nearby report takes priority over a job or attack. R remains dedicated to reports. Carrying an exhibit hides personal job actions until delivery while recovery work remains available. The practice guide explains that E can trigger an attack.

The tests compared 240 approaches for pickups, reports, knockouts and CCTV against the web interaction distances and the legacy server rules. They cover both sides of the 40-unit remaining walk threshold. Additional C# checks covered turns, carrying restrictions and action priority. The museum suite finished 48 seeded matches with 145 meetings. Player input timing, touch targets and network latency remain unverified.

## The Grand Con floor plan

Inspect centers the map on the player for a closer look at fading footprints. Full map restores the museum overview. Both views accept walking destinations and show personal jobs, unfinished statues, recovery work and delivery targets.

The C# and legacy rules agreed in 48 knockout scenarios covering ghost visibility, distance, blackouts and the 18-second cutoff. The tests also compared the four print positions and opacity against the legacy drawing formula, checked marker removal after delivery and mapped 22 locations back to world coordinates at both scales. The 48 seeded matches and 24 integrated practice runs passed. Unity reference compilation passed with 16 warnings. Marker overlap, font support and physical taps still need player checks.

## The Grand Con surveillance

The Security wall now displays six room plans with live positions, names, carried exhibits and a 25-second countdown. The local map and report and rescue actions use direct sight. A witness must see both participants in person or both on CCTV. Moving ends the feed.

Five snapshots matched the legacy rules for nearby players, camera occupants, carried items, hidden bodies and the 25-second expiry and 33-second cooldown boundaries. C# checks covered movement cancellation, remote testimony, mixed sight lines and remote body actions. The museum suite completed 48 seeded matches and 147 meetings. The integrated suite passed 24 practice runs and compiled against Unity references. Native readability at full occupancy, touch input and scene fidelity remain open.

## Last Train sequential targeting

The six-seat game now shares evidence ranking with Shared night. An Inspector checks fresh cabins first, stores the readings and can announce the current result. A Medic uses an available heal for an attack and reserves poison for evidence. Whispers still arrive privately and no longer override bot ballots.

The Last Train test harness compared 800 scripted decisions with the legacy bot using matching private reports, public claims and random choices. These covered 200 attack targets, 200 checks, 200 votes and 200 medicine decisions (107 heals, 19 poison choices and 74 passes). All eight whisper words were included. The tests also check that private evidence resets on a new journey. These comparisons do not cover every conversation or complete journey with identical randomness.

## Last Train corridor scouting

Local scouts now use the web game's seat stagger, alternating directions, 1.25-second movement stages and return time. Aisle sightings show movement direction and preserve stranger anonymity. Saboteurs see allied positions on their private card.

The C# traces matched 1,692 snapshots and 2,189 visible figures against the legacy bot tick and corridor view at 250 ms intervals. Fixtures covered five, eight and twelve seats, normal and quick schedules, the first two nights, hidden observers and cabin interiors. The harness isolates scouting from role powers and samples the full schedule even beyond quick expiry. Separate checks cover ally identification and visibility from home. Irregular server ticks, action visits, receiver logs and native visuals still need comparison.

## Last Train shared-night targeting

The private card shows pending and submitted team choices. A human proposal takes priority over bot votes. Walking allies retain their destination on a target change but can cancel before submitting. The C# harness matched 648 attack decisions against the web bot across 108 direct choices, 285 waiting, 66 walking and 189 committed cases. Tests inject proposals and simulated patrol times, including a scout selection without physical navigation. Separate assertions check privacy, power preservation, arrival and Full Moon expiry. Guided early settlement still resolves planned moves on a simplified schedule.

Each seat remembers its own Inspector readings. Public accusations from this round and the previous round can affect targeting. The Inspector can announce a current check unless silenced. Medic bots prioritize a heal and require evidence before poisoning. Speaker bots use their remaining double vote on a valid choice.

The Last Train parity harness compared 400 ballots including 86 doubled votes, 705 night choices and 80 Medic decisions with the legacy bot using matched views and random choices. Tests cover cleared suspects, allied seats, restricted ballots, other seats’ private reports, stale claims, silence and match reset. These are selected decisions. Live room timing and dialogue for other roles still need comparison. The sequential game uses separate bot logic.

## Museum outages and repairs

Door and power puzzles keep the original outage deadline and repair point. A stale completion cannot clear a later outage. Public status shows the outage duration remaining and the thief’s private card shows the shared cooldown. Repairs leave the job count unchanged.

Sixteen comparisons with the legacy rules covered both sides of all seven doors and two power failures. The tests checked player repositioning, repair coordinates, outage and cooldown deadlines, rejection one millisecond early and completion at the minimum puzzle time. C# checks also exercised expiry, a delayed finish after a new sabotage and cooldown privacy. Live players, network delays and native presentation remain unverified.

## Museum statue handles and shared jobs

Select a statue and hold the handle at 80% or higher, or hold Space or Right Arrow. The local simulation follows a 550 ms schedule and skips missed samples. Two active helpers move the statue over six seconds. One preserves progress and zero resets it. Helpers expire 1.5 seconds after their last pull. A meeting closes the handle and cancels puzzles. A reset job closes if another player finishes it first.

The C# simulation matched 36 legacy hold and progress samples across both statues, including ghost staff, eliminated thieves, the distance limit, staggered joins, expiry and the one-second progress cap. Separate C# checks cover 79% and 80% input, release, meetings and a contested display reset. All 48 simulated matches completed with 147 meetings. The slider, Space key, touch release and real group timing still need Unity player checks.

## Museum routes and puzzle timing

Staff bots check the final 40 units along the route when starting a job, keep walking through crate pickup and can redirect within six units of the destination. An invalid puzzle sends the bot back to the station. Both the player and bots can finish at exactly 90 seconds. Later attempts expire.

The harness matched 2,973 samples across 96 station routes and 30 crate deliveries against the legacy heist bot and rules. It compares position, puzzle state, carrying and completion with the same assigned job and clock. Coverage includes all four puzzle types, the Gallery-to-Lobby turn, exact expiry and one millisecond past expiry. C# checks also cover reopening stale puzzles and the six-unit threshold. All 48 simulated matches completed with 150 meetings. The route fixtures isolate one worker and exclude competing jobs, sabotage, live networking and native input. Unity reference compilation is a build check only.

## Museum bot perception and meetings

Thieves now choose victims from visible players. Staff no longer share a private suspect list. Each bot gives its own account and casts a ballot from its own memory. The bot loop checks for fresh rescues, reports, cautious pursuit in crowds, theft and sabotage before continuing a persistent job plan. Job completion uses each puzzle’s minimum time plus 700 ms.

Across 800 meeting scenarios, the C# statements, votes and random choices matched the legacy heist bot with equivalent meeting views. Targeted C# checks cover unseen players, witnesses, pursuit, knockouts, rescues and the 650 ms action interval. The 48 match simulations completed. Bot jobs use timed completion and the human player solves the puzzles interactively. Native rendering and real multiplayer remain unverified.

## Gallery bot comparisons

House bots can privately audit an original document once per match when claims conflict. The result influences only that bot’s current lot. A quoted clue takes precedence over the published stance, including after edits. The comparison replays C# choices with the original bot and game views over 180 guided and 36 timed matches. The replay matched 5,337 bot claims, 5,161 cast ballots, 176 missed bot ballots and 647 bot forgeries. Checks covered 989 private audits and 1,884 later lots for seats that had already spent their audit.

Timed practice schedules each bot 1,000–2,799 ms after a phase starts. Each poll processes eligible seats in order. Later polls can trigger a private audit after new claims or edits. The player's ballot locks on confirmation and the verdict waits for the full table or deadline. Missed seats still count toward the majority. The comparison injects the same delays and random choices into the web bot and checks claim order, edits, audit targets and vote locks. Guided practice retains immediate turns and two discussion passes. Actual network and device polling cadence remain unverified. Reproduce from `prototypes/gallery` with the parity commands below.

## Hidden Alliance turn controls

Bridge commit `dd67724` uses shared hook `b8122b8` after the private card guard. Bidders select a legal number and suit, see their target and confirm or pass. The partner grid shows all 52 cards in descending rank order and underlines the player's own cards. Calling one previews solo play. Legal plays support a second tap or the Play button. A draft lasts for one turn and survives timer updates.

Tests checked each auction threshold, retention and clearing of the selected suit, every partner card, illegal taps and second-tap dispatch. The legacy comparison matched 5,539 moves across 120 deals. All 24 arcade runs passed across 2,684 actions. The Unity reference build had 16 warnings and zero errors.

The player script now selects 7NT, previews a solo call and selects a lead, polling between each selection and confirmation. These are model checks. Verify actual finger input, disabled suits, the own-card underline and control sizing on a native player.

## Hidden Alliance auction and public scores

Bridge commit `a882b25` shows the last four auction rows, marks the dealer and current bidder, and keeps the closing bids visible while the declarer calls a card. The private view retains the full auction. Each seat shows its score and individual trick count during play. The final trick uses the pre-award scores until results appear. Shared commit `de3268f` keeps the trick visible after the last card leaves the local hand.

All four dealer positions passed the ascending auction test through 7NT. The clock suite covered 60 deals, 208 collections and 589 views with a hidden partner. The legacy comparison matched 5,539 moves in 120 deals. All 24 six-game runs passed across 2,627 actions. Unity reference compilation reported 16 warnings and no errors.

The native scenario now closes a 7NT auction, calls a card from the declarer's own hand and checks the opening lead. Check the new captures, final trick animation, long auctions and touch targets in a Unity player. The full auction remains text in the private view.

## Hidden Alliance bot comparisons

The C# test records the bot’s random choices and replays them through the legacy bot for each turn. The initial comparison caught different random consumption on hidden partner discards. Forced plays now take no random draw. A declarer holding every ace and king calls the first highest missing card in deck order. The comparison matched 924 bids, 119 partner calls and 4,496 plays, including 814 forced plays, plus three constructed calling hands. The harness sometimes takes a different legal move after comparison to exercise all-pass, maximum bid and self-partner deals. Shuffle distributions remain untested.

## Fitting room motion

The shared preview converts Idle, Walk and Celebrate from each character’s local web model and motion code. Each rig uses the original joint axes for nonuniform scaling, including blinks. A preview loads only the chosen character’s clips and resets unused joints on a motion change. Motion off displays a still pose. The table animations remain separate.

The export check reproduced all 138 clips and compared reconstructed world transforms with the web mixer at 17 times per clip. The largest absolute matrix element error was below 0.000085 across the sampled frames, which included 19,652 animated joint samples. C# tests checked all 1,156 tracks, including node indices, key times, interpolation windows and quaternion lengths. These are data and math checks. Native pose playback, clothing deformation and framing still require Unity player evidence.

## Fitting room

Both practice menus support direct selection by name and previous or next browsing for 46 models. Drag to turn the Unity rig. Compare outfits shows the original and dressed portraits with the legacy close-up crop for 20 free and six shop characters. The other 20 characters have no legacy comparison pair. Only free selections can be equipped.

Run `node prototypes/shared-unity/export-fitting.cjs --check` with ImageMagick convert available. The export matched all 26 outfit names and all decoded RGBA pixels in 52 source portraits. C# and desktop tests checked the roster controls and free selection restrictions. Projection checks cover the 1.6-unit standing height on 1,000 inset displays. Native image loading, gesture input, motion clips, accessory bounds and actual player framing still need verification.

## Local character selection

The C# and desktop practice menus now carry the selected free character into Crown Clash and Last Train on the local socket. Both guests can choose the same model. Bots use available free alternatives for conflicting models. Leaving a room keeps the offline selection for that session. Paid items remain preview only.

The shared collection check covered 46 previews and the outgoing selection. The isolated room test covered 40 host and guest pairings across both titles, including duplicate choices, plus malformed and restricted selections. The C# socket harness checked both perspectives at join and start and verified the character on return. The six-game practice harness exercised all 20 free characters at full tables. Native rendering, accessories, saved inventory and network accounts remain open.

## Standalone local room client

The optional C# client enters Crown Clash and Last Train through the launcher's temporary Unix socket. Each seat has its own connection. Only the local service holds room tokens. The existing JS launcher mode and offline practice remain available. Four successful runs of `bash prototypes/arcade/native-rooms-test.sh` covered two C# seats, host controls, Crown hand separation, swap and unlock, Unicode chat and draft retention, six-seat Train briefing, menu return, equipment retention and missing socket recovery. The transport compiled against .NET Standard 2.1 and the integrated code compiled against Unity references.

The headless harness uses .NET JSON serialization. Test Unity JsonUtility, Mono socket support, focus, full rounds, disconnects and touch on the target player. A closed connection loses its seat. The local service still needs Node. This does not establish mobile support, online matchmaking or native acceptance.

## Practice guides

The six guides show only public instructions. Rules and F1 open a panel over native practice. Opening it clears buffered museum movement and blocks action shortcuts while timed rounds continue. Privacy cover closes the panel. Shared tests check the page structure and unknown routes. The integrated test opens each registered module and checks its displayed game, including the separate museum puzzle launcher. Native checks still needed include touch and F1, private card exclusion, focus loss, timed progression, claim editing and returning to an active puzzle.

## Card presentation

Crown Clash now separates the seven slots into four scoring rows. Hidden Alliance uses the same rank and suit art for hand and trick cards. Last Laugh keeps opponent draws concealed and reserves room for Shuffle during the opening deal. Shared checks cover both deck encodings, all 52 faces plus Joker, five distinct symmetric masks, 1–14 card spacing and Crown row breaks. These tests check data and geometry. In Unity, inspect actual letter sizes, mark contrast, selected and disabled states, deal motion and touch accuracy on small screens.

## Practice checks

Crown Clash desktop rooms now expose host settings, hand unlock, editable private calls, shared predictions after the window, individual and table reveals, chat, reactions, standings and ready votes. Twelve two-client socket runs covered two scored deals each, including a host redeal, shared readiness, penalty acknowledgement and matching totals. These are local protocol tests using simulated time. Unity presentation, reconnection and a standalone multiplayer client remain open.


Last Train local rooms now expose 18 reactions, public suspicion totals, private pin choices and quests, plus final results, ballots, nights and session standings. Fifteen repeated two-client journeys passed with tests for reaction expiry and the summary screens. Additional rule checks covered fog, night restrictions, ghost pin eligibility, voter privacy and doubled ballots. Offline C# checks verified the 120, 280 and 500 Unicode character boundaries and kept personal pins off the public view. Native legibility and input checks remain open.


Last Train desktop rooms now connect the Unity climbing and listening activities to the room’s seed, flip results and role reports. Eight repeated local test runs passed. Simulated challenge completions checked 15 and 25 tap thresholds, sharpening, the 12-second minimum before a reveal and private role delivery. The C# harness verified that polling retains the same climb and balance progress and that changing attempts resets both. The local prototype trusts the player for physical completion. These checks do not establish a real Unity summit, native controls or network security.


Last Train desktop rooms now show role-specific night controls, private reports, ghost guesses and one-word whispers. Twelve repeated local test runs passed. Synthetic seats using the original rules checked all five special Saboteur powers after committing an attack, door marking, spent powers, rotating targets, power cuts, medicine, receiver searches and clue formatting. Both ghost teams exercised undo, unique targets, locking and whisper isolation. These rule checks complement the two-client socket journeys. They do not demonstrate Unity input or visual parity.


Last Train local rooms accept private letters, discussion messages, night team chat and last words. Three separate Node clients checked recipient isolation, read status and returning to the menu. Input checks rejected stale editors, invalid indexes, unpaired surrogates and oversized letters. In 15 additional two-seat simulations, discussion text reached the other seat in all 15 runs. Eligible roles and eliminations exercised team chat in 11 runs and last words in 10. C# checks covered retaining drafts across polls and clearing them on recipient changes. Native keyboard, focus, scroll and private-card presentation still need device checks.


The Last Train desktop room adapter now shows all 12 travellers. Ten repeated two-client socket runs exercised lobby expansion, role settings, timed speech settings, host pause and resume, and a six-seat journey through the vote and finish. The adapter exposes dawn time zones, a 7 × 4 lounge grid, punch targets and Speaker double votes. Deterministic checks against the existing floor rules verified knockback, rejection of a delayed move, a fresh move after impact, private ID filtering and read-only floor controls for spectators. Actual Unity input, continuous movement, visual parity and a standalone network client remain open. The socket tests use the local service and simulated time.


All 20 free characters passed offline selection, full-size seating and return to the menu in each of the six C# games, including both Last Train modes. The desktop prototype also passed 120 character and table launches. Selecting a bot’s character moves the displaced default to that bot. Shop items remain preview-only. These checks cover local practice, with account equipment and native rendering still open.

The shared collection test also exercises focus and pause in both orders, manual reveal and 1,000 randomized inset viewports for camera and seat alignment. These are state and geometry checks only. Device safe areas, physical taps, background snapshots and small-screen legibility need native checks.

The integrated .NET scenario passed 24 six-game runs including offline registration, character selection, shop restrictions, gameplay actions and returns. The opt-in Unity player check now adds 16 fitting room frames, four puzzle panels and Gallery standings to the seven launcher and game captures. The .NET tests verified 28 distinct capture names per run, matching selected characters and access restrictions. Synthetic samples checked rejection of low noise and single-pixel changes. The Unity reference build passed with 16 serialization warnings. Pixel differences can flag a frozen walk or zoom but cannot establish animation fidelity. No native run or visual sign-off is recorded here. See README.md for both commands.

Run `dotnet run --project prototypes/shared-unity/Tests/Collection.csproj` and `node prototypes/shared-unity/export-collection.cjs --check` to check the offline menu. All 46 previews, free character selection, restricted item checks and session reset passed. No purchases or account changes are supported.

Each game has a Tests/Parity.csproj harness. Run the commands below in each game folder. The checks cover different parts of each game.

- Crown Clash checks 2,360 scoring rows against web rules, including two-joker hands, 500 bot evaluations and 88 table configurations. The same rows check champion selection and attack tiers. Another 50 consecutive practice deals compare cumulative wins, penalties, lost rows, prediction totals, titles and streaks with the web tally. Clock checks cover all six arrangement and prediction settings, partially submitted calls, edits, early close, duplicate polling and downsizing the table. Bot readiness uses simulated 6–14 second delays. Local practice includes a manual reveal shortcut after all four calls. There is no network grace period or account reward. The shared stage directs sword strikes from row leaders and scales impact rays by tier. The themed creature roster, camera work, sound and native visual checks remain open.
- Hidden Alliance checks legal plays, team disclosure, timeout choices and scoring over 120 deals. A separate injected-clock test ran 60 deals at shuffled seats, including 208 trick collection windows and 589 hidden-partner views. It checks the original hands, winning trick, visible cards, private team totals, repeated score reads and shared placements. The Unity renderer compiled against reference assemblies. Animation, pacing and input still need device checks.
- Last Train compares winners and ballots across 420 journeys, including 226 runoffs and 17 doubled votes. Focused tests compare 25 Steward cases, Medic inheritance and eight whisper words to web rules. Sequential practice uses one Saboteur and simplified discussion text. Shared practice finished another 441 simulated journeys over 1,355 nights across all 19 roles. The web rules checked loadouts, attack choices, sleeping and blocked actions, recorded walks, reports, eliminations, winner state and both kinds of ghost guesses. When random attack tie-breaks diverged, the test checked both candidates against the top count and fixed the winner for the downstream comparison. Shared practice can advance on timers or user action and uses simplified bots. The listening tests cover navigation within the 15-place cabin, timed searches and door travel, two bonus flips, the eight-second balance target, anonymous walker reports and reset. Local clues use planned shortest paths. The corridor test compares door positions, hiding and remaining patrol time with the legacy rules across exit and re-entry. C# checks cover the 200 ms movement limit, stale clicks at 15 seconds, empty cabin evidence, planted bombs, locked attacks, scouting and Steward visits. Bots walk on a simplified schedule and do not react to concealment. Another 80 event-enabled C# journeys reached the finale and encountered all nine events. Tests compare the default speaking and ballot timers, reaction list and cooldown, fog and quiet restrictions and letter cleanup with the legacy rules. Injected clocks check attack, speech and vote expiry. Tests also cover sealed results, private luggage clues, snack credits and the power cut. Practice uses a single discussion turn, a local outbox with no bot replies, a 500 UTF-16 unit letter limit and temporary coin balances. Social and wallet parity and native visual checks remain open.
- Last Train completed 32 additional headless journeys driven only by standard and quick timer expiry. The legacy rules checked both phase schedules, receiver search carryover, private receiver activation, last words, pins and text speeches across 24 combinations of speaking time, event and pace. Focused C# checks cover stale clicks, a pending attack, search cutoffs and silencing. Timed practice starts at boarding and allows early advance. A late poll advances a single phase. Bots still speak together and use simplified suspicions. Live rooms, speech audio, phone typing and on-device timing remain unverified.
- Ghost Climb compared 14 seeded course layouts and position and velocity samples on every route block with the legacy web simulator. C# checks exercise four checkpoint recoveries per seed, the summit requirement, the 12-second reveal minimum, repeat exclusions, private reports, whisper forfeiture and delivery, and correct and incorrect ballot predictions. The draws use local seeds. The web comparison checks independent block traces rather than continuous human play. The Unity camera, touch controls, theme art and full journeys through the course need device review. Shared bots do not act on whispers. The climb has no audio yet.
- Gallery checks grading, tampering and votes over 180 guided matches. Another 36 timed matches covered all seat counts and discussion settings over 138 lots, including 78 missed player votes. Tests compare stage deadlines, vote grading and the eight atlas tile mappings to the legacy implementation. Focused checks cover the two-second edit limit, one extension per lot, sealed clues, history privacy and Unicode claim length. The lobby scene, lot sheet and trophy PNGs matched every decoded source pixel. The resource loader, verdict animation and on-device layout still need a Unity player check. Practice uses the shared avatar roster. Run `node prototypes/gallery/export-cases.cjs --check` from the repository root to check the eight cases.
- The Grand Con checks all 4096 circuit configurations and 400 timed puzzle attempts. The C# match harness finished 48 seeded matches with 156 meetings. It compared 176 paths, 500 ballots and 108 win scenarios to web rules. Interaction checks cover exact floor targets, diagonal speed, stopping, exhibit and closed door collisions, nearby job selection, puzzle completion, transport, rescues, witness voting, unique seats, the medic toggle, discussion timers, Unicode message limits, rate limiting, ghost privacy and clearing history on replay. Run `node prototypes/grand-con/export-world.cjs --check` for geometry drift. Bots use simplified destination and witness choices and simulated job durations. These results do not establish multiplayer or visual parity.
- Last Laugh checks draw and placement traces as described below.

## Reproduction

From the repository root with .NET 8 and Node installed, use Bash with pipefail. The Last Laugh C# harness exercises 80 practice sessions and sends 240 fixed-seed match traces to the legacy JS rules for comparison. It uses a stand-in for Unity's registration and view contract. The tests do not run Unity.

```sh
set -eo pipefail
cd prototypes/last-laugh
dotnet build Tests/Parity.csproj
dotnet Tests/bin/Debug/net8.0/Parity.dll | node Tests/compare.cjs
```

The expanded C# parity run matched 16,117 draws across 240 games. The legacy JS launcher test still covers 3–6 seats. Runtime sources compiled against Unity reference assemblies with 16 existing serialization field warnings. See README.md for integrated regression checks. Native compilation in Unity, visuals, input on devices and network interoperability remain unverified. The legacy JS client and production services remain unchanged.

## Next work

Continue Last Laugh, Hidden Alliance, Crown Clash, Last Train and shared flows. Keep Gallery and The Grand Con paused. Run the functional check when a licensed Unity environment is available. Require functional, visual and native evidence for every original title and shared flow before any performance handoff.
Crown Clash matched 2,360 rows and 500 bot evaluations. Hidden Alliance matched 5,539 legal action sets and bot decisions over 120 deals. Use the same test commands as Last Laugh in crown-clash and bridge.
