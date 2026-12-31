const assert=require('node:assert/strict');
const R=require('../../../api/grand-con')._rules;
const cases=require('../../../lib/grand-con-cases');
const bot=require('../../../lib/grand-con-bot'),practice=require('../../../lib/practice-bots');
const totals={claims:0,votes:0,forgeries:0,audits:0,priorAudits:0};
let players;
function replay(t){
 const b=t.bots;
 if(!t.number)players=b.sources.map((_,i)=>({
   id:String(i),bot:i>0,team:b.ring.includes(i)?'ring':'house',tokenHash:'test-'+i
 }));
 const c=cases.find(x=>x.id===t.id);
 const documents=b.sources.map((source,i)=>{
   const doc=c.records.find(x=>x.source===source);
   return {source,ownerId:String(i),text:t.genuine?doc.genuine:doc.forged,
     replacement:t.genuine?doc.oppositeGenuine:doc.oppositeForged};
 });
 const forgerId=String(b.ring[t.number%b.ring.length]);
 const room={players,documents,forgerId,phase:'forging',claims:[],votes:{},lot:t.number,
   lots:{[t.number]:{caseId:t.id,genuine:t.genuine}}};
 const actions={view:R.view,seal:R.sealForgery,settle:()=>assert.fail('Missing human ballot')};
 // Compare the decisions at matching discussion passes, independent of wall clock.
 const {pick,due}=practice,random=Math.random;
 let index=0;
 try{
   Math.random=()=>{assert(index<b.rolls.length,'Legacy bot requested another roll');return b.rolls[index++];};
   practice.pick=xs=>xs[Math.floor(Math.random()*xs.length)];
   practice.due=()=>({act:true,changed:false});
   if(forgerId==='0')R.sealForgery(room,String(b.changed));
   else {bot.tick(room,actions);totals.forgeries++;}
   assert.equal(room.tamper.ownerId,String(b.changed));
   R.deliver(room);
   bot.tick(room,actions);
   assert.equal(room.claims.length,players.length-1);
   for(const claim of room.claims){
     assert.equal(claim.text,b.claims[claim.id]);
     assert.equal(claim.choice,b.stances[claim.id]);totals.claims++;
   }
   if(b.claims[0]!=null)room.claims.push({id:'0',text:b.claims[0],choice:b.stances[0]});
   bot.tick(room,actions);
   R.advance(room);bot.tick(room,actions);
   for(const p of players.slice(1)){
     const report=p.auditReport;
     assert.equal(!!p.auditUsed,b.auditUsed[p.id]);
     assert.equal(report?.round===t.number+1?Number(report.targetId):-1,b.auditTarget[p.id]);
     if(report){
       assert.equal(p.team,'house');assert.notEqual(report.targetId,p.id);
       if(report.round===t.number+1)totals.audits++;else totals.priorAudits++;
     }
     assert.equal(room.votes[p.id],t.votes[p.id]?'approve':'reject');totals.votes++;
   }
   assert.equal(index,b.rolls.length,'Unused Unity bot rolls');
 }finally{practice.pick=pick;practice.due=due;Math.random=random;}
}
module.exports={replay,finish(){
 assert(Object.values(totals).every(x=>x>0));console.log(totals);
}};
