# Online19 · legacy checklist

Tested code: `88d18acf`, Unity 6000.0.62f1, macOS Metal, local room server.

**Method:** the legacy web game and Unity were run through the main stages. Every server action, data field and on-screen phrase in the legacy code was then looked up in the Unity code.

**Result:** the gaps found are filled, except those under "Left out". No Unity errors in the final runs.

Pictures: [web left, Unity right](match.jpg) · [the new pages](new-pages.jpg) · [phone held upright, as shown in a narrow Mac window](rotate.jpg)

## Was missing, now in Unity
| Area | Added |
| --- | --- |
| Phone held upright | "Turn your phone" page |
| Joining | Room list, Quick play, private rooms with a password, invite link and QR code |
| Menus | Web-style settings, text size, colour schemes, vibration, restart, pause page, the extra How to play rules |
| Crowns | Shop, portrait frames, throwing items, vote bets |
| Talking | Timed turns, quick phrases, cover story, last words, earlier conversations |
| Night | Private result card, tagging footsteps, Signal Stop notice |
| Ending | Crowns earned, scoreboard, who bluffed, ghost guesses, full vote log |
| Letters, team chat, ghost choices | Full pages with portraits in place of the old box of buttons |
| Chinese | Full-screen layouts and wording |

## Faults found and fixed
- On the vote result, the "Show Role" area covered the whole bar, so "Continue" and "Say your last words" did nothing.
- Speech bubbles could cover each other.
- The lost luggage clue stayed in English in Chinese.

## Checked
- On the tested build: lobby, chat and turns, last words, ghost choices, bets and Chinese, with taps inside scrolling lists.
- On the build just before the last change (one added translation): tied vote and runoff through to the ending, corridor, cabin, saboteur notebook, and practice as Passenger and Saboteur.
- One scripted room stopped at its time limit in round 41, without reaching an ending. It had no errors. The cause was not confirmed. Other scripted matches reached the ending.

## Different from legacy
- On the vote result, all the text fits on one screen; legacy has to be scrolled.
- Small text is slightly bolder.

## Left out
- Automatic chat translation: legacy can send players' messages to an outside website.
- Account sign-in and friends: these need a real account.

## Not tested
- A physical phone or real touch, a live voice call, and sound by ear.
- The separate .NET rule tests: this Mac has no .NET tools.
