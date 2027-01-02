# Six-game Wi-Fi playtest

Based on `359539df` on test/unity-web-compare. Unity 6000.0.62f1 WebGL, Mac Studio M5 Ultra, 256 GB. [Local setup](../../Web/README.md).

## Vault Rush

| Measured in Chrome 159 at 844 × 390 | Previous | Revised |
|---|---:|---:|
| Opening transfer | 124.69 MB | 66.61 MB |
| Total through HD entry | 194.43 MB | 148.17 MB |
| Longest animation frame gap during HD switch | 2,017 ms | 134 ms |
| Longest gap during initial startup | 767 ms | 800 ms |

![Same HD entry before and after](switch.jpg)

The starter cast stays local. Other avatars, map geometry and the 28 HD lighting tiles are fetched when needed. The selected map is prepared in sections while Classic stays active. The camera, player and socket survive the switch. No resolution, mesh, material, texture quality or effects settings were lowered.

Tests used fresh contexts on the Mac, an unthrottled local server and encoded response sizes in decimal MB. The previous version ran on loopback. The revised version ran at the Mac's LAN address. The first switch sample covers 11.6 seconds from the tap. Two additional nine-second samples peaked at 117 and 83 ms. The last HD download finished around 1.78 seconds after the tap in both repeat samples. These are browser animation callbacks, not GPU timings. A start-to-play sample with two clients also had a 1,550 ms maximum across the full run, including startup. Loading still takes time and occasional slow frames remain. Some background work overlapped the samples.

A Unity browser host and a legacy browser guest both received over 500 local socket frames during HD play and moved. Two extra guest joins in a separate Classic lobby fetched the cat and koala models and displayed all four characters. Crown Clash and Last Train room lists returned HTTP 200 on the private origin.

## Mobile smoke test

![WebKit with touch emulation](webkit.jpg)

Playwright WebKit 26.0, emulated iPhone 13, landscape 844 × 390 at DPR 3. All six launched from the menu. Vault Rush switched to HD and opened a room. Crown Clash showed the practice hand, Last Train the role selector, Hidden Alliance the auction, Joker Bomb the arena and Museum Hide and Seek the museum. WebKit reported unsupported fullscreen in Vault. Chrome still reported two unsupported auxiliary shaders and lack of media devices on this HTTP origin.

A physical phone, real Wi-Fi throughput, cellular play, all game phases and live accounts were not tested in this pass. The temporary guest gateway has no live routing. The test page has no public hosting or cross-network access configured.
