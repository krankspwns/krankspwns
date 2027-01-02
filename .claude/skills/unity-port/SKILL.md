---
name: unity-port
description: Use when changing the Unity versions of Last Train, Crown Clash or Vault Rush (prototypes/unity6-* branches), or when reading a Mac report about them. Covers matching the web version, checks that work without Unity, and what to ask the Mac to capture.
---
# Unity port (on probation, see ../PROBATION.md)

The web version is the floor: match it or look better, never worse.

**Before changing a screen**
1. Find the web file that draws it and read its real numbers (positions, colours, timings). Do not copy from a screenshot by eye.
2. List every moment of that screen on the web: opening, waiting, acting, result, reduced motion, 2 and 12 players. Each needs a Unity answer.
3. Check the online room as well as practice. Practice fills in things online rooms do not.

**Known traps**
- Immediate-mode pictures look washed out in the linear player. Put them under `Resources/Legacy` or `Resources/TrainArt`, or convert as `CrownInk.shader` does.
- Clock times in milliseconds do not fit a `float`. Subtract as `long` first.
- `Awake` does not run on an inactive object. Code called from outside must not rely on it.
- Three to Unity flips z: (x, y, z) becomes (x, y, -z), and a yaw changes sign.
- Flat art on a floor needs the web's own height, or the carpet covers it.
- `float3(x)` with a single number fails on Metal. Write `x.xxx`.
- Last Train and Crown Clash also build without voice chat. Keep voice code inside `#if PARTY_VOICE`.
- Tinting a dark picture cannot make it bright. Use a white piece.

**Before pushing**
- `python3 .claude/skills/unity-port/scripts/check.py <checkout> <game>`, after any merge too. Answer each `look:` line.
- Run that game's own tests.
- Say plainly that nothing has been seen on screen until the Mac has run it.

**Mac request**
Ask for web and Unity side by side, same size and moment: each fix by name, the screens around it, and an online room as well as practice. Ask for the tested commit and any errors.
