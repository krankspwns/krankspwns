// Test only: the site's room gateway (api/vault.js) and account endpoint (api/platform.js) together on loopback
// 3193, sharing one in-memory store as they share one on the live site, so a signed-in session joins rooms as its
// account. Seeds the account and two single-use app sign-in codes of Tools/net/account.cjs, and a second
// account, Mochi, with code FRIENDfriend1234 for the friends check. The real-time server
// runs on 3194 as in local.cjs when server/vault's npm packages are installed. Without them a stand-in answers only
// the health probe, enough for the lobby. Never pass production keys. Restart it before each check run.
//   node Tools/net/site.cjs                then  dotnet run --project Tools/net/check -- site
//   VaultRush -room -site http://127.0.0.1:3193    signs in with code ABCDEFGHijklmnop and joins rooms as TestPilot
const http=require('node:http'),crypto=require('node:crypto'),path=require('node:path'),fs=require('node:fs');
for(const key of Object.keys(process.env))if(/^(VAULT_|UPSTASH_|KV_|VERCEL|REDIS|NODE_ENV|GOOGLE|APPLE)/.test(key))delete process.env[key];
const local='127.0.0.1',origin='http://127.0.0.1:3193',repo=path.resolve(__dirname,'../../../..'),root=repo+'/public';
process.env.NO_PROXY='127.0.0.1,localhost';
const listen=(s,p)=>new Promise(resolve=>s.listen(p,local,resolve));
async function realtime(secret){
  try{require.resolve('ws',{paths:[repo+'/server/vault']})}catch{
    const {VERSION}=require(repo+'/public/vault/map');
    await listen(http.createServer(async(req,res)=>{
      let b='';for await(const c of req)b+=c;
      res.setHeader('content-type','application/json');
      if(req.url==='/sync'&&JSON.parse(b||'{}').probe)return res.end(JSON.stringify({authenticated:true,protocol:1,map:VERSION}));
      res.statusCode=503;res.end('{}');
    }),3194);
    return 'stand-in (lobby only: install server/vault packages for matches)';
  }
  await listen(require(repo+'/server/vault').createServer({secret,origins:[origin]}),3194);
  return 'real-time server';
}
(async()=>{
  const secret=crypto.randomBytes(32).toString('hex');
  const kind=await realtime(secret);
  process.env.VAULT_SERVER_SECRET=secret;process.env.VAULT_SERVER_URL='http://127.0.0.1:3194';
  const kv=require(repo+'/lib/kv'),P=require(repo+'/lib/platform');
  const vault=require(repo+'/api/vault'),platform=require(repo+'/api/platform');
  const id='test-user';
  await kv.cas('acct:'+id,0,{id,v:0,provider:'google',nick:'TestPilot',created:Date.UTC(2026,5,1),last:Date.now(),records:{vault:{played:5,wins:2}},pts:60,gems:0,owned:{av:[],bd:['frost'],acc:['crown']},gifts:{},eq:{av:'panda',acc:'crown',bd:'frost'},sessions:[],applied:[]});
  for(const code of ['ABCDEFGHijklmnop','QRSTUVWXqrstuvwx'])await kv.set('app-login:'+P.sha(code),{uid:id,epoch:0,created:false},600);
  // A second account for the friends check: Mochi, with one code of its own.
  await kv.cas('acct:test-friend',0,{id:'test-friend',v:0,provider:'apple',nick:'Mochi',created:Date.UTC(2026,8,1),last:Date.now(),records:{vault:{played:3,wins:1}},pts:0,gems:0,owned:{av:[],bd:[],acc:[]},gifts:{},eq:{av:'cat'},sessions:[],applied:[]});
  await kv.set('app-login:'+P.sha('FRIENDfriend1234'),{uid:'test-friend',epoch:0,created:false},600);
  await listen(http.createServer(async(req,res)=>{
    try{
      const u=new URL(req.url,origin);
      res.setHeader('Content-Security-Policy',"connect-src 'self' ws://127.0.0.1:3194 blob: data:");
      if(req.headers.host!=='127.0.0.1:3193'||u.origin!==origin||(req.headers.origin&&req.headers.origin!==origin))throw Error();
      const api={'/api/vault':vault,'/api/platform':platform}[u.pathname];
      if(api){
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
    }catch{if(!res.headersSent)res.writeHead(404);res.end()}
  }),3193);
  console.log('Local site ready',origin+'/vault.html','with accounts and',kind);
})().catch(e=>{console.error(e);process.exit(1)});
