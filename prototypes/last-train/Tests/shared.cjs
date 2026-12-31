const assert=require('node:assert/strict'),R=require('../../../lib/last-train-rules');
let journeys=0,nights=0,ties=0;
const seen=new Set();
const id=i=>i<0?null:'p'+i;
exports.check=t=>{
 const players=t.roles.map((role,i)=>({id:id(i),role,alive:t.living.includes(i),reports:[],used:{}}));
 if(t.round===1){
   journeys++;
   const roles={crew:t.roles.filter(r=>R.CREW_ROLES.includes(r)),passengers:t.roles.filter((r,i)=>r!=='passenger'&&R.group(players[i])==='passenger'),bad:t.roles.filter(r=>R.BAD_SPECIALS.includes(r))};
   R.validateLoadout(players.length,roles);
   assert.deepEqual(R.plan(players.length,{roles}).sort(),t.roles.slice().sort());
 }
 const night={choices:{},rotation:t.rotation.map(id),index:0,medicId:players.find(p=>p.alive&&p.role==='medic')?.id};
 const room={players,nightMode:'shared',phase:'night',round:t.round,night,medicine:{heal:1,poison:1},history:[],settings:{},seatOrder:players.map(p=>p.id),step:1};
 function submit(i){
   const p=players[i],m=t.moves[i],data={power:m.power,targetId:id(m.target)};
   seen.add(m.power);
   if(R.group(p)==='saboteur'){
     R.nightChoice(room,p,{power:'pass',attackId:id(m.attack)});
     if(m.power!=='pass')R.nightChoice(room,p,{...data,attackId:id(m.attack)});
   }else if(m.power!=='pass'){
     if(p.role==='medic')R.medicineChoice(room,p,data);
     else R.nightChoice(room,p,data);
   }
 }
 for(const i of t.living)if(R.activeRole(room,players[i])!=='rest')submit(i);
 R.settleAttack(room);
 assert.equal(night.sleepId??null,id(t.sleep));
 assert.equal(night.blockedId??null,id(t.blocked));
 // Random draws may diverge only inside a tied plurality. Pin the winner for downstream comparisons.
 if(night.attackId!==id(t.attack)){
   const counts=new Map();
   for(const i of t.living)if(i!==t.sleep&&t.moves[i].attack>=0){
      const k=id(t.moves[i].attack);counts.set(k,(counts.get(k)||0)+1);
   }
   const max=Math.max(...counts.values());
   assert.equal(counts.get(id(t.attack)),max);assert.equal(counts.get(night.attackId),max);
   for(const move of Object.values(night.choices))if(move.attackId)move.attackId=id(t.attack);
   R.settleAttack(room);ties++;
 }
 assert.equal(night.attackId,id(t.attack));
 assert.equal(night.executor??null,id(t.executor));
 assert.equal(!!night.silentWalk,t.silent);
 assert.deepEqual(night.walks.map(w=>[w.by,w.to]),t.walks.map(pair=>pair.map(id)));
 night.index=1;
 for(const i of t.living)if(R.activeRole(room,players[i])!=='rest')submit(i);
 R.resolveNight(room);
 assert.deepEqual(players.filter(p=>room.stats?.[p.id]?.saves).map(p=>p.id),t.saver<0?[]:[id(t.saver)]);
 assert.equal(room.signalRound===t.round,t.signal);
 assert.equal(room.gag?.id??null,id(t.gag));
 assert.deepEqual(players.filter(p=>p.alive).map(p=>p.id),t.after.map(id));
 assert.equal(room.winner??null,t.winner===null?null:t.winner==='Travellers win'?'good':'bad');
 for(const p of players)for(const report of p.reports){
   const idx=t.living.indexOf(Number(report.targetId?.slice(1)));
   if(report.type==='check')assert.equal(report.alignment,t.suspicious[idx]?'bad':'good');
   if(report.type==='manifest')assert.equal(report.walked,t.walked[idx]);
 }
 nights++;
};
exports.finish=()=>{
 assert.equal(ghosts.size,2);
 assert(journeys>=400&&nights>journeys);
 for(const key of ['frame','gag','smuggle','disguise','block','guard','pill','post','cover','lock','watch','heal','poison','signal','manifest','check'])assert(seen.has(key),key);
 console.log({journeys,nights,ties,powers:seen.size});
};
const ghosts=new Set();
exports.ghost=t=>{
 const players=t.roles.map((role,i)=>({id:id(i),role,originalRole:t.original[i],alive:t.live.includes(i)}));
 const room={players,round:1,phase:'morning'};
 R.ghostGuess(room,players[0],t.guesses.map(id));
 const g=room.ghosts.p0;
 ghosts.add(g.kind);
 assert.deepEqual(g.roles??g.ids.map(()=>'saboteur'),t.jobs);
};

exports.honours=t=>{
 const players=t.roles.map((role,i)=>({id:id(i),role,alive:!t.stats[i].outRound}));
 const history=t.stats.flatMap((s,i)=>s.outRound?[{round:s.outRound,outs:[players[i]]}]:[]);
 const stats=Object.fromEntries(t.stats.map((s,i)=>[id(i),s]));
 const room={players,history,stats,round:t.round,winner:t.winner==='Saboteurs win'?'bad':'good',settings:{}};
 R.finish(room);
 assert.deepEqual(room.awards,{eye:t.sharp.map(id),liar:t.liars.map(id),guard:t.guardians.map(id)});
};
