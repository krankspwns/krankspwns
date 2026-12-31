const assert=require('node:assert/strict'),R=require('../../../lib/heist-rules');
let room,count=0;
module.exports=t=>{
 const clock=Date.now;
 try{
   Date.now=()=>t.time;
   if(t.elapsed===0){
     const j={...R.W.JOINTS[t.statue],lastAt:t.time,progress:0,holders:{}};
     const players=Array.from({length:5},(_,i)=>({id:String(i),alive:i!==2&&i!==3,
       team:i===3?'thief':'staff',pos:{x:j.x+(i===4?48:0),y:j.y}}));
     room={players,phase:'live',step:1,joints:[j]};
   }
   const j=room.joints[0];
   for(const i of t.seats){
     const attempt=()=>R.hold(room,room.players[i],{step:1,jobId:j.id,pull:.8});
     if(i===3)assert.throws(attempt,e=>e.status===409);
     else if(!j.done)attempt();
   }
   R.updateJoints(room);
   assert.equal(t.progress,j.progress,'progress at '+t.time);
   const helpers=room.players.filter(p=>j.holders[p.id]&&t.time-j.holders[p.id].at<1500&&R.W.distance(p.pos,j)<48);
   assert.equal(t.helpers,helpers.length);
   count++;
 }finally{Date.now=clock;}
};
module.exports.finish=()=>assert.equal(count,36);
