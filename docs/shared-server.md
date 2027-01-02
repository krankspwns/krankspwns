# How today’s game servers behave

Written Jan 2, 2027 as the reference for the new shared game server (Claude builds it, the Mac tests it in Unity).

## Summary

Today’s back end is three pieces, and the new server has to answer the web and Unity clients exactly as they do now, so both keep working while you migrate. Everything here was read from the code on master at 64be9ab (Dec 30) and the Unity branches prototypes/unity6-vault and prototypes/unity6-arcade.

| Piece | Where it runs | What it does | Storage |
| --- | --- | --- | --- |
| Room and account API | Vercel functions, `/api/<name>` | Rooms for all card and party games, Vault Rush lobby, accounts, friends, shop, voice tokens | Upstash Redis (in-memory Map locally) |
| Vault Rush game node | Mac Studio via Cloudflare tunnel (main), Render free plan in Singapore (backup) | 60 Hz match simulation and WebSocket stream | Memory only; checkpoints go back to Vercel |
| Outside services | Stripe, LiveKit Cloud, Google and Apple sign-in, Ably (Crown Clash push) | Payments, voice calls, identity | Their own |

Three rules hold everywhere: every change is a compare-and-set on a version number, every action carries a `requestId` so a retry never applies twice, and seat tokens are stored only as a hash.

## Rooms: the shared protocol

Last Laugh, Hidden Alliance and Grand Con: Gallery use the shared room code in `lib/room-api.js`; Crown Clash, Last Train and The Grand Con use their own copies of the same pattern with small differences (next section).

- **Transport:** GET means `state`, with `code` and `pid` in the query and the seat token in the `x-tok` header. POST sends JSON with `action`, `code`, `pid`, `tok` and `requestId`. Other methods get 405. Every reply sets `Cache-Control: no-store`.
- **Replies:** success is 200 with the room view. An error is `{error}` with its status; a 500 is shown as a generic message.
- **Retries:** `requestId` is required, 16-80 characters of letters, digits, `_` and `-`. The last 100 receipts are kept with a hash of the body. The same id and body returns the current view without applying again; the same id with a different body is 409.
- **Conflicts:** each save is a compare-and-set on `room.version`, which goes up by one per save. A conflict reruns the whole request up to 8 times with a short random wait, then 503.
- **Room codes:** 4 letters from ABCDEFGHJKLMNPQRSTUVWXYZ, 10 tries to find a free one. Bad code 400, missing room 404.
- **Lifetime:** Redis key `<game>:room:<CODE>`, 12 hours, reset on every save.
- **Rate limit:** create and join, 40 a minute per IP, else 429.
- **Names:** NFC, control and bidi characters removed, 12 characters at most, duplicate guests get “\[1\]”, “\[2\]”.
- **Seats:** the server keeps only sha256 of the token. A bad token is 401, a kicked player 410 (403 on rejoin), a departed player 403.
- **Rejoin:** the account that owns the seat, or the `recoveryCode` that every view carries. A retried first join returns the same token.
- **Joining:** new seats only in lobby or finished and below the player limit, else 409.
- **Round guard:** every action except `leave` must echo the room’s `match`, else 409.
- **Shared actions:** state, create, join, leave, kick, start, settings, addBot, removeBot, switchGame, plus emote, throw, buy, equip and relink.
- **View:** game, code, version, phase, match, deadline, now, hostId, meId, notice, settings, minPlayers, maxPlayers, players (id, name, avatarIndex, departed, bot), recoveryCode, the game’s own fields and `social`.
- **Timers and bots:** there is no background clock. Each request first runs the game’s `tick`, which plays due bot moves (they wait 0.9-2.8 s) and expired turns.
- **Switching games:** the host’s switchGame freezes the old room and opens the new game under the same code in one write; later calls to the old room answer `{roomSwitch}`.
- **Public list:** Crown Clash and Last Train rooms can be listed for 105 s per host heartbeat, 60 at most, with optional passwords stored as scrypt hashes.
- **Private games:** Hidden Alliance, Last Laugh, The Grand Con and Gallery answer 403 “This game is private.” to everyone but your own account.

## Each game’s server

The rules run on the server for every game, and views hide other players’ hands; the new server must reuse these rules exactly or port them with the same tests.

| Game | Endpoint | Players | Rules code | Differences from the shared protocol |
| --- | --- | --- | --- | --- |
| Crown Clash | `/api/game` | 2-12 | inline in api/game.js, bot in lib/crown-clash-bot.js | Unknown seat is 404, not 401; `requestId` optional (kept 120 s); actions echo `round`; body limit 8000 characters; 1500 requests a minute per IP; `state` cached 700 ms unless `f=1`; chat sent only after the client’s `cn`; optional Ably push; room deleted when the last player leaves; late joiners watch or are dealt in |
| Last Train | `/api/last-train` | 5-12 plus up to 12 observers | lib/last-train-rules.js, -bot, -store | Actions echo `match`, `round` and `step`; 200 receipts; 12 conflict retries; GET modes `?voice=`, `?hall=1`, `?rooms=1`; `restart` to lobby or deal; recorded voice clips up to 512 KB and 45.5 s |
| Last Laugh | `/api/hot-joker` | 3-10 | lib/hot-joker-rules.js | Turn clock 20, 40 or 60 s (default 40); a timed-out player takes at random; `reveal` only to players already out |
| Hidden Alliance | `/api/bridge` | exactly 4 | lib/bridge-rules.js, bridge-bot.js | call, callCard, play and next echo `board` and `dealStep`; turn time 0-90 s; won trick held 1.6 s |
| Grand Con: Gallery (museum heist) | `/api/grand-heist` | 5-12 | lib/heist-rules.js, heist-bot.js | Host `advance` needs `step` and 10 s of discussion; chat keeps 60 |
| The Grand Con (Truth vs Lie) | `/api/grand-con` | 4-12 | grand-con store and bot files | Own copy of the room code; actions echo `match` and `lotNumber`; claims 180 characters, one change per 2 s; first team to 3 points wins |

The names follow docs/grand-con.md and docs/grand-heist.md in the repo.

## Accounts, sign-in, friends and stats

All account work goes through one endpoint, `/api/platform`, signed in by a session cookie.

- **Endpoint:** GET returns config, the shop catalog, the daily earning cap and the account (or null). POST needs the header `x-kp: 1` and a matching Origin when one is sent, else 403.
- **Actions without sign-in:** nonce, beginAppGoogle, appGoogleButton, appLogin, login, redeemAppCode, logout. **After sign-in (else 401):** friends, gemCheckout, gemConfirm, gemBuy, buy, equip, nick, logoutAll, export, delete.
- **Sign-in:** Google or Apple ID token, RS256, checked for issuer, audience, expiry and a one-use nonce (5 minutes). Login is limited to 20 a minute per IP. Only the provider’s user id is used, stored as an HMAC.
- **New accounts:** need consent with the terms version 2026-10-28 and the age box, else 428.
- **Sessions:** 32 random bytes, stored hashed for 30 days. The cookie is `__Host-kp_session` on HTTPS. At most 8 per account; a session ends after 14 days idle. logoutAll also cancels room spending.
- **Phone sign-in:** the app opens the site, the player signs in and gets a 16-character code that lasts 120 s, and the app redeems it with `redeemAppCode`. An automatic callback uses a challenge that is the sha256 of the app’s verifier. On phones Google uses OAuth with PKCE and returns to `krankspwns://auth/complete`.
- **Account record:** id, provider, nick (12 characters), created, last, consent, Crowns (`pts`), owned and equipped items, gifts, Royals (`gems`) with receipts and orders, daily earnings, room epoch and per-game records.
- **Stats:** played and wins per game, counted only for humans at tables with 2 or more humans, once per match.
- **Export and delete:** export strips internal fields; delete removes sessions, friends, the index and the account.
- **Friends:** each player has a friend code like XXXXX-XXXXX. Both sides of a link are written together. Limits: 80 links, 20 incoming requests, invites last 10 minutes. Presence lasts 90 s, recent co-players a week (24 rows). Ops: presence, count, list, request, accept, remove, invite, open, dismiss, recentRequest, recentAccept and three Last Train seat ops.
- **Invites:** only to a lobby you sit in with your account, that isn’t full, switched or private. A locked room lets an invited friend in.

## Shop, Crowns and Royals

There are two currencies: Crowns, free and earned by playing, and Royals, bought with real money through Stripe.

- **Crowns (`pts`):** new accounts and guest wallets start with 25. Earnings are capped at 400 a day, counted in Singapore time. Prices are in lib/catalog.js; a missing price means Royals only.
- **buy and equip:** need a `requestId`; each id is applied once, and the last 300 are remembered. A gift purchase gives 3 uses, 99 at most.
- **Royals (`gems`):** packs of 100, 500 and 1,000 for S$1, S$5 and S$10.
- **When checkout is on:** only when the mode is test or live, the Stripe key and webhook secret match that mode, Redis is set up and the site origin is set.
- **Checkout:** gemCheckout opens a Stripe Checkout session, 8 a minute, keyed so a retry never charges twice. gemConfirm checks the result when the player comes back.
- **Webhook:** `/api/gem-webhook` checks Stripe’s signature and handles only `charge.succeeded` and `charge.refunded`. One receipt per charge. A refund that leaves the balance below zero takes back the newest Royals purchases and unequips them.
- **gemBuy:** spends Royals on an item, once per `requestId`.
- **Unity:** the Unity shop calls buy, equip and gemBuy, but never starts a checkout; topping up Royals opens the website. Phone store rules on selling items outside Apple or Google billing are still open.

## Voice and table extras

Live voice runs on LiveKit Cloud when it is set up, with a direct peer-to-peer fallback; the server only hands out tokens and relays signals.

- **LiveKit tokens:** identity `<pid>:<session>`, 90 s lifetime, room `<scope>-<channel id>`, microphone only, no data. The URL must be a `wss://….livekit.cloud` address; a partial setup answers 503.
- **Crown Clash and Vault Rush calls:** a `voice` action with op join, sync or leave and a `session` id. Entries last 30 s after the last heartbeat. The reply holds calls, inbox, meId and `livekit` or TURN credentials. Crown Clash needs chat on.
- **Peer signals:** audio-only offers under 12 KB; the lower player id makes the offer.
- **Last Train:** calls live in the room document, scope train-lounge or train-night. Recorded voice messages are separate.
- **Table extras (`room.social`):** 18 emotes, one per 0.7 s; gifts thrown at another seat, one per 1.5 s; buy, equip and relink. Feed items last 12 s, 24 at most.
- **Spending at a table:** a signed-in seat spends from the account; a guest’s wallet lives only in that room. Crowns are paid once per match with 2 or more humans.
- **Rename:** only guest seats, and only in each game’s own code.

## Vault Rush live server

Vercel keeps the lobby and the saved state; a game node runs the match at 60 Hz and streams it over WebSocket, and Vercel keeps that node alive by syncing every few seconds.

**How a match runs**

1. Lobby actions go to `/api/vault` (create, join, linkAccount, leave, reset, teams, assign, kick, bot, start, state, retryLive, voice). Rooms hold 12 players, codes are 4 letters, seat tokens are 30 random bytes stored hashed.
2. On start, Vercel asks the Mac first (1.3 s timeout), then Render (6 s), unless the host chose Render. No node means 503 “Server unavailable” and the room stays in the lobby.
3. Vercel calls the node’s `POST /sync` with the room snapshot. The node answers with a one-use ticket for that seat, valid 12 s, and Vercel returns `live:{url, ticket}`.
4. The client opens `wss://<node>/play` and sends `{ticket, delta:1, compact:1, metrics:1}` within 4.5 s, then `{start, input}` messages, at most 60 a second.
5. The node streams frames: a full keyframe, then patches against a recent frame. Numbers are rounded to 4 decimals on the wire, and common player fields are packed into a bitmask.
6. Each `state` poll (web every 2.5 s, Unity every 3.5 s) syncs again and saves a checkpoint at least every 2 s of match time and at results.

**Signing:** Vercel signs each sync with an Ed25519 key: `Vault1 <time>.<nonce>.<signature>` over the node’s own address, the method and the body. The node accepts ±30 s and blocks replays. Without a key it falls back to a shared bearer secret.

**When the Mac fails:** the room moves to Render from the last checkpoint, and some recent actions can be lost. If both fail, play carries on over plain HTTP from Vercel, with a 180 ms input window, until retryLive can reach the backup. A match never moves to a different Mac.

**Node limits:** 12 rooms, 16 sockets each, 16 KB messages. A room is dropped 18 s after its last sync or 30 s after the match ends. 60 s without input marks a player out. WebSocket upgrades need an exact allowed Origin. `/health` returns ok, protocol 1, map versions 19-43, the commit and an instance id; `/latency` answers ping with pong.

**Match rules:** the node runs the same JavaScript simulation as the web game (public/vault/simulation.js), with a version per map. Matches last 5 minutes.

## Storage and settings

All lasting data sits in one Redis database as JSON documents, each with a version `v` that every write checks and raises; moving to PostgreSQL means copying these documents over.

| Key prefix | Holds | Lifetime |
| --- | --- | --- |
| `acct:`, `idx:` | Accounts and the sign-in index | Kept |
| `sess:` | Sessions | 30 days |
| `nonce:`, `app-login:`, `app-auto:`, `mobile-start:`, `mobile-button:`, `mobile-google:` | One-use sign-in steps | 2-5 minutes |
| `friends:`, `friend-code:` | Friend links and codes | Kept |
| `presence:`, `recent:` | Who is online, recent co-players | 90 s, 1 week |
| `<game>:room:`, `room:`, `last-train:room:` | Rooms | 12 hours from the last save |
| `cc-voice:`, `vault-voice:` | Voice calls | 40 s |
| `vault-input:` | Vault Rush HTTP inputs | 3 s |
| `rl:` | Rate limits | Twice the window |

Settings the services read (names only): ACCOUNT\_PEPPER, GOOGLE\_CLIENT\_ID, GOOGLE\_CLIENT\_SECRET, APPLE\_CLIENT\_ID, UPSTASH\_REDIS\_REST\_URL and \_TOKEN (or KV\_REST\_API\_URL and \_TOKEN), STRIPE\_SECRET\_KEY, STRIPE\_WEBHOOK\_SECRET, GEM\_MODE, GEM\_ORIGIN, LIVEKIT\_URL, LIVEKIT\_API\_KEY, LIVEKIT\_API\_SECRET, LAST\_TRAIN\_TURN\_URL, LAST\_TRAIN\_TURN\_SECRET, VAULT\_SIGNING\_KEY, VAULT\_SERVER\_SECRET, VAULT\_SERVER\_URL, VAULT\_ORIGINS, VAULT\_MAC\_HOST. Keeping the same ACCOUNT\_PEPPER is what lets existing accounts and seats carry over.

## What the Unity games rely on

The Unity games already talk to today’s servers, so the new server must keep these addresses, fields and status codes, or the Unity code changes with it.

- **Arcade rooms (RoomLink.cs, RoomWeb.cs):** `{site}/api/{game}` for game, last-train, hot-joker and bridge. A 32-character `requestId`, the token in `x-tok`, no redirects, 8 s timeout. Polls every 1.1 s, slowing to 3 s when nothing changes and 10 s in the background. Keeps only replies with the same or a newer `version`. Retries once with the same id on no answer or 503. A 401, 404 or 410 on a poll forgets the seat.
- **Arcade per game:** Crown Clash echoes version, match, round, step, lotNumber, board, dealStep and turn, and polls with `f=1&cn=0`. Last Train polls with `f=1` and uses the voice GET. Last Laugh and Hidden Alliance read their hands, seats, tricks and scores. Voice accepts only `*.livekit.cloud`.
- **Vault Rush lobby (VaultWire.cs):** `https://krankspwns.vercel.app/api/vault`, or `http://127.0.0.1:3193` for the local test. Retries on 5xx, 408, 425 and 429; 403 or 404 means the seat is gone. Reads meId, code, tok, phase, live.url, live.ticket, start, retryLive, now, players, hostId and guestSeat.
- **Vault Rush health (VaultReadiness.cs):** reads `authenticated`, `protocol` 1, `map` 43 (a higher map shows “Update the game”), the status strings and two latency routes.
- **Vault Rush sockets (VaultServers.cs):** only `wss://` on port 443 to vault.krankspwns.cc.cd and krankspwns-vault-rush.onrender.com, paths `/play` and `/latency`, or `ws://127.0.0.1:3194/play` locally. A new host means changing this list and the website’s security header.
- **Vault Rush stream:** sends input every 20 ms (about 50 a second against the limit of 60), expects the first frame within 3.5 s, decodes the same patch and bitmask format, and reads most of the world state, so frames must keep today’s shape.
- **Accounts (VaultAccount.cs, VaultShop.cs, VaultFriends.cs):** `/api/platform` with `x-kp: 1`, the cookie read from `Set-Cookie`, sign-in by pasted code, buy, equip and gemBuy, and the friends ops with `game:"vault"` (presence every 40 s, count every 30 s).

## Checks the new server must pass

The existing test suites are the contract: the new server passes when they run unchanged against it, plus the Unity checks on the Mac.

| Check | What it proves |
| --- | --- |
| `npm test` (all files in tests/, test.js, test\_rules.js) | Every game’s rules, room flows, private-game access, retries that never apply twice, recovery codes, account rejoin, game switching, friends, gems and refunds |
| `npm run test:redis` | The same room suites against a real Redis, including races |
| server/vault/test.js and benchmark.js | Vault Rush health, signed and bearer sync, tickets, replay blocking, delta and bitmask frames, Mac-to-Render failover, HTTP fallback |
| tests/vault.js | Vault Rush simulation rules and lobby API |
| prototypes/shared-unity/web-rooms-test.cjs (arcade branch) | Full Last Laugh and Hidden Alliance games as the Unity client plays them, with replays and rejoin |
| Vault Rush Tools/net checks (vault branch) | Lobby, two-player match, site, sign-in, shop and friends against a local server |
| Mac runs (hd-play queue, arcade HANDOFF) | The real Unity games against the new server, side by side with the web |

Most tests call the Node handlers directly, so the first step of the build is to make them call over HTTP, so they can point at either server.

Open questions

- Where the new server and its database run, and what that costs.
- Whether Vault Rush’s match rules are ported to Rust or kept in JavaScript at first.
- How Royals are sold inside the phone apps, given Apple’s and Google’s billing rules.
