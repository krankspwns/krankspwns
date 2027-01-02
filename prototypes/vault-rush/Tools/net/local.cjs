// Real gateway and server in a new process, with memory-only stores and ephemeral keys.
const http=require('node:http'),crypto=require('node:crypto'),path=require('node:path'),fs=require('node:fs');
for(const key of Object.keys(process.env))if(/^(VAULT_|UPSTASH_|KV_|VERCEL|REDIS|NODE_ENV)/.test(key))delete process.env[key];
// --lan ADDRESS also serves phones on the same Wi-Fi at this computer's own private address. Trusted networks only.
const local='127.0.0.1',origin='http://127.0.0.1:3193';
const at=process.argv.indexOf('--lan'),lan=at<0?null:process.argv[at+1];
if(at>=0&&!Object.values(require('node:os').networkInterfaces()).flat().some(i=>i.address===lan&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(lan)))throw Error('--lan needs this computer\'s own private IPv4 address');
const wide=lan&&'http://'+lan+':3193';
const listen=(s,p)=>new Promise(resolve=>s.listen(p,local,resolve));
process.env.NO_PROXY="127.0.0.1,localhost";
const secret=crypto.randomBytes(32).toString('hex');
const root=path.resolve(__dirname,'../../../../public');
// A single player remains loopback only. An explicit arcade root enables
// a private Wi-Fi test page, with the same ephemeral Vault gateway.
const arcade=process.env.UNITY_ARCADE_DIR&&fs.realpathSync(process.env.UNITY_ARCADE_DIR);
const titles=new Set(['crown-clash','last-train','bridge','joker-bomb','museum-hide','vault']);
const party=arcade&&require('../../../shared-unity/web-rooms.cjs').createHost({ownerFixture:true});
function serve(base,name,res){
  const folder=fs.realpathSync(base),file=fs.realpathSync(path.join(folder,name));
  if(!file.startsWith(folder+path.sep)||!fs.statSync(file).isFile())throw Error();
  if(name.endsWith('.gz'))res.setHeader('Content-Encoding','gzip');
  const ext=path.extname(name.replace(/\.gz$/,''));
  res.setHeader('Content-Type',({'.wasm':'application/wasm','.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.txt':'text/plain'})[ext]||'application/octet-stream');
  res.setHeader('Content-Length',fs.statSync(file).size);
  res.setHeader('Cache-Control','private, max-age=0, must-revalidate');
  const tag='"'+fs.statSync(file).mtimeMs+'-'+fs.statSync(file).size+'"';
  res.setHeader('ETag',tag);
  if(res.req.headers['if-none-match']===tag){res.writeHead(304);res.end();return;}
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
}
const web=process.env.UNITY_WEB_DIR&&fs.realpathSync(process.env.UNITY_WEB_DIR);
if(web&&(lan||!fs.existsSync(path.join(web,'index.html'))))throw Error('Supply a WebGL player directory without --lan');
async function boot(){
 const live=require('../../../../server/vault').createServer({secret,origins:[origin,wide].filter(Boolean)});
 await listen(live,3194);
 process.env.VAULT_SERVER_SECRET=secret;
 process.env.VAULT_SERVER_URL='http://127.0.0.1:3194';
 const api=require('../../../../api/vault');
 const handle=async(req,res)=>{
   try{
    const outside=wide&&req.headers.host===lan+':3193',here=outside?wide:origin;
    const u=new URL(req.url,here);
    res.setHeader("Content-Security-Policy","connect-src \x27self\x27 ws://"+(outside?lan:local)+":3194 blob: data:");
    if((lan&&req.socket.localAddress===lan&&!outside)||req.headers.host!==here.slice(7)||u.origin!==here||(req.headers.origin&&req.headers.origin!==here))throw Error();
    if(u.pathname==='/api/vault'){
      let b='';for await(const chunk of req){b+=chunk;if(b.length>16000)throw Error()}
      req.body=b;req.query=Object.fromEntries(u.searchParams);
      res.status=n=>{res.statusCode=n;return res};
      res.json=data=>{res.setHeader('Content-Type','application/json');const text=JSON.stringify(data);res.end(outside?text.replaceAll('ws://127.0.0.1:3194','ws://'+lan+':3194'):text)};
      return await api(req,res);
    }
    if(arcade){
      if(/^\/api\/(game|bridge|last-train|museum-hide|joker-bomb)$/.test(u.pathname)){
        req.headers.origin=origin;req.headers.host=origin.slice(7);
        party.emit('request',req,res);return;
      }
      if(!['HEAD','GET'].includes(req.method))throw Error();
      if(u.pathname==='/')return serve(arcade,'index.html',res);
      const [,slug,...parts]=u.pathname.split('/');
      const game=slug==='vault-rush'?'vault':slug==='vault'?null:slug;
      if(slug==='art'&&parts.length===1&&titles.has(parts[0]))return serve(arcade,parts[0]+'.jpg',res);
      if(titles.has(game)&&parts.length){
        const name=parts.join('/')||'index.html';
        if(!/^(index\.html|cover\.jpg|OFL\.txt|(?:Build|TemplateData|StreamingAssets(?:\/Roster)?)\/[a-z0-9_.-]+)$/i.test(name))throw Error();
        return serve(path.join(arcade,game),name,res);
      }
      if(outside)throw Error();
    }
    if(web&&u.pathname.startsWith('/unity/')){
      const name=u.pathname.slice(7)||'index.html';
      if(!/^(index\.html|lighting|(?:Build|TemplateData|StreamingAssets)\/[a-z0-9_.-]+)$/i.test(name))throw Error();
      return serve(web,name,res);
    }
    const file=fs.realpathSync(path.join(root,u.pathname==='/'?'/vault.html':u.pathname));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error();
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'})[path.extname(file)]||'application/octet-stream');
    fs.createReadStream(file).pipe(res);
   }catch{res.writeHead(404);res.end()}
 };
 await listen(http.createServer(handle),3193);
 if(lan){
  const on=(s,p)=>new Promise((ok,bad)=>s.once('error',bad).listen(p,lan,ok)),net=require('node:net');
  await on(http.createServer(handle),3193);
  // The game server itself stays on loopback; this passes phone connections through to it.
  await on(net.createServer(c=>{const s=net.connect(3194,local);c.pipe(s).pipe(c);for(const e of [c,s])e.on('error',()=>{c.destroy();s.destroy()})}),3194);
  console.log('Phones on this Wi-Fi',wide+(arcade?'/':'/vault.html'));
 }
 console.log('Local Vault ready',origin+'/vault.html');
}
boot().catch(e=>{console.error(e);process.exit(1)});
