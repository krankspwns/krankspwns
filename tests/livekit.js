const assert=require('node:assert/strict');
const {randomUUID,randomBytes}=require('node:crypto');
const {TokenVerifier}=require('livekit-server-sdk');
const {call}=require('./helpers');
const train=require('../api/last-train'),store=require('../lib/last-train-store'),rules=require('../lib/last-train-rules');
const post=async(api,body,status=200)=>{
  const r=await call(api,{requestId:randomUUID(),...body});
  assert.equal(r.s,status,r.j.error);
  return r.j;
};
const seat=r=>({pid:r.meId,tok:r.tok,code:r.code});
const config={LIVEKIT_URL:'wss://fixture.livekit.cloud',LIVEKIT_API_KEY:'fixture',LIVEKIT_API_SECRET:randomBytes(32).toString('hex')};
const verifier=new TokenVerifier(config.LIVEKIT_API_KEY,config.LIVEKIT_API_SECRET);
async function verify(result,person,session){
  const {livekit}=result;
  assert.equal(livekit.url,config.LIVEKIT_URL);
  const claims=await verifier.verify(livekit.token);
  assert.equal(claims.sub,person.pid+':'+session);
  assert.deepEqual(claims.video,{room:claims.video.room,roomJoin:true,canSubscribe:true,canPublish:true,canPublishData:false,canPublishSources:['microphone']});
  assert.ok(claims.exp<=Math.floor(Date.now()/1000)+91);
  assert.ok(!JSON.stringify(result).includes(config.LIVEKIT_API_SECRET));
  return claims.video.room;
}
async function main(){
  for(const k in config)delete process.env[k];
  const voice=require('../lib/crown-voice');
  const p={id:'a',tkh:'test'};
  const legacy=await voice({players:[p],code:'TEST'},p,{op:'join',session:randomUUID()});
  assert.equal(legacy.livekit,undefined);
  Object.assign(process.env,config);
  for(const [api,prefix] of [[require('../api/game'),'cc'],[require('../api/vault'),'vault']]){
    const a=seat(await post(api,{action:'create',name:'Ash'}));
    const b=seat(await post(api,{action:'join',code:a.code,name:'Rio'}));
    const join=async person=>{
      const session=randomUUID();
      const data={...person,action:'voice',op:'join',session,room:'forged'};
      const channel=await verify(await post(api,data),person,session);
      assert.match(channel,new RegExp('^'+prefix+'-'));
      assert.equal((await post(api,{...data,op:'sync'})).livekit,undefined);
      return channel;
    };
    assert.equal(await join(a),await join(b));
    await post(api,{...a,action:'voice',op:'join',session:randomUUID(),tok:'invalid'},prefix==='cc'?404:403);
  }
  const host=await post(train,{action:'create',name:'Ash'}),seats=[seat(host)];
  for(let i=1;i<6;i++)seats.push(seat(await post(train,{action:'join',name:'Rider'+i,code:host.code})));
  let room=await store.load(host.code);
  rules.start(room);room.openFloor=true;
  ['saboteur','blocker','passenger','inspector','medic','guard'].forEach((role,i)=>Object.assign(room.players[i],{role,originalRole:role}));
  rules.beginNight(room);rules.advance(room);room.deadline=Date.now()+60000;await store.save(room);
  const join=async (person,channel,status=200)=>{
    const session=randomUUID();
    const data={...person,channel,session,action:'call',op:'join',match:room.match,round:room.round,step:room.step};
    const r=await post(train,data,status);
    if(status!==200)return assert.equal(r.livekit,undefined);
    assert.equal((await post(train,{...person,action:'state'})).livekit,undefined);
    return verify(r,person,session);
  };
  const night=await join(seats[0],'saboteurs');
  assert.match(night,/^train-night-/);
  assert.equal(await join(seats[1],'saboteurs'),night);
  await join(seats[2],'saboteurs',403);
  room=await store.load(host.code);
  rules.beginDiscussion(room);room.speakingOrder=seats.map(s=>s.pid);room.deadline=Date.now()+90000;await store.save(room);
  const lounge=await join(seats[2]);
  assert.match(lounge,/^train-lounge-/);
  assert.notEqual(lounge,night);
  assert.equal(await join(seats[0]),lounge);
  console.log('LiveKit grants verified across games, private night, lounge, invalid seats and fallback.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
