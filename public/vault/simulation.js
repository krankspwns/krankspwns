// The browser replays its unconfirmed controls through exactly the same
// fixed steps as the server. Only the API can commit a room or its scores.
function createSimulation(map){
const modern=map.VERSION>=29,tuned=map.VERSION>=31,fullRange=map.VERSION>=32;
const {terrace,onShrine,onSpring,springRadius,springBubble,ferry,passages,drops,springs,arenaRadius,gardenRadius,LENGTH,WAKE,axes,routes,gardens,jackpot,velocity,direction,origin,islands,shrines,point,distance,floor,trap,
  crates,collide,kind,wind,gardenAt,nodes,toward,inside,contain,tile,ring,HOLE}=map;
const STEP=20,POUR=1500;
// Height scales with squared takeoff speed. Keep normal jumps and gravity unchanged.
const PAD_SPEED=map.VERSION>=34?23:12.4;
// Health, how long a knockout lasts, and the safe moment after getting up.
const RIDE_MS=4000,CHARGE_MS=1000,MAGNET_RADIUS=4.5;
function chargeTime(p,w){
  return w?.chargedGear&&(p.item==='hammer'||p.item==='spear')?CHARGE_MS:450;
}
function absorb(p,now){
  if(!(p.shield>now))return false;
  p.shieldHits=Math.max(0,(p.shieldHits||1)-1);
  p.shieldHit=now;
  if(!p.shieldHits){p.shield=0;p.popped=now}
  return true;
}
const SHIELD_MS=10000,GUARD_LIVES=3,GUARD_HP=150;
const HP=100,DOWN=2400,SAFE=2000,REST=5000;
const maxHP=p=>p.maxHP??HP;
const DAMAGE={throw:50,punch:9,finish:14,smash:26,tackle:8,guard:35,vent:12,ember:10};
// Weapons change what Punch does. Gadgets are used with the item button.
const WEAPONS={
  spear:{damage:16,heavy:27,reach:3.6,arc:.82,push:7,cool:700},
  hammer:{damage:19,heavy:32,reach:2.9,arc:0,push:12,cool:950,sweep:true}
};
// The thrown blade and its luminous cutting edge span 2.6 units.
const SPEAR_RADIUS=1.3,KO_GOLD=150;
// Rooms started on earlier releases retain their original rewards and health.
const guardHealth=w=>w?.islandRush?GUARD_HP:200;
const FIST={reach:2.3,arc:.3,push:6.5,cool:modern?500:560};
const GADGETS=['bubble','mine','magnet','hook','medkit','rocket'],ARMS=['spear','hammer','bomb','net'],ITEMS=[...GADGETS,...ARMS];
const AMMO={hook:tuned?2:3,rocket:3,bomb:2,spear:7,hammer:7};
const SLIDE=620,cool=p=>p.robot?600:(WEAPONS[p.item]||FIST).cool;
function closestGuard(w,p){
  const [a,b]=w?.guards||[];
  if(!a||a.mode==='dead'||a.mode==='daze')return b&&b.mode!=='dead'&&b.mode!=='daze'?b:null;
  if(!b||b.mode==='dead'||b.mode==='daze')return a;
  return distance(b,p)<distance(a,p)?b:a;
}
const live=p=>!p.departed&&!p.out;
const bank=p=>distance(p,origin)<2;
const haul=p=>(p.bag||0)+(p.crown||0);
const chance=n=>{const v=Math.sin(n*12.9898)*43758.5453;return v-Math.floor(v)};
const down=(p,now)=>p.ko>0&&now-p.ko<DOWN;
const rival=(r,p,q)=>q!==p&&live(q)&&q.side!==p.side;
const ally=(r,p,q)=>r.team&&p!==q&&live(q)&&p.side===q.side;
const patient=(r,p,now)=>r.team&&r.players.find(q=>ally(r,p,q)&&down(q,now)&&distance(p,q)<2.35&&Math.abs(p.y-q.y)<1.6);
const FIELD={setup:900,duration:10000,radius:3.4,rate:16};
const fieldFor=(r,p,now)=>r.world?.stations?.find(s=>now>=s.active&&now<s.until&&
  (s.by===p.id||r.team&&s.side===p.side)&&Math.abs(s.y-p.y)<.85&&distance(p,s)<=FIELD.radius);
const DECK_HEIGHT=.28;
const levelAt=p=>map.legacyPlatforms&&p.riding>=0?DECK_HEIGHT:floor(p);
const stat=(p,key,n=1)=>{p.st={hits:0,kos:0,downs:0,best:0,...p.st};p.st[key]+=n};
// Gold always lands where someone can reach it.
const place=(p,x=p.x,z=p.z)=>{const at=contain({x,z},.8);return {x:at.x,z:at.z}};
function dropCrown(r,p,now){
  if(!p.crown)return;
  r.loot.push({...place(p),value:p.crown,crown:true,hold:now+700});
  p.crown=0;
}
// A knockout costs a third of the sack and any crown, never banked gold.
function knock(r,p,now,by){
  if(p.robot)dismount(p);
  delete p.aura;delete p.attune;
  const lost=p.bag>0?Math.min(p.bag,Math.max(5,Math.round(p.bag/15)*5)):0;
  if(lost){
    p.bag-=lost;
    const count=Math.min(6,Math.ceil(lost/20));
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count+now%7,value=Math.floor(lost/count)+(i?0:lost%count),reach=count>1?1.3:0;
      r.loot.push({...place(p,p.x+Math.cos(a)*reach,p.z+Math.sin(a)*reach),value,loose:true,hold:now+450,until:now+15000});
    }
  }
  dropCrown(r,p,now);
  stat(p,'downs');
  Object.assign(p,{hp:0,ko:now,lost,stun:now+DOWN,safe:now+DOWN+SAFE,boost:0,fill:0,pour:0,slide:0,item:'',ammo:0,spare:'',spareAmmo:0});
  const winner=r.players.find(q=>q.id===by);
  if(winner&&rival(r,p,winner)){
    winner.score+=r.world?.islandRush?KO_GOLD:200;
    stat(winner,'kos');winner.koed=now;
    if(r.world?.wanted===p.id){
      winner.bag+=60;winner.bounty=now;r.world.wanted='';
    }
  }
}
function hurt(r,p,now,from,{damage,push,stun,lift=2.4,by,melee}){
  if(p.safe>now||down(p,now)||p.popped>now-600)return false;
  if(melee&&p.block>now-360){
    const facing=(from.x-p.x)*Math.sin(p.blockAngle)+(from.z-p.z)*Math.cos(p.blockAngle);
    if(facing>=0){
      p.parry=now;p.block=0;p.counter=now+800;
      from.stun=now+280;from.charge=0;from.repelled=now;
      return false;
    }
  }
  if(absorb(p,now))return false;
  if(modern){
    const source=r.players.find(q=>q.id===by);
    damage=Math.round(damage*(powered(source,3,now)?1.2:1)*(powered(p,2,now)?.8:1));
    delete p.attune;
  }
  const a=Math.atan2(p.x-from.x,p.z-from.z);
  // The victim sees which side it came from.
  const pool=p.hull??p.hp??HP;
  const remaining=Math.max(0,pool-damage);
  if(p.hull!=null){
    p.hull=remaining;
    if(!remaining){p.ejected=now;dismount(p)}
  }else p.hp=remaining;
  Object.assign(p,{healing:0,block:0,counter:0,wall:0,hit:now,from:a+Math.PI,by:by||'',stun:Math.max(p.stun||0,now+stun),dx:Math.sin(a)*push,dz:Math.cos(a)*push,vy:lift,charge:0,blow:0,run:0,slide:0,taken:Math.min(damage,pool)});
  delete p.dive;delete p.returnTrip;delete p.hook;endRide(p,now);delete p.throwAt;endRush(p,now);delete p.rushDue;
  if(!p.hp)knock(r,p,now,by);
  return true;
}
const wealth=(r,now,min=1)=>r.players.filter(p=>live(p)&&!down(p,now)&&haul(p)>=min).sort((a,b)=>haul(b)-haul(a))[0];
function think(r,p,now){
  const index=r.players.indexOf(p),g=closestGuard(r.world,p),rich=haul(p);
  if(modern){
    const island=gardenAt(p);
    if(island>=0){
      if(rich>=100)return map.launchers[island];
      const free=!(r.world?.sealReady?.[island]>now)&&r.world?.sites?.[island]?.pilot==null;
      const prize=jackpot(r.start,now)===island&&r.world?.claimed==null;
      if(free&&!prize&&!r.easy&&!p.aura&&p.hp>=35&&!(p.hit>now-2000))return map.seals[island];
    }
  }
  if(p.crown||rich>=60+30*(index%4))return origin;
  if(g&&g.mode!=='daze'&&g.target===p.id&&distance(g,p)<6){
    return nodes.filter(n=>distance(n,p)>4).sort((a,b)=>(distance(a,p)-distance(a,g)*1.6)-(distance(b,p)-distance(b,g)*1.6))[0];
  }
  // Hit back, unless the fight is already lost.
  const foe=p.hit>now-3500&&p.hp>35&&r.players.find(q=>q.id===p.by&&rival(r,p,q)&&!down(q,now));
  if(foe)return {x:foe.x,z:foe.z};
  if(!r.easy){
    const wounded=r.players.find(q=>rival(r,p,q)&&!down(q,now)&&q.hp<=35&&distance(q,p)<7);
    if(wounded)return wounded;
  }
  if(p.hp<22&&!(p.hit>now-1500)){
    const available=springs.filter((_,i)=>{
      const pad=r.world?.springs?.[i];
      return !pad||pad.until<=now&&(pad.owner==null||pad.owner===p.id);
    });
    if(available.length)return available.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b);
  }
  if(r.world?.drop&&index%2===0)return drops[r.world.drop.i];
  const mark=!r.easy&&r.players.filter(q=>rival(r,p,q)&&!down(q,now)&&haul(q)>=40&&distance(p,q)<7).sort((a,b)=>haul(b)-haul(a))[0];
  if(mark&&chance(index+Math.floor(now/3000))>.35)return {x:mark.x,z:mark.z};
  const prize=jackpot(r.start,now);
  const crown=r.loot.find(l=>!l.wait&&(l.crown||l.garden===prize));
  if(crown&&index%2===0)return crown;
  let best=origin,value=0;
  for(const l of r.loot){
    if(l.wait||l.hold>now)continue;
    const v=l.value/(distance(p,l)+4);
    if(v>value){value=v;best=l}
  }
  return best;
}
function bot(r,p,now,ms) {
  if(dockFor(r.world,p,now))return {x:0,z:0,op:"grab",seq:now};
  if(modern&&p.attune)return {x:0,z:0};
  if(modern&&haul(p)>=100&&map.launcherAt(p)>=0)return {x:0,z:0,op:'jump',seq:now};
  if(r.world?.springs?.some(s=>s.owner===p.id))return {x:0,z:0};
  const index=r.players.indexOf(p),left=r.end-now,g=closestGuard(r.world,p);
  if(!p.goal||now>=(p.think||0)){
    const {x,z}=think(r,p,now);
    p.goal={x,z};p.think=now+360+index*17;
  }
  if(!down(p,now)&&r.team&&patient(r,p,now)&&!(p.aided>now-5000))return {x:0,z:0,op:'revive',seq:now};
  const at=toward(p,p.goal);
  let x=at.x-p.x,z=at.z-p.z,op='';
  const d=Math.hypot(x,z);
  if(d<.25||(p.goal.x===0&&p.goal.z===0&&distance(p,origin)<1.1))x=z=0;
  if(p.y<=floor(p)+.01&&d>.25){
    const ahead={x:p.x+x/d*.62,z:p.z+z/d*.62},garden=gardenAt(ahead);
    if(solid(r,p,ahead)!==ahead){
      if(collide(ahead,p.y+1.15,r.tricks)===ahead)op='jump';
      else [x,z]=[-z,x];
    }
    if(map.legacyPlatforms)for(let i=0;i<4;i++)if((trap(i,left)||r.flare[i]>now-2200)&&distance(ahead,point(i,8.7))<1.4)op='jump';
    if(map.legacyPlatforms&&garden>=0&&kind(r.tricks,garden)===3)for(let k=0;k<6;k++)if(tile(k,left)===2&&distance(ahead,ring(garden,k))<HOLE+.2)op='jump';
  }
  if(g?.mode==='wind'&&g.target===p.id&&casts[g.skill]?.jump&&g.until-now<190&&distance(g,p)<3.4)op='jump';
  // Phones wait for the server before showing a bot's attack.
  if(!op&&!r.guess&&!(p.swing>now-900)&&!p.crown&&Math.floor(now/200)!==Math.floor((now-ms)/200)){
    const roll=chance(index*7+Math.floor(now/200)),arm=WEAPONS[p.item]||FIST;
    const foe=r.players.filter(q=>rival(r,p,q)&&!down(q,now)&&!(q.safe>now)&&Math.abs(q.y-p.y)<1).sort((a,b)=>distance(p,a)-distance(p,b))[0];
    const chest=targets(r).find(c=>c.hp>0&&!c.wait&&distance(c,p)<arm.reach-.1);
    const gap=foe?distance(p,foe):99,face=()=>{p.angle=Math.atan2(foe.x-p.x,foe.z-p.z)};
    if(gap<arm.reach-.2&&roll<(r.easy?.07:foe.hp<=35?.85:.3)){face();op=!r.easy&&(foe.hp<=26||roll<.11)?'smash':'punch'}
    else if(chest){
      p.angle=Math.atan2(chest.x-p.x,chest.z-p.z);op='punch';
    }
    else if(!r.easy&&g&&g.mode==='rest'&&distance(g,p)<2.7&&roll<.6)op='smash';
    else if((['spear','bomb','net'].includes(p.item)||p.item==='hammer'&&r.world?.impactGear)&&gap>3.5&&gap<9){if(roll>.86){face();op='grab'}}
    else if(p.item==='medkit'){if(p.hp<55)op='grab'}
    else if(['hook','rocket'].includes(p.item)){if(roll>.8&&distance(p,p.goal)>9)op='grab'}
    else if(p.item&&!WEAPONS[p.item]&&p.item!=='bomb'&&roll>.93)op='grab';
    else if(!r.easy&&distance(p,p.goal)>8&&roll>.95)op='slide';
  }
  return {x,z,op,seq:now};
}
// Bend a throw slightly towards someone who is almost lined up.
function aim(r,p,range,cone){
  let best=p.angle,near=cone;
  for(const q of r.players){
    if(!rival(r,p,q)||down(q,r.tick)||distance(p,q)>range)continue;
    const a=Math.atan2(q.x-p.x,q.z-p.z),off=Math.abs(Math.atan2(Math.sin(a-p.angle),Math.cos(a-p.angle)));
    if(off<near){near=off;best=a}
  }
  return best;
}
function endRide(p,now){
  if(tuned&&p.rocketUntil)p.rocketReady=now+2000;
  delete p.rocketUntil;
}
function endRush(p,now){
  if(tuned&&p.rushAt)p.rushReady=now+2000;
  delete p.rushAt;
}
// Trace the sight line against the same solids used by movement. A moving
// anchor stores the local hit offset, never a client-supplied position.
function hookTarget(r,p,now,pitch){
  const angle=Number.isFinite(pitch)?pitch:-.12;
  const dx=Math.sin(p.angle)*Math.cos(angle),dz=Math.cos(p.angle)*Math.cos(angle),dy=Math.sin(angle);
  for(let step=1;step<=320;step++){
    const d=step/10,x=p.x+dx*d,z=p.z+dz*d,y=p.y+1.48+dy*d;
    const hit={x,y,z,until:now+2200};
    if(!inside(hit,.1))return y<=floor(hit)+(hit.z< -25&&Math.abs(x)<11?14:2)?{...hit,...contain(hit,.5)}:null;
    if(y<=floor(hit)||collide(hit,y,r.tricks)!==hit)return hit;
    if(targets(r).some(c=>!c.wait&&c.hp>0&&distance(c,hit)<.86&&y<floor(c)+1.45))return hit;
    for(const q of r.players){
      if(q===p||!live(q)||!q.hp||y<q.y||y>q.y+1.95||distance(hit,q)>.52)continue;
      return {...hit,id:q.id,ox:x-q.x,oz:z-q.z,oy:y-q.y};
    }
  }
}
// Damped cable tension accelerates the runner, retaining lateral momentum.
function reel(r,p,now,dt){
  const h=p.hook;
  if(h.id){
    const q=r.players.find(a=>a.id===h.id&&live(a)&&a.hp);
    if(!q)return false;
    h.x=q.x+h.ox;h.z=q.z+h.oz;h.y=q.y+h.oy;
  }
  const x=h.x-p.x,z=h.z-p.z,y=Math.max(floor(h),h.y-1.15)-p.y;
  const len=Math.hypot(x,y,z);
  if(now>=h.until||len<(h.id?.76:.46)||len>36)return false;
  const pull=Math.min(24,len*7)/len,k=1-Math.exp(-dt*12);
  p.dx=(p.dx||0)*(1-k)+x*pull*k;
  p.dz=(p.dz||0)*(1-k)+z*pull*k;
  p.vy=(p.vy||0)*(1-k)+y*pull*k-5*dt;
  const next={x:p.x+p.dx*dt,z:p.z+p.dz*dt};
  const height=Math.max(floor(next),p.y+p.vy*dt);
  if(!inside(next,.5)||collide(next,height,r.tricks)!==next)return false;
  p.x=next.x;p.z=next.z;p.y=height;
  return true;
}
function useItem(r,p,now,pitch){
  const item=p.item,w=r.world;
  if(item==='hammer'||p.used>now-450)return;
  if(p.netUntil>now&&(item==='rocket'||item==='hook'))return;
  let spent=1;
  if(item==='bubble'){p.shield=now+SHIELD_MS;p.shieldHits=w.chargedGear?2:1;p.shieldHit=p.popped=0}
  if(item==='magnet')p.magnet=now+7000;
  if(item==='medkit'){
    const dx=Math.sin(p.angle),dz=Math.cos(p.angle);
    const at=place(p,p.x+dx*2.25,p.z+dz*2.25);
    // Keep the station on solid ground, including at the edge of an island.
    if(distance(at,p)>FIELD.radius||!inside(at))return;
    const active=now+FIELD.setup;
    (w.stations ||= []).push({...at,y:floor(at),by:p.id,side:p.side,angle:p.angle,
      fromX:p.x-dz*.32,fromZ:p.z+dx*.32,fromY:p.y+1.15,active,until:active+FIELD.duration});
  }
  if(item==='banana'||item==='mine'){
    const dx=Math.sin(p.angle),dz=Math.cos(p.angle),land=now+650;
    const target=place(p,p.x+dx*5,p.z+dz*5);
    const at=item==='mine'?contain(collide(target,0,r.tricks),.35):target;
    w.peels.push({...at,fromX:p.x-dz*.3,fromZ:p.z+dx*.3,fromY:p.y+1.23,
      land,by:p.id,until:land+40000,...(item==='mine'&&{arm:land+600})});
    if(w.peels.length>14)w.peels.shift();
  }
  if(item==='net'){
    const dx=Math.sin(p.angle),dz=Math.cos(p.angle);
    (w.nets ||= []).push({x:p.x,z:p.z,y:p.y+1.1,by:p.id,at:now,dx,dz});
    p.usedNet=now;
  }
  if(item==='rocket'){
    if(w.rocketRide){
      if(p.rocketReady>now)return;
      Object.assign(p,{rocketUntil:now+RIDE_MS,launch:now,slide:0,wall:0,charge:0,run:0,dashed:false,buffer:0});
      delete p.riding;delete p.hook;
    }else Object.assign(p,{vy:10.5,dx:Math.sin(p.angle)*9.5,dz:Math.cos(p.angle)*9.5,slide:0,dashed:false,launch:now});
    delete p.grounded;
  }
  if(item==='spear'||item==='bomb'){
    const bomb=item==='bomb',a=aim(r,p,16,.24),v=bomb?11:25;
    // Five seconds at 25 m/s clears even the outer islands' 111 m diagonal.
    const lifetime=fullRange?(bomb?3000:5000):(bomb?1150:1500);
    (w.shots ||= []).push({kind:item,x:p.x+Math.sin(a)*.5,z:p.z+Math.cos(a)*.5,y:p.y+1.35,
      vx:Math.sin(a)*v,vz:Math.cos(a)*v,vy:bomb?5.2:fullRange?0:1,by:p.id,at:now,until:now+lifetime});
    p.hurl=now;if(!bomb)spent=p.ammo;
  }
  if(item==='hook'){
    let to;
    if(map.VERSION>=36)to=hookTarget(r,p,now,pitch);
    else for(let d=13;d>=3.5&&!to;d-=.5){const at={x:p.x+Math.sin(p.angle)*d,z:p.z+Math.cos(p.angle)*d};if(inside(at,.6))to={...at,until:now+Math.ceil(d/19*1000)+60}}
    if(!to)return; // Nothing in reach. Keep it.
    p.hook=to;p.slide=0;delete p.riding;
  }
  p.usedKind=item;p.used=now;wear(p,now,spent);
}
function wear(p,now,n=1){
  p.ammo=(p.ammo||1)-n;
  if(p.ammo<=0){
    p.item=p.spare||'';p.ammo=p.spareAmmo||0;
    p.spare='';p.spareAmmo=0;p.broke=now;
  }
}
function breakCrate(r,p,c,now){
  c.wait=now+16000;c.broken=now;
  p.bag+=15;p.smashed=now;
  if(!p.robot&&!p.spare)takeGear(p,c,now,r.world);
  else c.exposed=true;
}
function nearbyGear(w,p){
  if(!w||p.blow||p.y-floor(p)>=1)return;
  return w.crates.find(c=>(!c.wait||c.exposed)&&distance(crates[c.i],p)<1);
}
function takeGear(p,c,now,w){
  // Advance the same draw on client and server. Skip the previous item.
  const count=w?.chargedGear?ITEMS.length:ITEMS.length-1;
  // Older rooms use the original item in this slot until their match ends.
  const index=c.roll??c.i%count;
  const item=ITEMS[index]==='mine'&&!w?.solidGear?'banana':ITEMS[index],ammo=AMMO[item]||1;
  c.seed=((c.seed||0)*1664525+1013904223)>>>0;
  c.roll=(index+1+Math.floor(c.seed/4294967296*(count-1)))%count;
  if(p.item){p.spare=item;p.spareAmmo=ammo}
  else{p.item=item;p.ammo=ammo}
  p.got=now;c.wait=now+16000;delete c.exposed;
}
// Chest damage is shared by the whole room. The finishing blow releases
// public loot once, even when two attacks connect on the same tick.
// Award 30% to the finisher's bag. The remainder uses normal gem cuts.
const CHESTS=[
  {name:'Royal',hp:100,bonus:45,drops:[50,10,25,10,10]},
  {name:'Golden',hp:150,bonus:75,drops:[50,25,50,25,25]},
  {name:'Mythical',hp:200,bonus:120,drops:[75,10,50,10,75,10,50]}
];
function rollChest(c,roll){
  c.tier=roll<70?0:roll<95?1:2;
  c.hp=CHESTS[c.tier].hp;
  return c;
}
function openChest(r,c,p,now){
  const prize=CHESTS[c.tier],drops=prize?.drops||[15,15,15,15,15];
  c.wait=now+26000;c.open=now;p.opened=now;
  if(prize){p.bag+=prize.bonus;p.chestBonus=prize.bonus}
  drops.forEach((value,i)=>{
    const a=prize?i*2*Math.PI/drops.length:i*1.257;
    r.loot.push({...place(c,c.x+Math.cos(a)*1.5,c.z+Math.sin(a)*1.5),value,loose:true,hold:now+420,until:now+16000});
  });
}
function hitChest(r,c,p,damage,now){
  if(c.type!=null&&c.i!=null)return crack(r,c,p,damage,now);
  if(c.wait)return;
  const hp=c.hp;
  c.hp=Math.max(0,hp-damage);c.hit=now;
  p.chestHit=p.landed=now;p.dealt=hp-c.hp;p.struck='';
  if(c.hp)return;
  openChest(r,c,p,now);
}
function blast(r,at,radius,damage,by,now,kind){
  const p=r.players.find(q=>q.id===by),w=r.world;
  (w.blasts ||= []).push({x:at.x,z:at.z,at:now,r:radius,kind});
  if(p)for(const c of targets(r))if(c.hp>0&&distance(c,at)<radius)hitChest(r,c,p,50,now);
  if(p&&live(p))for(const c of w.crates)if(!c.wait&&distance(crates[c.i],at)<radius)breakCrate(r,p,c,now);
  for(const q of r.players)if(p&&rival(r,p,q)&&distance(q,at)<radius&&Math.abs(q.y-floor(at))<2&&hurt(r,q,now,at,{damage,push:(tuned&&kind==='rocket'?22:10)+6*(1-distance(q,at)/radius),stun:480,lift:4.6,by})){stat(p,'hits');p.landed=now;p.struck=q.id}
  if(p)for(const g of w.guards||[])if(distance(g,at)<radius+.8)dent(r,p,now,g,damage);
}
// Each attack resolves once. Simultaneous hits from teammates stack.
function dent(r,p,now,g,damage){
  if(g.owner&&p.side===g.side||['rise','daze','dead'].includes(g.mode))return false;
  const dealt=Math.min(g.hp,powered(p,3,now)?Math.round(damage*1.2):damage);
  g.hp-=dealt;g.hit=now;g.by=p.id;
  stat(p,'hits');p.landed=now;p.struck='';p.guardHit=now;p.dealt=dealt;
  // Award only health actually removed, including a partial final hit.
  if(r.world.expedition){
    p.score+=dealt;
    p.guardGold=(p.guardPaidAt===now?p.guardGold:0)+dealt;p.guardPaidAt=now;
  }
  if(g.hp>0)return true;
  g.lives=(g.lives??GUARD_LIVES)-1;
  g.mode=g.lives?'daze':'dead';g.target='';g.at=now;g.until=now+6000;
  // Scatter two staggered rings. The last life pays a larger jackpot.
  const count=(g.lives?12:18)/(r.world.expedition?2:1);
  if(r.world.expedition){
    p.score+=count*25;p.guardGold+=count*25;
    p.maxHP=maxHP(p)+25;
    // A bomb can finish a Guardian after its owner is knocked out.
    if(p.hp>0)p.hp+=25;
  }
  for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count+g.angle,radius=i%2?3.3:1.85;
    const at=place(g,g.x+Math.cos(a)*radius,g.z+Math.sin(a)*radius);
    r.loot.push({...at,value:25,loose:true,fromX:g.x,fromZ:g.z,hold:now+650,until:now+20000});
  }
  return true;
}
// A single pocket closes around everybody in the catch. Store its centre
// on each captive so prediction never has to guess from the visual mesh.
const NET={radius:2.35,duration:3000,fade:720,speed:17,flight:820};
function castNets(r,now,dt){
  const nets=r.world?.nets;
  if(!nets?.length)return;
  r.world.nets=nets.filter(n=>{
    if(n.until)return now<n.until+NET.fade;
    const distanceFlown=NET.speed*dt;
    const next={x:n.x+n.dx*distanceFlown,z:n.z+n.dz*distanceFlown};
    const wall=!inside(next,.1);
    if(!wall){n.x=next.x;n.z=next.z}
    const age=now-n.at;
    n.y=Math.max(floor(n)+1.05,n.y-6*dt);
    const width=NET.radius*Math.min(1,.25+age/180);
    const suit=q=>map.VERSION>=42&&q.robot;
    const eligible=q=>q.id!==n.by&&live(q)&&!down(q,now)&&!(q.safe>now)&&
      !(q.netUntil>now)&&Math.abs(q.y+1-n.y)<(suit(q)?2.7:1.7);
    const guards=map.VERSION>=42?r.world.guards||[]:[];
    const available=g=>g.hp>0&&!(g.netUntil>now)&&Math.abs(floor(g)+1.8-n.y)<2.6;
    const contact=guards.some(g=>available(g)&&distance(g,n)<=Math.min(width+1,1.45))||
      r.players.some(q=>eligible(q)&&
      Math.abs((q.x-n.x)*n.dx+(q.z-n.z)*n.dz)<(suit(q)?1.15:.54)&&
      Math.abs((q.x-n.x)*n.dz-(q.z-n.z)*n.dx)<width+(suit(q)?.7:0)&&distance(q,n)<=NET.radius);
    if(!contact&&!wall&&age<NET.flight)return true;
    n.caught=now;n.until=now+NET.duration;n.ids=[];
    if(contact)n.y=floor(n)+1.05;
    if(contact)for(const q of r.players){
      if(!eligible(q)||distance(q,n)>NET.radius||absorb(q,now))continue;
      n.ids.push(q.id);
      Object.assign(q,{netUntil:n.until,netX:n.x,netZ:n.z,netHit:now});
      delete q.hook;endRide(q,now);delete q.riding;
    }
    if(contact)for(const g of guards){
      if(!available(g)||distance(g,n)>NET.radius)continue;
      n.ids.push('guardian:'+g.kind);
      Object.assign(g,{netUntil:n.until,netX:n.x,netZ:n.z,netHit:now});
      // Interrupt a rush or blink so its damage path cannot leave the mesh.
      if(g.mode==='wind'&&g.travel){
        delete g.travel;g.mode='rest';g.at=now;g.until=n.until;
      }
    }
    if(!n.ids.length)n.until=now;
    return true;
  });
}
function bindGuard(g,now){
  if(!g.netUntil)return;
  if(now>=g.netUntil||!g.hp){
    delete g.netUntil;delete g.netX;delete g.netZ;return;
  }
  const dx=g.x-g.netX,dz=g.z-g.netZ,d=Math.hypot(dx,dz);
  if(d>NET.radius){
    g.x=g.netX+dx*NET.radius/d;g.z=g.netZ+dz*NET.radius/d;
  }
}
function restrain(p,now){
  if(!p.netUntil)return;
  if(now>=p.netUntil||down(p,now)||!live(p)){
    delete p.netUntil;delete p.netX;delete p.netZ;return;
  }
  delete p.riding;
  const dx=p.x-p.netX,dz=p.z-p.netZ,d=Math.hypot(dx,dz);
  if(d>NET.radius){
    const nx=dx/d,nz=dz/d,out=Math.max(0,p.dx*nx+p.dz*nz);
    p.x=p.netX+nx*NET.radius;p.z=p.netZ+nz*NET.radius;
    p.dx-=out*nx;p.dz-=out*nz;
  }
  const base=floor(p);
  if(p.y>base+.8){p.y=base+.8;p.vy=Math.min(0,p.vy)}
  if(p.y<base){p.y=base;p.vy=0}
}
function shots(r,now,dt){
  const w=r.world;
  w.blasts=(w.blasts||[]).filter(b=>b.at>now-900);
  w.shots=(w.shots||[]).filter(s=>{
    // A lodged spear is scenery. Never re-run contact damage or gravity.
    if(s.pinAt)return now<s.until;
    const bomb=s.kind==='bomb',p=r.players.find(q=>q.id===s.by),x=s.x+s.vx*dt,z=s.z+s.vz*dt;
    if(bomb||!fullRange||!w.expedition){s.vy-=(bomb?17:3)*dt;s.y+=s.vy*dt}
    if(!bomb&&w.expedition){
      if(!p||!live(p))return false;
      const wall=!inside({x,z},.2);
      if(!wall){s.x=x;s.z=z}
      // Stay at chest level over the playable route. The outside rim still pins.
      if(fullRange)s.y=floor(s)+1.35;
      else if(s.y<floor(s)+.18)return false;
      return pierce(r,s,p,now,wall);
    }
    const wall=!inside({x,z},.2);
    if(!wall){s.x=x;s.z=z}
    else if(bomb){s.vx*=-.4;s.vz*=-.4}
    else return false;
    const ground=floor(s)+.18;
    if(fullRange&&bomb){
      const target=p&&r.players.some(q=>rival(r,p,q)&&!down(q,now)&&distance(q,s)<.8&&Math.abs(q.y+1-s.y)<1.25);
      const guard=closestGuard(w,s);
      const contact=target||(guard&&distance(guard,s)<1.5&&s.y<ground+3)||
        (s.y<ground+1.3&&targets(r).some(c=>c.hp>0&&!c.wait&&distance(c,s)<.95));
      const landed=s.y<=ground&&s.vy<=0;
      if(contact||now>=s.until||((wall||landed)&&s.bounced)){
        blast(r,s,4.2,50,s.by,now,'bomb');return false;
      }
      if(wall||landed){
        s.bounced=true;
        s.y=Math.max(s.y,ground);
        s.vy=4.8;
        if(!wall){s.vx*=.68;s.vz*=.68}
      }
      return true;
    }
    if(s.y<ground){if(!bomb)return false;s.y=ground;s.vy=Math.abs(s.vy)*.38;s.vx*=.6;s.vz*=.6}
    const q=p&&r.players.find(q=>rival(r,p,q)&&!down(q,now)&&distance(q,s)<(bomb?.8:SPEAR_RADIUS+.55)&&Math.abs(q.y+1-s.y)<(bomb?1.25:1.6));
    if(bomb){if(q||now>=s.until){blast(r,s,w.expedition?4.2:3.1,w.expedition?50:28,s.by,now,'bomb');return false}return true}
    if(q){if(hurt(r,q,now,{x:s.x-s.vx,z:s.z-s.vz},{damage:DAMAGE.throw,push:10,stun:2000,by:s.by})){stat(p,'hits');p.landed=now;p.struck=q.id}return false}
    const boss=closestGuard(w,s);
    if(p&&boss&&distance(boss,s)<SPEAR_RADIUS+1.2){dent(r,p,now,boss,DAMAGE.throw);return false}
    const chest=p&&s.y<1.75&&targets(r).find(c=>c.hp>0&&!c.wait&&distance(c,s)<SPEAR_RADIUS+.45);
    if(chest){hitChest(r,chest,p,50,now);return false}
    return now<s.until;
  });
}
function strike(r,p,now,heavy){
  p.charge=0;
  if(p.crown&&!p.robot){
    // Hands are full. Throw the crown instead.
    r.world.toss.push({x:p.x,z:p.z,y:p.y+1.5,vx:Math.sin(p.angle)*9,vz:Math.cos(p.angle)*9,vy:4.4,value:p.crown,by:p.id,at:now});
    p.crown=0;p.swing=now;p.swingAngle=p.angle;p.weapon='';p.hand=1;return;
  }
  // Match the contact pose at four fixed steps. A short lunge closes the last gap.
  p.block=0;
  p.riposte=p.counter>now?now:0;p.counter=0;
  p.upper=!p.item&&!heavy&&p.vy>1&&p.y>levelAt(p)+.03?now:0;
  p.hand=p.robot||WEAPONS[p.item]||heavy?1:p.item?-1:-(p.hand||-1);
  p.weapon=!p.robot&&WEAPONS[p.item]?p.item:'';
  Object.assign(p,{swing:now,swingAngle:p.angle,heavy:heavy?now:0,blow:now+80,run:0,slide:0});
  const arm=WEAPONS[p.weapon]||FIST,q=target(r,p,now,arm.reach+1.3,Math.max(.6,arm.arc))[0];
  if(q){
    const d=distance(p,q)||1,push=Math.min(7.5,Math.max(0,d-1.3)*7);
    p.dx+=(q.x-p.x)/d*push;p.dz+=(q.z-p.z)/d*push;
  }
}
// Rivals in front of the player, nearest first. Point blank always counts.
function target(r,p,now,reach,arc,angle=p.angle){
  const sin=Math.sin(angle),cos=Math.cos(angle);
  return r.players.filter(q=>{
    if(!rival(r,p,q)||down(q,now)||q.safe>now||Math.abs(q.y-p.y)>=1.4)return false;
    const x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z);
    return d<reach&&(d<.4||(x*sin+z*cos)/d>arc);
  }).sort((a,b)=>distance(p,a)-distance(p,b));
}
// Recent authoritative poses never enter the shared snapshot. Only the
// dedicated host supplies latency, measured by nonce-matched socket pongs.
const poses=new WeakMap();
function recordPoses(r,now){
  let history=poses.get(r);
  if(!history){history=[];poses.set(r,history)}
  const row=history.length<8?[]:history.shift();
  row.at=now;
  for(let i=0;i<r.players.length;i++){
    const p=r.players[i],q=row[i]||={};
    q.id=p.id;q.x=p.x;q.y=p.y;q.z=p.z;q.up=p.up;
    q.valid=!p.out&&!p.departed&&!down(p,now)&&!(p.safe>now);
  }
  history.push(row);
}
function lateTargets(r,p,now,reach,arc,rewind){
  const history=poses.get(r);
  if(!history||!rewind)return [];
  const at=now-Math.min(90,rewind);
  const row=history.find(h=>h.at>=at);
  if(!row||row.at>=now)return [];
  const sin=Math.sin(p.swingAngle),cos=Math.cos(p.swingAngle);
  return r.players.filter((q,i)=>{
    const old=row[i];
    if(!old?.valid||old.id!==q.id||old.up!==q.up||!rival(r,p,q)||down(q,now)||q.safe>now)return false;
    if(distance(old,q)>.95||Math.abs(old.y-p.y)>=1.4||Math.abs(q.y-p.y)>=1.4)return false;
    const x=old.x-p.x,z=old.z-p.z,d=Math.hypot(x,z);
    return d<reach&&(d<.4||x*sin+z*cos>arc*d);
  }).sort((a,b)=>distance(p,a)-distance(p,b));
}
function connect(r,p,now,rewind){
  p.blow=0;
  const weapon=WEAPONS[p.weapon],arm=weapon||FIST,heavy=p.heavy===p.swing,g=closestGuard(r.world,p);
  const found=target(r,p,now,arm.reach+(heavy?.3:0),arm.arc),chain=p.chainAt>now-1700?(p.combo||0)+1:1,finish=!weapon&&!heavy&&chain%3===0;
  const counter=p.riposte===p.swing,upper=p.upper===p.swing;
  const damage=p.robot?(map.VERSION>=40?30:22):counter?30:upper?17:weapon?(heavy?arm.heavy:arm.damage):heavy?DAMAGE.smash:finish?DAMAGE.finish:DAMAGE.punch;
  if(r.world?.expedition&&heavy&&p.weapon==='hammer'){
    // The charged strike lands just ahead of the grip, like Titan Smash.
    const at=p.slam?.at===p.swing?p.slam:{x:p.x+1.45*Math.sin(p.swingAngle),z:p.z+1.45*Math.cos(p.swingAngle)};
    let landed=false;
    for(const q of r.players){
      if(!rival(r,p,q)||distance(q,at)>=4||Math.abs(q.y-p.y)>1.35)continue;
      if(hurt(r,q,now,modern?p:at,{damage:40,push:15,lift:6,stun:tuned?1000:700,by:p.id})){
        stat(p,'hits');p.struck=q.id;p.dealt=40;landed=true;
      }
    }
    for(const boss of r.world.guards||[])if(distance(boss,at)<4.6&&dent(r,p,now,boss,40))landed=true;
    for(const c of targets(r))if(c.hp>0&&!c.wait&&distance(c,at)<4){hitChest(r,c,p,50,now);landed=true}
    for(const c of r.world.crates)if(!c.wait&&distance(crates[c.i],at)<4){breakCrate(r,p,c,now);landed=true}
    if(landed){p.landed=now;p.combo=chain;p.chainAt=now;wear(p,now)}
    return;
  }
  const bossInReach=g&&distance(g,p)<Math.max(3,arm.reach+.6);
  if(bossInReach&&(!found.length||distance(g,p)<distance(found[0],p))){
    const x=g.x-p.x,z=g.z-p.z;
    const facing=x*Math.sin(p.swingAngle)+z*Math.cos(p.swingAngle);
    if((distance(g,p)<.6||facing>arm.arc*distance(g,p))&&dent(r,p,now,g,damage)){
      if(weapon)wear(p,now);
      if(finish)p.finish=now;
      p.combo=chain;p.chainAt=now;return;
    }
  }
  // Current contacts win. Never undo a block, shield, KO or respawn.
  if(!found.length&&rewind)found.push(...lateTargets(r,p,now,arm.reach+(heavy?.3:0),arm.arc,rewind));
  let any=false;
  // Give powered gauntlets their own impulse while preserving runner combos.
  const poweredFist=map.VERSION>=43&&p.robot;
  const push=poweredFist?(finish?16:13):arm.push*(counter?1.8:heavy?1.55:finish?1.5:1);
  const lift=poweredFist?(upper?8:finish?6:4.6):upper?8:heavy?4.2:finish?5.8:1.6;
  for(const q of arm.sweep?found:found.slice(0,1))if(hurt(r,q,now,p,{damage,melee:true,push,stun:heavy?520:finish?420:260,lift,by:p.id})){
    any=true;stat(p,'hits');p.struck=q.id;
  }
  if(!any){
    p.combo=0;
    if(!found.length){
      const chest=p.y<1.6&&targets(r).find(c=>{
        const d=distance(p,c);
        return c.hp>0&&!c.wait&&d<arm.reach+(heavy?.3:0)&&(d<.55||
          (c.x-p.x)*Math.sin(p.swingAngle)+(c.z-p.z)*Math.cos(p.swingAngle)>arm.arc*d);
      });
      if(chest){
        hitChest(r,chest,p,weapon||heavy?50:25,now);
        if(weapon)wear(p,now);
        return;
      }
      const c=r.world?.crates.find(c=>{
        const b=crates[c.i];
        return !c.wait&&Math.abs(p.y-floor(b))<1.6&&distance(p,b)<arm.reach&&(b.x-p.x)*Math.sin(p.angle)+(b.z-p.z)*Math.cos(p.angle)>0;
      });
      if(c)breakCrate(r,p,c,now);
    }
  }else if(finish)p.finish=now;
  if(any){p.landed=now;p.combo=chain;p.chainAt=now;p.dealt=damage;if(weapon)wear(p,now)}
}
// The client supplies only look angles. Resolve a reachable spot on the
// ground every tick during windup, then lock that point for the descent.
const DIVE_REACH=32,DIVE_EYE=1.48;
function aimedLanding(r,p,angle,pitch){
  const dx=Math.sin(angle),dz=Math.cos(angle),slope=Math.tan(pitch);
  const at=d=>({x:p.x+d*dx,z:p.z+d*dz});
  // Intersect the sight line with the actual terrain, including raised
  // shrines and stairs. Stop at the first map boundary, even over gaps.
  let reach=0,limited=true;
  for(let d=.25;d<=DIVE_REACH;d+=.25){
    const spot=at(d);
    if(!inside(spot,.55))break;
    if(p.y+DIVE_EYE+d*slope<=floor(spot)){
      let high=d;
      for(let i=0;i<6;i++){
        const mid=(reach+high)*.5;
        if(p.y+DIVE_EYE+mid*slope<=floor(at(mid)))high=mid;
        else reach=mid;
      }
      reach=high;limited=false;break;
    }
    reach=d;
  }
  // A dive drops quadratically, the spear flies straight. Clear low
  // planters in flight but never finish within a solid footprint.
  const end=floor(at(reach)),hammer=p.item==='hammer';
  let safe=at(0);
  const steps=Math.ceil(reach/.25);
  for(let i=1;i<=steps;i++){
    const f=i/steps,spot=at(reach*f),ground=floor(spot);
    const y=hammer?p.y+(end-p.y)*f*f:(p.y+1.4)*(1-f)+end*f;
    if(y<ground-.01||collide(spot,y,r.tricks)!==spot)break;
    if(collide(spot,ground,r.tricks)===spot)safe=spot;
    if(i===steps&&safe===spot)return {...spot,y:end,limited};
  }
  return {...safe,y:floor(safe),limited:true};
}
function airTarget(r,p,angle,pitch){
  if(map.VERSION>=35)return aimedLanding(r,p,angle,pitch);
  const dx=Math.sin(angle),dz=Math.cos(angle);
  const reach=Math.min(p.item==='hammer'?10:16,Math.max(1,(p.y+1.4-floor(p))/Math.tan(Math.max(.17,-pitch))));
  let target={x:p.x,z:p.z};
  for(let d=.25;d<=reach;d+=.25){
    const next={x:p.x+d*dx,z:p.z+d*dz};
    if(!inside(next,.55)||collide(next,floor(next),r.tricks)!==next)break;
    target=next;
  }
  return {...target,y:floor(target)};
}
function stepDive(r,p,u,now){
  let d=p.dive;
  const hammer=d.kind==='hammer';
  if(p.stun>now||p.netUntil>now||down(p,now)||p.item!==d.kind||p.crown){
    delete p.dive;p.charge=0;return false;
  }
  if(!d.land){
    if(Number.isFinite(u.face))p.angle=u.face;
    const pitch=Number.isFinite(u.pitch)?u.pitch:d.pitch;
    const target=airTarget(r,p,p.angle,pitch);
    p.dive=d={...d,...target,pitch};
    if(now<d.release)return true;
    const duration=hammer?380:290;
    p.dive=d={...d,land:now+duration,sx:p.x,sy:p.y,sz:p.z};
    if(!hammer){
      p.usedKind='spear';p.used=now;p.charge=0;
      wear(p,now,p.ammo||1);
      (r.world.plunges??=[]).push({...d,by:p.id});
      delete p.dive;
      return false;
    }
  }
  const f=Math.min(1,(now-d.release)/(d.land-d.release));
  p.x=d.sx+(d.x-d.sx)*f;p.z=d.sz+(d.z-d.sz)*f;
  p.y=d.sy+(d.y-d.sy)*f*f;
  if(f===1){
    delete p.dive;
    strike(r,p,now,true);
    p.dx=p.dz=p.vy=0;p.rushReady=now+2000;
    p.slam={x:p.x,z:p.z,at:now};
    p.grounded=now;p.double=0;p.dashed=false;
  }
  return true;
}
function resolvePlunges(r,now){
  const w=r.world;
  if(!w?.plunges?.length)return;
  w.plunges=w.plunges.filter(d=>{
    if(now<d.land)return true;
    if(!d.hit){
      d.hit=now;
      const p=r.players.find(a=>a.id===d.by);
      if(p){
        for(const q of r.players){
          if(!rival(r,p,q)||distance(q,d)>=4||Math.abs(q.y-d.y)>1.6)continue;
          if(hurt(r,q,now,d,{damage:50,push:7,stun:1500,lift:4,by:p.id})){
            stat(p,'hits');p.struck=q.id;p.dealt=50;p.landed=now;
          }
        }
        for(const g of w.guards||[])if(distance(g,d)<4.6)dent(r,p,now,g,50);
        for(const c of targets(r))if(c.hp>0&&!c.wait&&distance(c,d)<4)hitChest(r,c,p,50,now);
      }
    }
    return now<d.land+650;
  });
}
function act(r,p,op,now,pitch){
  if(p.returnTrip||p.dive)return;
  if(p.robot&&op!=='jump')return robotAction(r,p,op,now);
  if(op==='grab'){
    const s=dockFor(r.world,p,now);
    if(s){
      board(r,p,s,now);
      return;
    }
  }
  if(p.rocketUntil>now){
    if(op==='jump'){
      endRide(p,now);
      p.vy=5.6;p.dx*=.52;p.dz*=.52;p.double=now;
    }
    return;
  }
  if(p.throwAt||p.rushAt||p.rushDue)return;
  if(op==='swap'||op==='replace'){
    if(!p.spare||p.blow||p.charge)return;
    if(op==='swap'){
      [p.item,p.spare]=[p.spare,p.item];
      [p.ammo,p.spareAmmo]=[p.spareAmmo,p.ammo];
    }else{
      const crate=nearbyGear(r.world,p);
      if(crate){p.item='';takeGear(p,crate,now,r.world)}
    }
    return;
  }
  if(op==='block'){
    if(!p.blow&&!p.crown&&!(p.guarded>now-1350)){
      p.guarded=p.block=now;p.blockAngle=p.angle;p.charge=0;p.slide=0;
    }
    return;
  }
  if(op==='revive'){
    const q=patient(r,p,now);
    if(q&&!(p.aided>now-5000)&&!p.blow){
      Object.assign(q,{hp:maxHP(q),ko:0,stun:0,safe:now+SAFE,up:now,revived:now,dx:0,dz:0,vy:0});
      p.aided=now;
    }
    return;
  }
  if(op==='jump'){
    const ground=levelAt(p);
    const pad=modern?map.launcherAt(p):-1;
    if(pad>=0&&p.y<=ground+.05&&!(p.netUntil>now)&&!p.blow&&!p.charge&&!p.rushAt&&!p.rushDue&&!p.throwAt&&!p.hook){
      p.returnTrip={at:now,x:p.x,z:p.z,i:pad};
      p.slide=p.buffer=p.dx=p.dz=p.vy=0;
      delete p.riding;delete p.grounded;
      return;
    }
    if(!(p.vy>0)&&(p.y<=ground+.01||p.grounded>now-110)){
      p.vy=7.9;delete p.grounded;
    }else if(!p.double&&!(p.vy<0&&p.y-ground<.55)){
      p.double=now;p.vy=map.VERSION>=34&&p.bounce>now-1000?Math.max(p.vy,7.5):7.5;p.wall=0;delete p.grounded;
    }else if(p.dashed||(p.vy<0&&p.y-ground<.55)){
      // A press just before landing still counts.
      p.buffer=now;
    }else{
      p.dashed=true;p.dash=now;p.vy=Math.max(p.vy,2.7);
      const l=Math.hypot(p.dx||0,p.dz||0);
      p.dashX=l>.5?p.dx/l:Math.sin(p.angle);p.dashZ=l>.5?p.dz/l:Math.cos(p.angle);
    }
    return;
  }
  if(op==='grab'){
    if(p.blow)return;
    if(map.VERSION>=34&&r.world?.impactGear&&p.y>levelAt(p)+.35&&(p.item==='hammer'||p.item==='spear')){
      if(p.hook||p.crown||p.netUntil>now||p.swing>now-cool(p)||
        (p.item==='hammer'?p.rushReady>now:p.used>now-450))return;
      p.dive={kind:p.item,release:now+CHARGE_MS,pitch:-.48};
      p.charge=now;p.slide=p.dash=p.wall=p.buffer=p.dx=p.dz=p.vy=0;
      delete p.grounded;
      return;
    }
    if(p.item==='hammer'&&r.world?.impactGear){
      if(!p.crown&&!(p.rushReady>now)&&!(p.netUntil>now)&&!(p.swing>now-cool(p))){
        if(modern){
          if(p.y>levelAt(p)+.05||p.vy>0)return;
          p.slide=p.dash=p.buffer=0;
        }
        p.rushDue=now+CHARGE_MS;p.charge=now;
      }
      return;
    }
    if(p.item==='spear'&&r.world?.chargedGear){
      if(!(p.used>now-450)){p.throwAt=now+CHARGE_MS;p.charge=now}
      return;
    }
    if(p.item){useItem(r,p,now,pitch);return}
    if(!map.legacyPlatforms)return;
    const island=shrines.findIndex(s=>distance(s,p)<1.44);
    if(island>=0&&p.y>=.85){
      if(r.flare[island]+7500<=now)r.flare[island]=now;
      return;
    }
    return;
  }
  if(op==='slide'){
    if(p.y>levelAt(p)+.05||p.lastSlide>now-1150||p.blow)return;
    let speed=Math.hypot(p.dx||0,p.dz||0);
    // A stationary slide goes where the player is looking.
    if(speed<1.5){speed=1;p.dx=Math.sin(p.angle);p.dz=Math.cos(p.angle)}
    const v=Math.max(9.6,speed*1.15);
    Object.assign(p,{slide:now,lastSlide:now,dx:p.dx/speed*v,dz:p.dz/speed*v,charge:0,tackled:0});
    return;
  }
  const busy=p.swing>now-cool(p)&&!(p.counter>now);
  if(p.item==='hammer'&&r.world?.impactGear){
    if(!busy&&(op==='punch'||op==='smash'))strike(r,p,now,false);
    return;
  }
  if(op==='charge'&&!busy){p.charge=now;return}
  if(op==='punch'&&!busy)strike(r,p,now,false);
  if(op==='smash'&&!busy)strike(r,p,now,p.bot||(p.charge>0&&now-p.charge>=chargeTime(p,r.world)));
}
// Wind includes travel to first contact. Freeze the footprints at cast start.
// Existing rooms without a kind finish on their original three-move rotation.
const rotations={
  golden:['titan','rocket','barrage','rush','judgment'],
  obsidian:['beam','crystal','gravity','blink','dimension'],
  legacy:['slam','meteor','rift']
};
const casts={
  titan:{cue:'Titan Smash · Jump!',range:2.3,r:3.05,wind:1590,jump:true},
  rocket:{cue:'Rocket Fist · Dodge!',range:16,r:1.95,wind:1370,flight:340},
  barrage:{cue:'Solar Barrage · Move!',range:15,r:1.55,wind:1880,flight:680},
  rush:{cue:'Bull Rush · Sidestep!',range:10,r:1.75,wind:1460,flight:400,line:true},
  judgment:{cue:'Divine Judgment · Run!',range:16,r:3.8,wind:2140,flight:460},
  beam:{cue:'Void Beam · Sidestep!',range:12,r:1.45,wind:1970,flight:520,line:true},
  crystal:{cue:'Crystal Eruption · Move!',range:13,r:2.45,wind:1370,flight:210},
  gravity:{cue:'Black Hole · Run!',range:15,r:3.1,wind:2110,flight:720},
  blink:{cue:'Shadow Blink · Dodge!',range:13,r:2.2,wind:1310,flight:530},
  dimension:{cue:'Dimensional Rift · Run!',range:16,r:3.65,wind:2270,flight:550},
  slam:{cue:'Slam · Jump!',range:2.3,r:3.05,wind:950,jump:true},
  meteor:{cue:'Meteor · Move!',range:16,r:2.35,wind:1500},
  rift:{cue:'Rift · Sidestep!',range:11,r:1.65,wind:1250,line:true}
};
// Keep the existing snapshot format. The locked endpoints stay fixed even
// while Bull Rush moves the attacker. Extend to the old outermost edges.
function castLane(g){
  if((g?.skill!=='beam'&&g?.skill!=='rush')||!g.zones||g.zones.length<2)return null;
  const first=g.zones[0],last=g.zones[g.zones.length-1];
  const d=distance(first,last);
  if(!d)return null;
  return {x:(first.x+last.x)/2,z:(first.z+last.z)/2,
    dx:(last.x-first.x)/d,dz:(last.z-first.z)/d,half:d/2+first.r,r:first.r};
}
function castZone(g,p,pad=0){
  const lane=castLane(g);
  if(!lane)return g?.zones?.find(v=>distance(p,v)<v.r+pad);
  const x=p.x-lane.x,z=p.z-lane.z;
  return Math.abs(x*lane.dx+z*lane.dz)<lane.half+pad&&
    Math.abs(x*lane.dz-z*lane.dx)<lane.r+pad?lane:null;
}
// Signed distance along the warning rectangle. The eye and the hit test
// use the same sweep, including both ends of the lane.
function beamFront(lane,ms){
  const u=Math.max(0,Math.min(1,1+ms/casts.beam.flight));
  return lane.half*(2*u*u*(3-2*u)-1);
}
function laneContact(g,r,now,dt){
  if(g.laneSpent||now<g.until-casts[g.skill].flight)return;
  const p=r.players.find(q=>q.id===g.target);
  if(!p||!live(p)||down(p,now))return;
  const lane=castZone(g,p);
  if(!lane)return;
  const along=(p.x-lane.x)*lane.dx+(p.z-lane.z)*lane.dz;
  const rush=g.skill==='rush';
  if(rush){
    // Resolve before body separation can carry the runner past the far edge.
    const ahead=(p.x-g.x)*lane.dx+(p.z-g.z)*lane.dz;
    if(ahead>GUARD_GAP||ahead< -GUARD_GAP)return;
  }else{
    const ms=now-g.until;
    if(along<beamFront(lane,ms-dt*1000)-.35||along>beamFront(lane,ms)+.35)return;
  }
  g.laneSpent=true;
  hurt(r,p,now,{x:p.x-lane.dx,z:p.z-lane.dz},
    {damage:25,push:rush?13:9,stun:640,lift:rush?7:4.6,by:g.owner||'guard'});
}
function startCast(g,mark,now){
  const rotation=rotations[g.kind]||rotations.legacy,cycle=g.cycle||0;
  const skill=rotation[cycle],cast=casts[skill],d=distance(g,mark);
  if(d>cast.range)return;
  delete g.laneSpent;
  const angle=Math.atan2(mark.x-g.x,mark.z-g.z),x=Math.sin(angle),z=Math.cos(angle);
  const zones=[],zone=(x,z)=>zones.push({x,z,r:cast.r});
  if(cast.jump)zone(g.x,g.z);
  else if(cast.line){
    const length=skill==='rush'?Math.min(10,d+1):12;
    for(let i=1;i<=6;i++)zone(g.x+length*i*x/6,g.z+length*i*z/6);
  }else if(skill==='barrage'){
    for(const offset of [0,-2.3,2.3])zone(mark.x+offset*z,mark.z-offset*x);
  }else zone(mark.x,mark.z);
  if(skill==='rush'||skill==='blink'){
    const end=skill==='rush'?zones[5]:contain({x:mark.x+2*x,z:mark.z+2*z});
    g.travel={x:g.x,z:g.z,toX:end.x,toZ:end.z};
  }else delete g.travel;
  Object.assign(g,{angle,skill,zones,cycle:(cycle+1)%rotation.length,mode:'wind',at:now,until:now+Math.round(cast.wind/(g.tier?1.2+.1*(g.tier-1):1))});
}
function travelCast(g,now){
  const {x,z,toX,toZ}=g.travel;
  const left=g.until-now,blink=g.skill==='blink';
  const progress=blink?Number(left<=350):Math.max(0,1-Math.max(0,left)/400)**2;
  const at=contain({x:x+(toX-x)*progress,z:z+(toZ-z)*progress});
  g.x=at.x;g.z=at.z;
  if(blink&&progress)g.angle=Math.atan2(g.zones[0].x-g.x,g.zones[0].z-g.z);
}
// Keep the two fixed renderer slots even when Obsidian is summoned first.
function summon(r,p,type,now){
  const w=r.world;
  if(!w.summoners||type<2)return;
  const slot=3-type,history=w.summoners[slot];
  if(history.length>=3||history.includes(p.id))return;
  const guards=w.guards??=['golden','obsidian'].map(kind=>({kind,mode:'dead',hp:0,at:0,steps:0,x:0,z:0}));
  if(guards[slot].mode!=='dead')return;
  history.push(p.id);
  const tier=history.length,maxHP=600+150*(tier-1);
  guards[slot]={kind:slot?'obsidian':'golden',owner:p.id,side:p.side,tier,maxHP,hp:maxHP,lives:1,
    x:slot?-18:18,z:0,angle:0,mode:'rise',at:now,until:now+(w.sites?BUILD_MS:2600),target:'',steps:0};
}
function guardian(r,now,dt){
  const w=r.world,left=r.end-now;
  if(!w)return;
  if(map.VERSION>=36&&w.summoners){
    if(!w.guards)return;
    for(const g of w.guards)if(g.owner&&g.hp&&!r.players.some(p=>p.id===g.owner&&live(p))){
      g.mode='dead';g.hp=0;g.target='';g.at=0;
    }
  }else if(left>WAKE)return;
  const guards=w.guards ||= [1,-1].map(s=>({kind:s===1?"golden":"obsidian",x:s*(w.expedition?18:5),z:0,angle:0,mode:'rise',at:now,until:now+2600,hp:guardHealth(r.world),lives:GUARD_LIVES,target:'',steps:0}));
  const available=r.players.filter(p=>live(p)&&!down(p,now)&&!(p.safe>now));
  // Lock telegraphed attacks first. The nearest free pair chooses first
  // when both hunters want the same runner.
  const taken=new Set();
  for(const g of guards){
    if(g.mode==='wind'&&available.some(p=>p.id===g.target))taken.add(g.target);
    else g.target='';
  }
  const hunters=guards.filter(g=>g.mode!=='dead'&&g.mode!=='daze'&&g.mode!=='wind'&&(g.mode==='hunt'||now>=g.until));
  while(hunters.length){
    let best=Infinity,hunter,mark;
    for(const g of hunters)for(const p of available){
      if(taken.has(p.id)||g.owner&&g.side===p.side)continue;
      const d=distance(g,p);
      if(d<best){best=d;hunter=g;mark=p}
    }
    if(!hunter)break;
    hunter.target=mark.id;taken.add(mark.id);hunters.splice(hunters.indexOf(hunter),1);
  }
  for(const g of guards)moveGuardian(g,r,now,dt,left);
}
function moveGuardian(g,r,now,dt,left){
  if(g.mode==='dead')return;
  if(g.netUntil>now&&g.mode==='wind'&&g.travel){
    delete g.travel;g.mode='rest';g.at=now;g.until=g.netUntil;
  }
  if(g.mode==='daze'&&now>=g.until){
    Object.assign(g,{mode:'rise',hp:guardHealth(r.world),at:now,until:now+2600});
  }
  if(g.mode==='wind'&&g.travel)travelCast(g,now);
  const sweeping=modern&&g.mode==='wind'&&(g.skill==='rush'||g.skill==='beam');
  if(sweeping)laneContact(g,r,now,dt);
  if(now>=g.until){
    if(g.mode==='wind'){
      const cast=casts[g.skill];
      Object.assign(g,{mode:'rest',at:now,until:now+Math.round(1350/(g.tier?1.2+.1*(g.tier-1):1)),slam:now});
      if(!sweeping)for(const p of r.players){
        if(p.id!==g.target||!live(p)||down(p,now)||cast.jump&&p.y-floor(p)>=.55)continue;
        const zone=castZone(g,p);
        if(zone){
          // Use the arrival side of a blink. A centred blast has no radial
          // normal, so carry the caster's momentum instead of defaulting to +Z.
          const radial=distance(p,zone);
          const directed=map.VERSION>=30&&(g.skill==='rocket'||g.skill==='blink'||radial<.001);
          const from=directed?g:g.travel||(cast.line||cast.jump?g:zone);
          // Stunned runners brake at 20 units/s². Stop at the singularity.
          const pull=map.VERSION>=30?Math.min(8,Math.sqrt(40*radial)):8;
          hurt(r,p,now,from,{damage:cast.jump?DAMAGE.guard:25,
            push:g.skill==='gravity'?-pull:g.skill==='rush'?13:9,
            stun:640,lift:g.skill==='crystal'?8:4.6,by:g.owner||'guard'});
        }
      }
      g.target='';
    }else if(g.mode!=='hunt')Object.assign(g,{mode:'hunt',at:now,until:0});
  }
  if(g.mode!=='hunt')return;
  const mark=r.players.find(p=>p.id===g.target);
  const goal=mark||gardens[(Math.floor(left/16000)+2*r.world.guards.indexOf(g))%4],to=toward(g,goal);
  const d=Math.hypot(to.x-g.x,to.z-g.z);
  if(d>.05){
    const speed=left<60000?3.15:2.65,move=Math.min(d,speed*dt);
    g.x+=(to.x-g.x)/d*move;g.z+=(to.z-g.z)/d*move;g.steps+=move;
    const face=Math.atan2(to.x-g.x,to.z-g.z);
    g.angle+=Math.atan2(Math.sin(face-g.angle),Math.cos(face-g.angle))*Math.min(1,dt*5);
  }
  if(mark)startCast(g,mark,now);
}
// A glancing hit along a curved rim can project two slots onto the same
// point. Search outward only on impact, keeping the closest free position.
function pinSlot(at,slots){
  const free=v=>slots.every(other=>distance(other,v)>=1.75);
  if(free(at))return at;
  for(let ring=1;ring<=4;ring++){
    for(let i=0;i<12*ring;i++){
      const angle=i*Math.PI/(6*ring);
      const v={x:at.x+1.84*ring*Math.sin(angle),z:at.z+1.84*ring*Math.cos(angle)};
      if(inside(v,.5)&&free(v))return v;
    }
  }
  return at;
}
// Keep hit history on the projectile so prediction and reconnects cannot
// apply a second hit. A shield blocks capture as well as damage.
function pierce(r,s,p,now,wall){
  const hit=s.hitIds ||= [],drag=s.caught ||= [];
  for(const q of r.players){
    if(!rival(r,p,q)||down(q,now)||hit.includes(q.id)||distance(q,s)>=SPEAR_RADIUS+.55||Math.abs(q.y+1-s.y)>=1.6)continue;
    hit.push(q.id);
    if(!hurt(r,q,now,{x:s.x-s.vx,z:s.z-s.vz},{damage:DAMAGE.throw,push:0,stun:2000,lift:0,by:s.by}))continue;
    stat(p,'hits');p.landed=now;p.struck=q.id;p.dealt=DAMAGE.throw;
    if(q.hp>0&&!q.netUntil&&!(q.pinUntil>now)){
      // The last runner struck is nearest the tip. Preserve their order
      // instead of pulling each new catch behind everyone already hit.
      if(r.world.impactGear)drag.unshift(q.id);
      else drag.push(q.id);
      q.skewered=now;delete q.riding;
    }
  }
  const boss=closestGuard(r.world,s);
  const stopped=boss&&distance(boss,s)<SPEAR_RADIUS+1.2&&dent(r,p,now,boss,DAMAGE.throw);
  const chest=!stopped&&s.y<floor(s)+1.75&&targets(r).find(c=>c.hp>0&&!c.wait&&distance(c,s)<SPEAR_RADIUS+.45);
  if(chest)hitChest(r,chest,p,50,now);
  const speed=Math.hypot(s.vx,s.vz)||1;
  const slots=wall&&r.world.impactGear?r.players.filter(q=>q.pinUntil>now&&live(q)&&q.hp>0):null;
  let count=0;
  for(let i=0;i<drag.length;i++){
    const q=r.players.find(v=>v.id===drag[i]);
    if(!q||!live(q)||!q.hp||q.netUntil||!q.skewered||q.skewered!==q.hit||q.by!==s.by)continue;
    // Keep a full head width between riders. Compact holes left by KOs.
    let back=r.world.impactGear ? .48+count*1.84:.32+i*.68;
    if(r.world.impactGear&&!wall){
      // Let the shaft catch up before pulling the next runner forward.
      const lag=((s.x-q.x)*s.vx+(s.z-q.z)*s.vz)/speed;
      back=Math.min(back,lag);
    }
    count++;
    let at=contain({x:s.x-s.vx/speed*back,z:s.z-s.vz/speed*back});
    if(slots){
      at=pinSlot(at,slots);
      slots.push(at);
    }
    Object.assign(q,{x:at.x,z:at.z,y:Math.max(floor(at),s.y-1.15),dx:0,dz:0,vy:0});
    // Long carries can outlast the original stun. Keep the rider attached
    // until the next simulation tick without resetting the full stun in flight.
    if(fullRange)q.stun=Math.max(q.stun,now+STEP);
    if(wall){
      q.pinned=now;q.stun=now+2000;
      if(r.world.impactGear)q.pinUntil=q.stun;
    }
  }
  if(wall&&count&&r.world.impactGear){
    Object.assign(s,{pinAt:now,until:now+2000,vy:0,y:Math.max(floor(s)+.78,s.y-.47)});
    return true;
  }
  return !wall&&!stopped&&!chest&&now<s.until;
}
function objects(r,now,dt){
  const w=r.world;
  if(!w)return;
  shots(r,now,dt);
  if(w.stations?.length)w.stations=w.stations.filter(s=>now<s.until);
  w.peels=w.peels.filter(b=>b.until>now);
  for(const c of w.crates)if(c.wait<=now){delete c.wait;delete c.exposed}
  for(let i=w.toss.length-1;i>=0;i--){
    const t=w.toss[i];
    // A thrown crown bounces off the arena wall.
    const to={x:t.x+t.vx*dt,z:t.z+t.vz*dt};
    if(inside(to,.4))Object.assign(t,to);else{t.vx*=-.5;t.vz*=-.5}
    t.vy-=14*dt;t.y+=t.vy*dt;
    const q=r.players.find(q=>live(q)&&!down(q,now)&&!(q.stun>now)&&(q.id!==t.by||now-t.at>900)&&distance(q,t)<1.15&&Math.abs(q.y+1-t.y)<1.3);
    if(q){q.crown=(q.crown||0)+t.value;q.jackpot=now;q.pick=now;w.toss.splice(i,1);continue}
    if(t.y<=floor(t)+.3&&t.vy<0){r.loot.push({...place(t),value:t.value,crown:true,hold:now});w.toss.splice(i,1)}
  }
}
function deposit(r,p,now,ms){
  // In teams, the crown only counts on your own half of the bank.
  const crown=!r.team||!p.crown||(p.side?p.x>=0:p.x<=0)?p.crown||0:0,total=p.bag+crown;
  // A blow never undoes progress, and stepping off only pauses it. Only a
  // knockout starts the count again.
  if(!total||!bank(p)||down(p,now)){p.pour=0;return}
  p.pour ||= now;p.fill=(p.fill||0)+ms;
  if(p.fill<POUR)return;
  const gain=Math.round(total*(total>=200?1.5:total>=100?1.25:1));
  p.score+=gain;p.gain=gain;p.banked=now;p.pour=0;p.fill=0;p.bag=0;
  if(crown){p.crown=0;p.crowned=(p.crowned||0)+1}
  if(gain>(p.st?.best||0)){stat(p,'best',0);p.st.best=gain}
}
// Single-use gold Cache. A rival in the circle freezes the countdown.
function objectives(r,now,ms){
  const w=r.world,elapsed=now-r.start;
  const round=Math.floor(elapsed/50000);
  if(round>0&&round<=4&&round!==w.round){
    w.round=round;
    const at=r.start+round*50000;
    w.drop={i:((w.dropSeed||0)+round)%4,at,progress:0,side:-1};
    const mark=wealth(r,now,40);
    w.wanted=mark&&r.players.some(q=>rival(r,mark,q))?mark.id:'';w.expiry=at+30000;
  }
  if(w.wanted&&(now>=w.expiry||!r.players.some(p=>p.id===w.wanted&&live(p))))w.wanted='';
  const d=w.drop;
  if(!d)return;
  if(now>=d.at+24000){delete w.drop;return}
  if(now<d.at+2500)return;
  const near=r.players.filter(p=>live(p)&&!down(p,now)&&p.y-floor(p)<.7&&distance(p,drops[d.i])<2.1);
  const first=near[0];
  d.contested=near.some(q=>q.side!==first.side);
  if(!first){d.progress=0;d.side=-1;return}
  if(d.contested)return;
  if(d.side!==first.side){d.side=first.side;d.progress=0}
  d.progress+=ms;
  if(d.progress>=2000){
    const taker=near.reduce((a,b)=>distance(a,drops[d.i])<distance(b,drops[d.i])?a:b);
    taker.bag+=w.expedition?150:100;taker.boost=now+3500;taker.cache=now;delete w.drop;
  }
}
// Run along a solid rim while airborne. The test ahead skips open garden gates.
function wallRun(p,v,now){
  if((!v.x&&!v.z)||p.y-floor(p)<.24||p.vy>3||p.wallUntil>now||p.dash>now-190)return;
  const garden=gardenAt(p),center=garden<0?origin:gardens[garden];
  const l=distance(p,center);
  if(l<(garden<0?arenaRadius:gardenRadius)-1.15)return;
  const x=(p.x-center.x)/l,z=(p.z-center.z)/l;
  if(inside({x:p.x+x*1.3,z:p.z+z*1.3}))return;
  const tangent=v.z*x-v.x*z;
  if(Math.abs(tangent)<1.7)return;
  if(!p.wall)p.wall=now;
  if(now-p.wall>=850){p.wallUntil=now+1000;return}
  p.wallSide=Math.sign(tangent);p.wallTick=now;
  p.dx=-z*p.wallSide*8+x*.9;p.dz=x*p.wallSide*8+z*.9;p.vy=.18;
}
const SPRING_COOLDOWN=10000,SPRING_HOLD=3000;
function sealed(pad,now){
  return map.VERSION>=36&&pad.owner!=null&&now<pad.sealed+SPRING_HOLD;
}
const canRestore=(p,now)=>p.hp>0&&p.hp<maxHP(p)&&p.y<=.05&&!(p.stun>now)&&
  now-Math.max(p.hit||0,p.swing||0,p.used||0,p.tackled||0)>=1500;
function recover(r,p,now,dt,restoring){
  if(p.hull!=null)return;
  const field=p.hp>0&&p.hp<maxHP(p)&&fieldFor(r,p,now);
  if((restoring||field)&&!p.healing)p.healing=now;
  if(!restoring&&!field&&p.healing)p.healing=0;
  if(p.hp>0&&p.hp<maxHP(p)){
    const rate=restoring?30:field?FIELD.rate:now-(p.hit||0)>REST?14:0;
    p.hp=Math.min(maxHP(p),p.hp+rate*dt);
  }
}
// Resolve after all moves so a later seat cannot walk into a sealed spring.
// Retain the occupant, then use distance and stable ID for same-tick arrivals.
function resolveSprings(r,now,dt){
  const pads=r.world.springs;
  for(let i=0;i<springs.length;i++){
    const s=springs[i],pad=pads[i];
    if(pad.until>now)continue;
    let owner=null,best=springRadius;
    for(const p of r.players){
      if(!live(p)||p.hull!=null)continue;
      if(p.id===pad.owner&&p.hp>0&&sealed(pad,now)){
        owner=p;break;
      }
      // Seal on arrival, even during the post-combat healing delay.
      // The owner keeps the reservation through a jump or stagger.
      if(r.world.expedition){
        if(!(p.hp>0&&(p.hp<maxHP(p)||map.VERSION>=36&&p.id===pad.owner))||p.y>.3&&p.id!==pad.owner)continue;
      }else if(!canRestore(p,now))continue;
      const d=distance(p,s);
      if(d>springRadius)continue;
      if(p.id===pad.owner){owner=p;break}
      if(!owner||d<best||d===best&&p.id<owner.id){owner=p;best=d}
    }
    if(owner&&owner.id!==pad.owner)pad.sealed=now;
    pad.owner=owner?.id??null;
    if(!owner)continue;
    if(sealed(pad,now)){
      const limit=map.VERSION>=41?springRadius-.5:springRadius-.1;
      const d=distance(owner,s),k=Math.min(1,limit/(d||1));
      owner.x=s.x+(owner.x-s.x)*k;owner.z=s.z+(owner.z-s.z)*k;
      owner.y=floor(owner);owner.vy=0;
      if(map.VERSION<41||pad.sealed===now||owner.stun>now||owner.pinUntil>now)owner.dx=owner.dz=0;
      else if(k<1){
        const x=(owner.x-s.x)/limit,z=(owner.z-s.z)/limit;
        const outward=Math.max(0,owner.dx*x+owner.dz*z);
        owner.dx-=x*outward;owner.dz-=z*outward;
      }
      delete owner.hook;delete owner.dive;endRide(owner,now);endRush(owner,now);
    }
    for(const p of r.players){
      if(!live(p)||p===owner)continue;
      const height=r.world.expedition?0:Math.max(0,p.y-springBubble.center);
      if(height>=springBubble.radius)continue;
      const d=distance(p,s),edge=Math.sqrt(springBubble.radius**2-height**2)+springBubble.clearance;
      if(d>=edge)continue;
      const x=d?(p.x-s.x)/d:1,z=d?(p.z-s.z)/d:0;
      // Retain the first touch across snapshots. Holding against the wall
      // must not replay a hit on every tick.
      if(!p.springPush||p.springPush.start!==pad.sealed||p.springPush.i!==i){
        p.springPush={i,start:pad.sealed,at:now,d,x,z};
      }
      p.x=s.x+edge*x;p.z=s.z+edge*z;
      if(r.world.expedition){
        delete p.hook;delete p.riding;delete p.skewered;
        if(p.rocketUntil>now)endRide(p,now);
      }
      // Cancel inward motion but keep tangential movement along the shell.
      const speed=(p.dx||0)*x+(p.dz||0)*z;
      // Redirect a head-on walk around an occupied shell. Leave glancing
      // approaches, outward motion and the initial ejection alone.
      if(map.VERSION>=41&&d>=springRadius&&speed<-.25&&!(p.stun>now)){
        const tangent=p.dz*x-p.dx*z;
        const turn=(tangent<0?-1:1)*Math.max(0,-speed*.65-Math.abs(tangent));
        p.dx-=turn*z;p.dz+=turn*x;
      }
      const push=Math.max(0,(d<springRadius?5:0)-speed);
      p.dx=(p.dx||0)+push*x;p.dz=(p.dz||0)+push*z;
    }
  }
  for(const p of r.players){
    if(!live(p))continue;
    const touch=p.springPush;
    if(touch&&(pads[touch.i].owner==null||pads[touch.i].owner===p.id||
        now-touch.at>500&&distance(p,springs[touch.i])>springBubble.radius+.68))delete p.springPush;
    const pad=pads.find(s=>s.owner===p.id);
    recover(r,p,now,dt,!!pad&&(!r.world.expedition||canRestore(p,now)));
    if(pad&&p.hp>=maxHP(p)&&!sealed(pad,now)){
      pad.owner=null;pad.until=now+SPRING_COOLDOWN;
      p.healing=0;
    }
  }
}
// Fast lanes follow the four diagonal approaches and decks in either direction.
// Only accelerate along the route, keeping lateral dodges and bank fights unchanged.
function islandLane(p,v,fast){
  const x=Math.abs(p.x),z=Math.abs(p.z),along=(x+z)*Math.SQRT1_2;
  if(along<(fast?(modern?6:7):12)||along>(fast?(modern?41:43):39)||Math.abs(x-z)*Math.SQRT1_2>8)return false;
  const forward=Math.sign(p.x)*v.x+Math.sign(p.z)*v.z;
  return forward*forward>1.28*(v.x*v.x+v.z*v.z);
}
// Lock the lane on release. Check each fixed step so even a narrow target
// can stop the rush. The regular hammer swing owns contact, ammo and damage.
function solid(r,p,next){
  return r.world?.solidGear?collide(next,p.y,r.tricks):next;
}
function rushHammer(r,p,now,dt){
  const a=p.angle=p.rushAngle,x=Math.sin(a),z=Math.cos(a);
  const next={x:p.x+22*dt*x,z:p.z+22*dt*z};
  const ahead=q=>{
    const along=(q.x-p.x)*x+(q.z-p.z)*z;
    return along>=0&&along<=1.7&&Math.abs((q.x-p.x)*z-(q.z-p.z)*x)<1.65;
  };
  const stop=modern&&onShrine(next)&&!onShrine(p)||now-p.rushAt>=400||solid(r,p,next)!==next||!inside(next,.5)||p.netUntil>now||
    r.players.some(q=>rival(r,p,q)&&!down(q,now)&&!(q.safe>now)&&Math.abs(q.y-p.y)<1.4&&ahead(q))||
    r.world.guards?.some(g=>g.hp>0&&ahead(g))||targets(r).some(c=>c.hp>0&&!c.wait&&ahead(c));
  if(stop){
    strike(r,p,now,true);
    if(modern){
      const hit=contain({x:p.x+1.45*x,z:p.z+1.45*z});
      p.slam={x:hit.x,z:hit.z,at:now};
    }
    endRush(p,now);
    p.dx=p.dz=0;
  }else{
    p.dx=22*x;p.dz=22*z;
  }
}
function moveRunner(r,p,u,now,dt,left,w,decks,trick,garden){
  // Everything below changes speed gradually, so running has weight, and
  // slides, dashes and swings carry into the next move.
  const ease=(x,z,rate)=>{
    const ax=x-(p.dx||0),az=z-(p.dz||0),l=Math.hypot(ax,az),k=l?Math.min(1,rate*dt/l):0;
    p.dx=(p.dx||0)+ax*k;p.dz=(p.dz||0)+az*k;
  };
  if(p.rushAt&&(p.stun>now||p.item!=='hammer'))endRush(p,now);
  if(p.rushAt)rushHammer(r,p,now,dt);
  else if(modern&&p.blow&&p.slam?.at===p.swing)p.dx=p.dz=0;
  else if(p.stun>now)ease(0,0,p.slip>now-780?6:20);
  else{
    const steer=u.path?direction(u.path,now-dt*500):u,v=velocity(steer,haul(p)),moving=!!(v.x||v.z),onGround=p.y<=levelAt(p)+.02;
    // Running builds into a sprint over the first second.
    p.run=moving&&!(p.charge>now-3000)?Math.min(1000,(p.run||0)+dt*1000):0;
    const lane=w?.islandRush&&moving&&islandLane(p,v,w.expedition);
    // Blend back to walking speed before the steps, including boosted approaches.
    const approach=tuned&&w?.expedition&&garden>=0;
    const weight=approach?Math.min(1,Math.max(0,(distance(p,gardens[garden])-3)/8)):1;
    const sprint=lane?(w.expedition?(tuned?1.24+1.46*weight:modern?4:2.85):2.05):1.24;
    const boost=lane?(w.expedition?(tuned?1.24+1.66*weight:modern?4.2:3.1):2.35):1.75;
    const speed=(powered(p,0,now)?1.2:1)*(p.boost>now?boost:1+(sprint-1)*p.run/1000)*(p.charge>now-3000?.72:1)*(p.bot&&r.easy?.88:1);
    if(moving&&p.y-floor(p)<.4&&!(p.boost>now)&&routes.some(b=>(b.pad.x-p.x)**2+(b.pad.z-p.z)**2<1.65))p.boost=now+1350;
    if(p.dash>now-190){p.dx=p.dashX*12.5;p.dz=p.dashZ*12.5}
    else if(p.slide>now-SLIDE){
      ease(v.x*.7,v.z*.7,onGround?8.5:4);
      // Sliding through someone takes their legs.
      if(onGround&&!p.tackled)for(const q of target(r,p,now,1.15,.1,Math.atan2(p.dx,p.dz))){
        p.tackled=now;if(hurt(r,q,now,p,{damage:DAMAGE.tackle,push:5,stun:520,lift:3.2,by:p.id})){stat(p,'hits');p.landed=now;p.struck=q.id;p.dealt=DAMAGE.tackle}break;
      }
    }else if(!onGround)ease(v.x*speed,v.z*speed,moving?15:4);
    else ease(v.x*speed,v.z*speed,approach&&!moving&&weight<.6?60:trick===2&&!(modern&&map.sealAt(p)>=0)?8:moving?46:38);
    if(!onGround)wallRun(p,v,now);
    if(!p.blow){
      if(Number.isFinite(u.face))p.angle=u.face;
      else if(moving&&!u.horizon&&!(p.swing>now-300))p.angle=Math.atan2(v.x,v.z);
    }
  }
  if(p.wallTick!==now&&p.wall)p.wall=0;
  // Keep the direct bridge approach sheltered. Gusts still sweep the side paths.
  const sheltered=tuned&&trick===1&&(Math.abs(Math.abs(p.x)-Math.abs(p.z))<2||distance(p,gardens[garden])<3);
  const gust=!sheltered&&!p.rushAt&&!(modern&&p.blow)&&trick===1&&!(modern&&map.sealAt(p)>=0)&&!(p.stun>now)?wind(left):null;
  const {x,z}=solid(r,p,contain({x:p.x+(p.dx+(gust?.x||0))*dt,z:p.z+(p.dz+(gust?.z||0))*dt}));
  const shrine=onShrine({x,z});
  const follow=!p.vy&&p.y<=terrace(p)+.01;
  // Climb the lip automatically when walking into a raised shrine.
  if(shrine&&p.y===0&&!p.vy&&!(p.stun>now))p.vy=7.2;
  // Hang a little at the top of a jump, then come down quickly.
  p.vy=(p.vy||0)-(Math.abs(p.vy||0)<1.5?16:p.vy<0?28:21)*dt;
  p.y+=p.vy*dt;
  if(!shrine||p.y>=.85){
    p.x=x;p.z=z;
    // Stay planted on descending treads without pulling jumps down.
    if(follow&&!shrine)p.y=terrace(p);
  }
  const deck=decks.findIndex(d=>distance(d,p)<1.27);
  if(deck>=0&&p.vy<=0&&p.y<=DECK_HEIGHT)p.riding=deck;
  else if(p.riding>=0)delete p.riding;
  const ground=levelAt(p);
  if(p.y<=ground){
    p.y=ground;p.vy=0;p.grounded=now;p.dashed=false;p.double=0;
    if(p.buffer>now-140&&!(p.stun>now)){p.buffer=0;p.vy=7.9;delete p.grounded}
    // Keep the source on the launch event even after a fast runner
    // has already left the mushroom in the next network snapshot.
    const pad=w?.pads?.findIndex(m=>distance(m,p)<.8);
    if(pad>=0&&!(modern&&(p.rushDue||p.rushAt))){p.vy=PAD_SPEED;p.bounce=now;p.bouncePad=pad;delete p.grounded}
  }
  if(!(p.netUntil>now)&&p.slide>now-SLIDE&&!(p.warp>now-3000)&&p.y-ground<.4){
    const gate=passages.findIndex(a=>distance(a,p)<1.45);
    if(gate>=0){
      const exit=(gate+2)%4;
      const destination=point(exit,arenaRadius-3);
      p.y=floor(destination);
      Object.assign(p,destination,{warp:now,angle:Math.atan2(axes[gate][0],axes[gate][1]),dx:0,dz:0,slide:0});
    }
  }
  restrain(p,now);
  deposit(r,p,now,dt*1000);
}
// Authoritative and predicted rides use the same fixed-step arc and turn rate.
// Releasing the stick coasts along the last heading. The first solid contact consumes the ride.
function flyRocket(r,p,u,now,dt){
  const stick=u.path?direction(u.path,now-dt*500):u;
  const age=now-p.launch;
  if(!u.horizon&&(stick.x||stick.z)){
    const delta=Math.atan2(stick.x,stick.z)-p.angle;
    p.angle+=Math.max(-5*dt,Math.min(5*dt,Math.atan2(Math.sin(delta),Math.cos(delta))));
  }
  const speed=15*Math.min(1,age/240,.4+(p.rocketUntil-now)/440);
  p.dx=Math.sin(p.angle)*speed;p.dz=Math.cos(p.angle)*speed;
  const next={x:p.x+p.dx*dt,z:p.z+p.dz*dt},pos=solid(r,p,contain(next));
  p.x=pos.x;p.z=pos.z;
  const crash=pos!==next||
    r.players.some(q=>rival(r,p,q)&&!down(q,now)&&Math.abs(q.y-floor(pos))<2&&distance(q,pos)<1.28)||
    r.world.guards?.some(g=>!['rise','dead','daze'].includes(g.mode)&&distance(g,pos)<2);
  if(crash){
    endRide(p,now);
    p.rocketCrash=now;p.dx=p.dz=0;p.vy=3.6;
    blast(r,pos,3.1,50,p.id,now,'rocket');
    return;
  }
  const hop=Math.min(1,age/340);
  const altitude=.98*Math.min(1,age/190)+.54*Math.sin(Math.PI*hop);
  const target=floor(pos)+altitude;
  p.y=Math.max(target,p.y-dt*7);p.vy=0;
}
// A fixed arc keeps both peers on the same path. Land outside the bank.
function returnFlight(p,now){
  const {at,x,z,i}=p.returnTrip;
  if(tuned){
    const pad=map.launchers[i],age=now-at;
    // Pull into the open barrel, then fire in a fixed arc toward the bank.
    const load=Math.min(1,age/240),u=Math.max(0,Math.min(1,(age-240)/1350));
    const scale=1-u*(1-3.5/Math.hypot(pad.x,pad.z));
    p.x=pad.x*scale+(x-pad.x)*(1-load);p.z=pad.z*scale+(z-pad.z)*(1-load);
    p.y=32*u*(1-u);p.vy=age<240?0:32*(1-2*u)/1.35;
    p.angle=Math.atan2(-pad.x,-pad.z);
    if(u===1){
      delete p.returnTrip;
      p.returned=p.grounded=now;p.vy=p.double=0;p.dashed=false;
    }
    return;
  }
  const u=Math.min(1,(now-at)/1500);
  const scale=1-u*(1-9/Math.hypot(x,z));
  p.x=x*scale;p.z=z*scale;p.y=32*u*(1-u);
  p.vy=32*(1-2*u)/1.5;p.angle=Math.atan2(-x,-z);
  if(u===1){
    delete p.returnTrip;
    p.returned=p.grounded=now;p.vy=p.double=0;p.dashed=false;
  }
}
// The simulation owns each island. A site is either a breakable altar
// or a docking pad. Never accept an owner, damage or mount ID from input.
const SUIT_MS=3400,ROBOT_HP=300,CORE_HP=300,BUILD_MS=3000,RIDE_ROBOT=30000;
function readySites(r,now){
  const w=r.world;
  w.summoners??=[[],[]];
  w.sealReady??=[0,0,0,0];
  w.sites??=map.seals.map((s,i)=>({...s,i,type:kind(r.tricks,i),hp:map.VERSION>=38||kind(r.tricks,i)>=2?CORE_HP:0}));
  for(const p of r.players){
    if(p.robot&&(!live(p)||!p.hp||(map.VERSION<43&&now>=p.robotUntil)))dismount(p);
  }
  for(const s of w.sites){
    if(s.type<2){
      if(s.pilot!=null){
        if(r.players.some(p=>p.id===s.pilot&&p.robot===(s.type?'astral':'verdant')))continue;
        delete s.pilot;
      }
      if(s.owner!=null&&(now>=s.expires||!r.players.some(p=>p.id===s.owner&&live(p)&&p.hp)))delete s.owner;
      if(map.VERSION>=38&&!s.hp&&s.owner==null&&now>=w.sealReady[s.i])s.hp=CORE_HP;
      continue;
    }
    const slot=3-s.type;
    if(!s.hp&&now>=w.sealReady[s.i]&&w.summoners[slot].length<3&&!w.guards?.[slot]?.hp)s.hp=CORE_HP;
  }
}
function targets(r){
  return r.world?.sites?r.chests.concat(r.world.sites):r.chests;
}
function crack(r,s,p,damage,now){
  const w=r.world,slot=3-s.type;
  if(map.VERSION>=42&&s.type<2&&p.robot)return;
  if(!s.hp||!p.hp||!live(p)||s.type>=2&&w.summoners[slot].includes(p.id))return;
  p.dealt=Math.min(s.hp,damage);p.struck='';p.chestHit=p.landed=s.hit=now;
  s.hp-=p.dealt;
  if(s.hp)return;
  s.broken=now;s.owner=p.id;
  w.sealReady[s.i]=now+30000;
  if(s.type<2){
    if(map.VERSION>=42){
      // A ranged final hit assembles at the pilot, even across the arena.
      endRide(p,now);endRush(p,now);
      delete p.hook;delete p.returnTrip;delete p.dive;delete p.throwAt;delete p.rushDue;
      p.blow=0;
      board(r,p,s,now);
    }else {s.built=now;s.expires=now+12000;}
    return;
  }
  if(map.VERSION<41)p.aura={kind:s.type,until:now+30000};
  summon(r,p,s.type,now);
}
function board(r,p,s,now){
  p.robot=s.type?'astral':'verdant';p.boarded=now;
  // The island recharge and the lifetime of the deployed suit are independent.
  if(map.VERSION>=43)s.pilot=p.id;
  else p.robotUntil=now+RIDE_ROBOT;
  if(map.VERSION>=38){p.hull=ROBOT_HP;p.healing=0}
  if(map.VERSION>=39){
    p.assembleUntil=now+SUIT_MS;
    if(map.VERSION<43)p.robotUntil+=SUIT_MS;
    p.safe=Math.max(p.safe||0,p.assembleUntil);
    p.dx=p.dz=p.vy=p.dash=p.run=p.buffer=p.nextAt=0;
    p.next='';p.y=floor(p);
  }
  p.slide=p.charge=p.block=0;
  delete s.owner;
  if(map.VERSION<43)r.world.sealReady[s.i]=p.robotUntil;
}
function dockFor(w,p,now){
  return !p.robot&&!p.crown&&!p.blow&&!p.charge&&!p.rushAt&&!p.rushDue&&!p.throwAt&&!p.hook&&!p.returnTrip&&!p.dive&&
    !(p.rocketUntil>now||p.netUntil>now)&&w?.sites?.find(s=>s.type<2&&s.owner===p.id&&
      now<s.expires&&distance(p,s)<3.6&&Math.abs(p.y-floor(s))<1.2);
}
function dismount(p){
  delete p.tech;delete p.techReady;delete p.assembleUntil;delete p.robot;delete p.hull;delete p.robotUntil;delete p.pulse;delete p.robotReady;
  p.blow=p.charge=0;
}
// A cast stores the original aim. Both clients and host advance the same front.
function fireTech(r,p,now){
  if(p.techReady>now)return;
  const plasma=p.robot==='astral',dx=Math.sin(p.angle),dz=Math.cos(p.angle);
  let range=0;
  for(let d=.25;d<=(plasma?24:12);d+=.25){
    const at={x:p.x+d*dx,z:p.z+d*dz};
    if(!inside(at,.1)||collide(at,plasma?p.y+1.3:floor(at),r.tricks)!==at)break;
    range=d;
  }
  if(range<.25)return;
  p.techReady=now+6000;
  p.tech={at:now,x:p.x,y:p.y,z:p.z,angle:p.angle,range,hit:[]};
}
function advanceTech(r,p,now,dt){
  const a=p.tech,plasma=p.robot==='astral',speed=plasma?40:18;
  const damage=map.VERSION>=40?(plasma?50:40):(plasma?40:24);
  const front=(now-a.at)*speed/1000;
  if(front>a.range+speed*.45){delete p.tech;return}
  const rear=front-speed*dt;
  if(rear>a.range)return;
  const dx=Math.sin(a.angle),dz=Math.cos(a.angle);
  function contact(q,id,radius=0){
    const x=q.x-a.x,z=q.z-a.z,d=dx*x+dz*z;
    if(d<Math.max(0,rear-.54-radius)||d>Math.min(a.range,front+.55+radius)||
      Math.abs(x*dz-z*dx)>(plasma?1.12:1.85)+radius||a.hit.includes(id))return false;
    if(Math.abs((q.y??floor(q))-(plasma?a.y:floor(q)))>(plasma?1.45:2.25)+radius)return false;
    a.hit.push(id);return true;
  }
  for(const q of r.players){
    if(!rival(r,p,q)||down(q,now)||!contact(q,'p'+q.id))continue;
    const push=map.VERSION>=43?(plasma?14:11.5):(plasma?10:2);
    const lift=map.VERSION>=43?(plasma?4.6:7.4):(plasma?2:5);
    if(hurt(r,q,now,a,{by:p.id,damage,stun:plasma?280:1300,push,lift})){
      p.landed=now;p.dealt=q.taken;p.struck=q.id;stat(p,'hits');
    }
  }
  for(const g of r.world.guards||[])if(g.hp&&contact(g,'g'+g.kind,.75))dent(r,p,now,g,map.VERSION>=40?damage:40);
  targets(r).forEach((c,i)=>{if(c.hp&&!c.wait&&contact(c,'c'+i,.35))hitChest(r,c,p,50,now)});
}
function robotAction(r,p,op,now){
  if(map.VERSION>=39&&op==='replace')return fireTech(r,p,now);
  if(op==='slide'){dismount(p);return}
  if(op==='punch'||op==='smash'){
    if(!(p.swing>now-600)){
      strike(r,p,now,false);
    }
    return;
  }
  if(op!=='grab'||p.robotReady>now)return;
  const pull=p.robot==='astral',radius=pull?10:7;
  p.pulse=now;p.pulseX=p.x;p.pulseZ=p.z;p.robotReady=now+(map.VERSION>=40?3000:5000);
  for(const q of r.players){
    const d=distance(p,q);
    if(!rival(r,p,q)||d>radius||Math.abs(p.y-q.y)>4)continue;
    const push=pull?-Math.sqrt(40*Math.max(0,d-1.5)):19;
    if(hurt(r,q,now,p,{by:p.id,damage:pull?25:35,push,lift:pull?3:6,stun:pull?1100:600})){
      p.landed=now;p.dealt=q.taken;p.struck=q.id;stat(p,'hits');
    }
  }
  for(const g of r.world.guards||[])if(distance(p,g)<radius)dent(r,p,now,g,40);
  for(const c of targets(r))if(c.hp&&!c.wait&&distance(c,p)<radius)hitChest(r,c,p,50,now);
}
function dock(r,now){
  const w=r.world;
  for(const p of r.players){
    if(p.aura&&(map.VERSION>=41||p.aura.until<=now))delete p.aura;
    if(map.VERSION>=38)continue;
    const i=map.sealAt(p),s=w.sites[i];
    if(!s||s.type>=2||p.robot||s.owner!=null||w.sealReady[i]>now||!live(p)||!p.hp||
       p.stun>now||p.returnTrip||p.hook||p.dive||p.rocketUntil>now||p.y>floor(p)+.05||p.vy>0){
      delete p.attune;continue;
    }
    if(p.attune?.i!==i)p.attune={i,at:now};
    if(now-p.attune.at<BUILD_MS)continue;
    Object.assign(s,{owner:p.id,built:now,expires:now+12000});
    w.sealReady[i]=now+30000;
    for(const q of r.players)if(q.attune?.i===i)delete q.attune;
  }
}
function powered(p,k,now){
  return map.VERSION<41&&p?.aura?.kind===k&&p.aura.until>now;
}
// Resolve after movement and hits. Earlier uninterrupted entries get priority.
function attune(r,now){
  const cooldown=r.world.sealReady??=[0,0,0,0];
  for(const p of r.players){
    if(p.aura&&(map.VERSION>=41||p.aura.until<=now))delete p.aura;
    const i=gardenAt(p)<0?-1:map.sealAt(p);
    if(i<0||!live(p)||down(p,now)||p.stun>now||p.returnTrip||p.hook||p.rocketUntil>now||
       p.y>floor(p)+.05||p.vy>0||cooldown[i]>now){
      delete p.attune;continue;
    }
    if(p.attune?.i!==i)p.attune={i,at:now};
    if(now-p.attune.at<2000)continue;
    p.aura={kind:kind(r.tricks,i),until:now+30000};
    if(map.VERSION>=36)summon(r,p,p.aura.kind,now);
    cooldown[i]=now+30000;
    for(const q of r.players)if(q.attune?.i===i)delete q.attune;
  }
}
function rushWindow(r,now){
  const slot=Math.floor((now-r.start)/30000),w=r.world;
  const centre=gardens[slot%4];
  let side;
  w.contested=false;
  for(const p of r.players){
    if(!live(p)||down(p,now)||p.y>floor(centre)+1.3||distance(p,centre)>=2.6)continue;
    if(side!==undefined&&side!==p.side){w.contested=true;break}
    side=p.side;
  }
  if(w.goldSlot===slot)return;
  w.goldSlot=slot;w.claimed=null;
  const gem=r.loot.find(l=>l.garden===jackpot(r.start,now));
  if(gem){
    delete gem.wait;delete gem.magnetic;delete gem.pullTo;delete gem.arrive;delete gem.pullAt;
  }
}
function claimRush(r,p,g,now){
  const w=r.world;
  if(w.claimed!=null||w.contested||p.stun>now||p.y>floor(g)+.65||
     r.players.some(q=>rival(r,p,q)&&!down(q,now)&&distance(q,g)<2.6&&q.y<floor(g)+1.3))return false;
  w.claimed=p.id;p.goldRush=now;p.score+=250;
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    r.loot.push({x:g.x+2.7*Math.cos(a),z:g.z+2.7*Math.sin(a),value:10,loose:true,fromX:g.x,fromZ:g.z,hold:now+650,until:now+10000});
  }
  return true;
}
// Resolve in the shared fixed tick so a local prediction feels the same contact.
// Keep tangential velocity for sliding around bodies. Pins and healing occupants
// hold their ground, and a moving Guardian can shove a runner out of its way.
const GUARD_GAP=1.82;
function bodies(r,now){
  const {players,world:w}=r,guards=w.guards||[];
  const active=p=>live(p)&&!down(p,now);
  const fixed=p=>p.assembleUntil>now||p.pinUntil>now||w.springs?.some(s=>s.owner===p.id);
  function shift(p,nx,nz,d){
    const next=solid(r,p,contain({x:p.x+nx*d,z:p.z+nz*d}));
    p.x=next.x;p.z=next.z;
    const inward=(p.dx||0)*nx+(p.dz||0)*nz;
    if(inward<0){p.dx-=nx*inward;p.dz-=nz*inward}
  }
  for(let pass=0;pass<3;pass++){
    let overlap=false;
    for(let i=0;i<guards.length;i++){
      const a=guards[i];if(!(a.hp>0))continue;
      for(let j=i+1;j<guards.length;j++){
        const b=guards[j],d=distance(a,b);
        if(!(b.hp>0)||d>=2.65)continue;
        const x=d?(a.x-b.x)/d:1,z=d?(a.z-b.z)/d:0,k=(2.65-d)/2;
        Object.assign(a,contain({x:a.x+x*k,z:a.z+z*k}));
        Object.assign(b,contain({x:b.x-x*k,z:b.z-z*k}));
        overlap=true;
      }
    }
    for(let i=0;i<players.length;i++){
      const p=players[i];if(!active(p))continue;
      for(let j=i+1;j<players.length+guards.length;j++){
        const boss=j>=players.length,q=boss?guards[j-players.length]:players[j];
        if(boss?!(q.hp>0)||p.y>floor(q)+3:!active(q)||Math.abs(p.y-q.y)>1.52)continue;
        const gap=boss?GUARD_GAP:.98,x=p.x-q.x,z=p.z-q.z;
        if(x*x+z*z>=gap*gap)continue;
        const d=Math.hypot(x,z),nx=d?x/d:1,nz=d?z/d:0;
        const a=fixed(p)||!boss&&p.shield>now&&q.skewered>now-2000,b=boss||fixed(q)||q.shield>now&&p.skewered>now-2000;
        if(a&&b){
          if(boss)Object.assign(q,contain({x:q.x-nx*(gap-d),z:q.z-nz*(gap-d)}));
          continue;
        }
        const amount=(gap-d)/(a||b?1:2);
        if(!a)shift(p,nx,nz,amount);
        if(!b)shift(q,-nx,-nz,amount);
        overlap=true;
      }
    }
    if(!overlap)break;
  }
}
function step(r,inputs,now,dt){
  if(map.VERSION>=37&&r.world?.expedition)readySites(r,now);
  resolvePlunges(r,now);
  if(!r.guess&&r.world?.hz===60)recordPoses(r,now);
  const left=r.end-now,w=r.world;
  if(modern&&w)rushWindow(r,now);
  for(const c of r.chests)if(c.wait<=now){
    // Seed from the shared respawn tick so prediction and server agree.
    if(c.tier!=null){
      const seed=Math.imul(c.wait+c.home*7919,0x9e3779b1);
      rollChest(c,((seed^(seed>>>16))>>>0)%100);
    }else if(c.hp!=null)c.hp=100;
    delete c.wait;delete c.open;delete c.hit;
  }
  guardian(r,now,dt);
  objects(r,now,dt);
  castNets(r,now,dt);
  const decks=map.legacyPlatforms?axes.map((_,i)=>ferry(i,now-r.start)):[];
  for(const p of r.players){
    if(p.departed)continue;
    if(map.legacyPlatforms&&p.riding>=0){
      const i=p.riding,prev=ferry(i,now-r.start-dt*1000);
      p.x+=decks[i].x-prev.x;p.z+=decks[i].z-prev.z;
    }
    if(p.out)continue;
    if(p.rocketUntil&&now>=p.rocketUntil){
      endRide(p,now);p.dx*=.48;p.dz*=.48;p.vy=0;
    }
    const input=p.bot?bot(r,p,now,dt*1000):inputs[p.id];
    const active=input&&now-input.at<(input.horizon??1250);
    const u=p.bot||active?input:{};
    // Inputs are repeated until acknowledged. Consume once, on their tick.
    // A press during a flinch waits for it to end instead of being lost.
    const press=(op,face=u.face,pitch=u.pitch)=>{
      // Acknowledge even discarded presses so prediction cannot replay them after lock-on.
      if(p.assembleUntil>now)return;
      if(w?.springs?.some(pad=>pad.owner===p.id&&sealed(pad,now))&&(op==='jump'||op==='slide'||!p.robot&&op==='grab'&&['hook','rocket','hammer'].includes(p.item)))return;
      if(!p.rocketUntil&&!p.blow&&Number.isFinite(face))p.angle=face;
      if(!(p.stun>now))act(r,p,op,now,pitch);
      else if(!down(p,now)&&op!=='charge'){p.next=op;p.nextAt=now;p.nextFace=p.angle;p.nextPitch=pitch}
    };
    if(p.next&&!(p.stun>now)){const op=p.next;p.next='';if(!p.out&&p.nextAt>now-450)press(op,p.nextFace,p.nextPitch)}
    if(u.actions){
      for(const cmd of u.actions){
        if(cmd.at>now||cmd.seq<=(p.seq||0))continue;
        p.seq=cmd.seq;press(cmd.op,cmd.face,cmd.pitch);
      }
    }else if(u.seq&&p.seq!==u.seq){
      p.seq=u.seq;press(u.op);
    }
    if(p.assembleUntil>now)continue;
    if(p.tech)advanceTech(r,p,now,dt);
    if(p.hp===0&&!down(p,now)){p.hp=maxHP(p);p.up=now}
    // Older rooms retain shared recovery and their original tick order.
    if(!w?.springs)recover(r,p,now,dt,canRestore(p,now)&&onSpring(p));
    if(p.blow&&now>=p.blow&&!(p.stun>now))connect(r,p,now,u.rewind);
    if(p.assembleUntil>now)continue;
    if(p.dive&&stepDive(r,p,u,now))continue;
    if(p.rushDue){
      if(p.stun>now||p.netUntil>now||!p.charge||p.item!=='hammer'||p.crown||down(p,now)){
        delete p.rushDue;p.charge=0;
      }else if(now>=p.rushDue){
        delete p.rushDue;
        const angle=Number.isFinite(u.face)?u.face:p.angle;
        Object.assign(p,{rushAt:now,rushAngle:angle,slide:0,block:0,charge:0,dx:0,dz:0});
      }
    }
    if(p.throwAt){
      if(p.stun>now||!p.charge||p.item!=='spear'||down(p,now)){
        delete p.throwAt;p.charge=0;
      }else if(now>=p.throwAt){
        if(Number.isFinite(u.face))p.angle=u.face;
        delete p.throwAt;p.charge=0;
        useItem(r,p,now);
      }
    }
    if(p.returnTrip){
      if(p.netUntil>now||p.stun>now)delete p.returnTrip;
      else{ returnFlight(p,now);continue }
    }
    if(p.pinUntil>now&&p.hp>0){
      p.dx=p.dz=p.vy=0;
      continue;
    }
    if(w?.springs?.some(pad=>pad.owner===p.id&&sealed(pad,now))){
      // Walk and aim inside the shell without triggering launches or dashes.
      // resolveSprings clamps the position after every player's turn.
      if(map.VERSION>=41&&!(p.stun>now)){
        const v=velocity(u.path?direction(u.path,now-dt*500):u,haul(p));
        p.dx=v.x;p.dz=v.z;p.x+=v.x*dt;p.z+=v.z*dt;
        if(!p.blow){
          if(Number.isFinite(u.face))p.angle=u.face;
          else if((v.x||v.z)&&!u.horizon&&!(p.swing>now-300))p.angle=Math.atan2(v.x,v.z);
        }
      }
      continue;
    }
    if(p.hook&&map.VERSION>=36){
      if(reel(r,p,now,dt))continue;
      delete p.hook;p.dx*=.42;p.dz*=.42;p.vy*=.55;
    }else if(p.hook){
      const d=distance(p,p.hook);
      if(now>=p.hook.until||d<.4){delete p.hook;p.vy=4.2;p.dashed=false;p.dx*=.62;p.dz*=.62}
      else{
        const move=Math.min(d,19*dt);
        p.dx=(p.hook.x-p.x)/d*19;p.dz=(p.hook.z-p.z)/d*19;
        const next={x:p.x+p.dx/19*move,z:p.z+p.dz/19*move};
        const pos=solid(r,p,next);
        if(pos!==next)delete p.hook;
        p.x=pos.x;p.z=pos.z;p.y+=(floor(p)+1.25-p.y)*Math.min(1,dt*9);p.vy=0;
        continue;
      }
    }
    const garden=gardenAt(p),trick=garden<0?-1:kind(r.tricks,garden);
    if(p.rocketUntil>now)flyRocket(r,p,u,now,dt);
    else moveRunner(r,p,u,now,dt,left,w,decks,trick,garden);
    if(p.stun>now)continue;
    if(map.legacyPlatforms&&!(p.burn>now-900)){
      const hot=p.y>=.48?null:axes.map((_,i)=>point(i,8.7)).find((v,i)=>(trap(i,left)||r.flare[i]>now-2200)&&distance(p,v)<1.23);
      const coal=trick===3&&p.y-levelAt(p)<.3?[0,1,2,3,4,5].map(k=>ring(garden,k)).find((v,k)=>tile(k,left)===2&&distance(p,v)<HOLE):null;
      if(hot||coal){
        p.burn=now;
        if(hurt(r,p,now,hot||coal,{damage:hot?DAMAGE.vent:DAMAGE.ember,push:6,stun:330,lift:3,by:hot?'vent':'ember'}))continue;
      }
    }
    if(w?.solidGear){
      for(const b of w.peels){
        if(now<b.arm||b.until<=now||distance(b,p)>1.15||Math.abs(p.y-floor(b))>.65||p.safe>now)continue;
        const owner=r.players.find(q=>q.id===b.by);
        if(!owner||!rival(r,owner,p))continue;
        b.until=0;
        blast(r,b,3,50,b.by,now,'mine');
        break;
      }
      if(p.stun>now||down(p,now))continue;
    }else if(w)for(const b of w.peels)if(b.by!==p.id&&!(b.land>now)&&b.until>now&&distance(b,p)<.62&&Math.abs(p.y-floor(b))<.3){
      b.until=0;
      if(!absorb(p,now)){
        const l=Math.hypot(p.dx,p.dz)||1;
        Object.assign(p,{slip:now,stun:now+780,dx:p.dx/l*6,dz:p.dz/l*6,vy:2.6,charge:0,blow:0,slide:0});
      }
      break;
    }
    if(!p.robot&&!p.spare){
      const crate=nearbyGear(w,p);
      if(crate)takeGear(p,crate,now,w);
    }
    const reach=p.magnet>now?(w?.chargedGear?MAGNET_RADIUS:2.9):.93,prizeAt=jackpot(r.start,now);
    for(const g of r.loot){
      if(g.wait>now||g.hold>now)continue;
      if(g.pullTo!=null){
        if(g.pullTo!==p.id||now<g.arrive)continue;
        delete g.pullTo;delete g.arrive;delete g.pullAt;g.magnetic=true;
      }else{
        if(Math.abs(g.x-p.x)>reach||distance(g,p)>=reach)continue;
        if(p.y<floor(g)-.15&&!terrace(g))continue;
        // Keep the original spawn. Only the winner of a contested pickup
        // can bank it, and only once the gem finishes its inward flight.
        if(modern&&g.garden===prizeAt&&w?.claimed==null){
          if(distance(g,p)>.93)continue;
        }else if(w?.chargedGear&&p.magnet>now&&distance(g,p)>.72){
          g.pullTo=p.id;g.pullAt=now;g.arrive=now+200+Math.round(76*distance(g,p));
          continue;
        }
      }
      const island=g.garden!==undefined&&!g.crown;
      const rush=modern&&w&&island&&g.garden===prizeAt&&w.claimed==null;
      if(rush&&!claimRush(r,p,g,now))continue;
      if(rush)g.claimAt=now;else delete g.claimAt;
      if(!rush){
        if(w?.expedition&&island){p.score+=75;p.islandBonus=now}
        if(g.crown||(!modern&&g.garden===prizeAt)){
          p.crown=(p.crown||0)+(g.crown?g.value:150);p.jackpot=now;
        }else p.bag+=Math.round(g.value*(powered(p,1,now)?1.5:1));
      }
      p.chain=p.pick>now-1600?(p.chain||0)+1:0;
      g.wait=rush?r.start+(w.goldSlot+1)*30000:now+(island?20000:g.slow||16000);p.pick=now;
    }
  }
  for(const g of r.loot)if(g.pullTo!=null){
    const owner=r.players.find(q=>q.id===g.pullTo);
    if(!owner||!live(owner)||down(owner,now)||now>g.arrive+200){
      delete g.pullTo;delete g.pullAt;delete g.arrive;
    }
  }
  r.loot=r.loot.filter(g=>g.crown?!g.wait:!g.loose||(!g.wait&&g.until>now));
  if(modern&&w?.solidGear)bodies(r,now);
  if(w?.springs&&!w.expedition)resolveSprings(r,now,dt);
  for(const p of r.players)if(p.netUntil)restrain(p,now);
  if(w?.guards)for(const g of w.guards)bindGuard(g,now);
  if(w?.sites)dock(r,now);
  else if(modern&&w&&map.VERSION<41)attune(r,now);
  if(w?.expedition&&w.springs)resolveSprings(r,now,dt);
  if(w)objectives(r,now,dt*1000);
  for(const g of r.loot)if(g.wait<=now){delete g.wait;delete g.magnetic}
  // Rooms created by the deployed v20 gateway have no durability field.
  for(const c of r.chests)if(c.hp==null&&!c.wait){
    const p=r.players.find(q=>live(q)&&!(q.stun>now)&&q.y<1&&distance(q,c)<1.25);
    if(p)openChest(r,c,p,now);
  }

}
function advance(r,inputs,now){
  if(r.phase!=='run'||now<=r.tick)return;
  // Anchor integer timestamps to the match start. Alternating 16/17 ms
  // intervals add up to exactly one second. Older and HTTP rooms keep 50 Hz.
  const hz=r.world?.hz===60?60:1000/STEP;
  // Integer tick timestamps round to the closest millisecond.
  const end=Math.floor((Math.min(r.end,now)-r.start+.5)*hz/1000);
  let index=Math.round((r.tick-r.start)*hz/1000);
  if(index<end-hz){index=end-hz;r.tick=r.start+Math.round(index*1000/hz)}
  while(index<end){
    const previous=r.tick;
    r.tick=r.start+Math.round(++index*1000/hz);
    step(r,inputs,r.tick,(r.tick-previous)/1000);
  }
  if(now>=r.end||!r.players.some(live)){
    r.phase='results';
    for(const p of r.players){p.score+=haul(p);p.bag=0;p.crown=0}
  }
}

// Rebuild only on a new authoritative snapshot, then advance incrementally
// between frames. Never mutate the confirmed room or trust a client position.
function createPrediction(){
  let base,copy,inputs;
  return (room,path,actions,now,face,pitch)=>{
    if(room?.phase!=='run'||now<room.start)return room;
    if(base!==room){
      base=room;
      copy={...room,guess:true,players:room.players.map(p=>({...p,...(p.st&&{st:{...p.st}}),...(p.hook&&{hook:{...p.hook}})})),loot:room.loot.map(g=>({...g})),
        chests:room.chests.map(c=>({...c})),flare:[...room.flare],world:room.world&&JSON.parse(JSON.stringify(room.world))};
      inputs={};
      for(const p of room.players){
        if(p.bot||p.id===room.meId||p.stun>room.tick)continue;
        // Cover the input window and one poll, then stop extrapolating.
        inputs[p.id]={x:p.dx||0,z:p.dz||0,at:room.tick,horizon:401};
      }
    }
    inputs[room.meId]={path,actions,pitch,at:now,...(Number.isFinite(face)&&{face})};
    advance(copy,inputs,Math.min(now,room.tick+1000,room.end-1));
    return copy.phase==='run'?copy:room;
  };
}
// Replay just the locked attack and runner, without spawning arena events.
function replayCastStep(r,g,p,now,dt){
  if(g.mode==='wind')moveGuardian(g,r,now,dt,210000);
  if(p.hit)moveRunner(r,p,{},now,dt,210000,r.world,[],-1);
  bodies(r,now);
}
return {SUIT_MS,ROBOT_HP,CORE_HP,BUILD_MS,RIDE_ROBOT,dockFor,SPRING_HOLD,DIVE_EYE,DIVE_REACH,PAD_SPEED,beamFront,replayCastStep,castLane,castZone,startCast,travelCast,maxHP,NET,chargeTime,CHARGE_MS,MAGNET_RADIUS,RIDE_MS,CHESTS,rollChest,resolveSprings,SPRING_COOLDOWN,casts,rotations,SHIELD_MS,GUARD_LIVES,GUARD_HP,closestGuard,KO_GOLD,SPEAR_RADIUS,nearbyGear,levelAt,patient,FIELD,fieldFor,advance,createPrediction,cool,WEAPONS,GADGETS,AMMO,SLIDE,haul,down,STEP,POUR,HP,DOWN,ITEMS,LENGTH};
}
const vaultSimulation=createSimulation(typeof module==='undefined'?vaultMap:require('./map'));
if(typeof module!=='undefined')module.exports={...vaultSimulation,createSimulation};
