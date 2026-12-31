NEXT_CHECK

## HD play 014 · review

Request and tested source both match `3fdef9792da594e3dd629a04faa8ec07a74acdd7`. Quick suite passed with no exception in 18 player logs.

- **Account chip, accepted.** It no longer covers a card or its close button, and comes back when the card closes.
- **Opt-in voice build, accepted.** With `Tools/voice/add-livekit.sh` in a scratch copy, the Mac app got a universal `liblivekit_ffi.dylib` in Contents/PlugIns and passed `codesign --verify --deep` with no hand steps. The no-grant lobby says "Voice isn't set up on this server yet."
- **Square corners, second try.** The rectangles still stepped past the panel's round corners, because the panel art's visible edge sits well inside its bounds. The solid fill is now the panel's own art drawn dark five times (`HudPaint.Solid`), so it has exactly the panel's shape.

hd-play-015 rechecks the corners only.
