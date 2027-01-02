# WebTable07 · podium light and ready faces

Tested code: `b06e5755`, Unity 6000.0.62f1, macOS Metal, local room server. Web is on top, Unity below.

**Result:** full 7 and 12-player matches ran with no Unity errors.

## Done since WebTable06
- Waiting players' faces are as dim as on the web ([picture](podium.jpg)).
- The podium light is strong at the top, fades out at the floor, and has soft falling bands like the web's, though fainter. Reduced motion keeps it still.
- The ready bar, panel and list rows use the web's colours, and the rows are the web's height, so one more player shows.
- Tied players are listed in the web's order: fewer lost rows first.
- Figures stand on a soft shadow instead of a hard bar.

## Small differences left
- Unity writes "1 Pt"; the web writes "1 Pts".
- Small grey text is slightly heavier in Unity, which has one weight of the web's font.

## Not tested
- A live voice call, a physical phone, and sound by ear.
- The separate .NET room tests: this Mac has no .NET tools.
