# Vault Rush · hd-play-011 · quick

Apple M5 Ultra, 256 GB, macOS 27.2.1. Unity 6000.0.62f1 ran natively on arm64. The single quick run exited 1. No timed suite ran.

- **Q1 failed.** The web decoder passed, movement samples ran and C# fixtures reported OK in hd-play-011.log. In build-plus.log, Unity Package Manager failed to resolve io.livekit.livekit-sdk v2.2.0 from Unity6/Packages/manifest.json. Its Git command failed because xcrun required x86_64 while the installed libxcrun.dylib contains only arm64 and arm64e, confirmed with file. Git LFS was unavailable (git lfs version returned unknown command). The observed failure was the architecture mismatch. Check the Git and Command Line Tools architectures visible to Package Manager before a fresh request.
- **C1 blocked.** Unity stopped before project compilation and produced no player. Host, guest and bot card occlusion with a 16-letter name could not be checked at 1280×720 or 1160×536.
- **A1 blocked.** No player sign-in sheet, TestPilot chip or account card to compare with the loopback web account date and results.
- **F1 blocked.** No two clients to test friend requests, invitations, seat transfer, invite removal or the three tabs at either size.
- **F2 blocked.** Mochi’s stats, friendship removal and re-addition, guest label and input blocking require the missing lobby UI.
- **S1 blocked.** No shop UI to verify Crowns purchases, equipment changes, Royals confirmation or web parity. No checkout opened.
- **V1 blocked.** No lobby to check the unavailable voice message or continued play without credentials.

No player logs, screenshots, clips or pilot metrics were produced. Player exceptions and visual regressions remain unassessed.
