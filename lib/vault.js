const {shrines,point,gardens,ring,crates,LENGTH}=require('../public/vault/map');
const {advance,drop}=require('../public/vault/simulation');
const need=(test,status,msg)=>{if(!test)throw Object.assign(Error(msg),{status})};
const crypto=require('node:crypto');
const botLooks=['panda','cat','koala','frog','fox','ninja','ghost','wizard'];
const botNames=['Mochi','Pip','Scout','Miso','Bao','Coco','Juno','Pop','Fig','Kit','Ash'];
function start(r,team,now,easy) {
  need(r.phase==='lobby',409,'Already started');
  need(!team||r.players.length%2===0,409,'Teams need an even number of players.');
  r.phase='run'; r.team=!!team; r.start=now+3000; r.end=r.start+LENGTH; r.tick=r.start;
  r.loot=[];r.chests=[];r.flare=[0,0,0,0];
  // Deal the garden tricks and the airship's berth afresh each match.
  r.easy=!!easy;r.tricks=[0,1,2,3];
  for(let i=3;i>0;i--){const j=crypto.randomInt(i+1);[r.tricks[i],r.tricks[j]]=[r.tricks[j],r.tricks[i]]}
  r.world={dock:crypto.randomInt(4),boarded:0,peels:[],toss:[],crates:crates.map((_,i)=>({i}))};
  for(let i=0;i<4;i++) {
    r.chests.push({...point(i,11),ids:[],home:i});
    for(let j=0;j<8;j++) r.loot.push({...point(i,9.7+(j%4)*1.36,j<4?-1.9:1.9),value:j%4===3?10:5,slow:22000});
    const g=gardens[i];
    r.loot.push({...g,value:60,garden:i});
    for(let j=0;j<6;j++){
      // Ember tiles burn, so their gems are worth the nerve.
      r.loot.push({...ring(i,j),value:(j%2?20:30)*(r.tricks[i]===3?1.5:1)});
    }
    r.loot.push({...shrines[i],value:40,slow:30000},{...point(i,6.9),value:5,slow:22000});
  }
  r.players.forEach((p,i)=>{
    const a=2*Math.PI*i/r.players.length;
    Object.assign(p,{x:Math.sin(a)*2.6,z:Math.cos(a)*2.6,y:0,side:team?i%2:i,hp:100,bag:0,crown:0,score:0,angle:a});
  });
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
    r.phase='lobby';r.loot=[];r.chests=[];delete r.world;delete r.tricks;return;
  }
  need(r.phase==='lobby',409,'Run in progress');
  if(b.action==='start')return start(r,b.team,now,b.easy);
  if(b.action==='bot'){
    if(b.remove){
      const i=r.players.findLastIndex(p=>p.bot);
      if(i>=0)r.players.splice(i,1);
    }else{
      need(r.players.length<12,409,'Full room');
      const name=botNames.find(n=>!r.players.some(p=>p.id==='bot'+n));
      r.players.push({id:'bot'+name,name:name+' • Bot',bot:true,av:botLooks[botNames.indexOf(name)%botLooks.length]});
    }
    return;
  }
  need(false,400,'Unknown action');
}
module.exports={need,advance,change};
