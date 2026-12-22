# The Game Room on Expo Go

This standalone Expo SDK 58 project displays https://krankspwns.vercel.app/ in a native WebView. No local game server, Vercel secrets or changes to the website are required. It needs internet access.

The app locks to landscape and offers Crown Clash and Last Train. The browser website keeps the full catalogue.
Expo Go can display its own launcher upright. If the native window stays in portrait, the app rotates the full game surface. Cutout and home indicator insets are passed to the game so it can keep controls clear while drawing the scene edge to edge. Hold the phone with the top edge on your left in this mode. To update the native wrapper, stop Metro with Control-C, update this folder and run `bash "Start Game Room.command" --clear`. Check the mobile version in Terminal and scan the new QR.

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

On iPhone, open Profile and accept the two consent checks inside the game. Choose **Continue with Google** to start the iOS sign-in sheet. If it does not appear, tap **Open sign-in sheet**. On success the app redeems the result without a separate browser login.

For direct Google selection, register the exact authorized redirect URI `https://krankspwns.vercel.app/api/google-mobile` on the existing Google web client. Set its matching `GOOGLE_CLIENT_SECRET` only in Vercel Production and redeploy. Without it the sheet uses a dedicated Google button page. Do not put the secret in Expo, Git or any public environment variable. The manual flow, Apple and older launchers retain their web fallback.

The WebView retains a private verifier in memory until the callback. The server issues a two-minute single-use grant bound to that verifier. Only the WebView gets a game session. Closing or reloading the game during sign-in discards the verifier.

Android builds register the `krankspwns` scheme. Android Expo Go cannot register it and uses the manual flow. On iOS, **Use a code instead** also opens that fallback. Copy only your own code and paste it back in the app within two minutes. Never share it.

## Test before distributing

- Run `npm test` for navigation checks and `npm run bundle` to export JS for iOS and Android. These are not signed native builds.
- Check both landscape orientations, safe areas, game audio, reconnection and joining a room with another phone. Review the splash and icon in a native build. Expo Go uses its own launcher icon and may show its own splash.
- The WebView keeps its own site storage, separate from Safari and Chrome. Test successful return, cancellation, retry and fallback on device. Verify that the account remains signed in after relaunch.
- HTTPS links to other sites and new windows open in the system browser. Check voice permissions, checkout return and account refresh on real devices before relying on them. Do not use live payments for tests. Review store requirements for digital goods before distribution.
- This wrapper does not add advertising. Any future web ad integration needs a separate compatibility and policy review in the app.
