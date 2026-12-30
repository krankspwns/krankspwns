"""Compare all repeated frame intervals, keeping outliers and original raw rows."""
import csv,html,json,statistics,sys
from pathlib import Path
run=Path(sys.argv[1])
shots=json.loads((Path(__file__).resolve().parents[2]/'Unity6/Assets/Resources/Lenses.json').read_text())['shots']
groups={}
with (run/'pacing.csv').open('w') as out:
    audit=csv.writer(out)
    audit.writerow(['profile','sample','frames','over4ms','over8.33ms','over16.67ms','worst_ms','worst_index','median_GPU_at_over4ms','median_GPU_other','GPU_missing'])
    for profile in ['previous','balanced','high','ultra','web']:
        folder=run if profile=='web' else run/profile
        if not (folder/'results.csv').exists():continue
        for r in csv.DictReader((folder/'results.csv').open()):
            groups.setdefault((profile,r['scene'],r['width'],r['cap']),[]).append(r)
            if profile=='web':continue
            frame=list(csv.reader((folder/r['raw']).open()))
            dt=[float(a[0]) for a in frame]
            gpu=[float(a[2]) for a in frame]
            def sample(slow):
                subset=[g for t,g in zip(dt,gpu) if (t>4)==slow and g>0]
                return statistics.median(subset) if subset else ''
            audit.writerow([profile,r['raw'],len(dt),*[sum(t>x for t in dt) for x in (4,1000/120,1000/60)],max(dt),dt.index(max(dt)),sample(True),sample(False),sum(g<=0 for g in gpu)])
page=['''<!doctype html><meta charset=utf-8><title>Classic • Phase 6A</title>
<style>body{margin:3%;background:#0a1126;color:#ecf4ff;font:16px system-ui}a,h2{color:#ffce70}img,video{width:100%}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:12px}td,th{padding:7px 11px;text-align:right;border-bottom:1px solid #334562}select{font:inherit;padding:8px}</style>
<h1>Vault Rush · Classic</h1><select onchange="show(this.value)">''']
for shot in shots:page.append('<option>'+html.escape(shot['id'])+'</option>')
page.append('</select><section>')
for key in ['previous','balanced','high','ultra','web']:
    prefix='media/web-' if key=='web' else key+'/media/inspect-'
    page.append(f'<div><h2>{key.title()}</h2><a><img data-prefix="{prefix}"></a></div>')
page.append('''</section><script>function show(v){for(let i of document.images){i.src=i.dataset.prefix+v+'.png';i.parentNode.href=i.src}}show(document.querySelector('select').value)</script>
<h2>Controller captures</h2><section>''')
for seq in ['captureAction','captureJourney']:
    for key in ['previous','high']:page.append(f'<div>{key.title()}<video controls loop muted preload="metadata" src="{key}/{seq}.mp4"></video></div>')
page.append('''</section><h2>Per-metric medians</h2><p>E is offscreen crowd. F is a different WebGL match. V, T and A are scenery, routes and combat. The 960-wide test is a desktop proxy. Live network diagnostics are separate.</p><a href="pacing.csv">Frame interval analysis</a><table><tr>''')
for key in ['Profile','Scene','Width','Target','Runs','FPS','1% low','0.1% low','p99 ms','GPU ms','Calls','Triangles']:page.append(f'<th>{key}</th>')
for key,rows in groups.items():
    metrics=[*key,len(rows)]
    for label in ['fps','low1','low01','p99','gpu','calls','triangles']:
        values=[float(r[label]) for r in rows if r[label]]
        metrics.append(round(statistics.median(values),3) if values else '—')
    page.append('<tr>'+''.join(f'<td>{html.escape(str(v))}</td>' for v in metrics)+'</tr>')
(run/'comparison.html').write_text(''.join(page)+'</table>')
