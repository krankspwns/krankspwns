require('./all-games-fixture');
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
  // Persist match results only once, after a successful room commit.
  const record=require('../lib/player-record');
  const first=await create('Sora'),second=await create('Indigo');
  await kv.update('acct:'+first.id,u=>({...u,created:Date.UTC(2025,3,18),pts:864,gems:75}));
  const players=[{id:'aa',side:0,score:10},{id:'bb',side:1,score:15},{id:'cc',side:0,score:20,bot:true}];
  const match={code:'AABC',acct:{aa:first.id,bb:second.id},players,start:100,team:true};
  await Promise.all([record.vault(match),record.vault({...match})]);
  const stats=async u=>record.profile(await P.getUser(u.id));
  assert.deepEqual(await stats(first),{joined:'2025-04',stats:{vault:{played:1,wins:1}}});
  assert.equal((await stats(second)).stats.vault.wins,0);
  await record.vault({...match,start:200,team:false,players:players.slice(0,2)});
  await record.vault({...match,start:300,players:[players[0],players[2]]});
  await record.vault({...match,start:400,accountEpoch:{aa:1}});
  assert.deepEqual((await stats(first)).stats.vault,{played:2,wins:1});
  const clash={...match,round:1,results:Array.from({length:4},()=>({losers:['aa'],penalty:1}))};
  require('../api/game').tallyWins(clash);
  assert.equal((await stats(first)).stats.reckoning,undefined);
  await record.flush(clash);
  assert.deepEqual((await stats(second)).stats.reckoning,{played:1,wins:1});
  const journey={...match,match:1,phase:'morning',winner:'good',history:[],players:[{id:'aa',role:'passenger',alive:false},{id:'bb',role:'saboteur',alive:false}]};
  require('../lib/last-train-rules').advance(journey);
  await record.flush(journey);
  assert.deepEqual((await stats(first)).stats['last-train'],{played:1,wins:1});
  assert.equal((await P.getUser(first.id)).pts,864);
  // Profiles work even before either player has opened Friends or registered a code.
  const sender=await create('Lily',false),target=await create('Leo',false);
  const train=async(action,user,code)=>(await call(require('../api/last-train'),
    {action,code,name:'Guest',requestId:randomUUID()},{},{cookie:user?.cookie || ''})).j;
  const host=await train('create',sender), peer=await train('join',target,host.code);
  const guest=await train('join',null,host.code);
  const ref={room:host.code,pid:host.meId,tok:host.tok,target:peer.meId};
  const direct=(op,extra={})=>sender.action(op,null,{...ref,...extra});
  assert.deepEqual((await direct('trainStatus')).j,{state:'none',profile:{joined:null,stats:{}}});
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
  // A server-verified encounter survives the room and never shares seat credentials.
  for(const game of ['reckoning','last-train','vault']){
    const left=await create('Pip'),right=await create('Mika');
    const handler=require('../api/'+(game==='reckoning'?'game':game));
    const enter=async(user,code)=>(await call(handler,{action:code?'join':'create',name:'Player',code,requestId:randomUUID()},{},{cookie:user.cookie})).j;
    const a=await enter(left),b=await enter(right,a.code);
    const seat={game,room:a.code,pid:a.meId,tok:a.tok}, other={game,room:a.code,pid:b.meId,tok:b.tok};
    assert.deepEqual((await left.action('trainStatus',null,{...seat,target:b.meId})).j,{state:'none',profile:{joined:null,stats:{}}});
    assert.equal((await left.action('presence',null,seat)).s,200);
    assert.deepEqual((await left.action('list')).j.recent,[]);
    assert.equal((await right.action('presence',null,seat)).s,403);
    const room=await require('../lib/room-switch').readRoom(game,a.code);
    room.phase=({reckoning:'dealt','last-train':'night',vault:'run'})[game];
    if(redis)await kv.set((game==='reckoning'?'':game+':')+'room:'+a.code,room);
    await left.action('presence',null,seat);
    await right.action('presence',null,other);
    const recent=(await left.action('list')).j.recent;
    assert.equal(recent.length,1);
    assert.equal(recent[0].game,game);
    for(const value of [right.id,right.code,b.tok,b.meId])assert.ok(!JSON.stringify(recent).includes(value));
    const ref=recent[0].ref;
    assert.equal((await right.action('recentRequest',null,{ref})).s,409);
    const sent=await left.action('recentRequest',null,{ref});
    assert.equal(sent.j.people[0].online,false);
    assert.equal(sent.j.people[0].game,undefined);
    const result=await right.action('trainAccept',null,{...other,target:a.meId});
    assert.deepEqual(result.j,{state:'friend'});
    const list=(await left.action('list')).j;
    assert.equal(list.people[0].game,game);
    assert.equal(list.people[0].online,true);
    assert.equal(list.recent.length,0);
    await left.action('remove',right.code);
    await kv.update('recent:'+left.id,d=>{d.rows[0].at=1;return d;});
    assert.equal((await left.action('recentRequest',null,{ref})).s,409);
    await P.deleteAccount(right.id);
    assert.equal(await kv.get('presence:'+right.id),null);
    assert.equal(await kv.get('recent:'+right.id),null);
  }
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
