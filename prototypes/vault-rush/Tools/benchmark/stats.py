import json,math,statistics as st,csv,pathlib,os,sys
watch=[json.loads(x) for x in open('monitor.ndjson') if x.endswith('\n')] if pathlib.Path('monitor.ndjson').exists() else []
def med(xs):
 vals=[v for v in xs if v and v>0]
 return round(st.median(vals),3) if vals else None
def analyze(p):
 engine,s,w,cap,i=p.stem.split('-')
 if engine.endswith('sync'):engine=engine[:-4];i=str(int(i)+30)
 web=p.suffix=='.json'
 if web:
  d=json.loads(p.read_text());frames=d.pop('frames');calls=d['calls'];tri=d['triangles']
 else:
  frames=[list(map(float,line.split(','))) for line in p.open()]
  calls=med(a[3] for a in frames);tri=med(a[4] for a in frames)
 dt=[a[0] for a in frames];ts=sorted(dt);n=len(ts);dur=sum(ts)/1000
 assert dur>=59.99 and n>100,(p,dur,n)
 def low(f):
  return round(1000/st.mean(ts[-math.ceil(n*f):]),2) if n*f>=1 else None
 def pc(f):return round(ts[math.ceil(f*n)-1],3)
 end=p.stat().st_mtime
 logs=[(g,r.get('chrome' if web else 'unity')) for t,g,r in watch if end-59<t<end-1]
 return dict(engine=engine,scene=s,width=int(w),height=480 if w=='960' else int(w)*9//16,cap=int(cap),run=int(i),frames=n,seconds=round(dur,3),fps=round(n/dur,2),low1=low(.01),low01=low(.001),median=pc(.5),p95=pc(.95),p99=pc(.99),worst=round(max(ts),3),cpu=med(a[1] for a in frames),gpu=med(a[2] for a in frames),gpuSamples=sum(1 for a in frames if a[2] and a[2]>0),calls=calls,triangles=tri,rssMiB=med(x/1024 for g,x in logs if x) if len(logs)>5 else None,devicePct=round(st.median(max(g) for g,x in logs if g),2) if len(logs)>5 and any(g for g,x in logs) else None,raw=str(p),hidden=d['tabHidden'] if web else None,trace=[round(st.mean(dt[k*n//120:(k+1)*n//120]),3) for k in range(120)])
rows=[analyze(p) for p in sorted(pathlib.Path('data').glob('*-?-*-*-*.*')) if p.suffix in ('.csv','.json') and p.name.split('-')[0] in ('full','web','base','plus','websync','fullsync','screenBase','screenPlus','classic','polished','mobile','tour','smoke')]
if any(r['engine']=='full' and r['run']==31 for r in rows):
 rows=[r for r in rows if r['engine']!='full' or not r['cap'] or r['run']>=30]
if rows:
 with open('results.csv','w') as f:
  writer=csv.DictWriter(f,fieldnames=list(rows[0])[:-1],extrasaction='ignore');writer.writeheader();writer.writerows(rows)
 pathlib.Path('results.js').write_text('const rows='+json.dumps(rows)+';')
 for r in rows:print(*(r[k] for k in ('raw','fps','low1','low01','cpu','gpu','calls','triangles','rssMiB','devicePct')))
