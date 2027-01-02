# Browser builds

Use Unity 6000.0.62f1 with Web Build Support. Run one build at a time. From this folder run `PARTY_LAB=/absolute/scratch bash build-client.sh crown-clash WebGL`. The other names are last-train, bridge, joker-bomb and museum-hide. Serve the complete output, including StreamingAssets and OFL.txt. Serve compressed files with gzip encoding and the MIME type of the underlying file, especially application/wasm. Route room requests to the local API. Do not host the output in public.

The roster files retain their original internal gzip payload. Serve .bytes as application/octet-stream without additional Content-Encoding unless the server actually compresses them again. Models load on demand and remain in memory for the session. The player waits for the incoming cast before swapping the scene.

PartyCJK.ttf is a subset of [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc), licensed under the [SIL OFL](OFL.txt). Source variable font SHA-256 `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`. To update after adding translations, run `python Web/subset_font.py /path/to/NotoSansSC.ttf` with fonttools installed. It covers game strings, so arbitrary names or chat can need additional glyphs.

## Vault Rush

From the repository root, with dependencies installed via npm ci at root and in server/vault, use fresh directories outside the checkout.

```bash
lab=$(mktemp -d)
export VAULT_WEB_LAB="$lab/project" VAULT_BUILD="$lab/player"
bash prototypes/vault-rush/build-web.sh
UNITY_WEB_DIR="$VAULT_BUILD" node prototypes/vault-rush/Tools/net/local.cjs
```

Open http://127.0.0.1:3193/unity/ and http://127.0.0.1:3193/vault.html in separate browser contexts. Create on Unity, join by code from legacy, then start on Unity. The helper binds to loopback with an in-memory room service and a local socket on port 3194. No live credentials are needed. Serve the complete StreamingAssets folder, including HD tiles, geometry and additional roster files. Do not set --lan for this test.

## Trusted Wi-Fi playtest

The LAN mode is temporary, unauthenticated and for guest names only. Use an isolated test network. Do not forward ports. Start with a clean shell without credentials or database variables. Build in new scratch directories outside the checkout with Unity 6000.0.62f1. Export `UNITY_WEB_LAN=1` **before** building all six WebGL players so that these lab builds can fetch their assets and room state over local HTTP. The default builds retain the editor's normal network policy.

Place the contents of `Web/Arcade` directly in an external directory. Inside it place each complete browser player directory (containing index.html) under its name, or symlink the directories. Use vault, crown-clash, last-train, bridge, joker-bomb and museum-hide. The menu maps vault to /vault-rush/ to leave the legacy assets available on loopback.

From the repository root run the following with the actual directory and private IPv4 address. Install the locked Node dependencies at root and in server/vault as for the loopback check.

```bash
env -i PATH="$PATH" HOME="$HOME" UNITY_ARCADE_DIR="$lab/web" \
  node prototypes/vault-rush/Tools/net/local.cjs --lan "$LAN_IP"
```

Open the printed LAN address in Safari. The game gateway and launcher use port 3193. The local Vault simulation accepts room sockets on port 3194. Use the browser back button between games. Stop this process when finished to discard the test rooms.

## Private Tailscale playtest

The optional gateway in `tailnet.cjs` serves only the launcher, the six WebGL players and their local room routes. It shares the guest test rooms with the Wi-Fi build. Use a trusted tailnet and restrict access with your tailnet policy. There is no account check inside the game launcher.

1. Keep the isolated arcade service running on loopback ports 3193 and 3194. Keep the LAN builds separate. Prepare a second arcade directory as above with the current browser code for all six titles. For HTTPS-only builds, use fresh staging projects and leave UNITY_WEB_LAN unset.
2. Check `tailscale serve status` and `tailscale funnel status` before use. This configuration assumes private HTTPS port 9443 is unused and has no Funnel configuration. Never replace an existing handler. Start the local adapter from the repository root using the Mac's full MagicDNS name, without a trailing dot.
3. In another terminal, publish with Serve. Confirm port 9443 is marked tailnet only. The room HTTP calls and Vault's secure WebSocket use that same origin. The game processes stay local.

```bash
node prototypes/shared-unity/Web/tailnet.cjs "$secure_arcade_dir" "$magic_dns_name"
# In a separate terminal
tailscale serve --bg --https=9443 http://127.0.0.1:3195
tailscale serve status
```

Open the printed HTTPS link while connected to the same tailnet. Use test names and enter room codes within the launcher. The backend runs on the Mac even if the Vault test label shows loopback. The adapter listens only on loopback. The Node services need to be running for the link to work. After a reboot, Serve configuration may persist while these temporary services do not. To end this test, verify the handler is still yours, run `tailscale serve --https=9443 off` and stop only the adapter process. Leave other Serve and Funnel routes alone.

## Colour

The Mac app draws IMGUI pictures in linear light and brightens each one it samples. `Editor/LegacyTextures.cs` and the `*Ink` shaders darken the art first to cancel that. A grey ramp drawn on both showed that the WebGL canvas draws the same pictures unchanged, so `GuiTone.Plain` turns the darkening off in browser builds and `_GuiPlain` tells the shaders. Text keeps its web colour on both. Repeat the grey ramp before trusting this on a new platform. Android has not been measured.
