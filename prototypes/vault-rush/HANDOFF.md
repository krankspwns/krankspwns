# Vault Rush • Cloud and Mac handoff

Work only on `prototypes/unity6-vault` in `krankspwns/krankspwns`. Cloud Codex owns gameplay, art, models, environments and shader development. Mac Codex owns editor execution, Unity-specific fixes, player builds, measurements, screenshots and visual QA. Coordinate major changes with the owner first. Keep production routing, servers, Cloudflare and the existing web checkout untouched. Never deploy, push to master or force-push.

## Automated collaboration

See [Mac setup and handoff](Tools/relay/MAC.md). Use the relay for scheduled checks. Avoid starting a manual duplicate of an active verification.

## Phase 5.5 and 6A • awaiting Mac verification

Implementation through `fc857d8` builds on `e126e10`. Keep the earlier Mac report and all 19 reference pairs. Compare the new previous mode against those originals before attributing differences to refinement. The ring fix and polish.sh remain in place.

### Mac Codex verification

Use a clean dedicated prototype checkout with Unity closed, a logged-in desktop, Unity 6000.0.62f1 with Mac support and URP 17, Chrome in Applications, Node 22.18+ with npm, Python 3.10+, ffmpeg and preferably .NET SDK 8. Unity resolves Newtonsoft JSON 3.2.1. Leave ports 3093, 3193 and 3194 free. Never pass production environment files. Run from the dedicated checkout only.

```bash
set -e
cd ~/Documents/VaultRushLab
test "$(git branch --show-current)" = prototypes/unity6-vault
test -z "$(git status --porcelain)"
git fetch origin prototypes/unity6-vault
git merge --ff-only FETCH_HEAD
git rev-parse HEAD
npm ci --no-audit --no-fund
npm ci --prefix server/vault --ignore-scripts --no-audit --no-fund
npm run build
cd prototypes/vault-rush
id=phase6-$(date +%Y%m%d-%H%M%S)
bash Tools/benchmark/phase6.sh "$id"
open "BenchRuns/$id/comparison.html"
```

The web build generates shared art in this isolated checkout. The driver starts with deterministic fixtures, then builds Metal, runs native checks, runs isolated peers and collects captures and benchmarks. Keep Chrome visible and avoid other GPU workloads. Use a fresh ID every time. For shorter passes choose one of the following commands from prototypes/vault-rush. The last line builds only.

```bash
bash Tools/benchmark/phase6.sh offline-$(date +%s) --fixtures
bash Tools/benchmark/phase6.sh peers-$(date +%s) --network
bash Tools/benchmark/phase6.sh visual-$(date +%s) --quick
VAULT_PHASE6=1 bash Tools/benchmark/lab.sh build-$(date +%s) build plus
```

Fixtures replay web snapshots and seven movement scenarios. The .NET checks are skipped if dotnet is absent. Require a native protocol pass regardless. Network mode uses a fresh in-memory gateway, ephemeral signing key and the existing server modules bound to loopback. Full and quick modes additionally run two native clients, two native with ten synthetic peers, then Unity with the actual web page. Require observed peer input, acknowledged local movement and successful rejoin. Check pilot CSV columns in order — epoch ms, packet count, RTT, variance, correction and retries. The guest uses 45 ms delay, 14 ms jitter, 6 percent simulated loss and a forced drop. This exercises application messages over TCP. It does not simulate TCP retransmission.

For manual testing keep `node Tools/net/local.cjs` running separately. Launch the executable twice with the following command in separate terminals, substituting the run ID. Create a guest room and join by code, or use http://127.0.0.1:3193/vault.html as the second client.

```bash
BenchRuns/RUN/plus/VaultRush.app/Contents/MacOS/VaultRush -room -screen-fullscreen 0
```

Check movement with WASD, Shift slide, repeated Space for jump, double jump and dash, click or F for strike, hold for heavy, right click or E for item, Q for swap, V for view, Escape for sensitivity and F9 for reconnect. Exercise gamepad sticks, touch move plus aim plus action, team readability, round end and results. Localhost on a phone points to the phone. A physical device needs its own approved test gateway and native build.

### Graphics review and performance

Without -room use the refined High default. Try -balanced, -ultra, -polished for previous lighting and -noProbe, -noAO or -noBloom for isolation. Compare the 19 views across previous, Balanced, High, Ultra and Three.js. Inspect vault edges and coins, daylight skin tones and blinking, violet crowns and leaf contact, moving fissures and crust, pool seams, ice coverage, cascade foam, pad rings and shadow stability. Check captureJourney and captureAction videos at normal speed and frame by frame for stair sliding, Titan timing, hit flash, camera crossings and recovery. Record any shader, renderer or post-process warnings. Verify the Ultra reflection capture and bloom actually render on Metal. AO is a local contact approximation. Full URP SSAO remains a separate evaluation requiring depth and renderer changes.

Keep raw logs, movies, results.csv, pacing.csv and comparison.html under BenchRuns. Report 1080p and 4K uncapped and 120 targets separately, including lows, GPU time, calls and triangles. High tour and Balanced 960×480 at 60 are extra workloads. Treat the latter as a desktop proxy. Pilot telemetry is separate from offscreen timings. Use Instruments Metal System Trace on a separate run to correlate slow frames with waits, scheduling and GPU activity. Previous polished 1080p uncapped repeats differed substantially despite similar median GPU timings. Keep every repeat. Timing samples can lag the CPU frame. No cause or new FPS target is confirmed.

Share a compact report, selected paired images and gameplay clips with the tested SHA. Keep caches, full run folders, packages and binaries out of Git. See PARITY.md for remaining gaps.

## Latest Mac verification • Classic phases 4 and 5 • 30–31 December 2026

Tested branch tip `c047e5bcd94cddf131ddb394c53c3a43eba0ffba` with the corrections in this commit. [Results and issues](Reports/Phases45-c047e5b/README.md) · [19 matched angles](Reports/Phases45-c047e5b/Gallery.md) · [Samples](Reports/Phases45-c047e5b/samples.csv). The pending items in the original instructions below describe the incoming revision.

- Unity 6000.0.62f1 arm64 Metal completed the full suite on M5 Ultra. Both four-island routes, hit, camera crossing and dodge checks passed. Verified High, Balanced and Classic pipeline settings separately. Added 4K at 120 to browser fullsync. Wait for its third sample before closing Chrome.
- Fixed the hidden luminous ring on all four landing pads. Retained graphic settings. Polished E at 120 averaged 119.45 and 119.62 FPS at 1080p and 4K with 97.48 and 98.06 FPS 1% lows. Uncapped 1080p had irregular stalls. Web F is separate.
- Review flat gold, lava, translucent ice, canopy shading, contact flash and the steep dithered camera crossing. Phone testing and owner visual approval remain open. No Phase 6 work.
- Local review and movies live under `BenchRuns/polish-c047e5b-v2/Classic.html`. Preserve this run. The commands below regenerate the standard review.html with a new ID.

## Original verification instructions • Classic phases 4 and 5

Implementation SHA `9c9c35a06bf4402721fadf64620423fe41919718` on verified Mac base `120b0e73171e8ee55a9c59b4418fb3b7730ec5ab`. The following documentation commit contains this handoff. Record its exact branch tip with the commands below. The previous Metal numbers apply only to the previous build. **Unity compilation, shader import, visual approval, Metal performance and phone testing are pending.** Use this section for the current run. Older workflows below remain available for regression testing.

### What to inspect

- `Polished.cs`, `Classic.cs` and `Garden.cs` add a separate profile with a warmer sun, reduced distance veil, surface-specific shading, filtered detail, depth separation for landing trim, curved leaf and flower clusters, grass, wind and matching cutout shadows. Look for separated islands overhead, readable stone and gold in sunlight, grounded trees, stable dais surfaces and intact silhouettes through the foliage LOD transition.
- `Resources/Terraces.shader`, `RushSurface.hlsl`, `Hero.shader`, `Rapids.shader` and `Impulse.shader` handle scenery, character lighting, local Guardian visibility, water and feedback. Compare the ice and jungle curtains for layered flow, ripples, softer foam and mist. Check transparent sorting, bright highlights and moving shadow edges on Metal. Pool depth and sky reflections are stylized approximations.
- `Motion.cs`, `Feedback.cs` and the Encounter updates retain the exported rigs and outfits. Check acceleration, distance-driven steps, tread height compensation, jump recovery, punch anticipation and 80 ms contact, recoil, Guardian windup, slam, dust, sparks and expanding ground wave. Check the camera lift, local dither through the boss, recovery after a wall and bridge edge sliding. Camera uses scenery sphere casts. Movement uses analytic heights and collision proxies with bounded substeps. Single-piece legs limit foot locking on turns and stairs. Check feet and clipping manually. The camera assertion checks the projected torso, so a visual inspection for occlusion is still essential.
- `Review.cs`, `Tour.cs`, `Resources/Lenses.json` and the benchmark tools add matched views, live-controller tests, timings and a local review page. [Phase 6 inventory and priorities](PARITY.md) are planning only. No multiplayer, server, web production or deployment changes.
- No new packages, external artwork or paid services. Use Unity 6000.0.62f1, URP 17.0.4 and the existing Mac tools below including FFmpeg. Use the enhanced build for both profiles. High requests 4× MSAA, two shadow cascades and soft shadows to 48 units. Balanced requests 2×, one cascade and hard shadows to 32 units, with reduced peripheral detail. Check actual active variants in the player. Mobile defaults to Balanced. Neither 120 FPS Mac nor 60 FPS mobile is verified for this revision.
- The runtime clones the pipeline asset. Keep the verified importer and renderer assets intact. The renderer lacks configured post-processing data and SSAO features. Start with local contact shading and luminous effects to avoid depth-normal and full-screen blur costs. Evaluate SSAO and bloom separately after profiling. The sky approximation avoids six additional views per live probe. Repeated characters share mesh resources, detailed plants use spatial mesh batches and LOD, and feedback shares a dynamic batch. Individually posed parts and differing material data limit straightforward GPU instancing. Profile calls, geometry, startup mesh cooking and memory before further changes.

### Exact verification

Save work and close this project's Editor before building. Stop if the checkout is dirty, on another branch or has diverged. Preserve local changes. Use a fresh ID each attempt. Run from a Bash shell.

```bash
cd ~/Documents/VaultRushLab
test "$(git branch --show-current)" = prototypes/unity6-vault &&
test -z "$(git status --porcelain)" &&
git fetch origin prototypes/unity6-vault &&
git merge --ff-only FETCH_HEAD &&
test "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" &&
git merge-base --is-ancestor 9c9c35a06bf4402721fadf64620423fe41919718 HEAD || exit 1
git rev-parse HEAD
cd prototypes/vault-rush
run=polish-$(date +%Y%m%d-%H%M%S)
echo "$run"
lab=Tools/benchmark/lab.sh
bash Tools/benchmark/polish.sh "$run"
```

Require “Native suite complete”. Inspect build and player logs for errors, shader fallback, missing resources and exceptions. If a capture stalls, check its log before continuing. For diagnosis in an existing build use e.g. `bash "$lab" "$run" native plus captureAction` only if that mode has no output yet. Preserve failed attempts. The suite runs these tasks serially.

1. Build plus, capture inspectOld and inspect (19 scenery views each), captureClassic and capturePolished (10 original angles each), captureAction (12 s at 30 output FPS with 60 Hz steps, direct hit, camera crossing and jump dodge), captureJourney and captureWalk (48 s each, all four approaches). Encode movies and check frame counts.
2. Time classic and polished E using the historical crowd poses, 1080p and 4K, uncapped and 120 target, three repetitions each. Tour adds V gallery parallax, T traversal and A combat, one 1080p pass each uncapped and at 120. Each sample gets 15 s warmup and 60 s measured. Allow 37.5 minutes for native timing alone. Keep other graphics jobs idle.
3. Generate results.csv and review.html. For manual checks launch one app at a time, quitting between commands.

```bash
open "BenchRuns/$run/plus/VaultRush.app"
open "BenchRuns/$run/plus/VaultRush.app" --args -balanced
open "BenchRuns/$run/plus/VaultRush.app" --args -classic
```

Default is polished. F2 toggles High and Balanced. WASD moves, left Ctrl walks, left Shift dashes, Space jumps, Q/E orbit, M toggles map, F or left click punches, 1–3 swap Fox/Panda/Rabbit, R resets and P captures. The classic switch restores previous interactive behavior.

### Web comparison in the same shell

Use the isolated WebClassic snapshot. If stale, preserve it separately first. Run one Chrome mode at a time, keep it foreground and close its window after Complete before continuing. Stop only the local server started here. Check that port 3093 is free first.

```bash
bash WebClassic/run.sh --extract
(cd WebClassic/game && { test -d node_modules || npm ci; } && npm run build)
bash "$lab" "$run" serve >"BenchRuns/$run/serve.log" 2>&1 &
server=$!
sleep 2
kill -0 "$server" && curl -fsS http://127.0.0.1:3093/lenses.json >/dev/null || exit 1
bash "$lab" "$run" web gallery
bash "$lab" "$run" web full
bash "$lab" "$run" web fullsync
kill "$server"
bash "$lab" "$run" stats
python3 Tools/benchmark/review.py "$run"
open "BenchRuns/$run/review.html"
```

Check all 19 web images and visible-tab samples. The gallery draws original Three.js scenery with matching camera lenses and no actors or HUD. F is a separate full web match. Browser presentation, effects and workload differ from offscreen E. Report separately. Include median FPS, lows, p99, CPU/GPU when available, calls, triangles, memory, startup and visual regressions. Return a compact report with real representative images, video locations and tested SHA. Keep raw captures, app binaries and caches local. Push only necessary fixes and compact evidence on this branch. Test phones separately before any migration decision.

## Earlier Mac verification • Classic phases 2 and 3 • 30 December 2026

Verified Cloud revision `4da5270` with this commit’s Mac fixes on Unity 6000.0.62f1, URP 17.0.4, enhanced standalone Metal. [Full report and ten actual captures](Reports/Classic-4da5270/README.md) · [12 summarized samples](Reports/Classic-4da5270/summary.csv).

- **Launch fixed.** Unity imported Horizon.jpg as a cubemap. LoadClassic requested Texture2D and threw before the first frame. Preserve the explicit 4096-wide 2D importer settings, repeat U and clamp V. Citadel and Archipelago compiled. First walk frame at 2.478 s, peak walk footprint 1.25 GiB.
- **Traversal verified.** The classic-only avatar offset now follows the deck trim instead of hovering 0.15 units above the analytic ground. Scripted player input reached all four dais centers, with no stalls. Eight bridge edge and return checks plus the vault stair height assertion passed. The capture uses Advance and FollowClassic. Timed E uses its original poses for comparability.
- **Performance.** Three samples per cell. Uncapped median 663.11 FPS at 1080p and 623.73 at 4K. At 120 target, 118.99 and 119.44 FPS with 96.29 and 99.75 FPS 1% lows respectively. This is offscreen throughput. The new map nearly doubles submitted triangles vs the old E scene.
- **Cloud follow-up.** Review overhead haze, repeating waterfall foam, the camera passing behind the Guardian, dark flecks on landing pads and leaf shadow cutouts. Check frame pacing and scenery shadow costs before changing asset detail. The Mac pass did not redesign art, add island powers or touch multiplayer.
- Local outputs are under `BenchRuns/classic-4da5270-v4/`. Open `index.html` for the 48 s walk, PNGs and results or launch `plus/VaultRush.app`. Prior builds, raw data and video remain on the Mac.

## Previous court verification • 30 December 2026

- Mac checkout `~/Documents/VaultRushLab`. Project `prototypes/vault-rush/Unity6`. Apple silicon Unity **6000.0.62f1** (f99f05b3e950), URP **17.0.4** resolved, Metal standalone. Open Assets/Encounter.unity. The scene builds its content at runtime. Press Play to see it.
- Court, vault, Golden Guardian, Fox, Panda and Rabbit render with their outfits. WASD moves, Space jumps, left Shift dashes, F or click strikes, 1–3 swap avatars and R resets. The automated encounter checked movement, switching, dash, punch, telegraph, damage, jump avoidance and reset through the gameplay update function. No live network or physical input tests.
- Local changes include batch scene and pipeline setup, a frame-timing-enabled Mac build, reusable input stepping, debug captures and a deterministic benchmark. The optional enhanced build uses shared meshes and textures for repeated rigs, soft cascaded shadows and an alternate highlight shader. Regular editor setup uses the baseline. Keep original resources and Unity metadata together.
- [Latest measurements and actual player screenshots](Reports/README.md) · [Compact run summaries](Reports/summary.csv). In matched 1080p combat median uncapped rates were 693 FPS for Three.js, 2306 baseline and 2071 enhanced. These use different presentation paths. The separate web match reached 120 FPS capped. In the crowded 1080p test the enhanced build gained 12.7% over baseline in one pass.
- The full dashboard, raw samples, PNGs and MP4s remain under the checkout's top-level `Reports/` on the Mac. Builds remain under `Builds/`. New runs use ignored `BenchRuns/RUN/` within this prototype. Share only reviewed summaries and small images.

## Repeat a Mac test

From this directory, use a fresh ID for each revision. Close interactive Unity Editor on this project before batch builds. Use bash, Python 3, the licensed editor, Chrome, Node and npm. FFmpeg handles video encoding. Pillow is needed only for comparison sheets.

```bash
lab=Tools/benchmark/lab.sh
run=$(date +%Y%m%d-%H%M%S)
bash "$lab" "$run" build base
bash "$lab" "$run" build plus
bash "$lab" "$run" native base playtest
grep 'LAB PASS' "BenchRuns/$run/playtest.log"
bash "$lab" "$run" native base captureBase
bash "$lab" "$run" native plus capturePlus
bash "$lab" "$run" native base
bash "$lab" "$run" native plus
bash "$lab" "$run" native base screenBase
bash "$lab" "$run" native plus screenPlus
```

Run only one graphics workload at once. For optional device and RSS sampling run `bash Tools/benchmark/lab.sh RUN monitor` in another terminal and stop it with Ctrl-C afterwards. Substitute the same run ID. A single 75-second smoke test uses `native base smoke`. Default timed passes take about 30 minutes each. The player without lab environment variables is interactive.

For WebClassic, use a fresh isolated web snapshot for the revision. `bash WebClassic/run.sh` extracts only if game/ is absent, builds, then serves the original on loopback 3092. Preserve any older snapshot before switching revisions. Start `bash Tools/benchmark/lab.sh RUN serve` separately for the instrumented copy on 3093. With the same ID run each web mode separately and close its test window after Complete.

```bash
bash "$lab" "$run" web captureStill
bash "$lab" "$run" web captureWeb
bash "$lab" "$run" web replay
bash "$lab" "$run" web web
bash "$lab" "$run" web websync
bash "$lab" "$run" web full
bash "$lab" "$run" web fullsync
bash "$lab" "$run" stats
bash "$lab" "$run" compare
bash "$lab" "$run" movies
```

Use sync modes for cap conclusions. Stats writes local results.csv and results.js. Compare by scene, resolution and cap. Report the middle run by FPS for repeated combat. Keep raw traces local. Copy only the reviewed aggregate columns into Reports/summary.csv. Confirm the Metal device, pipeline log, actual render size and captured frames. Stop only lab-owned helpers.

## Open issues and next steps

- A background model service overlapped late enhanced and windowed tests. Recheck 4K and repeated combat under quiet conditions. Never stop unrelated services to benchmark.
- Baseline stone highlights clip. Enhanced metal uses a sky approximation. The prototype still has exposed sky past the court, foot sliding, weak punch contact and a simple Titan ring. WebClassic has richer effects. The scripted combat loop and actual playtest serve different purposes.
- The matched loader mirrors Unity resources and pose names. Keep Lab.cs and Tools/benchmark/matched.js in sync for skeleton, motion or camera changes. The web wrapper depends on match-check.js and world.js source markers. Validate them after web changes. Check duplicate rig joint names before extending the enhanced template cache.
- Prioritize contact poses and event timing, mobile testing and a separate multiplayer client experiment before proposing migration. Preserve the current web game.

## On “Sync and test”

Fetch first. Inspect dirty paths and upstream history. Fast-forward when safe, preserve local edits and reconcile overlapping changes explicitly. Build and test the new revision, check materials, rigs and motion, capture footage, compare with the last measurements and update these notes. Fetch again before sharing a verified commit on the prototype branch only.

## Classic map • repeat Mac verification

Cloud integrated the map on top of the verified Mac revision 7e787a0. Interactive Play now uses Classic by default. Legacy lab modes keep the original court. M toggles overview, Q and E orbit, WASD is camera relative. The scenery is a fixed layout from Classic web revision 43. It includes the island landmarks, vault, bridges, falls, foliage and court. Only the original offline Guardian fight has game rules. Island powers, pickups, multiplayer and changing the island deal are outside this graphics pass. Blender's Comparison/classic.jpg is a geometry check only.

**Sync and test Classic** from this folder on the Mac. Preserve local work first, then fast-forward from the prototype branch. Use the enhanced build with a fresh ID. Close the project in the editor before batch mode. Stop on errors, resolve Unity issues and repeat with a fresh ID after any rebuild.

```bash
lab=Tools/benchmark/lab.sh
run=classic-$(date +%Y%m%d-%H%M%S)
bash "$lab" "$run" build plus
bash "$lab" "$run" native plus captureClassic
bash "$lab" "$run" native plus captureWalk
grep 'Classic walk passed' "BenchRuns/$run/captureWalk.log"
bash "$lab" "$run" movies
bash "$lab" "$run" native plus classic
bash "$lab" "$run" stats
```

Verify the crossing and stair tests pass in the capture log. Check the ten actual Metal frames in BenchRuns/$run/media, including stairs, all bridge approaches, sky orientation, foliage transparency, falls and stone highlights. Inspect a live walk to all four islands for camera obstruction, edge sticking, foot height and any z-fighting. Confirm the environment shader compiles and the player builds without missing assets. Check load time and peak memory on first play. Cloud has verified export, syntax and Blender rendering only.

The classic benchmark uses the crowded E combat camera with the new world loaded, three 60-second samples for each combination of 1080p and 4K, uncapped and 120 FPS, after 15 seconds of warmup. This measures the offscreen renderer. Keep it separate from windowed FPS, web parity claims and mobile measurements. Compare to previous enhanced E with those limitations. Include median FPS, 1% lows, p99, GPU time, draw calls and triangles. Share compact screenshots, a reviewed summary and notes here on this branch. Keep raw traces, apps and video local. Do not delete old reports.

## HD map • ported from the web

Balanced, high and ultra now show the web game's HD map. Previous keeps the older scenery. Use `-classicMap` or `VAULT_MAP=classic` to compare. `HdCodec.cs` unpacks the web files, `HdMap.cs` draws them, `HdPlay.cs` connects them to the game, and the shaders are in `Resources/HD`. Collisions still come from the Classic model and Obstacles.json, whose looks are hidden. Refresh the files with `Tools/hd/refresh.py` after the web map changes.

Checked without Unity: the C# compiled against older Unity 2021 references, all 33 shader versions compiled with a generic HLSL compiler, and the loader's own draw list was replayed in a browser next to the web map for the 19 inspect views. Not checked: Unity import, Metal, blending of water, mist and glow against the scene, real shadows and speed. Characters, Guardians, gear and gems still have their earlier look, and web-only gameplay is still missing.

## Phones • iPhone and Android builds

`Assets/Editor/VaultBuild.cs` builds the phone players (menu Vault Rush › Build iPhone / Build Android, or `-executeMethod VaultBuild.IOS` / `VaultBuild.Android`). It sets landscape only (either way round), full screen into the safe area, the app name **Vault Rush**, bundle ID **com.krankspwns.vaultrush** (the Expo app has none; override with `VAULT_BUNDLE_ID`), IL2CPP ARM64 and Internet permission on Android, and the enhanced pipeline of the Mac's plus build. Every player setting is put back after the build, and `Tools/phones/build.sh` restores committed ProjectSettings if Unity still rewrites them and they were clean before. `Assets/Phone.cs` keeps phones landscape, at 60 FPS (Unity's phone default is 30) and on the Ultra quality level the Mac's Balanced was checked at. On phones Encounter starts in room mode with Balanced, and the entry card, lobby and menus take touch through Unity's touch-to-mouse simulation.

Install Unity Hub's iOS Build Support and Android Build Support (with OpenJDK, SDK and NDK) for 6000.0.62f1 and Xcode. Signing comes only from the environment. Never put a team ID, keystore or password in the repo, a commit or a report. Use a fresh ID each time, from prototypes/vault-rush.

```bash
run=phones-$(date +%Y%m%d-%H%M%S)
# iPhone: an Xcode project. Without VAULT_IOS_TEAM_ID choose the team in Xcode's Signing tab.
VAULT_IOS_TEAM_ID=YOURTEAMID bash Tools/phones/build.sh "$run" ios
open "BenchRuns/$run/ios/Xcode/Unity-iPhone.xcodeproj"   # select the iPhone, then Product › Run
# Android: a debug-signed APK for a test phone with USB debugging on.
bash Tools/phones/build.sh "$run" android
adb=/Applications/Unity/Hub/Editor/6000.0.62f1/PlaybackEngines/AndroidPlayer/SDK/platform-tools/adb
"$adb" devices
"$adb" install -r "BenchRuns/$run/android/VaultRush.apk"
"$adb" logcat -s Unity
```

For a release Android build keep the keystore outside the checkout (the script refuses one inside it) and type the passwords without echo: `read -rs VAULT_ANDROID_KEYSTORE_PASS; export VAULT_ANDROID_KEYSTORE_PASS`, then `VAULT_ANDROID_KEYSTORE=~/Keys/vaultrush.keystore VAULT_ANDROID_KEY_ALIAS=vaultrush VAULT_ANDROID_BUNDLE=1 VAULT_BUILD_NUMBER=2 bash Tools/phones/build.sh "$run" android` makes `VaultRush.aab`. `VAULT_DEVELOPMENT=1` makes a development player for logs and the profiler. `VAULT_VERSION` and `VAULT_APP_NAME` override the version and name.

The owner provides an Apple ID in Xcode (a free personal team installs on their own iPhone for seven days; TestFlight needs the paid Apple Developer Program), the team ID, an iPhone with Developer Mode on and the Mac trusted, an Android phone with USB debugging, and for Google Play a Play Console account and a backed-up upload keystore.

Not verified: no Unity, Xcode or device has run any of this. Check that both players build without shader errors (Vulkan, with the GLES3 fallback, and Metal), that the app opens in landscape and never rotates to portrait, that the entry card sits inside the notch and home indicator on iPhone and the cutout on Android, that taps work on Create room, Map, Sign in and the name and room fields with the phone keyboard, the frame rate on the lobby, memory and load time on first play, and heat after ten minutes. **Choose the server when building:** without `VAULT_TEST_HOST` a phone plays on the live servers. For a test, use the Wi-Fi server below. No URL scheme is registered, so the Expo app keeps `krankspwns`.

### Phone test on your own Wi-Fi

`VAULT_TEST_HOST` bakes the Mac's private address into the build. That build can't reach the live game servers, shows "Test server" on the entry card, and refuses any public address. The phone and Mac must share a trusted Wi-Fi. Rooms live in memory only. Do not sign in: accounts still use the live site. Do not ship a test build.

```bash
ip=$(ipconfig getifaddr en0)   # or the interface that is on the Wi-Fi
(cd ../../server/vault && npm ci)   # once per checkout
node Tools/net/local.cjs --lan "$ip"   # keep running; allow incoming connections if macOS asks
# In another shell, with the same ip:
VAULT_TEST_HOST="$ip" bash Tools/phones/build.sh "phones-$(date +%Y%m%d-%H%M%S)" ios   # or android
```

On iPhone, allow Local Network when asked, then press Retry server. If the Mac's address changes, build again. Turn on the performance monitor in Settings to read FPS. Check: the log names the test server, a full match with one other player, stick, aim and two buttons held together, HUD clear of the notch, the slide and stick near the edges not triggering the home swipe, backgrounding for 20 seconds and returning, Classic and HD, FPS at the start and after ten minutes, heat, and memory. Checked without Unity: address rules and a two-player match over a private address. The editor build code has not run.

## Voice • LiveKit add-on

Room voice (`RoomVoice.cs`, `Voice/`) compiles only when LiveKit's Unity SDK is in the project (version define `VAULT_LIVEKIT`). Without it the game builds and plays, and the voice button says voice is unavailable. The SDK is not in `Packages/manifest.json` by default, because hd-play-011 showed that a failed Git resolve stops the whole project from compiling: on the Mac, Package Manager's Git hit an x86_64 versus arm64 `xcrun` mismatch, and Git LFS was not installed.

To turn voice on: install Git LFS, check that `xcrun --find git` works for an arm64 shell, run `bash Tools/voice/add-livekit.sh`, and open the project once. Unity's bundled Package Manager runs as x86_64, so its Git must be able to run that way, or be pointed at an arm64 Git, as the hd-play-011 LiveKit retry did for one process. A Mac build then gets the SDK's native library put in the app and signed ad hoc by `Assets/Editor/VaultVoiceBuild.cs`, and the camera usage line the SDK needs is set in the project settings; the game never asks for the camera. Voice also needs a LiveKit project, with `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` set wherever the room grants are made.

## 1 January 2027 • Classic and iOS 15

Use the opt-in SDK for local voice builds. LiveKit Unity v2.2.0 ships an iOS static archive whose linked objects triggered 104 newer-target warnings per game with Xcode 27.3. The pinned Rust submodule built with IPHONEOS_DEPLOYMENT_TARGET=15.0 cleared these warnings on all three unsigned device builds. The Mac check used Rust 1.97.1, the aarch64-apple-ios target and the locked source dependencies. Keep this build outside Git.

    bash Tools/voice/ios15.sh "$CLEAN_LIVEKIT_CHECKOUT" "$NEW_OUTPUT_DIRECTORY"

Point the local Unity package reference at the resulting sdk folder. For Crown Clash and Last Train set LIVEKIT_UNITY to that folder and VOICE_SOURCE to the Vault Unity6/Assets/Voice directory. Do not run add-livekit.sh afterwards because that script selects the prebuilt archive again. This verifies linking, not microphone behavior. Apple signing, on-device interruption handling, store artwork and older hardware still need validation.

## Phase 7B · Mac follow-up

See the [slow-load regression and Classic/HD captures](Reports/Phase7B/README.md). Repeat the delayed-load fixture before changing snapshot delivery.

### Mac · Phase 2 lighting · 2027-01-02

[Metal review, paired screenshots and all 24 runs](Reports/Phase2Lighting/README.md). High retains the existing HD film curve, reduces aerial haze and adjusts gold, glow, shadow bias and runtime grading. The HD 120 FPS cap measured 119.18 at 1080p and 117.60 at 4K. Watch rare 1080p spikes, 4K pacing, forge shadow detail and the bright diamond pedestal. Classic was checked visually. Retest Ultra and mobile separately. No gameplay, networking or relay changes.

## Fixes from the Mac check · 2 January 2027

[What was fixed, side-by-side pictures and what still differs](Reports/ClassicFix17/README.md).

### HD detail pass following ClassicFix17

[Metal comparisons and image metrics](Reports/HDDetail17/README.md) against e27b0391. Reduced pedestal flare, corrected texture interpolation across widening falls, added finer currents on High and Ultra, and opened up dark Inferno surfaces. 86 camera pairs, including 19 unchanged Classic frames. Still capture verification only. Check flow in motion and performance on devices separately.

### Menus, HUD and Classic gold following ClassicFix17

[What was fixed, side-by-side pictures and what still differs](Reports/MenuMatch18/README.md).

### Classic stone, logo and first screen following MenuMatch18

[What was done, side-by-side pictures and what was not tested](Reports/MenuMatch19/README.md).
