# Vault Rush • Phase 6 parity plan

## Online match checkpoint

Compared with the web game outside Unity. The map, items, Guardians, hands, match screen and sounds have run on Metal once (`Reports/Relay/hd-play-002`). Avatars, suits, effects, the winners' podium and the sky repair have not.

- HD map, gems, chests, crates, gear in the hand, both Guardians and their ten attacks.
- Match screen, menus, sounds, lobby and results.
- First-person hands for all avatars (`HdHands.cs`). Fourteen poses match the web view. First person is the normal view when HD is on.
- Full-body moves and cameras (`RoomPoses.cs`). Joint angles match the web in all 18 poses, checked on the fox, princess and robot.
- All 46 avatars with their web finish, moves and 14 accessories (`HdAvatar.cs`, `HdRunner.shader`). Bodies come from the shared roster. Every checked joint matches the web to within 0.1 mm through standing, walking, jogging, running, backing up and celebrating. Player rings and ground shadows are in. Not yet run in Unity.

- Both robot suits with assembly, punches, tech skills and pulses, the four summoning crystals, and Guardian arrivals (`HdSuits.cs`). Eight moments match the web view side by side.

Item and island effects (sparks, charge and swing effects, impacts, nets, springs, return cannons, jump mushrooms, garden signs) are ported and were compared with the web game in a browser harness, not in Unity.
Winners' podium and scoreboard with celebrating characters, confetti, portraits and match awards (`HdStage.cs`, `RoomResults.cs`). The host can return the room to the lobby for another run. Compared with the web layout for solo, three a side and twelve players in the same harness.
Lobby as full as the web one (`RoomLobby.cs`, checked on Metal in hd-play-004): the party stands in front of the vault four to a row with name tags and feet rings under the web's lobby lens, and the entry card shows your avatar. The raid party panel has server status, the room code and an invite link (both copied to the clipboard), Players, the mode switch (Free-for-all, Solo run, Teams) and Start run, which says why it can't start (uneven or unbalanced teams, waiting for the server). The Players sheet has portraits, roles, bot add and remove with Easy or Normal difficulty, Jade and Coral columns with move buttons, and Remove with the web's confirmation. Leave asks first and gives the seat back. Refusals from the room, such as a guest pressing a host-only control, show as a note and keep the room open. The room changes were checked against the real gateway code with `dotnet run --project Tools/net/check -- lobby`; the screens passed on Metal in hd-play-004; from hd-play-008 the lobby uses the web's lens and labels at every party size.
Map switch (`HdPlay.cs`): Map · HD and Map · Classic on the entry card and in the lobby, beside the mode switch for the host, as on the web. The pick is kept on the device and switching reloads the scene with the room seat kept, as the web reloads the page. Players start on Classic, as on the web. `-classicMap`, `-hdMap` or `VAULT_MAP=classic|hd` fix the map and grey the button; pilots and lab captures stay on HD. A manual `-room` launch starts on Classic unless one of those is given. Not offered during a match. Unity's Classic map is the older look: no HD items, podium or dressed avatars. Not run in Unity yet.
Player card (`RoomLobby.cs`, hd-play-010): tapping a portrait or name in the Players sheet shows the web's card for what the room knows: portrait, avatar, border, accessory and a bot, guest or account note. A 2D portrait stands in for the web's turning 3D preview. On your account seat, another player's card also asks the friends service, as the web's card does, for their friend state and saved stats (joined month, matches, wins, Vault Rush record), with Add Friend or Accept request (`RoomFriends.cs`).
Account sign-in (`VaultAccount.cs`, `RoomAccount.cs`): the web's app sign-in. Sign in opens the site in the browser, the player signs in with Google or Apple there and pastes the 16-character code it shows. The session is kept in memory for the launch only. Signed in, the chip opens your card with your saved stats.
Shop (`VaultShop.cs`, `RoomShop.cs`): the web's Customise Avatar shop and Royal Shop with the same request bodies: buy with Crowns, equip, take off, gift packs, and unlocking with Royals already in the account after a confirm. Royals are only bought in the player's own browser on the site; Unity never sends a checkout.
Friends (`VaultFriends.cs`, `RoomFriends.cs`): the web's Friends sheet from your account card: Friends, Requests and Recent Players tabs, your friend code with Copy, Add Friend by code, Remove with a second tap, Accept, Reject and Cancel, Invite while waiting in a lobby on your account seat, and Join on a friend's Vault Rush invite (it leaves your room first, then dismisses the invite once you are in, as the web does). Invites to other games say to open them in the browser. Presence is sent every 40 seconds, as the web does.
Voice chat (`RoomVoice.cs`, `Voice/`): the web's room voice over LiveKit, behind the `VAULT_LIVEKIT` define. Needs the LiveKit Unity package (Git LFS) and a LiveKit project for grants.
Phones (`Editor/VaultBuild.cs`, `Phone.cs`, `Tools/phones/build.sh`): iPhone and Android build steps with signing from environment variables. Need the Apple and Google developer accounts and real devices.
Checked here without Unity (`Tools/net/check`): `account`, `shop`, `servers`, `site`, `friends` and `lobby` modes against loopback copies of the site's real endpoints.
Not yet compared on the Mac: the account, shop, friends and voice sheets, and phone builds.

## Phase 6A implementation checkpoint

The following inventory updates the original planning audit below. All Unity rendering, native input, Metal timings, mixed Unity sessions and physical phones await Mac verification.

- VaultWire implements map 43 health discovery, guest entry, session injection, create and join, ticket authentication, compact snapshots and deltas, roster, start, checkpoint, reconnect, results and diagnostics. Default tests are local only. A trusted host can supply ConnectRoom with a VaultLink using an HTTPS site, authenticated HttpMessageHandler with redirects disabled and a WSS allowlist. No embedded secrets or live login UI. Hosted account, WSS, route failover and HTTP-only play remain unverified or pending.
- RoomMotion buffers remote poses and replays pending inputs after authoritative corrections. RunnerPhysics covers core locomotion. Seven deterministic web traces cover turning, jump and dash, slide, stun, charge, wall and stair motion. Do not infer complete dynamic contact parity. The original server resolves player and Guardian separation, tackle, combos, charged damage, knockback, special terrain and gear. Check corrections during collisions, missed snapshots and landings. Foot placement is approximate. No network clock freeze for impacts.
- RoomPlay and RoomHUD provide local matches, two camera modes, multi-input controls, safe-area overlays, names, teams, health, score, clock, minimap, compass, cooldowns, hit feedback and network stats. Full item art, attack choreography, second Guardian appearance, accessibility and device-specific tuning remain open.
- The equipment catalog prepares ten types and attachment handling. Roster conversion is opt-in. Test with the isolated gateway running from prototypes/vault-rush and built web assets.

```bash
VAULT_ROSTER=cat,ghost,ninja,phoenix,chronarch,fox+crown BASE_URL=http://127.0.0.1:3193 CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node Tools/export.cjs
```

Inspect BenchRuns/roster before staging approved samples under Unity6/Assets/Resources/Roster in a disposable checkout. Check eyes, sockets, accessory alignment and rigid Ghost parts in motion. Use only server-authorized appearance data. Missing bodies fall back to Fox. Export validation is structural. Outfits and accessories retain exported poses. Full facial retargeting, inventory UI, entitlement integration tests and bulk migration of the 43 remaining bodies are pending.

Audit against the web code in the shared branch at `120b0e73171e8ee55a9c59b4418fb3b7730ec5ab`, map 43. This is a plan for a client. The production server and protocol stay in place.

The Unity lab currently supports an offline, fixed-deal Classic encounter, Fox, Rabbit, Panda, one stationary Golden Guardian, Titan Smash, local movement and a diagnostic HUD. The 12-player scene uses repeated models and scripted inputs. It cannot join a real room. Screenshots, geometry counts and offscreen timings do not establish gameplay parity.

## Roster

The authoritative inventory for asset preparation is `public/models/avatars/manifest.json`. Verify entitlements separately against the account API. All 46 are in `Resources/Roster`.

| Tier | Exported | Still to export and validate |
|---|---|---|
| Free | Fox, Panda, Rabbit | Cat, Dog, Bear, Frog, Lion, Pig, Koala, Owl, Tiger, Penguin, Monkey, Elephant, Mouse, Chicken, Cow, Dino, Unicorn |
| Shop | — | Dragon, Robot, Alien, Ghost, Wizard, Ninja |
| Legendary | — | Phoenix, Shadow Phoenix, Moon Wolf, Samurai, Thunder Tiger, Gold Lion, Reaper, Rose Princess, Butterfly Fairy, Star Witch, Pop Star |
| Immortal | — | Chronarch, Cinder Oni, Lotus Queen, Sun Fox, Seraph, Leviathan, Pearl Mermaid, Moon Goddess |
| Exclusive | — | King of Spades |

Preserve the `avatars3d/studio.js` fit transforms, outfits, face animations and per-character scale. Verify all 14 accessory assets (aureole, crown, firewing, flower, halo, hat, headphones, horns, icecrown, laurel, mustache, shades, suncrest, tidehorns). Test wing, head, tail, glove, held-item and back sockets separately. Duplicate eye and mouth node names must be bound by stable index or path before adding facial animation to cloned rigs. Retain the existing three exports as regression fixtures. Verify every model during locomotion, action, suit assembly and podium shots.

## Missing systems and acceptance criteria

| Priority and milestone | Web behavior to match | Exit test |
|---|---|---|
| P0 · transport | `server/vault/index.js`, `lib/vault-live.js`, `public/vault/live.js`, `network.js` and `readiness.js`. Account or guest entry, server discovery and room reservation, handshake, roster, start gate, compact delta stream, stale-version rejection, reconnect and results. | Record sanctioned local fixtures for a full state, delta, missing base, reconnect and end. Replay without network access first. Then join a local two-player test room with one web player and one native player. |
| P0 · movement | `map.js`, `simulation.js`, `motion.js`, `world.js`. Authoritative ground, collision and speed with carried weight, separation from players and bosses, wall run, double jump, air dash, slide, slide tackle, landing, momentum, charge and three-hit punch chain. First and third person, peek, camera-relative aim and lock, view switching. The prototype's dash, punches and stun response are local approximations. | Replay the same input sequence across both clients. Check nose-to-wall, rail slide, stairs, simultaneous contacts, stuns, blocked controls and correction after a late frame. |
| P0 · input and HUD | `play.js`, `hud.js`, `radar.js`, `action-icons.js`, `style.css`. Landscape safe areas, separate touch identifiers for stick, aim and actions, held and released attacks, item swap, peek, mouse lock, keyboard hints, sensitivity, vibration, reduced motion. Recreate compass and timer, minimap, team colors, gold, HP and max HP, combo, KO, rank, status durations, hit markers and notices. | Move, aim and jump concurrently on real iOS and Android devices. Test both landscape directions, cutouts, focus loss, touch cancellation and a controller losing focus during a charge. Verify 60 and 120 Hz pacing separately. |
| P1 · room and match loop | `lib/vault.js`, `play.js`, `finish.js`, `podium.js`. 1–12 seats, host changes, bot controls, manual team assignment, balanced Jade/Coral teams, solo, invites, exit, kick and 60 s inactivity removal. Countdown, five-minute timer, late-round warnings, rematch, ties, per-team breakdown, KO standings and solo/team podiums. | Finish solo, even-team and reconnecting matches with identical roster, scores and awards. Never let a client commit rewards. |
| P1 · treasure and survival | 10/25/50/75 gems, loose drops, sack weight and central bank. The 1.5 s deposit pays 1.25× at 100 and 1.5× at 200. Preserve end-of-round haul, crown rules, supply-drop contests (2 s for 150 and speed), 30 s Gold Rush rotation (250), 150 gold per enemy KO. Match 100 starting HP, delayed regen, 2.4 s KO, sack and equipment loss, 2 s safe return and max-HP awards. | Replay exact values at 99/100 and 199/200, interruptions, competing claims, KO near timeout and overlapping deposits. |
| P1 · props | Four randomized treasure chests. Royal 100 HP / 45 instant + 105 loose, Golden 150 / 75 + 175, Mythical 200 / 120 + 280. Respect 26 s chest respawn, loose loot hold and expiry, break animation, 16 randomized crates, active and spare gear, replacement, ammo, cooldown and swap. | Verify two attackers breaking a chest on the same tick, no duplicate rewards and correct collection delays. |
| P1 · islands and map | Fixed geometry exists. Add shuffled biome deal, HD appearance toggle with compatible layout, animated vault and landmarks, loot placement, wind and ice, 12 randomized mushroom pads, speed lanes, transit seals, return cannons and single-user healing springs with expanding barrier, 3 s hold and 10 s cooldown. Keep retired moving and heat tiles disabled for map 43. | Test all 24 deals, every bridge in both directions, pad-to-landing paths, two simultaneous spring entrants, full health and barrier release. |
| P2 · Guardians | `guardian.js`, `guardian-strikes.js`, `golden-skills.js`, `obsidian-skills.js`. Golden uses Titan Smash, Rocket Fist, Solar Barrage, Bull Rush and Divine Judgment. Obsidian uses Void Beam, Crystal Eruption, Black Hole, Shadow Blink and Dimensional Rift. Add rise, pursuit, line and area telegraphs, targeting, release, knockback, armor states, down, respawn and defeat. Support neutral three-life 150 HP guards and summoned one-life guards separately. Legacy slam/meteor/rift apply only to older rule sets. | Compare ten fixed-time replays. Verify impact volumes against target direction, correct jump avoidance, stagger, knockback, owner immunity, HP, assist attribution and damage-to-gold credit. Verify final blow pays the immediate share and +25 max HP. |
| P2 · summons | `summons.js`, `island-fx.js`, `simulation.js`. 300 HP cores, claim on final blow, 30 s cooldown. Inferno summons Golden and Glacier Obsidian. Up to three distinct summoners per Guardian, 600/750/900 HP. Verdant suit uses Quake and Thorns, Astral Gravity and Plasma. Owner-only, 3.4 s protected assembly, independent 300 HP hull, taller view, normal attacks, item lockout, exit and destruction. No legacy passive aura bonuses or automatic 30 s suit expiry on map 43. | Verify ranged final hits, simultaneous claims, owner and team attribution, robot breaking while netted, pilot exit and reacquisition limits. |
| P2 · presentation | `sound.js`, `duel-audio.js`, `hud.js`, `play.js` and shared platform services. Spatial cues, attack and pickup feedback, damage text, screen-edge shield, magnet and healing feedback, spring and pad reactions, settings and LiveKit membership across lobby/start/reconnect. Match friends, profiles, account inventory, shop access, language and 3D how-to-play flows via existing services. | Cross-platform voice test, mute, permission refusal, background/foreground, player departure, reduced motion and sound disabled. Validate kill feed and leaderboard against the server. |

### Gear matrix for P2

Use the deployed version's simulation fields for timings. Port presentations from `armoury.js`, `activation.js`, `strike-pose.js`, `spear-pose.js`, `dive-impact.js`, `nets.js`, `hands.js`, `shield-inside.js` and `explosion.js`. None of these ten items is playable in Unity yet.

| Gear | Required coverage |
|---|---|
| Hammer | Seven uses, sweep, 1 s aim, rush and slam, stun, cooldown, aimed airborne dive |
| Spear | Seven uses, stab, charged piercing throw, carry and wall pin, ground plunge |
| Bomb | Two throws, direct impact or one bounce, radius damage, knockback, structure hits |
| Net | Wide group trap for 3 s, movement inside, allies, enemies, robots, bosses and dissolving mesh |
| Mine | Placement, delayed arming, 40 s expiry, enemy trigger and explosion |
| Rocket | Three rides up to 4 s, steering, dismount, collisions, blast and knockback |
| Hook | Two grapples, surface/player hit detection, cable, reeling, interrupted motion |
| Bubble | Two-hit or 10 s expiry, burst and first-person shell |
| Magnet | 7 s attraction within 4.5 m, collection ownership and first-person particles |
| Medkit | Deploy, 900 ms setup, 10 s field, radius 3.4, 16 HP/s and ally filtering |

## Network contract and rollout

1. Keep the current Node authority. Authenticate through the existing gateway, including the map check and server readiness. Request a fresh short-lived grant. Keep server secrets outside the build and logs. A ticket lasts 12 seconds. Never ship a signing key.
2. Connect to the assigned WSS endpoint. Send ticket plus delta, compact and metrics capabilities. Track frame IDs and bases. Reject unmatched patches, resync via the existing recovery path, and retain immutable prior samples for interpolation. Preserve motion mask order `x,z,y,dx,dz,vy,angle,run,grounded,seq`. Mirror Z and yaw only at the renderer boundary.
3. Send sequenced controls with match start, including the correct action edge. Respect 20 ms send spacing and buffered-send limits. Separate 60 Hz server scheduling and simulation integration from client display rate. Reconcile pending local inputs after acknowledgments. Never feed interpolated poses back to the simulation. Test jitter, duplicate/missing frames, late input, server handoff and clock drift.
Live servers (`VaultServers.cs`, `VaultReadiness.cs`, `RoomServers.cs`). Players use the live site, as the web always does: any launch without test flags (phones) or `-room -live`. `-pilot`, `-local` and a bare `-room` keep the loopback test server, so Mac commands are unchanged. The entry card names the server in small text. Sockets must be wss on port 443 at the two vault hosts in vercel.json's connect-src, `vault.krankspwns.cc.cd` (lib/vault-primary.json) and `krankspwns-vault-rush.onrender.com` (lib/vault-live.js), path /play, or /latency for route timing. Room POSTs carry the session cookie only on the account's own site, so the seat gets the account's name and look. A guest who signs in during the lobby takes the seat with Use account (`linkAccount`). Guests play as before. The lobby badge follows readiness.js: Checking server, Server ready, Reconnecting · Ns, Server updating, Retry server (tap to check again) and Update the game for a newer server map, since a native build can't reload. Start waits for Server ready. Live mode wakes Render and times both routes to send preferRender at Start. Entry waits at most 3 s for the health check and refuses only a newer map. Checked offline and on loopback with `Tools/net/site.cjs` (rooms and accounts in one store) and `dotnet run --project Tools/net/check -- servers` and `-- site`. Nothing has connected to the live servers yet.

4. Gate network work on local fixtures and a sandbox match. Do not change production routing or write to live rooms. Validate 12 seats, both server routes in staging, 5-minute thermal traces on phones, packet loss, voice, frame pacing, storage and startup before proposing any release. Keep Three.js available until capture, control, performance and protocol parity are reviewed.
