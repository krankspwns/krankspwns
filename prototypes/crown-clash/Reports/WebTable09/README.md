# WebTable09 · drink page, sharing and the advert

Tested code: `78e41a62`, Unity 6000.0.62f1, macOS Metal, local room server.

This closes the Crown Clash items that [WebTable08](../WebTable08/README.md) listed as different or left out, apart from accounts.

Pictures, web left and Unity right: [drink page, advert and table](screens.jpg) · [shared scoreboard picture](scoreboard.jpg). The last row of the first picture is Unity before and after sharing. In the second, the two on the right are Unity.

| Item | Now |
| --- | --- |
| Classic view | Removed from Unity at the owner's request. The table is the only layout. |
| Drink page | Legacy's box, glasses, progress bar, button icons and host tag. Taps no longer reach the table behind it. |
| Share to Instagram Story | Makes legacy's 1080 by 1920 scoreboard picture. iPhone and Android open the share sheet. A computer saves the picture to the Pictures folder. |
| Advert break | Last Train card after every third finished match, for five seconds or until "Hall of Fame" is tapped. The server decides who gets it, as on the web. |

## Checked
- The advert beside legacy in the same room, after three matches.
- The scoreboard picture with 3, 4 and 12 players.
- The full Crown Clash run: 3, 7 and 12 players, a late player, a win, practice, watching, drink mode and Chinese. It ran on the build just before the last colour and logo edits to the scoreboard. The 3-player match, drink mode, Chinese, sharing and the advert were repeated on the final build.

## Small differences
- Behind the drink page the table is darkened, where legacy blurs it.
- The shared picture's background is slightly bluer towards the bottom.
- The advert has a thin line showing the time left.
- The shared picture leaves out legacy's player title badges.

## Not tested
- The iPhone and Android share sheets. The iPhone file passes a compiler check only; neither has run on a phone.
- Account sign-in and friends, a physical phone, a live voice call, and sound by ear.
