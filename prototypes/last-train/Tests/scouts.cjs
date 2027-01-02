const assert=require('node:assert/strict');
const rules=require('../../../lib/last-train-rules'),bots=require('../../../lib/last-train-bot');
let room,samples=0,visible=0;
module.exports=t=>{
 const duration=t.fast?30:45;
 if(t.time===0){
   const players=t.roles.map((role,i)=>({id:'p'+i,seat:i+1,role,alive:true,used:{},bot:i!==0,
     botWait:{key:'1:'+t.round+':3',at:0}}));
   room={deadline:duration*1000,players,seatOrder:players.map(p=>p.id),round:t.round,step:3,match:1,phase:'night',
     nightMode:'shared',settings:{},night:{index:0,choices:{},hall:[{}]}};
 }
 const clock=Date.now,view=rules.view;
 try{
   Date.now=()=>t.time;
   // Supply only the patrol's view so unrelated role powers cannot end the stage.
   rules.view=(r,p)=>({match:r.match,round:r.round,players:r.players,meId:p.id,me:p,phase:r.phase,
     nightPhase:1,duration,remainingMs:duration*1000-t.time,corridor:rules.corridorView(r,p)});
   bots.tick(room);
   const hall=room.night.hall[0];
   hall.p0={seat:t.door+1,until:t.time-room.deadline+1000,hidden:t.concealed,visiting:t.inside};
   const positions=room.players.slice(1).map(p=>rules.corridorView(room,p).at);
   const nearby=rules.corridorView(room,room.players[0]).nearby.map(p=>({...p,ally:-1}));
   assert.deepEqual(t.positions,positions,'patrol positions at '+t.time);
   assert.deepEqual(t.nearby,nearby,'visible figures at '+t.time);
   samples++;visible+=nearby.length;
 }finally{Date.now=clock;rules.view=view;}
};
module.exports.finish=()=>{assert.equal(samples,1692);assert(visible>0);console.log({samples,visible});};
