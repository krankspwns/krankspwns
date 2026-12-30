# Crown Clash • Mac verification 001

**Gameplay passed with a rendering issue.** Tested `3a6537e78346c0bee5c4c96e9b939beadf82abb3` on 31 December 2026. Unity 6000.0.62f1, macOS Metal, M5 Ultra, 1280 × 800, Node 22.23.5.

The unmodified play.sh built and launched the local practice player. All 46 shared roster assets validated. test_rules.js passed, as did 30 practice deals. A second local capture build used the same game, rules process, shared renderer and assets with a temporary test driver. It called PartyTable.Send to exercise options and captured the framebuffer. OS mouse hit testing was not measured. No tracked source or roster edits.

- Fox, Panda, Ninja and Rabbit have recognizable outfits. Compare the head angles and Fox's right arm across the opening and settled frames. Card names, brackets on selection and player labels are legible.
- **Visual failure** — all four bases are vivid magenta instead of gold. In shared-unity/Runtime/PartyTable.cs inspect the primitive renderer's material and player shader inclusion. The avatars themselves render. No explicit shader error was logged. The exact cause is unconfirmed.
- Verified swapping slots 1 and 7, then 2 and 5, automatic arrangement and locking. The local hand alone was displayed through all four calls. No other hand was exposed before its row. Calls were Mochi, Kira, Pip and Mochi.
- High, low, closest and pattern awarded 2 to You, 4 to Kira, 2 to You and 6 to You. Final totals match at 10, 4, 0 and 0. Mochi and Pip shared first place with zero. Replay returned to a new seven-card hand.
- Local practice only. No multiplayer, rewards, voice or cinematics tested.

[Selection](selected.jpg) · [Settled pose](motion.jpg) · [High](reveal1.jpg) · [Low](reveal2.jpg) · [Closest](reveal3.jpg) · [Pattern](reveal4.jpg) · [Replay](replay.jpg)

![Opening hand](hand.jpg)
![Shared win](standings.jpg)
