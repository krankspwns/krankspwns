// The browser replays its unconfirmed controls through exactly the same
// fixed steps as the server. Only the API can commit a room or its scores.
const vaultSimulation=(()=>{
const {LENGTH,WAKE,DOCK,routes,gardens,jackpot,velocity,direction,origin,islands,shrines,point,distance,floor,trap,
  mushrooms,crates,docks,kind,wind,gardenAt,nodes,region,toward}=typeof module==='undefined'?vaultMap:require('./map');
const STEP=20,POUR=1500,TUMBLE=1500,HANG=1100;
const ITEMS=['bubble','banana','magnet','hook'];
const live=p=>!p.departed&&!p.out;
const bank=p=>distance(p,origin)<2;
const near=(a,b)=>distance(a,b)<1.85;
const haul=p=>(p.bag||0)+(p.crown||0);
const held=(r,p)=>r.chests.find(c=>c.ids.includes(p.id));
const chance=n=>{const v=Math.sin(n*12.9898)*43758.5453;return v-Math.floor(v)};
const falling=(p,now)=>p.fall&&now-p.fall<TUMBLE;
const rival=(r,p,q)=>q!==p&&live(q)&&q.side!==p.side;
const stat=(p,key,n=1)=>{p.st={shoves:0,falls:0,best:0,...p.st};p.st[key]+=n};
function drop(r,p){
  const c=held(r,p);
  if(c)c.ids=c.ids.filter(id=>id!==p.id);
}
// Gold never lands in the sky. Use the last safe step when there is no floor.
function place(r,p,left,x=p.x,z=p.z){
  if(floor({x,z},left,r.tricks)>=0)return {x,z};
  if(p.sx!==undefined&&floor({x:p.sx,z:p.sz},left,r.tricks)>=0)return {x:p.sx,z:p.sz};
  return {...nodes[region(p)]};
}
function spill(r,p,now,share){
  const left=r.end-now,lost=share>=1?p.bag:Math.floor(p.bag*share/5)*5;
  if(lost>0){
    p.bag-=lost;
    const count=Math.min(4,Math.ceil(lost/25));
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count+now%7,value=Math.floor(lost/count)+(i?0:lost%count);
      r.loot.push({...place(r,p,left,p.x+Math.cos(a)*(count>1?1.2:0),p.z+Math.sin(a)*(count>1?1.2:0)),value,loose:true,hold:now+450,until:now+13000});
    }
  }
  dropCrown(r,p,now);
}
function dropCrown(r,p,now){
  if(!p.crown)return;
  r.loot.push({...place(r,p,r.end-now),value:p.crown,crown:true,hold:now+700});
  p.crown=0;
}
function hurt(r,p,now,from,{share,push,stun,lift=3.2,by}){
  if(p.shield>now){p.shield=0;p.popped=now;return false}
  drop(r,p);
  spill(r,p,now,share);
  const a=Math.atan2(p.x-from.x,p.z-from.z);
  // The victim sees which side it came from.
  Object.assign(p,{hit:now,from:a+Math.PI,by:by||'',stun:now+stun,dx:Math.sin(a)*push,dz:Math.cos(a)*push,vy:lift,pour:0,hang:0,charge:0});
  delete p.hook;
  return true;
}
function fall(r,p,now) {
  drop(r,p);
  dropCrown(r,p,now);
  stat(p,'falls');
  Object.assign(p,{x:0,z:0,y:0,vy:0,dx:0,dz:0,bag:Math.floor((p.bag||0)/10)*5,boost:0,hang:0,charge:0,pour:0,stun:now+TUMBLE,fall:now});
  delete p.hook;
}
const wealth=(r,now,min=1)=>r.players.filter(p=>live(p)&&!falling(p,now)&&haul(p)>=min).sort((a,b)=>haul(b)-haul(a))[0];
function think(r,p,now){
  const index=r.players.indexOf(p),left=r.end-now,g=r.world?.guard,rich=haul(p);
  if(left<DOCK+7000)return docks[r.world?.dock||0];
  if(p.crown||rich>=60+30*(index%4))return origin;
  if(g&&g.mode!=='daze'&&g.target===p.id&&distance(g,p)<6){
    const from=region(p);
    return nodes.filter((_,i)=>i!==from).sort((a,b)=>(distance(a,p)-distance(a,g)*1.6)-(distance(b,p)-distance(b,g)*1.6))[0];
  }
  const mark=!r.easy&&r.players.filter(q=>rival(r,p,q)&&!falling(q,now)&&haul(q)>=40&&distance(p,q)<7).sort((a,b)=>haul(b)-haul(a))[0];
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
function bot(r,p,now) {
  const index=r.players.indexOf(p),left=r.end-now,g=r.world?.guard;
  if(!p.goal||now>=(p.think||0)){
    const {x,z}=think(r,p,now);
    p.goal={x,z};p.think=now+360+index*17;
  }
  const at=toward(p,p.goal);
  let x=at.x-p.x,z=at.z-p.z,op='';
  const d=Math.hypot(x,z);
  if(d<.25||(p.goal.x===0&&p.goal.z===0&&distance(p,origin)<1.1))x=z=0;
  const ground=floor(p,left,r.tricks);
  if(p.hang)op='jump';
  else if(p.y<=ground+.01&&d>.25){
    const ahead={x:p.x+x/d*.62,z:p.z+z/d*.62};
    if(floor(ahead,left,r.tricks)<0)op='jump';
    else for(let i=0;i<4;i++)if((trap(i,left)||r.flare[i]>now-2200)&&distance(ahead,point(i,8.7))<1.4)op='jump';
  }
  if(g?.mode==='wind'&&g.until-now<190&&distance(g,p)<3.4)op='jump';
  // Phones wait for the server before showing a bot's attack.
  if(!op&&!r.guess&&!(p.swing>now-900)&&!p.crown&&Math.floor(now/200)!==Math.floor((now-STEP)/200)){
    const roll=chance(index*7+Math.floor(now/200));
    const foe=r.players.some(q=>rival(r,p,q)&&!falling(q,now)&&distance(p,q)<1.9&&q.y-p.y<1);
    if(foe&&roll<(r.easy?.07:.24))op=!r.easy&&roll<.07?'smash':'punch';
    else if(!r.easy&&g&&g.mode==='rest'&&distance(g,p)<2.7&&roll<.6)op='smash';
    else if(p.item&&roll>.93)op='grab';
  }
  return {x,z,op,seq:now};
}
function useItem(r,p,now){
  const item=p.item;
  p.item='';p.used=now;
  if(item==='bubble')p.shield=now+6000;
  if(item==='magnet')p.magnet=now+7000;
  if(item==='banana'){
    const a=p.angle;
    r.world.peels.push({...place(r,p,r.end-now,p.x-Math.sin(a)*1.2,p.z-Math.cos(a)*1.2),by:p.id,until:now+40000});
    if(r.world.peels.length>14)r.world.peels.shift();
  }
  if(item==='hook'){
    for(let d=11.5;d>=3.5;d-=.5){
      const to={x:p.x+Math.sin(p.angle)*d,z:p.z+Math.cos(p.angle)*d};
      if(floor(to,r.end-now,r.tricks)<0)continue;
      p.hook={...to,until:now+Math.ceil(d/17*1000)+60};p.stun=0;
      return;
    }
    p.item='hook'; // Nothing in reach. Keep it.
  }
}
// Early finishers ride the airship and stir up the run below.
function heckle(r,p,op,now){
  if(!p.aboard||p.tossed>now-10000||!['grab','punch'].includes(op))return;
  const alive=r.players.filter(q=>live(q)&&!falling(q,now));
  if(!alive.length)return;
  p.tossed=now;
  if(op==='grab'){
    const q=alive.sort((a,b)=>a.score+haul(a)-b.score-haul(b))[0];
    for(let i=0;i<5;i++)r.loot.push({...place(r,q,r.end-now,q.x+Math.cos(i*1.257)*1.7,q.z+Math.sin(i*1.257)*1.7),value:10,loose:true,hold:now+500,until:now+9000});
    p.gift=q.id;
  }else{
    const q=alive.sort((a,b)=>b.score+haul(b)-a.score-haul(a))[0];
    r.world.peels.push({...place(r,q,r.end-now,q.x+Math.sin(q.angle)*2,q.z+Math.cos(q.angle)*2),by:p.id,until:now+15000});
    p.gift=q.id;
  }
}
function strike(r,p,now,heavy){
  p.charge=0;
  if(p.crown){
    // Hands are full. Throw the crown instead.
    r.world.toss.push({x:p.x,z:p.z,y:p.y+1.5,vx:Math.sin(p.angle)*9,vz:Math.cos(p.angle)*9,vy:4.4,value:p.crown,by:p.id,at:now});
    p.crown=0;p.swing=now;return;
  }
  p.swing=now;p.heavy=heavy?now:0;
  const reach=heavy?2.5:2.1,g=r.world?.guard;
  if(heavy&&g&&!['rise','daze'].includes(g.mode)&&distance(g,p)<3){
    p.angle=Math.atan2(g.x-p.x,g.z-p.z);
    g.hp--;g.hit=now;g.by=p.id;
    if(g.hp<=0){
      g.mode='daze';g.at=now;g.until=now+9000;g.hp=3;
      if(g.crown){r.loot.push({...place(r,g,r.end-now),value:g.crown,crown:true,royal:true,hold:now+500});g.crown=0;g.regrow=now+45000}
      stat(p,'shoves',2);
    }
    return;
  }
  const q=r.players.filter(q=>rival(r,p,q)&&distance(q,p)<reach&&Math.abs(q.y-p.y)<1.3&&!falling(q,now)&&
    !(q.stun>now)).sort((a,b)=>distance(p,a)-distance(p,b))[0];
  if(!q)return;
  p.angle=Math.atan2(q.x-p.x,q.z-p.z);
  if(hurt(r,q,now,p,heavy?{share:1,push:12,stun:760,lift:4.6,by:p.id}:{share:.5,push:7,stun:440,by:p.id})){
    stat(p,'shoves');p.landed=now;
  }
}
function act(r,p,op,now){
  if(op==='jump'){
    const ground=floor(p,r.end-now,r.tricks);
    if(p.hang){
      Object.assign(p,{x:p.edge.x,z:p.edge.z,y:0,vy:5.4,hang:0,saved:now});
    }else if(!(p.vy>0)&&(p.y<=ground+.01||p.grounded>now-110)){
      p.vy=7.9;delete p.grounded;
    }else if(!p.dashed&&p.y>-1){
      p.dashed=true;p.dash=now;p.vy=Math.max(p.vy,2.7);
      const l=Math.hypot(p.dx||0,p.dz||0);
      p.dashX=l>.5?p.dx/l:Math.sin(p.angle);p.dashZ=l>.5?p.dz/l:Math.cos(p.angle);
    }
    return;
  }
  if(p.hang)return;
  if(op==='grab'){
    const friend=r.players.find(q=>q!==p&&q.hang&&distance(p,q)<2.4);
    if(friend){Object.assign(friend,{x:friend.edge.x,z:friend.edge.z,y:0,vy:4,hang:0,saved:now});p.pull=now;return}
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
    if(c && (!r.team || !c.ids.length || r.players.find(q=>q.id===c.ids[0])?.side===p.side)){c.ids.push(p.id);return}
    if(p.item)useItem(r,p,now);
    return;
  }
  if(op==='charge'&&!(p.swing>now-800)){p.charge=now;return}
  if(op==='punch'&&!(p.swing>now-800))strike(r,p,now,false);
  if(op==='smash'&&!(p.swing>now-800))strike(r,p,now,p.bot||(p.charge>0&&now-p.charge>=450));
}
function guardian(r,now,dt){
  const w=r.world,left=r.end-now;
  if(!w||left>WAKE)return;
  const g=w.guard ||= {x:0,z:0,angle:0,mode:'rise',at:now,until:now+2600,hp:3,crown:300,target:'',steps:0};
  if(g.regrow&&g.regrow<=now&&left>25000){g.crown=200;delete g.regrow}
  if(now>=g.until){
    if(g.mode==='wind'){
      Object.assign(g,{mode:'rest',at:now,until:now+1350,slam:now});
      for(const p of r.players)if(live(p)&&!falling(p,now)&&distance(p,g)<3.05&&p.y<.55&&p.y>-.6)
        hurt(r,p,now,g,{share:.5,push:10,stun:700,lift:5,by:'guard'});
    }else if(g.mode!=='hunt')Object.assign(g,{mode:'hunt',at:now,until:0});
  }
  if(g.mode!=='hunt')return;
  const mark=wealth(r,now,30);
  g.target=mark?.id||'';
  const goal=mark||gardens[Math.floor((r.end-now)/16000)%4],to=toward(g,goal);
  const d=Math.hypot(to.x-g.x,to.z-g.z);
  if(d>.05){
    const speed=left<60000?3.15:2.65,move=Math.min(d,speed*dt);
    g.x+=(to.x-g.x)/d*move;g.z+=(to.z-g.z)/d*move;g.steps+=move;
    const face=Math.atan2(to.x-g.x,to.z-g.z);
    g.angle+=Math.atan2(Math.sin(face-g.angle),Math.cos(face-g.angle))*Math.min(1,dt*5);
  }
  if(mark&&distance(g,mark)<2.3)Object.assign(g,{mode:'wind',at:now,until:now+950});
}
function objects(r,now,dt){
  const w=r.world,left=r.end-now;
  if(!w)return;
  w.peels=w.peels.filter(b=>b.until>now&&floor(b,left,r.tricks)>=0);
  for(const c of w.crates)if(c.wait<=now)delete c.wait;
  for(let i=w.toss.length-1;i>=0;i--){
    const t=w.toss[i];
    t.x+=t.vx*dt;t.z+=t.vz*dt;t.vy-=14*dt;t.y+=t.vy*dt;
    const q=r.players.find(q=>live(q)&&!falling(q,now)&&!(q.stun>now)&&(q.id!==t.by||now-t.at>900)&&distance(q,t)<1.15&&Math.abs(q.y+1-t.y)<1.3);
    if(q){q.crown=(q.crown||0)+t.value;q.jackpot=now;q.pick=now;w.toss.splice(i,1);continue}
    const ground=floor(t,left,r.tricks);
    if(ground>=0&&t.y<=ground+.3&&t.vy<0){r.loot.push({x:t.x,z:t.z,value:t.value,crown:true,hold:now});w.toss.splice(i,1)}
    else if(t.y<-5){r.loot.push({...nodes[region(t)],value:t.value,crown:true,hold:now});w.toss.splice(i,1)}
  }
}
// Reach for the nearest edge once when a jump comes up just short.
function ledge(r,p,left){
  for(const reach of [.35,.6,.85])for(let k=0;k<8;k++){
    const q={x:p.x+Math.cos(k*Math.PI/4)*reach,z:p.z+Math.sin(k*Math.PI/4)*reach};
    if(floor(q,left,r.tricks)>=0){
      const inside={x:p.x+Math.cos(k*Math.PI/4)*(reach+.45),z:p.z+Math.sin(k*Math.PI/4)*(reach+.45)};
      return floor(inside,left,r.tricks)>=0?inside:q;
    }
  }
}
function deposit(r,p,now){
  // In teams, the crown only counts on your own half of the bank.
  const crown=!r.team||!p.crown||(p.side?p.x>=0:p.x<=0)?p.crown||0:0,total=p.bag+crown;
  if(!total||p.stun>now||!bank(p)||p.y>.3){p.pour=0;return}
  if(!p.pour){p.pour=now;return}
  if(now-p.pour<POUR)return;
  const gain=Math.round(total*(total>=200?1.5:total>=100?1.25:1));
  p.score+=gain;p.gain=gain;p.banked=now;p.pour=0;p.bag=0;
  if(crown){p.crown=0;p.crowned=(p.crowned||0)+1}
  if(gain>(p.st?.best||0)){stat(p,'best',0);p.st.best=gain}
}
function step(r,inputs,now,dt){
  const left=r.end-now,w=r.world;
  guardian(r,now,dt);
  objects(r,now,dt);
  for(const p of r.players){
    if(p.departed)continue;
    if(p.out&&!p.aboard)continue;
    const input=p.bot?(p.out?{x:0,z:0,op:chance(now)>.9?'punch':'',seq:now}:bot(r,p,now)):inputs[p.id];
    const active=input&&now-input.at<(input.horizon??1250);
    const u=p.bot||active?input:{};
    // Inputs are repeated until acknowledged. Consume once, on their tick.
    // Ignore presses made while stunned rather than firing them on recovery.
    const press=op=>{if(p.out)heckle(r,p,op,now);else if(!(p.stun>now))act(r,p,op,now)};
    if(u.actions){
      for(const cmd of u.actions){
        if(cmd.at>now||cmd.seq<=(p.seq||0))continue;
        p.seq=cmd.seq;press(cmd.op);
      }
    }else if(u.seq&&p.seq!==u.seq&&!(p.stun>now)){
      p.seq=u.seq;press(u.op);
    }
    if(p.out)continue;
    if(p.hang){
      if(now-p.hang>=HANG){p.hang=0;p.saved=now;p.vy=-1}
      else{Object.assign(p,{dx:0,dz:0,vy:0,y:-.85});continue}
    }
    if(p.hook){
      const d=distance(p,p.hook);
      if(now>=p.hook.until||d<.4){delete p.hook;p.vy=2.4;p.dashed=false}
      else{
        const move=Math.min(d,17*dt);
        p.dx=(p.hook.x-p.x)/d*17;p.dz=(p.hook.z-p.z)/d*17;
        p.x+=p.dx/17*move;p.z+=p.dz/17*move;p.y+=(1.25-p.y)*Math.min(1,dt*9);p.vy=0;
        continue;
      }
    }
    const garden=gardenAt(p),trick=garden<0?-1:kind(r.tricks,garden),grounded=p.y<=.02;
    if(!(p.stun>now)){
      const steer=u.path?direction(u.path,now-dt*500):u;
      const v=velocity(steer,held(r,p),haul(p));
      const speed=(p.boost>now&&!u.horizon?1.75:1)*(p.charge>now-3000?.72:1)*(p.bot&&r.easy?.88:1);
      if((v.x||v.z)&&p.y<.4&&!(p.boost>now)&&routes.some(b=>(b.pad.x-p.x)**2+(b.pad.z-p.z)**2<1.65))p.boost=now+1350;
      if(p.dash>now-210){p.dx=p.dashX*12;p.dz=p.dashZ*12}
      else if(trick===2&&grounded&&!u.horizon){
        const grip=Math.min(1,dt*2.6);
        p.dx=(p.dx||0)+(v.x*speed*1.12-(p.dx||0))*grip;p.dz=(p.dz||0)+(v.z*speed*1.12-(p.dz||0))*grip;
        if(Math.hypot(p.dx,p.dz)<.05&&!v.x&&!v.z){p.dx=0;p.dz=0}
      }else{p.dx=v.x*speed;p.dz=v.z*speed}
      if(!(p.swing>now-300)){
        if(Number.isFinite(u.face))p.angle=u.face;
        else if((v.x||v.z)&&!u.horizon)p.angle=Math.atan2(v.x,v.z);
      }
    }
    const gust=trick===1&&!(p.stun>now)?wind(left):null;
    const x=p.x+(p.dx+(gust?.x||0))*dt,z=p.z+(p.dz+(gust?.z||0))*dt;
    const h=floor({x,z},left,r.tricks);
    // Climb the lip automatically when walking into a raised shrine.
    if(h===1&&p.y===0&&!p.vy&&!(p.stun>now))p.vy=7.2;
    p.vy=(p.vy||0)-21*dt;
    p.y+=p.vy*dt;
    if(h<.5||p.y>=.85){p.x=x;p.z=z}
    const ground=floor(p,left,r.tricks);
    if(p.y<ground&&p.y>-.55){
      p.y=ground;p.vy=0;p.grounded=now;p.dashed=false;p.sx=p.x;p.sz=p.z;
      if(trick===0&&mushrooms[garden].some(m=>distance(m,p)<.8)){p.vy=12.4;p.bounce=now;delete p.grounded}
    }
    if(ground<0&&p.vy<0&&p.y<-.5&&p.y>-1.5&&!(p.stun>now)&&!(p.saved>now-7000)){
      const edge=ledge(r,p,left);
      if(edge){Object.assign(p,{hang:now,edge,y:-.85,vy:0,dx:0,dz:0,charge:0});continue}
    }
    if(p.y< -2.2){fall(r,p,now);continue}
    deposit(r,p,now);
    if(p.stun>now)continue;
    if(w&&left<DOCK&&distance(p,docks[w.dock])<1.45&&p.y<.9){
      const rank=w.boarded++,bonus=100+([100,60,30][rank]||0);
      drop(r,p);
      p.score+=haul(p)+bonus;p.gain=haul(p)+bonus;p.bag=0;p.crown=0;p.out=true;p.aboard=now;p.rank=rank+1;p.tossed=now-6000;
      continue;
    }
    for(let i=0;i<4;i++)if((trap(i,left)||r.flare[i]>now-2200)&&distance(p,point(i,8.7))<1.23&&p.y<.48){
      const a=point(i,10);
      if(hurt(r,p,now,a,{share:.25,push:7,stun:430,lift:3,by:'trap'}))break;
      p.stun=now+120;
    }
    if(w&&p.y<.3)for(const b of w.peels)if(b.by!==p.id&&b.until>now&&distance(b,p)<.62){
      b.until=0;
      if(!(p.shield>now)){
        spill(r,p,now,.34);drop(r,p);
        const l=Math.hypot(p.dx,p.dz)||1;
        Object.assign(p,{slip:now,stun:now+780,dx:p.dx/l*6,dz:p.dz/l*6,vy:2.6,pour:0,charge:0});
      }else{p.shield=0;p.popped=now}
      break;
    }
    if(w)for(const c of w.crates)if(!c.wait&&!p.item&&distance(crates[c.i],p)<1&&p.y<1){
      p.item=ITEMS[Math.floor(chance(c.i*3.7+now)*4)];p.got=now;c.wait=now+16000;
    }
    const reach=p.magnet>now?2.9:.93,prizeAt=jackpot(r.start,now);
    for(const g of r.loot){
      if(g.wait>now||g.hold>now||Math.abs(g.x-p.x)>reach||distance(g,p)>=reach)continue;
      if(p.y<floor(g,left,r.tricks)-.15)continue;
      const prize=g.crown||g.garden===prizeAt;
      if(prize){p.crown=(p.crown||0)+(g.crown?g.value:150);p.jackpot=now}
      else p.bag+=g.value;
      p.chain=p.pick>now-1600?(p.chain||0)+1:0;
      g.wait=now+(g.garden!==undefined?20000:g.slow||16000);p.pick=now;
    }
  }
  r.loot=r.loot.filter(g=>g.crown?!g.wait:!g.loose||(!g.wait&&g.until>now));
  for(const g of r.loot)if(g.wait<=now)delete g.wait;
  for(const g of r.loot)if(g.crown&&floor(g,left,r.tricks)<0)Object.assign(g,nodes[region(g)]);
  for(const c of r.chests){
    if(c.wait<=now)delete c.wait;
    const pair=c.ids.map(id=>r.players.find(p=>p.id===id));
    if(pair.length===2&&distance(...pair)<3.8){
      c.x=(pair[0].x+pair[1].x)/2;c.z=(pair[0].z+pair[1].z)/2;
      if(bank(c)){
        for(const p of pair){p.score+=120;p.gain=120;p.banked=now}
        Object.assign(c,point(c.home,11),{ids:[],wait:now+22000});
      }
    }else c.ids=pair.filter(p=>near(c,p)).map(p=>p.id);
    if(floor(c,left,r.tricks)<0&&!c.ids.length)Object.assign(c,point(c.home,11));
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
    for(const p of r.players){p.bag=0;p.crown=0}
  }
}

// Rebuild only on a new authoritative snapshot, then advance incrementally
// between frames. Never mutate the confirmed room or trust a client position.
function createPrediction(){
  let base,copy,inputs;
  return (room,path,actions,now,face)=>{
    if(room?.phase!=='run'||now<room.start)return room;
    if(base!==room){
      base=room;
      copy={...room,guess:true,players:room.players.map(p=>({...p,...(p.st&&{st:{...p.st}}),...(p.hook&&{hook:{...p.hook}})})),loot:room.loot.map(g=>({...g})),
        chests:room.chests.map(c=>({...c,ids:[...c.ids]})),flare:[...room.flare],world:room.world&&JSON.parse(JSON.stringify(room.world))};
      inputs={};
      for(const p of room.players){
        if(p.bot||p.id===room.meId||p.stun>room.tick)continue;
        // Cover the input window and one poll, then stop extrapolating.
        inputs[p.id]={x:p.dx||0,z:p.dz||0,at:room.tick,horizon:401};
      }
    }
    inputs[room.meId]={path,actions,at:now,...(Number.isFinite(face)&&{face})};
    advance(copy,inputs,Math.min(now,room.tick+1000,room.end-1));
    return copy.phase==='run'?copy:room;
  };
}
return {advance,drop,createPrediction,haul,falling,STEP,POUR,TUMBLE,HANG,ITEMS,LENGTH};
})();
if(typeof module!=='undefined')module.exports=vaultSimulation;
