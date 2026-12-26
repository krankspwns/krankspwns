const {shrines,point,gardens}=require('../public/vault/map');
const {advance,drop}=require('../public/vault/simulation');
const need=(test,status,msg)=>{if(!test)throw Object.assign(Error(msg),{status})};
const botNames=['Mochi','Pip','Scout','Miso','Bao','Coco','Juno','Pop','Fig','Kit','Ash'];
function start(r,team,now) {
  need(r.phase==='lobby',409,'Already started');
  need(!team||r.players.length%2===0,409,'Teams need an even number of players.');
  r.phase='run'; r.team=!!team; r.start=now+3000; r.end=r.start+300000; r.tick=r.start;
  r.loot=[];r.chests=[];r.flare=[0,0,0,0];
  for(let i=0;i<4;i++) {
    r.chests.push({...point(i,11),ids:[],home:i});
    for(let j=0;j<8;j++) r.loot.push({...point(i,9.7+(j%4)*1.36,j<4?-1.9:1.9),value:10+5*(j%4)});
    const g=gardens[i];
    r.loot.push({...g,value:60,garden:i});
    for(let j=0;j<6;j++){
      const a=Math.PI*j/3;
      r.loot.push({x:g.x+4.6*Math.cos(a),z:g.z+4.6*Math.sin(a),value:j%2?15:25});
    }
    r.loot.push({...shrines[i],value:65},{...point(i,6.9),value:5});
  }
  r.players.forEach((p,i)=>{
    const a=2*Math.PI*i/r.players.length;
    Object.assign(p,{x:Math.sin(a)*2.6,z:Math.cos(a)*2.6,y:0,side:team?i%2:i,bag:0,score:0,angle:0});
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
module.exports={need,advance,change};
