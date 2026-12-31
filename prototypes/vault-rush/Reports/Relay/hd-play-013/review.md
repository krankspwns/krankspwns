NEXT_CHECK

## HD play 013 · review

Request and tested source both match `0611a9e59bc81cfe71e3b6e62cc7c5df15fd69ab`. Quick suite passed with no exception in 18 player logs.

- **Solid card and dialogs, accepted.** Nothing under the card, the confirms or the account, friends and shop sheets shows through at either size.
- **Card after removing a friend, accepted.** Add Friend on the first reopen, then Already friends after the new request was accepted. 1 match · 1 win renders as written.
- **Web account on site.cjs, accepted.** It opened with no console error and no fixture edits.
- **Royals confirms, accepted.** Neither shows the catalogue. The pack list stays hidden while checkout is off, as on the web, so the normal pack path is left to a site with checkout on.
- **Square corners past the round edge, fixed.** The solid fill now steps inside the panel's corners (`HudPaint.Solid`).
- **Account chip over the card's close button, fixed.** The chip draws on the base layer, under sheets and cards, and is hidden while a player's card is open.

hd-play-014 rechecks those two, and the opt-in voice build fixes from the hd-play-011 LiveKit retry.
