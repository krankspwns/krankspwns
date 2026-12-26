// The browser replays its unconfirmed controls through exactly the same
// fixed steps as the server. Only the API can commit a room or its scores.
const vaultSimulation=(()=>{
const {routes,gardens,jackpot,velocity,direction,origin,islands,shrines,point,distance,floor,trap}=
  typeof module==='undefined'?vaultMap:require('./map');
const STEP=20;
const live=p=>!p.departed&&!p.out;
const bank=p=>distance(p,origin)<2;
const near=(a,b)=>distance(a,b)<1.85;
const held=(r,p)=>r.chests.find(c=>c.ids.includes(p.id));
function drop(r,p){
  const c=held(r,p);
  if(c)c.ids=c.ids.filter(id=>id!==p.id);
}
function fall(r,p,now) {
  drop(r,p);
  Object.assign(p,{x:0,z:0,y:0,vy:0,dx:0,dz:0,bag:0,boost:0,outer:false,stun:now+600,fall:now});
}
function bot(r,p,now) {
  const index=r.players.indexOf(p),left=r.end-now;
  // Alternate crown hunters with nearby collectors. Choose a new route
  // at the bank so a changing crown never sends a bot across open sky.
  if(index%2&&bank(p)&&!p.bag&&left>16000){
    p.route=jackpot(r.start,now);p.outer=false;p.home=false;
  }
  const lane=p.route??(index+3)%4;
  const hub=islands[lane],garden=gardens[lane];
  let target;
  if(p.route!==undefined){
    if(distance(p,hub)<.55)p.outer=!p.home;
    if(distance(p,garden)<.55||left<11000||p.bag>=160)p.home=true;
    target=p.outer?(p.home?hub:garden):(p.home?origin:hub);
  }else{
    if(p.bag>=50||left<10000)p.home=true;
    if(bank(p)&&!p.bag&&left>=10000)p.home=false;
    const gem=r.loot.find(g=>!g.wait&&distance(g,hub)<4);
    target=p.home||!gem?origin:distance(p,hub)>3?hub:gem;
  }
  return {x:target.x-p.x,z:target.z-p.z,op:r.end-now<9000&&bank(p)?'exit':'jump',seq:now};
}
function act(r,p,op,now){
  if(op==='jump'&&!(p.vy>0)&&(p.y<=floor(p,r.end-now)+.01||p.grounded>now-110)){
    p.vy=7.9;delete p.grounded;
  }
  if(op==='exit'&&bank(p)){
    drop(r,p);p.score+=p.bag+40;p.bag=0;p.out=true;
  }
  if(op==='grab'){
    const island=shrines.findIndex(s=>distance(s,p)<1.44);
    if(island>=0&&p.y>=.85&&!held(r,p)){
      if(r.flare[island]+7500<=now)r.flare[island]=now;
      return;
    }
    if(held(r,p))return drop(r,p);
    const c=r.chests.find(c=>!c.wait&&near(c,p)&&c.ids.length<2);
    if(c && r.players.filter(live).length===1){
      p.bag+=60;p.pick=now;c.wait=now+22000;return;
    }
    if(c && (!r.team || !c.ids.length || r.players.find(q=>q.id===c.ids[0])?.side===p.side))c.ids.push(p.id);
  }
  if(op==='punch'&&!(p.swing>now-800)){
    p.swing=now;
    const q=r.players.filter(q=>live(q)&&q.side!==p.side&&distance(q,p)<2.1&&q.y-p.y<1.1&&!bank(q)&&
      !(q.stun>now)).sort((a,b)=>distance(p,a)-distance(p,b))[0];
    if(!q)return;
    p.angle=Math.atan2(q.x-p.x,q.z-p.z);
    drop(r,q);
    if(q.bag){
      r.loot.push({x:q.x,z:q.z,value:q.bag,loose:true,until:now+13000});
      q.bag=0;
    }
    Object.assign(q,{hit:now,stun:now+440,dx:Math.sin(p.angle)*7,dz:Math.cos(p.angle)*7,vy:3.2});
  }
}
function step(r,inputs,now,dt){
  const left=r.end-now;
  for(const p of r.players){
    if(!live(p))continue;
    const input=p.bot?bot(r,p,now):inputs[p.id];
    const active=input&&now-input.at<(input.horizon??1250);
    const u=p.bot||active?input:{};
    // Inputs are repeated until acknowledged. Consume once, on their tick.
    // Ignore presses made while stunned rather than firing them on recovery.
    if(u.actions){
      for(const cmd of u.actions){
        if(cmd.at>now||cmd.seq<=(p.seq||0))continue;
        p.seq=cmd.seq;
        if(!(p.stun>now))act(r,p,cmd.op,now);
        if(p.out)break;
      }
    }else if(u.seq&&p.seq!==u.seq&&!(p.stun>now)){
      p.seq=u.seq;act(r,p,u.op,now);
    }
    if(p.out)continue;
    if(!(p.stun>now)){
      const steer=u.path?direction(u.path,now-dt*500):u;
      const v=velocity(steer,held(r,p));
      if(!v.x&&!v.z){p.dx=0;p.dz=0}
      else{
        if(p.y<.4&&!(p.boost>now)&&routes.some(b=>(b.pad.x-p.x)**2+(b.pad.z-p.z)**2<1.65))p.boost=now+1350;
        const speed=p.boost>now&&!u.horizon?1.75:1;
        p.dx=v.x*speed;p.dz=v.z*speed;
      }
      if((p.dx||p.dz)&&!(p.swing>now-300))p.angle=Math.atan2(p.dx,p.dz);
    }
    const x=p.x+p.dx*dt,z=p.z+p.dz*dt;
    const h=floor({x,z},left);
    // Climb the lip automatically when walking into a raised shrine.
    if(h===1&&p.y===0&&!p.vy&&!(p.stun>now))p.vy=7.2;
    p.vy=(p.vy||0)-21*dt;
    p.y+=p.vy*dt;
    if(h<.5||p.y>=.85){p.x=x;p.z=z}
    const ground=floor(p,left);
    if(p.y<ground&&p.y>-.55){p.y=ground;p.vy=0;p.grounded=now}
    if(p.y< -2.2){fall(r,p,now);continue}
    if(bank(p)&&p.bag){p.score+=p.bag;p.bag=0;p.banked=now}
    if(p.stun>now)continue;
    for(let i=0;i<4;i++)if((trap(i,left)||r.flare[i]>now-2200)&&distance(p,point(i,8.7))<1.23&&p.y<.48){
      const a=point(i,7);
      drop(r,p);Object.assign(p,{dx:a.x,dz:a.z,stun:now+430,hit:now,vy:3});
    }
    for(const g of r.loot)if(!(g.wait>now)&&distance(g,p)<.93&&p.y>=floor(g,left)-.15){
      const prize=g.garden===jackpot(r.start,now);
      p.bag+=prize?150:g.value;
      if(prize)p.jackpot=now;
      g.wait=now+(g.garden===undefined?12000:20000);p.pick=now;
    }
  }
  r.loot=r.loot.filter(g=>!g.loose||(!g.wait&&g.until>now));
  for(const g of r.loot)if(g.wait<=now)delete g.wait;
  for(const c of r.chests){
    if(c.wait<=now)delete c.wait;
    const pair=c.ids.map(id=>r.players.find(p=>p.id===id));
    if(pair.length===2&&distance(...pair)<3.8){
      c.x=(pair[0].x+pair[1].x)/2;c.z=(pair[0].z+pair[1].z)/2;
      if(bank(c)){
        for(const p of pair){p.score+=120;p.banked=now}
        Object.assign(c,point(c.home,11),{ids:[],wait:now+22000});
      }
    }else c.ids=pair.filter(p=>near(c,p)).map(p=>p.id);
    if(floor(c,left)<0&&!c.ids.length)Object.assign(c,point(c.home,11));
  }
}
function advance(r,inputs,now){
  if(r.phase!=='run'||now<=r.tick)return;
  const end=r.start+Math.floor((Math.min(r.end,now)-r.start)/STEP)*STEP;
  r.tick=Math.max(r.tick,end-1000);
  while(r.tick+STEP<=end){
    r.tick+=STEP;
    step(r,inputs,r.tick,STEP/1000);
  }
  if(now>=r.end||!r.players.some(live)){
    r.phase='results';
    for(const p of r.players)p.bag=0;
  }
}

// Rebuild only on a new authoritative snapshot, then advance incrementally
// between frames. Never mutate the confirmed room or trust a client position.
function createPrediction(){
  let base,copy,inputs;
  return (room,path,actions,now)=>{
    if(room?.phase!=='run'||now<room.start)return room;
    if(base!==room){
      base=room;
      copy={...room,players:room.players.map(p=>({...p})),loot:room.loot.map(g=>({...g})),
        chests:room.chests.map(c=>({...c,ids:[...c.ids]})),flare:[...room.flare]};
      inputs={};
      for(const p of room.players){
        if(p.bot||p.id===room.meId||p.stun>room.tick)continue;
        // Cover the input window and one poll, then stop extrapolating.
        inputs[p.id]={x:p.dx||0,z:p.dz||0,at:room.tick,horizon:401};
      }
    }
    inputs[room.meId]={path,actions,at:now};
    advance(copy,inputs,Math.min(now,room.tick+1000,room.end-1));
    return copy.phase==='run'?copy:room;
  };
}
return {advance,drop,createPrediction,STEP};
})();
if(typeof module!=='undefined')module.exports=vaultSimulation;
