# Vault Rush: make it a heist you feel (proposal, version 3)

**Current rules (map version 14)**

Everyone plays for four minutes. A warning sounds with 30 seconds left and the
last ten seconds tick down on the match clock. Banked gold keeps its multiplier.
Carried treasure counts once at face value when time expires. Each rival KO
secures 200 gold immediately. Individual KO standings show the bonus already
included in the final totals, even for team matches.

A bubble shield lasts ten seconds or one hit. Ember and Frost each have three
lives with 200 HP per life. Each attack uses its regular damage. On each defeat, gems scatter and remain
available to any player for twenty seconds. The first two drops contain
twelve gems each, the final drop eighteen. Each gem is worth 25 gold.
The boss returns smaller after each of the first two defeats, then stays
out until the next match. Garden crowns still rotate before the bosses wake.

Thrown spears deal 50 damage and stun for two seconds. Each of two Guardians alternates
a jumpable slam, targeted meteors and a linear rift. Move clear of the marked
areas before impact. Each locks onto a different nearby runner. An unassigned
Guardian patrols until there is a free target.

The arena is 50% wider in both directions. Each match deals twelve mushroom
pads and sixteen mixed crates. The next draw excludes the previous item at
that crate.

## Earlier versions and original proposal

Update (map version 5): running now has acceleration, a sprint and a slide; the
two-player chests open for one player; garden crates hold gadgets and plaza
crates hold weapons (spear, war hammer, bombs); hits no longer interrupt
banking, only a knockout does.

Status: **built** (26 December 2026), all four steps, plus a new look for the world. It has been tested by
bots and browser tests, not yet by a room of real people.

Update, later the same day: the map is now a **walled arena**. Nobody can fall, and the bridges and rims no longer collapse,
so ledge grabs and falling losses are gone. Everyone has 100 health: punch 12, smash 30, Guardian slam 35, vent 12, hot tile 10.
A knockout drops a third of the sack plus any crown, then the player gets up after 2.4 seconds with 2 seconds of safety.
Health refills after 5 quiet seconds. This replaces the "falling" and "punches spill gold" rules below.

What changed from the plan while building:
- The look: a bright floating sky city with textured stone, painted panels, grass, trees, soft shadows, a cloud sea and
  light that turns from afternoon to a burning dusk across the three acts. All art is original and made by
  `tools/vault-textures.py` and `public/vault/scenery.js`. Phones with less memory skip shadows and some detail.
- Bank time is 1.5 seconds, falling costs half the sack, and the match is four minutes, as proposed.
- The final escape replaces the old "Escape +40" button: board the airship for +100, and +60, +30 more for second and third
  (+100 more for first).
- A smash needs Punch held for about half a second. Three smashes daze the Guardian and drop the 300 gold Royal Crown.
- Hosts can pick Easy or Sharp bots.
- Rule changes must bump `VERSION` in `public/vault/map.js`. A live server on an older version is skipped until it redeploys.

**The idea in one line:** you are inside a floating vault, your arms are full of gold, and you can hear someone running behind you.

## What changed since the last proposal

| Already on master | What it means for this plan |
| --- | --- |
| First-person view, drag to look, chase camera button | My camera idea is done, and better than I proposed. Dropped. |
| Nine islands, coloured gardens, speed pads, clouds, new sky | The world is big enough. No new map needed. |
| Mini map with rivals, crown and heading | Finding your way is solved. |
| A crown worth 150 that moves every 30 seconds | The main goal exists. It needs to matter more. |
| A fist when you punch | A good start on "being there". Build on it. |

**The new situation:** the view is now immersive, but the rules underneath are still those of a top-down gem collector. At eye level you cannot see your own bag, who is behind you, or why you just got knocked over. That is the gap to close.

## What still holds it back

From playing it and running the real rules with bots (single runs, rough numbers):

| Problem | Evidence |
| --- | --- |
| The best plan is boring | With 4 bots, the two looping the nearest island scored about 3,600 each. The two chasing the crown got about 700 and 1,900. Bots play it clumsily, but near gems are clearly too good. |
| The solo goal is over at once | 400 gold takes a basic bot about 33 seconds of a 5-minute match. |
| Being rich feels like nothing | "Bag 70" is a number at the top. No weight, sound or danger. |
| Hits come from nowhere | You turn slowly by dragging, so a punch from behind has no warning and no direction. |
| Falling is wasted | In first person it could be the best moment in the game. Today you jump straight back to the middle. |
| Bots are not rivals | They never punch. |
| It is nearly silent | A few beeps. Sound is half of first person. |
| The ending is a text list | And escaping opens a plain browser pop-up. |

**Bug, still there:** every bot you add has the same name and ID ("Mochi"), so a lobby of 4 shows only 2 characters.

## Part 1: Feel it in your hands

This is the most immersion for the least risk. The rules do not change.

1. **Your paws and your sack.** Your animal's own paws show at the bottom of the screen, holding a sack that swells and glints as it fills. They pump when you run, stretch when you jump, and grab at gems.
2. **Hear the danger.** Footsteps behind you get louder and come from the left or right. Your sack jingles, and so does everyone else's, so a rich rival can be heard. Add wind, creaking bridges, and coins that rise in pitch as you chain them.
3. **Hits you can read.** A flash on the side it came from, a jolt of the view, stars, your gold spilling out in front of you, and a short phone vibration. Landing a punch gets a tiny freeze and a crunch.
4. **The fall.** The view tips, the island shrinks above you, and your gold tumbles past through the clouds. Then a big bird catches you and drops you at the bank. About 1.5 seconds.
5. **Look behind.** A quick-look button, plus a soft edge glow when a rival is close behind you.
6. **Comfort.** A Settings switch turns off view tilt and jolts. Reduced motion does this automatically.

## Part 2: Make greed exciting

1. **Weight.** Past 100 gold you slow slightly, and past 200 more so. The sack starts to block a corner of your view, so being rich is literally harder.
2. **Banking takes 1.5 seconds.** You pour the coins in and cannot look away from it. The bank becomes the most dangerous place on the map.
3. **Big hauls pay more.** +25% for 100 or more at once, +50% for 200 or more.
4. **Wear the crown.** Taking it puts it on your head. Everyone else sees a beam of light above you and your dot turns gold on the map; you see a golden rim around your view. It only pays when banked. You cannot punch while wearing it, but you can **throw it** to a friend.
5. **Fix the easy route.** Gems beside the bank are worth less and return more slowly, so the gardens and the crown are worth the trip.
6. **Bots that play.** They shove, steal, chase the crown and run away when rich.

## Part 3: A match that builds

Shorten to **4 minutes**, in three acts. Sky, music and light change with each.

| Act | Time | What happens |
| --- | --- | --- |
| **Sneak in** | 4:00–2:30 | Crown chase as today. |
| **The vault wakes** | 2:30–1:00 | The ground shakes. A stone **Guardian** climbs out of the centre and hunts the richest bag. From eye level it towers over you. It is slow and funny, winds up clearly, and can be led into your rivals. |
| **Get out** | 1:00–0:00 | Bridges and island edges drop into the clouds. An **airship** docks at one garden. Being aboard pays +100, more for the first three. Banked gold is always safe. |

Players who are aboard early can lean over the rail and drop a coin shower, a gust or a banana peel every 10 seconds, so nobody just watches.

**The ending:** a treasure room where everyone stands on their own pile of gold, plus three awards such as **Biggest haul**, **Best shove** and **Most falls**.

## Part 4: Reasons to play again

- **Garden tricks**, shuffled each match: green bounces you, blue is ice, pink has wind gusts, orange has tiles that burn and drop.
- **One item at a time:** bubble shield, banana peel, magnet, or grappling hook. The hook would feel best of all in first person.
- **Dash** with a second tap of Jump, and a **ledge save** when you only just miss.
- **Solo stars:** 1, 2 or 3 stars against the Guardian, replacing the 400 target.

## Keeping it smooth and fair

- First person shows far more of the world at once, so frame rate on real phones needs checking before adding effects. Extras switch off automatically on slower phones.
- New rules go in the shared simulation, so every phone and the server agree.
- Turning by touch is slower than a mouse. Wind-ups are long enough to react to on a phone, and punches keep today's automatic aim.
- First person and chase view must be equally fair. Anything you can only see in chase view needs a sound or edge glow in first person.

## Build order

| Step | What you get |
| --- | --- |
| **0. Fix** | Unique bots, in-game escape box |
| **1. Feel** | Part 1 |
| **2. Greed** | Part 2, then **play it with friends** |
| **3. Drama** | Part 3 |
| **4. Variety** | Part 4 |

Stop after step 2 and play. If running home with a full sack is not already exciting, fix that before building the Guardian.

## Decisions for you

1. **Mood:** funny and chaotic (recommended), or tense?
2. **Match length:** 4 minutes (recommended), or keep 5?
3. **Falling:** lose half your bag (recommended, since bags will be bigger), or all of it as now?
4. **Who builds what:** Benny is changing these same files today. One of us should take each step, so work does not collide.
