const assert=require('node:assert/strict');
const R=require('../../lib/last-train-rules');
const night=require('./night.cjs');
function setup(role,phase=1){
 const players=Array.from({length:6},(_,i)=>({id:'private-'+i,name:'Seat '+i}));
 const room={players,settings:{events:false}};
 R.start(room);
 room.seatOrder=players.map(p=>p.id);
 players.forEach((p,i)=>p.originalRole=p.role=[role,'passenger','passenger','saboteur','inspector','medic'][i]);
 const me=players[0];
 R.beginNight(room);room.night.index=phase-1;R.phase(room,'night',45);
 function actions(){
   const s=R.view(room,me),v={detail:'',secret:night.reports(s)},list=[];
   night.controls(s,v,(label,kind,data)=>list.push({label,kind,data}));
   assert(!JSON.stringify(v).includes('private-'));
   return list;
 }
 function choose(label){
   const action=actions().find(a=>a.label===label);
   assert(action,role+' missing '+label+' in '+actions().map(a=>a.label));
   const run={night:R.submitNight,medicine:R.medicineChoice,corridor:R.corridor}[action.kind];
   run(room,me,action.data);
 }
 return {room,me,actions,choose,has:label=>actions().some(a=>a.label===label)};
}
for(const [role,power] of Object.entries({blocker:'block',forger:'disguise',framer:'frame',silencer:'gag',smuggler:'smuggle'})){
 const t=setup(role);
 t.choose('Enter hall');t.choose('Right');t.choose('enter Seat 1');
 const label=power==='smuggle'?'Smuggle':power+' Seat '+(power==='disguise'?0:1);
 if(role==='forger')assert(!t.has('disguise Seat 1'));
 if(role==='framer')assert(!t.has('frame Seat 3'));
 t.choose(label);
 assert.equal(t.room.night.choices[t.me.id].attackId,'private-1');
 assert(t.me.used[power]&&!t.has(label)&&!t.has('Skip attack'));
}
const turn={guard:'guard Seat 1',porter:'post Seat 1',steward:'pill Seat 1',brave:'cover Seat 1',careful:'lock',
 inspector:'check Seat 1',witness:'glimpse',conductor:'manifest Seat 1',signalman:'signal'};
for(const [role,label] of Object.entries(turn)){
 const t=setup(role,['inspector','witness','conductor','signalman'].includes(role)?2:1);
 t.choose(label);
 assert(!t.has(label)&&!t.has('Pass night action'));
}
for(const role of ['porter','guard','steward']){
 const t=setup(role);
 t.me.used.last={round:0,targetId:'private-1'};
 assert(!t.has(turn[role]));
}
for(const role of ['witness','inspector']){
 const t=setup(role,2);
 t.room.event={key:'power-cut',round:1};
 assert(!t.has(turn[role])&&!t.has('watch'));
 t.choose('Pass night action');
}
const medic=setup('medic',2);
medic.room.night.patientId='private-1';
medic.choose('Heal');assert(!medic.has('Poison Seat 1'));
const scout=setup('speaker');
scout.choose('Enter hall');scout.choose('Right');assert(!scout.has('enter Seat 1'));
const rest=setup('passenger');
assert(!rest.has('Enter hall'));rest.choose('Search 1');assert(!rest.has('Search 2'));
const spy=setup('saboteur');
spy.room.night.rotation.reverse();
spy.choose('Enter hall');spy.choose('Right');spy.choose('mark Seat 1');
assert.equal(spy.room.night.choices[spy.me.id].attackId,'private-1');
const t=setup('trainee');
t.me.reports=[
 {round:1,type:'ghostWhisper',from:'private-1',aboutId:'private-2',word:'Watch'},
 {round:1,type:'footsteps',from:[2,3],time:'1:30 AM'},
 {round:1,type:'post',targetId:'private-2',ids:['private-1']},
 {round:2,type:'manifest',targetId:'private-1',walked:false}
];
const card=night.reports(R.view(t.room,t.me));
for(const part of ['Watch','Seat 2','Possible origins 2, 3','Stayed in','Seat 1'])assert(card.includes(part));
assert(!card.includes('private-'));
console.log('Train room powers, committed attacks, patrols, receiver and private evidence passed');
