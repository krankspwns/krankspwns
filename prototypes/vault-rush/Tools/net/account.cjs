// Test only: the real account endpoint (api/platform.js) on loopback port 3195 with the in-memory store, a seeded
// account and one app sign-in code, for `dotnet run --project Tools/net/check -- account`. Never pass production keys.
const http=require('node:http'),crypto=require('node:crypto');
for(const key of Object.keys(process.env))if(/^(VAULT_|UPSTASH_|KV_|VERCEL|REDIS|NODE_ENV|GOOGLE|APPLE)/.test(key))delete process.env[key];
const path=require('node:path'),repo=path.resolve(__dirname,'../../../..');
const kv=require(repo+'/lib/kv');const P=require(repo+'/lib/platform');
const api=require(repo+'/api/platform');
(async()=>{
  const id='test-user';
  await kv.cas('acct:'+id,0,{id,v:0,provider:'google',nick:'TestPilot',created:Date.UTC(2026,5,1),last:Date.now(),records:{vault:{played:5,wins:2},'last-train':{played:3,wins:1}},eq:{av:'panda',acc:'crown'},sessions:[],applied:[]});
  const code='ABCDEFGHijklmnop';
  await kv.set('app-login:'+P.sha(code),{uid:id,epoch:0,created:false},600);
  http.createServer(async(req,res)=>{
    let b='';for await(const c of req)b+=c;req.body=b;
    res.status=n=>{res.statusCode=n;return res};res.json=d=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(d))};
    try{await api(req,res)}catch(e){res.statusCode=500;res.end('{}')}
  }).listen(3195,'127.0.0.1',()=>console.log('account gateway ready'));
})();
