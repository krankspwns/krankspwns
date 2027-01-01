#!/bin/bash
# Produce a private SDK copy for Unity. Never edit the installed package.
# Requires Xcode with iPhoneOS tools, Rust 1.97.1 with aarch64-apple-ios, Git LFS.
set -euo pipefail
sdk=$(cd "${1:?pass a clean local LiveKit Unity 2.2.0 checkout}" && pwd -P)
dest=${2:?pass a new absolute directory outside the checkout}
[[ $dest == /* && $dest != "$sdk/"* && ! -e $dest ]]
[[ "$(git -C "$sdk" rev-parse HEAD)" == ff7621631ec94838bac7a364ade2d9d216a1fe2c ]]
[[ -z "$(git -C "$sdk" status --porcelain --untracked-files=no)" ]]
[[ $(stat -f %z "$sdk/Runtime/Plugins/Google.Protobuf.dll") -gt 1024 ]]
rust=505e01afc625ccc18dd49ed6542d7afb8e74c772
[[ $(git -C "$sdk" rev-parse 'HEAD:client-sdk-rust~') == "$rust" ]]
mkdir "$dest"
cd "$dest"
git init -q rust
git -C rust fetch --depth=1 https://github.com/livekit/client-sdk-rust "$rust"
git -C rust checkout -q --detach FETCH_HEAD
git -C rust submodule update --init --depth 1
export IPHONEOS_DEPLOYMENT_TARGET=15.0 CARGO_BUILD_JOBS=3
(cd rust/livekit-ffi && nice -n 12 cargo +1.97.1 rustc --locked --crate-type staticlib --release --target aarch64-apple-ios --no-default-features --features rustls-tls-webpki-roots)
cp rust/target/aarch64-apple-ios/release/liblivekit_ffi.a .
xcrun strip -S liblivekit_ffi.a
xcrun ranlib liblivekit_ffi.a
xcrun lipo -verify_arch arm64 liblivekit_ffi.a
xcrun otool -l liblivekit_ffi.a | awk '$1=="minos"{n++; if ($2+0>15) bad++} END{exit(!n || bad)}'
cp -R "$sdk" sdk
cp liblivekit_ffi.a sdk/Runtime/Plugins/ffi-ios-arm64/
echo "Set LIVEKIT_UNITY to $dest/sdk or use that directory as a local Unity package."
