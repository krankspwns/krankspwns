# Vault Rush • Golden Guardian lab

An offline Unity 6 URP encounter alongside a web baseline. It uses the Vault Rush models and outfit meshes exported from revision `a967d6ba`. There is no server connection, account, Rust backend, item system or island power system in this prototype. Damage and animation timing are local to this demo.

## Mac Studio

From this directory run `bash mac-setup.sh`. The script creates a clean web snapshot in WebClassic/game from this clone, opens Comparison/index.html and looks for Unity 6 installed by Unity Hub. No services or login items are installed. If Unity is missing, install Unity Hub and Unity 6 LTS for Apple silicon, sign in and activate a suitable license, then run the command again. The project targets 6000.0.62f1. A newer Unity 6 editor may prompt to upgrade the isolated project. For a custom editor path use Hub's Add project from disk on the Unity6 folder.

Allow package resolution and script compilation to finish. The editor bootstrap creates the URP assets and Encounter scene. The scene builds its geometry at runtime, so press **Play** and focus the Game tab. If the scene is blank use **Vault Rush → Open encounter** before Play. Use a landscape Game view and classic input handling (Input Manager or Both).

| Controls | Action |
| --- | --- |
| WASD | Move |
| Left Shift / Space | Dash / jump over the slam |
| Left click or F | Punch within 3 units |
| 1 / 2 / 3 | Swap Fox, Panda and Rabbit with shared health |
| R / P | Restart / capture |

Only the selected avatar fights. Break the Guardian's 150 HP before losing your 100 HP. Jump over the impact or leave the orange circle.

**Comparison** starts with a Chromium capture of the web replay and a Blender asset render. Press Play once and then click **Refresh Unity capture** in the comparison page to see Comparison/Unity.png instead. P replaces the capture. These are different scenes and camera angles, unsuitable for FPS comparisons.

**WebClassic** can run separately with Node 22 and npm via `bash WebClassic/run.sh`. Visit [the local replay](http://127.0.0.1:3092/vault/guardian-replay.html?skill=titan). This uses the isolated web copy and loopback port 3092.

## Assets

The included model files need no Blender installation. To regenerate them from the repository root, install npm dependencies and Playwright Chromium, build and serve the original web client on localhost:3000, then run `node prototypes/vault-rush/Tools/export.cjs`. Use BASE_URL for a different local port. Run `blender -b -P prototypes/vault-rush/Tools/preview.py` to validate the bundles and reproduce the reference render. The Blender image checks model transfer only. Unity uses a separate real-time shader and C# poses.

## Classic map

Interactive Play now loads the four-island Classic environment. Press **M** to see the map or **Q / E** to orbit the camera. Walk diagonally from the center toward each bridge. See [the Mac handoff](HANDOFF.md) for native captures and benchmarks. [Blender geometry preview](Comparison/classic.jpg) uses the same mesh bundle as Unity. The two renderers have separate materials and lighting.

To regenerate, run the web build and local server as above. Run `node Tools/classic.cjs` followed by `node Tools/classic-layout.cjs` from this directory with Playwright Chromium available. The exporter takes the original WebGL scene before frustum clipping, flattens transforms per batch, and packages geometry and textures. Horizon.jpg is the existing HD sky converted from WebP for Unity. Use `blender -b -P Tools/preview.py -- --classic` to inspect the result.
