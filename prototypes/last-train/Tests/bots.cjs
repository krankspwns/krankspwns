const assert=require('node:assert/strict'),bot=require('../../../lib/last-train-bot'),practice=require('../../../lib/practice-bots');
const counts={vote:0,night:0,medic:0,double:0};
const id=i=>i<0?null:'p'+i;
function check(t){
 const view={meId:id(1),round:4,phase:t.vote?'voting':'night',nightRole:t.role,
   players:t.people.map(p=>({id:id(p.id),name:p.name,alive:p.alive})),
   voteCandidates:t.candidates.map(id),event:t.cut?{key:'power-cut'}:null,speeches:t.speeches,
   me:{role:t.role,alive:true,allies:t.people.filter(p=>p.ally).map(p=>({id:id(p.id)})),
     reports:t.reports.map(r=>({type:'check',targetId:id(r.target),alignment:r.bad?'bad':'good'})),
     used:{double:t.used},patientId:id(t.patient),medicine:{heal:t.heal,poison:true},sightsLeft:2}};
 const {pick}=practice,random=Math.random;
 let i=0;
 try{
   Math.random=()=>{assert(i<t.rolls.length,'Missing '+t.role+' roll');return t.rolls[i++];};
   practice.pick=pool=>pool.length?pool[Math.floor(Math.random()*pool.length)]:null;
   const move=bot.decide(view,{});
   if(t.vote){
     assert.equal(move.targetId,id(t.choice));
     assert.equal(move.doubled,t.doubled);
     counts.vote++;if(move.doubled)counts.double++;
   }else{
     assert.equal(move.power,t.power,t.role+' power');
     assert.equal(move.power==='heal'?id(t.patient):move.targetId??null,id(t.target));
     counts[t.role==='medic'?'medic':'night']++;
   }
   assert.equal(i,t.rolls.length,t.role+' roll count');
 }finally{Math.random=random;practice.pick=pick;}
}
module.exports={check,finish(){assert(Object.values(counts).every(n=>n>0));console.log(counts);}};
