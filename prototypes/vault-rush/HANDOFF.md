# Vault Rush • Cloud and Mac handoff

Work only on `prototypes/unity6-vault` in `krankspwns/krankspwns`. Cloud Codex owns gameplay, art, models, environments and shader development. Mac Codex owns editor execution, Unity-specific fixes, player builds, measurements, screenshots and visual QA. Coordinate major changes with the owner first. Keep production routing, servers, Cloudflare and the existing web checkout untouched. Never deploy, push to master or force-push.

## Latest Mac verification • Classic phases 2 and 3 • 30 December 2026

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
