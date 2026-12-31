# Vault Rush · hd-play-012

## Q1 · Pass

Tested d11113b813c3904961c91d726b3361bd615efd39 on Apple M5 Ultra, 256 GiB, macOS 27.2.1, Unity 6000.0.62f1 Metal standalone. Quick suite exited 0. No timed benchmarks. Package Manager removed the cached SDK from the previous run. The resolved manifest and lockfile exclude LiveKit. VAULT_LIVEKIT is absent, and the player contains neither the optional voice assembly nor LiveKit binaries. No camera metadata or library packaging workaround was applied to 012.

All five native pilots passed with zero snaps or locked resets. The largest correction was 1.459 m on crowdGuest. The web peer received 441 frames and sent 35 inputs. All 18 player logs were free of exceptions. Rendered 19 views each for Previous, Balanced, High, Ultra and web. Sampled combat and traversal frames show a more detailed court and vegetation on High. Haze reduces contrast in the overview.

## Supplemental checks

The separate local test build injected pointer events and codes, suppressed the external browser launch and captured frames. It used the unchanged voice path. All test accounts and balances were in memory on loopback.

- **C1 · fails strict occlusion.** [Host, guest and bot](cards.jpg) at 1280×720 and 1160×536 show the correct portraits and full AlexandriaWinter name. The bright overprinting seen in 010 improved. Guest, Remove and the bot controls are still visible through the translucent card. Use an opaque backing behind the entire card.
- **A1 · stats match with a fixture caveat.** [TestPilot and web](account.jpg) show Jun 2026, five matches, two wins, Vault Rush 2/5. The original site.cjs fixture omitted owned, causing the web account view to throw at platform.js:890. The paired capture uses the same local site with inventory, gifts and balances initialized in test data for the two accounts. Scores and dates unchanged.
- **S1 · actions passed, visual issue.** [Unity and web shop](shop.jpg) used the account.cjs in-memory store and a second local code for the browser. Bought and equipped Dragon (30 Crowns), bought Silver (15), wore it and took it off. Confirmed Phoenix (200 Royals). End balances 15 Crowns and 50 Royals. No top-up or checkout. In RoyalReview, underlying catalog text and prices interfere with the confirmation. Give the modal its own top layer and opaque background.
- **F1 · pass.** [Friends, Requests and Recent](tabs.jpg) at both sizes. Added by code and accepted. Mochi joined TestPilot from another room on the account seat. The source room code changed to the destination, both clients saw two occupants and the invitation cleared.
- **F2 · stale status.** [Mochi's card and removal](friends.jpg) show Sep 2026, three matches, one win, Already friends. Attempts to leave or open Players under Friends and to add a bot or remove a player under the card did nothing. The two-step removal cleared Friends but reopening Mochi immediately still showed Already friends. [Three-client reproduction](recheck.jpg) shows Guest player, adding and accepting from the cards, stale state after removal, then Add Friend after viewing the guest first. Re-adding and accepting worked after that. RoomFriends.cs CardFriend only queries when cardAsked differs. Invalidate it on close and after friend changes. The card also says “1 wins”.
- **V1 · pass.** [Voice and follow-up](voice.jpg) show “Voice unavailable on this device.” with no SDK. Players opened normally afterward.

The separate owner-requested LiveKit retry for 011 uses an earlier source revision. Its SDK packaging findings and its no-grant voice message do not apply to the default build tested here.
