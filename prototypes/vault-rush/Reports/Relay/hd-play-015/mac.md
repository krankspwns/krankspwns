# Vault Rush · hd-play-015

Tested 6bff89063f238c2ac8ce9c1323a0288ebb6640d7 on Apple M5 Ultra, macOS 27.2.1, Unity 6000.0.62f1, Metal standalone.

## Q1 · Pass

The default build without LiveKit completed quick mode with exit 0. No player exception appeared in the 18 player logs or the other run logs. No timed suite ran. All five native pilots passed with zero snaps and zero locked resets. The largest correction was 1.28744 m on dualGuest. The web client received 442 frames and sent 34 inputs.

Each of four native profiles and web produced 19 views. The paired views and sampled frames from the 12 s combat and 48 s traversal clips show more detailed stone and foliage on High. Haze still reduces contrast in the High overview.

## C1 · Pass with a darker shadow

On a fresh loopback site.cjs, TestPilot opened all seven panels at both sizes. Across 56 corners I saw no solid fill beyond the rounded outline and no underlying controls, text or scenery showing through the interiors. The rectangular steps seen in hd-play-014 are gone. Compared with native hd-play-013 captures, the thin colored line looks similar in weight. The soft shadow outside it looks heavier, especially below the account and Friends panels. The background remains visible through that shadow. HudPaint.cs draws the tinted panel art five times in Solid, which can also deepen its shadow.

The [native-scale crops](corners.jpg) show Mochi’s card, the bot’s card, Remove, Leave, account, Friends and shop from top to bottom. Each row shows 1280×720 on the left and 1160×536 on the right. Each group runs top left, top right, bottom left, bottom right.

The visual check used a separate scratch build with simulated pointer input, in-memory map preferences, browser sign-in suppressed and frame capture. Panel rendering matched the pinned source. Both builds used the native Git/LFS launcher. Neither LiveKit workaround ran. The launcher preserved Unity’s camera-description line wrap separately. The generated package lock was saved locally and the original restored after verifying the normalization.
