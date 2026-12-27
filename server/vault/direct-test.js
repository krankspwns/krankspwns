// Standalone two-seat trial. Only the disposable browser test and play
// sockets are reachable on the chosen network interface. Never load live keys.
const {createServer}=require('./index');
const {change}=require('../../lib/vault');
const {randomBytes,randomUUID}=require('node:crypto');
const {once}=require('node:events');
const {networkInterfaces}=require('node:os');
const http=require('node:http');
const fs=require('node:fs');
const {isIPv4}=require('node:net');
const port=18762;
const local=Object.values(networkInterfaces()).flat().map(i=>i.address).filter(a=>isIPv4(a)&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a));
const address=process.argv[2]||local[0];
const external=process.argv[3];
if(!local.includes(address)&&address!=='127.0.0.1')throw Error('Specify the local Wi-Fi or Ethernet IPv4 address.');
if(external&&!isIPv4(external))throw Error('Expected an IPv4 address.');
const origins=[address,external].filter(Boolean).map(ip=>'http://'+ip+':'+port);
const secret=randomBytes(32).toString('hex'),route='/'+randomBytes(16).toString('hex');
const game=createServer({secret,origins,maxRooms:4});
const decoder=fs.readFileSync(__dirname+'/../../public/vault/live.js','utf8').split('export function transport')[0].replace('export function decode','function decode');
const page=fs.readFileSync(__dirname+'/direct-test.html','utf8').replace('/* decoder */',()=>decoder);
let remaining=4;
const trial=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' "+origins.map(o=>o.replace('http:','ws:')).join(' ')+"; frame-ancestors 'none'");
  const origin='http://'+req.headers.host;
  if(req.url!==route||!origins.includes(origin))return res.writeHead(404).end();
  if(req.method==='GET')return res.writeHead(200,{'content-type':'text/html;charset=utf-8'}).end(page);
  if(req.method!=='POST'||req.headers.origin!==origin||remaining<=0)return res.writeHead(403).end();
  remaining--;
  try{
    const players=['One','Two'].map(name=>({name,id:randomUUID(),av:'fox',acc:''}));
    const room={code:'trial-'+randomUUID(),players,hostId:players[0].id,version:1,phase:'lobby'};
    change(room,players[0],{action:'start'},Date.now()-3000);
    const tickets=await Promise.all(players.map(async p=>{
      const r=await fetch('http://127.0.0.1:'+game.address().port+'/sync',{method:'POST',
        headers:{authorization:'Bearer '+secret},body:JSON.stringify({snapshot:{...room,meId:p.id},protocol:1})});
      if(!r.ok)throw Error();
      return (await r.json()).ticket;
    }));
    res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({tickets,start:room.start}));
  }catch{res.writeHead(503).end()}
});
trial.on('upgrade',(req,socket,head)=>{
  if(req.url!==route+'/play'||req.headers.origin!=='http://'+req.headers.host)return socket.destroy();
  req.url='/play';
  game.emit('upgrade',req,socket,head);
});
trial.maxConnections=16;
trial.headersTimeout=5000;
async function main(){
  game.listen(0,'127.0.0.1');
  await once(game,'listening');
  trial.listen(port,address);
  await once(trial,'listening');
  origins.forEach((o,i)=>console.log(i?'Mobile data:':'Same Wi-Fi:',o+route));
  console.log('Four tests maximum. Stops in 10 minutes or with Ctrl+C. Remove any temporary forwarding rule afterward.');
  setTimeout(()=>process.exit(0),600000);
}
main().catch(e=>{console.error(e.message);process.exit(1)});
