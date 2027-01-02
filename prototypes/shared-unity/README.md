# Shared Unity roster v1

Single conversion owner on prototypes/unity6-avatars. Crown and Train branch from this commit. Consume updates from that branch, never convert per game. The 46 gzip .bytes files are source artwork for Resources/Roster, compatible with the existing prototype reader. A Vault owner can import this directory independently. No changes to Vault are required here.

From repository root run `node prototypes/shared-unity/validate.cjs`. To regenerate only after a source change, install locked npm dependencies and Playwright Chromium then run `node prototypes/shared-unity/export.cjs`. The converter uses local web models, procedural outfits and rig joints at 1.6 standing height. It retains base textures and sockets. The fitting room uses local Idle, Walk, Celebrate and Jump clips. Jump and Celebrate return to Idle. Regenerate all four together with `node prototypes/shared-unity/export-motion.cjs` and verify with `--check`. Morph playback, accessory combinations and inventory authorization remain open. These are local previews, never an entitlement grant.

The shared desktop harness renders a table with the built-in Unity pipeline. It starts one private Node process over stdin/stdout and clears its environment. Use the launcher from a trusted checkout. The app requires the launcher and source tree. No network, server, account or storage setup. Run only one Mac task at a time including external Vault runs. The lock coordinates these two launchers only. Reserve the Mac with its operator before starting.

## Fitting room motion

Run `node prototypes/shared-unity/export-motion.cjs --check` from the repository root with Playwright Chromium available. Set `CHROMIUM_PATH` to use an installed Chromium. The exporter reads the local character files and animation code, checks the roster hierarchy and tests reconstructed world transforms at 17 times per clip. Omit `--check` to regenerate after changing the source models or clips. Run `dotnet run --project prototypes/shared-unity/Tests/Collection.csproj` for the resource and interpolation checks. Native player testing is still required.

## Accessory inspection

Open Characters, Shop or Royal Shop and choose Accessories. Drag the model or use Shift with the left and right arrows to turn it. Home faces forward. Unmodified arrows browse the current list. Escape closes the accessory viewer. Dragging captures one pointer until release or cancellation. Motion off disables automatic rotation. Inspection is local and leaves equipment, purchases and room messages unchanged.

Run `CHROMIUM_PATH=/usr/bin/chromium node prototypes/shared-unity/export.cjs --gear --check` from the repository root with Playwright and Chromium. This checks the 14 converted models against the legacy GLBs and the shared catalog. Omit `--check` to regenerate the accessory files after a source change. Select Try on to see the item on the current character. Idle, Walk, Celebrate and Jump animate the selected character with the item attached. Motion off shows a still pose. Item only returns to the standalone view. Trying on an item is a local preview and makes no change to inventory or equipment.

Run `CHROMIUM_PATH=/usr/bin/chromium node prototypes/shared-unity/export-tryon.cjs --check` to verify all 644 fits. The exporter calls the legacy fitting function for every pair and compares converted vertices in the rest pose and at 17 times per animation. It measures separate framing for jumps and the other three clips. Run the motion export check as well to verify the joint transforms used by the player. The socket and the accessory keep separate transforms to preserve nonuniform scaling. After changing either roster or accessory geometry, regenerate both asset sets as needed before regenerating GearFits.json without `--check`.

## Native builds and opt-in voice

Use Unity 6000.0.62f1. Run from the Arcade or matching game checkout. The launcher takes a fresh staging directory and the shared Unity lock. No room address, account, signing identity or server key is bundled.

```sh
bash prototypes/shared-unity/build-client.sh crown-clash StandaloneOSX
bash prototypes/shared-unity/build-client.sh last-train iOS
```

Use the editor with matching platform support via UNITY. For optional voice set LIVEKIT_UNITY to a local LiveKit Unity v2.2.0 SDK checkout (ff76216 with Git LFS binaries). Set VOICE_SOURCE to the absolute Unity6/Assets/Voice directory of a separate Vault Rush prototype checkout (tested at 1a8779ae). The build reuses that adapter and its macOS packaging hook without changing either checkout. The iOS output is an unsigned Xcode project. Android is an unverified build path.

The launcher can supply PARTY_ROOMS_URL to select an existing room service. Only HTTPS or loopback HTTP is accepted. With no saved or supplied URL, play practice. Use -partyMultiSeat for temporary desktop seats. The loopback fixture does not issue LiveKit grants. No microphone is requested on its missing-grant path. Never put service credentials in the client.

Crown voice uses the voice action. Last Train uses call during authorized discussion or night team phases. Hiding the table or leaving the allowed phase ends voice. Mute and End voice replace the audio preferences while in a call. Physical audio, interruption behavior, signing and mobile ergonomics still require device verification.

### Native room builds

Use a clean checkout of the game branch with its matching shared-unity folder. The standalone launcher creates a fresh project for each run. Leave PARTY_BUILD_ROOMS_ORIGIN unset for offline practice. For a test build, provide the developer-approved HTTPS origin of a staging service, with no path, credentials, query or fragment. This value is public inside the player. Do not use production. Mobile ignores the desktop launcher and saved address. Desktop tests can still use PARTY_ROOMS_URL with an HTTP loopback fixture.

    dotnet run --project RoomConfigTests/Config.csproj
    bash build-client.sh crown-clash Android
    bash build-client.sh last-train iOS

Run from prototypes/shared-unity, one at a time. For voice, set LIVEKIT_UNITY to the absolute path of a Git LFS checkout of livekit/client-sdk-unity v2.2.0 (ff762163) and VOICE_SOURCE to the absolute path of prototypes/vault-rush/Unity6/Assets/Voice in a separate prototypes/unity6-vault checkout at 88861265. Its sibling Editor/VaultVoiceBuild.cs is required. Omit both variables for practice without voice. Unity 6000.0.62f1 needs Android support, SDK 36, NDK r27c and Java 17 for Android or iOS support and Xcode for iPhone.

With a service configured, open Settings from the Crown Clash hand or use the Last Train role menu, then choose Online room. Verify create and join with two devices, background and resume, leave, expire the old seat and retry. Install against a second service and verify that no seat is sent from the first. Old unscoped seat preferences are ignored, so use the room rejoin code once after upgrade. Saved tokens are still in PlayerPrefs. Review secure storage before a public release.

## Switching game, shop and voice

`RoomSwitch.cs` moves a whole room between Crown Clash and Last Train in one app; set `PARTY_WITH` to the other game's `Native` folder when building. `TableVoice.cs` draws the voice button, and `voice.sh` adds the voice package to a build. Keep this folder identical on both branches.
