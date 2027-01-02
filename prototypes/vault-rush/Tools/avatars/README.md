# Avatars

`Unity6/Assets/Resources/Roster` holds three kinds of file:

- `<id>.bytes`: the 46 shared bodies, copied unchanged from `prototypes/shared-unity/Runtime/Resources/Roster` on `prototypes/unity6-avatars` (`b060465`). Never edit or re-export them here.
- `<id>-finish.bytes` and `worn-<accessory>.bytes`: what the shared files leave out. Bump and glow maps, shine, cloth, blush that fades out, real resting poses, moves and accessory fit.
- `cloth.bytes`: the woven, knitted and forged patterns (12 layers of 128 x 128).

After the shared bodies change, copy them in and run:

```
CHROMIUM_PATH=/path/to/chrome node Tools/avatars/finish.cjs
python3 Tools/avatars/metas.py
```

`finish.cjs` reads the web game's own models. It stops if a shared body no longer matches the web model part by part.

`HdAvatar.cs` loads them, and `HdRunner.shader` / `HdRunnerVeil.shader` draw them. `-classicMap` keeps the older look for comparison runs.
