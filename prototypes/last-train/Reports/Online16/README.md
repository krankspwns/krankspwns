# Online16 · small differences

Tested code: `d0b8672c`, Unity 6000.0.62f1, macOS Metal, local room server. Web is on the left, Unity on the right, except in the Unity-only picture.

**Result:** full matches to the ending and into a new one, the medic's cabin night and the corridor ran with no Unity errors.

## Done since Online15
- **Sound** has the web's three settings: off, effects, effects and music.
- **Round buttons** follow the web on the vote page, ending, cabin and corridor ([match](match.jpg), [night](night.jpg)). "More" and "Suspicion pins" are gone; tap a player to pin them.
- **Powers** open a "Use Power" sheet with named targets. **Listening** has its own coin card with the lean-in game.
- A round walking stick in the cabin and corridor.
- The role page shows the side quest in its own card. The notebook opens on People and is available on the ending ([Unity only](unity-only.jpg)).

## Checked
- Measured output on the ending, where only music was playing: effects and music 0.139, effects only 0, off 0, music again 0.140.
- Coin flip, lean-in game to the end, poison recorded, map, notebook and role buttons, corridor stick.

## Settings menu, fixed in `b695d764`
- It never closed by itself: the tap that should have opened it was lost. Each room refresh made every button ignore taps for one frame.
- Replayed taps on the lobby's Settings button: 5 of 80 lost before, 0 of 80 after. On the ending, 12 of 12 opened and stayed open.
- With a real mouse, ordinary screens already avoided this. Night activities such as the corridor did not, and phone touches there refreshed most often.
- The refresh now finishes before any button is checked. A full match, the cabin and the corridor ran again with no Unity errors.

## Different on purpose
- The web shows the map icon twice. Unity uses the role cards for the roles button.
- The notebook keeps its own layout, in the web's navy colours.

## Not tested
- A live voice call, a physical phone with real touch, and sound by ear.
