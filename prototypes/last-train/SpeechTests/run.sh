#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/test.m4a";rmdir "$tmp"' EXIT
# Silent clip, padded beyond the old loopback server's 64 KiB request limit.
ffmpeg -v error -f lavfi -i anullsrc=r=24000:cl=mono -t 1 -c:a aac -metadata comment="$(printf '%070000d' 0)" "$tmp/test.m4a"
test "$(wc -c < "$tmp/test.m4a")" -gt 65536
dotnet build -v:q
env -i PATH="$PATH" HOME="$HOME" DOTNET_ROOT="${DOTNET_ROOT:-}" TEST_AAC="$tmp/test.m4a" node server.cjs
