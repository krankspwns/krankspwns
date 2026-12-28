# Skybound Kingdom

[Compare a frozen combat frame](skybound-combat.jpg) · [Run the 12-player combat test](https://krankspwns.vercel.app/vault/match-check.html)

The combat test runs four 4-second passes in before, after, after, before order. Both modes use the same 960 × 480 balanced renderer, camera path, 12 scripted players, four island auras, two attacking Guardians and explosions. Only character detail and supply crate and chest batching change. HUD, network traffic and live simulation are excluded. Frame times include the browser refresh limit. The 1% low is 1,000 divided by the mean duration in milliseconds of the slowest 1% of frames, rounded up to a whole frame count. It requires 100 frames per mode.

In the frozen shot, switching 11 remote avatars and both Guardians to lower detail and batching supply and chest parts changed 1,197,604 triangles and 696 draws to 864,249 triangles and 670 draws. These are renderer counters for one pose, including aura passes. They do not predict FPS.


[Central court before and after](skybound-distance.jpg) · [Four distant gardens](skybound-gardens.jpg) · [Approaching Verdant](skybound-approach.jpg) · [Run a device comparison](https://krankspwns.vercel.app/vault/island-check.html)

The comparison uses the same camera and quality tier with and without the distance optimizations. Distant island views include trees and ivy. Moving the camera, shuffling the gardens and changing the light refresh those views. The full meshes return on approach. Moving players and gameplay markers remain separate. Fourteen background temples share one atlas.

For a repeatable local comparison, run `npm run build`, serve `public/`, then run `node tools/vault/impostor-bench.cjs http://localhost:3000 /tmp/islands` with the local server URL. Set `SHOTS=1` for matched frames. Regenerate the background atlas with `node tools/vault/temples.cjs http://localhost:3000` if the temple models change.

In a 640 × 320 Chromium SwiftShader run, 36 frames per mode took 24.743 seconds before and 12.325 seconds after. Mean triangles fell from 392,638 to 231,100 and mean draw calls from 80 to 32, counting offscreen work. This measures scene rendering throughput at fixed simulation steps on a CPU. The device page uses browser frame timing at 960 × 480. Both exclude gameplay, HUD and network activity.

[Elemental auras side by side](skybound-elements.webp) · [Watch all four runs (MP4)](skybound-elements.mp4) · [Leaves](skybound-elements-verdant.webp) · [Stars](skybound-elements-astral.webp) · [Ice shards](skybound-elements-glacier.webp) · [Flames](skybound-elements-inferno.webp)

These scripted runs use the game renderer with a tracking camera and captions. Each effect follows the animated silhouette. Verdant leaves spiral upward, Astral stars twinkle, Glacier crystals tumble and Inferno flames flicker as the player runs. Gentle motion keeps the particles still.

## Earlier previews

[Running comparison](skybound-run.webp) · [All four runs (MP4)](skybound-run.mp4) · [Verdant](skybound-run-verdant.webp) · [Astral](skybound-run-astral.webp) · [Glacier](skybound-run-glacier.webp) · [Inferno](skybound-run-inferno.webp)

These scripted runs start with the power active. The game renderer captures a silhouette of the posed character and uses it to draw the glow. Speed and direction control the energy trail. The recordings below show earlier versions.

[Compare all four island auras (MP4)](skybound-powers.mp4) · [Verdant](skybound-verdant-glow.webp) · [Astral](skybound-astral-glow.webp) · [Glacier](skybound-glacier-glow.webp) · [Inferno](skybound-inferno-glow.webp)

These close-ups show the last half-second of a seal charge and the start of the 30-second aura. The comparison plays at two-thirds speed and the individual clips run at game speed. The scripted camera turns around the same fox on each island. Gentle motion keeps the glow steady. The earlier expedition replay below shows the original foot-level effect.

[Island expedition (MP4)](skybound-expedition.mp4) · [Express lane and Gold Rush](skybound-rush.webp) · [Charge a seal](skybound-aura.webp) · [Return launcher](skybound-return.webp) · [Vault and cliff gardens](skybound-garlands.webp) · [Hammer Rush](skybound-rush-slam.webp)

These scripted replays use the v29 simulation and game renderer with a replay camera and captions. The bridge signs face the viewer. Follow the gold arrow to bank 250 gold and release six shared gems. Rivals inside the ring block the claim. Gold Rush moves every 30 seconds.

Stand on a coloured seal for two uninterrupted seconds. The aura and island cooldown both last 30 seconds. A new aura replaces your previous one. The four powers are Verdant (+20% running speed), Astral (1.5× gem value rounded to whole gold), Glacier (20% damage reduction) and Inferno (+20% damage against players and Guardians). Use Jump on the cyan arrows to fly back in 1.5 seconds. The landing is nine metres from the bank.

[Team Hall of Fame example](skybound-hall.png) · [Solo Hall of Fame example](skybound-solo.png)

[Landmine deployment and hit (MP4)](skybound-landmine.mp4) · [Looping replay](skybound-landmine.webp)

The fox tosses a mine in a scripted match using the v28 simulation and renderer. From the panda’s side the ring changes from amber to red 0.6 seconds after landing. Entering the 1.15 m trigger radius causes a 50-damage blast within 3 m. The camera and status strip are for the replay.

[Combat replay (MP4)](skybound-impact.mp4) · [Hammer bull rush and slam](skybound-slam.webp) · [Spear pierce and wall pin](skybound-pierce.webp) · [Team markers](skybound-team.png) · [Minimap](skybound-radar.png) · [Voice controls](skybound-voice.png)

[Compare the three chests](skybound-tiers.webp) · [Watch the opening animations](skybound-tiers-motion.webp)

| Chest | Chance | HP | Finisher's bag | Shared gems | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Royal | 70% | 100 | 45 | 105 | 150 |
| Golden | 25% | 150 | 75 | 175 | 250 |
| Mythical | 5% | 200 | 120 | 280 | 400 |

Each chest rolls independently at match start and after its 26-second cooldown. The award goes into the finisher's bag and is subject to the normal knockout and banking rules. Five gems scatter from Royal and Golden chests, seven from Mythical. The preview synchronizes the animations for comparison. In the game, the time to break each chest depends on its HP.

## Phase 4 equipment and movement

[Watch the updated HUD, net and charged weapons](skybound-charges.mp4) · [Net launcher](skybound-net.webp) · [Earlier seven-item reel](skybound-items.mp4)

[Hammer](skybound-hammer.webp) · [Spear](skybound-spear.webp) · [Grappling hook](skybound-hook.webp) · [Magnet](skybound-magnet.webp) · [Bubble shield](skybound-bubble.webp)

[Bomb](skybound-bomb.webp) · [Rocket ride and crash](skybound-rocket.webp) · [Medkit](skybound-medkit.webp)

The updated clips show simulated item use with a close camera in the arena. Earlier clips also include a model turntable. Playback is slightly slowed for readability. The rocket clip ends the ride early by crashing into a rival.

Each rocket has three charges. Tap **Ride** to hop aboard for up to four seconds. Steer with the stick or WASD, release to coast, or press **Jump** to hop off. Crashing into a rival, an active Guardian or the arena rim ends the ride and deals 50 damage within 3.1 m. The rider and teammates are safe. A normal landing or hop-off causes no explosion. Bombs still deal 28 damage in the same radius.

[See the nine items and supply crate](skybound-armoury.webp). Rebuild with `sh tools/vault/bake.sh arsenal`. The grip origin and local axes match the fallback equipment. The pool shares mesh data across players. The camera trail follows the equipped weapon and resets between swings. A broken supply crate shows its actual item when both inventory slots are occupied.

Stride and landing compression respond to velocity and height. The contact history is local to each avatar and does not change collision, jump height or hit timing.

[Spear action icons](skybound-spear-icons.png) distinguish the wind trail on Throw from the impact flash on Stab. The torso leans forward before release. The spear charge uses the right hand socket, with an elbow added on first use. A stationary throw plants the left foot forward. Moving and airborne characters keep their locomotion. On contact, the net drops to the floor and the rim stretches at pressure points. Both effects use the shared simulation timestamps.

## Phase 5 landscape HUD

[Borderless controls study](skybound-floating.jpg) shows the actions as floating icons with short underlines. It is a preview only.

[Compare the movement stick, action buttons and meters](skybound-controls.jpg) on the same landscape frame. [A · Compass brass](skybound-hud.jpg) is the default. [B · Neon arcade](skybound-neon.jpg) and [C · Clear glass](skybound-glass.jpg) are visual studies.

[Touch controls](skybound-hud.jpg) · [Desktop controls](skybound-desktop.jpg) · [HUD in motion](skybound-hud.webp) · [Side menu](skybound-menu.jpg). Hold Peek (Q) to look behind without changing course. The menu contains the camera toggle, settings, instructions and the exit confirmation. Multiplayer continues while the menu is open. The compass shows heading and target separately. The belt keeps the equipped item and reserve together. Score changes use confirmed individual or team totals and the feed shows up to two recent eliminations.

## Earlier prototypes

[Compare the royal chest](skybound-royal.webp) · [Watch four punches break the lock](skybound-royal-motion.webp)

Chests have 100 shared HP. Punches deal 25 damage. Charged strikes, melee weapons, thrown spears and bombs deal 50. The meter appears within eight units.

[Compare the gem cuts](skybound-gems.webp) · [Watch the pickups](skybound-gems-motion.webp) · [Compare the chests](skybound-chest.webp) · [Previous opening](skybound-chest-motion.webp) · [Watch the new chest burst](skybound-chest-pop.webp)

These studio previews use the game renderer on a fixed display stand. The original is above the update. Rebuild the shared treasure model with `sh tools/vault/bake.sh treasure`. Keep the hinge and seal origins local to their moving parts. The chest releases five gems during the existing 420 ms hold. The 26 second respawn is skipped in the loop.

[Compare Astral](skybound-astral.webp) and [compare Forge](skybound-forge.webp). The original is above the update. Open `/vault/kingdom.html#astral` or `#forge` to see moving highlights, lava and embers. During a match the effects respond to living players entering each island. Particle batches switch off at the lowest detail tier and with reduced motion.

[Compare the Frost gate](skybound-ice.webp) before and after the crystal and icicle pass. The camera is fixed. The upper view shows the original spires. The lower view shows the new facets and hanging ice.

[Watch a fox brush past the flowers](skybound-breeze.webp) or choose **Flowers** and press **Run past flowers** in the viewer. [See the snowy firs, palm garden and vault steps](skybound-gardens.webp). Wind and player contact share a world-space field across the islands. The motion is cosmetic and switches off with reduced motion or gentle mode.

[Watch the spring reopen](skybound-recharge.webp) or choose **Recharge** in the viewer and press **Replay recharge**. This shot starts in the last second of the cooldown. The spring is usable the moment the timer expires, even while the crest rises.

[Compare the roadside flowers](skybound-flowers.webp) from the same camera, with the original above the new bed. Choose **Flowers** to orbit the Blender model.

[Watch the healing spring](skybound-healing.webp) or open `/vault/kingdom.html#healing` and press **Test bubble**. The panda starts beside the fox, gets pushed away as the bubble grows and then tries to run back inside. The viewer scripts their movement and uses the match simulation for contact and healing. In matches, each spring holds one recovering player. Its spherical shell pushes other runners out. Leaving early or entering combat releases the spring immediately. Only a full heal starts the recharge. The barrier releases immediately as its shell folds back into the spring over 1.15 seconds. Deployed medkits remain shared.

[Watch the mushroom launch](skybound-launch.webp) or open `/vault/kingdom.html#mushroom` and press **Launch fox**. The viewer uses a scripted runner. In matches the server sends the bounce timestamp and pad index, so the cap can settle after the runner has moved away.

[Watch the accelerator cycle](skybound-boost.webp) in a 3.2 second recording of the map viewer.

[Compare the raised accelerator, trees and softer rock silhouettes](skybound-landscape.webp). Each pair shows the previous view followed by the new one. In the viewer, choose **Boost** and press **Activate boost** to replay the pulse, or choose **Trees** for a close view of the Astral garden.

[Compare the boost lanes, mushroom launch pads and waterfall cliffs](skybound-paths.webp) from matching camera positions. Each pair shows map 18 first and map 19 second. Open the interactive viewer with `#boost`, `#mushroom` or `#cliffs` for a closer look.

[Compare the old and new court](skybound-court.webp) from the same camera. The top view is map 17. The bottom view is map 18. The viewer poses the Guardians on either side of the compass. During a match they still emerge near the bank and hunt players.

[See the first-person view](skybound-player.webp) during a browser match.

[Open the game renders](skybound-kingdom.webp) for the overview, court, ruins, astral garden, frost gate, forge, bridge, falls, vault and stairs.

## Rebuilding the scenery

From the repository root, run `sh tools/vault/bake.sh landscape` with Blender 4.3 and Node.js on PATH. Use `kingdom` for the vault and the four island landmarks. Both use the Guardians' mesh and palette exporter with extra baked ambient occlusion. The editable Blender scenes go to the ignored build folder. Commit the source and runtime GLBs together.

- Use metres and Blender Z up. Each section has its own origin. Keep the names in sync with the loader in `public/vault/landscape.js`.
- The causeway is 13 m long and 11.3 m across. Its placement scales with the bridge dimensions in `map.js`. Keep the deck at zero and the lanterns on the outside edges.
- Accelerators use the existing map 19 trigger and boost deadline. Keep the animation in sync with the 1.35 s speed increase. The raised fins are decorative, with no change to the collision surface. Reduced motion keeps the colour feedback and removes the moving trails.
- The crag has a 10 m radius and 14 m depth. Tree height is relative to 4.15 m. The foliage uses a grayscale ramp for the garden colours.
- The waterfall is 4 m across and 20 m tall. Its local X and height give the flow shader its texture coordinates. Keep the foam at the lip.
- Map 19 uses the same curved lane samples for paving, the radar and launch pad exclusion. Keep planters outside the strips and the two northern beds clear of the stairs. The aqueduct lip sits 3.48 m below the court.
- Map 18 keeps the bank on the flat compass. The north vault has two flights of eight steps and a landing. `tools/vault/bake.sh` passes the map's `levels` to Blender. The fallback uses those dimensions too. Collision follows a smooth incline through the tread centres, including the curved sides.
- Each garden has six steps to its prize and ten to its landmark. The path between them stays flat. Check all four orientations when changing the mirrored floor profile, and keep the six ember tiles and jump pads clear of both flights.
- Keep the floor inlays flush. The game owns the walkable bounds, moving pads, shrine positions and hazard tiles.

## Reviewing changes

Serve `public/` locally and open `/vault/kingdom.html#court`. Drag to orbit. Use **Show before** to compare the original geometry from the same camera. Check **Bridge** from player height and **Falls** from outside the island. Block the landscape GLB once to check fallback visibility and make sure the independent landmark download still works.
