# Crown Clash room voice
See [LiveKit deployment](livekit.md) for hosted voice. The direct WebRTC transport described below applies when LiveKit is unconfigured.

Open Chat and select **Join voice**. The browser requests microphone access when you join. Close Chat to play, then reopen it to mute, unmute or leave. The connection count measures other connected players out of the other players who joined voice. Voice continues across deals. Leaving the room, hiding the page or turning off room chat ends the local call. Return to Chat to rejoin.

The call uses audio-only WebRTC between room participants. Participants may learn one another’s network addresses. Audio is neither stored nor mixed by the game server. The server authenticates seat tokens, keeps signaling separate from gameplay and returns session descriptions only to their intended recipients. Signaling entries expire after 30 seconds of inactivity. The room signaling key expires after 40 seconds without writes.

Crown Clash shares Last Train's optional TURN relay configuration. Configure both `LAST_TRAIN_TURN_URL` and `LAST_TRAIN_TURN_SECRET` server-side for networks that block direct connections. See [Last Train](last-train.md) for deployment details. Each caller sends one stream per connected peer. Check bandwidth and audio on a full table and test across separate Wi-Fi and cellular networks before relying on large calls.

Run `npm run test:browser -- crown-voice.spec.js` for controls and access checks. Set `TRAIN_RTC=1` to also require playback between two Chromium clients with simulated microphones on a network that supports WebRTC.
