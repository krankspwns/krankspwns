const assert=require('node:assert/strict');
const {call,startRedis}=require('./helpers');
async function run(){
  const redis=process.argv.includes('--redis') && await startRedis();
  try {
    if(redis){
      process.env.UPSTASH_REDIS_REST_URL=redis.url;
      process.env.UPSTASH_REDIS_REST_TOKEN='local';
    }
    for(const game of ['game','last-train']){
      const handler=require('../api/'+game);
      const post=(action,extra={})=>call(handler,{action,requestId:crypto.randomUUID(),...extra});
      const list=async()=>{const result=await call(handler,null,{rooms:'1'});assert.equal(result.s,200);return result.j.rooms;};
      assert.deepEqual(await list(),[]);
      assert.equal((await post('create',{name:'Bob',privateRoom:true})).s,400);
      for(const password of ['123','12345678901','    '])
        assert.equal((await post('create',{name:'Bob',privateRoom:true,password})).s,400);
      const password=game==='game'?'1234':'1234567890';
      const {j:host,s}=await post('create',{name:'Bob',privateRoom:true,password,avatar:'unicorn'});
      assert.equal(s,200);
      const code=host.code;
      assert(!JSON.stringify(host).includes(password));
      assert.equal(host.lock,undefined);
      const {j:open}=await post('create',{name:'Pat',avatar:'samurai'});
      if(game==='last-train'){
        assert.equal(host.players[0].look.av,'unicorn');
        assert.ok(require('../lib/catalog').AVATARS.includes(open.players[0].look.av));
      }
      const summary=(state,count,locked)=>{
        const p=state.players.find(p=>p.id===state.hostId);
        return {code:state.code,count,locked,host:{name:p.name,av:p.look?.av || p.avatar,acc:p.look?.acc || p.acc || ''}};
      };
      assert.deepEqual(await list(),[summary(open,1,false),summary(host,1,true)]);
      for(const guess of [undefined,'incorrect'])assert.equal((await post('join',{code,name:'Rider',password:guess})).s,403);
      assert.equal((await post('join',{code,name:'Rider',password,quick:true})).s,409);
      const rider=await post('join',{code,name:'Rider',password,avatar:'penguin'});
      if(game==='last-train')assert.equal(rider.j.players.find(p=>p.id===rider.j.meId).look.av,'penguin');
      assert.equal(rider.s,200);
      assert.equal((await post('advertise',{code,pid:rider.j.meId,tok:rider.j.tok})).s,403);
      assert.equal((await post('advertise',{code,pid:host.meId,tok:host.tok})).s,200);
      assert.deepEqual((await list())[0],summary(host,2,true));
      const prefix=game==='game'?'':'last-train:';
      const memory=game==='game'?globalThis.__rooms:globalThis.__lastTrainRooms;
      const key=prefix+'room:'+code;
      const room=redis?JSON.parse(await redis.client.get(key)):memory.get(code);
      assert(room.lock.digest && !JSON.stringify(room).includes(password));
      // Signed-in cosmetics are public. The account reference must stay private.
      room.acct={[host.meId]:'private-account'};
      if(game==='game')Object.assign(room.players[0],{avatar:'samurai',acc:'icecrown'});
      else room.looks={[host.meId]:{av:'samurai',acc:'icecrown'}};
      if(redis)await redis.client.set(key,JSON.stringify(room));
      assert.deepEqual((await list())[0],{code,count:2,locked:true,host:{name:'Bob',av:'samurai',acc:'icecrown'}});
      room.phase=game==='game'?'dealt':'night';
      if(redis)await redis.client.set(key,JSON.stringify(room));
      assert.deepEqual(await list(),[summary(open,1,false)]);
      assert.equal((await post('join',{code,name:'Late',fromList:true,password})).s,409);
      const seat=name=>post('join',{name,code:open.code,quick:true,fromList:true});
      for(let i=1;i<11;i++)assert.equal((await seat('Guest'+i)).s,200);
      const compete=['One','Two'].map(name=>({name,code:open.code,quick:true,fromList:true,requestId:crypto.randomUUID()}));
      const results=await Promise.all(compete.map(body=>post('join',body)));
      const winner=results.findIndex(r=>r.s===200);
      assert.equal((await post('join',compete[winner])).j.tok,results[winner].j.tok);
      assert.deepEqual(results.map(r=>r.s).sort(),[200,409]);
      assert.deepEqual(await list(),[]);
    }
    console.log('Room listings, locks, live counts, late joins and competing final seats passed',redis?'Redis':'memory');
  } finally {if(redis)await redis.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
