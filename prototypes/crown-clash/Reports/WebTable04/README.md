# WebTable04 · remaining visual differences

Tested code: `3366c2aa`, Unity 6000.0.62f1, macOS Metal, local room server. Web is on the left, Unity on the right.

**Result:** online rooms with 3, 7 and 12 players, the late-player room, the winner card and practice with 4 and 12 players ran with no Unity errors.

## Fixed
- **The creature shader did not compile on Metal** (`CrownBeast.shader` line 141, "incorrect number of arguments to numeric-type constructor"). `float3(grey)` is now `grey.xxx`.
- **Attack art was washed out.** Creatures, effect sheets and painted scenes were all brightened once too often. They now match the web ([attacks](attacks.jpg)).
- Confetti when everyone is ready and when you win; the winner card has rays, room wins and Crowns to spend ([winner](winner.jpg)).
- Practice ends on the Hall of Fame podium instead of the old blue screen ([practice](practice.jpg)).
- Prediction header, late-player banner, side-button spacing, result card, podium size and prize badges ([table](table.jpg)).
- A complete tie no longer shows "WIN".

## Still different
- No "Switch game" or "Open the shop" button. The Unity app has neither feature, so the winner card says "Nice!" instead.
- With 12 players the podium lists the others on both sides; the web uses one scrolling list with larger pictures.
- Sweat drops, petals and the dashed aim line are missing from attacks. The Frost Lance crystal is a simpler shape.
- The profile button shows your character, not the web's crowned one.
- Result-card comments have no small icons and are not italic.

## Not tested
- Every creature at every strength: ninja, fox, kraken and wolf were seen; dragon, eagle and shark did not come up.
- Two-player practice, real mouse or touch dragging, sound, phones, and frame time of each creature.
