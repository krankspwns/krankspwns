# Vault Rush control studies

[27 icons](icons.jpg) · [Ring comparison](rings.jpg)

Full 852 × 394 gameplay mockups with identical button placement and ammo count

- [A · Sunburst](a.jpg)
- [B · Pulse](b.jpg)
- [C · Eclipse](c.jpg)
- [D · Alloy](d.jpg)

Preview only. The game does not load these assets. The ring studies in rings.css use a parent class matching the lowercase option letter and a square .box containing a decorative i, an SVG from art.mjs, a b label and an optional em ammo badge.

[Light icons](light.jpg) · [Same Pulse rings, different artwork](compare.jpg) · [Full arena](light-hud.jpg)

The outline-free study uses light.mjs for the 27 action symbols. Inventory portraits stay unchanged.

[Full colour comparison](colour-compare.jpg) · [All icons](colour.jpg) · [Full arena](colour-hud.jpg)

The colour.mjs preview keeps the original geometry and fills while removing the dark outlines.

## In-game Pulse controls

[Compare transparency](transparency.jpg) · [Clear](clear.jpg) · [Balanced](balanced.jpg) · [Dark](dark.jpg)

Settings → Action buttons changes the glass behind the symbols. Clear is the default. [Inspect the 27 symbols](centered.jpg) on a uniform ring size for comparison. The preference is saved locally with the other Vault Rush settings. The screenshots use the same local game scene. The runtime icons are in public/vault/action-icons.js and public/vault/spear-icons.js.

## Joystick and vital bar concepts

[Compare all three](hud-choices.jpg) · [A · Orbit](hud-orbit.jpg) · [B · Velocity](hud-velocity.jpg) · [C · Halo](hud-halo.jpg)

These are static previews on the same 852 × 394 arena frame with 80 HP and 75 carried gold. The game does not import hud-preview.mjs. Its frame function takes 0, 1 or 2 and returns an SVG overlay with centre-aligned system-ui text at weight 900.

[Implemented combination in the arena](orbit-velocity.jpg) uses the Orbit joystick with Halo gold and the segmented Velocity meters.

## Inventory, meters and compass concepts

[Compare](loadout-choices.jpg) · [A · Pulse](loadout-a.jpg) · [B · Rally](loadout-b.jpg) · [C · Halo](loadout-c.jpg)

Static proposals only. The overlay function in loadout-preview.mjs returns the corresponding SVG for indices 0 through 2 over an 852 × 394 arena frame with the existing compass, clock and loadout hidden.

[Implemented Pulse HUD](pulse-live.jpg) combines bank distance and the timer around the central dial. The numeric heading is omitted. The Active and Swap slots share the action rings, and both meters use ten rounded segments.

## Scoreboard and menu concepts

[Compare](score-choices.jpg) · [A · Pulse Stack](score-a.jpg) · [B · Sprint](score-b.jpg) · [C · Crest](score-c.jpg)

These static previews put Slide below Jump in the bottom-right corner and keep the larger attack to its left. The overlays use the same 852 × 394 local arena capture and solo standings. The game does not import score-preview.mjs.

[Implemented Crest scoreboard and Pulse menu](crest-live.jpg) in a staged local match. Jump sits above Slide along the right edge. The larger attack button sits between them, slightly inset, and shows Stab with the spear equipped.

## Right thumb layout previews

[Comparison](reach-choices.jpg) · [Current](reach-current.jpg) · [A · Arc](reach-a.jpg) · [B · Vertical](reach-b.jpg) · [C · Diagonal](reach-c.jpg)

These 852 × 394 staged screenshots keep Slide fixed and show Attack as Stab. Centre offsets from Slide in units of --reach, measured left and up, for Attack, Jump, Throw and Peek respectively.

- A (0.48, 0.91), (0, 1.83), (1.39, 1.43), (1.44, 0.44)
- B (0.18, 1.02), (0, 2.07), (1.23, 1.02), (1.1, 0.08)
- C (0.33, 1), (0.94, 1.91), (0, 2.13), (1.31, 0.64)

[Vault Rush lobby](lobby-entry.png) shows the live 3D scene at 852 × 393 in the landscape browser test. The temporary cover is stored separately in public/vault/lobby.webp.
