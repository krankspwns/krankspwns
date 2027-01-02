# Landscape and audio checks on the private web builds

The base was `00f5f1db` on `look/unity-web-match`. Unity 6000.0.62f1 compiled WebGL players on the Mac Studio. Browser captures use test identities. The comparison pairs show the previous private Unity build on the left and the candidate on the right unless labelled otherwise. Random hands and spawns vary.

## Reproduction

- Build with shared-unity/build-client.sh or vault-rush/build-web.sh, one game at a time. Keep the output outside the checkout.
- In WebKit 26.0 use an iPhone 13 profile at DPR 3. At 844 × 320 the old 844 × 390 layout left about 76 CSS pixels on each side. Open practice, tap a card, pick a role and choose a bid. Also run Web/verify-practice.cjs at 844 × 390 against the private test origin.
- Run `node Web/verify-effects.cjs /path/to/builds` from shared-unity. Requires the Crown Clash and Bridge output folders. The test checks packaged source, dispatch, fallback and four offline Crown effects. It does not measure speaker output, mix balance or timing on physical iOS hardware.
- Use `node compare/pair.cjs before.png after.png pair.jpg "Game name"` on captures at the same pixel size. Keep raw room identifiers and test credentials out of published evidence.

## Crown Clash

The practice board expands its status strip, player spacing, slots and tray without scaling individual cards. WebKit recorded tap and place on the final build. The first pass still played tap when placing a card. Drag start and return now use the corresponding original cues. The bridge sends supported combat and reaction names to the web engine and leaves unsupported cues to Unity. Special borders keep their artwork. Unbordered legendary faces use a feathered violet edge.

![Crown Clash](crown-clash.jpg)

The Chrome loopback test used compare/chosen-cards.cjs with ALLFACES=1 and compare/faces.cjs with fox, phoenix, moonwolf, witch, samurai and princess. Eight seats included the host and the test client. The lobby crop excludes room details. The clients order the seats differently. Unity shows a stronger purple halo on this background. On the felt the poses vary and Unity reserves width for the controls. The same five of diamonds is visible in both captures.

![Lobby avatars](avatars-lobby.jpg)
![Characters at the table](avatars-solid.jpg)

## Last Train

The role picker expands the space between portraits while keeping portrait proportions. Practice, station and main journey views pass a wider rectangle into the scene and its projected touch logic. The original TrainSfx assets exported from the web recipes remain in place.

![Last Train](last-train.jpg)

The final 844 × 390 private WebKit practice check passed for all three table games. Region occupancy was 0.58 for Crown, 0.84 for Train and 0.93 for Bridge. These figures check whether the expected UI was visible. They are not similarity scores.

## Hidden Alliance

The felt and hand now use the spare landscape width. The bid panel shifts to the right with its hit targets. A tap at (661, 92) selected 1 on the wider table. WebKit reported the original browser tap and deal functions running. The play-card effect is also connected. The music toggle and saved preferences remain separate from legacy.

![Hidden Alliance](bridge.jpg)

## Vault Rush

Chrome 159.0.8154.113 at 844 × 390 with touch emulation. Two guest players joined a local room, one in each version. Tested the opening, walking, stopping and camera swipe. The web game starts each round at −0.24 radians. The former Unity build started at −0.14. Reset pitch and yaw at the round boundary and scale touch yaw by viewport width with a 0.72 vertical factor. Both maps already used the same normal first-person field of view. Existing HUD sound recordings remain in place.

![Classic before and after](vault-classic.jpg)
![HD before and after](vault-hd.jpg)

These pairs are simultaneous views from different spawns. The host sees the other player in front. The two seats cannot serve as pixel references for the world. HUD placement is similar. Hand shading and scenery detail still differ, especially at high-contrast edges on HD.

![Classic shared room](room-classic.jpg)
![HD shared room](room-hd.jpg)

### Diagnostics

- Earlier staging intercepted the whole document. Chrome blocked that page’s WebSocket with ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS. The HTTP fallback still allowed a Classic match. A test-only permission setup attempt returned Invalid PermissionDescriptor and was removed. Retesting with the real page origin and staged assets allowed both HD clients to receive WebSocket frames. On the final private Classic URL with no interception of game files and no permission overrides, both clients also received at least 850 frames. All four games passed SHA-256 comparisons of the served HTML and Build files.
- Chrome reported unsupported Hidden/CoreSRP/CoreCopy and Hidden/Universal/HDRDebugView shaders in previous and current Unity builds. Both maps rendered. The local legacy fixture returned 404 for /api/platform. Neither issue was observed to stop guest play.
- Across navigation, load and gameplay the staged HD run saw a requestAnimationFrame interval of about 917 ms. This measurement includes setup and capture. The final Classic run also had a long interval of about 950 ms. This cannot isolate a gameplay hitch.
- Unity reported three Crown warnings and one Train warning, including an empty statement, unreachable code and an unused local function. Bridge reported zero. No compiler errors.
- Joker Bomb and Museum Hide and Seek reached Chinese practice gameplay in WebKit. No legacy counterpart exists for either, so these private builds were left unchanged.

## Limits

These are targeted browser checks. They do not cover every animation, audio mix, room phase, physical iPhone or account feature. Preserve the intentional absence of Classic view in Crown Clash. [The previous report](../WebCompare07/README.md) documents further variation in glow and seat placement. Menus and dialogs can still have centered content. No parity score is inferred from unrelated cards or camera positions.
