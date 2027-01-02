# Last Train · lounge build check
Tested a11ce5ad7cbaf12965a01fbcd15e6c012d210294 · Unity 6000.0.62f1 · Mac standalone Metal · **PASS**

Built with the shared launcher in a fresh worktree. Used a local QA capture driver in ignored staging assets and a loopback room with seven bots. Web on left and Unity on right, 1688 × 780 sources. Same local seat in discussion, independent clocks. This checks button availability and layout only. No microphone, voice transport or live service exercised.

### LIVEKIT_UNITY unset · PASS
Unity hides the voice control. The hint region reclaims its space and the centered hint shifts left. Web retains its voice option.
![Disabled](off-lounge.jpg)

### LIVEKIT_UNITY set · PASS
Unity shows Join voice and reserves space for it.
![Enabled](on-lounge.jpg)

Both builds succeeded. CS8321 for unused Tools in TrainJourneyOverlay.cs on both, plus CS0618 obsolete API warnings with LiveKit. No player exceptions observed. The first web attempt lacked generated avatar-art.js (AvatarArt undefined and a tool property error). Rebuilding web assets with npm run build resolved it. No browser errors on either recapture. Crowded speech bubbles can overlap near the top in both versions.
