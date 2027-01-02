# Browser comparison 01

**Keep all four legacy pages available.** A successful WebGL build did not ensure a playable phone experience. Three games lost Chinese text, touch failed on the Crown Clash hand and Vault Rush could not open a local room.

Fresh master `6d6e62ecb4a09ebe764f5d80679038812ea4db5e` · branch `test/unity-web-compare` · first target `6929453c` · final build sources `b57f4bfa448550e870909881ed06b6503b93ab5d`. The additional targets did not change the Crown or Train game code. The launcher's extra game whitelist was added after those two builds.

Mac Studio, Apple M5 Ultra, 256 GB unified memory, arm64. Unity 6000.0.62f1 WebGL. Google Chrome 159.0.8154.113, headless, ANGLE Metal requested. Playwright tested 844 × 390 and 390 × 844 with Android mobile user agent, touch and DPR 1. Desktop was 1440 × 900 with a mouse. No native-player frames. No physical phone tests.

## Decision and coverage

| Game | Built / ran in Chrome | Full match | Verdict and main reasons |
|---|---|---|---|
| Crown Clash | Yes / yes | Yes, 3, 7 and 12 starting seats. Next hand verified at 3 | **Not ready.** Hand input fails on touch, Chinese labels break and reload hides the active seat behind practice. |
| Last Train | Yes / yes | Yes, five seats including three bots. Quick Journey ended after two nights with the same Saboteur victory | **Close in English.** Chinese fails, the scenes are much darker and reload returns to role selection. |
| Vault Rush | Yes after voice guard / menu only | No, local create blocked | **Not ready.** No local multiplayer, HD loses the controls and upright phones miss the rotation prompt. |
| Hidden Alliance | Yes / yes | Yes, two complete deals and [joint champions](bridge-final.jpg) | **Not ready.** Chinese breaks, the table layout differs substantially and refresh returns to setup. |
| Joker Bomb | Yes / yes | Not tested, smoke only | **Playable smoke test.** No legacy comparison. Collider errors, large initial package and a fixed desktop canvas need review. |
| Museum Hide and Seek | Yes / yes | Not tested, smoke only | **Playable smoke test.** No legacy comparison. Missing mesh and primitive colliders, large initial package and fixed desktop canvas need review. |

## How to read the evidence

Legacy is on the left and Unity on the right. The two Unity-only games show entry and play. For shared matches the left seat is the local host and the right seat a guest. Different cards, roles, hidden information, awards, host actions and camera positions are expected. The clients polled independently. Paired shots were requested together, without freezing timers. They do not establish frame-exact sync. Names and short lobby IDs belong to disposable local fixtures. No rejoin credentials are included.

| Game | Phone | Desktop | Portrait | Other captures |
|---|---|---|---|---|
| Crown Clash | [Entry](crown-clash-844.jpg) | [Entry](crown-clash-1440.jpg) · [Match](crown-clash-desk.jpg) | [Rotate](crown-clash-390.jpg) | [Rooms](crown-seats.jpg) · [Calls and reveals](crown-match.jpg) · [Attacks and replay](crown-finish.jpg) |
| Last Train | [Entry](last-train-844.jpg) | [Entry](last-train-1440.jpg) · [Boarding](last-train-desk.jpg) | [Rotate](last-train-390.jpg) | [Movement](train-motion.jpg) · [Vote and runoff](train-vote.jpg) · [Ending](train-end.jpg) |
| Hidden Alliance | [Entry](bridge-844.jpg) | [Entry](bridge-1440.jpg) · [Match](bridge-desk.jpg) | [Orientation](bridge-390.jpg) | [Auction and tricks](bridge-deal.jpg) · [Review](bridge-review.jpg) · [Two deals](bridge-two.jpg) |
| Vault Rush | [Entry](vault-844.jpg) | [Entry](vault-1440.jpg) · [Map test](vault-desktop.jpg) | [Orientation](vault-390.jpg) | [Maps and room](vault-maps.jpg) · [Settings and guide](vault-ui.jpg) |
| Joker Bomb | [Practice](joker-bomb.jpg) | [Play](joker-bomb-desk.jpg) | [Rotate](smoke-portrait.jpg) | Entered the arena, saw the Joker and elimination view. |
| Museum Hide and Seek | [Practice](museum-hide.jpg) | [Play](museum-hide-desk.jpg) | [Rotate](smoke-portrait.jpg) | Spawned as a thief, saw the countdown and the captured state. |

## Selected frames

![Crown Clash calls and attacks](crown-attack.jpg)

![Last Train voting and flight](train-vote.jpg)

![Hidden Alliance two-deal finish](bridge-final.jpg)

![Vault settings, guide and failed HD transition](vault-ui.jpg)

## Differences

| Game | Screen | Legacy | Unity | Severity | Screenshot | Reproduce |
|---|---|---|---|---|---|---|
| Crown Clash | Card arranging | Three taps placed three cards | Three taps and three longer touch presses left 0/7. A mouse press placed a card | blocks play | [Touch](crown-tap.jpg) | Deal three seats. Tap the first hand card three times with pauses. On Unity repeat with 165 ms touch holds near (554,276), then a 180 ms mouse click. |
| Crown Clash | Larger tables | Host has scrolling room and hand controls | Same short tap failure also observed at seven and twelve seats. Timed mouse clicks worked | blocks play | [12 seats](crown-input.jpg) | Repeat after adding five or ten bots to the two human seats. |
| Crown Clash | Twelve-seat podium | Bao, Ash and Jun took the three displayed places | Luna, Mei and Bao appeared instead. All displayed leaders had zero points. This is ordering evidence only | obvious | [Podiums](large.jpg) | Finish with more than three tied winners and compare the named podium spots. |
| Crown Clash | Language | Simplified Chinese UI | Blank language choices, then repeated “Language” and clipped labels | blocks play | [Guide, settings, Chinese](crown-clash-ui.jpg) | Choose EN and the second option. Repeated in a fresh context. |
| Crown Clash | Entry and refresh | Room browser. Reload resumes round two | Practice hand. Settings → Online room restores the seat | obvious | [Refresh](crown-clash-return.jpg) | Ready both seats after podium, reload and wait. |
| Crown Clash | Attacks | Brighter red backdrop and prominent petals and impact | Darker table and backdrop. Same nominal capture can show different points of the animation | obvious | [Strike](crown-attack.jpg) | Open the row for everyone. Compare the same named strike on both seats. |
| Crown Clash | Results | Both leaders share first, each with one point | Same winners and scores. The podium background is almost black | minor | [Podium](crown-finish.jpg) | Finish the four rows and wait for the win overlay to clear. |
| Last Train | Language | Chinese room directory | “Traditional Chinese” repeats across role names and headings, with partial English | blocks play | [Language](last-train-ui.jpg) | Select Simplified Chinese at the top of role selection. |
| Last Train | Boarding | Bright platform with local traveller and Night Porter | Five travellers in a darker scene. Role label shortened to Porter | obvious | [Boarding](train-journey.jpg) | Start with five players and inspect team briefing. |
| Last Train | Cabin and lounge | Lit interior, clear clothing and rug | Dark shadows obscure faces, edges and floor. Similar geometry and controls | obvious | [Interiors](train-journey.jpg) | Enter the first night and walk in discussion. |
| Last Train | Vote and departure | Bright stage, glow around the capsule and planet | Very dark travellers, darker star field and cratered planet | obvious | [Vote](train-vote.jpg) | Wait for a tie and runoff, then watch the eliminated traveller. |
| Last Train | Ending | Winner scene with travellers and journey actions | Same winner, smaller tableau with cast details below | obvious | [End](train-end.jpg) | Finish the second night. Compare the shared winner, ignoring host-only buttons. |
| Last Train | Reconnect | Returns to the overnight match | Opens practice roles. Online room restores the seat | obvious | [Reload](last-train-return.jpg) | Refresh during night two. |
| Hidden Alliance | Language | Chinese headers and form | Repeated “Traditional Chinese”, blank settings and clipped buttons | blocks play | [Chinese](bridge-ui.jpg) | Select Simplified Chinese in the language dialog. |
| Hidden Alliance | Entry and reload | Name, create, join and rejoin. Reload restored the active hand | Practice rules and start. Refresh returns to setup | obvious | [Reload](bridge-return.jpg) | Refresh during deal two. |
| Hidden Alliance | Bidding and play | Page scrolls between hand, history and participants | Table, seat indicators, playable cards and action area visible together | Unity is better | [Play](bridge-deal.jpg) | Start with two bots, pass twice, then play a legal card. |
| Hidden Alliance | Guide and settings | Paged rules and sound controls | Condensed guide and different control groups | obvious | [Menus](bridge-ui.jpg) | Open book and gear from entry. |
| Hidden Alliance | Results | Winner portraits and scrollable details | Compact standings with tricks, deltas and review buttons | obvious | [Summary](bridge-review.jpg) | Finish a deal. Select the first deal on Unity. |
| Hidden Alliance | Portrait | Scrollable form | Rotation screen | obvious | [Portrait](bridge-390.jpg) | Load upright. |
| Vault Rush | Create room | Local create reaches lobby and start reaches the HUD | “Opening a room…” persists. No request reached the local relay in the observation window | blocks play | [Create](vault-maps.jpg) | Use the local launch arguments below, verify the test-server label, then press Create room. |
| Vault Rush | HD map | Loads the HD landing view | Scene stalls on washed-out floating islands, with the menu gone after 30 seconds | blocks play | [HD](vault-ui.jpg) | Switch Classic to HD on mobile. See graphics error below. |
| Vault Rush | Portrait | Rotation prompt | Cropped world view with no usable entry UI | blocks play | [Portrait](vault-390.jpg) | Load at 390 × 844. |
| Vault Rush | Entry | Name prompt and floating gems on the platform | Pilot name, server label, no matching gem group | minor | [Classic](vault-844.jpg) | Load Classic in a fresh context. |
| All | Desktop | Legacy games use their own responsive layouts | Stock Unity template renders 960 × 600, white surround and Unity footer inside 1440 × 900 | obvious | [Desktop](vault-1440.jpg) | Load without fullscreen. This is a host-template difference. |
| Shared party games | Portrait | Crown and Train use illustrated backgrounds | Generic dark-blue phone graphic | minor | [Train](last-train-390.jpg) | Compare upright at 390 × 844. |

## What worked and what needs a closer look

- **Crown Clash.** One legacy host and one Unity guest, with one, five or ten bots. Used a mouse for the Unity guest when touch failed. The three-seat game showed all four calls, animated attacks, score summaries, a tied first place, Ready, the next hand, guest leave confirmation and return to the directory. The two winners had one point each and the other player had eight. A tied podium does not test every tied row rule. A late browser guest joined during the seven-seat call window and watched the current round. [Late guest](crown-late.jpg) · [Larger games](large.jpg).
- **Last Train.** Full Journey included boarding, cabin, joystick movement, lounge, notebook, pinning a traveller, a tied ballot, runoff, a visible flight and another night. A Quick Journey reached the Saboteur ending. Another reached the Good team ending. Tapping the 3D traveller selected the named vote target. No “Step left/right” controls or substitute name-button selection panel appeared in the sampled gameplay. The list during boarding is not proof of a wrong targeting interface. The host and guest sometimes showed adjacent timer values one second apart. No durable clock error was established.
- **Hidden Alliance.** Two humans and two bots. Passed via the auction UI, saw the bot declarer’s called card and private partner information on the correct seat, played legal cards, collected tricks, saw matching contract results, inspected the Unity review and started the next deal. The result card and review are different screens. They are identified in the captions. The original four-deal room was used for the reload check. The two-deal run is separate. The final confirmation run showed all four players as joint champions.
- **Vault Rush.** Both menus rendered Classic, and Settings and How to play were reachable. The legacy HTTP fixture reached a running arena with HUD, chests and minimap. In Unity the loopback Create room view persisted for at least 39 seconds and the test relay saw zero connections. The HD map failure reproduced in another clean context. Neither symptom is a measured server latency. No attempt to sign in, join production or replace the transport.
- **Joker Bomb and Museum Hide and Seek.** Smoke only. Both loaded and transitioned from setup into interactive scenes on both sizes. The tests included a touch drag and desktop movement input. No quantitative collision or control-accuracy claims.

## Speed

Single fresh Chrome context per entry sample. Same Chrome executable, default page, local HTTP, cached files on the host OS, browser routing enabled and no network throttling. MB uses 1,000,000 bytes. Entry is the sum of encoded navigation and resource body bytes, including polling during the sample. It does not include HTTP headers or deferred gameplay content. Gzip was enabled for WebGL. The local legacy server uses its own defaults. No other Unity build ran during these measurements.

First UI measures from navigation to a visible room control in legacy or the loader being dismissed plus the first sampled colored game canvas in Unity. Images were captured to check the detector. These are indicators of startup, not a timed successful first input. The legacy page can still be fading in. Exact input-ready latency is **Not tested**. The five-second mean and worst columns count browser animation callbacks at idle after a settling interval. Chrome provided about 300 callbacks in each window. These timings cannot prove how many distinct frames Unity drew. Startup worst is the longest callback gap observed before detection. JS heap is a browser reading and does not cover total Wasm, managed or GPU memory.

| Game | Client | Viewport | Entry MB | First UI ms | Mean / worst ms | Startup worst ms | JS heap MB |
|---|---|---|---:|---:|---:|---:|---:|
| Crown Clash | Legacy | 844 × 390 | 1.40 | 68 | 16.67 / 16.8 | 16.7 | 4.1 |
| Crown Clash | Unity | 844 × 390 | 130.64 | 2849 | 16.67 / 16.8 | 216.7 | 348.1 |
| Crown Clash | Legacy | 1440 × 900 | 1.40 | 57 | 16.67 / 16.8 | 16.8 | 4.1 |
| Crown Clash | Unity | 1440 × 900 | 130.64 | 2870 | 16.67 / 16.8 | 216.6 | 348.2 |
| Last Train | Legacy | 844 × 390 | 2.97 | 58 | 16.67 / 16.8 | 16.7 | 3.3 |
| Last Train | Unity | 844 × 390 | 109.59 | 2814 | 16.67 / 16.8 | 283.3 | 288.1 |
| Last Train | Legacy | 1440 × 900 | 2.96 | 61 | 16.67 / 16.8 | 16.7 | 3.2 |
| Last Train | Unity | 1440 × 900 | 109.59 | 2768 | 16.67 / 16.8 | 283.3 | 288.1 |
| Hidden Alliance | Legacy | 844 × 390 | 1.05 | 47 | 16.67 / 16.8 | 16.7 | 3.2 |
| Hidden Alliance | Unity | 844 × 390 | 75.38 | 2611 | 16.67 / 16.8 | 216.6 | 82.8 |
| Hidden Alliance | Legacy | 1440 × 900 | 1.05 | 48 | 16.67 / 16.8 | 16.6 | 3.1 |
| Hidden Alliance | Unity | 1440 × 900 | 75.38 | 2634 | 16.67 / 16.8 | 216.6 | 82.7 |
| Vault Rush | Legacy | 844 × 390 | 9.99 | 571 | 16.67 / 16.8 | 266.7 | 62.2 |
| Vault Rush | Unity | 844 × 390 | 188.26 | 4331 | 16.67 / 16.8 | 1483.3 | 207.2 |
| Vault Rush | Legacy | 1440 × 900 | 9.99 | 521 | 16.67 / 16.8 | 249.9 | 58.9 |
| Vault Rush | Unity | 1440 × 900 | 188.26 | 3994 | 16.67 / 16.8 | 1166.6 | 210.5 |
| Museum Hide and Seek | Unity | 844 × 390 | 72.71 | 2598 | 16.67 / 16.8 | 283.3 | 80.6 |
| Museum Hide and Seek | Unity | 1440 × 900 | 72.71 | 2682 | 16.67 / 16.8 | 266.7 | 79.3 |
| Joker Bomb | Unity | 844 × 390 | 72.67 | 2605 | 16.67 / 16.8 | 283.3 | 79.0 |
| Joker Bomb | Unity | 1440 × 900 | 72.67 | 2675 | 16.67 / 16.8 | 283.4 | 79.1 |

### Phone match sessions

Whole-session mean / worst browser callback gap in ms and JS heap at the end in MB. Includes loading, waiting, automation, screenshots and other browser test windows, so use this as a hitch log and not a GPU ranking. Heap collection can happen between samples. A lower final heap does not establish a leak fix.

| Shared room | Legacy mean / worst | Unity mean / worst | Legacy heap | Unity heap |
|---|---:|---:|---:|---:|
| Crown, 3 | 16.68 / 166.7 | 16.69 / 216.6 | 25.1 | 152.1 |
| Crown, 7 | 17.01 / 216.6 | 17.05 / 216.7 | 36.6 | 148.8 |
| Crown, 12 | 16.96 / 233.3 | 17.04 / 300.1 | 47.4 | 148.6 |
| Train, 5 | 16.94 / 283.3 | 16.88 / 516.7 | 66.2 | 125.9 |
| Hidden Alliance, 4 | 16.68 / 166.6 | 16.71 / 216.7 | 3.6 | 82.2 |
| Vault, Joker Bomb, Museum | Not tested | Not tested | — | — |

Train timing comes from the [Good team ending](train-win.jpg), separate from the first Saboteur ending. Vault was blocked. Joker Bomb and Museum were smoke tests only.

## Build and runtime diagnostics

- Unity Web Build Support was missing. The matching signed Unity package was installed and verified. The shared build launcher and WebGL target use gzip. Only loopback pages auto-select the hosting origin for room calls. The stock template is intentionally unchanged except for the local Vault launch arguments used in the test harness.
- First Vault compile failed at `Assets/RoomVoice.cs(63,77): error CS0103: The name 'Microphone' does not exist in the current context`. The WebGL guard routes this unsupported API to the existing unavailable path. Browser voice needs a separate integration. No attempt to implement one.
- Crown warning `CrownPredictionTable.cs(60,17): warning CS0642: Possible mistaken empty statement`. Train warning `TrainJourneyOverlay.cs(67,14): warning CS8321: The local function 'Tools' is declared but never used`.
- Five shared-runtime games logged `Can't add component because class 'BoxCollider' doesn't exist!` and equivalent SphereCollider and CapsuleCollider messages during the sampled sessions. Museum also logged MeshCollider. Inspect player stripping and primitive component retention. These messages alone do not prove that hit detection failed.
- Vault logged `NotSupportedError: screen.orientation.lock() is not available on this device.` and unsupported shader warnings for `Hidden/CoreSRP/CoreCopy`, `Hidden/Universal/HDRDebugView` and, when switching maps, `Vault/HD Plant`. The HD console reported `ArgumentException: Attempting to create a graphics buffer that requires compute shader support, but compute shaders are not supported on this platform. Target: Structured`. See `HdMap.cs` around line 216. A WebGL-compatible plant renderer and non-compute buffer path are needed.
- Vault room diagnosis is provisional. `VaultWire.cs` uses `Task.Run` in Enter, HTTP via `HttpClient` and a `ClientWebSocket` gameplay path. Test a main-thread browser HTTP implementation and a browser WebSocket bridge with the local gateway. No socket handshake was observed. The failure occurred before a server request, so there is no HTTP error code to report.
- The shared text fallback in `Runtime/TableLanguage.cs` uses OS font creation. Verify a bundled CJK font and the label caches in WebGL before accepting Chinese support. The screenshots establish the symptom, not a confirmed font root cause.
- No additional legacy console errors or HTTP responses ≥400 were logged by the captured page listeners. No external hosts were allowed. Request failures without HTTP responses were not exhaustively instrumented. Voice playback, tap-to-unlock audio and sound parity remain unverified.

## Local reproduction

1. Check out the tested code, install the locked dependencies with `npm ci`, then run `npm run build`. Run `node --require ./tests/all-games-fixture.js --require ./tests/vault-http-fixture.js tools/serve.js` on loopback with no live credentials. The Vault fixture also imports the catalog fixture.
2. In `prototypes/shared-unity`, run `PARTY_LAB=/absolute/path/outside-the-repo bash build-client.sh crown-clash WebGL`. Repeat sequentially for last-train, bridge, joker-bomb and museum-hide. Wait for the shared Unity lock before each build. Do not run a desktop player. For Vault use a separate copy of Unity6, the same lock, an absolute `VAULT_BUILD` directory, Unity 6000.0.62f1 with `-batchmode -quit -buildTarget WebGL -executeMethod VaultSetup.BuildWeb` and the copied project path.
3. Serve Output subfolders on 127.0.0.1 port 3001, outside public. Use gzip content encoding for .gz and the underlying MIME type including application/wasm for .wasm.gz. Proxy /api/ only to loopback port 3000. Use separate browser contexts for each guest. Enter from the legacy pages reckoning.html, last-train.html, bridge.html and vault.html.
4. Restrict all browser requests and sockets to the test hosts. The stock Vault entry initially labels live servers. **Do not use that entry to create a room.** Set the local loader config arguments to `["-room","-local"]`, point loopback port 3193 to the same local API, and verify the test-server label before pressing Create. This was done only in local build output. A future working socket path would require its own local fixture.
5. For Crown and Train, enter the room browser from practice. Use a legacy host and a Unity guest, add bots from the host, then start. For Bridge join by code and set two deals before starting. No live accounts or production changes were used.

## Known omissions, excluded from new bugs

- Unity account sign-in and friends are absent.
- Last Train has no automatic chat translation in Unity.
- Crown Clash Classic view was intentionally removed.

## Not tested

- **Vault Rush** shared play, Unity movement, tools, springs, chest interaction, minimap behavior, Gold Rush, scoring, final results, replay and reconnect. Local Create did not complete and HD lost the menu. No Chinese selector was identified in the tested Vault menu. Legacy-only traversal was not scored as parity.
- **Crown Clash** exhaustive tied-row variants, intentional late penalties, every attack family, every settings combination and all control permutations. Only the host used the full create flow in the shared matches. Guest and host privileges differ.
- **Last Train** every role or role-card text, secret action and ending, a complete standalone practice journey, every notebook tool, or a full match at each viewport. Random assignments limit direct role-to-role comparisons.
- **Hidden Alliance** every contract, direct human partner calling, every deal length, review action and host/guest permutation. The shared games had bot declarers in the sampled calls.
- **Cross-game** full desktop matches, all button states, physical touch hardware, transport loss beyond page reload, language coverage beyond the samples, background audio, GPU timings and complete process memory. A visual pass cannot certify identical hit boxes. The two Unity-only games received load and play checks as requested.
