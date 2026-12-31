const assert=require('node:assert/strict');
const bot=require('../../../lib/last-train-bot');
const id=i=>i<0?null:'p'+i;
const counts={direct:0,waiting:0,walking:0,locked:0};
function check(t){
 const meId=id(t.seat),physical=t.delay>=0;
 const players=Array.from({length:t.count},(_,i)=>({id:id(i),seat:i+1,alive:true,bot:i!==0}));
 const teamChoices=t.bots.map(i=>({id:id(i),attackId:id(t.before),selected:true}));
 // Put the human proposal last to test priority over the earlier bot vote.
 teamChoices.push({id:id(0),attackId:id(t.target),selected:true});
 const me={alive:true,group:'saboteur',role:'saboteur',teamChoices,allies:teamChoices};
 const view={players,meId,me,phase:'night',nightRole:'saboteur',match:1,step:3};
 const memory={};
 if(!physical){me.nightChoice={attackId:id(t.before)};counts.direct++;}
 else{
   const start=350*t.seat,d=Math.abs(t.before-t.seat);
   view.corridor={remaining:15000,at:null};
   if(t.before<0||t.delay>=start+700*Math.min(d,t.count-d)){
     me.nightChoice={attackId:id(t.before)};counts.locked++;
   }else if(t.delay>=start){
     memory.walk={match:1,step:3,target:id(t.before)};counts.walking++;
   }else counts.waiting++;
 }
 const action=bot.decide(view,memory);
 const expected=!action?me.nightChoice.attackId:action.action==='corridor'?memory.walk.target:action.attackId;
 assert.equal(id(t.after),expected,JSON.stringify(t));
}
module.exports={check,finish(){assert(Object.values(counts).every(n=>n>0));console.log({team:counts});}};
