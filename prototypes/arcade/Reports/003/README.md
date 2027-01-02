# Mac verification 003 · Joker Bomb

**FAIL — the full arcade check stops in Last Train.** The Joker Bomb player builds and runs. This is a functional and visual check only.

Tested `048c73fc81793dc6cb4ab025c259da3cd4660a1c` from a clean, separate clone of `prototypes/unity6-arcade` on 2 January 2027 (Singapore). Apple M5 Ultra, Unity 6000.0.62f1 (f99f05b3e950), macOS standalone, 1280 × 800, Node 22.23.5 and .NET SDK 8.0.428. No game code edits, watcher jobs or performance measurements.

## Automated checks

- `npm ci --ignore-scripts --no-audit --no-fund` succeeded.
- `dotnet run --project prototypes/last-laugh/BombTests/Bomb.csproj` passed the rules, practice, replay and sound checks. 192 bot matches across both arenas, 3–10 seats and 937 rounds.
- `ARCADE_CHECK=1 bash prototypes/shared-unity/play.sh arcade` ran twice, including a foreground retry. Both Unity builds succeeded. No compile errors in BombTable.cs or elsewhere. Both checks exited 1 without `ARCADE_CHECK_PASS`. No shader warnings found in either check player log.

Both attempts logged the same exception before any Joker Bomb frames were emitted.

```text
InvalidOperationException: Missing 3D patrol or leaked figures for train-aisle
  at PartyTable.CaptureTable (System.String key) [0x02598] in <9b6a1b8ba6534378b7abd7e1b56c5486>:0
  at PartyTable+<Scenario>d__65.MoveNext () [0x02444] in <9b6a1b8ba6534378b7abd7e1b56c5486>:0
  at PartyTable+<CheckPlayer>d__37.MoveNext () [0x0013e] in <9b6a1b8ba6534378b7abd7e1b56c5486>:0
```

ArcadeScenario.cs reaches train-aisle at line 678 and Joker Bomb at line 820. ArcadePlayerCheck.cs:836 checks PatrolVisible, which combines camera, door, audio, shadow count, traveller framing and visible scenery conditions. The log does not distinguish which failed. Instrument those conditions individually before rerunning the whole check.

## Practice on the actual Mac player

Ran `bash prototypes/shared-unity/play.sh arcade`. Separate Last Train and Crown Clash jobs started during earlier practice attempts. Those results were excluded. Waited for those jobs to finish and repeated the match. The process monitor saw no other Unity build or player throughout the retained circus and six-player runs. The seven bomb PNGs below are **manual gameplay captures**, with window chrome removed. The ring has the six seats specified for practice. The automated four-seat poses remain unverified.

- [Setup](bomb-setup.png) → [ring](bomb-ring.png) → [holding](bomb-holding.png) → [stands](bomb-stands.png) → [result](bomb-result.png). WASD and the stick moved the runner. Drag and Q/E turned the view. Held the Joker through a blast on purpose. Both pie and peel produced a throw cooldown. Pip won after five rounds. Play again reset the match and End match returned to setup after confirmation. A separate contact replay showed the local holding banner clear and the Joker transfer to Maple.
- [Ten-player circus](bomb-circus.png), [trampoline](bomb-jump.png) and [behind a curtain](behind-curtain.png). The platform carried the stationary runner, the pad launched the fox across the floor and the curtain occluded the view. Two Jokers were visible simultaneously with ten alive. Individual survivor counts down to six were not exhaustively checked.
- [F1 guide](joker-rules.png) opened with the correct movement, pass and stands instructions. Hide covered the game and Show table restored it. Games requested confirmation and returned to the game room.
- **Camera defect** — moving around the rim put a [solid surface in front of the camera](wall-occlusion.png), leaving HUD and name tags over a blank view. It recovered with movement. Names overlap over grouped runners and can intersect the upper-right score list. Tags also remain visible through obstacles. The practice lobby has garbled key-range punctuation. The guide and primary buttons were readable.
- ScreenCaptureKit recordings from the player matched the game's generated audio by waveform correlation. Best matches rounded to two decimals were tick 1.00, laugh 0.99, blast 0.99, pass 1.00, pie splat 0.98, peel slip 1.00 and trampoline 1.00. This checks playback presence, not subjective balance. Raw recordings and logs remain local.

## Two-window web room · pass on loopback

Ran `WEB_ROOMS=1 LOCAL_SEATS=2 bash prototypes/shared-unity/play.sh arcade` after the other jobs finished. The two arcade clients were the only Unity players for this test. No shader warnings or exceptions in the practice or web player logs. Unity printed thread-finalization notices at shutdown. The two-window script exited 0 and shut down its local room service.

1. Last Laugh → Practice → second page → Joker Bomb (new) → Online room. Created a room, joined from the second player by code, selected Circus and added two bots. Both human seats used the same default name and fox model. The lobby differentiated them as Player [1] and Player [2].
2. [Player 1 at contact](room-contact.png) and [Player 2 after receiving](room-catch.png) show different moments of the exchange. Player 1 ran to Player 2 during the countdown. The holder changed at overlap, then back after the lockout. The guest's catch banner correctly named Player [1] as ineligible for immediate return. No obvious distant transfer or late rejection. Remaining overlapped can cause repeated automatic swaps when the lockout expires.
3. Movement responded locally for each seat. Saw each remote runner follow the carousel in the opposite window without an obvious snap in sampled sequences. The inactive window covers its table on focus loss. Switched focus and used Show table to verify each view. This limits simultaneous visual checks. Local capture ended early on window switches, so the motion assessment uses short sequences and stills. No conclusions about real internet play.
4. Both seats showed Arjun [Bot] winning three rounds. Host Play again reset both clients to round one with four runners and zero wins. Room credentials and results screenshots containing rejoin codes are excluded.
5. Overlapping labels are especially distracting on contact and near the score list. With web rooms enabled, finding Joker Bomb requires paging past Online room in the card game. No reproducible unresponsive button in the tested paths.
