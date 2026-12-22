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

## Test before distributing

- Run `npm test` for navigation checks and `npm run bundle` to export JS for iOS and Android. These are not signed native builds.
- Check rotation, safe areas, game audio, reconnection and joining a room with another phone. Review the splash and icon in a native build. Expo Go uses its own launcher icon and may show its own splash.
- The WebView keeps its own site storage, separate from Safari and Chrome. Use **Open sign-in in browser** to sign in there, copy the single-use code, then return to the app and paste it within two minutes. Never share this code. Verify that the account remains signed in after relaunch.
- HTTPS links to other sites and new windows open in the system browser. Check voice permissions, checkout return and account refresh on real devices before relying on them. Do not use live payments for tests. Review store requirements for digital goods before distribution.
- This wrapper does not add advertising. Any future web ad integration needs a separate compatibility and policy review in the app.
