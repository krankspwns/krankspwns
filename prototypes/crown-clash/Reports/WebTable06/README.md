# WebTable06 · small differences

Tested code: `acd10c56`, Unity 6000.0.62f1, macOS Metal, local room server. Web is on the left, Unity on the right.

**Result:** 7 and 12-player matches, the shop and switching games ran with no Unity errors.

## Done since WebTable05
- The ready bar has the web's buttons only. "More" is gone, and "Deal now" moved to Profile, then Settings.
- Ready faces, the Ready button, podium figures, rank badges and the light beam sit as on the web ([pictures](results.jpg)).

## Checked
- "Deal now" from Settings starts the next round.
- Shop: 15 of 15 checks pass when run alone. One throw check failed while two shop tests shared one test clock.

## Lost taps, fixed in `6037f336`
- A room refresh could swallow a tap. The shared table code now finishes the refresh before any button is checked. A 7-player match and the shop (15 of 15) ran again with no Unity errors.

## Small differences left
- Unity writes "1 Pt"; the web writes "1 Pts".
- Ready faces are brighter in Unity before players are ready, and the beam is slightly stronger.

## Not tested
- A live voice call, a physical phone, and sound by ear.
- The separate .NET room tests: this Mac has no .NET tools.
