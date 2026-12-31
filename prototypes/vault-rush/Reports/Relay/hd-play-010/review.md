NEXT_CHECK

## HD play 010 · review

Request and tested source both match `30065b402b079ad111018379bb223f0e86c94171`. Quick suite passed with no exception in 18 player logs.

- **Card data and closing, accepted.** P1's data and P2's behaviour are right for the host, a guest and a bot.
- **Card drawn under the Players text, fixed.** The card now draws on its own layer above everything in the Players sheet (`HudPaint.Top`), so the roster's names and buttons can't show through it at either size. Rechecked in hd-play-011.

hd-play-011 checks that fix together with the new account, shop, friends, live-server and voice work, all on loopback copies of the site.
