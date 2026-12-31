const assert=require('node:assert/strict'),R=require('../../../lib/heist-rules'),bots=require('../../../lib/heist-bot');
let cases=0;
module.exports=t=>{
 const clock=Date.now;
 try{
   let now=t.start;
   Date.now=()=>now;
   const p={id:'p',team:'staff',alive:true,pos:t.origin},door=R.W.DOORS[t.d];
   const thief={id:'q',team:'thief',alive:true,pos:door?{x:door.x+door.w/2,y:door.y+door.h/2}:t.origin};
   const room={step:1,phase:'live',players:[p,thief,{id:'r',alive:true,team:'staff',pos:t.origin,jobs:[{done:false}]}]};
   const action={step:1,kind:door?'door':'lights',door:door?.id};
   R.sabotage(room,thief,action);
   assert.deepEqual({x:thief.pos.x,y:thief.pos.y},t.snapped);
   assert.equal(room.sabotage.until,t.repairUntil);
   assert.equal(room.sabotageAt,t.sabotageReady);
   const c=R.beginTask(room,p,{step:1,repair:true});
   assert.deepEqual({x:c.x,y:c.y},t.point);
   assert.equal(c.minMs,t.delay);
   const finish=()=>R.finishTask(room,p,{step:1,challengeId:c.id,proof:bots.proof(c)});
   now+=t.delay-1;assert.throws(finish,e=>e.status===409);
   now++;finish();assert.equal(room.sabotage,null);
   now=t.sabotageReady-1;assert.throws(()=>R.sabotage(room,thief,action),e=>e.status===409);
   now++;R.sabotage(room,thief,action);cases++;
 }finally{Date.now=clock;}
};
module.exports.finish=()=>{assert.equal(cases,16);console.log({repairs:cases});};
