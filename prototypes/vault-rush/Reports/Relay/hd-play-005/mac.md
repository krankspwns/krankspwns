# hd-play-005 · Mac verification

**Quick suite passed. Hold acceptance for the lobby switch exception and crowded nameplates.** Tested 6f62d70bed488aebc7020f2a83669d2ba8b09f57 on Apple M5 Ultra, 256 GiB, macOS 27.2.1, Unity 6000.0.62f1 enhanced standalone Metal. No timed benchmarks.

## Q1 · Automated run

Exit 0. All five native pilots passed, including the two-client and crowd runs with loopback rejoin, plus mixed play (448 web frames, 35 input packets). All five correction summaries show zero snaps and locked resets. No player exception in the stock run. The crown preload failure from 004 did not recur. All 19 views per profile rendered across previous, Balanced, High, Ultra and web. High has a much more detailed vault door. The aerial view is hazier than previous and foliage fills most of the leaf close-up.

## Supplemental room checks

An isolated QA copy used a separate preference domain, scripted button activation through the existing UI handlers, state tracing and frame capture. Only loopback rooms were used. The short fixture set a 4.8 s round and seeded a host lead to exercise results.

- **M1** Clean -room opened Classic. Entry, host and guest all switched Classic → HD → Classic.
- **M2 · defect** Every lobby switch threw one NullReferenceException in Encounter.Lobby → Waiting → RoomHUD → LateUpdate (2 host, 2 guest). HdPlay.cs:26 sets link to null before scene reload. RoomLobby.cs calls MapButton at 156/160 then reads link.failed at 166/172. Return immediately on a switch from either branch or defer the handoff until the HUD finishes. Retest both directions with zero exceptions.
- Despite this, both clients retained the identical code, local ID, host ID and ordered pair of seats after each switch. Guest updates followed all bot additions through 12 and back to 2. Both clients reached run and results on Classic and agreed on the winner. [Switches and match](mapswitch.jpg)
- **M3** The HD selection survived relaunch. Both command-line overrides and both VAULT_MAP values selected the requested map and disabled the button even under scripted activation. Unforced pilots loaded HD. [Launch checks](saved.jpg)
- **L1 · partial** At 1280×720 and 1160×536, 8/9/12 seats, labels were legible and separate, with first names only for bots above eight. The party cleared the panel, but foreground labels cross rear heads and faces, especially Guest at 9. Rear avatars are partly hidden and not every ring gap can be verified. At 12 narrow, Kit drops into a different row. Check projected head bounds for all rows when placing labels. [Six lobby captures](lobby.jpg)
- **L2** Both sizes hid floating labels under Players and remove confirmation. [Overlay captures](dialogs.jpg)

## Visual checks

- **D1** HD view 10 has clear steps and the traversal runner retains a contact shadow. The separate High run with VAULT_MAP=classic retains cascade mist, droplets and gold forge sparks. [Frame comparison](effects.jpg)
- **D2** Yes, the gold hammer head is visible in both web and Unity HD. At the shallower angle the upper edge crops it in both. Looking up reveals it clearly. The first independent rooms randomized the gardens differently (Astral versus Inferno), so the comparison uses the same garden order, server x=34, z=-34 and 45° yaw. Local first-person gameplay, 1280×720, browser drag versus scripted Unity look, approximately +19° and +39°. Different animation phases and HUDs. No art changes. [Sunbreaker comparison](sunbreaker.jpg)
