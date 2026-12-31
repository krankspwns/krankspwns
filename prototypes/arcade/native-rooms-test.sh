#!/bin/bash
set -eu
cd "$(dirname "$0")"
dotnet build Tests/Arcade.csproj -v:q
run=$(mktemp -d /tmp/party.XXXXXXXX)
socket="$run/table.sock"
absent=$(mktemp -d /tmp/party.XXXXXXXX)
env -i "$(command -v node)" local.cjs "$socket" &
service=$!
cleanup(){
  kill "$service" 2>/dev/null || true
  wait "$service" 2>/dev/null || true
  rm -f "$socket"
  rmdir "$run" "$absent"
}
trap cleanup EXIT
for i in {1..100}; do [[ -S "$socket" ]] && break; sleep .05; done
[[ -S "$socket" ]]
dotnet Tests/bin/Debug/net8.0/Arcade.dll --rooms "$socket" "$absent/table.sock"
