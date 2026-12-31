#!/bin/bash
# Builds the phone players on the Mac: bash Tools/phones/build.sh RUN ios|android
# Output goes to the ignored BenchRuns/RUN. Signing comes only from the environment (see Unity6/Assets/Editor/VaultBuild.cs).
set -euo pipefail
tools=$(cd "$(dirname "$0")" && pwd)
project=$(cd "$tools/../.." && pwd)
run=${1:?Usage: build.sh RUN ios|android}
platform=${2:?Expected ios or android}
[[ $run =~ ^[a-zA-Z0-9_-]+$ ]] || exit 2
case $platform in
  ios) target=iOS; method=VaultBuild.IOS; out=ios/Xcode;;
  android) target=Android; method=VaultBuild.Android; ext=apk; [[ ${VAULT_ANDROID_BUNDLE:-} == 1 ]] && ext=aab; out=android/VaultRush.$ext;;
  *) echo "Expected ios or android"; exit 2;;
esac
dir="$project/BenchRuns/$run"
export VAULT_BUILD="$dir/$out"
[[ ! -e $VAULT_BUILD ]] || { echo "Build exists. Choose another run ID."; exit 2; }
mkdir -p "$(dirname "$VAULT_BUILD")"
# The script puts every player setting back. If Unity still rewrites a committed settings file, restore it,
# but only when it was clean before, so local edits are never lost.
settings="$project/Unity6/ProjectSettings"
clean=0
[[ -z $(git -C "$project" status --porcelain -- "$settings") ]] && clean=1
status=0
"${UNITY_EDITOR:-/Applications/Unity/Hub/Editor/6000.0.62f1/Unity.app/Contents/MacOS/Unity}" \
  -batchmode -nographics -quit -projectPath "$project/Unity6" -buildTarget "$target" \
  -executeMethod "$method" -logFile "$dir/build-$platform.log" || status=$?
if [[ $clean == 1 && -n $(git -C "$project" status --porcelain -- "$settings") ]]; then
  echo "Unity rewrote project settings; restoring the committed files:"
  git -C "$project" status --porcelain -- "$settings"
  git -C "$project" checkout -- "$settings"
fi
[[ $status == 0 ]] || { echo "Build failed ($status). See $dir/build-$platform.log"; exit "$status"; }
if [[ $platform == ios ]]; then test -d "$VAULT_BUILD/Unity-iPhone.xcodeproj"; else test -s "$VAULT_BUILD"; fi
grep -h "Vault phone build" "$dir/build-$platform.log" || true
echo "Built $VAULT_BUILD"
