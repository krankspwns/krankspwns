Request-ID: classic-6a-004
Audited-SHA: 49550ffc620f6154fe0949af58d5776e89838989
Request-SHA: bffa15570e2bce92ccb3af0e1dbaa82b95aaba0d
Tested-SHA: bffa15570e2bce92ccb3af0e1dbaa82b95aaba0d

# Independent audit: Vault Rush Classic, Phase 5.5 and 6A

## Verdict

**Keep Three.js as the live game. Continue Unity only as a time-boxed prototype. Do not migrate.**

The cycle ended `STOPPED_INCOMPLETE`, which is the right status. The Unity work has a sound network core and a clearer overhead map. It is still a map, three characters and basic movement, not a replacement game. Three conclusions differ from, or go beyond, the Codex review:

1. **The 004 frame-rate drop is most likely contamination of the test Mac, not a game regression.** The browser game, whose code did not change, slowed down in the same run (F03).
2. **Movement prediction is wrong whenever a player punches.** The seven supplied traces never test a punch followed by movement, so they pass (F02).
3. **Guardians do not animate or warn before attacks in online matches.** The combat evidence comes from a separate offline encounter (F04).

Nothing measured so far shows a performance benefit that would justify migrating.

## Scope and method

Paths are relative to `prototypes/vault-rush` unless they start with `public/`, `lib/`, `server/` or `api/`. Unity code means `Unity6/Assets`.

Revision check: request and tested commits match. Commits after the tested revision add only relay reports.

| What I did | Result |
|---|---|
| Recomputed summaries from the committed 001 and 004 CSV files | Codex's figures reproduce |
| Read the Unity client, shaders, benchmark tools and web counterparts | Findings below |
| Inspected committed screenshots | Findings below |
| Ran `fixtures.cjs`, `movement.cjs` and the C# fixture check on Linux, .NET 8 | Passed |
| Ran the local server with two C# clients, one impaired, and 12 Node peers | Passed, one deliberate reconnect recovered |
| Compared `RunnerPhysics` with the web simulation on 11 short scripted traces and 400 random ones | Found F02 |
| Measured snapshot decoding on a simulated 12-seat stream | See F07 |

**Not done:** I did not run Unity, Metal, Xcode tools, a phone, a WAN connection or a production server. I did not watch the movies or see raw per-frame traces, because they stay on the Mac. Visual findings rely on stills.

## Scores

| Category | Score | Confidence | Reason |
|---|---:|---|---|
| Graphics quality | 6/10 | Medium | Clear map and good water motion. Lost colour identity, flat ice, visible cutout |
| Performance | 5/10 | Low | Large headroom in clean desktop samples. The final run is unreliable and no phone was tested |
| Code architecture | 5/10 | High | Compact and readable. One large partial class, duplicate paths, heavy JSON allocation |
| Multiplayer | 6/10 | Medium | Real protocol, authority and reconnect work on loopback. Prediction gap and no WAN evidence |
| Gameplay parity | 2/10 | High | Most rules and content are not presented or playable |
| Production readiness | 1/10 | High | Loopback only, macOS build only, no accounts or release path |

## Findings

Labels: **Defect** is observed in code, data or images. **Hypothesis** needs testing. **Preference** is a visual judgement. **Gap** is missing work or evidence.

### Critical

#### F01 · Not a playable replacement (Gap)

- **Evidence:** `PARITY.md:24` lists 46 avatars, three exported and 43 outstanding. `PARITY.md:53` states that none of the ten gear items is playable. `PARITY.md:38-49` lists missing treasure, props, island powers, Guardian skills, summons, sound and results presentation.
- **Observed:** the server simulates these systems, but the Unity client mostly does not show them. A Unity player could be affected by things they cannot see or understand.
- **Expected:** a client in a mixed room presents every rule that can affect its player.
- **Acceptance:** a complete five-minute match, from lobby to results, using every item, both Guardians, chests, bank and all four islands, with a checklist signed off against the web client.
- **Recommendation:** do not place Unity clients in real rooms before this passes.

### High

#### F02 · Punches break movement prediction (Defect)

- **Evidence:** the server's punch sets an 80 ms action lock, clears the sprint and ends any slide (`public/vault/simulation.js:550`). A new slide is refused during that lock (`:865`). Unity's punch only clears the charge (`RunnerPhysics.cs:51`), and its slide has no lock check (`:46-49`).
- **Reproduction:** start at `x=-7, z=0`, run along +X at 60 Hz, one player, with pads, crates and Guardians removed.

| Input, by tick | Largest position error within one second |
|---|---:|
| Run only, or slide then jump | 2 cm or less |
| Punch at 20 | 0.24 m |
| Jump at 10, punch at 15 | 0.20 m |
| Charge at 5, smash at 40, slide at 45 | 0.93 m |
| Punch at 20, slide at 25 | 1.21 m |

- **Random traces:** 199 of 400 differed by more than 2 cm. That input mix is harsher than normal play, so treat it as coverage, not a player-facing rate. These are open-loop errors. In a live match, server updates limit how long they build up, but the player still sees a pull-back.
- **Why tests pass:** `Tools/net/movement.cjs:23-29` covers seven cases. None includes a punch, and the only smash case ends without a following slide.
- **Other unmodelled forces:** `RunnerPhysics.Tick` has no wind, mushroom pads, lunge toward a target, slippery ground or carried movement on moving decks. The web client predicts with the shared simulation (`public/vault/play.js:14`), so it does not have this duplication problem.
- **Acceptance:** generate at least 1,000 seeded traces from the web simulation, including every action pair and map force. Require 2 cm or less in unlocked states, and an explicit fallback to server position for anything unsupported.

#### F03 · The 004 performance comparison is contaminated (Defect in evidence)

Codex correctly says the data cannot isolate a rendering cause. The data supports a stronger statement: something outside the game slowed the whole run.

| Same workload in both runs | 001 | 004 |
|---|---:|---:|
| Three.js 1080p uncapped, median FPS | 535.55 | 435.92 |
| Three.js 1080p uncapped, median GPU ms | 0.60 | 1.92 |
| Three.js 4K uncapped, FPS (one run) | 506.73 | 288.28 |
| Unity Previous 1080p at 120, median FPS | 119.31 | 113.67 |
| Unity Ultra 1080p uncapped, median FPS | 1048.62 | 383.70 |
| Unity Ultra 4K uncapped, median GPU ms | 1.89 | 8.74 |
| High gallery at 120, device GPU use | 49% | 99% |
| High traversal at 120, device GPU use | 43% | 99% |

- **Evidence:** `Reports/Relay/classic-6a-001/{web,previous,ultra,high}.csv` and the same files in `classic-6a-004`. No file under `public`, `lib`, `server` or `api` changed between the two tested revisions. Draw calls and triangles match in the Unity crowd rows.
- **Interpretation:** a capped, light gallery scene should not use 99% of an M5 Ultra. Another GPU workload, a power state or a monitoring problem is likely. Which one is unknown, so this remains a **hypothesis**.
- **Also unreliable:** High 4K rose from 424.72 to 751.67 median FPS while the browser fell. Neither the gain nor the loss should be credited to code.
- **The 564 and 1,001 ms stalls are real samples** (`classic-6a-004/pacing.csv`), but their cause is unproven. Keep them.
- **Acceptance:** record competing processes, GPU use at idle, power and thermal state. Interleave the 001 and 004 builds as A/B/B/A in one session, five runs each. Reject the session if the unchanged web control moves by more than 5%. Capture a Metal System Trace for any frame above 50 ms.

#### F04 · Online Guardians have no attack animation or warning (Defect)

- **Evidence:** the online loop only sets each Guardian's position, rotation and shadow (`RoomPlay.cs:112-121`). The windup pose, `Titan`, is called only from offline code (`Motion.cs:57`, `Motion.cs:196`). The warning ring is disabled when a room starts (`RoomPlay.cs:31`).
- **Observed:** a Guardian can damage an online player without a visible windup, danger area or effect.
- **Second issue:** Guardians use the newest snapshot directly (`RoomPlay.cs:118`), while other players are interpolated (`RoomMotion.cs:57-64`). Expect uneven Guardian motion under jitter.
- **Misleading evidence:** the `combat-*.jpg` frames come from the offline review (`Review.cs:33-58`). They do not demonstrate online combat.
- **Acceptance:** record an online match showing each Guardian skill beside the web client. Its warning must appear within one snapshot of the server state and match the server's danger area.

#### F05 · No route to a player outside the test Mac (Gap)

- **Evidence:** the in-game connect button uses the default link, which allows only `127.0.0.1` (`RoomPlay.cs:46`, `VaultWire.cs:48`, `:66`). Mobile builds are sent straight to this room mode (`Encounter.cs:38`). The build script targets only macOS Metal (`Editor/VaultSetup.cs:34-36`, `:56`).
- **Observed:** there is no hosted sign-in, account entitlement flow, iOS or Android build, signing, update path or crash reporting.
- **Product risk:** friends currently join in a browser. Native Unity would add an install. A Unity browser build has not been evaluated for size, start time or phone support.
- **Acceptance:** a staging-only build on one iPhone and one mid-range Android phone signs in, joins, survives a network change and finishes a match, without any server secret in the app.

### Medium

#### F06 · The Guardian cutout exposes a second player (Defect)

- **Evidence:** `classic-6a-004/combat-154.jpg` and `combat-219.jpg`. Fox is visible through the hole made for Panda. The opening is a radius around the camera ray (`Resources/Hero.shader:51-67`) and does not know which character is hidden.
- **Severity:** it reads as a hole in the boss and may reveal an opponent's position.
- **Recommendation:** prefer moving the camera first. Then use a silhouette or outline for the local player only, instead of removing the boss.
- **Acceptance:** at 5.13 s and 7.30 s, only the controlled player shows through, with no hole in the armour. Check a full 360° orbit.

#### F07 · Network decoding creates heavy garbage (Defect, runtime impact unmeasured)

- **Evidence:** every delta deep-copies the whole room (`VaultWire.cs:31`) and builds a JSON object tree (`:147`). `RoomPlay.cs:75-110` and `RoomMotion.cs:57-64` then look up fields by string every frame. `RoomHUD.cs:99-187` builds text in every GUI event.
- **Measured:** about 454 KiB allocated per snapshot, or 26.6 MiB/s at 60 Hz. The median delta was only 995 bytes. Decode time was 0.52 ms median and 2.32 ms at the 99th percentile. This was .NET 8 on Linux, not Unity's runtime, so use it for scale only.
- **Hypothesis:** this will cause garbage-collection pauses on phones. The offline benchmark has no networking, so it cannot show them.
- **Recommendation:** decode into reusable typed player structures and copy only changed fields.
- **Acceptance:** below 20 KiB per snapshot and no per-frame HUD allocation in a 12-player online capture.

#### F08 · “Peak correction” is not a peak (Defect in evidence)

- **Evidence:** the pilot records the current correction once every 60 rendered frames (`RoomPlay.cs:157`). A spike between samples is lost. The pass rule checks packets, sequence and status, but has no correction limit (`RoomPlay.cs:159`).
- **Also:** Codex quotes the two impaired guests at 0.1125 and 0.1430 m. The hosts, with almost no delay, reached 0.3081, 0.3038 and 0.3001 m in the same report. F02 is a plausible cause.
- **Acceptance:** record every correction, then report median, 95th, 99th, maximum and number of snaps. Fail above agreed limits.

#### F09 · Benchmarks do not represent play or a fair engine comparison (Gap)

- **Unity scene E:** 12 repeated characters and two Guardians in scripted poses, rendered off screen without networking, HUD or real combat (`Lab.cs:158-182`).
- **Three.js scene F:** a different full match, in Chrome, with different effects, geometry and presentation. Codex discloses this correctly.
- **Frame cap:** Unity uses a software target (`Lab.cs:162`). Chrome uses display-paced frames. At a 120 target in the cleaner 001 run, Three.js 1080p had 108.55 FPS 1% lows and Unity High had 98.71. This is not proof that Three.js is faster, but it gives no support for a Unity advantage.
- **GPU timing:** the latest timing can lag the measured frame (`Lab.cs:173-179`). Ultra 1080p also has more than 21,000 missing GPU samples in each uncapped run (`classic-6a-004/pacing.csv`). Do not match a single slow frame to its listed GPU value.
- **Mobile claim:** Balanced at 960×480 on an M5 Ultra says nothing about phone heat, memory bandwidth or battery.
- **Acceptance:** the same recorded online match on screen in both clients, display-paced, at equal resolution, on the same desktop and two phones, for at least ten minutes.

#### F10 · Materials lost some of the original identity (Defect and Preference)

- **Defect:** the vault's teal banners in Three.js become grey in Balanced, High and Ultra (`classic-6a-001/views-11.jpg`, row `gold`). High in 004 is still grey (`high-gold.jpg`). The Previous profile keeps the teal, so the refined shading introduced it.
- **Defect:** the Three.js forge has dark rock with glowing cracks. High has broad orange lava, but the rock cracks are absent (`views-11.jpg`, `high-forge.jpg`).
- **Defect:** the opaque ice sheet hides the orb and depth seen in Three.js (`views-11.jpg`, `high-ice.jpg`).
- **Preference:** trees look like smooth boulders with a few leaves attached (`high-leaves.jpg`). The gold and stone still share a warm yellow tone.
- **Positive:** 004 lava is clearly better than the noisy 001 version, and the overhead map is easier to read than the foggy web view.
- **Acceptance:** matched views keep the teal hue, visible forge cracks and layered ice without the old background leak.

#### F11 · Reconnect handling is stricter than the web client (Defect, field impact unverified)

- **Evidence:** a routine state request runs every 3.5 s during play. If it fails, it throws out of the socket loop and drops a healthy connection (`VaultWire.cs:182-187`). Any 4xx response ends the session permanently (`:81`, `:118`, `:126`).
- **Expected:** the web client keeps room data and movement separate and can use HTTP while its socket recovers (`public/vault/live.js:23-24`, `:40-45`).
- **Test gap:** simulated loss skips decoded snapshots (`VaultWire.cs:172-173`). It does not reproduce TCP stalls, bandwidth limits or a phone changing networks. The code comments say this honestly.
- **Acceptance:** inject one state timeout, one 503 and one retryable 4xx while snapshots continue. The socket must stay open. Then test real delay and loss at operating-system level, and a Wi-Fi to mobile handover.

#### F12 · Online characters use the simpler animation (Defect)

- **Evidence:** online play calls the basic swing pose (`RoomPlay.cs:89-105`, `Encounter.cs:103-110`). The planted-foot walk is offline only (`Motion.cs:76-120`, called at `:182`). The second leg also misses its own jump or slide pose (`RoomPlay.cs:104`).
- **Impact:** the reviewed traversal footage looks better than a real online match would.
- **Acceptance:** one shared animation path for local, remote and offline characters, plus a foot-slide check at walk and sprint speeds.

### Low

#### F13 · Duplicate code paths will drift (Technical debt)

`Encounter` is one partial class covering offline combat, rooms, HUD, benchmarks and capture. It keeps legacy and polished paths side by side, and offline combat has its own health and damage rules (`Motion.cs:144-204`). The floor and motion rules are also hand-copied from JavaScript. Split room state, view, input and lab code. Keep offline combat out of any release build. Generate shared constants and traces from one source.

#### F14 · Memory needs a mobile budget (Hypothesis)

The map reserves a 64 MiB decode buffer (`VaultModel.cs:39`) and creates uncompressed RGBA textures at run time (`:55-63`). Character meshes stay readable, because only the map path releases its CPU copy (`:127-133`). Desktop memory was roughly 500 MiB. Measure peak load memory on phones. Then consider imported, platform-compressed assets.

#### F15 · Clock alignment uses one sample (Hypothesis)

Each response replaces the clock offset outright (`VaultWire.cs:84`). An uneven round trip can make prediction time jump. Keep the lowest-delay samples and adjust gradually. Test with uneven upload and download delay.

## Incomplete work and blockers

| Item | Status after 004 | What closes it |
|---|---|---|
| 120 FPS pacing | Unresolved. Test session itself is suspect | F03 controlled rerun, then a trace |
| Guardian cutout | Reproduced from stills | F06 |
| Ice depth | Improved leak, still flat | F10 |
| Pale Verdant ring | Reported by Mac. Not independently confirmed, no 004 close-up is committed | Add the 004 landing view |
| WAN, phone, sustained 120 FPS | Untested, correctly disclosed | F05, F09, F11 |

`Tools/relay` verification confirms that expected files and rows exist. It does not judge quality, so “suite passed” should never be read as “performance passed”.

## Positives

- The server remains authoritative. The client uses the existing room, ticket and compact update protocol.
- Tickets are short-lived and single-use. The room token stays in memory, redirects are disabled and untrusted socket addresses are refused (`VaultWire.cs:66-71`, `:131`).
- Reconnecting works in the loopback cases I reran.
- Run, slide, jump and dash prediction match closely when no attack is involved.
- Codex kept slow samples, disclosed different workloads and stopped instead of claiming success.
- No game-server or web-game change was needed between the tested revisions.

## Migration recommendation

| Option | Assessment |
|---|---|
| Migrate to Unity now | **No.** It would lose most content and browser access, with no proven gain |
| Three.js only | **Safest for the live game.** It is complete and reached 120 FPS average on the test Mac |
| Hybrid | **Recommended in a limited form.** Three.js stays the product. Unity is an experiment sharing the same server |

Unity could still help if a native app store release, controller support or heavier graphics becomes a real goal. That is a product decision, and the current evidence does not settle it.

## Roadmap

1. **Repair the evidence.** F03 controlled rerun and F08 full telemetry.
2. **Make the online slice honest.** F02 prediction, F04 Guardian warnings and F12 shared animation.
3. **Fix visible regressions.** F06 cutout, then F10 banners, forge and ice.
4. **Run a decision test.** One island, one Guardian, three items and four players on staging, on one iPhone and one mid-range Android phone, using the F09 matched method.
5. **Decide.** Continue only if Unity shows at least 25% better 1% lows or clearly lower heat at matched visual quality on a phone, with acceptable install and load time. The 25% figure is my proposed threshold. If it misses, stop and put that effort into Three.js.
6. **Only then build parity.** Gear, treasure, Guardians, islands, avatars, accounts, sound and release tooling, in that order.

This report does not approve a merge, migration or deployment.
