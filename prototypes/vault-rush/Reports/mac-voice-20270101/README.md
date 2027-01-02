# Vault Rush · phone HUD and voice

Tested on Apple M5 Ultra with Unity 6000.0.62f1, Metal and LiveKit Unity 2.2.0 from a local LFS checkout. No live services or microphones were used. This is separate from the relay queue.

- Bridge signs could cover the score on a phone-sized viewport. The HUD now reserves the score strip before drawing the sign. Both captures are from the test player with touch controls forced on Mac at 844 × 390. Island assignments vary between matches.
- Two small windowed attempts failed the host's peer check. In the diagnostic retry the host received packets but observed no guest action sequence. An 844 × 390 windowed host with the guest in batch mode passed for both peers, with one reconnect. The underlying cause of the dual small-window issue is unconfirmed.
- The uninstrumented Mac app passed both 1280 × 720 windowed pilots, including delay, jitter, packet loss and forced reconnect. The signed universal app contains the native LiveKit library. Protocol checks passed. Real audio and interruptions remain unverified.
- iOS exported with zero errors and one warning on the final incremental build. Xcode compilation, physical device tests, signing and Android remain open.

![Before](vault-before.png)
![After](vault-touch.png)
