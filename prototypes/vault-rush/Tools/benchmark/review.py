"""Build a local three-column review without substituting unverified frames."""
from pathlib import Path
import csv, html, json, statistics, sys

root = Path(__file__).resolve().parents[2]
run = root/'BenchRuns'/sys.argv[1]
assert run.parent == root/'BenchRuns' and run.name not in ('','.','..') and run.is_dir()
lenses=json.loads((root/'Unity6/Assets/Resources/Lenses.json').read_text())['shots']
rows=list(csv.DictReader((run/'results.csv').open()))
page=['''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vault Rush • Classic review</title>
<style>
body{margin:3vw;background:#091525;color:#e7f1ff;font:16px/1.5 system-ui}
header{color:#f9c865;font-weight:800;letter-spacing:.14em}
h2{font-size:21px}a{color:#7beada}img,video{width:100%;border-radius:12px}
main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
section{background:#16273d;border-radius:12px;padding:12px}
table{border-collapse:collapse;font-variant-numeric:tabular-nums;white-space:nowrap}
td,th{text-align:right;border-bottom:1px solid #40506a;padding:6px 12px}
td:first-child{text-align:left}select{background:#203751;color:white;font:inherit;padding:8px;border-radius:8px}
@media(max-width:850px){main{grid-template-columns:1fr}}</style>
<header>VAULT RUSH · CLASSIC</header><h1>Metal and WebGL review</h1>
<p>Click a frame for the full image. The web column uses the original scenery with a fixed camera and default island deal. Combat effects and UI are excluded from these lenses.</p>
<select id="lens">''']
for shot in lenses:
    key=html.escape(shot['id'])
    page.append(f'<option value="{key}">{key.replace("-"," ").title()}</option>')
page.append('</select><main>')
for key,label in [('inspectOld','Unity · Previous'),('inspect','Unity · Polished'),('web','Three.js · Classic')]:
    page.append(f'<section><h2>{label}</h2><a><img alt="Capture missing" data-view="{key}"></a></section>')
page.append('''</main><script>
function show(){for (const img of document.querySelectorAll('[data-view]')){
 const path='media/'+img.dataset.view+'-'+document.getElementById('lens').value+'.png';
 img.src=path;img.parentNode.href=path;
}}
document.getElementById('lens').onchange=show;show()</script>
<h2>Motion</h2><main>''')
for name,label in [('Classic-walk','Previous traversal'),('captureJourney','New traversal'),('captureAction','Combat and occlusion')]:
    if (run/(name+'.mp4')).exists():
        page.append(f'<section>{label}<video controls loop muted playsinline preload="metadata" src="{name}.mp4"></video></section>')
page.append('''</main><h2>Median of each metric</h2>
<p>E is the fixed crowded Unity workload. V covers the gallery, T the bridges and A live combat. Unity measures offscreen frames. F is a separate Three.js full match with different effects, workload and browser presentation. Avoid direct speedup claims. Averages can hide slow frames.</p>
<div style="overflow:auto"><table><tr><th>Profile</th><th>Scene</th><th>Width</th><th>Cap</th><th>Runs</th><th>FPS</th><th>1% low</th><th>0.1% low</th><th>p99 ms</th><th>GPU ms</th><th>Calls</th><th>Triangles</th></tr>''')
groups={}
for r in rows:
    if r['hidden'].lower()=='true':continue
    groups.setdefault(tuple(r[k] for k in ['engine','scene','width','cap']),[]).append(r)
for group,data in sorted(groups.items()):
    cells=[*group,len(data)]
    for k in ['fps','low1','low01','p99','gpu','calls','triangles']:
        nums=[float(r[k]) for r in data if r[k]]
        cells.append(round(statistics.median(nums),3) if nums else '—')
    page.append('<tr>'+''.join(f'<td>{html.escape(str(x))}</td>' for x in cells)+'</tr>')
page.append('</table></div><p><a href="results.csv">Raw summary</a></p>')
(run/'review.html').write_text(''.join(page))
