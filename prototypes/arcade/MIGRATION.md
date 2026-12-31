# Six-game migration progress

No game has native player sign-off yet. Offline simulation results cover game rules only. Keep the web client available and the Mac performance queue closed.

| Area | Implemented and checked in source | Remaining work |
|---|---|---|
| Last Laugh | C# practice for 3–6 seats, manual reordering, shuffle, locked hands, edge-biased bots, 20/40/60 second turns, timed bot draws, pair removal, placements, rematch and loss counts. Both standalone and arcade route to the native module. Covered draw choices, tap-to-move hand, staggered dealing, face-down handoff and rank-only pair reveal are implemented with reduced motion. | Unity visual and interaction checks, full table presentation and owner-authorized rooms |
| Crown Clash | C# four-seat practice with arrangement, calls, wildcards, reveals, standings and replay plus isolated guest room tests through predictions, reveals and redeal | Unity player checks, multiplayer recovery, settings, attacks and stage parity |
| Last Train | JS-backed sequential practice with 11 roles and local guest room journey tests | Native client, complete role and event coverage, cabin and corridor scenes, lounge, ghost activities and voice |
| Hidden Alliance | C# bidding, calls, tricks and boards | Unity player checks, complete modes, visuals and owner-authorized rooms |
| The Grand Con | JS-backed practice map, tasks and meetings | Native movement and tasks, full museum, controls and owner-authorized rooms |
| Gallery | C# practice with eight original cases, forgery, audits and team votes | Unity player checks, collection art, reveal sequences and owner-authorized rooms |
| Shared | 46 converted avatars, prototype stages, private views, native practice routing, menu, character selector, shop previews, local room service | Standalone menu and clients, legacy UI and animation parity, avatar equipment, accessibility, audio, help, languages, touch and mobile builds, guest/account access, inventory, progression, friends, invites, shops and room services |

## Reproduction

From the repository root with .NET 8 and Node installed, use Bash with pipefail. The C# harness exercises 40 practice sessions and sends 120 fixed-seed match traces to the legacy JS rules for comparison. It uses a stand-in for Unity's registration and view contract. The tests do not run Unity.

```sh
set -eo pipefail
cd prototypes/last-laugh
dotnet build Tests/Parity.csproj
dotnet Tests/bin/Debug/net8.0/Parity.dll | node Tests/compare.cjs
```

The first C# parity run matched 4,724 draws across 120 games. Runtime sources compiled against Unity reference assemblies with 16 existing serialization field warnings. See README.md for integrated regression checks. Native compilation in Unity, visuals, input on devices and network interoperability remain unverified. The legacy JS client and production services remain unchanged.

## Next work

Continue with Last Train and The Grand Con. Gallery practice passed 100 headless matches, including 363 lot decisions and 80 tied votes. Test the Last Laugh visuals on a native player when available. Continue remaining native game and shared flows. Require functional, visual and native evidence for every title and shared flow before any performance handoff.
Crown Clash matched 2,006 rows and 500 bot evaluations. Hidden Alliance matched 5,331 actions over 120 deals. Use the same test commands as Last Laugh in crown-clash and bridge.
