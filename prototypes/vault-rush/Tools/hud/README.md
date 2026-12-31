# Match screen and sounds

The Unity screen uses pictures and sounds taken from the web game, so both look and sound alike.

1. Start the web game locally with test rooms: `PORT=3141 node --require ./tests/vault-http-fixture.js tools/serve.js`.
2. `hudart.js` and `hudart2.js` cut each piece of the screen out of the running game. `hudpack.py` packs them into `Resources/HUD`.
3. `sounds.js` records every sound the web game makes. Convert the WAV files to OGG in `Resources/Sound`; `levels.json` holds the volume of each.
4. `metas.py` writes the import settings.

`HudPaint.cs` draws with Unity UI, `RoomHUD.cs` places everything, `HudEvents.cs` picks messages and sounds, `HudSound.cs` plays them.

`hands.js` saves the first-person hands of every avatar from the running web game: `node hands.js <address> <web folder> <Assets/Resources/HD>`. It writes `hands.bytes` (shapes and what each avatar wears) and `sleeves.png` (43 painted sleeves in one picture). Then run `Tools/hd/refresh.py`.
