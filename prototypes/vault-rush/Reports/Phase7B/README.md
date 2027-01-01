# Vault Rush · delayed scene load · 1 January 2027

The HD failure reproduced on the Mac. One guest had received 743 packets but still had no phase and a sequence of zero. A loading renderer could lose the gateway message when more than 16 snapshots arrived before the first drain. Snapshot deltas omit phase. The game then returned early every frame without submitting input.

VaultLink now retains its latest complete room independently of the bounded frame queue. The pilot logs changes without seat secrets and waits briefly for the worker on exit. The first diagnostic build also cleared the link too early, causing a final-frame exception. The corrected pilot keeps the disposed reference available to LateUpdate until quit. All four final runs passed without that exception. Mono thread finalization warnings remain on shutdown.

Run `dotnet run --project Tools/net/check/Check.csproj` from the prototype. The deterministic regression places 64 snapshots after the run message, checks that the queue lost the phase while the link retained it, then verifies the transition to results. This and the C# fixtures passed.

## Two Metal clients

Local release pilots used the [existing dual-client procedure](../Classic-20270101/README.md) with guest disconnect, delay, jitter and loss. Each guest reconnected and acknowledged input. Short smoke runs only.

| Map | Host p95 correction | Guest p95 correction | Guest maximum | Snaps |
|---|---:|---:|---:|---:|
| HD 1 | 5.7 cm | 7.2 cm | 1.38 m | 0 |
| HD 2 | 4.5 cm | 8.2 cm | 1.46 m | 0 |
| Classic | 7.1 cm | 7.8 cm | 1.21 m | 0 |
| HD 3 | 7.3 cm | 6.5 cm | 1.30 m | 0 |

The larger corrections warrant longer testing. These are positional errors and do not measure network latency.

## Classic on the left, HD on the right

Actual Metal QA captures with a short local match and the same Fox outfit. The captures predate the queue fix. Independent matches produce different scores and exact positions. HD has more detail and stronger highlights. Classic retains a flatter background. Hands, outfit and podium are present in both.

![Lobby](frame0.jpg)
![In play](frame2.jpg)
![Results](results.jpg)

Unsigned iOS Release passed ARM64, iOS 15 and linked LiveKit checks. Android test APK passed signature, permissions, ARM64 and 16 KB alignment checks. No physical device or public multiplayer test.
