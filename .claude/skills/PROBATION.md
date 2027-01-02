# Skills on probation

Keep a skill only if it catches or prevents something real. Add one line each time it is used. Review after three uses, and delete it if it did not earn its place.

| Skill | Use | Result |
| --- | --- | --- |
| unity-port | Check script on two older commits | Caught both known faults: Vault Rush `d3ba96f1` did not compile, and Last Train `4f6e3bab` used a shader macro Unity does not have. Both had been pushed. |
| unity-port | Same script on the fixes after WebTable02, WebLook12 and hd-play-016 | Clean. It cannot see layout, colours or movement. Waiting for the Mac. |
| unity-port | Rebuilding the Crown Clash row opening | The "list every moment" step added practice, ties and reduced motion to the plan. Checking sizes by number found one overlap. The check script was clean. Waiting for the Mac. |
| safe-release | Pushing those fixes | Followed. No problem found. |
| unity-port | Live creatures in the Crown Clash attacks | Reading the web's numbers found the shark attacking from the wrong side and attacks running off the screen, both there before. Clean check script. Waiting for the Mac. |
| unity-port | Mac result for the live creatures (WebTable04, 05) | Poses and paint match. Two misses: a shader line Metal rejects, and art brightened once too often, which is one of our own listed traps. The script now catches the first. |
| unity-port | Check script on the Mac's own newest code | Caught Last Train not compiling without voice chat. It also gave false alarms on Vault Rush until its stand-ins were updated. |
| game-art | Same job | Kept the chosen paint, the old dragon texture and the baby kraken without asking again. No new art was judged, so taste is still untested. |
| unity-port | Preparing phone test builds | The check script was clean but cannot check the build scripts themselves. The skill said nothing about which server a phone build contacts; reading the code found Vault Rush using the live one. Waiting for the Mac. |

The known traps in `unity-port` were written from those same Mac reports, so fixing those reports does not prove the traps help. The next report will.
