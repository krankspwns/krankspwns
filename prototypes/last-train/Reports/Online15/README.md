# Online15 · closing the list

Tested code: `4ee7c1a6`, Unity 6000.0.62f1, macOS Metal, local room server. Web is on the left, Unity on the right.

**Result:** a tied-vote match played to the ending and into a new one, with no Unity errors. The medic and cabin runs were clean too.

## Done since Online14
- **Sound.** The game had almost none. `export-sounds.cjs` renders the web's own recipes, and `TrainSound.cs` plays them at the web's moments: horn, doors, bell, creak, votes, flight, cry, verdict, letters, reactions, last-seconds ticks and the night score.
- **Your cabin.** Walk, look around and search it at night, as on the web. Keys, mouse drag, or two thumbs on a phone.
- Carriage map and role sheets, on the vote page and the ending ([pictures](sheets-and-cabin.jpg)).
- Vote page with full figures in the lounge; scrolling ending with cast, awards, side quests and night replay; briefing grouped into Passengers and Crew ([match](match.jpg)).
- Switch game and the Join voice button.

## Checked
- Medic: the role was dealt on purpose, and the poison was used and recorded.
- Dragging the compass and the morning floor, and the cabin view, with a simulated mouse.
- Sound output was measured and each cue logged. Nobody listened to it.
- Frame times at 1688 x 780: about 2 to 4 ms on average.

## Different on purpose
- The round buttons use the painted icons. "More" opens the plain list of actions.

## Not tested
- A live voice call between two people, and a physical phone: the two-thumb cabin controls are built but were only tried with keys and mouse.
