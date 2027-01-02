# Six browser games on the private test launcher

Source base d6aefff1 on `look/unity-web-match`. Unity 6000.0.62f1 WebGL on an Apple silicon Mac Studio. The launcher, game clients and room handlers stayed private. WebKit 26.0 used an emulated iPhone 13 at 844 × 390 and DPR 3. Chrome used touch input at the same CSS size. These are targeted browser checks with test players. Screenshots show different random deals or characters between runs.

## Reproduced problems

- Crown Clash opened the room list before dealing. Leaving it for practice could access a null hand. Practice now initializes an undealt table. The seven cards, auto-arrange and prediction page appeared. The white-card check changed from 0% to 58% of the hand region.
- Last Train sampled its own active reflection target. WebGL rejected draws even with the reflection flag off. A diagnostic trace matched the sampler to the framebuffer five times. Temporarily unbinding the map during the reflection pass cleared the error without disabling reflections.
- Hidden Alliance lost taps when WebGL removed the contact before Unity dispatched MouseUp. In the same game, mouse input worked. The selected bid colour went from 0% to 93% of the tested area after preserving the original contact on release. Pass advanced play. A cancelled press could also swallow the next tap. Releasing the owned control on touch cancellation restored the next selection. Chrome logged a non-cancelable touchcancel warning during the synthetic cancellation test.
- Crown Clash and Last Train had untranslated room labels. Joker Bomb and Museum Hide and Seek showed English action prompts during Chinese play. The museum also gave keyboard instructions on a touch device. These paths now use localized prompts. The shared font was regenerated from the documented source.

![Practice and room screens](practice.jpg)

![Bid selection and Pass on touch](bid.jpg)

![Practice and action prompts](prompts.jpg)

Single-role Last Train practice used a different internal phase name from shared mode. This made the lounge display a list of buttons. The shared traveller picker now handles both paths. Tapping the panda selected Mochi, and confirming the accusation opened the vote.

![Last Train traveller choice and vote](traveller.jpg)

## Other checks

- Joker Bomb and Museum Hide and Seek both responded to joystick drags. Both started practice with Simplified Chinese selected.
- Vault Rush used its existing browser player. WebKit entered HD and created a Classic room with a test name in a separate run. Chrome hosted HD with a legacy guest. Both received at least 600 WebSocket frames and the movement check ran. Chrome reported unsupported CoreCopy and HDRDebugView shaders. WebKit reported fullscreen unavailable. The game continued to render. There was no language selector in the tested Vault settings.
- The offline collection and display checks passed, including localized banner tests. The C# and JavaScript Hidden Alliance comparator covered 120 deals and 5,539 moves. The isolated room test completed two deals with 24 plays.
- To repeat the focused browser checks, install the repository dependencies and Playwright WebKit. Set `PLAYTEST_ORIGIN` to the isolated loopback or private HTTPS arcade origin and run `node prototypes/shared-unity/Web/verify-practice.cjs` from the checkout. It expects the six-game launcher, local APIs and the 844 × 390 layouts.

![Gameplay checks from the browser sessions](play.jpg)

## Build notes

A diagnostic build used temporary logging to compare touch and mouse input. A follow-up build failed Unity's serialization check on a WebGL-only public field. The control ID now uses a property and the subsequent build succeeded. Neither diagnostic code nor failed output was published. Final Crown Clash and Last Train builds retained existing warnings about an empty statement in CrownPredictionTable and an unused local function in TrainJourneyOverlay.

## Limits

No physical iPhone, external mobile connection, production accounts, full six-game match sweep, exhaustive translation check or controlled performance run. The existing native and browser feature differences remain. No graphics settings were reduced. The test results apply only to the paths above.
