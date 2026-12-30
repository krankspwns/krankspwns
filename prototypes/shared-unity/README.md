# Shared Unity roster v1

Single conversion owner on prototypes/unity6-avatars. Crown and Train branch from this commit. Consume updates from that branch, never convert per game. The 46 gzip .bytes files are source artwork for Resources/Roster, compatible with the existing prototype reader. A Vault owner can import this directory independently. No changes to Vault are required here.

From repository root run `node prototypes/shared-unity/validate.cjs`. To regenerate only after a source change, install locked npm dependencies and Playwright Chromium then run `node prototypes/shared-unity/export.cjs`. The converter uses local web models, procedural outfits and rig joints at 1.6 standing height. It retains base textures and sockets, without web animation clips, morph playback, accessory combinations or inventory authorization. These are local previews, never an entitlement grant.

The shared desktop harness renders a table with the built-in Unity pipeline. It starts one private Node process over stdin/stdout and clears its environment. Use the launcher from a trusted checkout. The app requires the launcher and source tree. No network, server, account or storage setup. Run only one Mac task at a time including external Vault runs. The lock coordinates these two launchers only. Reserve the Mac with its operator before starting.
