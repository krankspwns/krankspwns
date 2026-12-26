const crypto=require('node:crypto');
const kv=require('../lib/kv'),P=require('../lib/platform');
const {need,change,advance}=require('../lib/vault');
const {createStore,Conflict}=require('../lib/room-store');
const store=createStore('vault');
const hash=t=>crypto.createHash('sha256').update(t).digest('hex');
const key=(room,p)=>'vault-input:'+room.start+':'+p.id;
const view=(room,id)=>({
  code:room.code,version:room.version,phase:room.phase,team:room.team,meId:id,hostId:room.hostId,
  players:room.players.map(({tkh,...p})=>p),start:room.start,tick:room.tick,end:room.end,now:Date.now(),
  loot:room.loot,chests:room.chests,flare:room.flare
});
async function run(body,uid){
  const {action}=body;
  const code=action==='create'?Array.from({length:4},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(24)]).join(''):String(body.code||'').toUpperCase();
  need(/^[A-Z]{4}$/.test(code),400,'Enter a four-letter room code.');
  const r=action==='create'?{code,version:0,phase:'lobby',players:[],acct:{}}:await store.load(code);
  need(r&&r.phase!=='closed',404,'Room closed or not found.');
  if(action==='create'||action==='join'){
    const account=uid&&await P.getUser(uid);
    const owned=account&&r.players.find(p=>r.acct[p.id]===uid&&!p.departed);
    need(owned||r.phase==='lobby',409,'A run is underway.');
    need(owned||r.players.length<12,409,'Room full.');
    const name=String(account?.nick||body.name||'').replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,16);
    need(name,400,'Enter your name.');
    need(account||!r.players.some(p=>p.name.toLowerCase()===name.toLowerCase()),409,'Name taken. Choose another name.');
    const look=account?P.eqOf(account):{};
    const p=owned||{id:crypto.randomUUID(),name,av:look.av||['fox','panda','cat','koala'][r.players.length%4],acc:look.acc||''};
    if(!owned){
      let n=2;
      while(r.players.some(q=>q.name.toLowerCase()===p.name.toLowerCase()))p.name=name.slice(0,13)+' '+n++;
      r.players.push(p);
    }
    if(account)r.acct[p.id]=uid;
    r.hostId ||= p.id;
    const tok=crypto.randomBytes(30).toString('hex');
    p.tkh=hash(tok);
    await store.save(r);
    return {...view(r,p.id),tok};
  }
  const me=r.players.find(p=>p.id===body.pid&&!p.departed&&!p.bot);
  need(me&&typeof body.tok==='string'&&me.tkh===hash(body.tok),403,'Seat closed.');
  if(action==='voice'){
    return require('../lib/crown-voice')(r,me,body,'vault');
  }
  const now=Date.now();
  if(action==='state'){
    if(r.phase==='run'){
      const humans=r.players.filter(p=>!p.bot&&!p.departed&&!p.out);
      const solo=humans[0]===me&&r.players.every(p=>p===me||p.bot);
      const input=body.input;
      let command;
      if(input&&body.start===r.start&&!me.out){
        const {x,z,seq,op}=input;
        need([x,z].every(n=>Number.isFinite(n)&&Math.abs(n)<=1)&&Number.isSafeInteger(seq)&&['','jump','grab','exit','punch'].includes(op),400,'Invalid move');
        command={x,z,seq,op,at:now};
        if(input.actions!==undefined){
          need(Array.isArray(input.actions)&&input.actions.length<=16,400,'Invalid actions');
          let prior=0;
          command.actions=input.actions.map(a=>{
            need(a&&Number.isSafeInteger(a.seq)&&a.seq>prior&&Number.isSafeInteger(a.at)&&
              ['jump','grab','exit','punch'].includes(a.op),400,'Invalid action');
            prior=a.seq;
            return {seq:a.seq,op:a.op,at:Math.max(now-1250,Math.min(now,a.at))};
          });
        }
        if(input.path!==undefined){
          need(Array.isArray(input.path)&&input.path.length>0&&input.path.length<=48,400,'Invalid path');
          let prev=0;
          command.path=input.path.map(m=>{
            need(m&&Number.isSafeInteger(m.at)&&m.at>=prev&&[m.x,m.z].every(n=>Number.isFinite(n)&&Math.abs(n)<=1),400,'Invalid path');
            prev=m.at;
            return {at:Math.max(now-1250,Math.min(now,m.at)),x:m.x,z:m.z};
          });
        }
      }
      // Coalesce simultaneous requests into one authoritative simulation tick.
      // A lone human can send the complete path with each poll. No
      // cross-player mailbox or extra Redis round trips are needed.
      const write=command&&!solo?kv.set(key(r,me),command,3):null;
      // Leave a short input window so a faster peer's poll cannot commit
      // a slower peer's previous direction right through a turn.
      const target=solo?now:now-180;
      if(target-r.tick>=80){
        const others=humans.filter(p=>p!==me||(!command&&!solo));
        const [values]=await Promise.all([kv.getMany(others.map(p=>key(r,p))),write]);
        const inputs=Object.fromEntries(others.map((p,i)=>[p.id,values[i]]));
        if(command)inputs[me.id]=command;
        if(solo){
          if(command)r.lastMove={id:me.id,start:r.start,command};
          else if(r.lastMove?.id===me.id&&r.lastMove.start===r.start)inputs[me.id]=r.lastMove.command;
        }
        advance(r,inputs,target);
        try{await store.save(r)}catch(e){
          if(!(e instanceof Conflict))throw e;
          const latest=await store.load(code);
          need(latest?.players.some(p=>p.id===me.id&&p.tkh===me.tkh&&!p.departed),403,'Seat closed.');
          return view(latest,me.id);
        }
      }else if(solo&&command){
        r.lastMove={id:me.id,start:r.start,command};
        await store.save(r);
      }else await write;
    }
  }else{
    change(r,me,body,now);
    await store.save(r);
  }
  return view(r,me.id);
}
module.exports=async(req,res)=>{
  const received=Date.now();
  res.setHeader('Cache-Control','no-store');
  try{
    need(req.method==='POST',405,'Use POST');
    const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
    need(b&&JSON.stringify(b).length<=16000,400,'Invalid request');
    const entry=['create','join'].includes(b.action);
    if(entry)await store.rateLimit(req.headers?.['x-forwarded-for']||'local');
    const uid=entry&&await P.identify(req);
    for(let i=0;i<8;i++)try{
      const result=await run(b,uid);
      if(result?.players)result.received=received;
      return res.status(200).json(result);
    }
    catch(e){if(!(e instanceof Conflict))throw e}
    res.status(409).json({error:'Room changed. Try again.'});
  }catch(e){res.status(e.status||500).json({error:e.status?e.message:'Please reconnect.'})}
};
