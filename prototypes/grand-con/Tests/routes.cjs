const assert=require('node:assert/strict'),R=require('../../../lib/heist-rules'),bots=require('../../../lib/heist-bot');
let ticks=0,cases=0;
module.exports=t=>{
 const job=t.carry?{...R.W.TRANSPORT[t.pickup],kind:'carry',dest:R.W.TRANSPORT[t.destination].id,done:false}
                  :{...R.W.STATIONS[t.to],done:false};
 const p={id:'bot',bot:true,team:'staff',alive:true,role:'staff',pos:R.W.STATIONS[t.from],jobs:[job],botPlan:job.id};
 const room={step:1,phase:'live',players:[p,{team:'thief',alive:true},{team:'staff',alive:true,jobs:[{done:false}]}]};
 const clock=Date.now,view=R.view;
 try{
   // Isolate a staff route. Movement, puzzle generation, proof and expiry use real rules.
   R.view=()=>({events:[],bodies:[],recovery:[],joints:[],me:{position:R.pos(p),jobs:p.jobs}});
   for(const s of t.samples){
     Date.now=()=>s.now;
     p.botPlan=job.id;bots.tick(room);
     const {x,y}=R.pos(p),label='route '+t.routeCase+' at '+s.now;
     assert(Math.hypot(x-s.x,y-s.y)<1e-6,label+' position');
     assert.equal(!!p.bag,s.carrying,label+" carrying");
     assert.equal(!!p.challenge,s.working,label+' active puzzle');
     assert.equal(job.done,s.done,label+' completion');
     ticks++;
   }
   cases++;
 }finally{R.view=view;Date.now=clock;}
};
module.exports.finish=()=>{assert.equal(cases,126);console.log({cases,ticks});};
