// No production seats, account, routing change or private key required.
'use strict';
const {setTimeout:wait}=require('node:timers/promises');
const origin='https://krankspwns.vercel.app';
const hosts=['https://krankspwns-vault-rush.onrender.com','https://vault.krankspwns.cc.cd'];
function stats(values){
  if(!values.length)return 'no samples';
  const sorted=values.slice().sort((a,b)=>a-b);
  const median=(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
  return 'median '+median.toFixed(1)+' ms, p95 '+sorted[Math.ceil(sorted.length*.95)-1].toFixed(1)+' ms';
}
async function trial(host,WS,decode){
  const seats=[],sockets=[],sent=[new Map(),new Map()],samples=[[],[]],pings=[];
  let broken=false,firstFrame,lastFrame,frames=0;
  try{
    let join,start;
    for(let i=0;i<2;i++){
      const ws=new WS(host.replace(/^http/,'ws')+'/benchmark',{origin,handshakeTimeout:75000});
      sockets.push(ws);
      await new Promise((resolve,reject)=>{
        let frame;
        const timer=setTimeout(()=>reject(Error('No game frames')),80000);
        function fail(code){
          broken=true;clearTimeout(timer);
          reject(Error(code===1013?'Benchmark busy. Retry in 30 seconds.':'Game stream interrupted'));
        }
        ws.on('error',fail);
        ws.on('close',fail);
        ws.on('open',()=>ws.send(JSON.stringify({benchmark:1,join,compact:1})));
        ws.on('message',data=>{
          try{
            const msg=JSON.parse(data);
            if(!seats[i]){
              if(!msg.join||!msg.id||!msg.start||i&&(msg.join!==join||msg.start!==start))return fail();
              join=msg.join;start=msg.start;seats[i]={pid:msg.id};
              if(!i)console.log(host,'commit',msg.commit?.slice(0,8));
              return;
            }
            frame=decode(frame,msg);
            if(frame?.start!==start||frame.done)return fail();
            if(i===0&&frame.tick>start){
              lastFrame=performance.now();
              firstFrame??=lastFrame;
              frames++;
            }
            const j=1-i,seq=frame.players.find(p=>p.id===seats[j]?.pid)?.seq;
            if(sent[j].has(seq)){
              samples[j].push(performance.now()-sent[j].get(seq));
              sent[j].delete(seq);
            }
            clearTimeout(timer);resolve();
          }catch{fail()}
        });
      });
    }
    console.log(host,'both guest routes verified');
    await wait(3400);
    const pending=new Map();
    sockets[0].on('pong',data=>{
      const n=String(data);
      if(pending.has(n)){pings.push(performance.now()-pending.get(n));pending.delete(n)}
    });
    for(let seq=1;seq<=40&&!broken;seq++){
      pending.set(String(seq),performance.now());
      sockets[0].ping(String(seq));
      sockets.forEach((ws,i)=>{
        sent[i].set(seq,performance.now());
        ws.send(JSON.stringify({start,input:{x:(seq%8<4?1:-1)*(i?1:-1),z:0,seq,op:''}}));
      });
      await wait(143+seq%7*4);
    }
    await wait(750);
    const differences=samples.flatMap(a=>a.slice(1).map((v,i)=>Math.abs(v-a[i])));
    const jitter=differences.reduce((a,b)=>a+b,0)/differences.length;
    if(frames>1)console.log('Game updates:',((frames-1)*1000/(lastFrame-firstFrame)).toFixed(1),'Hz');
    console.log('Ping:',stats(pings),pings.length+'/40');
    console.log('Peer movement:',stats(samples.flat()),'jitter',jitter.toFixed(1)+' ms',
      samples.flat().length+'/80 observed, disconnected:',broken);
    if(broken||!samples[0].length||!samples[1].length)throw Error('Incomplete trial');
  }finally{
    for(const ws of sockets)ws.terminate();
  }
}
async function main(){
  // The Mac updater installs ws next to its running server. Developers
  // can also use the checkout's locked server dependencies.
  const {execFileSync}=require('node:child_process');
  const source=execFileSync('git',['show','FETCH_HEAD:public/vault/live.js']);
  const {decode}=await import('data:text/javascript;base64,'+source.toString('base64'));
  let WS;
  try{WS=require(process.cwd()+'/server/vault/node_modules/ws')}
  catch{
    const res=await fetch('http://127.0.0.1:18763/health',{redirect:'error',signal:AbortSignal.timeout(3000)});
    const {commit}=await res.json();
    if(!/^[0-9a-f]{40}$/.test(commit))throw Error('Cannot find the Mac release');
    WS=require(require('node:os').homedir()+'/Library/Application Support/VaultRush/cloudflare/auto-'+commit+'/server/vault/node_modules/ws');
  }
  for(const host of hosts){
    try{await trial(host,WS,decode)}
    catch(e){console.error(host,e.message);process.exitCode=1}
  }
}
module.exports={trial};
if(require.main===module||process.argv[1]==='-')main().catch(e=>{console.error(e.message);process.exitCode=1});
