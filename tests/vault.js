const assert=require('node:assert/strict');
const {advance,change}=require('../lib/vault');
const {floor,predict}=require('../public/vault/map');
const {call}=require('./helpers');
const api=require('../api/vault');
function room(n,team=false){
  const r={players:Array.from({length:n},(_,i)=>({id:String(i)})),hostId:'0',phase:'lobby'};
  change(r,r.players[0],{action:'start',team},10000);
  return r;
}
// Uneven server ticks and late responses must not rewind a held stick.
// Partial deflection travels at the same speed on the device and server.
{
  const game=room(1),me=game.players[0],start=game.start;
  const path=[{at:start,x:0,z:.25}];
  let last=me.z;
  for(const [tick,delay] of [[0,180],[210,325],[580,80],[700,210]]){
    advance(game,{0:{path,at:start}},start+tick);
    const predicted=predict(me,path,game.tick,start+tick+delay,false);
    assert.ok(predicted.z>=last);
    assert.ok(Math.abs(predicted.z-(2.6+4.65*(tick+delay)/1000))<1e-6);
    last=predicted.z;
  }
  advance(game,{0:{path,at:start}},start+1000);
  assert.ok(me.dz>0,'held stick survived the delayed refresh');
  advance(game,{0:{path,at:start}},start+1300);
  assert.equal(me.dz,0,'disconnected stick stops');
}
{
  const game=room(1),me=game.players[0],start=game.start;
  const path=[{at:start,x:0,z:-1},{at:start+200,x:.4,z:0},{at:start+360,x:0,z:0}];
  const expected=predict(me,path,start,start+600,false);
  const carrying=predict(me,path,start,start+600,true);
  assert.ok(Math.abs(carrying.x-.16*3.05)<1e-6);
  advance(game,{0:{path,at:start+600}},start+600);
  assert.ok(Math.hypot(me.x-expected.x,me.z-expected.z)<1e-6);
  assert.equal(me.dx,0);
}
assert.throws(()=>room(3,true),/even/);
assert.throws(()=>room(1,true),/even/);
assert.deepEqual(room(12,true).players.map(p=>p.side),[0,1,0,1,0,1,0,1,0,1,0,1]);
const r=room(4,true);
const [a,b,c]=r.players;
const input=(p,seq,op,x=0,z=0)=>({[p.id]:{seq,op,x,z,at:r.tick}});
const tick=(inputs,dt=100)=>advance(r,inputs,r.tick+dt);
Object.assign(a,{x:11,z:-.5});Object.assign(c,{x:11,z:.5});
tick({...input(a,1,'grab'),...input(c,1,'grab')});
assert.equal(r.chests[0].ids.length,2);
for(let j=0;j<37;j++)tick({...input(a,1,'grab',-1),...input(c,1,'grab',-1)});
assert.ok(a.score>=120&&c.score>=120);
assert.equal(r.chests[0].ids.length,0);
Object.assign(a,{x:4,z:0});Object.assign(b,{x:4.5,z:0,bag:50});
tick(input(a,2,'punch'));
assert.equal(b.bag,0);assert.ok(b.x>4.5);assert.ok(a.bag>=50);
Object.assign(a,{x:3,z:3,bag:30});tick(input(a,3,'jump'));assert.ok(a.y>0);
assert.equal(floor({x:6,z:0},30000),-5);
assert.equal(floor({x:6,z:0},80000),0);
advance(r,{},r.end);assert.equal(r.phase,'results');
const solo=room(1),p=solo.players[0];
Object.assign(p,{x:0,z:0,bag:360});advance(solo,{0:{seq:1,op:'exit',x:0,z:0,at:solo.start}},solo.start+100);
assert.equal(solo.phase,'results');assert.equal(p.score,400);
(async()=>{
  const one=(await call(api,{action:'create',name:'Solo'})).j;
  const auth={pid:one.meId,tok:one.tok,code:one.code};
  const {start}=(await call(api,{...auth,action:'start'})).j;
  const realNow=Date.now;
  try{
    Date.now=()=>start+400;
    const input={x:0,z:1,op:'',seq:1,path:[{at:start,x:0,z:1}]};
    const state={...auth,action:'state',start};
    assert.equal((await call(api,{...state,input:{...input,path:[null]}})).s,400);
    const snap=(await call(api,{...state,input})).j;
    assert.equal(snap.tick,start+400);
    Date.now=()=>start+650;
    const next=(await call(api,state)).j;
    assert.ok(Math.abs(next.players[0].z-(2.6+.65*4.65))<1e-6);
    assert.ok(!next.lastMove);
  }finally{Date.now=realNow}
  const create=await call(api,{action:'create',name:'Sky'});
  const {code,meId:pid,tok}=create.j;
  const guest=(await call(api,{action:'join',code,name:'Riley'})).j;
  assert.equal(guest.players.length,2);
  assert.ok(!JSON.stringify(guest).includes(tok)&&!guest.players[0].tkh);
  assert.equal((await call(api,{action:'start',code,pid:guest.meId,tok:guest.tok})).s,403);
  assert.equal((await call(api,{action:'state',code,pid,tok:'bad'})).s,403);
  assert.equal((await call(api,{action:'start',team:true,code,pid,tok})).j.team,true);
  assert.equal((await call(api,{action:'join',code,name:'Late'})).s,409);
  console.log('Vault Rush banking, team balance, two-player carry, punches, jumping, exits and seat isolation passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
