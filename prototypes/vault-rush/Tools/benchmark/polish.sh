#!/bin/bash
# Run from the prototype. Never close somebody else's Editor or worker.
set -euo pipefail
cd "$(dirname "$0")/../.."
run=${1:?Supply a new run ID}
[[ $run =~ ^[A-Za-z0-9_-]+$ ]] || exit 2
out="BenchRuns/$run"
[[ ! -e $out ]] || { echo "Choose an unused run ID"; exit 2; }
lab=Tools/benchmark/lab.sh
bash "$lab" "$run" build plus
for mode in inspectOld inspect captureClassic capturePolished captureAction captureJourney captureWalk; do
  bash "$lab" "$run" native plus "$mode"
  if grep -E 'Shader error|Exception:|Failed island approach' "$out/$mode.log"; then exit 1; fi
done
for mode in inspectOld inspect; do test -s "$out/media/$mode-flowers.png";done
grep -F 'Polished action passed' "$out/captureAction.log"
for mode in captureJourney captureWalk; do grep -F 'Classic walk passed' "$out/$mode.log";done
bash "$lab" "$run" movies
bash "$lab" "$run" monitor >"$out/monitor.log" 2>&1 &
watcher=$!
trap 'kill "$watcher" 2>/dev/null || true' EXIT
for mode in classic polished tour; do
  bash "$lab" "$run" native plus "$mode"
done
bash "$lab" "$run" stats
python3 Tools/benchmark/review.py "$run"
python3 - "$out" <<'PY'
from pathlib import Path
import sys,json,csv,collections
run=Path(sys.argv[1])
media=run/'media'
def check(p):
    if not p.is_file() or not p.stat().st_size: raise SystemExit(f'Missing {p}')
for lens in json.loads(Path('Unity6/Assets/Resources/Lenses.json').read_text())['shots']:
    for prefix in ('inspect','inspectOld'): check(media/f"{prefix}-{lens['id']}.png")
for mode in ('captureClassic','capturePolished'):
    for i in range(10): check(media/f'{mode}{i}.png')
for mode,n in [('captureAction',360),('captureWalk',1440),('captureJourney',1440)]:
    for i in range(n):check(media/f'{mode}{i:04d}.jpg')
    check(run/('Classic-walk.mp4' if mode=='captureWalk' else mode+'.mp4'))
expected={(p,'E',w,c):3 for p in ('classic','polished') for w in (1920,3840) for c in (0,120)}
expected.update({('tour',s,1920,c):1 for s in 'VTA' for c in (0,120)})
counts=collections.Counter((r['engine'],r['scene'],int(r['width']),int(r['cap'])) for r in csv.DictReader((run/'results.csv').open()))
if counts!=expected: raise SystemExit(f'Unexpected sample counts {counts}')
print('Native suite complete',run/'review.html')
PY
