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

Open http://127.0.0.1:3193/unity/ and http://127.0.0.1:3193/vault.html in separate browser contexts. Create on Unity, join by code from legacy, then start on Unity. The helper binds to loopback with an in-memory room service and a local socket on port 3194. No live credentials are needed. The HD lighting bundle must be served alongside index.html. Do not set --lan for this test.
