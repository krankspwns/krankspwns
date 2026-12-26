# LiveKit Cloud voice

Crown Clash, Vault Rush, and Last Train share one LiveKit Cloud project. Use the free Build plan only. Confirm the plan and remaining included usage in the Cloud dashboard before activation. Do not attach billing, enable recording or provision an agent. Each connected player consumes participant time, including muted players.

## Activation

Set the following server environment variables together in the production Vercel project serving krankspwns.vercel.app (row-of-reckoning), then redeploy.

- `LIVEKIT_URL` is the project WebSocket origin, for example `wss://example.livekit.cloud`.
- `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` are a project API credential pair. Store these as sensitive server variables. Never put them in client code, chat, source control, or logs.

With all three absent, the existing peer-to-peer flow remains active. Incomplete configuration fails closed. A LiveKit outage does not automatically switch an individual player to direct voice because that would split a call. Remove all three variables and redeploy to revert. Start a fresh room when changing providers.

## Scope and checks

The server validates the existing player token and voice rules before granting microphone publication and subscription in one room. Each join grant expires after 90 seconds for initial connection. The SDK manages established sessions and reconnection. Track permissions follow current voice membership. Mute stops transmission. Leaving, hiding the tab or losing permission releases capture. The LiveKit client is bundled locally and imported on demand.

- Crown Clash voice follows the chat setting and remains in the room across deals.
- Vault Rush uses the same proximity playback rules. Distance is not an access control.
- Last Train uses separate discussion and saboteur rooms. Solo saboteurs, observers and ineligible seats cannot obtain a private call token. Stored voice messages are unrelated.

Run `npm run build`, `node tests/livekit.js` and `npx playwright test livekit.spec.js`. These use local keys and a simulated connection. For a Cloud smoke test use two consenting players on separate networks. Verify both directions, mute, reconnect, phase boundaries and the LiveKit dashboard's participant list. Check that leaving closes the room when the last participant disconnects.
