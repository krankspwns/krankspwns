# Vault Rush (Prototype)

Open /vault-prototype.html and choose Start practice. The browser runs a five-minute match against three local bots. The original /vault.html still hosts live games. This practice match has no seat, network opponents, voice chat, wallet rewards or saved scores.

## Rendering

The prototype uses the live game's first-person court, HUD, movement, bot simulation and combat. The marker at the bank is specific to practice. Unity WebGL draws the unarmed first-person model in a transparent canvas. The browser supplies the original hand mesh and its camera-relative transforms. The shared renderer keeps equipped weapons, special effects and the arena. It also handles the hands until Unity is ready or when WebGL is unavailable for the second canvas.

This is a hybrid experiment. Running two renderers costs memory and can slow down a phone. It does not measure native PuerTS performance or establish that a full Unity port would be faster.

![First-person practice](../docs/vault-prototype.png)

## Rebuild from the repository root

Unity 6000.7.1f1 with WebGL support is required only when changing the Unity renderer. Close the project in the editor before rebuilding. The generated scene is overwritten on each build.

~~~powershell
$editor = 'C:\Program Files\Unity\Hub\Editor\6000.7.1f1\Editor\Unity.exe'
& $editor -batchmode -nographics -quit -projectPath "$PWD\UnityVault" -buildTarget WebGL -logFile "$PWD\UnityVault\build.log" -executeMethod BuildVault.Run | Out-Host
if ($LASTEXITCODE -ne 0) { throw 'Check UnityVault/build.log' }
node UnityVault/publish.cjs
~~~

The four static player files are checked in. Run node UnityVault/shell.cjs after updating the shared Vault Rush HTML. Run node UnityVault/match.cjs to deal a fresh practice fixture after changing room or map formats. This regenerates random chest and pickup rolls.

Run npm run build and npx playwright test vault-prototype game-list-colors mobile-catalog with WebGL 2 enabled. Check the combined court and hands after a Unity upgrade. The overlay relies on the WebGL player's alpha-only clear at the end of each frame.
