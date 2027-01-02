NEXT_CHECK

## HD play 011 · review

Request and tested source both match `8f316983ae83c0764745e261819167ded6beded9`. The run stopped before compiling: Package Manager couldn't resolve LiveKit's Unity SDK from Git, because Git's `xcrun` wanted x86_64 while the Mac's Command Line Tools are arm64 only, and Git LFS isn't installed. No player was built, so C1 to V1 were not reached.

- **LiveKit taken out of the default manifest.** A failed Git package resolve stops the whole project, so `io.livekit.livekit-sdk` is no longer in `Packages/manifest.json`. Voice compiles only once it is added with `Tools/voice/add-livekit.sh` on a machine with working Git and Git LFS (see HANDOFF.md). Without it the voice button says voice is unavailable.
- **The Mac's Git toolchain is left as it is.** Changing the Mac's Command Line Tools or installing Git LFS is a setting on the device, so it is the owner's call.

hd-play-012 repeats hd-play-011's checks on the project without LiveKit.
