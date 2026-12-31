# Six-game migration progress

No game has native player sign-off yet. Offline checks cover rules and menu routing. Keep the web client available and the Mac performance queue closed.

| Area | Implemented and checked in source | Remaining work |
|---|---|---|
| Last Laugh | C# practice for 3–10 seats, opponent seating, the last 60 draw records, manual reordering, shuffle, locked hands, edge-biased bots, 20/40/60 second turns, timed bot draws, pair removal, placements, rematch and loss counts. Both standalone and arcade route to the native module. Covered draw choices, tap-to-move hand, staggered dealing, face-down handoff and rank-only pair reveal are implemented with reduced motion. | Unity visual and interaction checks, full table presentation and owner-authorized rooms |
| Crown Clash | C# 2–12 seat practice with arrangement, calls, wildcards, reveals, standings and replay plus isolated guest room tests through predictions, reveals and redeal | Unity player checks, multiplayer recovery, timers, attacks and stage parity |
| Last Train | C# shared night practice with 19 roles for 5–12 seats, standard and quick clocks, nine optional events, pins, text speeches, last words, practice letters and reactions, timed corridor visits, receiver searches, coin and balance activities, sequential practice with 14 roles, ghost guesses, seeded 3D climbing, role reveals, whispers, ballot predictions, a journey log and local guest room journey tests | Bot parity, native room client, complete role and event coverage, cabin and corridor scenes, lounge, ghost presentation and voice |
| Hidden Alliance | C# bidding, calls, tricks and boards | Unity player checks, complete modes, visuals and owner-authorized rooms |
| The Grand Con | C# 5–12 seat playtest with movement, four integrated puzzles, transport, statues, theft, rescues, sabotage, meetings and replay | Bot strategy, live chat, detailed museum scenes, direct controls, real group tests and owner-authorized rooms |
| Gallery | C# practice for 4–12 seats with eight original cases, rotating forgers, editable claims, audits, team votes and case files | Unity player checks, collection art, reveal sequences and owner-authorized rooms |
| Shared | 46 converted avatars, prototype stages, private views, offline practice menu, native practice routing, desktop menu, character selector, shop previews, local room service | Standalone room clients, legacy UI and animation parity, avatar equipment, accessibility, audio, help, languages, touch and mobile builds, guest/account access, inventory, progression, friends, invites, shops and room services |

## Practice checks

The shared collection test also exercises focus and pause in both orders, manual reveal and 1,000 randomized inset viewports for camera and seat alignment. These are state and geometry checks only. Device safe areas, physical taps, background snapshots and small-screen legibility need native checks.

The integrated .NET scenario passed 24 six-game runs including offline registration, character selection, shop restrictions, gameplay actions and returns. The same scenario has an opt-in Unity player check with seven frame captures. No native run or visual sign-off is recorded here. See README.md for both commands.

Run `dotnet run --project prototypes/shared-unity/Tests/Collection.csproj` and `node prototypes/shared-unity/export-collection.cjs --check` to check the offline menu. All 46 previews, free character selection, restricted item checks and session reset passed. No purchases or account changes are supported.

Each game has a Tests/Parity.csproj harness. Run the commands below in each game folder. The checks cover different parts of each game.

- Crown Clash checks 2,360 scoring rows against web rules, including two-joker hands, 500 bot evaluations and 88 table configurations. Open Settings to change seats, jokers or penalty multipliers before redealing.
- Hidden Alliance checks legal plays, team disclosure and scoring over 120 deals.
- Last Train compares winners and ballots across 420 journeys, including 205 runoffs and 13 doubled votes. Focused tests compare 25 Steward cases, Medic inheritance and eight whisper words to web rules. Sequential practice uses one Saboteur and simplified bot choices. Shared practice finished another 441 simulated journeys over 1,341 nights across all 19 roles. The web rules checked loadouts, attack choices, sleeping and blocked actions, recorded walks, reports, eliminations, winner state and both kinds of ghost guesses. When random attack tie-breaks diverged, the test checked both candidates against the top count and fixed the winner for the downstream comparison. Shared practice can advance on timers or user action and uses simplified bots. The listening tests cover navigation within the 15-place cabin, timed searches and door travel, two bonus flips, the eight-second balance target, anonymous walker reports and reset. Local clues use planned shortest paths. The corridor test compares door positions, hiding and remaining patrol time with the legacy rules across exit and re-entry. C# checks cover the 200 ms movement limit, stale clicks at 15 seconds, empty cabin evidence, planted bombs, locked attacks, scouting and Steward visits. Bots walk on a simplified schedule and do not react to concealment. Another 80 event-enabled C# journeys reached the finale and encountered all nine events. Tests compare the default speaking and ballot timers, reaction list and cooldown, fog and quiet restrictions and letter cleanup with the legacy rules. Injected clocks check attack, speech and vote expiry. Tests also cover sealed results, private luggage clues, snack credits and the power cut. Practice uses a single discussion turn, a local outbox with no bot replies, a 500 UTF-16 unit letter limit and temporary coin balances. Social and wallet parity and native visual checks remain open.
- Last Train completed 32 additional headless journeys driven only by standard and quick timer expiry. The legacy rules checked both phase schedules, receiver search carryover, private receiver activation, last words, pins and text speeches across 24 combinations of speaking time, event and pace. Focused C# checks cover stale clicks, a pending attack, search cutoffs and silencing. Timed practice starts at boarding and allows early advance. A late poll advances a single phase. Bots still speak together and use simplified suspicions. Live rooms, speech audio, phone typing and on-device timing remain unverified.
- Ghost Climb compared 14 seeded course layouts and position and velocity samples on every route block with the legacy web simulator. C# checks exercise four checkpoint recoveries per seed, the summit requirement, the 12-second reveal minimum, repeat exclusions, private reports, whisper forfeiture and delivery, and correct and incorrect ballot predictions. The draws use local seeds. The web comparison checks independent block traces rather than continuous human play. The Unity camera, touch controls, theme art and full journeys through the course need device review. Shared bots do not act on whispers. The climb has no audio yet.
- Gallery checks grading, tampering and votes over 180 matches. Run `node prototypes/gallery/export-cases.cjs --check` from the repository root to check the eight cases.
- The Grand Con checks all 4096 circuit configurations and 400 timed puzzle attempts. The C# match harness finished 48 seeded matches with 108 meetings. It compared 176 paths, 500 ballots and 108 win scenarios to web rules. Interaction checks include puzzle completion, transport, rescues, witness voting and ghost privacy. Run `node prototypes/grand-con/export-world.cjs --check` for geometry drift. Bots use simplified destination and witness choices and simulated job durations. These results do not establish multiplayer or visual parity.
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

Extend Last Train with room flows and run the functional player check when a licensed Unity environment is available. Gallery practice passed 180 headless matches, including 657 lot decisions and 73 tied votes. The local claim editor uses a 180 UTF-16 unit cap and permits immediate edits. Verify keyboard and touch input in Unity. Test the Last Laugh visuals on a native player when available. Continue remaining native game and shared flows. Require functional, visual and native evidence for every title and shared flow before any performance handoff.
Crown Clash matched 2,360 rows and 500 bot evaluations. Hidden Alliance matched 5,331 actions over 120 deals. Use the same test commands as Last Laugh in crown-clash and bridge.
