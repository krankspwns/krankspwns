# Web comparison 02 · six Unity browser builds

**Keep legacy available.** All six WebGL players now enter gameplay in Chrome. Crown Clash, Last Train and Hidden Alliance finished shared matches. Vault Rush reached real-time two-player combat on both maps. Its first download and HD transition are still too heavy to recommend switching over.

[Previous run](../WebCompare01/README.md) at `c35214ad` · branch `test/unity-web-compare` · changes `f3312dab662c2f011845b96826f38cb1d10ea573`. All checks used local fixtures and guest aliases. No production routing, live accounts or deployment.

## What changed

| Game | Browser evidence | Remaining limits |
|---|---|---|
| Crown Clash | [Three quick taps](touch.jpg) placed 3/7 instead of 0/7. Completed 3, 7 and 12-seat rooms using touch to place the Unity cards. Changed tie ordering to penalty, rows lost, then name. Both 12-seat podiums showed Bao, Ash and Kai. Reload returned to results. | IMGUI release events can lose the touch ID. The fix keeps multi-touch and cancellation guards. More device testing is needed for drag gestures and international name sorting. Some effects are darker. |
| Last Train | A five-seat Quick Journey ended in a Saboteur win. A second touch run restored the train after refresh and reached the cabin. [Night lighting](train.jpg) now uses a single canvas display correction. | The two cabin captures have different roles and HUD controls. Results still have a different layout. |
| Hidden Alliance | Two deals ended with Reed and Nora tied on 4. After fixing an uninitialized clock on resume, a separate [reload](rejoin.jpg) returned to the active auction without the earlier null-function crash. | The compact hand, results screen and menus still differ from the scrolling legacy layout. |
| Vault Rush | [Classic and HD](vault.jpg) both reached gameplay. Unity created, a legacy guest joined, the host started, touch moved the Unity player and the legacy player moved by keyboard. [Portrait prompt](rotate.jpg) covers the cropped view. | Only local two-player starts and movement. No full timer, results, network interruption or public matchmaking test. No translated Vault gameplay UI. |
| Joker Bomb | [Touch practice](practice.jpg) entered the arena. No previous missing-collider messages. | No legacy version. Smoke test only. |
| Museum Hide and Seek | [Touch practice](practice.jpg) entered the museum with the HUD and joystick visible. No previous missing-collider messages. | No legacy version. Smoke test only. |

[Chinese before and after](chinese.jpg) · [Simplified and Traditional menus in five games](traditional.jpg) · [New games in Chinese and in play](locale.jpg) · [Reconnect checks](rejoin.jpg)

The browser builds use a licensed Noto Sans SC subset instead of relying on OS fonts. Verified actual rendered menus in both variants. This does not verify every sentence, name or chat glyph. Shared desktop styling now sizes the canvas to the viewport and removes the Unity footer. Games may still letterbox internally.

![Legacy left and Unity right in the same rooms](match.jpg)

Each row compares different players. Camera, private cards, roles, random outcomes across runs and animation timing can differ. The Vault row uses Classic on both sides. In the separate HD run only the Unity client selected HD.

## Initial transfer and startup

Mac Studio, Apple M5 Ultra, 256 GB, arm64. Unity 6000.0.62f1 WebGL in headless Chrome 159.0.8154.113 with ANGLE Metal requested. Fresh browser contexts, local HTTP, DPR 1. Phone used Android user agent and touch emulation, landscape 844 × 390 and upright 390 × 844. Desktop was 1440 × 900. No physical phone test.

| Game · desktop comparison | Before MB | After MB | Saved | Before → after phone UI ms | Legacy phone MB |
|---|---:|---:|---:|---:|---:|
| [Crown Clash](crown-clash-desktop.jpg) | 130.64 | 85.30 | 34.7% | 2849 → 2807 | 1.40 |
| [Last Train](last-train-desktop.jpg) | 109.59 | 67.55 | 38.4% | 2814 → 2799 | 2.97 |
| [Hidden Alliance](bridge-desktop.jpg) | 75.38 | 30.13 | 60.0% | 2611 → 2548 | 1.05 |
| [Vault Rush](vault-desktop.jpg) | 188.26 | 124.69 | 33.8% | 4331 → 3367 | 9.99 |
| [Joker Bomb](joker-bomb-desktop.jpg) | 72.67 | 31.83 | 56.2% | 2605 → 2553 | — |
| [Museum Hide and Seek](museum-hide-desktop.jpg) | 72.71 | 31.32 | 56.9% | 2598 → 2558 | — |

Entry MB uses encoded navigation and resource bodies through the initial idle sample on landscape phone. The five party games fetch models from a 46-character library as needed. The 12-seat Crown run transferred 102.54 MB through results. The separate Vault HD bundle is 69.74 MB, bringing observed HD socket play to 194.46 MB, above the old stalled entry. A roughly 3-second worst animation-frame interval occurred during HD startup and transition sampling. The lighting download is deferred, not eliminated.

### Repeat browser measurements

| Game | View | Client | MB | First UI ms | Idle mean / worst ms | Startup worst ms | JS heap MB |
|---|---|---|---:|---:|---:|---:|---:|
| Crown Clash | 844 | web | 1.40 | 72 | 16.67 / 16.8 | 16.7 | 4.1 |
| Crown Clash | 844 | unity | 85.30 | 2807 | 16.67 / 16.8 | 150.0 | 96.6 |
| Crown Clash | 1440 | web | 1.40 | 55 | 16.67 / 16.8 | 16.7 | 4.0 |
| Crown Clash | 1440 | unity | 85.30 | 3083 | 16.67 / 16.8 | 150.0 | 96.7 |
| Last Train | 844 | web | 2.97 | 58 | 16.67 / 16.8 | 16.7 | 3.3 |
| Last Train | 844 | unity | 67.55 | 2799 | 16.67 / 16.8 | 216.7 | 71.3 |
| Last Train | 1440 | web | 2.97 | 57 | 16.67 / 16.8 | 16.7 | 3.2 |
| Last Train | 1440 | unity | 67.55 | 2842 | 16.67 / 16.8 | 216.8 | 71.3 |
| Hidden Alliance | 844 | web | 1.05 | 46 | 16.67 / 16.8 | 16.7 | 3.2 |
| Hidden Alliance | 844 | unity | 30.13 | 2548 | 16.67 / 16.8 | 150.0 | 32.2 |
| Hidden Alliance | 1440 | web | 1.05 | 45 | 16.67 / 16.8 | 16.7 | 3.1 |
| Hidden Alliance | 1440 | unity | 30.13 | 2603 | 16.67 / 16.8 | 150.0 | 38.1 |
| Vault Rush | 844 | web | 9.99 | 548 | 16.67 / 16.8 | 266.7 | 142.4 |
| Vault Rush | 844 | unity | 124.69 | 3367 | 16.67 / 16.8 | 783.3 | 140.0 |
| Vault Rush | 1440 | web | 9.99 | 517 | 16.67 / 16.8 | 250.0 | 61.3 |
| Vault Rush | 1440 | unity | 124.69 | 4163 | 16.67 / 16.8 | 1233.2 | 137.2 |
| Joker Bomb | 844 | unity | 31.83 | 2553 | 16.67 / 16.8 | 200.0 | 44.1 |
| Joker Bomb | 1440 | unity | 31.83 | 2652 | 16.67 / 16.8 | 216.7 | 28.2 |
| Museum Hide and Seek | 844 | unity | 31.32 | 2558 | 16.67 / 16.8 | 200.0 | 43.1 |
| Museum Hide and Seek | 1440 | unity | 31.32 | 2682 | 16.67 / 16.8 | 233.3 | 43.8 |

One sample per page. First UI uses a visible legacy control or completion of the Unity loader plus a colour threshold. It does not measure first accepted input. The threshold missed Vault's deliberately dark portrait prompt, verified visually. Idle samples use five seconds of requestAnimationFrame callbacks. The 60 Hz ceiling hides rendering differences. JS heap excludes much of WASM and GPU memory. Other local builds and checks overlapped parts of the run. Treat timings as indicative.

## Verification notes

- Tested local HTTP fallback first, then the real in-memory Vault server and ephemeral local gateway. Both browsers received at least 550 WebSocket frames each on both map runs. Unity used a browser WebSocket plug-in, UnityWebRequest and player-loop scheduling. WebGL foliage uses texture reads in place of structured buffers. [Reproduction steps](../../Web/README.md).
- Chrome still logged unsupported CoreCopy and HDRDebugView shader warnings in Vault, and unavailable screen.orientation.lock on emulated mobile. No pink failure observed in the sampled play views. The other five landscape entry logs were clear. Shared asset validation passed 46 roster and 14 gear files. The loopback room regression script completed both of its games.
- The three shared match tests were staged during development. The 12-seat finish includes the podium fix. The Train match preceded the lighting and caption changes, checked separately. The full bridge match preceded the clock correction, checked by reloading a new active auction. Earlier evidence is retained where the later check covered a different path.
- **Not tested** on physical iOS or Android, a constrained mobile connection, long-running socket recovery, or a complete replay of every secondary button, rule variant, translation and tap. Vault networking intentionally accepts only the local comparison service. Known exclusions remain account and friend features, Train automatic chat translation and the intentionally removed Crown Classic view.

[Desktop gameplay and HD entry](desktop-play.jpg) · [Joker Bomb and Museum before and after](practice.jpg)

The desktop comparison includes a legacy Crown overlay during the deal. The desktop Vault HD frame was retaken using the visible desktop button after the phone-derived coordinates missed. Legacy shows three gems around the fox, while Unity shows one overhead. The two shots were captured independently. The portrait detector result above was recorded as false and confirmed manually.
