# Crown Clash · 1 January 2027

The empty board now has larger numbers, outlined targets and a grouping line for each scoring row. The pocket uses more of the available width. Larger cards have more prominent ranks. The existing tap and drag operations and their server actions remain unchanged.

The following are Mac Metal captures of practice at 844 × 390 and 694 × 320. A QA-only driver selected game actions. The four-seat run exercised arrangement, predictions, reveal, strikes, standings and a new deal. The small window also exercised a twelve-seat table.

![Four seats](targets.png)
![Twelve seats](twelve.png)
![Strike](strike.png)
![Standings](standings.png)

The seven targets are distinct. The avatar strip and reveal grid become crowded at twelve seats. The layout remains different from the web's split board. A frame of a strike demonstrates rendering, but does not establish frame-by-frame animation parity with the browser. The existing reduced-motion and skip code paths were reviewed. Physical touch accuracy and usability remain device checks.

## Reproduce the logic checks

Run from prototypes/crown-clash in a full checkout with .NET 8 and Node dependencies.

```sh
dotnet build Tests/Parity.csproj
dotnet Tests/bin/Debug/net8.0/Parity.dll | node Tests/compare.cjs
dotnet run --project RoomTests/Room.csproj
```

The parity suite covered 12,320 public call cells across 110 deals, 2,360 rows and 18 styles. The real local room test checked hidden cards, two drags, eight calls, eight reveal views, seven strike packets, chat, a reaction and the next deal. These counts reflect this run. The Mac player, unsigned iOS Release and Android test APK built successfully. No physical device or public service was used.

## Web-room UI

The instrumented Mac client also went from practice settings to Online room, created a room, added three bots, started and placed all seven cards against the isolated web API. At 844 × 390 and 694 × 320 the pocket count fell from seven to zero. Both processes exited successfully.

![Room hand](online.png)
![All placed](placed.png)

## Clash motion

A separate instrumented Unity player presented a deterministic four-way tie using sevens of all four suits. Normal mode rendered two clash actors at the sampled instant. The skipped state and reduced-motion setting rendered zero actors at the same instant at both screen sizes. These checks set internal state directly and do not claim physical input testing.

![Normal tie](clash.png)
![Reduced motion](reduced.png)
