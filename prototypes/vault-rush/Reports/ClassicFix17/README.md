# Vault Rush · fixes after hd-play-016

Tested code: `8a9a3ffb`. The map captures were taken just before the menu icons were added. Unity 6000.0.62f1, macOS Metal, 1280×720, local server only. Left is web, right is Unity. Spawn points differ per player, so the foreground differs.

| Check | Result |
| --- | --- |
| Classic and HD lobby and start ([pictures](maps.jpg)) | Pass, no web errors |
| Islands and minimap corners match the web on both maps | Pass |
| Menu, settings, guide, players and leave, in the lobby and in a run ([pictures](menus.jpg)) | Pass, no exceptions |

Fixed: Classic shows chests, gems, crates, med stations and gear; Classic colours are close to the web; springs lift and tilt; controls are nearer web size; trophy, copy, invite, player and menu icons are in. The Phase 2 lighting already on the branch is merged and kept.

Still different from the web: settings are a dark sheet with switches, the menu buttons are rounder and teal, text and buttons are somewhat larger, Classic's gold is more orange, and there is no on-screen movement stick on desktop.

Not tested: sound and voice by ear, physical phones, and frame rate after this merge.
