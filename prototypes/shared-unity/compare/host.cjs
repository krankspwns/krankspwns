// GAMES=<folder of web builds> node host.cjs <port>: one origin with legacy pages, my Unity browser builds and a private room server with a test clock
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../../..'),W=path.resolve(process.env.GAMES||'.')+'/';
const {createHost}=require(root+'/prototypes/shared-unity/web-rooms.cjs'),inner=createHost({ownerFixture:true,testClock:true});
const T={'.wasm':'application/wasm','.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json','.mp3':'audio/mpeg','.mp4':'video/mp4','.glb':'model/gltf-binary'};
const file=(q,s,f)=>{const size=fs.statSync(f).size,h={'content-type':T[path.extname(f.replace(/\.gz$/,''))]||'application/octet-stream','cache-control':'no-store','accept-ranges':'bytes'};if(f.endsWith('.gz'))h['content-encoding']='gzip';
 const m=/bytes=(\d+)-(\d*)/.exec(q.headers.range||'');if(m){const a=+m[1],b=m[2]?+m[2]:size-1;s.writeHead(206,{...h,'content-range':`bytes ${a}-${b}/${size}`,'content-length':b-a+1});return fs.createReadStream(f,{start:a,end:b}).pipe(s);}
 s.writeHead(200,h);fs.createReadStream(f).pipe(s);};
http.createServer((q,s)=>{const u=new URL(q.url,'http://x'),p=decodeURIComponent(u.pathname).slice(1);if(p.includes('..')){s.writeHead(400);return s.end();}
 if(p==='api/platform'){s.writeHead(200,{'content-type':'application/json'});return s.end(JSON.stringify({config:{enabled:false,privateGames:[]},gems:[],catalog:{}}));}
 if(/^(api\/|__clock)/.test(p))return inner.emit('request',q,s);
 const pub=root+'/public/'+p;if(p&&fs.existsSync(pub)&&fs.statSync(pub).isFile())return file(q,s,pub);
 const f=W+(p.endsWith('/')?p+'index.html':p);if(p&&fs.existsSync(f)&&fs.statSync(f).isFile())return file(q,s,f);s.writeHead(404);s.end();
}).listen(+process.argv[2],'127.0.0.1',()=>console.log('LIVE '+process.argv[2]));
