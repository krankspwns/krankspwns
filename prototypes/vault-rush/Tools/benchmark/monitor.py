import time,re,subprocess,pathlib,json
def cmd(*args):return subprocess.check_output(args,text=True,errors='ignore')
# lab.sh runs here. Ignore interactive players from other revisions.
run=pathlib.Path.cwd()
players={str((run if (run/"plus").exists() else run.parent)/m/'VaultRush.app/Contents/MacOS/VaultRush') for m in ('base','plus')}
while True:
 t=time.time()
 gpu=list(map(int,re.findall(r'"Device Utilization %"=(\d+)',cmd('ioreg','-r','-c','AGXAccelerator','-l'))))
 rss={}
 for line in cmd('ps','-axo','rss=,command=').splitlines():
  size,command=line.split(None,1)
  if any(command.startswith(player+' ') or command==player for player in players):
   key='unity'
  elif f'VaultRushLab/browser-{run.name}-' in command and 'Chrome' in command:
   key='chrome'
  else: continue
  rss[key]=rss.get(key,0)+int(size)
 print(json.dumps([t,gpu,rss]),flush=True)
 time.sleep(2)
