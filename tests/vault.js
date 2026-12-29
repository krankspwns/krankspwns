require('./vault-http-fixture');
const assert=require('node:assert/strict');
const {advance,change}=require('../lib/vault');
const {createPrediction}=require('../public/vault/simulation');
const {call}=require('./helpers');
const api=require('../api/vault');
function room(n,team=false){
  const r={players:Array.from({length:n},(_,i)=>({id:String(i)})),hostId:'0',phase:'lobby'};
  change(r,r.players[0],{action:'start',team},10000);
  return r;
}
const previousTick=require('../public/vault/simulation').createSimulation(require('../public/vault/map').createVaultMap(false,36)).advance;
// New rooms use damage-gated altars. Test the actual final punch and the
// owner's lockout independently from the old two-second aura challenges.
for(const type of [2,3]){
  const map=require('../public/vault/map'),g=room(3),[a,b]=g.players;
  g.world.pads=[];g.loot=[];g.tricks=[0,1,2,3];
  const stand=p=>Object.assign(p,map.seals[type],{y:map.floor(map.seals[type]),angle:0});
  stand(a);
  for(let j=0;j<4;j++)advance(g,{},g.tick+1000);
  const s=g.world.sites[type];
  assert.equal(s.hp,300);assert.ok(!a.aura&&!g.world.guards);
  const punch=p=>advance(g,{[p.id]:{at:g.tick,seq:(p.seq||0)+1,op:'punch',face:0}},g.tick+600);
  for(let j=0;j<11;j++)punch(a);
  assert.equal(s.hp,25);assert.ok(!a.aura);
  Object.assign(a,{x:0,z:6});stand(b);punch(b);
  assert.equal(s.hp,0);assert.ok(!b.aura&&!a.aura);
  const boss=g.world.guards[3-type];
  assert.equal(boss.owner,b.id);assert.equal(boss.hp,600);
  assert.equal(boss.until-boss.at,3000);
  g.world.sealReady[type]=0;advance(g,{},g.tick+20);assert.equal(s.hp,0);
  Object.assign(boss,{mode:'dead',hp:0});punch(b);assert.equal(s.hp,300);
  stand(a);Object.assign(b,{x:0,z:6});punch(a);assert.equal(s.hp,275);
}
// A net can close on a large target without a runner nearby.
for(const kind of ['astral','verdant','golden','obsidian']){
  const {NET}=require('../public/vault/simulation');
  const g=room(2),[a,b]=g.players,w=g.world;
  g.loot=[];g.chests=[];w.pads=[];w.crates=[];
  Object.assign(a,{x:-4,z:9,item:'net',ammo:1});
  const robot=kind==='astral'||kind==='verdant';
  Object.assign(b,{x:6,z:6});
  const target=robot?Object.assign(b,{robot:kind,hull:300,robotUntil:g.tick+15000}):
    {kind,hp:600,mode:'rest',until:g.tick+9000,angle:0,at:g.tick};
  Object.assign(target,{x:-4,z:3});
  if(!robot)w.guards=[target];
  advance(g,{0:{at:g.tick,op:'grab',seq:1,face:Math.PI}},g.tick+490);
  const n=w.nets[0];
  assert.deepEqual(n.ids,[robot?b.id:'guardian:'+kind]);
  assert.equal(target.netUntil,n.caught+3000);
  target.x+=4;
  advance(g,{},g.tick+40);
  assert.ok(Math.hypot(target.x-n.x,target.z-n.z)<=NET.radius+.001);
  while(g.tick<n.until)advance(g,{},Math.min(g.tick+500,n.until));
  assert.ok(!target.netUntil);
}
for(const type of [0,1]){
  const map=require('../public/vault/map'),g=room(2),[a,b]=g.players;
  g.world.pads=[];g.loot=[];g.tricks=[0,1,2,3];
  const at=map.seals[type],y=map.floor(at);
  Object.assign(a,at,{y,item:'bomb',ammo:2,spare:'spear',spareAmmo:7});
  const use=(p,op)=>advance(g,{[p.id]:{at:g.tick,seq:(p.seq||0)+1,op}},g.tick+40);
  for(let j=0;j<3;j++)advance(g,{},g.tick+1000);
  const s=g.world.sites[type];assert.ok(!s.owner&&!a.aura);
  advance(g,{},g.tick+20);assert.equal(s.hp,300);
  for(let i=0;i<12;i++){
    use(a,'punch');advance(g,{},g.tick+550);
  }
  assert.equal(s.hp,0);assert.equal(s.owner,undefined);assert.equal(a.boarded,s.broken);
  Object.assign(b,at,{y,z:at.z+1.6});use(b,'grab');assert.ok(!b.robot);
  assert.equal(a.robot,type?'astral':'verdant');
  assert.equal(a.hull,300);
  assert.equal(a.robotUntil,undefined);assert.equal(s.pilot,a.id);
  Object.assign(b,{angle:Math.PI});
  const start={x:a.x,z:a.z};
  use(b,'punch');use(a,'slide');use(a,'grab');
  advance(g,{[a.id]:{at:g.tick,x:1,z:1,op:'punch',seq:a.seq+1}},g.tick+500);
  assert.equal(a.hull,300);assert.equal(a.hp,100);assert.ok(!a.pulse);
  assert.equal(a.x,start.x);assert.equal(a.z,start.z);
  while(g.tick<a.assembleUntil)advance(g,{},Math.min(g.tick+900,a.assembleUntil));
  use(a,'swap');use(a,'grab');
  assert.equal(a.robotReady-a.pulse,3000);
  assert.equal(b.hp,type?75:65);assert.equal(Math.sign(b.dz),type?-1:1);
  use(a,'grab');assert.equal(b.hp,type?75:65);
  assert.deepEqual([a.item,a.ammo,a.spare,a.spareAmmo],['bomb',2,'spear',7]);
  assert.equal(g.world.shots.length,0);assert.ok(!a.aura);
  g.tick=a.assembleUntil+60000;
  advance(g,{},g.tick+40);
  assert.equal(a.robot,type?'astral':'verdant');
  assert.equal(s.hp,0);assert.equal(s.pilot,a.id);
  if(type)use(a,'slide');
  else{
    a.hull=1;
    Object.assign(b,{x:a.x,z:a.z-1.5,y:a.y,angle:0,swing:0,dx:0,dz:0});
    use(b,'punch');advance(g,{},g.tick+160);
    assert.equal(a.hp,100);
  }
  advance(g,{},g.tick+40);
  assert.ok(!a.robot);assert.equal(s.pilot,undefined);assert.equal(s.hp,300);
}
// Both directional skills pierce the first target, ignore allies and have independent cooldowns.
for(const robot of ['verdant','astral']){
  const g=room(4),[a,b,c,d]=g.players;g.world.pads=[];g.chests=[];
  g.players.forEach((p,i)=>Object.assign(p,{x:0,z:3+i*2,y:0,angle:0,side:i===2?0:i}));
  Object.assign(a,{robot,hull:300,robotUntil:g.tick+30000,item:'bomb',ammo:2});
  const fire=seq=>advance(g,{0:{seq,at:g.tick,op:'replace',face:0}},g.tick+450);
  fire(1);
  assert.equal(b.hp,robot==='astral'?50:60);assert.equal(d.hp,b.hp);assert.equal(c.hp,100);
  if(robot==='verdant')assert.ok(b.stun>g.tick);
  const ready=a.techReady;fire(2);assert.equal(a.techReady,ready);
  assert.ok(!a.robotReady);assert.equal(a.ammo,2);
}
// A robot strike uses its own damage even with a weapon stowed.
for(const robot of ['verdant','astral']){
  const g=room(2),[a,b]=g.players;
  Object.assign(a,{x:0,z:4,y:0,robot,hull:300,robotUntil:g.tick+30000,item:'hammer',ammo:3});
  Object.assign(b,{x:0,z:5,y:0});
  advance(g,{0:{seq:1,at:g.tick,op:'punch',face:0}},g.tick+180);
  assert.equal(b.hp,70);assert.equal(a.ammo,3);
}
// Measure travel after friction, including the landing, rather than just
// checking the initial velocity on the contact tick.
for(const robot of ['verdant','astral'])for(const op of ['punch','replace','grab']){
  const g=room(2),[a,b]=g.players;
  g.world.pads=[];g.chests=[];g.loot=[];g.tricks=[0,1,2,3];
  const z=op==='punch'?-2.35:op==='grab'&&robot==='verdant'?-1:1;
  Object.assign(a,{x:0,z:-4,y:0,robot,hull:300,robotUntil:g.tick+30000});
  Object.assign(b,{x:0,z,y:0});
  const at=g.tick;
  let peak=0;
  for(let t=20;t<=1500;t+=20){
    advance(g,{0:{at,seq:1,op,face:0}},at+t);
    peak=Math.max(peak,b.y);
  }
  const travel=b.z-z;
  if(op==='grab')assert.ok(robot==='astral'?travel< -2:travel>6);
  else{
    assert.ok(travel>2.8&&travel<6,robot+' '+op+' travelled '+travel);
    assert.ok(peak>.35);
  }
}
// Hull damage never spills into the pilot or awards a player KO.
{
  const g=room(2),[a,b]=g.players;
  Object.assign(a,{x:0,z:5,y:0,hp:67,robot:'astral',robotUntil:g.tick+30000,hull:300});
  const hit=seq=>{
    Object.assign(b,{x:0,z:4,y:0,angle:0,swing:0});
    Object.assign(a,{x:0,z:5,y:0,dx:0,dz:0,vy:0});
    advance(g,{1:{at:g.tick,op:'punch',seq,face:0}},g.tick+180);
  };
  hit(1);assert.ok(a.hull<300);assert.equal(a.hp,67);
  a.hull=2;hit(2);assert.ok(!a.robot);assert.equal(a.hp,67);assert.equal(a.taken,2);assert.ok(!a.ko);
}
// Cable anchors use the sight line and follow a moving player. Misses are free.
{
  const {grove,gardens,distance}=require('../public/vault/map');
  const fire=(pitch,x=0,z=0,face=Math.PI/2,target={x:-4,z:4})=>{
    const g=room(2),[p,q]=g.players;
    g.world.pads=[];g.tricks=[0,1,2,3];g.chests=[];
    Object.assign(p,{x,z,item:'hook',ammo:2,y:0});Object.assign(q,target);
    advance(g,{0:{seq:1,op:'grab',face,pitch,at:g.tick}},g.tick+20);
    return {g,p,q};
  };
  const miss=fire(.6).p;assert.ok(!miss.hook);assert.equal(miss.ammo,2);
  const low=fire(-.55).p;assert.ok(low.hook.x<3&&low.hook.x>2);
  const wall=fire(0,20,0).p;assert.ok(wall.hook.x>25);
  const t=grove[0].find(o=>o.tree),a=Math.atan2(t.x-gardens[0].x,t.z-gardens[0].z);
  const tree=fire(.12,t.x-5*Math.sin(a),t.z-5*Math.cos(a),a).p;
  assert.ok(tree.hook.y>1.8&&distance(tree.hook,t)<1);
  const {g,p,q}=fire(0,0,0,Math.PI/2,{x:10,z:0});
  assert.equal(p.hook.id,q.id);assert.equal(p.ammo,1);
  const initial=p.dx;
  q.z=2;advance(g,{},g.tick+120);
  assert.ok(p.dx>initial&&p.dz>0&&Math.abs(p.hook.z-2)<.001);
  advance(g,{},g.tick+900);
  assert.ok(!p.hook&&distance(p,q)<2);
}
// The first arrival earns a friendly Guardian. No repeat owners or fourth spawn.
for(const type of [3,2]){
  const {seals,floor}=require('../public/vault/map');
  const g=room(4,true),[a,b,c,d]=g.players,w=g.world;
  g.tricks=[0,1,2,3];w.pads=[];g.loot=[];
  const tick=ms=>{const end=g.tick+Math.ceil(ms/20)*20;while(g.tick<end)previousTick(g,{},Math.min(end,g.tick+1000))};
  const claim=p=>{
    if(w.sealReady)w.sealReady[type]=0;
    Object.assign(p,seals[type],{y:floor(seals[type]),dx:0,dz:0,vy:0});
    tick(2020);Object.assign(p,{x:0,z:6,y:0});
    return w.guards[3-type];
  };
  const boss=claim(a);assert.equal(boss.hp,600);assert.equal(boss.owner,a.id);
  const ally=g.players.find(p=>p!==a&&p.side===a.side);
  const rival=g.players.find(p=>p.side!==a.side);
  Object.assign(ally,{x:boss.x+1,z:0});
  Object.assign(rival,{x:boss.x,z:2,hp:1,hit:g.tick+4000});
  tick(2600);assert.equal(boss.target,rival.id);
  assert.equal(boss.until-boss.at,Math.round(require('../public/vault/simulation').casts[boss.skill].wind/1.2));
  const before=a.score;
  tick(boss.until-g.tick+20);assert.equal(a.score-before,150);assert.equal(ally.hp,100);
  assert.equal(rival.hp,0);tick(3000);
  const defeat=o=>Object.assign(o,{hp:0,mode:'dead',target:''});
  defeat(boss);assert.equal(claim(a).mode,'dead');
  const next=claim(b);assert.equal(next.hp,750);defeat(next);
  const last=claim(c);assert.equal(last.hp,900);defeat(last);
  assert.equal(claim(d).mode,'dead');assert.deepEqual(w.summoners[3-type],[a.id,b.id,c.id]);
}
// Opposing sides block the prize. One claim banks gold and leaves six shared drops.
{
  const {gardens,floor}=require('../public/vault/map');
  const g=room(2),[p,q]=g.players;
  g.tricks=[1,0,2,3];
  for(const a of [p,q])Object.assign(a,gardens[0],{y:floor(gardens[0])});
  previousTick(g,{},g.tick+40);
  assert.ok(g.world.contested);assert.equal(p.score+q.score,0);
  Object.assign(q,{x:0,z:0});
  previousTick(g,{},g.tick+40);
  assert.equal(g.world.claimed,p.id);assert.equal(p.score,250);
  assert.equal(g.loot.filter(l=>l.loose).length,6);
  assert.equal(p.aura,undefined);
  Object.assign(p,require('../public/vault/map').seals[0],{y:0});
  for(const ms of [1000,1000,40])previousTick(g,{},g.tick+ms);
  assert.equal(p.aura.kind,1);
  assert.equal(g.world.sealReady[0],p.aura.until);
  g.loot.push({x:p.x,z:p.z,value:10,loose:true});
  previousTick(g,{},g.tick+40);
  assert.equal(p.bag,15);assert.equal(p.score,250);
  Object.assign(p,{x:0,z:5,y:0}); // Leave the prize before its next rotation.
  g.tick=p.aura.until;
  g.loot.push({x:p.x,z:p.z,value:10,loose:true});
  previousTick(g,{},g.tick+40);assert.equal(p.bag,25);
  previousTick(g,{},g.tick+40);
  assert.equal(g.world.goldSlot,1);assert.equal(g.world.claimed,null);
}
{
  const {launchers}=require('../public/vault/map');
  for(const pad of launchers){
    const g=room(1),p=g.players[0];
    Object.assign(p,pad,{bag:200});
    advance(g,{0:{op:'jump',at:g.tick,seq:1}},g.tick+760);
    assert.ok(p.returnTrip&&p.y>7.2);
    advance(g,{},g.tick+880);
    assert.ok(!p.returnTrip&&Math.abs(Math.hypot(p.x,p.z)-3.5)<.1);
    assert.equal(p.bag,200);assert.equal(p.score,0);
  }
}
// Seals follow the shuffle. Leaving resets a partial charge. Only one runner wins.
for(let i=0;i<4;i++){
  const {seals}=require('../public/vault/map');
  const g=room(2),[a,b]=g.players;g.tricks=[2,0,3,1];g.world.pads=[];
  const tick=ms=>previousTick(g,{},g.tick+ms);
  Object.assign(a,seals[i]);tick(1000);
  Object.assign(a,{x:0,z:0});tick(40);assert.ok(!a.attune);
  Object.assign(a,seals[i]);Object.assign(b,seals[i]);
  tick(1000);tick(1000);assert.ok(!a.aura&&!b.aura);
  tick(20);assert.equal(a.aura.kind,g.tricks[i]);assert.ok(!b.aura&&!b.attune);
  assert.equal(g.world.sealReady[i],g.tick+30000);
  tick(500);assert.ok(!b.attune);
}
{
  const g=room(2,true),[p,q]=g.players;
  Object.assign(p,{x:-2,z:0});Object.assign(q,{x:2,z:0});
  advance(g,{0:{x:1,at:g.tick},1:{x:-1,at:g.tick}},g.tick+800);
  assert.ok(q.x-p.x>.97);
  g.world.guards=[{x:0,z:0,hp:150},{x:0,z:0,hp:150}];
  advance(g,{},g.tick+40);
  const [a,b]=g.world.guards;
  assert.ok(Math.abs(a.x-b.x)>2.64);
  for(const boss of [a,b])for(const runner of [p,q])assert.ok(Math.hypot(boss.x-runner.x,boss.z-runner.z)>1.8);
}
// Previous web clients keep the previous cooldown and island positions.
{
  const {createVaultMap}=require('../public/vault/map');
  const sim=require('../public/vault/simulation'),old=createVaultMap(true);
  assert.equal(sim.cool({}),500);assert.equal(sim.createSimulation(old).cool({}),560);
  assert.equal(old.gardens[0].x,34);
  const v30=createVaultMap(false,30),current=createVaultMap(),g=room(1);
  const v32=createVaultMap(false,32);
  Object.assign(g.players[0],v32.ferry(0,0));
  sim.createSimulation(v32).advance(g,{},g.tick+20);
  assert.equal(g.players[0].riding,0);
  assert.equal(g.end-g.start,300000);
  assert.equal(v30.LENGTH,240000);
  assert.equal(sim.createSimulation(v30).AMMO.hook,3);assert.equal(sim.AMMO.hook,2);
  assert.deepEqual(current.seals,current.gardens);
  assert.ok(v30.distance(v30.seals[0],v30.gardens[0])>4);
}
// Both tick rates should preserve the launch arc and normal landing.
for(const hz of [50,60]){
  const simulate=version=>{
    const g=room(1),[p]=g.players;
    const sim=require('../public/vault/simulation').createSimulation(require('../public/vault/map').createVaultMap(false,version));
    g.world.hz=hz;g.world.pads=[{x:-4,z:3}];
    Object.assign(p,{x:-4,z:3,y:0,vy:0});
    let peak=0;
    const start=g.tick;
    for(let i=1;i<=hz*3;i++){
      sim.advance(g,{0:{x:1,z:0,at:g.tick,face:Math.PI/2}},start+Math.round(i*1000/hz));
      peak=Math.max(peak,p.y);
      if(peak&&p.y===0)break;
    }
    assert.equal(p.y,0);assert.ok(p.x>0);
    return peak;
  };
  const old=simulate(33),peak=simulate(34);
  assert.ok(peak>old*3&&peak<old*4&&peak>12);
}
for(const item of ['hammer','spear']){
  const g=room(4,true),[p,a,ally,b]=g.players;
  g.chests=[];g.world.pads=[];g.world.crates=[];
  Object.assign(p,{item,ammo:7,x:-5,y:6,z:0,vy:2,side:0});
  for(const [i,q] of [a,ally,b].entries())Object.assign(q,{x:2.5,z:(i-1)*2,side:q===ally?0:1});
  const input={0:{seq:1,op:'grab',face:Math.PI/2,pitch:-.45,at:g.tick}};
  advance(g,input,g.tick+300);
  assert.ok(p.dive&&p.dive.x>4);
  input[0].pitch=-.78;
  advance(g,input,g.tick+680);
  assert.ok(p.dive.x<3);assert.equal(a.hp,100);
  advance(g,input,g.tick+600);
  assert.equal(a.hp,item==='hammer'?60:50);
  assert.equal(b.hp,a.hp);assert.equal(ally.hp,100);
  assert.equal(a.stun-a.hit,item==='hammer'?1000:1500);
  assert.equal(p.ammo,item==='hammer'?6:0);
  advance(g,{},g.tick+240);
  assert.equal(b.hp,item==='hammer'?60:50);
  assert.ok(!p.dive);
  if(item==='hammer')assert.ok(p.x>1&&p.y===0&&p.rushReady>g.tick);
  else assert.equal(p.x,-5);
}
// Trace the same sight line as the first-person camera during the charge.
{
  const {createVaultMap}=require('../public/vault/map');
  const {createSimulation,DIVE_REACH,DIVE_EYE}=require('../public/vault/simulation');
  const previous=createSimulation(createVaultMap(false,34));
  function aim({x=-10,z=4,y=6,range=22,item='hammer',tick=advance}={}){
    const g=room(1),[p]=g.players;
    g.chests=[];g.world.pads=[];g.world.crates=[];g.world.guards=[];
    Object.assign(p,{item,ammo:7,x,y,z,vy:0});
    const command={seq:1,op:'grab',at:g.tick,face:Math.PI/2,pitch:-Math.atan2(y+DIVE_EYE,range)};
    tick(g,{0:command},g.tick+200);
    return {p,g,command};
  }
  assert.equal(aim({tick:previous.advance}).p.dive.x,0);
  for(const item of ['hammer','spear']){
    const {p,g,command}=aim({item});
    assert.ok(Math.abs(p.dive.x-12)<.01);
    assert.equal(p.dive.limited,false);
    command.pitch=-Math.atan2(6+DIVE_EYE,18);
    advance(g,{0:command},g.tick+900);
    assert.ok(Math.abs((item==='hammer'?p.dive:g.world.plunges[0]).x-8)<.01);
    command.pitch=-1.1;
    advance(g,{0:command},g.tick+400);
    assert.ok(Math.abs((item==='hammer'?p:g.world.plunges[0]).x-8)<.01);
  }
  const far=aim({x:-20,z:0,range:80}).p.dive;
  assert.equal(far.x,DIVE_REACH-20);assert.equal(far.limited,true);
  const edge=aim({x:24,z:0}).p.dive;
  assert.ok(edge.limited&&edge.x>27&&edge.x<29);
  const over=aim({x:7,z:8,range:14}).p.dive;
  assert.ok(!over.limited&&Math.abs(over.x-21)<.01);
  const blocked=aim({x:10,z:2.32,y:2,range:10}).p.dive;
  assert.ok(blocked.limited&&blocked.x<14.95);
  const raised=aim({x:0,z:0,range:16}).p.dive;
  assert.equal(raised.y,1);
  assert.ok(Math.abs(raised.x-16*(1-1/(6+DIVE_EYE)))<.01);
}
// Old snapshots cannot re-enable passive island bonuses in new games.
for(const power of [2,3]){
  const g=room(2),[p,q]=g.players;
  Object.assign(p,{x:0,z:0,angle:0,item:'hammer',ammo:7});
  Object.assign(q,{x:0,z:1.6});
  (power===2?q:p).aura={kind:power,until:g.tick+1000};
  advance(g,{0:{at:g.tick,op:'punch',seq:1}},g.tick+220);
  assert.equal(q.hp,81);
}
{
  const g=room(1),p=g.players[0];g.world.hz=60;
  Object.assign(p,{x:0,z:0,item:'hammer',ammo:7,angle:0,slide:g.tick,dash:g.tick,buffer:g.tick});
  advance(g,{0:{op:'grab',at:g.tick,seq:1}},g.tick+100);
  assert.ok(p.rushDue&&!p.buffer&&!p.dash&&!p.slide);
  advance(g,{0:{op:'jump',at:g.tick,seq:2}},g.tick+150);
  assert.equal(p.y,0);
}
// A straight run into any biome should brake on its portal when released.
for(let i=0;i<4;i++){
  const map=require('../public/vault/map'),g=room(1),p=g.players[0],goal=map.gardens[i];
  g.loot=[];g.tricks=[0,1,2,3];g.world.pads=[];
  Object.assign(p,{x:0,y:0,z:0});
  for(let step=0;step<350&&map.sealAt(p)!==i;step++){
    advance(g,{0:{x:Math.sign(goal.x),z:Math.sign(goal.z),at:g.tick}},g.tick+20);
  }
  assert.equal(map.sealAt(p),i);
  const release={x:p.x,z:p.z};
  advance(g,{},g.tick+500);
  assert.ok(map.distance(p,release)<.35);
  assert.equal(g.world.sites[i].hp,300);
}
// Compare the same unobstructed route from the bank to each island and back.
// Suppress random jump pads and pickups, keep the full-sack penalty on return.
{
  const {gardens}=require('../public/vault/map');
  function travel(garden,back,express){
    const r=room(1),p=r.players[0],sign=back?-1:1;
    if(!express)delete r.world.expedition;
    r.loot=[];r.world.pads=[];r.tricks.fill(0);
    Object.assign(p,{x:back?garden.x:0,z:back?garden.z:0,bag:back?200:0});
    for(let elapsed=20;elapsed<=16000;elapsed+=20){
      advance(r,{0:{x:sign*Math.sign(garden.x)*Math.SQRT1_2,z:sign*Math.sign(garden.z)*Math.SQRT1_2,at:r.tick}},r.tick+20);
      if(Math.hypot(p.x-(back?0:garden.x),p.z-(back?0:garden.z))<1)return elapsed;
    }
    assert.fail('island route did not reach its destination');
  }
  for(const garden of gardens)for(const back of [false,true]){
    const before=travel(garden,back,false),after=travel(garden,back,true);
    assert.ok(after<before*.85);
  }
}
// The bank stays flat. Walk both flights and descend without jumping,
// including when replaying unacknowledged movement from the side.
{
  const {floor,passages,crates}=require('../public/vault/map');
  assert.equal(floor({x:0,z:0}),0);
  assert.equal(floor({x:0,z:-21}),1.4);
  assert.equal(floor(passages[3]),2.8);
  for(const i of [1,3]){
    const g=room(1),p=g.players[0];
    Object.assign(p,passages[i],{y:floor(passages[i])});
    advance(g,{0:{at:g.tick,seq:1,op:'slide'}},g.tick+40);
    assert.ok(p.warp&&p.z*passages[i].z<0);
    assert.equal(p.y,floor(p));
  }
  const game=room(1),runner=game.players[0],crate=crates.find(c=>floor(c)>1);
  Object.assign(runner,crate,{y:floor(crate)});
  advance(game,{},game.tick+20);
  assert.ok(runner.item,'gear on the landing is reachable');
  for(const side of [0,1,-1]){
    const g=room(1),p=g.players[0];
    g.world.pads=[];g.loot=[];
    Object.assign(p,{x:side*12.65,z:side?-25:-16.5});
    for(const dir of [1,-1]){
      for(let i=0;i<10;i++){
        const input={x:-dir*side,z:side?0:-dir,at:g.tick};
        const next=g.tick+200;
        const prediction=createPrediction()({...g,meId:p.id},[input],[],next).players[0];
        advance(g,{0:input},next);
        assert.equal(p.y,prediction.y);
        assert.equal(p.y,floor(p));
        assert.equal(p.vy,0);
      }
      assert.equal(p.y,dir>0?2.8:0);
    }
    Object.assign(p,{x:0,z:-21,y:1.4,dx:0,dz:0});
    advance(g,{0:{at:g.tick,seq:1,op:'jump'}},g.tick+100);
    assert.ok(p.y>2&&p.vy>0&&!p.double);
  }
}
// Every island has the same walkable profile even when the biome deal changes.
{
  const {gardens,floor,around,ring,levels}=require('../public/vault/map');
  for(const [i,center] of gardens.entries()){
    const g=room(1),p=g.players[0];
    g.tricks[i]=0;g.world.pads=[];g.loot=[];
    assert.equal(floor(center),.96);
    for(let j=0;j<6;j++)assert.equal(floor(ring(i,j)),0);
    Object.assign(p,around(i,Math.PI,5),{y:0});
    let summit=0,descended=false;
    for(let j=0;j<24;j++){
      const input={x:Math.sign(center.x)*Math.SQRT1_2,z:Math.sign(center.z)*Math.SQRT1_2,at:g.tick};
      const next=g.tick+150;
      const prediction=createPrediction()({...g,meId:p.id},[input],[],next).players[0];
      advance(g,{0:input},next);
      assert.equal(p.y,prediction.y);
      assert.equal(p.y,floor(p));
      if(summit===.96&&p.y===0)descended=true;
      summit=Math.max(summit,p.y);
      if(summit===levels.lookout.n*levels.lookout.rise)break;
    }
    assert.ok(descended);
    assert.equal(summit,1.6);
    advance(g,{0:{at:g.tick,seq:1,op:'jump'}},g.tick+100);
    assert.ok(p.y>summit&&p.vy>0);
  }
}
// Exercise the same commands used by the live socket and HTTP fallback.
{
  const parse=require('../lib/vault-input');
  const aim={x:0,z:0,seq:1,op:'grab',pitch:-.92};
  assert.equal(parse(aim,10000).pitch,aim.pitch);
  assert.throws(()=>parse({...aim,pitch:-3},10000),/Invalid aim pitch/);
  const {drops,crates,ferry,passages}=require('../public/vault/map');
  const cmd=(g,p,op,face=p.angle,x=0,z=0)=>parse({seq:(p.seq||0)+1,op,face,x,z},g.tick);
  const go=(g,ms,input={})=>advance(g,input,g.tick+ms);
  {
    const g=room(1),p=g.players[0],slots=()=>[p.item,p.ammo,p.spare,p.spareAmmo];
    Object.assign(p,{item:'bubble',ammo:1,...crates[4]});
    go(g,20);
    assert.equal(p.item,'bubble');assert.ok(p.spare&&p.spareAmmo>=1);
    const gear=p.spare,n=p.spareAmmo;
    Object.assign(p,crates[5]);go(g,20);
    assert.deepEqual(slots(),['bubble',1,gear,n]);
    assert.ok(!g.world.crates[5].wait);
    go(g,20,{0:cmd(g,p,'swap')});
    assert.deepEqual(slots(),[gear,n,'bubble',1]);
    go(g,20,{0:cmd(g,p,'replace')});
    assert.ok(g.world.crates[5].wait);assert.equal(p.spare,'bubble');
    const next=[p.item,p.ammo];
    go(g,20,{0:cmd(g,p,'swap')});
    go(g,20,{0:cmd(g,p,'grab')});
    assert.deepEqual(slots(),[...next,'',0]);assert.ok(p.shield>g.tick);
  }
  {
    const g=room(2),[p,q]=g.players;
    Object.assign(p,crates[4]);
    g.world.crates[4].roll=1;
    go(g,20);
    assert.equal(p.item,'mine');
    Object.assign(p,{x:-2,z:0});
    Object.assign(q,{x:3,z:0,hp:50,hit:g.tick});
    go(g,20,{0:cmd(g,p,'grab',Math.PI/2)});
    go(g,1240);
    assert.equal(q.hp,50);
    q.y=1.2;
    go(g,20);
    assert.equal(q.hp,50);
    q.y=0;
    go(g,20);
    assert.equal(q.hp,0);
    assert.equal(p.st.kos,1);
  }
  // Land first, then arm. Allies can cross safely. One blast hits nearby
  // rivals once and uses one charge of a shield.
  for(const protectedRunner of [false,true]){
    const g=room(4,true),[p,q,ally,other]=g.players;
    Object.assign(p,{x:-2,z:0,item:'mine',ammo:1});
    Object.assign(q,{x:5,z:0,item:'bubble',ammo:1});
    Object.assign(ally,{x:3,z:0});
    Object.assign(other,{x:5,z:1});
    go(g,20,{0:cmd(g,p,'grab',Math.PI/2),1:cmd(g,q,protectedRunner?'grab':'')});
    const mine=g.world.peels[0];
    assert.equal(mine.x,3);assert.equal(mine.until-mine.land,40000);
    assert.equal(mine.arm-mine.land,600);
    assert.ok(!p.item);
    go(g,1300);assert.equal(g.world.blasts.length,0);
    q.x=3;
    go(g,20);assert.equal(q.hp,protectedRunner?100:50);
    assert.equal(ally.hp,100);assert.equal(other.hp,50);
    assert.equal(g.world.blasts[0].kind,'mine');
    if(protectedRunner)assert.equal(q.shieldHits,1);
    go(g,20);assert.equal(g.world.peels.length,0);
    assert.equal(g.world.blasts.length,1);
  }
  {
    const {routes,collide,grove,point}=require('../public/vault/map');
    const {beds,pad}=routes[0],d=Math.hypot(pad.x,pad.z),x=-pad.z/d,z=pad.x/d;
    const g=room(1),p=g.players[0],bed=beds[0];
    Object.assign(p,{x:bed.x-x*1.6,z:bed.z-z*1.6});
    const input={x,z,at:g.tick};
    const predicted=createPrediction()({...g,meId:p.id},[input],[],g.tick+200).players[0];
    go(g,200,{0:input});
    assert.ok((p.x-bed.x)*x+(p.z-bed.z)*z<-.9);
    assert.equal(p.x,predicted.x);assert.equal(p.z,predicted.z);
    assert.equal(collide(bed,1.1),bed);
    for(const pos of [...crates,...routes.flatMap(r=>r.lane)])assert.equal(collide(pos,0),pos);
    const trunk=grove[0].find(o=>o.tree),at=point(2,trunk.x,trunk.z);
    assert.notEqual(collide(at,1,[1,2,0,3]),at);
  }
  // The peel has to land before it can stop a runner. A shield absorbs
  // one of the two hits and lasts at most ten seconds.
  for(const protectedRunner of [false,true]){
    const g=room(2),[p,q]=g.players;
    delete g.world.solidGear;
    Object.assign(p,{x:-2,z:0,item:'banana',ammo:1});
    Object.assign(q,{x:3,z:0,item:'bubble',ammo:1});
    go(g,20,{0:cmd(g,p,'grab',Math.PI/2),1:cmd(g,q,protectedRunner?'grab':'')});
    const peel=g.world.peels[0];
    assert.equal(peel.x,3);assert.equal(peel.until-peel.land,40000);
    assert.ok(!p.item);if(protectedRunner)assert.equal(q.shield-g.tick,10000);
    go(g,640);assert.ok(!q.slip&&!q.popped);
    go(g,20);assert.equal(!!q.slip,!protectedRunner);
    assert.ok(!q.popped);
    if(protectedRunner){assert.equal(q.shieldHits,1);assert.ok(q.shield>g.tick)}
    else assert.ok(!q.shield);
    go(g,20);assert.equal(g.world.peels.length,0);
  }
  {
    const g=room(3),[p,q,rival]=g.players;
    Object.assign(p,{x:0,z:0,item:'hammer',ammo:7,spare:'bubble',spareAmmo:1});
    go(g,40);assert.equal(p.vy,0);assert.equal(p.ammo,7);
    for(const foe of [q,rival])Object.assign(foe,{x:-4,z:0});
    go(g,100,{0:cmd(g,p,'punch',Math.PI/2)});assert.equal(p.ammo,7);
    for(let i=1;i<=7;i++){
      go(g,980);
      Object.assign(p,{x:0,z:0,dx:0,dz:0});
      for(const foe of [q,rival])Object.assign(foe,{x:1.5,z:foe===q?.4:-.4,hp:100,dx:0,dz:0});
      go(g,100,{0:cmd(g,p,'punch',Math.PI/2)});
      assert.equal(q.hp,81);assert.equal(rival.hp,81);
      if(i<7)assert.equal(p.ammo,7-i);
    }
    assert.equal(p.item,'bubble');assert.equal(p.ammo,1);
  }
  for(const offset of [1.7,2.1]){
    const g=room(2),[p,q]=g.players;
    Object.assign(p,{x:0,z:0,item:'spear',ammo:7});
    Object.assign(q,{x:4,z:offset}); // Outside the aim assist cone
    go(g,1000,{0:cmd(g,p,'grab',Math.PI/2)});
    assert.ok(p.throwAt);assert.equal(g.world.shots.length,0);
    go(g,300);
    assert.equal(q.hp,offset<1.85?50:100);
  }
  for(const forward of [true,false]){
    const g=room(2),[p,q]=g.players;
    Object.assign(p,{x:4,z:0});Object.assign(q,{x:5.4,z:0});
    go(g,100,{0:cmd(g,p,'punch',Math.PI/2),1:cmd(g,q,'block',forward?-Math.PI/2:Math.PI/2)});
    assert.equal(q.hp,forward?100:91);
    if(forward){
      assert.ok(q.counter>g.tick);
      go(g,100,{1:cmd(g,q,'punch')});assert.equal(p.hp,70);
      assert.equal(q.counter,0);
    }
  }
  {
    const g=room(2),[p,q]=g.players;
    Object.assign(p,{x:4,z:0});Object.assign(q,{x:5.4,z:0});
    go(g,40,{0:cmd(g,p,'jump')});
    go(g,100,{0:cmd(g,p,'punch',Math.PI/2)});
    assert.equal(q.hp,83);assert.ok(q.vy>6);
    go(g,40,{0:cmd(g,p,'jump')});assert.ok(p.double&&p.vy>6);
    go(g,40,{0:cmd(g,p,'jump')});assert.ok(p.dashed);
  }
  {
    const g=room(1),[p]=g.players;
    Object.assign(p,{x:require('../public/vault/map').arenaRadius-.65,y:1,z:0,vy:0});
    go(g,100,{0:cmd(g,p,'',0,0,1)});assert.ok(p.wall&&p.dz>7);
    Object.assign(p,{...passages[0],y:0,dx:0,dz:0,vy:0});
    go(g,40,{0:cmd(g,p,'slide',Math.PI/2)});assert.ok(p.warp&&p.x< -15);
  }
  {
    const {point,ring,floor,shrines}=require('../public/vault/map');
    const g=room(1),[p]=g.players;
    Object.assign(p,shrines[0],{y:1});
    go(g,40,{0:cmd(g,p,'grab')});
    assert.equal(g.flare[0],0);
    for(const pos of [ferry(0,0),point(0,8.7),ring(3,0)]){
      const g=room(1),[p]=g.players;
      g.world.pads=[];g.tricks=[0,1,2,3];
      g.end=g.tick+271000; // 1 second into the old forge burn cycle.
      g.flare[0]=g.tick;
      Object.assign(p,pos,{y:floor(pos)});
      go(g,320);
      assert.equal(p.hp,100);
      assert.equal(p.riding,undefined);
      assert.equal(p.x,pos.x);
      assert.equal(p.y,floor(pos));
    }
  }
  {
    const g=room(1),[p]=g.players;
    Object.assign(p,{...crates[4],x:crates[4].x-1.5});
    go(g,120,{0:cmd(g,p,'punch',Math.PI/2)});
    assert.ok(g.world.crates[4].broken&&p.item);assert.equal(p.bag,15);
    go(g,600);go(g,100,{0:cmd(g,p,'punch',Math.PI/2)});assert.equal(p.bag,15);
  }
  {
    const g=room(4,true),[p,foe,q,other]=g.players;
    for(const a of [p,foe,q,other])Object.assign(a,{x:5,z:0});
    Object.assign(q,{hp:0,ko:g.tick,stun:g.tick+2000});
    Object.assign(p,{item:'medkit',ammo:1});
    go(g,20,{1:cmd(g,foe,'revive')});assert.equal(q.hp,0);
    go(g,20,{0:cmd(g,p,'revive')});assert.ok(q.revived&&q.hp===100);assert.equal(p.item,'medkit');
    q.hp=foe.hp=50;q.hit=foe.hit=g.tick;
    go(g,20,{0:cmd(g,p,'grab')});assert.equal(q.hp,50);
    const s=g.world.stations[0];
    assert.equal(s.until-s.active,10000);assert.equal(p.item,'');
    go(g,880);assert.equal(q.hp,50);
    g.world.stations.push({...s});
    go(g,1000);assert.ok(Math.abs(q.hp-66)<.01);assert.equal(foe.hp,50);
    q.x=-6;go(g,500);assert.ok(Math.abs(q.hp-66)<.01);
    go(g,s.until-g.tick);assert.equal(g.world.stations.length,0);
  }
  {
    const g=room(2),[p,q]=g.players;
    g.loot=[];q.bag=60;go(g,50000);assert.equal(g.world.wanted,q.id);
    const d=g.world.drop,at=drops[d.i];
    Object.assign(p,at);Object.assign(q,at);
    for(let i=0;i<4;i++)go(g,1000);
    assert.ok(d.contested);assert.equal(d.progress,0);
    q.x+=5;go(g,1000);assert.equal(d.progress,1000);
    go(g,1000);assert.ok(p.cache&&!g.world.drop);assert.equal(p.bag,150);
    Object.assign(p,{x:4,z:0});Object.assign(q,{x:5.3,z:0,y:0,hp:5,dx:0,dz:0,vy:0});
    go(g,100,{0:cmd(g,p,'punch',Math.PI/2)});
    assert.equal(p.bag,210);assert.ok(!g.world.wanted&&p.bounty);
  }
}
// Replay the aim at release even when the camera has already turned.
{
  const g=room(2),[p,q]=g.players,at=g.tick;
  Object.assign(p,{x:5,z:0,angle:Math.PI});Object.assign(q,{x:6.5,z:0});
  const parse=require('../lib/vault-input');
  const u=parse({x:0,z:0,seq:1,op:'punch',face:-Math.PI/2,actions:[{op:'punch',seq:1,at,face:Math.PI/2}]},at);
  advance(g,{0:u},at+80);assert.equal(q.hp,100);
  advance(g,{0:u},at+100);assert.equal(q.hp,91);assert.equal(p.hand,1);
  advance(g,{0:u},at+600);assert.equal(q.hp,91);
  advance(g,{0:{at:g.tick,op:'punch',seq:2,face:Math.PI}},at+740);
  assert.equal(p.hand,-1);assert.equal(p.combo,0);
}
{
  const g=room(2),[p,q]=g.players;
  Object.assign(p,{x:5,z:0});Object.assign(q,{x:4.25,z:0});
  advance(g,{0:{at:g.tick,op:'slide',seq:1,face:Math.PI/2}},g.tick+100);
  assert.ok(p.dx>8);assert.equal(q.hp,100,'no tackle behind a slide');
}
{
  const {shrines,springs}=require('../public/vault/map');
  const g=room(1),[p]=g.players;
  Object.assign(p,shrines[0],{y:1,item:'bubble',ammo:1});
  const flare=g.flare[0];
  advance(g,{0:{at:g.tick,op:'grab',seq:1}},g.tick+40);
  assert.equal(p.usedKind,'bubble');assert.ok(p.shield>g.tick);assert.equal(g.flare[0],flare);
  Object.assign(p,springs[0],{hp:60,y:0,hit:g.tick});
  advance(g,{},g.tick+1000);advance(g,{},g.tick+480);assert.equal(p.hp,60);
  advance(g,{},g.tick+500);assert.ok(Math.abs(p.hp-75)<.001&&p.healing);
  advance(g,{0:{at:g.tick,op:'punch',seq:2}},g.tick+100);assert.equal(p.healing,0);
  Object.assign(p,{hp:95,hit:0,swing:0});advance(g,{},g.tick+200);assert.equal(p.hp,100);
  const pad=g.world.springs[0];
  assert.equal(pad.owner,p.id);
  advance(g,{0:{at:g.tick,x:1,z:0,seq:3,op:'jump'}},pad.sealed+2980);
  assert.equal(p.y,0);assert.equal(pad.owner,p.id);assert.equal(pad.until,0);
  advance(g,{},pad.sealed+3000);
  assert.equal(pad.owner,null);assert.equal(p.healing,0);
  assert.equal(pad.until,g.tick+10000);
  Object.assign(p,{hp:30,hit:g.tick});advance(g,{},g.tick+500);
  assert.equal(p.hp,30);assert.equal(p.healing,0);
  const expires=pad.until;
  while(g.tick<expires-20)advance(g,{},Math.min(g.tick+1000,expires-20));
  assert.equal(p.healing,0);
  Object.assign(p,{hp:30});advance(g,{},g.tick+500);assert.ok(Math.abs(p.hp-45)<.001,'no double regen');
}
// Existing runs created by the previous web build finish under the old rules.
{
  const g=room(2);
  delete g.world.springs;
  for(const p of g.players)Object.assign(p,require('../public/vault/map').springs[0],{hp:50,y:0});
  advance(g,{},g.tick+100);
  assert.ok(g.players.every(p=>p.healing&&p.hp>52));
}
// No spring edge can wedge a runner against a court planter.
{
  const {springs,springBubble,collide}=require('../public/vault/map');
  const edge=springBubble.radius+springBubble.clearance;
  for(const s of springs)for(let deg=0;deg<360;deg++){
    const a=deg*Math.PI/180,at={x:s.x+edge*Math.cos(a),z:s.z+edge*Math.sin(a)};
    assert.equal(collide(at,0,[0,1,2,3]),at);
  }
}
// Claim order, ejection, client prediction and independent cooldowns.
{
  const {springs,distance,springRadius,springBubble}=require('../public/vault/map');
  const g=room(4,true),[a,b,d,c]=g.players,[pad,other]=g.world.springs;
  for(const p of g.players)Object.assign(p,springs[0],{hp:55,y:0});
  a.x+=.6; c.hp=100;
  Object.assign(d,springs[1],{hp:99});
  g.meId=b.id;
  const predicted=createPrediction()(g,[],[],g.tick+20,0);
  assert.equal(predicted.world.springs[0].owner,b.id);
  assert.equal(pad.owner,null);
  advance(g,{},g.tick+20);
  assert.equal(pad.owner,b.id);assert.equal(other.owner,d.id);
  assert.ok(b.healing&&!a.healing&&!c.healing);
  for(const p of [a,c])assert.ok(distance(p,springs[0])>springBubble.radius&&p.dx>0);
  Object.assign(a,springs[0],{y:1,dx:0,vy:0});
  advance(g,{},g.tick+20);
  assert.ok(distance(a,springs[0])>springRadius);
  b.hit=g.tick+3000;assert.equal(other.owner,d.id);
  while(g.tick<other.sealed+3000)advance(g,{},Math.min(g.tick+1000,other.sealed+3000));
  assert.equal(other.until,g.tick+10000);
  assert.equal(pad.owner,b.id);
  b.hp=45;b.hit=0;b.x+=3;advance(g,{},g.tick+20);
  assert.equal(pad.owner,null);assert.equal(pad.until,0);assert.equal(b.healing,0);
  Object.assign(c,springs[0],{hp:45,dx:0});
  advance(g,{},g.tick+20);assert.equal(pad.owner,c.id);
  c.departed=true;advance(g,{},g.tick+20);assert.equal(pad.owner,null);
}
// Contact positions survive a wire snapshot. Holding into a barrier is
// one impact, but stepping away and approaching it again is a new impact.
{
  const g=room(2),[p,q]=g.players;
  const s=require('../public/vault/map').springs[0];
  Object.assign(p,s,{hp:10});Object.assign(q,s,{x:s.x+1});
  advance(g,{},g.tick+20);
  const first=JSON.parse(JSON.stringify(q.springPush));
  assert.equal(first.start,g.world.springs[0].sealed);
  assert.equal(first.at,g.tick);assert.equal(first.d,1);
  const inward={1:{x:-1,z:0,at:g.tick}};
  advance(g,inward,g.tick+760);
  assert.deepEqual(q.springPush,first);
  q.x=s.x+4;advance(g,{},g.tick+20);assert.equal(q.springPush,undefined);
  advance(g,inward,g.tick+400);
  assert.ok(q.springPush.at>first.at);assert.equal(q.springPush.start,first.start);
  assert.equal(p.id,g.world.springs[0].owner);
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
    const exact=room(1),far=start+Math.floor((tick+delay)/20)*20;
    for(let at=start+100;at<far;at+=100)advance(exact,{0:{path,at}},at);
    advance(exact,{0:{path,at:far}},far);
    assert.ok(Math.abs(predicted.z-exact.players[0].z)<1e-6);
    last=predicted.z;
  }
  advance(game,{0:{path,at:start}},start+1000);
  assert.ok(me.dz>4.65,'held stick survived, and running builds into a sprint');
  advance(game,{0:{path,at:start}},start+1500);
  assert.equal(me.dz,0,'disconnected stick stops');
}
{
  const game=room(1),me=game.players[0],start=game.start;
  const path=[{at:start,x:0,z:-1},{at:start+200,x:.4,z:0},{at:start+360,x:0,z:0}];
  const expected=createPrediction()({...game,meId:me.id},path,[],start+600).players[0];
  assert.ok(expected.x>.4&&expected.x<1);
  assert.equal(me.x,0,'prediction must not mutate confirmed state');
  advance(game,{0:{path,at:start+600}},start+600);
  assert.ok(Math.hypot(me.x-expected.x,me.z-expected.z)<1e-6);
  assert.ok(Math.abs(me.dx)<.01);
}
// Run out from the bank with a delayed jump and punch. Different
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
  assert.ok(expected.x>7);
  for(const time of [256,470,900])advance(game,{0:{actions,path,at:t+time}},t+time);
  assert.deepEqual(me,expected);
  assert.equal(me.y,0);
}
assert.throws(()=>room(3,true),/even/);
assert.throws(()=>room(1,true),/even/);
assert.deepEqual(room(12,true).players.map(p=>p.side),[0,1,0,1,0,1,0,1,0,1,0,1]);
const r=room(4,true);r.end=r.start+300000;
const [a,b]=r.players;
const input=(p,seq,op,x=0,z=0)=>({[p.id]:{seq,op,x,z,at:r.tick}});
const tick=(inputs,dt=100)=>advance(r,inputs,r.tick+dt);
const {rollChest,CHESTS}=require('../public/vault/simulation');
assert.deepEqual(CHESTS.map((_,tier)=>Array.from({length:100},(_,i)=>rollChest({},i).tier).filter(k=>k===tier).length),[70,25,5]);
for(const [tier,total] of [150,250,400].entries()){
  const game=room(1),[me]=game.players,c=rollChest(game.chests[0],[0,70,95][tier]);
  game.loot=[];
  assert.equal(c.hp,100+50*tier);
  Object.assign(me,{x:c.x-1,z:c.z,angle:Math.PI/2,item:'hammer',ammo:7});
  for(let i=0;i<2+tier;i++){
    if(i)advance(game,{},game.tick+900);
    advance(game,{0:{at:game.tick,seq:i+1,op:'punch'}},game.tick+100);
  }
  assert.equal(c.hp,0);
  assert.equal(me.bag,total*.3);
  assert.equal(game.loot.reduce((sum,g)=>sum+g.value,me.bag),total);
  assert.ok(game.loot.every(g=>[10,25,50,75].includes(g.value)&&g.hold===c.open+420));
}
for(const kind of ['hammer','smash','spear','bomb']){
  const game=room(1),[me]=game.players,c=rollChest(game.chests[0],0);
  if(kind==='hammer'||kind==='smash'){
    Object.assign(me,{x:c.x-1.5,z:c.z,angle:Math.PI/2});
    if(kind==='hammer')Object.assign(me,{item:kind,ammo:7});
    else me.charge=game.tick-600;
    advance(game,{0:{seq:1,at:game.tick,op:kind==='hammer'?'punch':'smash'}},game.tick+100);
  }else{
    game.world.shots.push({kind,by:me.id,x:c.x,z:c.z,y:1,vx:0,vz:0,vy:0,until:game.tick+20});
    advance(game,{},game.tick+100);
  }
  assert.equal(c.hp,50,kind);
}
// During a staggered release, the previous web build still opens on contact.
{
  const game=room(1),c=game.chests[0];
  for(const box of game.chests){delete box.hp;delete box.tier}
  Object.assign(game.players[0],{x:c.x,z:c.z});
  advance(game,{},game.tick+100);
  assert.ok(c.wait);assert.equal(c.hp,undefined);
  assert.equal(game.loot.filter(g=>g.loose).length,5);
}
// Walking through is harmless. Simultaneous finishers share one payout.
{
  const game=room(2,true),[one,two]=game.players,c=rollChest(game.chests[0],0);
  const step=(ms,ops={})=>advance(game,ops,game.tick+ms);
  Object.assign(one,{x:c.x,z:c.z});
  step(100);assert.equal(c.hp,100);assert.ok(!c.wait);
  Object.assign(one,{x:c.x-1.5,angle:-Math.PI/2});
  const punch=(p,seq)=>({seq,at:game.tick,op:'punch',face:p.angle});
  step(100,{0:punch(one,1)});assert.equal(c.hp,100,'miss facing away');
  one.angle=Math.PI/2;
  for(let i=0;i<3;i++){
    step(600);step(100,{0:punch(one,i+2)});
    assert.equal(c.hp,75-i*25);assert.ok(!c.wait);
  }
  two.side=one.side;
  step(600);Object.assign(two,{x:c.x+1.5,z:c.z,angle:-Math.PI/2});
  step(100,{0:punch(one,5),1:punch(two,1)});
  assert.equal(c.hp,0);assert.equal(c.open,one.opened);assert.equal(c.wait,c.open+26000);
  assert.equal(game.loot.filter(g=>g.loose).reduce((n,g)=>n+g.value,0),105);
  assert.equal(one.chestBonus,45);assert.ok(!two.chestBonus);
  Object.assign(one,{x:2,z:1});Object.assign(two,{x:-2,z:1});
  step(c.wait-game.tick);assert.equal(c.hp,CHESTS[c.tier].hp);assert.ok(!c.wait&&!c.open);
}
Object.assign(a,{angle:Math.PI/2});
Object.assign(a,{x:4,z:0});Object.assign(b,{x:4.5,z:0,bag:50});
tick(input(a,2,'punch'));
assert.equal(b.hp,91,'a punch costs health');assert.equal(b.bag,50,'and no gold');assert.ok(b.x>4.5);
Object.assign(a,{swing:0,charge:r.tick-600,dx:0,dz:0});Object.assign(b,{x:a.x+1,z:a.z,y:0,stun:0,bag:90,crown:150,hp:26,dx:0,dz:0});
tick(input(a,20,'smash'));
assert.ok(b.hp===0&&b.ko&&a.st.kos===1);
assert.equal(b.bag,60,'a knockout drops a third of the sack');assert.equal(b.crown,0);
assert.equal(r.loot.filter(g=>g.loose).reduce((n,g)=>n+g.value,0),30);
assert.ok(r.loot.some(g=>g.crown&&g.value===150));
Object.assign(a,{x:3,z:3,bag:30});tick(input(a,21,'jump'));assert.ok(a.y>0);
// Nobody can leave the arena, and the wall is the same in every direction.
{
  const {inside}=require('../public/vault/map');
  for(let k=0;k<48;k++){
    const game=room(1),me=game.players[0],angle=k*Math.PI/24,x=Math.cos(angle),z=Math.sin(angle);
    for(let i=0;i<90;i++){
      advance(game,{0:{x,z,seq:i+1,op:i%4?'':'jump',at:game.tick}},game.tick+100);
      assert.ok(inside(me,.49)&&me.y>=0);
    }
    assert.ok(Math.hypot(me.x,me.z)>14);
  }
}
advance(r,{},r.end);assert.equal(r.phase,'results');
// Banking takes a moment and rewards a full sack. A shove interrupts it.
{
  const game=room(2),[me,foe]=game.players;
  const go=(ms,inputs={})=>{for(const end=game.tick+ms;game.tick<end;)advance(game,inputs,game.tick+100)};
  Object.assign(me,{x:0,z:0,bag:100});Object.assign(foe,{x:1.2,z:0});
  foe.angle=-Math.PI/2;
  go(700);assert.equal(me.score,0);
  // A blow, or being knocked off the vault, never undoes the count.
  go(200,{1:{seq:1,op:'punch',x:0,z:0,at:game.tick}});
  assert.ok(me.score===0&&me.bag===100&&me.hp===91&&me.fill>=800);
  Object.assign(me,{x:6,z:0});const kept=me.fill;go(300);assert.equal(me.fill,kept);
  Object.assign(me,{x:0,z:0,dx:0,dz:0,stun:0});go(700);assert.equal(me.score,125);me.score=0;
  Object.assign(me,{x:0,z:0,y:0,vy:0,bag:200,stun:0,pour:0,fill:0,dx:0,dz:0});Object.assign(foe,{x:6,z:6});
  go(1700);assert.equal(me.score,300);
  // A bubble takes the hit. A knockout never touches the bank,
  // and nobody can be hit while down or just after getting up.
  Object.assign(me,{x:4,z:3,bag:80,shield:game.tick+5000,hp:9,fill:400});Object.assign(foe,{x:5,z:3,swing:0});
  const swing=seq=>{Object.assign(foe,{x:me.x+1,z:me.z,swing:0,chainAt:0,stun:0,angle:-Math.PI/2});go(100,{1:{seq,op:'punch',x:0,z:0,at:game.tick}})};
  swing(10);assert.ok(me.hp===9&&me.popped);
  go(700);swing(11);assert.ok(me.hp===0&&me.fill===0&&me.bag===55&&me.score===300&&me.st.downs===1&&foe.st.kos===1);assert.equal(foe.score,150);
  swing(12);assert.ok(me.hp===0);
  go(2500);assert.equal(me.hp,100);swing(13);assert.equal(me.hp,100);
  go(2000);swing(14);assert.equal(me.hp,91);
  go(7000);assert.equal(me.hp,100,'health returns after a rest');
  const {createPrediction}=require('../public/vault/simulation');
  const guess=createPrediction()({...game,meId:'0'},[{at:game.tick,x:0,z:0}],[],game.tick+400);
  advance(game,{},game.tick+400);
  assert.deepEqual(guess.players[0],me);
}
// Simultaneous hits stack, and weapon damage matches the player combat rules.
{
  const game=room(2,true),[a,b]=game.players;
  game.loot=[];game.tick=game.end-100000;
  const g={x:0,z:0,angle:0,hp:150,lives:3,mode:'rest',until:game.end,steps:0};
  game.world.guards=[g];
  Object.assign(a,{x:1.5,z:0,angle:-Math.PI/2});
  Object.assign(b,{x:-1.5,z:0,angle:Math.PI/2,item:'hammer',ammo:7});
  const hit=(p,op)=>({seq:(p.seq||0)+1,op,x:0,z:0,face:p.angle,at:game.tick});
  advance(game,{0:hit(a,'punch'),1:hit(b,'punch')},game.tick+200);
  assert.equal(g.hp,150-9-19);assert.equal(b.ammo,6);
  Object.assign(a,{x:6,z:0,item:'spear',ammo:7});
  advance(game,{0:hit(a,'grab')},game.tick+1000);
  advance(game,{},game.tick+600);
  assert.equal(g.hp,72);assert.equal(a.dealt,50);
  game.world.shots.push({x:0,z:0,y:1,vx:0,vy:0,vz:0,kind:'bomb',by:a.id,until:game.tick});
  advance(game,{},game.tick+20);
  assert.equal(g.hp,22);
}
// Both Guardians use the room rules in force at launch.
for(const current of [true,false]){
  const game=room(1);
  if(!current)delete game.world.islandRush;
  game.tick=game.end-require("../public/vault/map").WAKE;
  previousTick(game,{},game.tick+20);
  const hp=current?150:200;
  assert.deepEqual(game.world.guards.map(g=>g.hp),[hp,hp]);
}
// The Guardian wakes, telegraphs its slam, and shrinks twice and drops gems on every defeat.
{
  const {WAKE}=require('../public/vault/map');
  const game=room(1),me=game.players[0];
  game.tick=game.end-WAKE;
  Object.assign(me,{x:3,z:0,bag:200});
  let warned=0;
  for(let i=0;i<120&&!me.hit;i++){
    previousTick(game,{},game.tick+100);
    Object.assign(me,{pour:0,bag:me.hit?me.bag:200});
    if(game.world.guards[0].mode==='wind')warned+=100;
  }
  assert.ok(me.hit&&warned>=800,'a readable wind-up comes before the hit');
  assert.ok(me.hp===65&&me.bag===200);
  const g=game.world.guards[0];
  game.world.guards=[g];
  for(let life=3;life>0;life--){
    assert.equal(g.lives,life);
    assert.equal(g.hp,150);
    game.loot=[];
    const prior=me.score;
    for(let k=0;k<6;k++){
      Object.assign(me,{angle:-Math.PI/2,x:g.x+1.4,z:g.z,y:0,vy:0,dx:0,dz:0,stun:0,swing:0,charge:game.tick-600});
      g.mode='rest';g.until=game.tick+5000;
      previousTick(game,{0:{seq:900+(3-life)*8+k,op:'smash',x:0,z:0,face:-Math.PI/2,at:game.tick}},game.tick+300);
      assert.equal(g.hp,Math.max(0,150-26*(k+1)));
    }
    assert.equal(g.mode,life===1?'dead':'daze');
    assert.equal(g.lives,life-1);
    assert.ok(game.loot.every(l=>l.loose&&!l.crown));
    assert.equal(game.loot.reduce((n,l)=>n+l.value,0),life===1?225:150);
    assert.equal(me.score-prior,150+(life===1?225:150));
    assert.equal(me.maxHP,100+(4-life)*25);
    // Dropped gems can be collected without occupying either hand.
    Object.assign(me,{x:game.loot[0].x,z:game.loot[0].z,bag:0,y:0,dx:0,dz:0});
    previousTick(game,{},g.at+700);
    assert.ok(me.bag>=25&&!me.crown);
    Object.assign(me,{x:-8,z:4});
    previousTick(game,{},g.until+20);
    if(life>1){assert.equal(g.mode,'rise');previousTick(game,{},g.until+20)}
  }
  previousTick(game,{},game.tick+30000);
  assert.equal(g.mode,'dead');assert.equal(g.target,'');
  assert.ok(!require('../public/vault/simulation').closestGuard(game.world,me));
}
// Movement keeps its momentum, and each item does its own job.
{
  const {WEAPONS}=require('../public/vault/simulation');
  const game=room(2),[me,foe]=game.players;let seq=0;
  const go=(ms,op='',x=0,z=0)=>{for(const end=game.tick+ms;game.tick<end;op='')advance(game,{0:{seq:op?++seq:seq,op,x,z,face:Math.PI/2,at:game.tick}},game.tick+20)};
  const set=(item,ammo,x)=>{game.world.shots=[];game.world.guards=null;game.loot=[];Object.assign(me,{x:-6,z:0,y:0,vy:0,dx:0,dz:0,item,ammo,swing:0,used:0,stun:0,rocketUntil:0,hook:undefined,chainAt:0});Object.assign(foe,{x:x-6,z:0,y:0,vy:0,dx:0,dz:0,hp:100,safe:0,stun:0,ko:0})};
  Object.assign(foe,{x:9,z:9});Object.assign(me,{x:-8,z:0});
  go(1200,'',1);const run=me.dx;assert.ok(run>5.5);
  go(40,'slide',1);assert.ok(me.dx>9);
  go(60,'jump',1);go(100,'',1);assert.ok(me.y>.3&&me.dx>run,'a slide jump keeps its speed');
  set('spear',7,3.2);go(200,'punch');assert.equal(foe.hp,100-WEAPONS.spear.damage);assert.equal(me.ammo,6);
  set('spear',7,8);go(1000,'grab');assert.ok(me.throwAt);go(600);assert.equal(foe.hp,50);assert.equal(foe.stun-foe.hit,2000);assert.equal(me.item,'');
  set('hammer',7,2);go(200,'punch');assert.equal(foe.hp,81);
  set('bomb',2,6);go(1500,'grab');assert.equal(foe.hp,50);assert.equal(me.ammo,1);
  set('medkit',1,12);me.hp=30;me.hit=game.tick;go(100,'grab');assert.equal(me.hp,30);go(1800);assert.ok(Math.abs(me.hp-46)<.01);
  set('hook',3,12);go(500,'grab');assert.ok(me.x>0);assert.equal(me.ammo,2);
  set('rocket',3,12);me.dashed=true;go(200,'grab');assert.ok(me.y>1&&me.x>-6);assert.equal(me.dashed,false);assert.equal(me.ammo,2);
  set('',0,1.2);me.stun=game.tick+200;go(100,'punch');assert.equal(foe.hp,100);go(300);assert.equal(foe.hp,91,'a press during a flinch is kept');
  set('',0,1.2);for(const hp of [91,82,68]){Object.assign(foe,{x:me.x+1.2,z:0,dx:0,dz:0,stun:0});go(600,'punch');assert.equal(foe.hp,hp,'every third punch hits harder')}
}
// Each server deal keeps the jump pads separated and out of crate reach.
{
  const {crates,inside,distance,PAD_COUNT,passages,floor}=require('../public/vault/map');
  const {ITEMS}=require('../public/vault/simulation');
  const g=room(1),p=g.players[0],pads=g.world.pads;
  assert.equal(pads.length,PAD_COUNT);
  for(const [i,pad] of pads.entries()){
    assert.ok(inside(pad,1));
    assert.equal(floor(pad),0);
    assert.ok([...pads.slice(i+1),...crates,...passages].every(v=>distance(pad,v)>2));
    Object.assign(p,pad,{y:0,vy:0});
    advance(g,{},g.tick+20);assert.equal(p.bounce,g.tick);assert.equal(p.bouncePad,i);assert.equal(p.vy,23);
  }
  const c=g.world.crates[0];
  Object.assign(p,crates[0],{y:0,vy:0});
  const first=ITEMS[c.roll],copy=structuredClone(g);
  advance(g,{},g.tick+20);advance(copy,{},copy.tick+20);
  assert.equal(p.item,first);assert.equal(c.roll,copy.world.crates[0].roll);
  g.tick=c.wait-20;
  advance(g,{},g.tick+20);assert.ok(p.spare);assert.notEqual(p.spare,first);
}
// Two hunters split targets even if the nearest player would be shared.
// A wind-up stays locked and never damages bystanders inside its footprint.
{
  const g=room(3),[a,b,c]=g.players;
  const advance=previousTick;
  delete g.world.summoners; // Legacy automatic hunters.
  g.tick=g.end-120000;
  Object.assign(a,{x:3,z:0});Object.assign(b,{x:15,z:3,bag:500});Object.assign(c,{x:16.5,z:0});
  advance(g,{},g.tick+20);
  const [east,west]=g.world.guards;
  assert.ok(east&&west);
  assert.ok(Math.hypot(east.x-west.x,east.z-west.z)>32);
  g.tick=east.until-20;advance(g,{},g.tick+20);
  assert.equal(east.target,c.id);assert.equal(west.target,a.id);
  assert.equal(east.mode,'wind');
  b.departed=true;a.departed=true;
  advance(g,{},g.tick+20);assert.equal(west.target,'');
  a.departed=false;
  Object.assign(a,{x:east.x,z:east.z});
  advance(g,{},east.until+20);
  assert.equal(a.hp,100);assert.equal(c.hp,65);
}
// Ranged casts lock to the warned ground. Overlapping circles only hit once.
for(const cycle of [1,2]){
  for(const dodge of [false,true]){
    const game=room(1),p=game.players[0];
    game.tick=game.end-110000;game.loot=[];
    Object.assign(p,{x:5,z:0,bag:80});
    const g={x:0,z:0,angle:0,mode:'hunt',at:game.tick,until:0,hp:200,steps:0,cycle};game.world.guards=[g];
    advance(game,{},game.tick+20);
    assert.equal(g.mode,'wind');assert.equal(g.skill,cycle===1?'meteor':'rift');
    assert.ok(g.until-game.tick>=1200);
    if(dodge)p.z=5;
    advance(game,{},game.tick+800);
    assert.equal(p.hp,100);
    advance(game,{},g.until+50);
    assert.equal(p.hp,dodge?100:75);
    assert.equal(p.st?.kos||0,0);
  }
}
// Rectangular attacks cover the gaps between the old circles. The near
// and far edges stay fixed after the boss moves, even on a diagonal.
{
  const {startCast,travelCast,rotations,castLane,castZone}=require('../public/vault/simulation');
  for(const [kind,skill] of [['golden','rush'],['obsidian','beam']]){
    const g={kind,cycle:rotations[kind].indexOf(skill),x:0,z:0};
    startCast(g,{x:4,z:3},1000);
    const lane=castLane(g),{r,half}=lane;
    const inside=(along,side)=>!!castZone(g,{x:lane.x+.8*along+.6*side,z:lane.z+.6*along-.8*side});
    for(const sign of [-1,1]){
      assert.ok(inside(sign*(half-.01),r-.01));
      assert.ok(!inside(sign*(half+.01),0));
      assert.ok(inside(0,sign*(r-.01)));
      assert.ok(!inside(0,sign*(r+.01)));
    }
    if(g.travel)travelCast(g,g.until);
    assert.deepEqual(castLane(g),lane);
  }
}
// Each new skill locks the same positions for prediction, warnings and damage.
{
  const {casts,rotations}=require('../public/vault/simulation');
  for(const kind of ['golden','obsidian'])for(const [cycle,skill] of rotations[kind].entries()){
    for(const option of skill==='titan'?['hit','dodge','shield','jump']:['hit','dodge','shield']){
      const game=room(2),[p,other]=game.players;
      game.tick=game.end-110000;game.loot=[];
      const pos={x:skill==='titan'?2:5,z:0,bag:80};
      Object.assign(p,pos);Object.assign(other,{...pos,x:pos.x+.1});
      const g={kind,x:0,z:0,angle:0,mode:'hunt',at:game.tick,until:0,hp:200,steps:0,cycle};
      game.world.guards=[g];
      advance(game,{},game.tick+20);
      assert.equal(g.skill,skill);assert.equal(g.target,p.id);
      assert.equal(g.until-g.at,casts[skill].wind);
      const locked=structuredClone(g.zones);
      if(option==='dodge')Object.assign(p,{z:10,dx:0,dz:0,riding:-1});
      if(option==='shield')p.shield=g.until+500;
      const hit=g.until;
      const moving=skill==='rush'||skill==='beam';
      advance(game,{},hit-(moving?casts[skill].flight:0)-20);
      assert.equal(p.hp,100);assert.deepEqual(g.zones,locked);
      if(option==='jump')Object.assign(p,{y:1.2,vy:0});
      advance(game,{},hit+100);
      assert.equal(g.mode,'rest');assert.equal(other.hp,100);
      assert.equal(p.hp,option==='hit'?(skill==='titan'?65:75):100,skill+' '+option);
      if(option==='shield')assert.equal(p.shield,0);
      if(g.travel)assert.ok(g.x>5);
    }
  }
}
// The charge hits before separation pushes its target outside the lane.
// Void Beam reaches near targets first and never hits behind the sweep.
{
  const {startCast,rotations}=require('../public/vault/simulation');
  function run(skill,x,late=false){
    const game=room(1),p=game.players[0],kind=skill==='rush'?'golden':'obsidian';
    game.tick=game.end-110000;game.loot=[];
    Object.assign(p,{x,z:0,dx:0,dz:0});
    const g={kind,x:0,z:0,cycle:rotations[kind].indexOf(skill),target:p.id,hp:150};
    game.world.guards=[g];game.world.solidGear=true;
    startCast(g,p,game.tick);
    const end=g.until;
    if(late)p.z=4;
    advance(game,{},end-550);
    advance(game,{},end-120);
    if(late)p.z=0;
    advance(game,{},end+400);
    assert.equal(p.hp,late?100:75);
    if(!late)assert.ok(p.x>x+1,skill+' knockback');
    return p.hit-end;
  }
  assert.ok(run('rush',5)<0);
  assert.ok(run('beam',3)<run('beam',9));
  run('beam',3,true);
}
// Compare each isolated replay with a live, idle runner at 60 Hz, including
// the teleport, contact frame, shield-free damage and landing position.
{
  const {rotations,startCast,replayCastStep}=require('../public/vault/simulation');
  for(const kind of ['golden','obsidian'])for(const [cycle,skill] of rotations[kind].entries()){
    const r=room(1),p=r.players[0],begin=r.tick=r.start+150000;
    r.world.hz=60;r.loot=[];r.world.pads=[];
    Object.assign(p,{x:skill==='titan'?2:4,z:0,y:0,dx:0,dz:0,vy:0});
    const g={kind,cycle,x:0,z:0,hp:150,target:p.id,steps:0};
    r.world.guards=[g];
    startCast(g,p,begin);
    if(skill==='gravity')p.x+=1.5;
    const end=g.until+810,startX=p.x;
    const stage=structuredClone(r),actor=stage.players[0],boss=stage.world.guards[0];
    for(let frame=1;r.tick<end;frame++){
      const previous=r.tick,now=begin+Math.round(frame*1000/60);
      advance(r,{},now);
      replayCastStep(stage,boss,actor,now,(now-previous)/1000);
      for(const k of ['x','y','z','hp','hit'])assert.equal(actor[k],p[k],skill+' '+k);
    }
    assert.equal(p.hp,skill==='titan'?65:75,skill);
    assert.equal(p.y,0,skill+' landing');
    assert.ok(['gravity','blink'].includes(skill)?p.x<startX:p.x>startX,skill+' impulse');
  }
}
// At the buzzer carry counts once, without a banking multiplier.
{
  const game=room(1),me=game.players[0];
  Object.assign(me,{x:5,z:0,score:200,bag:80,crown:150});
  game.loot=[];game.tick=game.end-500;
  advance(game,{},game.tick+100);assert.equal(game.phase,'run');
  advance(game,{},game.end);assert.equal(game.phase,'results');
  advance(game,{},game.end+100);assert.equal(me.score,430);assert.equal(me.bag,0);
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
  assert.ok(r.players.some(p=>p.st?.kos),'bots finish fights');
}
(async()=>{
  const platform=require('../lib/platform');
  const {identify,getUser}=platform;
  try{
    platform.identify=async req=>req.headers.testUser;
    platform.getUser=async id=>({id,nick:'Sky',eq:{av:'samurai',bd:'gold',acc:'hat'}});
    const guest=(await call(api,{action:'create',name:'Guest'})).j;
    const link={action:'linkAccount',pid:guest.meId,tok:guest.tok,code:guest.code};
    const account={testUser:'first'};
    assert.equal((await call(api,link)).s,401);
    assert.equal((await call(api,{...link,tok:'bad'},{},account)).s,403);
    const linked=(await call(api,link,{},account)).j;
    assert.equal(linked.guestSeat,false);
    assert.equal(linked.hostId,guest.meId);
    assert.deepEqual(linked.players,[{id:guest.meId,name:'Sky',av:'samurai',acc:'hat',bd:'gold'}]);
    assert.equal((await call(api,link,{},{testUser:'other'})).s,403);
    const second=(await call(api,{action:'join',code:guest.code,name:'Guest2'})).j;
    assert.equal((await call(api,{...link,pid:second.meId,tok:second.tok},{},account)).s,409);
  }finally{Object.assign(platform,{identify,getUser})}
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
    assert.ok(next.players[0].z>snap.players[0].z+1);
    assert.ok(!next.lastMove);
  }finally{Date.now=realNow}
  {
    const host=(await call(api,{action:'create',name:'Captain'})).j;
    const code=host.code,auth=p=>({code,pid:p.meId,tok:p.tok});
    const member=(await call(api,{action:'join',code,name:'Visitor'})).j;
    const kick={action:'kick',target:member.meId};
    assert.equal((await call(api,{...auth(member),...kick,target:host.meId})).s,403);
    assert.equal((await call(api,{...auth(host),...kick,target:host.meId})).s,400);
    assert.equal((await call(api,{...auth(host),...kick})).j.players.length,1);
    assert.equal((await call(api,{...auth(member),action:'state'})).s,403);
    const runner=(await call(api,{action:'join',code,name:'Runner'})).j;
    const run=(await call(api,{...auth(host),action:'start'})).j;
    assert.equal((await call(api,{...auth(host),...kick,target:runner.meId})).s,409);
    try{
      Date.now=()=>run.start+59000;
      const peer={...auth(runner),start:run.start,action:'state'};
      const input={op:'',seq:1,x:1,z:0};
      assert.equal((await call(api,{...peer,input})).j.hostId,host.meId);
      Date.now=()=>run.start+60300;
      const state=(await call(api,peer)).j;
      assert.equal(state.hostId,runner.meId);
      assert.ok(state.players[0].departed&&state.players[0].inactive);
      assert.equal((await call(api,{...auth(host),action:'state'})).s,403);
    }finally{Date.now=realNow}
  }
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
    assert.ok(hero.x>.1&&hero.x<1);
    assert.ok(hero.z<2&&hero.z>.3);
    assert.ok(hero.y>0&&hero.swing===t+340);
    assert.equal(hero.seq,2);
    assert.equal((await call(api,{...state,input:{...input,actions:[null]}})).s,400);
  }finally{Date.now=realNow}
  assert.equal((await call(api,{action:'join',code,name:'Late'})).s,409);
  console.log('Vault Rush banking, team balance, chests, momentum, weapons, gadgets, Guardian, timed scoring and seat isolation passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

// All eight paths to the gardens stay clear and boost runners.
{
  const {routes,gardens,jackpot,inside,distance,floor,crates,shrines}=require('../public/vault/map');
  assert.equal(routes.length,8);
  const beds=routes.flatMap(path=>path.beds);
  const obstacles=[...beds,...shrines,...crates];
  for(const bed of beds)assert.equal(floor(bed),0);
  for(const {lane,pad} of routes){
    assert.deepEqual(lane[1],pad);
    for(const p of lane){
      assert.ok(inside(p,1.66));
      assert.equal(floor(p),0);
      assert.ok(obstacles.every(q=>distance(p,q)>2.5),'clear boost entrance and bend');
    }
  }
  for(let i=0;i<32;i++){
    const pads=room(1).world.pads;
    for(const p of pads){
      assert.ok(routes.every(r=>r.lane.every(q=>distance(p,q)>2.7)));
      assert.ok(beds.every(q=>distance(p,q)>2.7));
    }
  }
  for(const path of routes){
    for(let d=0;d<path.length;d+=.1)assert.ok(inside(path.at(d),.5));
    const game=room(1),hero=game.players[0];
    Object.assign(hero,path.pad);
    advance(game,{0:{x:path.dx,z:path.dz,at:game.start}},game.start+200);
    assert.ok(hero.boost>game.tick&&Math.hypot(hero.dx,hero.dz)>6);
  }
  for(let i=0;i<3;i++){
    const game=room(1),hero=game.players[0];
    game.tick+=i*30000;
    assert.equal(jackpot(game.start,game.tick),i);
    Object.assign(hero,gardens[i]);
    advance(game,{},game.tick+100);
    assert.equal(hero.crown,0);assert.equal(hero.score,250);
    Object.assign(hero,{x:0,z:0});
    for(let k=0;k<17;k++)advance(game,{},game.tick+100);
    assert.equal(hero.score,250);
  }
}

// The gap is solid only inside the bridge rails. Check the corner joins
// and route both bots and Guardians between all four outer islands.
{
  const {bridge,inside,contain,toward,gardens,distance,origin,point,around}=require('../public/vault/map');
  for(let i=0;i<4;i++){
    const sample=w=>point(i,(33+w)*Math.SQRT1_2,(33-w)*Math.SQRT1_2);
    assert.ok(inside(sample(0),.5));
    for(const sign of [-1,1]){
      const air=sample(sign*7);
      assert.ok(!inside(air));
      const rail=contain(air);
      assert.ok(inside(rail,.5));
      assert.ok(Math.abs(distance(rail,sample(0))-(bridge.width-.5))<.001);
    }
  }
  const stops=[origin,...gardens,...gardens.flatMap((_,i)=>[point(i,27),around(i,2,10),around(i,-2,10)])];
  for(const start of stops)for(const end of stops){
    let p=start;
    for(let tick=0;tick<1300&&distance(p,end)>.21;tick++){
      const aim=toward(p,end),k=Math.min(1,.1/distance(p,aim));
      p={x:p.x+(aim.x-p.x)*k,z:p.z+(aim.z-p.z)*k};
      assert.ok(inside(p,.5),'Path crossed open sky '+JSON.stringify({start,end,p}));
    }
    assert.ok(distance(p,end)<=.21);
  }
}

// One four-second ride per charge. Hold the previous gateway's jump rules.
{
  function setup(n=1,team=false){
    const r=room(n,team),p=r.players[0];
    Object.assign(p,{x:-4,z:8,item:'rocket',ammo:3});
    r.loot=[];r.world.pads=[];r.world.crates=[];r.chests=[];
    const go=(ms,op='',x=0,z=0)=>{
      const end=r.tick+ms;
      for(;r.tick<end;op='')advance(r,{0:{at:r.tick,op,x,z,face:Math.PI,seq:r.tick}},r.tick+20);
    };
    return {r,p,go};
  }
  {
    const {p,r,go}=setup();
    go(20,'grab');const end=p.rocketUntil;
    assert.equal(end-r.tick,4000);
    go(200,'grab');assert.equal(p.ammo,2);
    go(380,'',1);assert.ok(p.dx>14);
    for(let i=0;i<170;i++){
      const a=(i*.065)+Math.PI/2;
      go(20,'',Math.sin(a),Math.cos(a));
    }
    assert.equal(p.rocketUntil,end);
    go(20);assert.ok(!p.rocketUntil);assert.equal(r.world.blasts.length,0);
  }
  {
    const {p,r,go}=setup();
    go(120,'grab');go(20,'jump');
    assert.ok(!p.rocketUntil&&p.vy>0);assert.equal(r.world.blasts.length,0);
    delete r.world.rocketRide;
    go(600);go(20,'grab');assert.ok(!p.rocketUntil&&p.vy>9);
  }
  {
    const {r,p,go}=setup(2),target=r.players[1];
    Object.assign(target,{x:-4,z:2});
    go(1000,'grab');
    assert.equal(target.hp,50);
    assert.ok(target.z < -5,'Rocket impact should push the target over seven metres');
    assert.equal(p.rocketReady,p.rocketCrash+2000);
    go(20,'grab');assert.ok(!p.rocketUntil);assert.equal(p.ammo,2);
    go(p.rocketReady-r.tick);go(20,'grab');assert.ok(p.rocketUntil);assert.equal(p.ammo,1);
  }
  {
    const {r,p,go}=setup(6,true);
    for(const [i,x] of [-4,-4,-3,-2,-5,1].entries())if(i)Object.assign(r.players[i],{x,z:2});
    go(600,'grab');
    assert.deepEqual(r.players.map(q=>q.hp),[100,50,100,50,100,100]);
    assert.ok(!p.rocketUntil);
    assert.equal(r.world.blasts.length,1);assert.equal(r.world.blasts[0].kind,'rocket');
  }
  {
    const {r,p,go}=setup();
    p.z=-27;go(500,'grab');
    assert.equal(p.rocketCrash,r.world.blasts[0].at);
    assert.ok(!p.rocketUntil&&p.hp===100);assert.equal(r.world.blasts.length,1);
  }
  {
    const {r,p,go}=setup(2);
    const target=r.players[1];
    Object.assign(target,{x:-4,z:2,shield:r.tick+1000});
    go(600,'grab');
    assert.ok(!p.rocketUntil&&target.popped&&target.hp===100);
    assert.equal(r.world.blasts.length,1);
  }
  {
    const {r,p,go}=setup();
    r.meId=p.id;
    r.world.guards=[{x:-4,z:2,hp:200,mode:'hunt'}];
    const predicted=createPrediction()(r,[],[{at:r.tick,seq:1,op:'grab',face:Math.PI}],r.tick+600,Math.PI);
    assert.equal(r.world.guards[0].hp,200);
    go(600,'grab');
    assert.equal(r.world.guards[0].hp,150);
    assert.deepEqual(predicted.world.blasts,r.world.blasts);
    assert.equal(predicted.players[0].rocketCrash,p.rocketCrash);
  }
}

// Charging is validated by the server. Quick taps still swing immediately.
for(const duration of [600,1000]){
  const r=room(1),p=r.players[0];
  Object.assign(p,{item:'hammer',ammo:7});
  advance(r,{0:{op:'charge',seq:1,at:r.tick}},r.tick+duration);
  advance(r,{0:{op:'smash',seq:2,at:r.tick}},r.tick+20);
  assert.ok(p.swing&&!p.heavy&&!p.rushAt&&!p.rushDue);
}
// The shield spends two distinct impacts. A magnet only scores on arrival.
{
  const r=room(2),[p,q]=r.players;
  r.world.crates=[];r.world.pads=[];r.loot=[];r.chests=[];
  Object.assign(p,{x:-4,z:7,item:'bubble',ammo:1});
  Object.assign(q,{x:-4,z:8.3});
  advance(r,{0:{op:'grab',seq:1,at:r.tick}},r.tick+20);
  assert.equal(p.shieldHits,2);
  const punch=seq=>advance(r,{1:{op:'punch',face:Math.PI,seq,at:r.tick}},r.tick+700);
  punch(1);assert.equal(p.shieldHits,1);assert.ok(!p.popped);
  punch(2);assert.ok(p.popped&&!p.shield);assert.equal(p.hp,100);
  punch(3);assert.ok(p.hp<100);
}
{
  const r=room(1),p=r.players[0];
  r.world.crates=[];r.world.pads=[];
  Object.assign(p,{x:-4,z:7,item:'magnet',ammo:1});
  r.loot=[{x:0,z:7,value:50},{x:1,z:7,value:25}];
  advance(r,{0:{op:'grab',seq:1,at:r.tick}},r.tick+200);
  assert.equal(r.loot[0].pullTo,p.id);assert.equal(p.bag,0);
  advance(r,{},r.tick+500);
  assert.equal(p.bag,50);assert.equal(r.loot[0].x,0);assert.ok(!r.loot[1].wait);
}

// The wide net catches both sides on one tick without freezing movement.
{
  const {NET}=require('../public/vault/simulation');
  const {floor}=require('../public/vault/map');
  const r=room(6,true),[shooter,a,b,far,shielded,behind]=r.players;
  r.world.pads=[];r.world.crates=[];r.loot=[];r.chests=[];
  Object.assign(shooter,{x:-4,z:9,item:'net',ammo:1});
  Object.assign(a,{x:-4,z:3,item:'hook',ammo:3});
  Object.assign(b,{x:-2,z:3,item:'rocket',ammo:3});
  Object.assign(far,{x:0,z:3});
  Object.assign(shielded,{x:-5,z:3,shield:r.tick+10000,shieldHits:2});
  Object.assign(behind,{x:-4,z:10});
  r.meId=shooter.id;
  const predicted=createPrediction()(r,[],[{at:r.tick,op:'grab',seq:1,face:Math.PI}],r.tick+460,Math.PI);
  advance(r,{0:{at:r.tick,op:'grab',seq:1,face:Math.PI}},r.tick+460);
  const net=r.world.nets[0];
  assert.deepEqual(predicted.world.nets,r.world.nets);
  assert.deepEqual(net.ids,[a.id,b.id]);
  assert.equal(a.netUntil-net.caught,3000);assert.equal(a.netUntil,b.netUntil);
  assert.ok(!far.netUntil&&!behind.netUntil&&!shooter.netUntil&&!shooter.item);
  assert.equal(shielded.shieldHits,1);
  const move=()=>advance(r,{1:{at:r.tick,x:-1,z:0,op:'grab',seq:2},2:{at:r.tick,x:1,z:0,op:'grab',seq:2}},r.tick+20);
  for(let i=0;i<10;i++)move();
  assert.ok(a.x< -4.1&&b.x> -2);
  assert.ok(!a.hook&&!b.rocketUntil&&a.ammo===3&&b.ammo===3);
  while(r.tick<net.until-900)move();
  // Try to jump, double jump and air dash out at the very edge.
  for(const seq of [3,4,5]){
    advance(r,{1:{at:r.tick,x:-1,z:0,op:'jump',seq}},r.tick+60);
    assert.ok(a.y<=floor(a)+.80001);
    assert.ok(Math.hypot(a.x-net.x,a.z-net.z)<=NET.radius+.00001);
    assert.equal(a.netUntil,net.until);
    if(seq===4)assert.ok(a.double);
    if(seq===5)assert.ok(a.dashed);
  }
  while(r.tick<net.until-20)move();
  for(const p of [a,b])assert.ok(Math.abs(Math.hypot(p.x-net.x,p.z-net.z)-NET.radius)<.001);
  move();assert.ok(!a.netUntil&&!b.netUntil);
  for(let i=0;i<40;i++)move();
  assert.ok(a.x<net.x-NET.radius&&b.x>net.x+NET.radius);
  assert.equal(r.world.nets.length,0);
}

// v26–27. Exercise both production ticks and the HTTP fallback.
for(const hz of [50,60]){
  const {springs,distance,springBubble,point}=require('../public/vault/map');
  const setup=n=>{
    const g=room(n);g.world.hz=hz;g.world.pads=[];g.world.crates=[];g.loot=[];
    return g;
  };
  {
    const g=setup(3),[a,b,c]=g.players,s=springs[0];
    Object.assign(a,s,{hp:30,hit:g.tick});
    Object.assign(b,s,{hp:65,x:s.x+.1,hook:{x:s.x,z:s.z,until:g.tick+1000}});
    Object.assign(c,s,{y:5,netX:s.x,netZ:s.z,netUntil:g.tick+1000});
    advance(g,{},g.tick+200);
    assert.equal(g.world.springs[0].owner,a.id);
    assert.equal(a.hp,30);
    for(const q of [b,c])assert.ok(distance(s,q)>springBubble.radius);
    assert.ok(!b.hook);
    for(const chest of g.chests)assert.ok(distance(chest,point(chest.home,8.7))>4.8);
  }
  // A locked owner can walk and turn while a head-on visitor slides clear.
  {
    const g=setup(2),[a,b]=g.players,s=springs[0];
    Object.assign(a,s,{hp:60,x:s.x-1.8});
    Object.assign(b,s,{x:s.x+2.6});
    const input={0:{x:1,z:0,face:1,at:g.tick},1:{x:-1,z:0,at:g.tick}};
    advance(g,input,g.tick+1000);
    assert.equal(g.world.springs[0].owner,a.id);
    assert.ok(a.x>s.x&&a.angle===1&&distance(a,s)<1.5);
    assert.ok(Math.abs(b.z-s.z)>.4&&distance(b,s)>springBubble.radius);
    advance(g,{1:{x:1,z:0,at:g.tick}},g.tick+400);
    assert.ok(distance(b,s)>3.5);
  }
  // A straight throw from one outer island reaches the opposite island.
  {
    const g=setup(2),[p,target]=g.players;
    // Both island crystals have already been claimed on this flight path.
    advance(g,{},g.tick+20);
    g.world.sites.forEach(s=>{s.hp=0;g.world.sealReady[s.i]=g.end});
    g.chests=[];
    Object.assign(p,{x:-35,z:-35,item:'spear',ammo:7,angle:Math.PI/4});
    Object.assign(target,{x:35,z:35});
    advance(g,{0:{op:'grab',seq:1,at:g.tick,face:p.angle}},g.tick+800);
    for(let i=0;i<6;i++)advance(g,{},g.tick+800);
    assert.equal(target.hp,50);
    assert.ok(target.pinned&&target.x>36&&target.z>36);
    assert.equal(target.stun,target.pinned+2000);
  }
  // A stale Glacier aura cannot reduce the bomb hit.
  {
    const g=setup(2),[p,target]=g.players;
    g.chests=[];
    Object.assign(p,{x:0,z:3,item:'bomb',ammo:2,angle:Math.PI/2});
    Object.assign(target,{x:7,z:3,aura:{kind:2,until:g.tick+5000}});
    advance(g,{0:{op:'grab',seq:1,at:g.tick,face:p.angle}},g.tick+940);
    assert.equal(target.hp,50);
  }
  for(const direct of [true,false]){
    const g=setup(2),[p,target]=g.players;
    g.chests=[];
    Object.assign(p,{x:0,z:3,item:'bomb',ammo:2,angle:Math.PI/2});
    Object.assign(target,{x:direct?7:13,z:3});
    advance(g,{0:{op:'grab',seq:1,at:g.tick,face:p.angle}},g.tick+940);
    if(direct){
      assert.equal(g.world.shots.length,0);
      assert.equal(target.hp,50);
    }else{
      assert.equal(g.world.shots[0].bounced,true);
      assert.ok(g.world.shots[0].vy>0);
      assert.equal(target.hp,100);
      advance(g,{},g.tick+640);
      assert.equal(g.world.shots.length,0);
      assert.equal(target.hp,50);
      assert.equal(g.world.blasts.length,1);
    }
  }
  {
    const g=setup(1),[p]=g.players;
    g.chests=[];
    Object.assign(p,{x:0,z:3,item:'bomb',ammo:2,angle:Math.PI/2});
    advance(g,{0:{op:'grab',seq:1,at:g.tick,face:p.angle}},g.tick+980);
    assert.ok(g.world.shots[0].bounced);
    advance(g,{},g.tick+640);
    assert.equal(g.world.shots.length,0);
    assert.equal(g.world.blasts.length,1);
    assert.ok(g.world.blasts[0].x>13);
  }
  {
    const g=setup(4),[p,a,b,c]=g.players;
    g.chests=[];
    Object.assign(p,{x:13,z:-6});
    Object.assign(a,{x:16,z:-6});
    Object.assign(b,{x:20,z:-6});
    Object.assign(c,{x:18,z:-6,shield:g.tick+5000,shieldHits:2});
    g.world.shots=[{by:p.id,kind:'spear',x:p.x,y:1.35,z:p.z,vx:25,vy:1,vz:0,at:g.tick,until:g.tick+1500}];
    const trial=createPrediction()({...g,meId:p.id},[],[],g.tick+800,0);
    advance(g,{},g.tick+800);
    for(const q of [a,b]){
      assert.equal(q.hp,50);assert.ok(q.x>25&&q.pinned);
      assert.equal(q.stun-q.pinned,2000);
      assert.equal(q.x,trial.players.find(v=>v.id===q.id).x);
    }
    assert.equal(c.shieldHits,1);assert.equal(c.hp,100);assert.equal(c.x,18);
    assert.ok(b.x-a.x>1.75);
    const shot=g.world.shots[0];
    assert.equal(shot.until,a.stun);
    const before=[shot.x,shot.y,shot.z,a.x,b.x];
    for(let i=0;i<3;i++)advance(g,{},g.tick+550);
    assert.equal(g.world.shots.length,1);
    assert.deepEqual([shot.x,shot.y,shot.z,a.x,b.x],before);
    assert.equal(a.hp,50);assert.equal(b.hp,50);
    advance(g,{},shot.until+40);
    assert.equal(g.world.shots.length,0);
  }
  {
    const g=setup(3),[p,a,b]=g.players;
    g.chests=[];
    Object.assign(p,{x:0,z:0,item:'hammer',ammo:7,angle:0});
    Object.assign(a,{x:0,z:8});Object.assign(b,{x:-3,z:8});
    const cmd={0:{op:'grab',seq:1,at:g.tick,face:0}};
    advance(g,cmd,g.tick+900);
    assert.ok(p.rushDue&&!p.rushAt&&p.z===0);
    const trial=createPrediction()({...g,meId:p.id},[],[],g.tick+650,0);
    advance(g,cmd,g.tick+300);
    assert.ok(p.rushAt&&p.z>3&&p.z<5);
    assert.equal(a.hp,100);
    advance(g,{},g.tick+350);
    assert.ok(!p.rushAt&&p.z>=6&&p.z<8);
    assert.equal(p.z,trial.players[0].z);
    assert.equal(p.ammo,6);assert.equal(a.hp,60);assert.equal(b.hp,60);
    assert.ok(a.z>8&&p.slam.at===p.swing);
    assert.equal(a.stun-a.hit,1000);assert.equal(b.stun-b.hit,1000);
    assert.equal(p.rushReady,p.swing+2000);
    advance(g,{},p.swing+1100);
    advance(g,{0:{op:'grab',at:g.tick,seq:2}},g.tick+40);
    assert.ok(!p.rushDue);
    advance(g,{},p.rushReady);
    advance(g,{0:{op:'grab',at:g.tick,seq:3}},g.tick+40);
    assert.ok(p.rushDue);
  }
  {
    // Three targets keep their order, even if the room roster is shuffled.
    const g=setup(4),[p,a,c,b]=g.players;
    g.chests=[];
    Object.assign(p,{x:19,z:-4});
    [a,b,c].forEach((q,i)=>Object.assign(q,{x:22+i*2,z:-4}));
    g.world.shots=[{by:p.id,kind:'spear',x:p.x,y:1.35,z:p.z,vx:25,vy:1,vz:0,at:g.tick,until:g.tick+1500}];
    advance(g,{},g.tick+500);
    assert.ok(b.x-a.x>1.75&&c.x-b.x>1.75);
    assert.ok(a.pinned&&a.pinned===b.pinned&&b.pinned===c.pinned);
    assert.deepEqual([a.hp,b.hp,c.hp],[50,50,50]);
  }
  {
    const g=setup(1),[p]=g.players;
    g.chests=[];
    Object.assign(p,{x:27,z:0,item:'hammer',ammo:7,angle:Math.PI/2});
    advance(g,{0:{op:'grab',seq:1,at:g.tick}},g.tick+900);
    advance(g,{},g.tick+650);
    assert.ok(p.swing&&!p.rushAt&&p.x>27&&p.x<=28.5);
    assert.equal(p.ammo,7);
  }
  {
    const g=setup(1),[p]=g.players;
    delete g.world.impactGear;
    Object.assign(p,{x:0,z:0,item:'hammer',ammo:7,angle:0,charge:g.tick-1100});
    advance(g,{0:{op:'smash',seq:1,at:g.tick}},g.tick+200);
    assert.ok(p.swing&&!p.rushAt&&p.z===0);
  }
  {
    const g=setup(2),[a,b]=g.players;
    Object.assign(a,{x:0,z:-1,angle:0});Object.assign(b,{x:0,z:1,angle:Math.PI});
    g.world.guards=[{x:0,z:0,angle:0,mode:'rest',until:g.end,hp:12,lives:1}];
    const cmd={op:'punch',seq:1,at:g.tick};
    advance(g,{0:cmd,1:cmd},g.tick+200);
    assert.equal(a.score,9);
    assert.equal(b.score,3+225);
    assert.equal(g.loot.reduce((n,l)=>n+l.value,0),225);
    advance(g,{},g.tick+100);
    assert.equal(b.score,228);
    assert.equal(a.maxHP,undefined);assert.equal(b.maxHP,125);assert.equal(b.hp,125);
    Object.assign(b,springs[0],{hp:115,swing:0,hit:0,dx:0,dz:0});
    advance(g,{},g.tick+500);
    assert.equal(b.hp,125);assert.equal(g.world.springs[0].owner,b.id);
    Object.assign(b,{hp:0,ko:g.tick});
    for(let i=0;i<3;i++)advance(g,{},g.tick+900);
    assert.equal(b.hp,125);
    g.phase='results';change(g,a,{action:'reset'},g.tick);
    change(g,g.players[0],{action:'start'},g.tick);
    assert.equal(g.players[1].hp,100);assert.equal(g.players[1].maxHP,undefined);
  }
}

// Replayed actions and idle socket packets cannot reset the inactivity clock.
{
  const {activity,expireIdle}=require('../lib/vault');
  const r=room(3),[host,player,bot]=r.players;
  bot.bot=true;r.world.idleLimit=60000;
  const input={seq:2,op:'jump',face:1,at:r.start+100};
  activity(r,host,input);
  activity(r,host,{...input,at:r.start+59000});
  activity(r,player,{...input,at:r.start+59000});
  assert.equal(expireIdle(r,r.start+60099,true),false);
  assert.equal(expireIdle(r,r.start+60100,true),true);
  assert.ok(host.departed&&!bot.departed&&!player.departed);
  host.departed=false; // Membership comes from the saved room during sync.
  r.phase='results';
  assert.ok(expireIdle(r,r.start+130000));
  assert.equal(r.hostId,player.id);
  assert.ok(host.departed&&!player.departed);
}

// Assignment is a shared lobby decision, independent of join order.
{
  const [a,b,c,d]=['A','B','C','D'].map(id=>({id}));
  const r={hostId:a.id,players:[a,b,c,d],phase:'lobby'};
  const send=(action,data={})=>change(r,a,{action,...data},1000);
  const sides=()=>r.players.map(p=>p.side);
  send('teams',{team:true});
  const move={action:'assign',target:b.id,side:0};
  assert.throws(()=>change(r,b,move,1000),{status:403});
  assert.throws(()=>send('assign',{target:'missing',side:0}),{status:400});
  assert.throws(()=>send('assign',{target:b.id,side:2}),{status:400});
  change(r,a,move,1000);
  assert.throws(()=>send('start',{team:true}),{status:409});
  assert.throws(()=>send('start',{team:false}),{status:409});
  send('assign',{target:c.id,side:1});
  send('bot');send('bot');
  assert.deepEqual(sides(),[0,0,1,1,0,1]);
  send('assign',{target:r.players[4].id,side:1});
  send('assign',{target:r.players[5].id,side:0});
  send('teams',{team:false});send('teams',{team:true});
  send('start',{team:true});
  assert.deepEqual(sides(),[0,0,1,1,1,0]);
  assert.throws(()=>change(r,a,move,1000),{status:409});
  r.phase='results';send('reset');
  assert.deepEqual(sides(),[0,0,1,1,1,0]);
  send('teams',{team:false});send('start',{team:false});
  assert.deepEqual(sides(),[0,1,2,3,4,5]);
}
