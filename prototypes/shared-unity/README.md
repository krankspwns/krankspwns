# Shared Unity roster v1

Single conversion owner on prototypes/unity6-avatars. Crown and Train branch from this commit. Consume updates from that branch, never convert per game. The 46 gzip .bytes files are source artwork for Resources/Roster, compatible with the existing prototype reader. A Vault owner can import this directory independently. No changes to Vault are required here.

From repository root run `node prototypes/shared-unity/validate.cjs`. To regenerate only after a source change, install locked npm dependencies and Playwright Chromium then run `node prototypes/shared-unity/export.cjs`. The converter uses local web models, procedural outfits and rig joints at 1.6 standing height. It retains base textures and sockets. The fitting room uses local Idle, Walk, Celebrate and Jump clips. Jump and Celebrate return to Idle. Regenerate all four together with `node prototypes/shared-unity/export-motion.cjs` and verify with `--check`. Morph playback, accessory combinations and inventory authorization remain open. These are local previews, never an entitlement grant.

The shared desktop harness renders a table with the built-in Unity pipeline. It starts one private Node process over stdin/stdout and clears its environment. Use the launcher from a trusted checkout. The app requires the launcher and source tree. No network, server, account or storage setup. Run only one Mac task at a time including external Vault runs. The lock coordinates these two launchers only. Reserve the Mac with its operator before starting.

## Fitting room motion

Run `node prototypes/shared-unity/export-motion.cjs --check` from the repository root with Playwright Chromium available. Set `CHROMIUM_PATH` to use an installed Chromium. The exporter reads the local character files and animation code, checks the roster hierarchy and tests reconstructed world transforms at 17 times per clip. Omit `--check` to regenerate after changing the source models or clips. Run `dotnet run --project prototypes/shared-unity/Tests/Collection.csproj` for the resource and interpolation checks. Native player testing is still required.

## Accessory inspection

Open Characters, Shop or Royal Shop and choose Accessories. Drag the item, use the arrow keys to browse, or press Escape to return to the character. Motion off disables automatic rotation. Inspection is local and leaves equipment, purchases and room messages unchanged.

Run `CHROMIUM_PATH=/usr/bin/chromium node prototypes/shared-unity/export.cjs --gear --check` from the repository root with Playwright and Chromium. This checks the 14 converted models against the legacy GLBs and the shared catalog. Omit `--check` to regenerate the accessory files after a source change. The standalone models are centered for inspection and still need socket alignment for wearable equipment.
