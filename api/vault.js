const crypto=require('node:crypto');
const kv=require('../lib/kv'),P=require('../lib/platform');
const {need,change,advance}=require('../lib/vault');
const {createStore,Conflict}=require('../lib/room-store');
const store=createStore('vault');
const hash=t=>crypto.createHash('sha256').update(t).digest('hex');
const key=(room,p)=>'vault-input:'+room.start+':'+p.id;
const view=(room,id)=>({
  code:room.code,version:room.version,phase:room.phase,team:room.team,meId:id,hostId:room.hostId,
  players:room.players.map(({tkh,...p})=>p),start:room.start,end:room.end,now:Date.now(),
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
      const input=body.input;
      if(input&&body.start===r.start&&!me.out){
        const {x,z,seq,op}=input;
        need([x,z].every(n=>Number.isFinite(n)&&Math.abs(n)<=1)&&Number.isSafeInteger(seq)&&['','jump','grab','exit','punch'].includes(op),400,'Invalid move');
        await kv.set(key(r,me),{x,z,seq,op,at:now},3);
      }
      // Coalesce simultaneous requests into one authoritative simulation tick.
      if(now-r.tick>=80){
        const humans=r.players.filter(p=>!p.bot&&!p.departed&&!p.out);
        const values=await kv.getMany(humans.map(p=>key(r,p)));
        advance(r,Object.fromEntries(humans.map((p,i)=>[p.id,values[i]])),now);
        try{await store.save(r)}catch(e){
          if(!(e instanceof Conflict))throw e;
          const latest=await store.load(code);
          need(latest?.players.some(p=>p.id===me.id&&p.tkh===me.tkh&&!p.departed),403,'Seat closed.');
          return view(latest,me.id);
        }
      }
    }
  }else{
    change(r,me,body,now);
    await store.save(r);
  }
  return view(r,me.id);
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  try{
    need(req.method==='POST',405,'Use POST');
    const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
    need(b&&JSON.stringify(b).length<=16000,400,'Invalid request');
    const entry=['create','join'].includes(b.action);
    if(entry)await store.rateLimit(req.headers?.['x-forwarded-for']||'local');
    const uid=entry&&await P.identify(req);
    for(let i=0;i<8;i++)try{return res.status(200).json(await run(b,uid))}
    catch(e){if(!(e instanceof Conflict))throw e}
    res.status(409).json({error:'Room changed. Try again.'});
  }catch(e){res.status(e.status||500).json({error:e.status?e.message:'Please reconnect.'})}
};
