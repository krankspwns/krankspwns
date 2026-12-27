// Short-lived diagnostic. No user state, external destinations or ticket output.
const {randomUUID,createHash}=require('node:crypto');
const {once}=require('node:events');
const {setTimeout:wait}=require('node:timers/promises');
const WS=require('ws');
const {change}=require('../lib/vault');
const {syncRun}=require('../lib/vault-live');
const {host}=require('../lib/vault-primary.json');
const now=()=>performance.now();
function stats(list){
  list.sort((a,b)=>a-b);
  const p=q=>Math.round(list[Math.ceil(list.length*q)-1]*10)/10;
  return {n:list.length,median:p(.5),p95:p(.95),max:p(1)};
}
async function measure(base,origin){
  const clients=[],grants=[],rtt=[],peer=[],gaps=[],opens=[],sent=[new Map(),new Map()];
  let active=false,broken=false;
  try{
    const grantsAt=now();
    await Promise.all(base.players.map(async(p,i)=>{
      const snapshot={...base,meId:p.id};
      const grant=await syncRun({...snapshot,macOrigin:origin},snapshot);
      if(!grant)throw Error('allocation');
      grants[i]=grant;
    }));
    const allocation=now()-grantsAt;
    const {decode}=await import('../public/vault/live.js');
    await Promise.all(grants.map(async(g,i)=>{
      const t=now();
      const c=new WS(g.url,{origin:'https://krankspwns.vercel.app',handshakeTimeout:3500});
      clients[i]=c;
      let frame,last;
      c.on('close',()=>{broken=true});
      c.on('error',()=>{broken=true});
      c.on('pong',data=>{rtt.push(now()-Number(data.toString()))});
      c.on('message',buf=>{
        const received=now();
        try{
          frame=decode(frame,JSON.parse(buf));
          if(frame.start!==base.start)throw Error();
          if(!active)return;
          if(last)gaps.push(received-last);
          last=received;
          const seq=frame.players[1-i].seq;
          const outgoing=sent[1-i];
          if(outgoing.has(seq)){
            peer.push(now()-outgoing.get(seq));
            outgoing.delete(seq);
          }
        }catch{broken=true}
      });
      await once(c,'open');
      opens.push(now()-t);
      c.send(JSON.stringify({ticket:g.ticket,delta:1}));
      await once(c,'message',{signal:AbortSignal.timeout(2000)});
    }));
    await wait(250);
    active=true;
    for(let seq=1;seq<=40;seq++){
      if(broken)throw Error('stream');
      for(const [i,c] of clients.entries()){
        const x=(seq%8<4?1:-1)*(i?1:-1);
        const data=JSON.stringify({start:base.start,input:{x,z:0,seq,op:''}});
        sent[i].set(seq,now());
        c.send(data);
        c.ping(String(now()));
      }
      await wait(143+seq%7*4);
    }
    await wait(450);
    return {allocation:Math.round(allocation),open:opens.map(Math.round),rtt:stats(rtt),peer:stats(peer),gaps:stats(gaps),broken};
  }catch(e){return {failed:['stream','allocation'].includes(e.message)?e.message:e.code||e.name}}
  finally{for(const c of clients)c?.terminate()}
}
let running=false;
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  if(running||Date.now()>1798362579777||createHash('sha256').update(String(req.query.k)).digest('hex')!=='a88c5da81af11c4cbf55bb8c94d339d3ee85b22afa131beba205efac7add92bf')return res.status(404).end();
  running=true;
  try{
    const players=['Alice','Bob'].map(name=>({name,id:randomUUID(),av:'fox',acc:''}));
    const room={code:'test-'+randomUUID(),players,version:1,hostId:players[0].id,phase:'lobby'};
    change(room,players[0],{action:'start'},Date.now()-3000);
    const [mac,render]=await Promise.all([measure(room,'https://'+host),measure(room)]);
    return res.json({region:process.env.VERCEL_REGION,mac,render});
  }finally{running=false}
};
