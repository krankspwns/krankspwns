const assert=require('node:assert/strict'),R=require('../../../lib/last-train-rules');
let steps=0,finished=0,runoffs=0;
require('node:readline').createInterface({input:process.stdin}).on('line',s=>{
 const t=JSON.parse(s);
 const players=t.roles.map((role,i)=>({id:'p'+i,role,alive:t.alive[i]}));
 const room={players,round:1};
 R.remove(room,[]);
 assert.equal(room.winner??null,t.result===null?null:t.result==='Travellers win'?'good':'bad');
 if(t.result)finished++;
 if(t.ballots){
    const counts=players.map((_,i)=>t.ballots.filter(x=>x===i).length);
    const top=Math.max(...counts);
    const removed=t.before.findIndex((a,i)=>a&&!t.alive[i]);
    if(removed>=0)assert.equal(counts[removed],top);
    if(t.phase==='tie'){
       assert(!t.signal&&top>0&&counts.filter(n=>n===top).length>1);
       assert.equal(removed,-1);runoffs++;
    }
 }
 steps++;
}).on('close',()=>{assert.equal(finished,330);assert(runoffs);console.log({steps,finished,runoffs});});
