"""Run only isolated Vault Rush clients. Every output root must be new."""
from pathlib import Path
import argparse,contextlib,csv,json,os,re,shutil,subprocess as sp,time,urllib.request
root=Path(__file__).resolve().parents[2]
os.chdir(root)
cli=argparse.ArgumentParser()
cli.add_argument('run')
cli.add_argument('--quick',action='store_true',help='skip timed suites')
cli.add_argument('--fixtures',action='store_true',help='offline only')
cli.add_argument('--network',action='store_true',help='offline checks and loopback peers without Unity')
args=cli.parse_args()
if not re.fullmatch('[A-Za-z0-9_-]+',args.run):cli.error('Invalid ID')
out=root/'BenchRuns'/args.run
out.mkdir(parents=True,exist_ok=False)
lab=['bash','Tools/benchmark/lab.sh',args.run]
env={k:v for k,v in os.environ.items() if not k.startswith('VAULT_')}
def call(cmd,options=None,timeout=180):
    print(*cmd,flush=True)
    sp.run(cmd,check=True,timeout=timeout,env={**env,**(options or {})})
@contextlib.contextmanager
def own(cmd,extra=None):
    p=sp.Popen(cmd,env={**env,**(extra or {})})
    try:yield p
    finally:
        if p.poll() is None:
            p.terminate()
            try:p.wait(timeout=6)
            except sp.TimeoutExpired:p.kill();p.wait()
def await_local(p,url):
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for _ in range(100):
        if p.poll()!=None:raise RuntimeError('Local process exited')
        try:
            with opener.open('http://127.0.0.1:'+url,timeout=1) as r:
                result=json.load(r)
                if 'health' in url and not result.get('authenticated'):raise RuntimeError('Probe failed')
                time.sleep(.2)
                if p.poll()!=None:raise RuntimeError('Port occupied')
                return
        except OSError:time.sleep(.1)
    raise TimeoutError('Local service')
def validate(log,expected=''):
    text=log.read_text(errors='replace')
    if expected not in text or re.search('Shader error|Exception:|error CS[0-9]|Native peer failed',text):
        raise RuntimeError(str(log))
for name in ('fixtures','movement'):call(['node',f'Tools/net/{name}.cjs'])
dotnet=shutil.which('dotnet')
if dotnet:
    samples=sp.check_output(['node','Tools/net/movement.cjs','--seeded'],env=env,timeout=60)
    sp.run([dotnet,'run','--project','Tools/net/check','--','seeded'],input=samples,env=env,check=True,timeout=180)
if args.fixtures:raise SystemExit()
app=out/'plus/VaultRush.app/Contents/MacOS/VaultRush'
def native(folder,mode,marker=''):
    work=out/folder
    for d in ['data','media']:(work/d).mkdir(exist_ok=True,parents=True)
    profile={} if folder=='previous' else {'VAULT_PROFILE':folder}
    log=work/(mode+'.log')
    call([app,'-force-metal','-screen-fullscreen','0','-screen-width','880','-screen-height','495','-logFile',log],
         {**profile,'VAULT_REPORTS':str(work),'VAULT_MODE':mode},1600)
    validate(log,marker)
if not args.network:
    call(lab+['build','plus'],{'VAULT_PHASE6':'1'},1800)
    validate(out/'build-plus.log')
    native('high','protocol','Motion and protocol passed')
def pilot(stack,name,*flags):
    log=out/(name+'.log')
    proc=stack.enter_context(own([app,'-force-metal','-screen-fullscreen','0','-screen-width','1280','-screen-height','720',
        '-logFile',log,'-pilot',name,'-metrics',out/(name+'.csv'),*flags]))
    return proc,log
def pair(mode):
    with contextlib.ExitStack() as stack:
        pilots=[pilot(stack,mode+'Host','-seats','12' if mode=='crowd' else '2')]
        host,log=pilots[0]
        for _ in range(450):
            if host.poll()!=None:raise RuntimeError(str(log))
            code=re.search(r'Pilot code ([A-Z]{4})',log.read_text(errors='ignore')) if log.exists() else None
            if code:break
            time.sleep(.1)
        else:raise TimeoutError(str(log))
        code=code[1]
        if mode=='web':
            call(['node','Tools/net/web.cjs',code,out/'web-match.png'])
        else:
            pilots.append(pilot(stack,mode+'Guest','-join',code,'-drop','-delayMs','45','-jitterMs','14','-lossPct','6'))
            if mode=='crowd':call(['node','Tools/net/peers.cjs','10',code])
        for client,f in pilots:
            if client.wait(timeout=75):raise RuntimeError(str(f))
            validate(f,'Native peer passed')
with own(['node','Tools/net/local.cjs']) as gateway:
    await_local(gateway,'3193/api/vault?health=1')
    call(['node','Tools/net/peers.cjs','12'])
    if dotnet:call([dotnet,'run','--no-build','--project','Tools/net/check','--','local'])
    if args.network:raise SystemExit()
    for mode in ('dual','crowd','web'):pair(mode)
lenses=json.loads(Path('Unity6/Assets/Resources/Lenses.json').read_text())['shots']
folders=['previous','balanced','high','ultra']
for folder in folders:
    native(folder,'inspect')
    for shot in lenses:
        if not (out/folder/'media'/('inspect-'+shot['id']+'.png')).stat().st_size:raise ValueError(folder)
    native(folder,'capturePolished')
    if folder in ('previous','high'):
        native(folder,'captureAction','Polished action passed')
        native(folder,'captureJourney','Classic walk passed')
        for seq,last in [('captureAction',359),('captureJourney',1439)]:
            if not (out/folder/'media'/f'{seq}{last:04d}.jpg').exists():raise ValueError(seq)
        call(['bash','-c','cd "$1" && bash "$2" captureWeb','movies',out/folder,root/'Tools/benchmark/movies.sh'],timeout=900)
if not args.quick:
    for folder in folders:
        with own(['bash','-c','cd "$1" && exec python3 "$2" >> monitor.ndjson','monitor',out/folder,root/'Tools/benchmark/monitor.py']):
            native(folder,'polished','LAB Ready')
            if folder=='high':native(folder,'tour')
            if folder=='balanced':native(folder,'mobile')
        call(['bash','-c','cd "$1" && python3 "$2"','stats',out/folder,root/'Tools/benchmark/stats.py'])
        rows=list(csv.DictReader((out/folder/'results.csv').open()))
        if len(rows)!=12+{'balanced':1,'high':6}.get(folder,0):raise ValueError(folder)
# No edits to the historical WebClassic copy. Use a clean static root in this run.
(out/'media').mkdir(exist_ok=True)
with own(lab+['serve'],{'VAULT_WEB_STATIC':str(root.parents[1]/'public')}) as bench:
    await_local(bench,'3093/lenses.json')
    call(['node','Tools/net/browser-bench.cjs']+(['quick'] if args.quick else []),timeout=1900)
if len(list((out/'media').glob('web-*.png')))!=len(lenses):raise ValueError('Missing web frames')
if not args.quick:
    call(lab+['stats'])
    web=list(csv.DictReader((out/'results.csv').open()))
    if len(web)!=9 or any(r['hidden']=='True' for r in web):raise ValueError('Browser samples')
call(['python3','Tools/benchmark/pacing.py',out])
print('Phase 6 checks complete',out/'comparison.html')
