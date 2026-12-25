const {velocity,direction,origin,islands,shrines,point,distance,floor,trap}=require('../public/vault/map');
const need=(test,status,msg)=>{if(!test)throw Object.assign(Error(msg),{status})};
const live=p=>!p.departed&&!p.out;
const bank=p=>distance(p,origin)<2;
const near=(a,b)=>distance(a,b)<1.85;
const held=(r,p)=>r.chests.find(c=>c.ids.includes(p.id));
const botNames=['Mochi','Pip','Scout','Miso','Bao','Coco','Juno','Pop','Fig','Kit','Ash'];
function start(r,team,now) {
  need(r.phase==='lobby',409,'Already started');
  need(!team||r.players.length%2===0,409,'Teams need an even number of players.');
  r.phase='run'; r.team=!!team; r.start=now+3000; r.end=r.start+300000; r.tick=r.start;
  r.loot=[];r.chests=[];r.flare=[0,0,0,0];
  for(let i=0;i<4;i++) {
    r.chests.push({...point(i,11),ids:[],home:i});
    for(let j=0;j<8;j++) r.loot.push({...point(i,9.7+(j%4)*1.36,j<4?-1.9:1.9),value:10+5*(j%4)});
    r.loot.push({...shrines[i],value:65},{...point(i,6.9),value:5});
  }
  r.players.forEach((p,i)=>{
    const a=2*Math.PI*i/r.players.length;
    Object.assign(p,{x:Math.sin(a)*2.6,z:Math.cos(a)*2.6,y:0,side:team?i%2:i,bag:0,score:0,angle:0});
  });
}
function drop(r,p){
  const c=held(r,p);
  if(c)c.ids=c.ids.filter(id=>id!==p.id);
}
function change(r,me,b,now){
  if(b.action==='leave'){
    if(r.phase==='run'){drop(r,me);me.departed=true;me.bag=0}
    else r.players=r.players.filter(p=>p!==me);
    if(me.id===r.hostId) r.hostId=r.players.find(p=>!p.bot&&!p.departed)?.id;
    if(!r.hostId)r.phase='closed';
    return;
  }
  need(r.hostId===me.id,403,'Host only');
  if(b.action==='reset'){
    need(r.phase==='results',409,'Finish this run first.');
    r.players=r.players.filter(p=>!p.departed).map(({id,name,av,acc,tkh,bot})=>({id,name,av,acc,tkh,bot}));
    r.phase='lobby';r.loot=[];r.chests=[];return;
  }
  need(r.phase==='lobby',409,'Run in progress');
  if(b.action==='start')return start(r,b.team,now);
  if(b.action==='bot'){
    if(b.remove){
      const i=r.players.findLastIndex(p=>p.bot);
      if(i>=0)r.players.splice(i,1);
    }else{
      need(r.players.length<12,409,'Full room');
      const name=botNames.find(n=>!r.players.some(p=>p.bot&&p.name===n));
      r.players.push({id:'bot'+name,name:name+' • Bot',bot:true,av:['fox','panda','koala','cat'][r.players.length%4]});
    }
    return;
  }
  need(false,400,'Unknown action');
}
function fall(r,p,now) {
  drop(r,p);
  Object.assign(p,{x:0,z:0,y:0,vy:0,dx:0,dz:0,bag:0,stun:now+600,fall:now});
}
function bot(r,p,now) {
  const lane=(r.players.indexOf(p)+3)%4, along=point(lane,1);
  const dist=p.x*along.x+p.z*along.z;
  if(p.bag>=50||r.end-now<10000)p.home=true;
  if(bank(p)&&!p.bag&&r.end-now>=10000)p.home=false;
  const gems=r.loot.filter(g=>!g.wait&&distance(g,islands[lane])<4);
  const target=p.home||!gems.length ? origin : dist<9 ? islands[lane] : gems[0];
  return {x:target.x-p.x,z:target.z-p.z,op:r.end-now<9000&&bank(p)?'exit':'jump',seq:now};
}
function act(r,p,op,now){
  if(op==='jump' && p.y<=floor(p,r.end-now)+.01 && !(p.vy>0)) p.vy=7.9;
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
    const active=input&&now-input.at<1250;
    const u=p.bot||active?input:{};
    if(!(p.stun>now)){
      if(u.seq&&p.seq!==u.seq){p.seq=u.seq;act(r,p,u.op,now)}
      const steer=u.path?direction(u.path,now-dt*500):u;
      const v=velocity(steer,held(r,p));
      p.dx=v.x;p.dz=v.z;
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
    if(p.y<ground&&p.y>-.55){p.y=ground;p.vy=0}
    if(p.y< -2.2){fall(r,p,now);continue}
    if(bank(p)&&p.bag){p.score+=p.bag;p.bag=0;p.banked=now}
    if(p.stun>now)continue;
    for(let i=0;i<4;i++)if((trap(i,left)||r.flare[i]>now-2200)&&distance(p,point(i,8.7))<1.23&&p.y<.48){
      const a=point(i,7);
      drop(r,p);Object.assign(p,{dx:a.x,dz:a.z,stun:now+430,hit:now,vy:3});
    }
    for(const g of r.loot)if(!(g.wait>now)&&distance(g,p)<.93&&p.y>=floor(g,left)-.15){
      p.bag+=g.value;g.wait=now+12000;p.pick=now;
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
  const end=Math.min(r.end,now);
  r.tick=Math.max(r.tick,end-1000);
  while(r.tick<end){
    const dt=Math.min(end-r.tick,40);r.tick+=dt;step(r,inputs,r.tick,dt/1000);
  }
  if(now>=r.end||!r.players.some(live)){
    r.phase='results';
    for(const p of r.players)p.bag=0;
  }
}
module.exports={need,advance,change};
