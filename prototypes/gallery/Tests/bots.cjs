const assert=require('node:assert/strict');
const R=require('../../../api/grand-con')._rules;
const cases=require('../../../lib/grand-con-cases');
const bot=require('../../../lib/grand-con-bot'),practice=require('../../../lib/practice-bots');
const totals={claims:0,votes:0,missed:0,forgeries:0,audits:0,priorAudits:0};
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
 const {pick,due}=practice,random=Math.random,clock=Date.now;
 let index=0;
 try{
   Math.random=()=>{assert(index<b.rolls.length,'Legacy bot requested another roll');return b.rolls[index++];};
   practice.pick=xs=>xs[Math.floor(Math.random()*xs.length)];
   let time=0;
   Date.now=()=>time;
   function schedule(at){
     time=0;
     players.slice(1).forEach((p,i)=>p.botWait={key:[room.match,room.lot,room.phase].join(':'),at:at[i]});
   }
   function tick(ms){time=ms;bot.tick(room,actions);}
   if(t.timed)schedule(t.sealAt);
   else practice.due=()=>({act:true,changed:false});
   if(forgerId==='0')R.sealForgery(room,String(b.changed));
   else {tick(2800);totals.forgeries++;}
   assert.equal(room.tamper.ownerId,String(b.changed));
   R.deliver(room);
   if(t.timed){
     schedule(t.claimAt);
     room.claims.push({id:'0',text:'Trail one',choice:'approve'});
     tick(1999);tick(2000);
     room.claims[0]={id:'0',text:b.claims[0],choice:b.stances[0]};
     tick(2000);tick(2800);tick(3300);
     if(t.number%2)tick(3300);
     assert.deepEqual(room.claims.map(c=>Number(c.id)),t.claimOrder);
   }else tick(0);
   assert.equal(room.claims.length,players.length-(t.timed?0:1));
   for(const claim of room.claims){
     assert.equal(claim.text,b.claims[claim.id]);
     assert.equal(claim.choice,b.stances[claim.id]);if(claim.id!=="0")totals.claims++;
   }
   if(!t.timed){
     if(b.claims[0]!=null)room.claims.push({id:'0',text:b.claims[0],choice:b.stances[0]});
     tick(0);
   }
   R.advance(room);
   if(t.timed){
     schedule(t.voteAt);
     tick(1500);
     if(t.number!==2)tick(2800);
   }else tick(0);
   for(const p of players.slice(1)){
     const report=p.auditReport;
     assert.equal(!!p.auditUsed,b.auditUsed[p.id]);
     assert.equal(report?.round===t.number+1?Number(report.targetId):-1,b.auditTarget[p.id]);
     if(report){
       assert.equal(p.team,'house');assert.notEqual(report.targetId,p.id);
       if(report.round===t.number+1)totals.audits++;else totals.priorAudits++;
     }
     assert.equal(room.votes[p.id],t.timed&&!t.voted[p.id]?undefined:t.votes[p.id]?'approve':'reject');
     if(room.votes[p.id])totals.votes++;else totals.missed++;
   }
   assert.equal(index,b.rolls.length,'Unused Unity bot rolls');
 }finally{practice.pick=pick;practice.due=due;Math.random=random;Date.now=clock;}
}
module.exports={replay,finish(){
 assert(Object.values(totals).every(x=>x>0));console.log(totals);
}};
