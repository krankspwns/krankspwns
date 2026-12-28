// Run on the Cloudflare Mac between games. No signing keys or account needed.
'use strict';
const fs=require('node:fs');
const {setTimeout:wait}=require('node:timers/promises');
const base=require('node:os').homedir()+'/Library/Application Support/VaultRush/cloudflare';
const drain=base+'/drain',marker='peer-check-'+require('node:crypto').randomUUID();
const origin='https://krankspwns.vercel.app',mac='https://vault.krankspwns.cc.cd';
const render='https://krankspwns-vault-rush.onrender.com',local='http://127.0.0.1:18763';
async function request(url,body,timeout=9000){
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(timeout),
    ...(body?{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(body)}:{})});
  if(!response.ok)throw Error((body?.action||url)+' HTTP '+response.status);
  return response.json();
}
const api=(action,data)=>request(origin+'/api/vault',{action,...data});
function release(){
  try{if(fs.readFileSync(drain,'utf8')===marker)fs.unlinkSync(drain)}
  catch(e){if(e.code!=='ENOENT')throw e}
}
async function allocate(host,seat,instance){
  if(host===mac)return api('start',seat);
  fs.writeFileSync(drain,marker,{flag:'wx',mode:0o600});
  process.once('exit',release);
  try{
    const h=await request(local+'/health',null,1200);
    if(!h.drained||h.instance!==instance)throw Error('Mac busy or changed. Retry between games.');
    return await api('start',seat);
  }finally{
    release();
    process.off('exit',release);
  }
}
function stats(values){
  if(!values.length)return 'no samples';
  const sorted=values.slice().sort((a,b)=>a-b);
  const median=(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
  return 'median '+median.toFixed(1)+' ms, p95 '+sorted[Math.ceil(sorted.length*.95)-1].toFixed(1)+' ms';
}
async function trial(host,instance,WS,decode){
  const seats=[],sockets=[],sent=[new Map(),new Map()],samples=[[],[]],pings=[];
  let broken=false,firstFrame,lastFrame,frames=0;
  try{
    for(const name of ['TestFox','TestPanda']){
      const s=await api(seats.length?'join':'create',{code:seats[0]?.code,name});
      seats.push({code:s.code,pid:s.meId,tok:s.tok});
    }
    const {start,players}=await allocate(host,seats[0],instance);
    if(players.length!==2)throw Error('Unexpected roster');
    for(const [i,seat] of seats.entries()){
      const {live}=await api('state',seat);
      if(live?.url!==host.replace('https:','wss:')+'/play')throw Error('Unexpected server or fallback. Discarding trial.');
      const ws=new WS(live.url,{origin,handshakeTimeout:5000});
      sockets.push(ws);
      await new Promise((resolve,reject)=>{
        let frame;
        const timer=setTimeout(()=>reject(Error('No game frames')),6000);
        function fail(){broken=true;clearTimeout(timer);reject(Error('Game stream interrupted'))}
        ws.on('error',fail);
        ws.on('close',fail);
        ws.on('open',()=>ws.send(JSON.stringify({ticket:live.ticket,delta:1})));
        ws.on('message',data=>{
          try{
            frame=decode(frame,JSON.parse(data));
            if(frame?.start!==start||frame.done)return fail();
            if(i===0&&frame.tick>start){
              lastFrame=performance.now();
              firstFrame??=lastFrame;
              frames++;
            }
            const j=1-i,seq=frame.players.find(p=>p.id===seats[j].pid).seq;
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
    for(const seat of seats.reverse())await api('leave',seat).catch(e=>console.error(e.message));
  }
}
async function main(){
  if(!process.argv.includes('--brief-drain'))throw Error('Requires --brief-drain to route new starts to Render briefly.');
  const source=require('node:child_process').execFileSync('git',['show','FETCH_HEAD:public/vault/live.js']);
  const {decode}=await import('data:text/javascript;base64,'+source.toString('base64'));
  const [h,remote,backup]=await Promise.all([local,mac,render].map(url=>request(url+'/health',null,75000)));
  if(!h.instance||h.instance!==remote.instance||!backup.ok||!h.ok||!remote.ok||fs.existsSync(drain))throw Error('Check server health or updater.');
  const WS=require(base+'/auto-'+h.commit+'/server/vault/node_modules/ws');
  console.log('Mac',h.commit.slice(0,8),'Render',backup.commit?.slice(0,8));
  for(const host of [render,mac])await trial(host,h.instance,WS,decode);
}
for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.once(sig,()=>process.exit(1));
main().catch(e=>{console.error(e.message);process.exitCode=1});
