const R=require('../../lib/heist-rules'),bots=require('../../lib/heist-bot'),W=R.W;
const names=['You','Finn','Lex','Pip','Milo','Ollie'],actors=['cat','fox','ninja','rabbit','lion','owl'];
const name=id=>names[Number(id)]||'Skip';
const colors=['Red','Teal','Blue','Gold','Pink','White'];
const glyph=(i,r)=>[2,5].includes(i)?['NE','ES','SW','WN'][r]:['EW','NS'][r%2];
function session(){
 const players=names.map((name,i)=>({name,id:String(i),bot:i>0}));
 const room={players,settings:{discussionSeconds:30}},p=players[0];
 let actions=[],notice='',until=0,proof=[],puzzleId;
 function challenge(c,view,add,invoke){
   const puzzle=c.puzzle,age=Date.now()-c.startedAt;
   if(c.id!==puzzleId){puzzleId=c.id;proof=puzzle.rotations?.slice()||[];}
   view.phase=c.name;
   if(c.kind==='wires'){
     view.detail=proof.length===6?'All wires connected':'Match wire '+(proof.length+1)+'   /   '+colors[puzzle.left[proof.length]];
     puzzle.right.forEach((k,i)=>{if(!proof.includes(i))add(colors[k],()=>{
       if(k===puzzle.left[proof.length])proof.push(i);else proof=[];
     });});
   }else if(c.kind==='memory'){
     view.detail=age<4000?'Remember    '+puzzle.sequence.map(n=>colors[n]).join('   '):'Repeat the sequence    '+proof.map(n=>colors[n]).join('   ');
     if(age>=4000&&proof.length<7)colors.slice(0,4).forEach((c,i)=>add(c,()=>{
       if(i===puzzle.sequence[proof.length])proof.push(i);else proof=[];
     }));
   }else if(c.kind==='scan'){
     view.detail='Inspect the seven areas for five markings. Found '+proof.length+' / 5';
     const spots=[[18,20],[50,14],[82,24],[14,55],[86,58],[30,86],[70,84]];
     spots.forEach(([x,y],i)=>add(['NW','North','NE','West','East','SW','SE'][i],()=>{
       const point={x:x/100,y:y/100};
       if(puzzle.spots.some(s=>W.distance(s,point)<.12)&&!proof.some(s=>W.distance(s,point)<.12))proof.push(point);
     }));
   }else{
     const cells=proof.map((r,i)=>glyph(i,r));
     view.detail='Connect the west input at 1 to the west exit at 4. Rotate the ports.\n'+cells.slice(0,3).join('     ')+'\n'+cells.slice(3).join('     ');
     cells.forEach((s,i)=>add((i+1)+'   '+s,()=>proof[i]=(proof[i]+1)%4));
   }
   add('Cancel',()=>invoke('cancelTask'));
   if(R.proofValid(c,proof)){
     const seconds=Math.ceil((c.minMs-age)/1000);
     if(seconds>0)view.detail+='   /   Calibrating '+seconds+'s';
     else add('Finish',()=>invoke('finishTask',{challengeId:c.id,proof}));
   }
 }
 return index=>{
   if(index===undefined)R.start(room);
   else if(index!==-2){
     try{actions[index]();notice='';}
     catch(e){if(![400,403,409,429].includes(e.status))throw e;notice=e.message;until=Date.now()+2500;}
   }
   R.tick(room);bots.tick(room);R.tick(room);
   const v=R.view(room,p),m=v.me;
   const view={title:'THE GRAND CON',game:'grand-con',actors,names:v.players.map(q=>q.name+(q.alive?'':'  OUT')),
     poll:room.phase!=='finished',active:-1,options:[],secret:'Your role   /   '+m.role,detail:'',phase:room.phase};
   actions=[];
   const add=(s,f)=>{actions.push(f);view.options.push(s);};
   const invoke=(key,data={})=>R[key](room,p,{...data,step:v.step});
   if(room.phase==='briefing'){
     view.poll=false;
     view.detail='Check your private card. Staff must finish jobs or identify the thief. The thief can steal and knock out staff.';
     add('Enter museum',()=>room.deadline=Date.now());
     add('Practice tasks',()=>{});view.routes=['','museum-tasks'];
   }else if(room.phase==='live'&&m.challenge)challenge(m.challenge,view,add,invoke);
   else if(room.phase==='live'){
     const here=m.position,near=q=>W.distance(here,q)<38;
     const route=(label,q,fn)=>near(q)?add(label,fn):add('Go • '+label,()=>invoke('move',{x:q.x,y:q.y}));
     view.phase=(W.roomAt(here)?.name||'Hallway')+'    /    Jobs '+v.progress.done+' of '+v.progress.total;
     view.detail='Nearby   '+(v.nearby.map(q=>name(q.id)).join(', ')||'Nobody')+
       '\n'+(m.bag?'Deliver to '+m.bag.dest:'Select a destination. Choose the job again on arrival.')+
       (v.sabotage?'\nSabotage   '+v.sabotage.kind:'')+(m.camera?'\nCamera   '+m.camera.players.map(q=>name(q.id)).join(', '):'');
     view.map=[...W.ROOMS.map(q=>({x:q.x,y:q.y,w:q.w,h:q.h,label:q.name})),
       ...W.DOORS.map(q=>({x:q.x,y:q.y,w:q.w,h:q.h,label:''})),
       ...v.nearby.map(q=>({x:q.x,y:q.y,label:name(q.id)})),{x:here.x,y:here.y,label:'You'}];
     if(m.alive){
       for(const body of v.bodies){
         route('Report '+name(body.playerId),body,()=>invoke('report',{bodyId:body.id}));
         if(m.role==='medic'&&!m.usedMedic)route('Revive',body,()=>invoke('revive',{bodyId:body.id}));
       }
       if(m.team==='thief'){
         for(const q of v.nearby.filter(q=>!m.allies.includes(q.id)))route('KO '+name(q.id),q,()=>invoke('knockout',{targetId:q.id}));
         if(!m.bag)for(const q of W.TRANSPORT.filter(q=>['gallery','vault'].includes(q.room)))route('Steal • '+q.room,q,()=>invoke('steal',{station:q.id}));
         add('Cut lights',()=>invoke('sabotage',{kind:'lights'}));
         for(const door of W.DOORS)add('Lock '+door.name,()=>invoke('sabotage',{kind:'door',door:door.id}));
       }
       if(m.emergency)route('Meeting',W.EMERGENCY,()=>invoke('emergency'));
       route('CCTV',W.CCTV,()=>invoke('camera'));
     }
     if(m.bag)route('Deliver',W.TRANSPORT.find(q=>q.id===m.bag.dest),()=>invoke('deliver'));
     if(v.sabotage){
       const q=v.sabotage.kind==='lights'?W.STATIONS[3]:W.repairPoint(W.DOORS.find(d=>d.id===v.sabotage.door),here);
       route('Repair',q,()=>invoke('beginTask',{repair:true}));
     }
     if(m.alive||m.team==='staff'){
       for(const j of [...m.jobs,...v.recovery].filter(j=>!j.done))route(j.room+' • '+j.name,j,()=>invoke(j.kind==='carry'?'pickup':'beginTask',{jobId:j.id}));
       for(const j of v.joints.filter(j=>!j.done))route('Statue • '+j.room,j,()=>invoke('hold',{jobId:j.id,pull:1}));
     }
     W.ROOMS.forEach((q,i)=>{
       view.map[i].actionPlusOne=view.options.length+1;
       add(q.name,()=>invoke('move',{x:q.x+120,y:q.y+110}));
     });
   }else if(room.phase==='discussion'){
     view.detail=v.chat.map(q=>name(q.id)+'   '+q.text).join('\n');
     for(const q of v.players.filter(q=>q.alive&&q.id!==p.id))add('Suspect '+q.name,()=>invoke('chat',{text:'I suspect '+q.name}));
     add('Begin vote',()=>R.beginVote(room));
   }else if(room.phase==='voting'){
     view.detail='Vote to remove a suspect or skip.';
     if(m.alive&&!m.vote){
       for(const q of v.players.filter(q=>q.alive))add(q.name,()=>invoke('vote',{targetId:q.id}));
       add('Skip',()=>invoke('vote'));
     }
   }else if(room.phase==='verdict'){
     view.detail=v.verdict.ballots.map(q=>name(q.id)+'   voted   '+(q.target?name(q.target):'Skip')).join('\n');
     view.phase=v.verdict.out?name(v.verdict.out)+' removed   /   '+v.verdict.alignment:'No removal';
     add('Continue',()=>room.deadline=Date.now());
   }else if(room.phase==='finished'){
     view.phase=v.winReason;
     view.detail=v.roles.map(q=>name(q.id)+'   '+q.role).join('\n');
     add('Replay',()=>R.start(room));
   }
   if(notice&&Date.now()<until)view.detail=notice+'\n'+view.detail;
   return view;
 };
}
module.exports=session;
if(require.main===module)require('../shared-unity/pipe.cjs')(session());
