# Crown Clash: first-person reveal and battle (proposal)

Status: **built and upgraded** as the per-phone **Animated table** mode (Settings, or the Classic view / Table view button on the stage). The classic grid is unchanged when the mode is off.

## Decisions taken (owner)

1. **Reveal order:** the best card turns over first, then the rest in a deterministic shared order (nudging a loser into the second half at larger tables so the danger marker hops with suspense).
2. **Opening:** the host's Open row button stays, and each player can still tap their own cards. Every seat shows Opened or Hidden, round penalty points, 4-row pips, and can be tapped to inspect.
3. **Length:** about 0.65 s of build-up, then 0.82 s after the best card and 0.28–0.54 s per card, with a **Skip** button available during the reveal itself and a center **flip spotlight** for readability on 320 px / 12-player tables.
4. **Full-hand views:** a live-updating **Whole table** sheet (respecting reveal masking), a compact **"My 4 rows"** toggle on the table, tap-to-inspect opponent seats, and a round-end **Cards on the table** panorama in `finalPanel`.
5. **Art & battle:** illustrated SVG hands for **both you and every opponent around the table** (distinct seat cuffs, gripping hidden cards then flicking/tossing them onto the felt as they open, with directional toss-in to the center spotlight), 1–2 curved opponent arcs, attack-themed first-person impacts, flying `×penalty`, caller `+WP` / `−1` pops, seat-anchored emotes, center-felt tie clashes, and a non-blocking verdict ribbon.

Built in `src/arena.js`, `src/showdown.js`, `src/stage.js`, `src/results.js`, `src/social.js`, and `src/styles.css`, and checked by `tests/browser/arena.spec.js` (320 px with 12 players, desktop, spotlight, reveal skip, spoiler isolation, themed hits, tie pot, live overview, and panorama). Calm mode or reduced motion keep the table layout without animations.

## What happens today

After everyone is ready, the stage shows one row at a time (`src/stage.js` → `stagePanel`):

- A grid of tiles, one per player, with your tile first. Each tile has a name, the cards for that row, who called them, and a status (Hidden / Open / Lost / Safe).
- The host presses **Open row N**. The cards flip in a quick cascade, about 90 ms apart and never more than 0.7 s in total.
- The showdown (`src/showdown.js` → `runShowdown`):
  1. The page scrolls to the strongest hand's tile, which glows.
  2. One of 12 attack styles (dragon, eagle, thunder, shark, UFO and others) flies across the page to the loser's tile.
  3. The loser's card tears, with damage that matches the attack (burnt, bitten, frozen and so on).
  4. The verdict chip and the ×penalty appear.

  A tie runs `runClash` instead: two creatures meet in the middle and shake hands.
- After row 4, `finalPanel` shows everyone's full board.

What works well: the attack variety, the matching damage marks, Skip, calm mode, and every phone playing the same attack.

What holds it back:

- **It feels like a spreadsheet of tiles, not a table.** You look at your own card the same way you look at everyone else's. Nothing says "this is *my* card, and I'm sitting here."
- **The reveal is over in a blink.** All the cards turn over together, so there is no build-up like "who's in trouble?"
- **The battle is staged on a scrolling page.** The camera has to pan, and scrolling is locked so the creature doesn't miss. At 12 players the tiles are small and the attack crosses a long grid.
- **You never see the whole picture mid-round.** Everyone's full board only appears after row 4.

## The idea in one line

**Sit at the table:** your cards for this row are in your hands at the bottom of the screen, your friends sit around the table in front of you, their cards turn over one at a time while a "danger" marker hops between players, and the winning card comes to life to strike the loser.

## 1. The table scene (first-person)

```
┌──────────────────────────────┐
│ ROW 2 · Smallest card wins ●●○○ │   row title and progress (as today)
│                              │
│    (🦁)    (🐺)    (🦅)        │   opponents seated around the far side,
│    [▯]     [▯]     [▯]        │   avatar plus their face-down row cards
│  (🐯)                (🔥)     │   (two arcs once there are more than 6)
│  [▯]                  [▯]     │
│ ────────── felt table ────────│
│        ⚠ danger marker         │
│                              │
│      ╭────╮   ╭────╮          │   YOUR cards for this row: large, slightly
│      │ 7♥ │   │ 3♣ │          │   fanned and tilted as if held in your hands
│      ╰────╯   ╰────╯          │   (you can always see your own)
│  [ Open row 2 ]   picked by 🐺 │   host control / who called you
└──────────────────────────────┘
```

- **Your hand, held at the bottom.** Your row cards are big, fanned and slightly tilted, and always face up to you. Before the row opens they show a soft "only you can see this" glow. This replaces your tile in the grid.
- **Opponents around a table.** Each seat shows the avatar (with accessories and border), the name and that player's cards for the row, lying on the felt in front of them.
  - Up to 6 opponents sit on one arc.
  - 7–11 opponents sit on two tiers, front and back. The back tier is smaller, which adds depth.
  - A seat can be tapped to get a close look.
  - Seats keep the same order every row, so people learn where their friends sit.
- **No page scroll during a row.** The scene fills the screen (or the visible area below the header). The battle can then be staged inside a fixed frame, without the scroll-lock and camera-pan workarounds.
- **The setting.** A dark felt table with a warm lamp overhead and gold trim, keeping Crown Clash's current palette and card art. This follows the design guide's preference for a first-person setting with seated people and consistent light. Avatars "sit" behind the table edge, so you see head and shoulders.

## 2. The reveal: build-up instead of a blink

All the result data (`res.entries`, jokers, losers, penalty) reaches every phone together. The phone can therefore stage the reveal without any change to the rules or the server.

1. **Build-up (≈1 s).** The row rule slides in ("Smallest card wins"), a drumroll starts, the lamp dims a little, and your own cards lift slightly in your hands.
2. **Cards turn over one at a time (≈0.35 s each, 2.5–4 s in total).**
   - A **danger marker** (a skull or a cracked crown) sits on whoever is currently losing. It hops to a new player whenever a worse card appears.
   - That turns the reveal into a running question: *"It's on Ben… no, it's on you!"*
   - Each row gets its own readout:
     - **Row 1 (highest wins).** Each Ace that appears slams down a **×2** badge on the penalty counter.
     - **Row 2 (lowest wins).** Each 2 that appears does the same.
     - **Row 3 (closest to 10.5).** A small gauge fills under each seat. Going over 10.5 makes it **BUST**: the gauge cracks and the cards smoke. An exact 10.5 shows a **PERFECT ×2**.
     - **Row 4 (poker hand).** The hand name stamps in under each seat ("Flush!", "Pair"). Strong hands also raise the penalty, as the rules already do.
   - A joker first shows as a joker, then **turns into its card**. The current `morph` handles this today.
3. **Final face-off (optional, see decisions).** Instead of seat order, the phone turns over the safest hands first and leaves the **two players closest to losing** for last. Their cards flip together with a heartbeat sound. The loser isn't known any earlier than today; the reveal is only ordered to hold it back.
4. The turnover order and timing come from the round and row numbers, as the attack style does today. Every phone therefore shows the same order at the same moment, starting from the result's `at` time.

## 3. The battle: cards come to life

The attack happens *inside the table scene*. The existing 12 attack styles, sounds and damage marks are kept and staged better:

1. **The champion rises.** The strongest card lifts off the table, glows, and its creature bursts out of the card, using the current attack style. An "{Name} attacks!" caption appears.
2. **First-person payoff:**
   - **You are the loser.** The creature flies *at the camera*: the screen cracks or scorches, your cards tear *in your hands*, and the phone vibrates (if vibration is on). This is the moment people will scream at.
   - **You are the champion.** The creature launches from *your* hand at the bottom of the screen, so the attack starts with you.
   - **Anyone else.** You watch the creature cross the table from seat to seat, like a spectator.
3. **The penalty lands.** The ×penalty counter (including the ×2 slams from the reveal) flies onto the loser's seat. It lands with the existing shake and punch, then moves onto their round points.
4. **The table reacts.**
   - The loser's avatar shows the sad face and the others look happy (these exist today).
   - Players who called it right get a gold **"Called it! +WP"** pop above their seat.
   - Wrong calls get a small **−1** puff.
   - Emotes thrown during the battle appear from the throwers' seats.
5. **Ties.** The two tied champions' creatures leave their seats and meet over the centre of the table, then shake hands (the current clash, re-staged).
6. **Several losers.** Strikes go out a beat apart, as today, but now land on seats that are all on screen at once, so the camera doesn't have to move.

A full row should last about **6–9 s** from Open to verdict. **Skip** stays and jumps straight to the verdict.

## 4. Seeing everyone's hand

- **Table overview** (a toggle button, or a pinch-out gesture, on the table scene) shows everyone's full board, rows 1–4.
  - Rows already opened are face up and marked Lost or Safe.
  - Rows not yet opened stay face down.
  - Your own board is always fully visible to you.

  Privacy is unchanged: the server already sends `?` for other players' face-down cards, and that stays.
- **Round end.** `finalPanel` becomes a "cards on the table" panorama. Every seat's 7 cards appear in their 1-1-2-3 layout, with each row coloured by result and each seat's penalty total. The winner's seat gets the crown.

## 5. Phones, 12 players, calm mode

- **320 px phones with 12 players.** The back tier uses small seats (avatar 28 px, mini cards about 26 px). The player whose card is turning over gets a **spotlight** that briefly enlarges their seat, so every card turns over at a readable size. Row 4 (3 cards × 12) uses stacked mini cards in the seats. A larger view appears in the spotlight and in the overview.
- **Landscape and desktop.** A wider arc, larger seats and the same scene.
- **Calm mode or reduced motion.** The current quick flip stays, followed by the verdict, with no camera-facing hit or shake. The danger marker can still move, with no animation.
- **Heat and battery** (in line with commit `a44abd4`). Nothing animates once the scene settles. The table and lamp are static art, and the effects canvas runs only during a reveal or battle.
- **Polling.** The reveal and battle play once per row, keyed by room, round and row (as `revealKey` does today). Re-renders and reloads show the finished state without replaying it.

## 6. What changes where

| Area | Change |
| --- | --- |
| `src/stage.js` | New `tableScene()` replaces the tile grid for the current row (seats, your hand, danger marker, row readouts). The guessing panel and host Open control are kept. |
| `src/showdown.js` | Strike origin and target become seat positions within a fixed scene, so the camera pan and scroll lock go. New first-person hit for when you are the loser. Attack styles, damage marks and sounds are reused. |
| `src/cards.js` | A held-in-hand card variant (fan and tilt) and a mini seat card. |
| `src/stage.js` `finalPanel` | Becomes the end-of-round panorama. |
| New art | Felt table, lamp light and seat backdrop (self-hosted `.webp`). Avatars reuse the existing art. |
| `api/game.js` | **No rule or data changes expected.** The reveal is choreographed from the existing `rowResults`. |
| Tests | Browser checks at 320 / 390 / 1100 px with 2, 6 and 12 players. Also: reveal plays once, Skip works, calm mode, reload mid-battle, and a spectator's view. |

## 7. Suggested order of work

1. **Mock-ups first.** Static screenshots of the table scene at 320 px, 390 px and desktop, with 4 and 12 players, for you to approve before any real build.
2. **The table scene**, still using the current reveal and battle, so the layout can be judged on its own.
3. **The one-at-a-time reveal**, with the danger marker and per-row readouts.
4. **The re-staged battle**, with the first-person hit and the penalty landing.
5. **Table overview and round-end panorama.**

Each step can be shipped and played on its own.

## Decisions for you

1. **Reveal order.** Seat order (simple and fair-feeling), or the **final face-off** (safest first, the two most at risk last, for more drama)?
2. **Who opens the row.** Keep the host's single **Open row** button, or let each player **tap their own cards to reveal** them first-person, with the host button as a fallback?
3. **Length.** About 6–9 s per row (≈30 s across four rows), or shorter?
4. **Table overview.** An always-available toggle during the round, or only at the end of the round?
5. **Art.** Keep the current flat card and table look and add depth with layout and light, or commission new painted table and seat art (as Last Train has)?
