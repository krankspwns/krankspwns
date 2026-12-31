const assert=require('node:assert/strict');
const rules=require('../../lib/last-train-rules');
const {social,debrief}=require('./train-social.cjs');
module.exports=async function socialChecks(){
 const players=Array.from({length:6},(_,i)=>({id:'private-'+i,name:'Seat '+i}));
 const room={players,settings:{events:false}};
 rules.start(room);rules.beginNight(room);rules.phase(room,'discussion',60);
 const [a,b,c]=players,ui=social();
 function render(p){
   const s=rules.view(room,p),v={detail:''},options=new Map();
   const add=(key,fn)=>options.set(key,fn);
   const send=(action,data)=>{
     if(action==='suspect')rules.suspect(room,p,data.targetId);
     else if(action==='emote')rules.emote(room,p,data.e);
     else assert.fail(action);
   };
   if(!ui.draw(s,v,add,send))ui.attach(s,v,add);
   assert(!JSON.stringify(v).includes('private-'));
   return {v,options};
 }
 async function click(key){await render(a).options.get(key)();}
 await click('Suspicion pins');await click('Pin Seat 1');
 assert(render(c).v.detail.includes('Seat 1 ×1'));
 assert.equal(rules.view(room,c).me.suspect,null);
 await click('Suspicion pins');await click('Clear pin');
 assert(!render(c).v.detail.includes('Seat 1 ×1'));
 await click('Reactions');await click('Heart');
 assert(render(b).v.detail.includes('Seat 0 · Heart'));
 room.event={key:'fog',round:room.round};
 assert(!render(a).options.has('Reactions')&&!render(b).v.detail.includes('Heart'));
 b.alive=false;assert(!render(b).options.has('Suspicion pins'));
 room.phase='night';assert.equal(render(a).options.size,0);
 const summary={phase:'night',players,history:[{type:'vote',round:2,attempt:2,reason:'voted',
   votes:[{id:a.id,targetId:c.id,weight:2}],outs:[{id:c.id}]}]};
 assert.equal(debrief(summary,'Ballots'),'');
 summary.phase='finished';
 assert(debrief(summary,'Ballots').includes('Seat 0 → Seat 2 ×2'));
 console.log('Private pin choice, fog, night controls and end-only weighted ballots passed');
};
