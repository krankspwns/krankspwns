# Online17 · notebook and practice screens

Tested code: `c3d31df3`, Unity 6000.0.62f1, macOS Metal, local room server.

**Result:** full practice matches, the corridor and the online notebook ran with no Unity errors. The full online match and online corridor passed on builds made just before the last corridor and pen edits.

## Done since Online16
- **Notebook** ([web left, Unity right](notebook.jpg)): People, Reports, Type and Draw use the web's page, online and in practice. Saboteurs in a room also get a Team page.
- **Practice** ([pictures](practice.jpg)): every step after boarding is full screen, with the web's round buttons, title and clock, and one panel for the choices. This covers the cabin, corridor, lounge, letters, reactions, votes, results, ending, awards, side quests and log.
- **Practice corridor** ([pictures](corridor.jpg)): walk with the joystick and act with round buttons, as in a room. The "Step left" and "Step right" buttons are gone.
- **Corridor touch, online and practice:** touch walking was only read in a strip near the top of the screen. It now works anywhere on the left half, where the stick is drawn; the right half looks around.
- In a practice vote you can tap a traveller as well as their button.
- **Two notebook faults fixed while testing:** a pen stroke could stop as soon as it began when another button woke up, and scrolling the People page could move typing to another person's note.

## Checked
- Trust, Walk Path and Role Clash buttons, scrolling, pen strokes in two colours, tabs and closing.
- Walking, hiding, revealing and entering a cabin with a replayed stick drag and taps.
- Practice as Passenger, Careful, Saboteur, Inspector and Speaker.

## Small differences left
- Notes are cleared when a new journey starts, and the notebook says so. The web says "Saved on this device".
- Small grey text is slightly heavier in Unity, which has one weight of the web's font.
- Searching the cabin in practice still uses Left and Right buttons between spots; a room uses the stick.
- Chinese and upright phone screens keep the older notebook and practice layouts.

## Not tested
- A physical phone, so the corridor touch fix has not been tried with a real finger.
- A live voice call, and sound by ear.
- The separate .NET rule tests: this Mac has no .NET tools. One notebook test was updated for the new paper height but not run.
