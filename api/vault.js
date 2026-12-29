const crypto=require('node:crypto');
const parseInput=require('../lib/vault-input');
const {checkLive,syncRun,configured}=require('../lib/vault-live');
const kv=require('../lib/kv'),P=require('../lib/platform');
const {seatTeams,need,change,advance,activity,expireIdle}=require('../lib/vault');
const {createStore,Conflict}=require('../lib/room-store');
const store=createStore('vault');
const hash=t=>crypto.createHash('sha256').update(t).digest('hex');
const key=(room,p)=>'vault-input:'+room.start+':'+p.id;
const view=(room,id)=>({
  code:room.code,version:room.version,phase:room.phase,team:room.team,meId:id,hostId:room.hostId,
  guestSeat:room.phase==='lobby'?!room.acct?.[id]:undefined,
  players:room.players.map(({tkh,...p})=>p),start:room.start,tick:room.tick,end:room.end,now:Date.now(),
  retryLive:room.phase==='run'&&room.retryAt<=Date.now()||undefined,
  loot:room.loot,chests:room.chests,flare:room.flare,world:room.world,tricks:room.tricks,easy:room.easy
});
// Claim a room-wide check without holding up the movement requests.
// After the probe, promote only the latest committed state of this same run.
async function retryLive(r,start){
  if(r.phase!=='run'||r.start!==start||!(r.retryAt<=Date.now()))return {};
  const lease=Date.now()+8000;
  r.retryAt=lease;
  await store.save(r);
  if(!(await checkLive(true)).authenticated)return {};
  for(let i=0;i<6;i++){
    const latest=await store.load(r.code);
    if(latest?.phase!=='run'||latest.start!==start||latest.retryAt!==lease||latest.end<=Date.now())return {};
    latest.realtime=true;
    latest.handoff=Date.now();
    delete latest.retryAt;
    try{await store.save(latest);return {}}
    catch(e){if(!(e instanceof Conflict))throw e}
  }
  return {};
}
async function run(body,uid){
  const {action}=body;
  const code=action==='create'?Array.from({length:4},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(24)]).join(''):String(body.code||'').toUpperCase();
  need(/^[A-Z]{4}$/.test(code),400,'Enter a four-letter room code.');
  const r=action==='create'?{code,version:0,phase:'lobby',players:[],acct:{}}:await store.load(code);
  need(r&&r.phase!=='closed',404,'Room closed or not found.');
  if(r.phase==='lobby'&&r.team)seatTeams(r);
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
    if(account){
      r.acct[p.id]=uid;
      (r.accountEpoch ||= {})[p.id]=account.roomEpoch || 0;
      if(look.bd)p.bd=look.bd;else delete p.bd;
    }
    if(r.team)seatTeams(r);
    r.hostId ||= p.id;
    const tok=crypto.randomBytes(30).toString('hex');
    p.tkh=hash(tok);
    await store.save(r);
    return {...view(r,p.id),tok};
  }
  const me=r.players.find(p=>p.id===body.pid&&!p.departed&&!p.bot);
  need(me&&typeof body.tok==='string'&&me.tkh===hash(body.tok),403,
    r.players.some(p=>p.id===body.pid&&p.inactive)?'Removed after 60 seconds of inactivity.':'Seat closed.');
  if(action==='linkAccount'){
    need(r.phase==='lobby',409,'Sign in before the run starts.');
    need(uid,401,'Sign in to use your account.');
    need(!r.acct[me.id]||r.acct[me.id]===uid,403,'This seat already belongs to another account.');
    need(!r.players.some(p=>p!==me&&!p.departed&&r.acct[p.id]===uid),409,'Your account already has a seat in this room.');
    const account=await P.getUser(uid);
    need(account,401,'Please sign in again.');
    const look=P.eqOf(account);
    const name=account.nick.trim().slice(0,16);
    me.name=name;
    let n=2;
    while(r.players.some(p=>p!==me&&p.name.toLowerCase()===me.name.toLowerCase()))me.name=name.slice(0,13)+' '+n++;
    me.av=look.av||'fox';me.acc=look.acc||'';if(look.bd)me.bd=look.bd;else delete me.bd;
    r.acct[me.id]=uid; (r.accountEpoch ||= {})[me.id]=account.roomEpoch || 0;
    await store.save(r);
    return view(r,me.id);
  }
  if(action==='retryLive')return retryLive(r,body.start);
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
        command=parseInput(input,now);
      }
      if(r.realtime){
        // Carry the last HTTP input across the first socket handshake.
        if(!command&&!me.out&&now-r.handoff<1250){
          command=solo?r.lastMove?.command:await kv.get(key(r,me));
        }
        const snapshot=view(r,me.id);
        // A timed-out request may have created an orphan simulation on Render.
        // Give each promotion its own internal room key, keeping the invite code.
        if(r.handoff)snapshot.code+='-'+r.handoff;
        let live=await syncRun(r,snapshot,command);
        if(!live&&r.macOrigin){
          // Fence the failed node before allocating on Render. Concurrent
          // requests must reload the winner's checkpoint and handoff key.
          delete r.macOrigin;
          delete r.checkpoint;
          r.handoff=Date.now();
          await store.save(r);
          const recovery=view(r,me.id);
          recovery.code+='-'+r.handoff;
          live=await syncRun(r,recovery,command);
        }
        if(live){
          const removed=expireIdle(r,r.tick);
          if(removed||!r.checkpoint||r.phase==='results'||r.tick-r.checkpoint>=2000){
            r.checkpoint=r.tick;
            await store.save(r);
            if(r.phase==='results')await require('../lib/player-record').vault(r);
          }
          need(!r.players.find(p=>p.id===me.id)?.inactive,403,'Removed after 60 seconds of inactivity.');
          return {...view(r,me.id),live};
        }
        // Only retry cold starts. An established stream may have advanced
        // past its checkpoint and still have connected players.
        r.realtime=false;
        if(!r.checkpoint&&configured())r.retryAt=Date.now()+5000;
        await store.save(r);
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
        for(const p of humans)activity(r,p,inputs[p.id]);
        expireIdle(r,target);
        advance(r,inputs,target);
        try{await store.save(r);if(r.phase==='results')await require('../lib/player-record').vault(r)}catch(e){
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
    if(action==='start'){
      r.world.idleLimit=60000;
      delete r.realtime;
      // The lobby badge can be stale. Require a signed allocation for this
      // exact roster and map, including available capacity, before saving.
      need(await syncRun(r,view(r,me.id),undefined,true,body.preferRender===true),503,'Server unavailable. Your room is still open.');
      r.realtime=true;
      delete r.handoff;
      delete r.retryAt;
      delete r.checkpoint;
      delete r.lastMove;
    }
    await store.save(r);
  }
  need(!me.inactive,403,'Removed after 60 seconds of inactivity.');
  return view(r,me.id);
}
module.exports=async(req,res)=>{
  const received=Date.now();
  res.setHeader('Cache-Control','no-store');
  try{
    if(req.method==='GET'&&req.query?.health==='1'){
      const result=await checkLive();
      return res.status(200).json(result);
    }
    need(req.method==='POST',405,'Use POST');
    const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
    need(b&&JSON.stringify(b).length<=16000,400,'Invalid request');
    const entry=['create','join','linkAccount'].includes(b.action);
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
