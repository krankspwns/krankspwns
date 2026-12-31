# hd-play-004 · Mac verification

**Official quick relay failed log validation.** Tested b8b35ee2c1d4b0067bbd9383d3179481888105fc on Apple M5 Ultra, 256 GiB, Unity 6000.0.62f1 Metal. Both native pilots finished and printed “Native peer passed”. Each also logged ArgumentNullException (parameter shader), so phase6.py stopped at dualHost.log before crowd, mixed play and gallery. No timeout, no stalled thread to sample. Previous 003 pilots timed out. Disabling pilot VSync is consistent with the improvement, but other changes and display state prevent causal attribution. Official host and guest HD ready in 489 and 548 ms. Zero snaps or locked resets, guest peak correction 1.291 m. No timed benchmarks.

## First fix for Cloud

RoomLobby.LobbyStage → HdStage.Prepare → VaultModel.Ready("crown") → Take → Surface → new Material(null). In HdAvatar.cs the crown preload can precede LoadDressed, which normally calls LoadCloth to initialize solidLook and clearLook. Take caches the accessory before finishing its materials. Initialize those shaders first. I tested this minimal change in an isolated QA copy only.

```csharp
public static void Ready(string name) { LoadCloth(); Take(name); }
```

The lobby, replay and landing captures below used that copy with instrumentation. No corresponding exception in those logs. The official receipt remains failed. A new request should validate the shared fix with the full quick suite.

## Lobby

- L1. [Party at 1, 2, 4 and 12 seats](lobbies.jpg), 1280×720 and 1160×536 landscape windows. Two Unity clients, a real local browser join and bots. Names and rings present. Panel stays clear of front players. **At 12 seats rear nameplates overlap each other and obscure back rows** in both aspects. Stagger or shorten names and spread the rows. Rings crowd each other. No obvious missing arrows, dots or ellipsis on the [Players sheets](controls.jpg). The 12-seat sheet is dense and underlying tags show through.
- L2. Instrumented button activation inside Press, preserving inert and disabled checks. Used the same code paths as the buttons, without physical pointer hit testing. Added and removed bots, toggled Normal/Easy and teams/free-for-all, invoked moves in both directions and confirmed bot and guest removal. The covered room-code action was inert. Simulated Escape closed the sheet. Independent C# fixture verified reassignment.
- L3. Three-seat Teams showed “Need an even party”, rejected the press and remained open. Removed guest saw “Seat closed” and Back, with stale 12-seat party visible behind it. Guest Leave requested confirmation. Host dropped to one seat. The test pilot automatically joined again after scene reload because of its launch arguments.
- L4. Verified both actual clipboard values and restored prior clipboard data. [Browser join](web.jpg) opened the local invite with its code already filled and joined as WebTest.
- L5. Unmodified Tools/net/local.cjs with dotnet run --project Tools/net/check -- lobby printed “C# fixtures OK” and “C# lobby OK: bots, teams, move, refusals, remove and leave”.

## Restart and podium

R2. Two Unity clients, two real loopback rounds per pass with shortened 4.8 s play and fixture scores. [Rapid](rapid-sheet.jpg) and [paced](slow-sheet.jpg) both restored lobby avatars and returned to perspective with two actors, no stage and zero sun rotation delta. No KeyNotFoundException. This two-seat reproduction does not cover every transition with changing seat counts. Second round is a solo score tie, not a team draw.

P1. Log lines and elapsed time from results detection to end of the first presented frame in the instrumented client. These are not GPU timings.

| Host delay | Client | First podium line | First frame | Replay build / frame |
|---|---|---|---:|---:|
| 0.6 s | Host | Podium built in 5 ms for 2 winners | 14.24 ms | 2 / 5.45 ms |
| 0.6 s | Guest | Podium built in 6 ms for 2 winners | 15.47 ms | 4 / 6.61 ms |
| 2.2 s | Host | Podium built in 4 ms for 2 winners | 13.64 ms | 4 / 3.49 ms |
| 2.2 s | Guest | Podium built in 6 ms for 2 winners | 15.74 ms | 2 / 5.46 ms |

No repeat of the 160 ms guest outlier from 003 in these samples.

## Rendering

S1. [Crest comparison](crest.jpg) from unchanged standalone High inspect. The hard straight top is softer and less uniform. The bright mist at the steps persists. [Camera and banner](landing-sheet.jpg) show the central nameplate clearing during the banner and returning afterward. Controlled local impact snapshots moved pitch from 8.02° idle to 41.89° at 16 ms into slam and 5.57° at 1 ms into spear landing. Slam dips strongly. Both settle. These samples verify the camera response, not the whole input sequence.

S2. No Resources/HD shader compiler warnings in the official build or clean supplemental import. The HdGlobe and HdItem pow warnings are gone. The runtime preload error above is separate.

D1. [Crops from 003 and 004](compare.jpg) and [diagnostic pairs](debug.jpg). Unity Frame Debugger in a disposable editor copy, EnhancedPipeline, same fixed lenses, Metal. Native event metadata returned index -1, so I isolated the submissions individually and compared debugger event counts and rendered output. No permanent art or renderer edits.

- View 15. DrawOpaqueObjects / RenderLoop.DrawSRPBatcher, Graphics.RenderMesh in HdMap.Draw, mesh hd-inferno-mark-hammer_gold, gold material using Vault/HD Surface. Excluding this mesh removes the yellow base and gold bands. The cloth handle remains. Frame events 41 → 40, opaque batches 15 → 14.
- View 10. DrawTransparentObjects / RenderLoop.DrawSRPBatcher, Contact and spray MeshRenderer, unnamed dynamic mesh from Feedback.Finish, material using Resources/Impulse.shader (Vault/Impulse). The high setting submits 50 quads including large pale puffs. Hiding only this renderer clears the steps while retaining the waterfall. Frame events 43 → 42, transparent batches 6 → 5. Excluding hd-mist independently left the local spray visible.
