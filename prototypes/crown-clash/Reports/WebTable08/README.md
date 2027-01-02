# WebTable08 · legacy checklist

Tested code: `7317ce95`, Unity 6000.0.62f1, macOS Metal, local room server.

**Method:** the legacy web game and Unity were run through the main stages. Every server action, data field and on-screen phrase in the legacy code was then looked up in the Unity code.

**Result:** the gaps found are filled, except those under "Left out" and "Different from legacy". No Unity errors in the final runs.

Pictures, web left and Unity right: [menus](menus.jpg) · [guide, drinks, watching and reactions](guide-drink-watch.jpg) · [a match with 3, 7 and 12 players](match.jpg)

## Was missing, now in Unity
| Area | Added |
| --- | --- |
| Phone held upright | "Turn your phone" page |
| Settings | Arranging and guessing timers, other room rules, colour schemes, colour-blind deck, language, sound |
| Players | Renaming, seat controls, online status, join and leave notices |
| Scoreboard and invites | Session scoreboard, room QR code, copy code and link |
| Chat | Messages, stickers, reactions, unread badge |
| How to play | The nine-page guide, and tips for each row |
| Calls | Whole-table calls |
| Watching | Page for someone who joins mid-round, including how many have called |
| Drink mode | Drink page, finishing a drink, host can continue without waiting |
| Practice | Setup page |
| Chinese | Layouts and wording |

## Checked
- Online matches with 3, 7 and 12 players, a late player, a win, and practice with 2 and 4 players.
- Settings, renaming, managing a player, chat, reactions, drink mode, watching and Chinese, with taps inside scrolling lists.

## Different from legacy
- Someone watching sees who has called, where legacy shows an almost empty page.
- "Classic view" opens the whole table. Legacy's separate layout with the animated table switched off is not rebuilt.
- The drink page is plainer, without icons on its buttons.
- Small text is slightly bolder.

## Left out
- Sharing the scoreboard to Instagram, and the advert break.
- Account sign-in and friends: these need a real account.

## Not tested
- A physical phone or real touch, a live voice call, and sound by ear.
- The separate .NET rule tests: this Mac has no .NET tools.
