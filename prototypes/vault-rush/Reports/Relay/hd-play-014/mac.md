# Vault Rush · hd-play-014

Tested 3fdef9792da594e3dd629a04faa8ec07a74acdd7 on Apple M5 Ultra, macOS 27.2.1, Unity 6000.0.62f1, Metal standalone. The receipt covers the quick suite. One visual issue remains in C1.

## Q1 · Pass

The default build without LiveKit completed the quick suite with exit 0. No player exceptions appeared in the 18 player logs or the other relay logs. No timed suite ran. All five native pilots passed with zero snaps and zero locked resets. The largest correction was 1.45506 m on crowdGuest. The web client received 447 frames and sent 35 inputs.

Each of four native profiles and web produced 19 views. Paired views and samples of both 12 s combat and 48 s traversal clips show more detailed stonework and vegetation on High. Haze still reduces contrast in the High overview.

## C1 · Chip passes, corners fail

On a fresh loopback site, TestPilot opened [Mochi’s and the bot’s cards](cards.jpg). Neither card nor its close button was covered by the account chip. Clicking × on each card [restored the chip](closed.jpg) behind the Players sheet. In each pair the left image is 1280×720 and the right is 1160×536.

Dark rectangular steps still extend beyond the rounded outlines on both cards, [Remove and Leave](dialogs.jpg), and [account, Friends and shop](sheets.jpg) at both sizes. Check the backing rectangles in HudPaint.cs, Solid. The [native-resolution corner crops](corners.jpg) show those seven panels in the same order from top to bottom. Each group of four shows top left, top right, bottom left and bottom right.

## V2 · Build passes, no-grant message verified with simulated microphone access

In an isolated copy, add-livekit.sh resolved 2.2.0 at ff7621631ec94838bac7a364ade2d9d216a1fe2c. The uninstrumented Mac build needed no hand edits. VaultVoiceBuild.cs logged placement of Contents/PlugIns/liblivekit_ffi.dylib. lipo reported x86_64 and arm64. Both codesign --verify and --verify --deep exited 0. The app included the project’s camera description. All builds used the native Git/LFS launcher. Neither its camera metadata workaround nor its library packaging workaround ran.

A separate scratch fixture drove pointer input, isolated map preferences, suppressed browser sign-in and captured frames. Its first attempt threw ArgumentNullException in LobbyFixture.cs before a roster existed. After a fixture-only null check, both clients completed without exceptions. With microphone permission and device availability simulated, the loopback server returned no grant and the [lobby](voice.jpg) displayed “Voice isn't set up on this server yet.” No actual microphone, camera, external voice call or real account was tested. Room and friend codes are masked.

The tracked manifest stayed unchanged. Unity’s generated lockfile was retained under ignored BenchRuns and the original restored after checking the normalization. Unity also wrapped the existing camera description across two lines. That local formatting change was preserved separately and excluded from this report commit.
