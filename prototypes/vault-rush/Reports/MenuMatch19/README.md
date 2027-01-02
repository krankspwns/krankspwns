# MenuMatch19 · closing the list

Tested code: `3226a08e`, Unity 6000.0.62f1, macOS Metal, local room server. Web is on the left, Unity on the right.

**Result:** both maps, menus, a three-player room and a phone-sized window ran with no errors.

## Done since MenuMatch18
- Classic stone is no longer lilac: paving, doors and navy match the web ([Classic](classic.jpg)).
- The web's logo, sign-in picture, first screen and lobby buttons ([phone size and HD](phone-hd.jpg)).
- Arms: with the same character on both sides they match. The earlier difference came from comparing two different characters.

- Results screen: slanted title, coins, standings card and button style ([results](results.jpg)).

## Checked
- After the last change (results screen only), the lobby, a run and the results screen with all its menus were run again. The phone-size, three-player and HD map checks are from `a7f085e3`, just before it.
- Every menu opens and closes in the lobby and in a run, and movement stops while one is open.
- 58 to 60 frames a second at 1688 x 780 and 844 x 390, which is the screen's limit.

## Not tested
- A physical phone, and team or solo results after the restyle.
