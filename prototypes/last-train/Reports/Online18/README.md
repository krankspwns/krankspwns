# Online18 · practice without the choice panel

Tested code: `81f71c0a`, Unity 6000.0.62f1, macOS Metal, local room server.

**Result:** practice now plays on the scene, as a room does. All runs ended with no Unity errors.

## Changed since Online17
- **Vote and runoff** ([web left, practice right](vote.jpg)): tap the 3D traveller, then "Vote Out". The panel of name buttons is gone. Tapping someone also shows what they said, and "What was said" opens the full record.
- **Tie and result:** vote counts sit above the travellers, and the result uses the room's page with who voted for whom.
- **Lounge, pins, letters and ghost whispers** ([pictures](taps.jpg)): tap the traveller. Bots speak in bubbles.
- **Night:** powers are round buttons, then you tap the traveller. Listening uses the room's coin card.
- **Cabin search:** walk with the stick and search what you are next to. The Left and Right buttons are gone.
- **Cabin camera, online and practice:** backing up to the door no longer puts a red slab across the view.

## Checked
- Practice as Passenger, Saboteur, Medic, Speaker, Inspector and Conductor, and a timed journey up to the speeches. Votes, accusations, powers, searches and a ghost whisper were made with replayed taps and stick drags.
- The online corridor on the tested build. The full online match with a runoff passed on the build just before the last edit, which only changed the practice speaking step.

## Still a list or a panel
- Choosing the table size, the reactions, whisper words, and the box for writing a letter or speech. None of these is a choice between travellers on the scene.
- Chinese and upright phone screens keep the older practice layout, with its buttons.

## Not tested
- A physical phone, live voice, and sound by ear.
- The separate .NET rule tests: this Mac has no .NET tools.
