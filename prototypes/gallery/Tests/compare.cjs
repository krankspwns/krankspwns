const R=require('../../../api/grand-con')._rules,cases=require('../../../lib/grand-con-cases'),assert=require('node:assert/strict');
let score,finished=0,lots=0,ties=0;
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
 const t=JSON.parse(line);
 require("./bots.cjs").replay(t);
 if(t.timed)return require("./timed.cjs")(t);
 if(!t.number)score={house:0,ring:0};
 const c=cases.find(c=>c.id===t.id),electorate=t.owners.map((_,i)=>String(i));
 const documents=t.owners.map((source,i)=>{
   const r=c.records.slice(0,t.owners.length).find(r=>r.source===source);
   return {source,ownerId:String(i),text:t.genuine?r.genuine:r.forged,replacement:t.genuine?r.oppositeGenuine:r.oppositeForged};
 });
 const room={players:electorate.map(id=>({id})),lot:0,lots:[{caseId:c.id,genuine:t.genuine}],score,documents,history:[],electorate,votes:t.votes.map(x=>x?'approve':'reject')};
 R.deliver(room,String(t.changed));R.settle(room);
 assert.equal(room.tamper.original,t.original);assert.equal(room.tamper.altered,t.received);
 assert.deepEqual(score,{house:t.house,ring:t.con});
 if(room.history[0].approvals*2===electorate.length)ties++;
 lots++;if(score.house===3||score.ring===3)finished++;
}).on('close',()=>{require("./bots.cjs").finish();assert.equal(finished,180);assert(ties);console.log({finished,lots,ties});});
