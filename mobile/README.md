# The Game Room on Expo Go

This standalone Expo SDK 58 project displays https://krankspwns.vercel.app/ in a native WebView. No local game server, Vercel secrets or changes to the website are required. It needs internet access.

## Mac Studio and iPhone

1. Install Node.js 24 LTS (24.3 or later) and the Expo Go app that supports SDK 58. Connect both devices to the same trusted Wi-Fi.
2. In Terminal, run the commands below. For a downloaded copy, use the unzipped folder instead of the repository path.

   ```sh
   cd /Users/benny/Documents/krankspwns/mobile
   bash "Start Game Room.command"
   ```

3. The launcher installs locked dependencies on first use. Allow local network access and keep Terminal open. Scan the QR with iPhone Camera and choose Expo Go. Android users can scan inside Expo Go. Control-C stops the server.

If you get a connection timeout, check local network permissions for Expo Go and the Mac firewall. Guest Wi-Fi may block communication between devices. The QR is tied to the running Mac server. If the phone reports an incompatible SDK, check the installed Expo Go version before changing dependencies.

## Sign in

On iPhone, open Profile and start sign-in. Allow the iOS sign-in sheet, complete the consent checks and choose your Google account. If the sheet does not appear, tap **Open sign-in sheet**. This uses the native window handler if messaging is unavailable. The sheet should dismiss and sign you into the existing game. If the browser stays open, tap **Return to the game**. No Google redirect URI changes are needed. Google completes its part on the game website.

The WebView retains a private verifier in memory until the callback. The server issues a two-minute single-use grant bound to that verifier. Only the WebView gets a game session. Closing or reloading the game during sign-in discards the verifier.

Android builds register the `krankspwns` scheme. Android Expo Go cannot register it and uses the manual flow. On iOS, **Use a code instead** also opens that fallback. Copy only your own code and paste it back in the app within two minutes. Never share it.

## Test before distributing

- Run `npm test` for navigation checks and `npm run bundle` to export JS for iOS and Android. These are not signed native builds.
- Check rotation, safe areas, game audio, reconnection and joining a room with another phone. Review the splash and icon in a native build. Expo Go uses its own launcher icon and may show its own splash.
- The WebView keeps its own site storage, separate from Safari and Chrome. Test successful return, cancellation, retry and fallback on device. Verify that the account remains signed in after relaunch.
- HTTPS links to other sites and new windows open in the system browser. Check voice permissions, checkout return and account refresh on real devices before relying on them. Do not use live payments for tests. Review store requirements for digital goods before distribution.
- This wrapper does not add advertising. Any future web ad integration needs a separate compatibility and policy review in the app.
