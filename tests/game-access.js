const assert = require('node:assert/strict');
const {call} = require('./helpers');
const P = require('../lib/platform');
const kv = require('../lib/kv');
const {randomUUID} = require('node:crypto');
const privateGames = ['bridge','hot-joker','grand-heist','grand-con','joker-bomb','museum-hide'];
(async()=>{
  const user = {...require('../lib/catalog').emptyWallet(100),id:randomUUID(),nick:'Tester',gameMaster:true};
  await kv.set('acct:'+user.id,user);
  const cookie = 'kp_session='+await P.createSession(user);
  const body = {action:'create',name:'Tester',gameMaster:true,requestId:randomUUID()};
  const original = P.isGameMaster;
  for(const game of privateGames){
    const api = require('../api/'+game);
    for(const headers of [{},{cookie}]){
      assert.equal((await call(api,body,{},headers)).s,403);
      assert.equal((await call(api,null,{rooms:1},headers)).s,403);
    }
    try {
      P.isGameMaster=id=>id===user.id;
      assert.equal((await call(api,body,{},{})).s,403);
      assert.equal((await call(api,body,{},{cookie})).s,200);
    } finally {P.isGameMaster=original;}
  }
  const api = require('../api/game');
  const host=(await call(api,{...body,requestId:randomUUID()})).j;
  const result=await call(api,{action:'switchGame',pid:host.meId,code:host.code,tok:host.tok,requestId:randomUUID(),version:host.version,game:'bridge'});
  assert.equal(result.s,403);
  assert.match(result.j.error,/private/);
  console.log('Private game sessions and party switch access passed');
})().catch(err=>{console.error(err);process.exitCode=1});
