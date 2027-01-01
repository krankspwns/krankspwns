# Crown Clash · control review · 1 January 2027

Static English button faces use isolated controls from the local web version. The Unity player draws its own interactive hit targets, pressed and hover feedback, settings and dialog layers. Layout changes apply in standalone landscape mode. Other languages, compact layouts and the arcade shell retain native fallbacks.

## Action checks

Local Mac Metal QA players at 844 × 390 and 694 × 320 used synthetic points inside button rectangles. A test hook in a scratch copy fired the corresponding handlers. This tests geometry and dispatch. Physical taps, focus handling, hover transitions and every action inside each dialog remain unverified. A clean build excludes the hook. Local room tests exercise game logic independently.

| Control | Coverage | Notes |
| --- | --- | --- |
| Create Room | Tested | Opened the name dialog and created a local room. The web password lock is absent. |
| Join by code | Opened | Opened and cancelled the code form. A second person joining through this form was not simulated. |
| Practice | Different | Takes the local slot occupied by Quick Join on web. Public listings and Quick Join are missing. |
| Profile | Partial | Shows the chosen portrait and name. The avatar editor and shop are absent. |
| Settings | Tested | Opens a dedicated menu. All controls leads back to native tools. |
| How to play | Wired | Uses the native rules guide. |
| Sound and language | Partial | Native effects, motion, language and available voice controls. No music mixer. |
| Players | Tested | Opens a seat list. Select a name for the portrait. |
| Invite | Opened | Offers the local room code. No public share URL or clipboard test. |
| Add a bot | Tested | Added three bots. |
| Remove a bot / Edit rules | Wired | Existing host actions. Settings uses the native editor. |
| Start game | Tested | Entered arrangement from the lobby. |
| New Round / Leave | Cancelled | Opened both confirmation sheets and cancelled each. No live deal was reset. |
| Row help | Partial | Opened row one. The four buttons share the same handler with different text. |
| Cards / Ready | Partial | Four taps and three drags ran through the input logic. The driver invoked Ready by action number. |
| Chat | Wired | Opens native chat. Room test covers messaging independently. |
| Reactions | Partial | Eight web reaction icons. Tested the tray and one selection in a bot room. |
| Collapse / expand | Tested | Hid and restored the rail. |
| Prediction controls | Native | Native skip and prediction controls remain. The web reward header differs. |

## Web and Unity

Web appears on the left. Separate local rooms have different names, deals and roles.

![lobby](lobby.jpg)

![arrange](arrange.jpg)

![placed](placed.jpg)

![create](create.jpg)

## Unity dialogs

![row](row.jpg)

![players](players.jpg)

![reactions](reactions.jpg)

![deal](deal.jpg)

![settings](settings.jpg)

![join](join.jpg)
