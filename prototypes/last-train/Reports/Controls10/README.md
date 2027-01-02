# Last Train · control review · 1 January 2027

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
| Add a bot | Tested | Added five bots from the platform. |
| Remove / Shuffle Roles | Wired | Existing host actions. |
| Choose Roles | Tested | Opened the picker and saved the displayed role mix to the room. |
| Journey | Opened | Full and quick journeys, lounge and timing choices use the room settings. |
| Allow Observers | Tested | Turned off and back on. Verified the server state each time. |
| Events / Footsteps / Auto Shuffle | Wired | Read live settings. Switches use the original host actions. |
| Hide room settings | Tested | Hid and restored the console. |
| Start Journey / Board | Tested | Reached briefing, boarding and a private role. |
| Pause | Wired | Host button calls the existing pause action. Resume uses the native paused screen. |
| Notebook / Hide Role | Native | Private card appears in the test. Closing and notebook navigation were not exercised. |

## Web and Unity

Web appears on the left. Separate local rooms have different names, deals and roles.

![six](six.jpg)

![brief](brief.jpg)

![create](create.jpg)

## Unity dialogs

![journey](journey.jpg)

![roles](roles.jpg)

![players](players.jpg)

![settings](settings.jpg)

![join](join.jpg)

## Live station integration

This run includes the incoming 3D scene work through cdc785b and the new button layouts. The first combined build placed players below the name tiles and left the private portrait blank. Landscape lobby framing now uses the same seat positions as the buttons. The private card can render its own portrait while the scene is active. The current live set is brighter than web and steam reduces contrast around the bot labels.

This is a control check through the opening of a six-person journey. The separate full 3D room verification remains open. No full Timed or Quick playthrough, translated layout check, physical touch test, or payment and account flow is claimed.
