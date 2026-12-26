# Vault Rush: make it a heist you feel (proposal)

Status: **proposal only**. Written against the nine-island crown chase version (`4c91448`).

**The idea in one line:** you are robbing a floating vault that wakes up while you steal from it, and the greedier you get, the harder it is to get out.

## What happens today

The base is good and just got better: nine islands, four colourful outer gardens, speed pads, a mini map, and a crown worth 150 that moves every 30 seconds. What is still missing is pressure, surprise and impact.

I ran the real rules with bots and a simple scripted player (one run of each, so treat the numbers as rough):

| Finding | Evidence |
| --- | --- |
| The solo goal is over almost at once | The target is 400 gold. A basic bot reaches it in about 33 seconds and ends the 5 minutes with about 3,700. |
| Chasing the crown looks like a losing plan | With 4 bots, the two that loop the nearest island scored about 3,600 each. The two that go for the crown scored about 700 and 1,900. Bots play it clumsily, but the long trip for 150 has to compete with easy gems next to the bank. |
| Being greedy has no real cost | A full bag never slows you, and banking is instant when you touch the middle. Nothing makes a big bag scary except another player's punch. |
| The match has one rhythm | The crown moves every 30 seconds, but the same gems return on a timer and nothing breaks until the last minute. |
| The crown is just a big gem | It goes into your bag like any other loot, so nobody can see who took it. |
| The gardens differ only in looks | All four play the same way. |
| The view is far away | The camera moved about 28% further out to fit the bigger map, so your animal is small. |
| Bots are not rivals | They never punch and never lift a chest. |
| Escaping is not a decision | It is always +40, from the safe bank, so the best plan is to do it in the last few seconds. It also opens a plain browser pop-up. |
| Hits feel light | A few short beeps, no music, no camera shake, no vibration. Falling just puts you back in the middle. |
| Leaving early is dull | Once you escape you only watch. |
| The ending is a list | Results are lines of text. |

**A bug to fix first:** every bot you add gets the same name and ID ("Mochi"). They all count as players, but only one is drawn. A lobby of 4 shows 2 characters.

## The new match: 4 minutes, three acts

| Act | Time | What happens | How it feels |
| --- | --- | --- | --- |
| **1. Sneak in** | 4:00–2:30 | Today's crown chase: small crowns move between the gardens. Learn the map, grab, bank. | Playful |
| **2. The vault wakes** | 2:30–1:00 | The centre cracks open and the **Royal Crown** rises. A stone **Guardian** wakes and hunts the richest bag. | Tense |
| **3. Get out** | 1:00–0:00 | The sky darkens, bridges and island edges break away, and an **airship** arrives for the escape. | Panic |

The sky, music and lighting change with each act, so you know the stage without reading anything.

## What makes it fun

### 1. A bag that gets heavier
- Gold makes a **visible sack** on your back that grows and jingles. Everyone can see who is rich.
- Over 100 gold you slow down a little; over 200 you slow more and leave a glowing trail.
- Banking takes **1.5 seconds of standing still**, with coins pouring out. You can be interrupted, so the bank becomes the best place for an ambush.
- A big haul pays extra: +25% for 100 or more in one go, +50% for 200 or more. "One more gem" becomes a real question.

### 2. A crown you actually wear
Build on the crown that is already there. Whoever takes it **wears it on their head** with a beam of light above them and a marker on the mini map. It only pays when banked. The wearer cannot punch, but can **throw it** to a friend, or away in panic. Gems near the bank also become smaller or slower to return, so the crown is worth the trip. In act 2 a single Royal Crown worth 300 replaces the small ones, so everyone wants the same thing at once.

### 3. The Guardian
A big, funny stone golem, not a scary one. It walks towards the richest bag, winds up clearly, then slams. You can dodge it, hide behind it, or **lead it into your rivals**. It also gives solo players a real opponent.

### 4. Give each garden its own trick
The four gardens already look different. Make them play differently too:

| Garden colour | Hazard | Reward |
| --- | --- | --- |
| **Green** | Bounce mushrooms | Easy, small gems |
| **Blue** | Slippery ice | Fast chains of gems |
| **Pink** | Wind gusts push you | Gems that float past |
| **Orange** | Floor tiles that burn, then drop | The richest gems |

They swap places each match, so nobody learns one perfect route.

### 5. Better things to do with your hands
- **Dash:** tap Jump in the air for a short burst, once per jump.
- **Hold Punch** to wind up a big hit that sends people flying. A quick tap is a shove.
- **Ledge save:** fall near an edge and you hang on for a second. Tap to climb up, or a rival can stomp your paws, or a friend can pull you up.
- **One item at a time**, from small crates: banana peel, bubble shield, magnet, or grappling hook.

No extra buttons: Jump and Punch do more, and Grab uses the item when nothing is in reach.

### 6. An escape that matters
In the last 30 seconds the airship hovers at the edge of one island, shown to everyone. Being aboard pays +100, and the first three aboard get more. **Gold already banked is always safe**, so a missed escape hurts without ruining the match.

### 7. Nobody just watches
Players who are aboard early ride the airship and **drop things**: a coin shower, a gust or a banana, one every 10 seconds. This keeps them in the joke without deciding the winner.

## What makes it immersive

- **Camera:** lower and closer behind your animal instead of high above, leaning into turns. The mini map now covers the wider view, so the camera no longer has to. It pulls back for the Guardian and the escape. A Settings switch keeps today's high view for anyone who feels motion sick.
- **Impact:** wind-up, a tiny freeze on the hit, shake, stars, a flying hat and coins bursting out. Phone vibration when it is you.
- **Falling:** you tumble through the clouds with your gold scattering, then a bird drops you back at the centre. About 1.5 seconds.
- **Sound:** music in three layers that builds by act, coins that rise in pitch as you chain them, wooden bridge creaks, wind, Guardian footsteps you hear before you see it.
- **World:** clouds below, birds, swinging lanterns, bridges that sway, cracks that spread before a floor drops, coins piling up in the bank.
- **Faces and voice:** animals look scared with a heavy bag and laugh after a good hit. The existing distance-based voice chat already suits this well.
- **Cleaner screen:** a round timer, your sack, and a small crown over the leader. The hint bar only appears the first few times.
- **Ending:** a treasure room with everyone standing on their own gold pile, plus three awards such as **Biggest haul**, **Best shove** and **Most falls**.

## Ways to play

- **Free-for-all:** as above.
- **Teams:** the crown only scores at your own side of the bank, so passing and guarding matter.
- **Solo and co-op:** beat the Guardian for 1, 2 or 3 stars, with a target tuned by testing in place of the 400 that falls in 33 seconds.
- **Bots:** they shove, steal, chase the crown and get scared, at easy or normal.

## Keeping it smooth and fair

- New rules go into the shared simulation (`public/vault/simulation.js`), so every phone and the server agree on what happened.
- Close fights need the live server. On the slower backup connection, wind-ups are long enough to react to, and this needs testing on real phones.
- Trails, clouds and shadows switch down automatically when a phone struggles, as in Crown Clash.
- Reduced motion turns off shake, freeze and camera lean. Colours for teams and dangers also get a shape.
- Animals, items and the Guardian are built in the current 3D style, with no paid service.

## Build order

| Step | What you get | Why here |
| --- | --- | --- |
| **0. Fix** | Unique bots, and an in-game box in place of the browser pop-up | Broken today |
| **1. Feel** | New camera, hits, falling, sound, sack on your back | Biggest change for the least risk; rules stay the same |
| **2. Greed** | A crown worth chasing, heavier bag, 1.5-second banking, big-haul bonus, bots that fight, new solo target | Makes every trip a decision |
| **3. Three acts** | Worn crown, Guardian, collapse and airship | The moments people will retell |
| **4. Variety** | Garden tricks, items, dash, ledge save, awards | Reasons to play again |

Each step can be played on its own. After step 2, play it with real people before building the rest: if carrying a full bag is not exciting by then, a Guardian will not save it.

## Decisions for you

1. **Camera:** low and close by default (recommended), or keep the high view?
2. **Mood:** funny and chaotic (recommended), or tense and serious?
3. **Match length:** 4 minutes (recommended), or stay at 5?
4. **Punishment for falling:** lose the whole bag as now, or lose half (recommended, because bags will be bigger)?
5. **How much to build first:** steps 0–2 and then a playtest (recommended), or everything at once?
