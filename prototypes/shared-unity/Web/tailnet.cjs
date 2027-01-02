// Private playtest behind Tailscale Serve HTTPS 9443. Only the six players,
// their room handlers and the local Vault play socket are reachable.
const fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const root=fs.realpathSync(process.argv[2]);
const host=process.argv[3];
if(!/^[a-z0-9.-]+\.ts\.net$/.test(host))throw Error('Expected the Mac tailnet DNS name');
const authority=host+':9443', origin='https://'+authority;
const games=new Set(['vault','crown-clash','last-train','bridge','joker-bomb','museum-hide']);
const local='127.0.0.1';
function allowed(req){
  return req.headers.host===authority&&(!req.headers.origin||req.headers.origin===origin);
}
const server=http.createServer((req,res)=>{
  const fail=status=>{res.writeHead(status);res.end()};
  if(!allowed(req))return fail(403);
  if(!['GET','HEAD','POST'].includes(req.method))return fail(405);
  res.setHeader('Content-Security-Policy',"connect-src 'self' wss://"+authority+" blob: data:; frame-ancestors 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  try{
    const url=new URL(req.url,origin);
    if(url.origin!==origin)return fail(403);
    if(/^\/api\/(vault|game|bridge|last-train|museum-hide|joker-bomb)$/.test(url.pathname)){
      if(req.method==='POST'&&req.headers.origin!==origin)return fail(403);
      const headers={origin:'http://127.0.0.1:3193'};
      for(const key of ['content-type','x-tok','content-length'])if(req.headers[key])headers[key]=req.headers[key];
      const proxy=http.request({hostname:local,port:3193,path:url.pathname+url.search,method:req.method,headers},up=>{
        res.writeHead(up.statusCode,{'Content-Type':'application/json','Cache-Control':'no-store'});up.pipe(res);
      });
      proxy.on('error',()=>fail(502));req.pipe(proxy);return;
    }
    if(req.method==='POST')return fail(405);
    const [,slug,...rest]=url.pathname.split('/');
    const game=slug==='vault-rush'?'vault':slug;
    let file;
    if(url.pathname==='/')file='index.html';
    else if(slug==='art'&&rest.length===1&&games.has(rest[0]))file=rest[0]+'.jpg';
    else if(games.has(game)&&rest.length){
      const asset=rest.join('/')||'index.html';
      if(!/^(index\.html|OFL\.txt|(?:Build|TemplateData|StreamingAssets(?:\/Roster)?)\/[a-z0-9_.-]+)$/i.test(asset))return fail(404);
      file=game+'/'+asset;
    }else return fail(404);
    let encoding=file.endsWith('.gz')?'gzip':null;
    if(/^vault\/StreamingAssets\/tile-[a-z0-9-]+\.gz$/.test(file)){
      res.setHeader('Vary','Accept-Encoding');
      const acceptsBr=(req.headers['accept-encoding']||'').split(',').some(token=>{
        const match=token.trim().match(/^br(?:\s*;\s*q=([01](?:\.\d{0,3})?))?$/i);
        return match && (match[1]===undefined||Number(match[1])>0);
      });
      if(acceptsBr&&fs.existsSync(path.join(root,file+'.br')))encoding='br';
    }
    const absolute=fs.realpathSync(path.join(root,encoding==='br'?file+'.br':file)),stat=fs.statSync(absolute);
    if(!absolute.startsWith(root+path.sep)||!stat.isFile())return fail(404);
    const ext=path.extname(file.replace(/\.gz$/,''));
    if(encoding)res.setHeader('Content-Encoding',encoding);
    const etag='"'+stat.mtimeMs+'-'+stat.size+'"';
    res.setHeader('Cache-Control','private, no-cache');
    res.setHeader('ETag',etag);
    if(req.headers['if-none-match']===etag)return fail(304);
    res.setHeader('Content-Type',({'.wasm':'application/wasm','.js':'application/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.txt':'text/plain'})[ext]||'application/octet-stream');
    res.setHeader('Content-Length',stat.size);
    fs.createReadStream(absolute).on('error',()=>res.destroy()).pipe(res);
  }catch{return fail(404)}
});
server.on('upgrade',(req,client,head)=>{
  if(!allowed(req)||req.headers.origin!==origin||req.url!=='/play'||req.headers.upgrade?.toLowerCase()!=='websocket')return client.destroy();
  const headers={connection:'Upgrade',upgrade:'websocket',origin:'http://127.0.0.1:3193'};
  for(const name of ['sec-websocket-key','sec-websocket-version','sec-websocket-protocol','sec-websocket-extensions'])
    if(req.headers[name])headers[name]=req.headers[name];
  const upstream=http.request({hostname:local,port:3194,path:'/play',headers});
  upstream.on('error',()=>client.destroy());
  upstream.on('response',response=>{response.resume();client.destroy()});
  client.on('error',()=>upstream.destroy());
  upstream.on('upgrade',(reply,socket,extra)=>{
    socket.on('error',()=>client.destroy());
    client.on('close',()=>socket.destroy());socket.on('close',()=>client.destroy());
    client.write('HTTP/1.1 101 Switching Protocols\r\n'+Object.entries(reply.headers).map(([k,v])=>k+': '+v).join('\r\n')+'\r\n\r\n');
    if(head.length)socket.write(head);
    if(extra.length)client.write(extra);
    client.pipe(socket).pipe(client);
  });
  upstream.end();
});
server.listen(3195,local);
