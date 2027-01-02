# Matching the Unity browser games to the web games

Branch `look/unity-web-match`, started from `87b122c7` on `test/unity-web-compare`. Unity 6000.0.62f1 WebGL, Chromium on one Mac, at 844 × 390 and 1440 × 900. In every picture the web game is on the left and Unity is on the right.

Joker Bomb and Museum Hide and Seek have no web version, so there was nothing to compare them with. They share the same colour, text and room-page fixes.

## The cause they shared

Unity's 2D pictures were darkened before drawing to cancel a brightening that happens in the Mac app. The browser does not brighten them, so art came out dark and heavy there. Browser builds now skip that step ([details](../../Web/README.md#colour)). Body text, pixel density and the room pages were also brought to the web's.

## Crown Clash

![Phone size: lobby, table, first row](crown-phone.jpg)
![Desktop: lobby and table](crown-desktop.jpg)

Felt, seat panels, card glow, attack art and share picture match. Guests now see who is host.

## Last Train

![Phone size: lobby, vote and ending](train-phone.jpg)

The 3D scenes now fill a tall window instead of leaving bands. Role art, notebook, shop, ending and room list match.

## Vault Rush

![Classic: entry, final minute, results](vault-classic.jpg)
![HD: lobby and run](vault-hd.jpg)

Sky, clouds, gems, stone, lighting, menus, the on-screen display and the results page were matched on both maps.

## Hidden Alliance

![Playing a deal](alliance.jpg)

## Faults found and fixed on the way

- **Join by code ignored typing** in the party games whenever the page also listed open rooms.
- **Vault Rush replaced the form with an error box** for a missing name or a wrong code. It now keeps the form and shows a short message, as the web does.
- **Classic turned orange in the final minute.** The web keeps the reflected light it captured by day. Unity captured it again at dusk.
- **The results page looked harsh.** Unity ran the match's finishing effects over the podium. It now uses the web's own studio lights, title, buttons and sizes.
- Code and name boxes are ready to type in as soon as they open.

## Checks

All on local test servers, with the web and Unity players in the same room.

| Game | Run | Result |
| --- | --- | --- |
| Crown Clash | Four-player round, both sizes | Pass, no console errors |
| Last Train | Full match to the ending, both sizes | Pass, no console errors. The phone match was repeated on the final build. The desktop match finished on an earlier build |
| Vault Rush | Five-minute Classic match at phone size, on the build before the results page and dusk fixes | Pass, no console errors |
| Vault Rush | Final build: match cut to 20 seconds through to the results, both maps and both sizes | Pass, no console errors |
| Hidden Alliance | One full deal from bidding to results | Pass, no console errors |
| Joker Bomb, Museum Hide and Seek | Open and join by code | Pass. No full match was played |

- Party-game room tests pass. The Vault Rush Mac app builds.
- The five-game Mac check passed before the last room-list tint. After it, the combined app was compiled but not run.

## Still different

- Crown Clash and Hidden Alliance fit one desktop screen. The web pages scroll.
- Last Train shows its role cards in one row.
- The page behind a form is dimmed. The web blurs it.
- Downloads are as large as before. This work did not try to reduce them.

## Not tested

- A real phone, sound, voice calls and frame rate under load.
- Android. Its graphics may treat 2D pictures like the browser does, so its colours need a look before any Android build is released.
- Sign-in, purchases and live rooms. Only local test servers were used.
