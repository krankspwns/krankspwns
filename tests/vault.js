const assert=require('node:assert/strict');
const {advance,change}=require('../lib/vault');
const {floor}=require('../public/vault/map');
const {createPrediction}=require('../public/vault/simulation');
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
  const predict=createPrediction();
  let last=me.z;
  for(const [tick,delay] of [[0,180],[210,325],[580,80],[700,210]]){
    advance(game,{0:{path,at:start}},start+tick);
    const predicted=predict({...game,meId:me.id},path,[],start+tick+delay).players[0];
    assert.ok(predicted.z>=last);
    assert.ok(Math.abs(predicted.z-(2.6+4.65*Math.floor((tick+delay)/20)/50))<1e-6);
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
  const expected=createPrediction()({...game,meId:me.id},path,[],start+600).players[0];
  assert.ok(Math.abs(expected.x-.16*4.65)<1e-6);
  assert.equal(me.x,0,'prediction must not mutate confirmed state');
  advance(game,{0:{path,at:start+600}},start+600);
  assert.ok(Math.hypot(me.x-expected.x,me.z-expected.z)<1e-6);
  assert.equal(me.dx,0);
}
// Cross a collapsed bridge with a delayed jump and punch. Different
// frame cadences, repeated actions and network batches must agree.
{
  const game=room(2),me=game.players[0],predict=createPrediction();
  game.tick=game.end-30000;
  const t=game.tick;
  Object.assign(me,{x:4.2,z:0});
  const path=[{at:t,x:1,z:0},{at:t+800,x:0,z:0}];
  const actions=[{at:t+100,seq:1,op:'jump'},{at:t+140,seq:2,op:'punch'}];
  const snapshot={...game,meId:me.id};
  for(const time of [17,45,130,205,302,499,620,705,865])predict(snapshot,path,actions,t+time);
  const expected=predict(snapshot,path,actions,t+900).players[0];
  assert.equal(expected.swing,t+140);
  assert.equal(expected.fall,undefined);
  assert.ok(expected.x>7.1);
  for(const time of [256,470,900])advance(game,{0:{actions,path,at:t+time}},t+time);
  assert.deepEqual(me,expected);
  assert.equal(me.y,0);
}
assert.throws(()=>room(3,true),/even/);
assert.throws(()=>room(1,true),/even/);
assert.deepEqual(room(12,true).players.map(p=>p.side),[0,1,0,1,0,1,0,1,0,1,0,1]);
const r=room(4,true);r.end=r.start+300000;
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
assert.equal(b.bag,25,'a quick punch spills half');assert.ok(b.x>4.5);
assert.equal(r.loot.filter(g=>g.loose).reduce((n,g)=>n+g.value,0),25);
Object.assign(a,{swing:0,charge:r.tick-600});Object.assign(b,{x:a.x+1,z:a.z,y:0,stun:0,bag:50,crown:150});
tick(input(a,20,'smash'));
assert.equal(b.bag+b.crown,0,'a charged smash spills everything');
assert.ok(r.loot.some(g=>g.crown&&g.value===150));
Object.assign(a,{x:3,z:3,bag:30});tick(input(a,21,'jump'));assert.ok(a.y>0);
assert.equal(floor({x:6,z:0},30000),-5);
assert.equal(floor({x:6,z:0},80000),0);
advance(r,{},r.end);assert.equal(r.phase,'results');
// Banking takes a moment and rewards a full sack. A shove interrupts it.
{
  const game=room(2),[me,foe]=game.players;
  const go=(ms,inputs={})=>{for(const end=game.tick+ms;game.tick<end;)advance(game,inputs,game.tick+100)};
  Object.assign(me,{x:0,z:0,bag:100});Object.assign(foe,{x:1.2,z:0});
  go(1400);assert.equal(me.score,0);
  go(200,{1:{seq:1,op:'punch',x:0,z:0,at:game.tick}});
  assert.ok(me.score===0&&me.bag===50&&me.hit);
  Object.assign(me,{x:0,z:0,y:0,vy:0,bag:200,stun:0,pour:0});Object.assign(foe,{x:11,z:0});
  go(1700);assert.equal(me.score,300);
  // A bubble takes the hit. Dropping off an edge costs half, never the bank.
  Object.assign(me,{x:4,z:3.9,y:-2.1,vy:-9,bag:80,saved:game.tick});
  go(100);assert.ok(me.bag===40&&me.score===300&&me.fall&&me.st.falls===1);
  const {createPrediction}=require('../public/vault/simulation');
  const guess=createPrediction()({...game,meId:'0'},[{at:game.tick,x:0,z:0}],[],game.tick+400);
  advance(game,{},game.tick+400);
  assert.deepEqual(guess.players[0],me);
}
// The Guardian wakes, telegraphs its slam, and can be dazed for the crown.
{
  const {WAKE}=require('../public/vault/map');
  const game=room(1),me=game.players[0];
  game.tick=game.end-WAKE;
  Object.assign(me,{x:3,z:0,bag:200});
  let warned=0;
  for(let i=0;i<120&&!me.hit;i++){
    advance(game,{},game.tick+100);
    Object.assign(me,{pour:0,bag:me.hit?me.bag:200});
    if(game.world.guard.mode==='wind')warned+=100;
  }
  assert.ok(me.hit&&warned>=800,'a readable wind-up comes before the hit');
  assert.ok(me.bag<=100);
  const g=game.world.guard;
  for(let k=0;k<3;k++){
    Object.assign(me,{x:g.x+1.4,z:g.z,y:0,vy:0,stun:0,swing:0,hang:0,charge:game.tick-600});g.mode='rest';g.until=game.tick+5000;
    advance(game,{0:{seq:900+k,op:'smash',x:0,z:0,at:game.tick}},game.tick+40);
  }
  assert.equal(g.mode,'daze');
  assert.ok(g.crown===0&&game.loot.some(l=>l.royal&&l.value===300));
}
// The airship banks everything aboard and never seats anyone twice.
{
  const {docks,DOCK}=require('../public/vault/map');
  const game=room(1),me=game.players[0];
  Object.assign(me,docks[game.world.dock],{bag:80});
  advance(game,{},game.tick+100);assert.ok(!me.out);
  game.tick=game.end-DOCK;me.bag=80;delete me.crown;
  game.loot=[];
  advance(game,{},game.tick+100);
  assert.equal(game.phase,'results');assert.equal(me.score,280);assert.equal(me.rank,1);
}
// A phone never invents a bot's punch between server updates.
{
  const {createPrediction}=require('../public/vault/simulation');
  const game=room(2),[me,foe]=game.players;
  Object.assign(foe,{bot:true,x:.8,z:0});Object.assign(me,{x:0,z:0,bag:90});
  for(let k=0;k<40;k++){
    const guess=createPrediction()({...game,meId:'0'},[{at:game.tick,x:0,z:0}],[],game.tick+600);
    assert.ok(!guess.players[0].hit);
    game.tick+=200;
  }
}
// Every item, every trick and every bot seat stays sound for a full match.
for(const size of [3,12]){
  const r={players:[{id:'h',name:'Host',bot:true}],hostId:'h',phase:'lobby'};
  for(let i=1;i<size;i++)change(r,r.players[0],{action:'bot'},10000);
  assert.equal(new Set(r.players.map(p=>p.id)).size,size);
  change(r,r.players[0],{action:'start'},10000);
  assert.deepEqual([...r.tricks].sort(),[0,1,2,3]);
  for(let now=r.start;now<=r.end+100;now+=200){
    advance(r,{},now);
    for(const p of r.players)assert.ok([p.x,p.y,p.z,p.score].every(Number.isFinite)&&p.bag>=0&&Math.hypot(p.x,p.z)<60);
    for(const g of r.loot)assert.ok(g.value>0);
  }
  assert.equal(r.phase,'results');
  assert.ok(r.players.some(p=>p.score>200));
}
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
    assert.ok(Math.abs(next.players[0].z-(2.6+.64*4.65))<1e-6);
    assert.ok(!next.lastMove);
  }finally{Date.now=realNow}
  const create=await call(api,{action:'create',name:'Sky'});
  const {code,meId:pid,tok}=create.j;
  const guest=(await call(api,{action:'join',code,name:'Riley'})).j;
  assert.equal(guest.players.length,2);
  assert.ok(!JSON.stringify(guest).includes(tok)&&!guest.players[0].tkh);
  assert.equal((await call(api,{action:'start',code,pid:guest.meId,tok:guest.tok})).s,403);
  assert.equal((await call(api,{action:'state',code,pid,tok:'bad'})).s,403);
  const run=(await call(api,{action:'start',team:true,code,pid,tok})).j;
  assert.equal(run.team,true);
  // A second player's faster poll must not erase a turn in transit.
  const t=run.start;
  try{
    const state={action:'state',code,pid,tok,start:t};
    const peer={...state,pid:guest.meId,tok:guest.tok};
    const path=[{at:t,x:0,z:-1}];
    const input={x:0,z:-1,seq:1,op:'',actions:[],path};
    Date.now=()=>t+240;
    await call(api,{...state,input});
    Date.now=()=>t+420;
    const early=(await call(api,peer)).j;
    assert.ok(early.tick<=t+260);
    path.push({at:t+260,x:1,z:0},{at:t+340,x:0,z:0});
    Date.now=()=>t+430;
    input.actions=[{at:t+300,op:'jump',seq:1},{at:t+340,op:'punch',seq:2}];
    await call(api,{...state,input});
    Date.now=()=>t+640;
    const hero=(await call(api,peer)).j.players[0];
    assert.ok(Math.abs(hero.x-.08*4.65)<1e-6);
    assert.ok(Math.abs(hero.z-(2.6-.26*4.65))<1e-6);
    assert.ok(hero.y>0&&hero.swing===t+340);
    assert.equal(hero.seq,2);
    assert.equal((await call(api,{...state,input:{...input,actions:[null]}})).s,400);
  }finally{Date.now=realNow}
  assert.equal((await call(api,{action:'join',code,name:'Late'})).s,409);
  console.log('Vault Rush banking, team balance, two-player carry, punches, Guardian, airship and seat isolation passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

// All eight approaches are connected, including when the inner bridges split.
{
  const {routes,gardens,jackpot}=require('../public/vault/map');
  assert.equal(routes.length,8);
  for(const path of routes){
    for(let d=0;d<path.length;d+=.1)assert.ok(floor(path.at(d),15000,[0,1,2,0])>=0);
    const game=room(1),hero=game.players[0];
    Object.assign(hero,path.pad);
    advance(game,{0:{x:path.dx,z:path.dz,at:game.start}},game.start+200);
    assert.ok(hero.boost>game.tick&&Math.hypot(hero.dx,hero.dz)>7);
  }
  for(let i=0;i<3;i++){
    const game=room(1),hero=game.players[0];
    game.tick+=i*30000;
    assert.equal(jackpot(game.start,game.tick),i);
    Object.assign(hero,gardens[i]);
    advance(game,{},game.tick+100);
    assert.equal(hero.crown,150);
    Object.assign(hero,{x:0,z:0});
    for(let k=0;k<17;k++)advance(game,{},game.tick+100);
    assert.equal(hero.score,188);
  }
}
