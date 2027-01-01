# Last Train gameplay comparison · 1 January 2027

The 95–98% target remains unverified. 15 checkpoints from local games are shown with legacy Chrome on the left and Unity Metal on the right. The Mac replay used recorded player projections in a test-only driver. Both Unity passes used the same inputs and capture delays. The older source was c2d4306. The separate clean standalone build passed code-signature verification and Metal startup with 11 build warnings and zero reported errors. No mobile verification in this pass.

The English landscape room now uses the live cabin, patrol, lounge, ballot and ending scenes. Seat order follows the server on the ballot. The display shader corrects scene colour before compositing. The menu at top right exposes the original controls and role-specific options.

Lighting, shadows, reflections, corridor viewpoint, button artwork, dialogue bubbles and runoff labels still differ. The time vote uses buttons. Web and Unity animate boarding on different clocks. The second boarding view shows that difference. The ballot zoom and ending use different timing. The isolated test covered one role path. Other role, ghost, quest and observer variants are unverified visually.

The web-room tests passed. Rule comparisons included 816 confirmed crossings, 176,967 camera rays and 420 completed matches. These checks exercise rules and geometry.

## Frame measurements

Full-frame grayscale SSIM averaged 0.270 before and 0.280 after. We used lossless 844 × 390 images, 7 × 7 windows, sample covariance, range 255 and no alignment or masking. SSIM is sensitive to animation, scroll offsets and timers. Assess design fidelity separately by eye. The linked previews are compressed for review.

| Frame | Previous SSIM | Current SSIM |
|---|---:|---:|
| [t00-lobby](t00-lobby.jpg) | 0.2631 | 0.2762 |
| [t01-briefing](t01-briefing.jpg) | 0.2789 | 0.3033 |
| [t01b-platform](t01b-platform.jpg) | 0.1668 | 0.2734 |
| [t02-boarding](t02-boarding.jpg) | 0.2308 | 0.2312 |
| [t03-settling](t03-settling.jpg) | 0.4135 | 0.5877 |
| [t04-night1](t04-night1.jpg) | 0.2967 | 0.1994 |
| [t04b-patrol](t04b-patrol.jpg) | 0.2458 | 0.1591 |
| [t05-night2](t05-night2.jpg) | 0.321 | 0.2165 |
| [t06-gathering](t06-gathering.jpg) | 0.3823 | 0.2902 |
| [t07-morning](t07-morning.jpg) | 0.2543 | 0.3844 |
| [t08-discussion](t08-discussion.jpg) | 0.2493 | 0.248 |
| [t09-voting](t09-voting.jpg) | 0.2074 | 0.2572 |
| [t10-revoteInfo](t10-revoteInfo.jpg) | 0.2321 | 0.1991 |
| [t11-voteResult](t11-voteResult.jpg) | 0.1978 | 0.2359 |
| [t12-finished](t12-finished.jpg) | 0.3156 | 0.3444 |
