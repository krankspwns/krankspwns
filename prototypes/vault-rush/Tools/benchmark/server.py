from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import re,os
R=Path.cwd()
P=Path(__file__).resolve().parents[2]
os.chdir(os.environ.get('VAULT_WEB_STATIC',P/'WebClassic/game/public'))
class Lab(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def send(self,data,t='text/javascript'):
  self.send_response(200);self.send_header('Content-Type',t);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def do_GET(self):
  p=self.path.split('?')[0]
  if p=='/lab':return self.send(b'<body style="background:#112;color:white"><div id="report"></div><canvas style="width:94vw"></canvas><button hidden></button><select hidden></select><div role=status></div><script src="/vault/map.js"></script><script src="/vault/simulation.js"></script><script type=module src="/test.js"></script>', 'text/html')
  if p in ['/test.js','/matched.js','/gallery.js']:return self.send((Path(__file__).parent/p[1:]).read_bytes())
  if p=='/lenses.json':return self.send((P/'Unity6/Assets/Resources/Lenses.json').read_bytes(),'application/json')
  if re.fullmatch('/[a-z]+[.]bytes',p):return self.send((P/('Unity6/Assets/Resources'+p)).read_bytes(),'application/octet-stream')
  if p=='/vault/full.js':return self.send((Path('vault/match-check.js').read_text().split('function metrics')[0]+'''
export async function full(){
 game=world(canvas,document.createElement('div'),()=>({room,view,now}),null,true);
 draw(false,0,performance.now(),true);await game.ready();
 return {resize(w,h){view.width=w;view.height=h},draw:t=>draw(true,t,t+5000)};
}''').encode())
  if p=='/vault/world.js':return self.send(Path('vault/world.js').read_text().replace('h=benchmark?w/2','h=benchmark?view.height||w/2').encode())
  super().do_GET()
 def do_POST(self):
  if self.headers.get('Origin')!='http://127.0.0.1:3093' or not re.fullmatch('/(data|media)/[a-zA-Z0-9_-]+[.](json|webm|png)',self.path):return self.send_error(403)
  n=int(self.headers['Content-Length']);assert 0<n<100000000
  f=R/self.path[1:];d=self.rfile.read(n);assert len(d)==n
  with f.open('xb') as out:out.write(d)
  print(f,flush=True);self.send(b'ok')
ThreadingHTTPServer(('127.0.0.1',3093),Lab).serve_forever()
