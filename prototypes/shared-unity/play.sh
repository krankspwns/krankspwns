#!/bin/bash
set -eu
cd "$(dirname "$0")"
case "${1:-}" in crown-clash|last-train|bridge|joker-bomb|museum-hide|arcade) game=$1;; *) exit 2;; esac
root=$(cd ../.. && pwd)
src="$root/prototypes/$game"
lock="$HOME/Library/Caches/krankspwns-unity.lock"
mkdir "$lock" || { echo "Unity session reserved. Check the other operator."; exit 1; }
trap 'rmdir "$lock"' EXIT
if pgrep -x 'Unity|VaultRush|crown-clash|last-train|bridge|joker-bomb|museum-hide|arcade' >/dev/null; then echo "Close Unity and other players first.";exit 1;fi
node validate.cjs
if [[ -f "$src/test.cjs" ]]; then node "$src/test.cjs"; fi
export PARTY_GAME="$game" PARTY_NODE="$(command -v node)" PARTY_RULES="$src/game.cjs"
editor=${UNITY:-/Applications/Unity/Hub/Editor/6000.0.62f1/Unity.app/Contents/MacOS/Unity}
project="$src/BenchRuns/Unity6"
mkdir -p "$project"/{Assets,Packages,ProjectSettings,Output}
cp -R Runtime Editor "$project/Assets/"
# Stage only native modules belonging to this player in its generated project.
native="$project/Assets/PartyModules"
mkdir -p "$native"
# A game that left the arcade must not linger from an earlier build.
for retired in last-laugh grand-con gallery; do rm -rf "$native/$retired" "$native/$retired.meta"; done
for module in arcade crown-clash last-train bridge joker-bomb museum-hide; do
  if [[ "$game" == arcade || "$game" == "$module" ]]; then
    source_dir="$root/prototypes/$module/Native"
    if [[ -d "$source_dir" ]]; then
      mkdir -p "$native/$module"
      cp "$source_dir"/*.cs "$native/$module/"
      if [[ -d "$source_dir/Resources" ]]; then
        mkdir -p "$native/$module/Resources"
        cp -R "$source_dir/Resources/." "$native/$module/Resources/"
      fi
    fi
  fi
done
# Switch game moves a whole room to the other table. Give the other branch's
# Native folder to put both tables in this player.
if [[ -n "${PARTY_WITH:-}" ]]; then
  other=$(basename "$(cd "$PARTY_WITH/.." && pwd)")
  case "$other" in crown-clash|last-train) ;; *) echo "PARTY_WITH expects a crown-clash or last-train Native folder."; exit 2;; esac
  mkdir -p "$native/$other/Resources"
  cp "$PARTY_WITH"/*.cs "$native/$other/"
  cp -R "$PARTY_WITH/Resources/." "$native/$other/Resources/"
fi
cp manifest.json "$project/Packages/"
if [[ -n "${LIVEKIT_UNITY:-}" ]]; then bash voice.sh "$project"; else rm -rf "$project/Assets/Voice" "$project/Assets/Editor/VaultVoiceBuild.cs" "$project/Assets/csc.rsp"; fi
echo "m_EditorVersion: 6000.0.62f1" > "$project/ProjectSettings/ProjectVersion.txt"
"$editor" -batchmode -quit -projectPath "$project" -buildTarget StandaloneOSX -executeMethod BuildParty.Build -logFile "$project/build.log"
player="$project/Output/$game.app/Contents/MacOS/$game"
unset PARTY_SOCKET
if [[ "${ARCADE_CHECK:-0}" == 1 ]]; then
  [[ "$game" == arcade ]] || { echo "Choose arcade for the integration check."; exit 2; }
  out=$(mktemp -d "$project/Output/check-XXXXXXXX")
  echo "Functional check output: $out"
  unset PARTY_NODE PARTY_RULES
  # Bound the process even if Unity cannot initialize a camera or a frame loop.
  node - "$player" "$out" <<'JS'
const [player,out]=process.argv.slice(2);
const run=require('node:child_process').spawnSync(player,[
  '-screen-fullscreen','0','-screen-width','1280','-screen-height','800',
  '-logFile',out+'/player.log','-arcadeCheck',out,
  ...(process.env.ARCADE_ONLY?['-arcadeOnly',process.env.ARCADE_ONLY]:[])
],{stdio:'inherit',timeout:210000,killSignal:'SIGKILL'});
if(run.error)throw run.error;
process.exitCode=run.status??1;
JS
  grep -Fq 'ARCADE_CHECK_PASS' "$out/player.log"
  checked=${ARCADE_ONLY:-crown-clash last-train bridge joker-bomb museum-hide}
  for game_id in arcade $checked; do
    test -s "$out/$game_id.png"
  done
  exit 0
fi
# Optional loopback web rooms for all four card and party games, using the
# unchanged api/ handlers with in-memory storage. Private titles open only in
# this local process. Two windows: LOCAL_SEATS=2 with the arcade player.
if [[ "${WEB_ROOMS:-0}" == 1 ]]; then
  rooms_log=$(mktemp /tmp/party-rooms.XXXXXXXX)
  env -i PATH="$PATH" "$(command -v node)" "$root/prototypes/shared-unity/web-rooms.cjs" --owner-fixture >"$rooms_log" &
  rooms=$!
  for i in {1..100}; do grep -q '^WEB_ROOMS ' "$rooms_log" && break; sleep .05; done
  PARTY_ROOMS_URL=$(sed -n 's/^WEB_ROOMS \([^ ]*\).*/\1/p' "$rooms_log")
  [[ -n "$PARTY_ROOMS_URL" ]] || { echo "Web rooms did not start."; exit 1; }
  export PARTY_ROOMS_URL
  trap 'kill "$rooms" 2>/dev/null || true; rm -f "$rooms_log"; rmdir "$lock"' EXIT
fi
if [[ "$game" == arcade ]]; then
  run=$(mktemp -d /tmp/party.XXXXXXXX)
  export PARTY_SOCKET="$run/table.sock"
  env -i "$PARTY_NODE" "$src/local.cjs" "$PARTY_SOCKET" &
  service=$!
  cleanup(){
    if [[ -n "${rooms:-}" ]]; then kill "$rooms" 2>/dev/null || true; rm -f "$rooms_log"; fi
    kill "$service" 2>/dev/null || true
    wait "$service" 2>/dev/null || true
    rm -f "$PARTY_SOCKET"
    rmdir "$run" "$lock"
  }
  trap cleanup EXIT
  for i in {1..100}; do [[ -S "$PARTY_SOCKET" ]] && break; sleep .05; done
  [[ -S "$PARTY_SOCKET" ]] || exit 1
  count=${LOCAL_SEATS:-1}
  [[ "$count" =~ ^[1-6]$ ]] || { echo "Choose 1 to 6 local seats."; exit 2; }
  # NATIVE_ROOMS=0 brings back the Node adapter, which has only the turn-based games.
  if [[ "${NATIVE_ROOMS:-1}" == 1 ]]; then unset PARTY_NODE PARTY_RULES; fi
  clients=()
  flags=(-screen-fullscreen 0 -screen-width 1280 -screen-height 800)
  if ((count>1)); then flags+=(-partyMultiSeat); fi
  for ((i=1;i<=count;++i)); do
    "$player" "${flags[@]}" -logFile "$project/player-$i.log" &
    clients+=("$!")
  done
  code=0
  for client in "${clients[@]}"; do wait "$client" || code=$?; done
  exit "$code"
fi
"$player" -screen-fullscreen 0 -screen-width 1280 -screen-height 800 -logFile "$project/player.log"
