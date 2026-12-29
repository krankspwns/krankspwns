const {floor,shrines,springs,point,gardens,ring,crates,LENGTH,axes,around,passages,routes,distance,collide}=require('../public/vault/map');
const {advance,ITEMS,rollChest}=require('../public/vault/simulation');
const need=(test,status,msg)=>{if(!test)throw Object.assign(Error(msg),{status})};
const crypto=require('node:crypto');
const botLooks=['panda','cat','koala','frog','fox','ninja','ghost','wizard'];
const botNames=['Mochi','Pip','Scout','Miso','Bao','Coco','Juno','Pop','Fig','Kit','Ash'];
// Solid scenery must not push a runner off the pad from any side.
const clear=p=>[0,1,2,3,4,5,6,7].every(k=>{
  const a=k*Math.PI/4,q={x:p.x+.8*Math.sin(a),z:p.z+.8*Math.cos(a)};
  return distance(collide(q,0),q)<1e-6;
})&&distance(collide(p,0),p)<1e-6;
// Cache the clear grass on each side of each spoke. The sectors are
// disjoint, so choosing a spot never removes another sector's last option.
const padSpots=axes.map((_,i)=>[-1,1].map(side=>{
  const avoid=[...crates,...passages,...routes.flatMap(r=>[...r.lane,...r.beds])];
  const spots=[];
  for(let d=17;d<=25;d++)for(let w=5;w<=14;w++){
    const p=point(i,d,side*w);
    if(d-w>6&&Math.hypot(d,w)<27.4&&!floor(p)&&avoid.every(v=>distance(v,p)>2.7)&&clear(p))spots.push(p);
  }
  return spots;
}));
function jumpPads(){
  const pads=[];
  for(let i=0;i<axes.length;i++){
    // Flat grass between the prize steps and the six hazard tiles.
    const angle=[-120,-60,60,120][crypto.randomInt(4)]+crypto.randomInt(-12,13);
    pads.push(around(i,angle*Math.PI/180,5.1));
    for(const spots of padSpots[i])pads.push({...spots[crypto.randomInt(spots.length)]});
  }
  return pads;
}
// Keep existing assignments when a seat changes. Fill the smaller side first.
function seatTeams(r){
  let balance=0;
  for(const p of r.players)balance+=p.side===0?1:p.side===1?-1:0;
  for(const p of r.players)if(p.side!==0&&p.side!==1){
    p.side=balance>0?1:0;
    balance+=p.side?-1:1;
  }
  return balance;
}
function start(r,team,now,easy) {
  need(r.phase==='lobby',409,'Already started');
  need(!team||r.players.length%2===0,409,'Teams need an even number of players.');
  if(team)need(seatTeams(r)===0,409,'Balance Jade and Coral in Players before starting.');
  r.phase='run'; r.team=!!team; r.start=now+3000; r.end=r.start+LENGTH; r.tick=r.start;
  r.loot=[];r.chests=[];r.flare=[0,0,0,0];
  // Deal the garden tricks and the supply drop rotation afresh each match.
  r.easy=!!easy;r.tricks=[0,1,2,3];
  for(let i=3;i>0;i--){const j=crypto.randomInt(i+1);[r.tricks[i],r.tricks[j]]=[r.tricks[j],r.tricks[i]]}
  r.world={solidGear:true,impactGear:true,expedition:true,islandRush:true,chargedGear:true,rocketRide:true,springs:springs.map(()=>({owner:null,until:0})),pads:jumpPads(),dropSeed:crypto.randomInt(4),peels:[],toss:[],shots:[],blasts:[],crates:crates.map((_,i)=>({i,roll:crypto.randomInt(ITEMS.length),seed:crypto.randomInt(1000000)}))};
  if(r.players.length>1)r.world.summoners=[[],[]];
  for(let i=0;i<4;i++) {
    r.chests.push(rollChest({...point(i,11,4.5),home:i},crypto.randomInt(100)));
    for(let j=0;j<4;j++) r.loot.push({...point(i,10+(j%2)*2.7,j<2?-1.9:1.9),value:j%2?25:10,slow:22000});
    for(const w of [-1,1])for(let d=18;d<=24;d+=3)r.loot.push({...point(i,d,w*1.5),value:d===21?25:10,slow:18000});
    const g=gardens[i];
    r.loot.push({...g,value:75,garden:i});
    for(let j=0;j<6;j++){
      // Keep the forge’s bonus gems even while heat tiles are disabled.
      r.loot.push({...ring(i,j),value:r.tricks[i]===3?(j%2?50:75):(j%2?25:50)});
    }
    r.loot.push({...shrines[i],value:50,slow:30000},{...point(i,6.9),value:10,slow:22000});
  }
  r.players.forEach((p,i)=>{
    const a=2*Math.PI*i/r.players.length;
    Object.assign(p,{x:Math.sin(a)*2.6,z:Math.cos(a)*2.6,y:0,side:team?p.side:i,hp:100,bag:0,crown:0,score:0,angle:a});
  });
}
function change(r,me,b,now){
  if(b.action==='leave'){
    if(r.phase==='run'||me.inactive){me.departed=true;me.bag=0}
    else r.players=r.players.filter(p=>p!==me);
    if(me.id===r.hostId) r.hostId=r.players.find(p=>!p.bot&&!p.departed)?.id;
    if(!r.hostId)r.phase='closed';
    return;
  }
  need(r.hostId===me.id,403,'Host only');
  if(b.action==='reset'){
    need(r.phase==='results',409,'Finish this run first.');
    r.players=r.players.filter(p=>!p.departed).map(({id,name,av,acc,tkh,bot,side})=>({id,name,av,acc,tkh,bot,...(r.team&&{side})}));
    r.phase='lobby';r.loot=[];r.chests=[];delete r.world;delete r.tricks;return;
  }
  need(r.phase==='lobby',409,'Run in progress');
  if(b.action==='teams'){
    need(typeof b.team==='boolean',400,'Choose a game mode.');
    need(!b.team||r.players.length%2===0,409,'Teams need an even number of players.');
    r.team=b.team;
    if(r.team)seatTeams(r);
    return;
  }
  if(b.action==='assign'){
    need(r.team,409,'Select team mode first.');
    const target=r.players.find(p=>p.id===b.target);
    need(target&&(b.side===0||b.side===1),400,'Choose a player and team.');
    target.side=b.side;
    return;
  }
  if(b.action==='kick'){
    const target=r.players.find(p=>p.id===b.target&&!p.departed);
    need(target&&target!==me,400,'Choose another player.');
    delete r.acct?.[target.id];
    r.players=r.players.filter(p=>p!==target);
    return;
  }
  if(b.action==='start'){
    need(r.team==null||b.team==null||b.team===r.team,409,'Game mode changed. Review the teams.');
    return start(r,r.team??b.team,now,b.easy);
  }
  if(b.action==='bot'){
    if(b.remove){
      const i=r.players.findLastIndex(p=>p.bot);
      if(i>=0)r.players.splice(i,1);
    }else{
      need(r.players.length<12,409,'Full room');
      const name=botNames.find(n=>!r.players.some(p=>p.id==='bot'+n));
      r.players.push({id:'bot'+name,name:name+' • Bot',bot:true,av:botLooks[botNames.indexOf(name)%botLooks.length]});
      if(r.team)seatTeams(r);
    }
    return;
  }
  need(false,400,'Unknown action');
}
// Server receipt time only. A socket resends its last input every 250 ms,
// so an unchanged heading, an old action and voice heartbeats are not play.
const IDLE_MS=60000;
function activity(r,p,input){
  if(!r.world?.idleLimit||!input||p.bot||p.departed||p.out)return;
  const at=Math.max(r.start,input.at);
  if(at-(p.activeAt||r.start)>=IDLE_MS)return;
  const turned=input.face!=null&&p.lastAim!=null&&Math.abs(input.face-p.lastAim)>.015;
  if(input.face!=null&&(turned||p.lastAim==null))p.lastAim=input.face;
  const acted=input.seq>(p.lastAction||0)&&(input.op||input.actions?.length);
  if(acted)p.lastAction=input.seq;
  if(input.x||input.z||turned||acted)p.activeAt=Math.max(p.activeAt||0,at);
}
function expireIdle(r,now,stream=false){
  // The last human can time out on the same tick the stream enters results.
  if(!r.world?.idleLimit||(r.phase!=='run'&&(stream||r.phase!=='results')))return false;
  let removed=false;
  for(const p of r.players){
    if(p.bot||p.departed)continue;
    if(!p.inactive&&(r.phase!=='run'||p.out||Math.min(now,r.end)-(p.activeAt||r.start)<IDLE_MS))continue;
    p.inactive=true;
    if(stream){p.departed=true;p.bag=0}
    else change(r,p,{action:'leave'},now);
    removed=true;
  }
  return removed;
}
module.exports={seatTeams,need,advance,change,activity,expireIdle};
