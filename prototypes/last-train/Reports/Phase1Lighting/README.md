# Last Train lighting review · 2 January 2027

Baseline 1618656. Actual 844 × 390 Apple silicon Unity 6000.0.62f1 Metal replays, Built-in pipeline in linear colour. Same recorded player states in each build. Browser targets came from earlier local web captures. The clean player without the test driver passed code signature and startup checks. No build errors or runtime exceptions were observed. Rule comparisons and local room tests passed. Mobile devices and frame rate were outside this test.

Mean absolute RGB error across seven frames fell from 31.19 to 30.08 (3.6%). Across the two cabin frames it fell 17.0%. In the window itself the drop was 77.9%. Five control scenes stayed within tolerance.

TrainNightScene.Layer now tints only the five unlit scenery layers behind the cabin window. Previously they used white. The new RGB multipliers are (.42,.35,.42) for the sky, (.27,.27,.36) for distant hills, (.18,.22,.34) for woodland, and (.11,.16,.27) for the two tree layers. Trees remain discernible. The window still has more blue than the reference. TrainLook, TrainSoft, the shared lighting, scene textures and the camera are unchanged. The baseline is the earlier native capture after confirming identical Native sources. The final player was rebuilt and recaptured. Local room checks covered 11 phases. The clean build had 12 warnings.

## Repeat the check

Run `python3 Tools/visual_check.py WEB BEFORE AFTER` from the game directory with Pillow installed. Each directory contains the named PNGs from the [measurements](measurements.csv). The script checks dimensions and missing or blank images. It flags an increase in mean absolute RGB error exceeding 0.5 levels on the full frame or 1.0 in fixed regions, on a 0–255 scale. These tolerances allow small animation and grain differences. Review flagged images manually before accepting changes. Scores measure colour error, not feature coverage.

Local guidance came from [Unity light-scene](https://github.com/Unity-Technologies/skills/tree/e1193de643289528359b5a59369f51e9ec9e2db5/skills/light-scene), [Unity lighting](https://docs.unity3d.com/6000.0/Documentation/Manual/LightingOverview.html) and [linear colour](https://docs.unity3d.com/6000.0/Documentation/Manual/LinearRendering-LinearOrGammaWorkflow.html). The pass used the standalone replay harness. No running Editor connection was required.

## Before and after

- [t00-lobby](t00-lobby.jpg)
- [t04-night1](t04-night1.jpg)
- [t04b-patrol](t04b-patrol.jpg)
- [t05-night2](t05-night2.jpg)
- [t08-discussion](t08-discussion.jpg)
- [t09-voting](t09-voting.jpg)
- [t12-finished](t12-finished.jpg)
