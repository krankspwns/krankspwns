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
{
 const {room,me}=setup('saboteur');
 const ally=room.players[3],passenger=room.players[1];
 const team=p=>night.teamChat(R.view(room,p));
 assert.equal(team(me).incoming,0);
 R.whisper(room,ally,'Platform nine');
 R.whisper(room,me,'I agree');
 const chat=team(me);
 assert.equal(chat.incoming,1);
 assert.equal(team(ally).incoming,1);
 assert(chat.teamLog.indexOf('I agree')<chat.teamLog.indexOf('Platform nine'));
 assert(!chat.teamLog.includes('private-'));
 assert.equal(team(passenger),null);
 for(let i=1;i<6;i++)R.whisper(room,me,'Reply '+i);
 assert.equal(team(ally).incoming,6);
 assert.equal(team(me).incoming,1);
 assert.throws(()=>R.whisper(room,me,'Seventh'));
 const state=R.view(room,me);
 for(const change of [{phase:'morning'},{paused:true},{nightRole:'rest'},
    {me:{...state.me,alive:false}},{me:{...state.me,group:'crew'}}])
   assert.equal(night.teamChat({...state,...change}),null);
}
{
 const {room,me}=setup('saboteur');
 const ally=room.players[3],passenger=room.players[2];
 const state=()=>R.view(room,me),card=()=>night.reports(state());
 assert(card().includes('Lead   /   Seat 0'));
 assert(card().includes('You   /   Pending'));
 assert(card().includes('Seat 3   /   Pending'));
 R.corridor(room,ally,{op:'out'});
 assert(night.teamChat(state()).teamLog.includes('Seat 3   /   Pending   /   Door 4'));
 R.corridor(room,ally,{op:'step',dir:-1});
 assert(card().includes('Door 3'));
 assert(night.teamCopy(state()).teamTw.includes('Seat 3   /   待決定   /   房門 3'));
 assert(night.teamCopy(state()).teamZh.includes('队伍投票'));
 R.corridor(room,ally,{op:'mark',targetId:passenger.id});
 assert(card().includes('Seat 3   /   Seat 2')&&!card().includes('Door 3'));
 R.submitNight(room,me,{power:'pass'});
 assert(card().includes('You   /   Skip'));
 assert(!night.reports(R.view(room,passenger)).includes('Team votes'));
 assert(!JSON.stringify(night.journalReports(state())).includes('Team votes'));
 const live=state();
 for(const change of [{phase:'morning'},{paused:true},...['observer','departed','dead','crew'].map(key=>({
   me:{...live.me,...(key==='dead'?{alive:false}:key==='crew'?{group:'crew'}:{[key]:true})}
 }))]){
   const changed={...live,...change};
   assert(!night.reports(changed).includes('Team votes'));
   assert.equal(night.teamChat(changed),null);
   assert.deepEqual(night.teamCopy(changed),{});
 }
 R.settleAttack(room);room.night.index=1;
 assert(night.teamCopy(state()).teamTw.includes('執行者   /   Seat 0'));
 assert(!night.teamCopy(state()).teamZh.includes('队伍投票'));
 assert(card().includes('Attack target   /   Seat 2')&&card().includes('Executor   /   Seat 0'));
 assert(!card().includes('Team votes')&&!card().includes('private-'));
 assert.equal(night.teamChat(state()),null);
 assert(!night.reports(R.view(room,passenger)).includes('Attack target'));
}
{
 const {room,me}=setup('saboteur');
 R.submitNight(room,me,{power:'pass'});
 R.submitNight(room,room.players[3],{power:'pass'});
 R.settleAttack(room);room.night.index=1;
 const view=R.view(room,me);
 const card=night.reports(view);
 assert(card.includes('Attack target   /   No attack')&&!card.includes('Executor'));
 assert(!night.reports({...view,me:{...view.me,alive:false}}).includes('Attack target'));
 assert(!night.reports({...view,phase:'morning'}).includes('Attack target'));
}
console.log('Private team votes, door changes, committed targets, skips and phase clearing passed');
const spy=setup('saboteur');
spy.room.night.rotation.reverse();
spy.choose('Enter hall');spy.choose('Right');spy.choose('mark Seat 1');
assert.equal(spy.room.night.choices[spy.me.id].attackId,'private-1');
{
 const {room,me}=setup('trainee');
 room.medicine.heal=0;
 R.remove(room,[room.players[5].id]);
 const promoted=R.view(room,me);
 const card=night.reports(promoted);
 assert(card.includes('Trainee promotion')&&card.includes('Medic role')&&card.includes('starts next night'));
 assert(card.includes('Heal used')&&card.includes('Poison available'));
 assert(!night.reports(R.view(room,room.players[1])).includes('promotion'));
 me.reports=[
   {type:'promotion',role:'medic',backup:true,round:1},
   {type:'clue',targetId:'private-1',role:'inspector',round:1},
   {type:'ghostReveal',targetId:'private-4',role:'inspector',round:2},
   {type:'check-blocked',round:2,targetId:'private-1',alignment:'bad'},
   {type:'watch',round:2,targetId:null},
   {type:'glimpse',round:2,ids:['private-1','private-3']},
   {type:'lock',round:2,time:'2:30 AM',near:[2,6]}
 ];
 const rows=night.journalReports(R.view(room,me));
 assert.deepEqual(rows.slice(0,6).map(r=>r.facts),[
   ['medic','backup'],['Seat 1','inspector'],['Seat 4','inspector'],['check'],[''],['Seat 1','Seat 3']
 ]);
 assert(rows[0].message.includes('lose your previous power'));
 assert.equal(rows[1].message,'Seat 1 cannot be the Inspector.');
 assert.equal(rows[2].message,'Seat 4 is the Inspector.');
 assert.equal(rows[3].kind,'blocked');
 assert(!/Seat 1|BAD/i.test(rows[3].message));
 assert(rows[4].message.includes('No attack'));
 assert(rows[5].message.includes('Seat 1, Seat 3'));
 assert(rows[6].message.includes('Seat 1 or Seat 5'));
 assert(!JSON.stringify(rows).includes('private-'));
}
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
const rows=night.journalReports(R.view(t.room,t.me));
assert.deepEqual(rows.map(q=>q.night),[1,1,1,2]);
assert.deepEqual(rows.map(q=>q.facts),[
 ['Seat 1','Watch','Seat 2'],['1:30 AM','2','3'],['Seat 2','Seat 1'],['Seat 1','in']
]);
assert(!JSON.stringify(rows).includes('private-'));
assert(rows[0].message.includes('Watch'));
assert(!JSON.stringify(night.journalReports(R.view(t.room,t.room.players.find(p=>p!==t.me)))).includes('Watch'));
console.log('Train room powers, committed attacks, patrols, receiver and private evidence passed');

// Use actual per-seat rules projections for occupied and empty visits.
function project(s,visiting=false){
 const v={detail:'',secret:''},labels=[];
 night.controls(s,v,label=>labels.push(label),visiting);
 assert(!JSON.stringify(v).includes('private-'));
 return {v,labels};
}
const visitor=setup('steward');
visitor.choose('Enter hall');visitor.choose('Right');
const viewOf=t=>R.view(t.room,t.me);
const outside=viewOf(visitor);
visitor.choose('enter Seat 1');
const entered=viewOf(visitor);
assert(night.visitAfter(false,outside,entered,'corridor',{op:'enter'}));
assert(night.visitAfter(true,entered,viewOf(visitor),'state'));
const paused={...entered,paused:true,corridor:null};
assert(night.visitAfter(true,entered,paused,'pause')&&night.visitAfter(true,paused,entered,'resume'));
assert(!project(paused,true).v.patrol);
const cabin=project(entered,true);
assert(cabin.v.patrol.visiting&&!cabin.v.patrol.empty);
assert(cabin.labels.includes('Exit cabin')&&cabin.labels.includes('pill Seat 1'));
assert(!cabin.labels.includes('Left')&&!cabin.labels.includes('enter Seat 1'));
R.corridor(visitor.room,visitor.me,{op:'exit'});
assert(!night.visitAfter(true,entered,viewOf(visitor),'corridor',{op:'exit'}));
assert(!night.visitAfter(true,entered,{...entered,round:2},'state'));
assert(!night.visitAfter(true,entered,entered,'join'));
const inspector=setup('inspector');
const walker=inspector.room.players[1];
walker.role='speaker';
R.corridor(inspector.room,walker,{op:'out'});
inspector.choose('Enter hall');inspector.choose('Right');
const aisle=project(viewOf(inspector)).v.patrol;
assert.deepEqual(aisle.nearby,[{seat:2,dir:0,ally:false}]);
assert.equal(aisle.at,2);
assert(aisle.available.every(Boolean)&&aisle.remaining>0&&aisle.remaining<=15000);
R.corridor(inspector.room,walker,{op:'hide'});
assert.deepEqual(project(viewOf(inspector)).v.patrol.nearby,[]);
inspector.choose('enter Seat 1');
const empty=project(viewOf(inspector));
assert(empty.v.patrol.empty&&empty.labels.includes('dust Seat 1'));
assert.deepEqual(empty.v.patrol.nearby,[]);
inspector.choose('Return');
assert(!project(viewOf(inspector)).v.patrol);
console.log('Patrol projections, hidden walkers and occupied and empty cabin controls passed');

// Exercise the real room adapter against deterministic per-seat rules views.
module.exports=async function trainMessages(){
 const {room,me}=setup('saboteur');
 const ally=room.players[3];
 let expired=false,attempts=0;
 const client=require('./rooms.cjs').roomSeat('Guest',async(n,action,args)=>{
   assert.equal(n,1);
   if(action==='whisper'){
     attempts++;
     if(expired){
       R.phase(room,'voteResult',10);
       me.alive=false;
       room.history.push({type:'vote',round:room.round,outs:[{id:me.id}],votes:[]});
       throw Error('The game moved on.');
     }
     R.whisper(room,me,args.text);
   }
   if(action==='lastWords')R.lastWords(room,me,args.text);
   return {...R.view(room,me),code:'TEST',...(action==='create'?{tok:'fixture'}:{})};
 });
 room.quests[me.id]={key:'clean',n:0,done:false};
 me.reports=[{type:'watch',round:1,targetId:null},{type:'check-blocked',round:2}];
 R.whisper(room,ally,'Team signal');
 await client(-1);
 const v=await client(1);
 assert.equal(v.options[v.journal.teamPlusOne-1],'Team chat');
 assert.equal(v.journal.incoming,1);
 const chat=await client(v.journal.teamPlusOne-1);
 assert.equal(chat.textLimit,160);
 for(const screen of [v,chat]){
   assert.equal(screen.journal.cardRole,me.role);
   assert.equal(screen.journal.questKey,'clean');
   assert.equal(screen.journal.questCount,-1);
   assert(screen.secret.includes('Scored at journey end'));
   assert(screen.secret.slice(screen.journal.cardStart).startsWith('\nNight 2   /   blocked'));
   assert(screen.secret.indexOf('Team signal')>screen.journal.cardStart);
   assert(screen.journal.teamLog.includes('Team votes')&&screen.secret.includes('Team votes'));
   assert(!screen.detail.includes('Team votes')&&!screen.options.join(' ').includes('Pending'));
 }
 me.role='passenger';
 const changed=await client(-2);
 assert(!changed.journal.teamLog&&!changed.editor&&!JSON.stringify(changed).includes('Team signal'));
 me.role='saboteur';
 const restored=await client(-2);
 assert(!restored.editor&&restored.phase==='night');
 const reopened=await client(restored.journal.teamPlusOne-1);
 assert.notEqual(reopened.editor,chat.editor);
 const reply=await client(reopened.submitPlusOne-1,'Understood');
 assert(reply.journal.teamLog.includes('Understood')&&!reply.detail.includes('Understood'));
 assert.equal(reply.journal.incoming,1);
 assert.notEqual(reply.editor,chat.editor);
 expired=true;
 const next=await client(reply.submitPlusOne-1,'Never publish');
 assert.equal(attempts,2);
 assert.equal(next.phase,'voteResult');
 assert(!next.journal.teamLog&&!JSON.stringify(next).includes('Team signal'));
 assert.notEqual(next.editor,reply.editor);
 assert.equal(next.textLimit,120);
 const sent=await client(next.submitPlusOne-1,'Good luck');
 assert(!sent.editor&&sent.detail.includes('Good luck'));
 assert.equal(R.view(room,ally).history.at(-1).lastWords.text,'Good luck');
 assert(!JSON.stringify(sent).includes('Never publish'));
 console.log('Train private replies, expired editor refresh and public last words passed');
};
