const assert=require('node:assert/strict');
const bot=require('../../../lib/last-train-bot'),practice=require('../../../lib/practice-bots');
const counts={attack:0,heal:0,poison:0,pass:0,check:0,vote:0};
const id=i=>i<0?null:'p'+i;
const strategy=require('../../../public/last-train-test-strategy');
const voices=new Set(),medicines=new Set();
let lines=0;
function check(t){
 if(t.line){
   const {match,round,role,seat,pid}=t;
   const players=t.names.map((name,i)=>({name,id:id(i),alive:t.alive[i]}));
   const me={role,group:role==='saboteur'?'saboteur':'crew',
     reports:t.reports.map(r=>({round:r.round,type:'check',targetId:id(r.target),alignment:r.bad?'bad':'good'}))};
   const memory={match,round};
   if(role==='saboteur')memory.attackId=id(t.attack);
   if(role==='medic'){
     memory.blocked=t.blocked;
     memory.medicine={power:t.medicinePower,targetId:id(t.medicineTarget)};
     medicines.add(t.blocked?'blocked':t.medicinePower);
   }
   const view={match,round,players,me,meId:id(seat),mix:t.roleMix.map(role=>({role}))};
   assert.equal(t.line,strategy.statement({pid,memory},view),role+' dialogue');
   voices.add(role);lines++;
   return;
 }
 const reports=t.reports.map(r=>({type:'check',targetId:id(r.target),alignment:r.bad?'bad':'good'}));
 reports.push({type:'ghostWhisper',word:t.word,aboutId:id(2)});
 const view={meId:id(1),round:4,phase:t.power==='vote'?'voting':'night',nightRole:t.role,
    players:t.names.map((name,i)=>({name,id:id(i),alive:t.alive[i]})),
    speeches:t.speeches,voteCandidates:t.candidates.map(id),
    me:{role:t.role,group:t.role==='saboteur'?'saboteur':'crew',alive:true,reports,used:{},
        patientId:id(t.attack),medicine:{heal:!t.healed,poison:!t.poisoned}}};
 const {pick}=practice,random=Math.random;
 let i=0;
 try{
    Math.random=()=>{assert(i<t.rolls.length,'Missing '+t.role+' roll');return t.rolls[i++];};
    practice.pick=list=>list.length?list[Math.floor(Math.random()*list.length)]:null;
    const move=bot.decide(view,{});
    const power=move.action==='vote'?'vote':move.attackId?'attack':move.power;
    assert.equal(power,t.power);
    assert.equal(power==='heal'?view.me.patientId:move.attackId??move.targetId??null,id(t.target));
    assert.equal(i,t.rolls.length);
    counts[power]++;
 }finally{practice.pick=pick;Math.random=random;}
}
module.exports={check,finish(){
 assert.equal(voices.size,4);
 assert.deepEqual([...medicines].sort(),['blocked','heal','pass','poison']);
 assert(lines>500);console.log(lines+' sequential lines matched across four bot roles');
 assert(Object.values(counts).every(n=>n>0));console.log({sequential:counts});}};
