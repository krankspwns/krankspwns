const assert=require('node:assert/strict'),R=require('../../../lib/heist-rules');
module.exports=({approach,offset,distance,allowed})=>{
 const clock=Date.now;
 try{
  Date.now=()=>100000;
  const target=approach===55?R.W.CCTV:{x:240,y:240};
  const path=[0,distance/2,distance].map(d=>({x:target.x+offset+d,y:target.y}));
  const players=Array.from({length:6},(_,id)=>({id,alive:true,team:id===0?'thief':'staff',pos:target,
    jobs:[{kind:'carry',id:'work',...target}]}));
  const me=players[0];
  Object.assign(me,{path,walkAt:Date.now()});
  const room={phase:'live',step:1,players,events:[],settings:{},joints:[],bodies:[{id:'body',playerId:2,...target}]};
  const command={40:R.knockout,48:R.pickup,55:R.camera,58:R.report}[approach];
  let accepted=true;
  try{command(room,me,{step:1,targetId:1,jobId:'work',bodyId:'body'});}
  catch(e){assert.equal(e.message,'Move closer first.');accepted=false;}
  const screenRange={40:39,48:47,55:55,58:55}[approach];
  assert.equal(allowed,accepted&&offset<=screenRange&&R.W.line(path[0],target,[]));
 }finally{Date.now=clock;}
};
