# Last Train · second visual pass · 1 January 2027

The lobby switches the empty web set at five seats. The boarding view uses the open-door angle. Native rigs still animate separately, so poses and lighting differ. Repeated briefing roles each get a card. Private details use the existing per-seat projection with a notebook shortcut. The six-person platform still differs most in lineup, shadows, control positions and lower panel. The Mac driver entered a room, added five bots and reached the private card through briefing and boarding at both sizes.

## Matched scenes

Legacy web on the left and the Unity Metal QA player on the right. Independent local sessions at 844 × 390 produce different seats, cards, roles and timers. The previous column uses the first visual pass. The second window check used 694 × 320 on Mac. Device controls, motion parity and later scenes are outside the image scores.

| Scene | Previous layout | Current layout | Previous SSIM | Current SSIM |
| --- | ---: | ---: | ---: | ---: |
| six | 76.95% | 88.76% | 0.204 | 0.493 |
| brief | 83.77% | 91.97% | 0.249 | 0.504 |
| entry | 90.73% | 91.48% | 0.644 | 0.670 |
| lobby | 83.56% | 91.04% | 0.264 | 0.620 |
| night | 77.95% | 92.85% | 0.218 | 0.744 |
| night2 | 85.66% | 90.19% | 0.598 | 0.634 |
| Mean | 83.10% | 91.05% | 0.363 | 0.611 |

The layout and color proxy is 100 × (1 − RGB root mean square error) after a Gaussian filter with sigma 5 pixels on each color plane in the range 0 to 1. Dark backgrounds can inflate the result. Full-detail SSIM uses unfiltered luminance with weights 0.2126, 0.7152 and 0.0722 and a 7 × 7 window. All pixels and all listed screens count. Original lossless frames were measured before JPEG compression.

![six](six.jpg)

![brief](brief.jpg)

![entry](entry.jpg)

![lobby](lobby.jpg)

![night](night.jpg)

![night2](night2.jpg)
