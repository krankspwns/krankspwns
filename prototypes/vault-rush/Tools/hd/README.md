# HD map assets

The Unity HD map draws the web game's own files, so both games show the same place.

- `Unity6/Assets/Resources/HD/*.bytes`: copies of `public/models/vault/hd/*.bin`.
- `*.jpg`, `*.png`: the web pictures, converted because Unity cannot import webp.
- `extras.bytes`: sprint pads, waterfalls, lava and the great diamond, read once out of the running web scene (its JSON is not kept here).

`python3 Tools/hd/refresh.py <extras.json>` rebuilds all of them, including their import settings.
Leave out the argument to keep the current extras. Raise nothing by hand in the Unity inspector:
light and relief pictures must stay linear, and the tiles must repeat.

`node Tools/hd/items.js suits` saves the robot suits, summoning crystals and arrivals to `suits.bytes`. It is loaded the first time a match has summoning crystals.
