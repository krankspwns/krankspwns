#!/bin/bash
# Use a fresh run ID per revision. Outputs stay under the ignored BenchRuns directory.
set -euo pipefail
tools=$(cd "$(dirname "$0")" && pwd)
project=$(cd "$tools/../.." && pwd)
run=${1:?Usage: lab.sh RUN ACTION [MODE]}
action=${2:?Expected build, native, serve, web, monitor, stats, compare or movies}
mode=${3:-base}
[[ $run =~ ^[a-zA-Z0-9_-]+$ && $mode =~ ^[a-zA-Z0-9_-]+$ ]] || exit 2
export VAULT_REPORTS="$project/BenchRuns/$run"
mkdir -p "$VAULT_REPORTS"/{data,media}
cd "$VAULT_REPORTS"
case "$action" in
 build)
    case $mode in base) export VAULT_ENHANCED=0;; plus) export VAULT_ENHANCED=1;; *) exit 2;; esac
    export VAULT_BUILD="$PWD/$mode/VaultRush.app"
    [[ ! -e $VAULT_BUILD ]] || { echo "Build exists. Choose another run ID."; exit 2; }
    mkdir -p "$mode"
    "${UNITY_EDITOR:-/Applications/Unity/Hub/Editor/6000.0.62f1/Unity.app/Contents/MacOS/Unity}" \
      -batchmode -nographics -quit -projectPath "$project/Unity6" -executeMethod VaultSetup.Build -logFile "$PWD/build-$mode.log"
    test -x "$VAULT_BUILD/Contents/MacOS/VaultRush"
    file "$VAULT_BUILD/Contents/MacOS/VaultRush"
    ;;
 native)
    [[ $mode == base || $mode == plus ]] || exit 2
    export VAULT_MODE=${4:-$mode}
    case "$VAULT_MODE" in "$mode"|classic|protocol|mobile|polished|tour|inspect|inspectOld|smoke|playtest|capture[A-Za-z]*|screenBase|screenPlus) ;; *) exit 2;; esac
    [[ $VAULT_MODE =~ ^[A-Za-z0-9_]+$ ]] || exit 2
    if [[ $VAULT_MODE == inspect* ]]; then test ! -e "media/$VAULT_MODE-overview.png"; fi
    if [[ $VAULT_MODE == capture* || $VAULT_MODE == playtest ]]; then
      [[ ! -e media/${VAULT_MODE}0000.jpg && ! -e media/${VAULT_MODE}0.png && ( $VAULT_MODE != playtest || ! -e media/play-000.png ) ]] || exit 2
    fi
    exec "$PWD/$mode/VaultRush.app/Contents/MacOS/VaultRush" -force-metal -screen-fullscreen 0 -screen-width 880 -screen-height 495 -logFile "$PWD/$VAULT_MODE.log"
    ;;
 serve) exec python3 "$tools/server.py" ;;
 web)
    case $mode in
      websync|fullsync) flags=();;
      gallery|full|web|captureStill|captureWeb|replay) flags=(--disable-frame-rate-limit --disable-gpu-vsync);;
      *) exit 2;;
    esac
    exec "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
      --user-data-dir="$HOME/Library/Caches/VaultRushLab/browser-$run-$mode" \
      --no-first-run --no-default-browser-check --disable-background-timer-throttling \
      --disable-renderer-backgrounding --disable-backgrounding-occluded-windows \
      ${flags[@]+"${flags[@]}"} --use-angle=metal --app="http://127.0.0.1:3093/lab?$mode" > "$mode.log" 2>&1
    ;;
 monitor) exec python3 "$tools/monitor.py" >> monitor.ndjson ;;
 stats) exec python3 "$tools/stats.py" ;;
 compare) exec python3 "$tools/compare.py" captureStill captureBase capturePlus ;;
 movies) exec bash "$tools/movies.sh" captureWeb ;;
 *) exit 2 ;;
esac
