const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
delete process.env.UPSTASH_REDIS_REST_URL;delete process.env.KV_REST_API_URL;
const kv=require('../lib/kv'), P=require('../lib/platform'), {call}=require('./helpers');
const api=require('../api/platform');
let redis;
async function create(nick,register=true) {
  const u={...require('../lib/catalog').emptyWallet(0),id:randomUUID(),nick,eq:{av:'fox'},ix:'fake:'+nick,pts:0};
  await kv.set('acct:'+u.id,u);
  const cookie='kp_session='+await P.createSession(u);
  const action=(op,friend,data={})=>call(api,{action:'friends',op,friend,...data},{},{cookie,'x-kp':'1'});
  return {id:u.id,cookie,action,code:register ? (await action('list')).j.code : null};
}
(async()=>{
  if (process.argv.includes('--redis')) {
    redis=await require('./helpers').startRedis();
    process.env.UPSTASH_REDIS_REST_URL=redis.url;
    process.env.UPSTASH_REDIS_REST_TOKEN='test';
  }
  // Profiles work even before either player has opened Friends or registered a code.
  const sender=await create('Lily',false),target=await create('Leo',false);
  const train=async(action,user,code)=>(await call(require('../api/last-train'),
    {action,code,name:'Guest',requestId:randomUUID()},{},{cookie:user?.cookie || ''})).j;
  const host=await train('create',sender), peer=await train('join',target,host.code);
  const guest=await train('join',null,host.code);
  const ref={room:host.code,pid:host.meId,tok:host.tok,target:peer.meId};
  const direct=(op,extra={})=>sender.action(op,null,{...ref,...extra});
  assert.deepEqual((await direct('trainStatus')).j,{state:'none'});
  assert.equal((await direct('trainRequest',{target:host.meId})).s,409);
  assert.equal((await direct('trainRequest',{target:guest.meId})).s,409);
  assert.equal((await direct('trainRequest',{tok:peer.tok})).s,403);
  assert.equal((await target.action('trainRequest',null,ref)).s,403);
  assert.deepEqual((await direct('trainRequest')).j,{state:'outgoing'});
  assert.deepEqual((await direct('trainRequest')).j,{state:'outgoing'});
  assert.equal((await target.action('count')).j.count,1);
  const reverse={room:host.code,pid:peer.meId,tok:peer.tok,target:host.meId};
  assert.deepEqual((await target.action('trainRequest',null,reverse)).j,{state:'incoming'});
  assert.deepEqual((await target.action('trainAccept',null,reverse)).j,{state:'friend'});
  const connected=(await sender.action('list')).j.people[0];
  assert.equal(connected.state,'friend');
  assert.equal((await sender.action('remove',connected.code)).s,200);
  const a=await create('Ann'),b=await create('Ben'),c=await create('Cam');
  assert.ok(a.code && b.code);
  assert.equal((await call(api,{action:'friends',op:'list'},{},{'x-kp':'1'})).s,401);
  assert.equal((await a.action('request',a.code)).s,400);
  assert.equal((await a.action('request',b.code)).s,200);
  assert.equal((await a.action('accept',b.code)).s,409);
  assert.equal((await b.action('count')).j.count,1);
  assert.equal((await b.action('remove',a.code)).s,200);
  assert.deepEqual((await a.action('list')).j.people,[]);
  await Promise.all([a.action('request',b.code),c.action('request',b.code)]);
  assert.equal((await b.action('count')).j.count,2);
  assert.equal((await b.action('accept',a.code)).s,200);
  assert.equal((await a.action('list')).j.people[0].state,'friend');
  for(const game of ['reckoning','last-train','bridge','hot-joker','grand-con','grand-heist','vault']){
    const room=await call(require('../api/'+(game==='reckoning'?'game':game)),{action:'create',name:'Ann',requestId:randomUUID(),...(['reckoning','last-train'].includes(game)?{privateRoom:true,password:'secret'}:{})},{},{cookie:a.cookie});
    assert.equal(room.s,200,JSON.stringify(room.j.error));
    const dest={game,room:room.j.code};
    assert.equal((await b.action('invite',a.code,dest)).s,403);
    assert.equal((await a.action('invite',c.code,dest)).s,403);
    const invited=await a.action('invite',b.code,dest);
    assert.equal(invited.s,200,game+JSON.stringify(invited.j.error));
    assert.equal((await a.action('invite',b.code,dest)).s,429);
    const list=await b.action('list');
    assert.ok(!JSON.stringify(list.j).includes(a.id));
    assert.ok(!JSON.stringify(list.j).includes('secret'));
    assert.deepEqual((await b.action('open',a.code)).j,dest);
    const invite=list.j.people.find(p=>p.code===a.code).invite;
    const join=(cookie,friendInvite)=>call(require('../api/'+(game==='reckoning'?'game':game)),
      {action:'join',code:dest.room,name:'Ben',requestId:randomUUID(),friendInvite},{},{cookie});
    const ref={friend:a.code,expires:invite.expires};
    if(['reckoning','last-train'].includes(game)) {
      assert.equal(invite.locked,true);
      assert.equal(invite.senderSeat,undefined);
      assert.equal((await join(b.cookie)).s,403);
      assert.equal((await join(c.cookie,ref)).s,403);
      assert.equal((await join(b.cookie,{...ref,expires:1})).s,403);
      assert.equal((await join(b.cookie,ref)).s,200);
    }
    await kv.update('friends:'+b.id,d=>{d.links[a.id].invite.expires=1;return d;});
    assert.equal((await b.action('open',a.code)).s,409);
    if (invite.locked) assert.equal((await join(b.cookie,{...ref,expires:1})).s,403);
    await b.action('dismiss',a.code);
  }
  assert.equal((await P.exportData(a.id)).friends[0].code,b.code);
  await P.deleteAccount(a.id);
  assert.equal((await b.action('list')).j.people.length,1);
  assert.equal((await b.action('request',a.code)).s,404);
  console.log('Friend requests, room invites, privacy and deletion passed');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>redis?.close());
