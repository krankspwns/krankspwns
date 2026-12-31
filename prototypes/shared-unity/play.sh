#!/bin/bash
set -eu
cd "$(dirname "$0")"
case "${1:-}" in crown-clash|last-train|bridge|last-laugh|grand-con|gallery|arcade) game=$1;; *) exit 2;; esac
root=$(cd ../.. && pwd)
src="$root/prototypes/$game"
lock="$HOME/Library/Caches/krankspwns-unity.lock"
mkdir "$lock" || { echo "Unity session reserved. Check the other operator."; exit 1; }
trap 'rmdir "$lock"' EXIT
if pgrep -x 'Unity|VaultRush|crown-clash|last-train|bridge|last-laugh|grand-con|gallery|arcade' >/dev/null; then echo "Close Unity and other players first.";exit 1;fi
node validate.cjs
node "$src/test.cjs"
export PARTY_GAME="$game" PARTY_NODE="$(command -v node)" PARTY_RULES="$src/game.cjs"
editor=${UNITY:-/Applications/Unity/Hub/Editor/6000.0.62f1/Unity.app/Contents/MacOS/Unity}
project="$src/BenchRuns/Unity6"
mkdir -p "$project"/{Assets,Packages,ProjectSettings,Output}
cp -R Runtime Editor "$project/Assets/"
cp manifest.json "$project/Packages/"
echo "m_EditorVersion: 6000.0.62f1" > "$project/ProjectSettings/ProjectVersion.txt"
"$editor" -batchmode -quit -projectPath "$project" -buildTarget StandaloneOSX -executeMethod BuildParty.Build -logFile "$project/build.log"
"$project/Output/$game.app/Contents/MacOS/$game" -screen-fullscreen 0 -screen-width 1280 -screen-height 800 -logFile "$project/player.log"
