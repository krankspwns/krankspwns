# WebTable05 · closing the list

Tested code: `2f4b55b4`, Unity 6000.0.62f1, macOS Metal, local room server. Web is on the left, Unity on the right.

**Result:** matches with 2 (practice), 7 and 12 players and all 18 attacks ran with no Unity errors.

## Done since WebTable04
- Switch game, the shop (avatars, backgrounds, accessories, throws, tables, decks) and the Join voice button.
- All 18 attacks use the web's painted art, and start at the same moment as on the web. Unity used to start when its next update arrived, 0.6 seconds or more late; it now follows the room's clock ([attacks](attacks.jpg)).
- The merge of tied winners has the coloured core, broken rings and lightning.
- Result card: who shares the loss, long lists on two lines, rays when you are hit, microphone and target icons ([matches](matches.jpg)).
- Win card glow and rays; 12-player podium.
- Reactions play their sounds and recorded voices.

## Checked
- Dragging a card into a slot, filling, swapping and taking back, with a simulated mouse ([picture](dragged-cards.png)).
- Shop purchases, throws, and switching a room to Last Train and back.
- Sound output was measured while an attack played. Nobody listened to it.

## Small differences left on purpose
- Long lists of losers stay on the card; on the web the card runs off the bottom of the screen.
- The ready bar also has Deal now and a menu button.

## Not tested
- A live voice call between two people, and a physical phone. The separate .NET room tests need tools this Mac does not have.
