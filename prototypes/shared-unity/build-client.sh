#!/bin/bash
# Native client. Optional public staging origin only. No account or signing credentials.
set -euo pipefail
cd "$(dirname "$0")"
game=${1:?crown-clash or last-train}
target=${2:?StandaloneOSX, iOS, Android or WebGL}
case "$game:$target" in crown-clash:*|last-train:*|bridge:WebGL|joker-bomb:WebGL|museum-hide:WebGL);;*) exit 2;;esac
case "$target" in StandaloneOSX|iOS|Android|WebGL);;*) exit 2;;esac
source_dir="${GAME_SOURCE:-$PWD/../$game/Native}"
test -d "$source_dir"
dir="${PARTY_LAB:-$PWD/../$game/BenchRuns/Native}"
[[ "$dir" = /* ]] || exit 2
mkdir -p "$dir"
lock="$HOME/Library/Caches/krankspwns-unity.lock"
mkdir "$lock" || { echo 'Unity session reserved';exit 1; }
trap 'rmdir "$lock"' EXIT
p=$(mktemp -d "$dir/$game-$target-XXXXXXXX")
echo "$p"
mkdir -p "$p"/{Assets,Packages,ProjectSettings,Output}
cp -R Runtime Editor "$p/Assets/"
cp -R "$source_dir" "$p/Assets/$game"
if [[ "$game" == last-train && "$target" == StandaloneOSX && -e "$source_dir/Plugins/iOS/TrainMemo.mm" ]]; then
  mkdir -p "$p/Assets/Plugins/macOS"
  xcrun --sdk macosx clang++ -arch arm64 -mmacosx-version-min=12.0 -fobjc-arc -dynamiclib -framework Foundation -framework AVFoundation \
    "$source_dir/Plugins/iOS/TrainMemo.mm" -o "$p/Assets/Plugins/macOS/libTrainMemo.dylib"
fi
if [[ -n "${PARTY_WITH:-}" ]];then
  other=$(basename "$(cd "$PARTY_WITH/.." && pwd)")
  case "$other" in crown-clash|last-train) ;; *) exit 2;;esac
  cp -R "$PARTY_WITH" "$p/Assets/$other"
fi
cp manifest.json "$p/Packages/"
echo "m_EditorVersion: 6000.0.62f1" >"$p/ProjectSettings/ProjectVersion.txt"
if [[ -n "${LIVEKIT_UNITY:-}" ]];then
  bash voice.sh "$p"
fi
PARTY_GAME="$game" "${UNITY:-/Applications/Unity/Hub/Editor/6000.0.62f1/Unity.app/Contents/MacOS/Unity}" -batchmode -quit -projectPath "$p" -buildTarget "$target" -executeMethod BuildParty.Build -logFile "$p/build.log"
grep 'Party build ' "$p/build.log"
if [[ -n "${LIVEKIT_UNITY:-}" ]];then
 case "$target" in
  StandaloneOSX)
    app="$p/Output/$game.app"
    lipo -verify_arch arm64 "$app/Contents/PlugIns/liblivekit_ffi.dylib"
    codesign --verify --deep "$app";;
  iOS)
    test -d "$p/Output/$game-Xcode/Unity-iPhone.xcodeproj"
    find "$p/Output" -name liblivekit_ffi.a -size +1M | grep -q .;;
  Android) unzip -Z1 "$p/Output/$game.apk" | grep 'lib/arm64-v8a/liblivekit_ffi.so$';;
 esac
fi
