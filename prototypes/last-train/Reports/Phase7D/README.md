# Last Train · 1 January 2027

## What changed

The shared-night boarding screen and web-room briefing use the public role mix and original role sheets. The images in Native/Resources/TrainArt come from public/last-train/roles.webp and roles-additional.webp, converted to JPEG for Unity. Nobody's name is paired with a role. The sleeper and corridor have new brass trim, lights and wall panels. The 3D patrol view still occupies only a small strip of the phone screen.

![Six-seat public briefing](briefing.png)
![Aisle](corridor.png)
![Cabin](cabin.png)

## Speech controls

A living speaker during a timed discussion can choose Record speech, stop and send, cancel or type. The first permission prompt can require a second tap. Open floor and private night use the existing LiveKit channels. Avoid running a call during a timed recording. The recorder releases its microphone and discards the draft on hide, pause, disconnect, changed seat or changed turn. Retry is available while the seat still owns the turn. The local test host accepts the encoded 512 KiB clip limit plus the JSON envelope for Last Train.

The Apple bridge uses AVFoundation. Android uses MediaRecorder and MediaPlayer. New clips use AAC in an MP4 container. Playback of other browser formats, particularly WebM and Ogg on Apple platforms, depends on the device decoder. An unsupported clip offers a web-player fallback. No server-side transcoding, production changes or public room origin.

## Reproduce

From a full checkout with Node dependencies, .NET 8 and FFmpeg, run the following in prototypes/last-train.

```sh
bash SpeechTests/run.sh
dotnet run --project RoomTests/Room.csproj
dotnet build Tests/Parity.csproj
dotnet Tests/bin/Debug/net8.0/Parity.dll | node Tests/compare.cjs
```

The speech test uses a real isolated room server, a silent AAC file larger than 64 KiB, and stand-ins for the platform microphone, playback and UI. It checks speaker authorization, hidden and paused state, seat change, timeouts, late reservations, automatic send, two dropped responses, idempotent retry and playback on another seat. The Mac native playback API separately opened a silent AAC sample. It rejected a missing file. No personal speech was recorded.

The local server journey completed 11 phases with 6 night choices, 10 votes, 6 patrol views, 7,948 private-card checks, a letter and summary. Rule tests included 96 speaking orders and 420 finished simulations. Party grants passed local tests for private night, lounge, invalid seats and fallback. Physical audio, device permissions, route changes and voice quality over a public network are unverified.

Mac standalone Metal startup passed. The unsigned iPhone Release linked at iOS 15 on ARM64 with zero newer-object warnings. The Android ARM64 test package passed signature and 16 KB alignment checks. The separate existing two-peer Unity/LiveKit loopback calibration received 20 audio blocks and 40,240 samples. That transport probe uses synthetic audio and does not establish private-channel delivery on a phone.
