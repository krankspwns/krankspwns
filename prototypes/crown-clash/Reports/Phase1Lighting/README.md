# Crown Clash lighting review · 2 January 2027

Baseline 1a0ac41. Actual 844 × 390 Apple silicon Unity 6000.0.62f1 Metal replays, Built-in pipeline in linear colour. Same recorded player states in each build. Browser targets came from earlier local web captures. The clean player without the test driver passed code signature and startup checks. No build errors or runtime exceptions were observed. Rule comparisons and local room tests passed. Mobile devices and frame rate were outside this test.

Mean absolute RGB error across 11 settled frames fell from 19.50 to 17.20 (11.8%). The three fixed felt samples improved from 7.62 to 0.41. Four additional attack previews are for visual inspection only.

LegacyTextures now leaves Room, Felt and Hall at source precision. CrownSurface converts the active background once into a cached half-float texture on linear Metal. The first attempt smoothed gradients but lost dark red. The final conversion recovered a mean red channel of 21.18 against the web sample of 21.25. Changes apply only to those three backdrops. CrownInk, PartyFabric, card faces and gameplay are unchanged. One additional buffer at 1688 × 780 uses about 10 MiB. The lower precision fallback on other devices remains unverified. Compare only after the reveal stage reaches Done. Temporary banners differ. The room suite passed 640 row opening checks. The clean build had 11 warnings.

## Repeat the check

Run `python3 Tools/visual_check.py WEB BEFORE AFTER` from the game directory with Pillow installed. Each directory contains the named PNGs from the [measurements](measurements.csv). The script checks dimensions and missing or blank images. It flags an increase in mean absolute RGB error exceeding 0.5 levels on the full frame or 1.0 in fixed regions, on a 0–255 scale. These tolerances allow small animation and grain differences. Review flagged images manually before accepting changes. Scores measure colour error, not feature coverage.

Local guidance came from [Unity light-scene](https://github.com/Unity-Technologies/skills/tree/e1193de643289528359b5a59369f51e9ec9e2db5/skills/light-scene), [Unity lighting](https://docs.unity3d.com/6000.0/Documentation/Manual/LightingOverview.html) and [linear colour](https://docs.unity3d.com/6000.0/Documentation/Manual/LinearRendering-LinearOrGammaWorkflow.html). The pass used the standalone replay harness. No running Editor connection was required.

## Before and after

- [c00-lobby](c00-lobby.jpg)
- [c01-arrange](c01-arrange.jpg)
- [c02-placed](c02-placed.jpg)
- [c03-ready](c03-ready.jpg)
- [c04-calls](c04-calls.jpg)
- [c05-locked](c05-locked.jpg)
- [c06-first-action](c06-first-action.jpg)
- [c06-first](c06-first.jpg)
- [c07-second-action](c07-second-action.jpg)
- [c07-second](c07-second.jpg)
- [c08-third-action](c08-third-action.jpg)
- [c08-third](c08-third.jpg)
- [c09-final-action](c09-final-action.jpg)
- [c09-final](c09-final.jpg)
- [c10-redeal](c10-redeal.jpg)
