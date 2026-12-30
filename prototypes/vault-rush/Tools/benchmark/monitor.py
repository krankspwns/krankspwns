import time,re,subprocess,pathlib,json
def cmd(*args):return subprocess.check_output(args,text=True,errors='ignore')
while True:
 t=time.time()
 gpu=list(map(int,re.findall(r'"Device Utilization %"=(\d+)',cmd('ioreg','-r','-c','AGXAccelerator','-l'))))
 rss={}
 for line in cmd('ps','-axo','rss=,command=').splitlines():
  if ('VaultRushLab/browser-' in line and 'Chrome' in line) or '/VaultRush.app/Contents/MacOS/' in line:
   key='chrome' if 'Chrome' in line else 'unity'
   rss[key]=rss.get(key,0)+int(line.split()[0])
 print(json.dumps([t,gpu,rss]),flush=True)
 time.sleep(2)
