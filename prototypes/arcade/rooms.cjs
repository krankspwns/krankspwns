// One local seat per connection. Tokens remain in this process.
const {randomUUID}=require('node:crypto');
const endpoints=['game','last-train'];
const games=['crown-clash','last-train'];
const titles=['Crown Clash','Last Train'];
const {AVATARS}=require('../../lib/catalog');
// Preserve explicit guest choices, including matching characters. Resolve
// bot collisions in public seat order before moving the viewer to the front.
function appearances(present,n){
 const looks=new Map(),used=new Set();
 for(const p of present.filter(p=>!p.bot)){
   const id=n===0?p.avatar:p.look?.av;
   const model=AVATARS.includes(id)?id:'fox';
   looks.set(p.id,model);used.add(model);
 }
 for(const p of present.filter(p=>p.bot)){
   const id=n===0?p.avatar:p.look?.av;
   const model=AVATARS.includes(id)&&!used.has(id)?id:AVATARS.find(a=>!used.has(a));
   looks.set(p.id,model);used.add(model);
 }
 return looks;
}
const tables=new Map();

async function request(n,action,args){
 if(Object.keys(process.env).some(k=>/REDIS|KV_REST|LIVEKIT|DATABASE_URL/.test(k)))throw Error('Isolated local runs only');
 let result,status;
 const method=action==='state'?'GET':'POST';
 const body={...args,action,requestId:randomUUID()};
 const req={method,url:'/',query:method==='GET'?{...body,f:'1'}:{},headers:{'x-tok':args.tok},body};
 await require('../../api/'+endpoints[n])(req,{setHeader(){},status(s){status=s;return this;},json(v){result=v;}});
 if(status!==200)throw Error(result?.error||'Seat unavailable');
 return result;
}
function roomSeat(user,requestSeat=request){
 const crown=require('./crown-room.cjs').crownRoom();
 const activities=require('./activities.cjs')();
 const social=require('./train-social.cjs').social();
 const ghost=require("./ghost.cjs")();
 let visiting=false,whispering=false,showFloor=false,box=false,recipient=null,serial=0,page=0;
 function closeBox(){
   box=false;recipient=null;page=0;serial++;
 }
 let avatar='fox',journey=0;
 const cabinIds=new Map();
 let n,seat,s,actions=[],notice='',until=0;
 async function send(action,data={}){
   const args={...seat,name:user,version:s?.version,match:s?.match,round:s?.round,step:s?.step,lotNumber:s?.lotNumber,
     board:s?.board,dealStep:s?.dealStep,turn:s?.turn,...data};
   // Crown replaces the local snapshot on every action and reconnect.
   // Ask for the whole retained chat, without caching evicted messages.
   if(n===0)args.cn=0;
   if(action==='create'||action==='join')args.avatar=avatar;
   let next;
   try{next=await requestSeat(n,action,args);}
   catch(error){
     // Refresh rejected actions without retrying them. An expired composer
     // must disappear before the next frame, even if the user is still typing.
     const refresh=n===0?['place','move','unplace','ready','predict','chat','creact']:
       ['whisper','lastWords','letter','loungeChat','speak'];
     if(!refresh.includes(action))throw error;
     try{await send('state');}
     catch{crown.reset();seat=s=undefined;}
     throw error;
   }
   if(action==='leave'){
     if(s.hostId===seat.pid)tables.delete(n+'-'+seat.code);
     closeBox();crown.reset();seat=s=undefined;return;
   }
   if(next.tok)seat={tok:next.tok,pid:next.meId,code:next.code};
   // End private drafts when a seat or role changes, even if the table
   // is still rendering the same night step.
   if(n===0&&s?.settings?.chat!==next.settings?.chat)serial++;
   const changedGuest=n===1&&s&&(s.meId!==next.meId||s.code!==next.code||
     s.me?.role!==next.me?.role||s.me?.alive!==next.me?.alive);
   if(changedGuest||s?.phase!==next.phase||s?.match!==next.match||s?.round!==next.round||s?.step!==next.step||s?.paused!==next.paused){
     whispering=false;showFloor=false;closeBox();ghost.reset();social.reset();
   }
   if(n===1)visiting=require('./night.cjs').visitAfter(visiting,s,next,action,data);
   if(n===1&&(!s||s.match!==next.match||s.meId!==next.meId||s.code!==next.code||
       ['lobby','finished'].includes(s.phase)&&!['lobby','finished'].includes(next.phase))){
     journey++;cabinIds.clear();
   }
   s=next;
   const key=n+'-'+seat.code;
   if(s.phase==='lobby'&&s.players.some(p=>p.id===s.hostId&&!p.departed))tables.set(key,{code:s.code,n});
   else tables.delete(key);
 }
 function draw(){
   const v={title:'LOCAL ROOMS',phase:'Create a table or join another player',detail:'On this Mac only',game:'arcade',actors:[avatar],names:[user],options:[],poll:true};
   actions=[];
   function add(label,fn){v.options.push(label);actions.push(fn);}
   function doIt(label,action,data){add(label,()=>send(action,data));}
   if(!seat){
     titles.forEach((t,i)=>add('Create • '+t,()=>{n=i;return send('create');}));
     for(const t of tables.values())add('Join '+titles[t.n]+' '+t.code,()=>{n=t.n;return send('join',{code:t.code});});
     return v;
   }
   const host=seat.pid===s.hostId,me=s.players.find(p=>p.id===seat.pid);
   const name=id=>s.players.find(p=>p.id===id)?.name||'Skip';
   const peers=s.players.filter(p=>p.id!==seat.pid&&!p.departed&&p.alive!==false);
   const present=s.players.filter(p=>!p.departed);
   const looks=appearances(present,n);
   const visible=[me,...present.filter(p=>p!==me)].slice(0,12);
   Object.assign(v,{localRoom:true,game:games[n],title:titles[n]+'    /    '+s.code,phase:s.phase,
     train:n===1,actors:visible.map(p=>looks.get(p.id)),names:visible.map(p=>p.name),
     detail:s.players.filter(p=>!p.departed).map(p=>p.name+(p.id===s.hostId?' (host)':'')).join('   ')});

   function compose(action,label,limit){
     v.editor='input-'+serial;
     v.textLimit=limit;v.editorLabel=label;
     add(action==='letter'?'Send letter':'Send message',async text=>{
       const last=action==='chat'?s.chat.findLast(m=>m.id===seat.pid&&!m.sys):null;
       if(last&&Date.now()-last.at<600)throw Error('Wait a moment before sending again.');
       await send(action,{text,...(action==='letter'?{targetId:recipient}:{})});
       serial++;recipient=null;page=0;until=0;
     });
     v.submitPlusOne=v.options.length;
   }
   if(n===0){
     const handled=crown.draw(s,v,add,send,compose,visible);
     crown.attach(s,add,v,send);
     if(handled)return v;
   }
   if(n===1){
     if(!['lobby','finished'].includes(s.phase)){
       // Anonymous passenger slots stay stable when a preceding seat leaves.
       const cabins=visible.map(p=>{
         if(!cabinIds.has(p.id))cabinIds.set(p.id,cabinIds.size);
         return cabinIds.get(p.id);
       });
       v.journal={journey,cabins,enabled:false,seconds:Math.max(0,Math.ceil((s.remainingMs||0)/1000))};
     }
     activities.sync(s,v);
     if(social.draw(s,v,add,send))return v;
   }
   const letters=n===1?s.me.letters||[]:[];
   function mailButton(){
     const unread=letters.filter(m=>!m.read).length;
     add(unread?'Letters ('+unread+')':'Letters',()=>{box=true;serial++;});
   }
   if(n===1&&box&&!s.paused){
     v.phase='Letterbox';
     const quiet=s.event?.key==='quiet'&&['settling','night'].includes(s.phase);
     const targets=present.filter(p=>p!==me&&!p.bot&&
       (['lobby','finished'].includes(s.phase)||p.alive===me.alive));
     const to=targets.find(p=>p.id===recipient);
     if(to&&!quiet){
       v.detail='Private letter to '+to.name;
       compose('letter','Letter',500);
       add('Cancel',()=>{recipient=null;serial++;});
     }else{
       recipient=null;
       const pages=Math.max(1,Math.ceil(letters.length/10));
       page=Math.min(page,pages-1);
       const batch=letters.slice().reverse().slice(page*10,page*10+10);
       const unread=batch.filter(m=>!m.read&&m.to===seat.pid);
       v.detail=(batch.length?'Open Private card to read letters. Page '+(page+1)+' of '+pages:'No letters yet.')+
         (quiet?'\nQuiet carriage. Writing is closed tonight.':targets.length?'\nChoose a traveller to write to.':'\nNo eligible human recipients.');
       v.secret=batch.map(m=>(m.from===seat.pid?'To '+name(m.to):'From '+name(m.from))+
         (m.read?'':'   NEW')+'\n'+m.text).join('\n\n');
       if(unread.length)doIt('Mark page read','dismissLetters',{letterIds:unread.map(m=>m.id)});
       if(page>0)add('Newer letters',()=>page--);
       if(page+1<pages)add('Older letters',()=>page++);
       if(!quiet)for(const target of targets)add('Write to '+target.name,()=>{recipient=target.id;serial++;});
     }
     add('Close letters',closeBox);
     return v;
   }
   if(['lobby','finished'].includes(s.phase)){
     if(s.phase==='finished')v.detail=s.winReason||s.winningTeam||s.winner||
       (s.loser?name(s.loser)+' holds the Joker':s.scores?.join('  /  ')||'Match complete');
     if(host){
       if(visible.length<12)doIt('Add bot','addBot');
       if(s.players.some(p=>p.bot))doIt('Remove bot','removeBot');
       doIt('Start',n===0?'deal':'start',{openFloor:true});
       if(n===1){
         const settings={extra:'brave',blocker:false,discussion:'chat',events:true,footsteps:true,observers:true,...s.settings};
         if(settings.openFloor==null)settings.openFloor=true;
         v.detail+='\n'+visible.length+'/12 travellers   /   '+(settings.openFloor?'Open lounge':'Timed speeches')+
           '   /   '+(settings.quick?'Quick':'Standard');
         doIt('Shuffle roles','shuffleRoles');
         for(const [key,label] of [['events','Events'],['footsteps','Footsteps'],['quick','Quick play'],['openFloor','Open lounge'],['autoShuffle','Auto shuffle']]){
           doIt(label+(settings[key]?' on':' off'),'settings',{...settings,[key]:!settings[key]});
         }
         if(settings.roles||settings.autoShuffle){
           doIt('Use standard roles','settings',{...settings,autoShuffle:false,roles:null});
         }else{
           if(visible.length===12)doIt('Blocker '+(settings.blocker?'on':'off'),'settings',{...settings,blocker:!settings.blocker});
           if(visible.length>=9)doIt(settings.extra==='brave'?'Use Speaker':'Use Brave','settings',
             {...settings,extra:settings.extra==='brave'?'speaker':'brave'});
         }
         if(!settings.openFloor){
           for(const speakSeconds of [15,20,30,45])doIt('Speeches '+speakSeconds+'s','settings',{...settings,speakSeconds});
           v.detail+='   /   '+settings.speakSeconds+'s';
         }
       }
       for(const q of peers.filter(p=>!p.bot))doIt('Remove '+q.name,'kick',{target:q.id,targetId:q.id});
     }
     if(n===1){mailButton();social.attach(s,v,add);}
     doIt('Leave','leave');v.leavePlusOne=v.options.length;return v;
   }
   if(n===1){
     const night=require('./night.cjs'),reports=night.journalReports(s);
     const header=night.cardHeader(s);
     v.secret=night.reports(s,reports,header);
     Object.assign(v.journal,night.teamCopy(s),{enabled:true,reports,cardStart:header.length,cardRole:s.me.role});
     const quest=s.me.quest;
     if(quest){
       v.journal.questKey=quest.key;
       v.journal.questCount=quest.done?quest.target:quest.end?-1:quest.n;
     }
     v.secret+=require('./train-social.cjs').questCard(quest);
     if(s.paused){
       v.phase='Paused';
       v.detail='Journey paused    /    '+s.phase;
       if(host)doIt('Resume','resume');
       return v;
     }
     if(activities.draw(s,v,add,send))return v;
     if(ghost.draw(s,v,add,send))return v;
     if(s.phase==='briefing'&&!s.me.ready)doIt('Ready','ready');
     if(s.phase==='night'&&s.me.alive){
       const team=night.teamChat(s);
       if(team){
         Object.assign(v.journal,team);
         const messages=s.me.whispers;
         v.secret+='\nTeam   /   '+s.me.allies.map(p=>p.name+(p.alive?'':' (out)')).join(', ')+
           '\n'+messages.map(m=>name(m.id)+'   '+m.text).join('\n');
         if(whispering){
           v.phase='Team chat';
           v.detail='Open Private card to read team messages.';
           if(messages.filter(m=>m.id===seat.pid).length<6)compose('whisper','Team only',160);
           else v.detail+=' You have sent six messages this turn.';
           add('Back to night',()=>{whispering=false;serial++;});
           return v;
         }
         add('Team chat',()=>{whispering=true;serial++;});
         v.journal.teamPlusOne=v.options.length;
       }
       require('./night.cjs').controls(s,v,doIt,visiting);
     }
     if(s.phase==='discussion'){
       v.detail=(s.messages||s.speeches||[]).map(q=>name(q.id)+'   '+q.text).join('\n');
       const speaking=s.openFloor?s.canTalk:s.speakerId===seat.pid;
       if(speaking&&!showFloor)compose(s.openFloor?'loungeChat':'speak','Discussion',280);
       if(speaking)for(const q of peers)doIt('Suspect '+q.name,s.openFloor?'loungeChat':'speak',{text:'I suspect '+q.name});
       if(host&&s.openFloor)doIt('End discussion','endFloor');
       if(s.openFloor){
         add(showFloor?'Read messages':'Lounge floor',()=>{showFloor=!showFloor;});
         if(showFloor){
           v.detail=(s.messages||[]).slice(-2).map(q=>name(q.id)+'   '+q.text).join('\n');
           require('./lounge.cjs')(s,v,doIt);
         }
       }
     }
     if(s.phase==='voting'&&s.me.alive&&!s.me.vote){
       for(const q of [...peers,me].filter(q=>!s.voteCandidates||s.voteCandidates.includes(q.id))){
         doIt(q.name,'vote',{targetId:q.id});
         if(s.me.role==='speaker'&&!s.me.used.double)doIt('Double '+q.name,'vote',{targetId:q.id,doubled:true});
       }
       doIt('Skip','vote');
     }

     if(['morning','voteResult','revoteInfo'].includes(s.phase)){
       const event=s.history.at(-1);
       if(event?.lastWords)v.detail=name(event.lastWords.id)+'   /   '+event.lastWords.text+'\n'+v.detail;
       else if(s.phase==='voteResult'&&event?.type==='vote'&&event.outs.some(p=>p.id===seat.pid))
         compose('lastWords','Last words',120);
       v.detail='Out   /   '+(event?.outs.map(p=>name(p.id)).join(', ')||'Nobody')+'\n'+v.detail;
     }
     if(s.phase==='morning'&&s.canChooseTime)require('./lounge.cjs')(s,v,doIt);
     if(s.remainingMs!=null)v.detail=Math.ceil(s.remainingMs/1000)+'s left\n'+v.detail;
     if(host)doIt('Pause','pause');
     social.attach(s,v,add);
     mailButton();
     if(host&&(!s.openFloor||s.phase==='voteResult'&&(s.revealed||!s.history.at(-1)?.outs.length))&&['morning','voteResult'].includes(s.phase))doIt('Continue','advance');
   }
   return v;
 }
 return async (i,text,selected)=>{
   if(i===-1&&!seat&&AVATARS.includes(selected))avatar=selected;
   if(i===-3){
     if(seat)try{await send('leave');}catch{}
     closeBox();crown.reset();seat=s=undefined;return;
   }
   try{
     if(i===-4&&seat&&n===1)await activities.complete(s,send);
     else if(i===-2&&seat)await send('state');
     else if(i>=0)await actions[i](text);
   }catch(e){
     notice=e.message;until=Date.now()+3500;
     if(!seat||/removed|session has ended|not in this room|load your place/i.test(notice)){crown.reset();seat=s=undefined;}
   }
   const v=draw();
   if(Date.now()<until)v.detail=notice+'\n'+v.detail;
   return v;
 };
}
module.exports={roomSeat,request};
