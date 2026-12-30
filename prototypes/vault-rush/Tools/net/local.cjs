// Real gateway and server in a new process, with memory-only stores and ephemeral keys.
const http=require('node:http'),crypto=require('node:crypto'),path=require('node:path'),fs=require('node:fs');
for(const key of Object.keys(process.env))if(/^(VAULT_|UPSTASH_|KV_|VERCEL|REDIS|NODE_ENV)/.test(key))delete process.env[key];
const local='127.0.0.1',origin='http://127.0.0.1:3193';
const listen=(s,p)=>new Promise(resolve=>s.listen(p,local,resolve));
process.env.NO_PROXY="127.0.0.1,localhost";
const secret=crypto.randomBytes(32).toString('hex');
const root=path.resolve(__dirname,'../../../../public');
async function boot(){
 const live=require('../../../../server/vault').createServer({secret,origins:[origin]});
 await listen(live,3194);
 process.env.VAULT_SERVER_SECRET=secret;
 process.env.VAULT_SERVER_URL='http://127.0.0.1:3194';
 const api=require('../../../../api/vault');
 const gateway=http.createServer(async(req,res)=>{
   try{
    const u=new URL(req.url,origin);
    res.setHeader("Content-Security-Policy","connect-src \x27self\x27 ws://127.0.0.1:3194 blob: data:");
    if(req.headers.host!=='127.0.0.1:3193'||u.origin!==origin||(req.headers.origin&&req.headers.origin!==origin))throw Error();
    if(u.pathname==='/api/vault'){
      let b='';for await(const chunk of req){b+=chunk;if(b.length>16000)throw Error()}
      req.body=b;req.query=Object.fromEntries(u.searchParams);
      res.status=n=>{res.statusCode=n;return res};
      res.json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))};
      return await api(req,res);
    }
    const file=fs.realpathSync(path.join(root,u.pathname==='/'?'/vault.html':u.pathname));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error();
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'})[path.extname(file)]||'application/octet-stream');
    fs.createReadStream(file).pipe(res);
   }catch{res.writeHead(404);res.end()}
 });
 await listen(gateway,3193);
 console.log('Local Vault ready',origin+'/vault.html');
}
boot().catch(e=>{console.error(e);process.exit(1)});
