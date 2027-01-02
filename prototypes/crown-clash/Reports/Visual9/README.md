# Crown Clash · second visual pass · 1 January 2027

The arrangement table uses measured web slot spacing and a fully visible second row. Room settings, readiness styling and call buttons follow the web palette. The side buttons expose chat, table tools and privacy. Voice, scoring controls and the toolbar retain native differences. The separate room test exercised eight calls, eight reveal views, chat and a second deal. At both Mac sizes the input driver placed seven cards using four taps and three drags.

## Matched scenes

Legacy web on the left and the Unity Metal QA player on the right. Independent local sessions at 844 × 390 produce different seats, cards, roles and timers. The previous column uses the first visual pass. The second window check used 694 × 320 on Mac. Device controls, motion parity and later scenes are outside the image scores.

| Scene | Previous layout | Current layout | Previous SSIM | Current SSIM |
| --- | ---: | ---: | ---: | ---: |
| arrange | 87.66% | 92.10% | 0.575 | 0.636 |
| placed | 78.79% | 93.53% | 0.608 | 0.709 |
| calls | 89.61% | 91.10% | 0.427 | 0.465 |
| entry | 91.61% | 92.49% | 0.672 | 0.701 |
| lobby | 89.40% | 90.02% | 0.496 | 0.515 |
| Mean | 87.41% | 91.85% | 0.556 | 0.605 |

The layout and color proxy is 100 × (1 − RGB root mean square error) after a Gaussian filter with sigma 5 pixels on each color plane in the range 0 to 1. Dark backgrounds can inflate the result. Full-detail SSIM uses unfiltered luminance with weights 0.2126, 0.7152 and 0.0722 and a 7 × 7 window. All pixels and all listed screens count. Original lossless frames were measured before JPEG compression.

![arrange](arrange.jpg)

![placed](placed.jpg)

![calls](calls.jpg)

![entry](entry.jpg)

![lobby](lobby.jpg)
