// Inspector practice uses the original sequential night mode. Time advances on input.
const R=require('../../lib/last-train-rules');
const bot=require('../../lib/last-train-bot');
const dialogue=require('../../public/last-train-test-strategy');
const actors=['cat','owl','panda','ghost','fox','rabbit'];
const names=['You','Ollie','Mochi','Casper','Fenn','Pip'];
function setup(){
 const roles=['saboteur','medic','passenger','passenger','passenger'];
 for(let i=roles.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [roles[i],roles[j]]=[roles[j],roles[i]];
 }
 roles.unshift('inspector');
 const players=roles.map((role,i)=>({id:'p'+i,name:names[i],role,originalRole:role,
   alive:true,bot:i!==0,used:{},reports:[],botMemory:{pid:'p'+i}}));
 const room={code:'DEMO',hostId:'p0',nightMode:'legacy',rulesVersion:2,version:1,
   nightOrder:['saboteur','medic','inspector'],match:1,round:0,step:0,
   settings:{discussion:'chat',events:false},medicine:{heal:1,poison:1},
   history:[],speeches:[],players,seatOrder:players.map(p=>p.id)};
 R.beginNight(room);
 return room;
}
function act(room,p){
 const v=R.view(room,p);
 dialogue.remember(p.botMemory,v);
 const m=bot.decide(v,p.botMemory);
 if(!m)return;
 if(m.action==='night')R.nightChoice(room,p,m);
 if(m.action==='medicine')R.medicineChoice(room,p,m);
 if(m.action==='speak')R.speak(room,p,m.text);
 if(m.action==='vote')R.vote(room,p,m);
}
function session(){
 let room,actions;
 function render(){
   const me=room.players[0];
   const v=R.view(room,me);
   const name=id=>room.players.find(p=>p.id===id)?.name||'Skip';
   const others=v.players.filter(p=>p.alive&&p.id!==me.id);
   const clues=v.me.reports.filter(r=>r.type==='check').map(r=>name(r.targetId)+'   '+r.alignment);
   const view={train:true,title:'LAST TRAIN    /    Night '+v.round,active:-1,actors,
     names:v.players.map(p=>p.name+(p.alive?'':'   OUT')),
     secret:'Inspector   /   Crew\nCheck one traveller each night. Vote out the Saboteur.\n'+clues.slice(-6).join('\n')};
   actions=[];
   const add=(label,fn)=>actions.push({label,fn});
   const advance=()=>R.advance(room);
   switch(v.phase){
    case 'night':
      view.phase='Cabin inspection';
      view.detail='One Saboteur travels among six passengers.\nChoose a cabin to inspect. Open your private card at dawn.';
      for(const p of others)add(p.name,()=>{R.nightChoice(room,me,{power:'check',targetId:p.id});advance();});
      add('Stay in',advance);
      break;
    case 'morning':
      view.phase='Morning roll call';
      view.detail=v.players.filter(p=>!p.alive).map(p=>p.name+'   /   '+p.alignment).join('\n')||'Everyone is still aboard.';
      add('Continue',advance);
      break;
    case 'discussion':
      view.phase='Lounge   /   Take the floor';
      view.detail='Name a suspect or pass. Your private findings stay hidden until you share them.';
      for(const p of others)add(p.name,()=>R.speak(room,me,'I suspect '+p.name+'.'));
      add('Pass',()=>R.speak(room,me,'I need another clue.'));
      break;
    case 'voting':
      view.phase=v.voteCandidates?'Runoff vote':'Vote to remove a suspect';
      view.detail=(v.speeches||[]).filter(s=>s.round===v.round).map(s=>name(s.id)+'   '+s.text).join('\n')||'No statements.';
      if(me.alive)for(const p of others.filter(p=>!v.voteCandidates||v.voteCandidates.includes(p.id)))
        add(p.name,()=>R.vote(room,me,{targetId:p.id}));
      add(me.alive?'Skip vote':'Watch vote',()=>{if(me.alive)R.vote(room,me,{});});
      break;
    case 'voteResult':case 'revoteInfo':{
      view.phase=v.phase==='revoteInfo'?'Tie   /   Vote again':'Ballot results';
      const votes=v.history.at(-1).votes||[];
      view.detail=votes.map(b=>name(b.id)+'   voted for   '+name(b.targetId)).join('\n');
      add('Continue',advance);
      break;
    }
    case 'finished':
      view.phase=v.winner==='bad'?'Saboteur wins':'Travellers win';
      view.detail=v.players.map(p=>p.name+'    '+R.ROLES[p.role].name).join('\n');
      add('Board again',()=>{room=setup();});
      break;
    default:throw Error(v.phase);
   }
   view.options=actions.map(a=>a.label);
   return view;
 }
 return function step(index){
   if(!room)room=setup();else actions[index].fn();
   for(let i=0;i<40;i++){
     const me=room.players[0];
     if(['settling','gathering'].includes(room.phase)){R.advance(room);continue;}
     if(room.phase==='night'){
       if(me.alive&&R.nightRole(room)==='inspector')return render();
       for(const p of R.alive(room).filter(p=>p.bot&&p.role===R.nightRole(room)))act(room,p);
       R.advance(room);continue;
     }
     if(room.phase==='discussion'&&R.speakerId(room)!==me.id){
       act(room,room.players.find(p=>p.id===R.speakerId(room)));continue;
     }
     if(room.phase==='voting'){
       for(const p of R.alive(room).filter(p=>p.bot&&!room.votes[p.id])){
         if(room.phase!=='voting')break;
         act(room,p);
       }
       if(room.phase!=='voting')continue;
     }
     return render();
   }
   throw Error('Practice phase did not advance');
 };
}
module.exports=session;
if(require.main===module)require('../shared-unity/pipe.cjs')(session());
