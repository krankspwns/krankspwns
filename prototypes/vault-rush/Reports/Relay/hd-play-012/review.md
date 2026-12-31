NEXT_CHECK

## HD play 012 · review

Request and tested source both match `d11113b813c3904961c91d726b3361bd615efd39`. Quick suite passed with no exception in 18 player logs. The project built without LiveKit, and voice said it was unavailable.

- **Sign-in, shop actions and friends, accepted.** A1's stats, S1's purchases and balances, F1's request, accept, invite and join, and V1 all matched.
- **Card and dialogs see-through, fixed.** The player card, the account, friends and shop sheets, the Remove and Leave confirm, and the Royals confirm now have a solid fill under the panel (`HudPaint.Solid`). The Royals confirm also draws on its own front layer (`HudPaint.Front`), above the catalogue's text and prices.
- **Stale card after removing a friend, fixed.** A card now asks the friends service again every time it opens, and any friend change clears every card's saved state.
- **"1 wins", fixed.** The card says 1 match and 1 win.
- **Test site accounts, fixed.** `site.cjs` now seeds owned items, gifts and Crowns, so the web's account view opens on it without changes.

hd-play-013 rechecks the card, the Royals confirm and the card after removing a friend.
