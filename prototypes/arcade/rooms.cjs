// One local seat per connection. Tokens remain in this process.
const {randomUUID}=require('node:crypto');
const endpoints=['game','last-train'];
const games=['crown-clash','last-train'];
const titles=['Crown Clash','Last Train'];
const looks=['fox','panda','owl','rabbit','cat','dog','bear','frog','lion','koala','tiger','pig'];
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
function roomSeat(user){
 let whispering=false,showFloor=false,box=false,recipient=null,serial=0,page=0;
 function closeBox(){
   box=false;recipient=null;page=0;serial++;
 }
 let n,seat,s,actions=[],selected=-1,hand=[],round,notice='',until=0;
 async function send(action,data={}){
   const args={...seat,name:user,version:s?.version,match:s?.match,round:s?.round,step:s?.step,lotNumber:s?.lotNumber,
     board:s?.board,dealStep:s?.dealStep,turn:s?.turn,...data};
   const next=await request(n,action,args);
   if(action==='leave'){
     if(s.hostId===seat.pid)tables.delete(n+'-'+seat.code);
     closeBox();seat=s=round=undefined;return;
   }
   if(next.tok)seat={tok:next.tok,pid:next.meId,code:next.code};
   if(s?.phase!==next.phase||s?.match!==next.match||s?.round!==next.round||s?.step!==next.step||s?.paused!==next.paused){
     whispering=false;showFloor=false;closeBox();
   }
   s=next;
   const key=n+'-'+seat.code;
   if(s.phase==='lobby'&&s.players.some(p=>p.id===s.hostId&&!p.departed))tables.set(key,{code:s.code,n});
   else tables.delete(key);
 }
 function draw(){
   const v={title:'LOCAL ROOMS',phase:'Create a table or join another player',detail:'On this Mac only',game:'arcade',actors:['fox'],names:[user],options:[],poll:true};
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
   const visible=[me,...present.filter(p=>p!==me)].slice(0,12);
   Object.assign(v,{game:games[n],title:titles[n]+'    /    '+s.code,phase:s.phase,
     train:n===1,actors:visible.map((p,i)=>looks[n===1?present.indexOf(p):i]),names:visible.map(p=>p.name),
     detail:s.players.filter(p=>!p.departed).map(p=>p.name+(p.id===s.hostId?' (host)':'')).join('   ')});
   function compose(action,label,limit){
     v.editor='input-'+serial;
     v.textLimit=limit;v.editorLabel=label;
     add(action==='letter'?'Send letter':'Send message',async text=>{
       await send(action,{text,...(action==='letter'?{targetId:recipient}:{})});
       serial++;recipient=null;page=0;until=0;
     });
     v.submitPlusOne=v.options.length;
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
       if(n!==1||visible.length<12)doIt('Add bot','addBot');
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
     if(n===1)mailButton();
     doIt('Leave','leave');return v;
   }
   if(n===0){
     if(round!==s.round){round=s.round;hand=s.hand.slice();selected=-1;}
     if(!me.ready&&hand.length===7){
       v.cards=hand.slice();v.selected=selected;v.detail='Choose two cards to swap. High / Low / 10.5 / Pattern';
       hand.forEach((c,i)=>add(c,()=>{
         if(selected<0)selected=i;
         else{[hand[i],hand[selected]]=[hand[selected],hand[i]];selected=-1;}
       }));
       doIt('Lock hand','ready',{layout:hand,ready:true});return v;
     }
     if(s.predWin&&s.now<s.predWin.until){
       const row=s.myPreds.indexOf(null);
       if(row>=0){
         v.phase='Predict the loser   /   Row '+(row+1);
         for(const q of peers)doIt(q.name,'predict',{row,target:q.id});
         doIt('Skip','predict',{row,target:'-'});
       }
     }else if(s.players.every(p=>p.ready||p.spectator)&&host){
       if(s.currentRow<4)doIt('Reveal next','flipRowAll',{row:s.currentRow,up:true});
       else doIt('Deal again','deal');
     }
     v.detail=s.rowResults.map(r=>'Row '+(r.row+1)+'   '+r.entries.map(e=>e.name+' '+e.cards.join(' ')).join('   ')+'   '+(r.tie?'Tie':r.losers.map(name).join(', ')+' +'+r.penalty)).join('\n')||'Waiting for the table';
     if(s.winners)v.phase=s.winners.map(name).join(', ')||'Draw';
   }else if(n===1){
     v.secret=[s.me.role,...(s.me.reports||[]).slice(-5).map(q=>[q.type,name(q.targetId),q.alignment].join(' '))].join('\n');
     if(s.paused){
       v.phase='Paused';
       v.detail='Journey paused    /    '+s.phase;
       if(host)doIt('Resume','resume');
       return v;
     }
     if(s.phase==='briefing'&&!s.me.ready)doIt('Ready','ready');
     if(s.phase==='night'&&s.me.alive){
       if(Array.isArray(s.me.whispers)){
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
       }
       const hall=s.corridor;
       if(hall){
         const target=s.players.find(p=>p.seat===hall.at);
         v.detail='Corridor   /   '+(target?'Door '+hall.at+'   '+target.name:'Home')+'   /   '+Math.ceil(hall.remaining/1000)+'s left'+
           '\n'+hall.nearby.map(q=>'Footsteps at '+q.seat).join('  ');
         if(target&&target.id!==s.meId&&target.alive&&!target.departed){
           const op=hall.empty?(hall.lead?'bomb':'dust'):hall.lead&&hall.lead!==seat.pid?'mark':'enter';
           doIt(op+' '+target.name,'corridor',{op,targetId:target.id});
         }
         if(!hall.at){
           if(!hall.done&&hall.remaining>0&&!(s.me.role==='passenger'&&s.round===1))doIt('Enter hall','corridor',{op:'out'});
           const device=s.receiver;
           if(device&&!device.found){
             v.detail+='\nReceiver parts '+device.parts.length+(device.pending?'   Searching…':'');
             if(!device.pending&&!device.moving)for(let dir=0;dir<15;dir++){
               if(!device.tried.includes(dir))doIt('Search '+(dir+1),'corridor',{op:'search',dir});
             }
           }
         }
         else{
           if(hall.empty)doIt('Exit cabin','corridor',{op:'exit'});
           else doIt(hall.hidden?'Show':'Hide','corridor',{op:'hide'});
           if(!hall.empty)for(const dir of [-1,1])doIt(dir<0?'Left':'Right','corridor',{op:'step',dir});
           doIt('Return','corridor',{op:'return'});
         }
       }
       const power={inspector:'check',guard:'guard',porter:'post',brave:'cover',conductor:'manifest',steward:'pill'}[s.nightRole];
       if(power)for(const q of peers)doIt(power+' '+q.name,'night',{power,targetId:q.id});
       if(s.nightRole==='medic'){
         if(s.me.patientId&&s.me.medicine.heal)doIt('Heal','medicine',{power:'heal'});
         if(s.me.medicine.poison)for(const q of peers)doIt('Poison '+q.name,'medicine',{power:'poison',targetId:q.id});
       }
       for(const key of {witness:['watch','glimpse'],careful:['lock'],signalman:['signal']}[s.nightRole]||[])doIt(key,'night',{power:key});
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
     mailButton();
     if(host&&(!s.openFloor||s.phase==='voteResult'&&(s.revealed||!s.history.at(-1)?.outs.length))&&['morning','voteResult'].includes(s.phase))doIt('Continue','advance');
   }
   return v;
 }
 return async (i,text)=>{
   if(i===-3){
     if(seat)try{await send('leave');}catch{}
     closeBox();seat=s=round=undefined;return;
   }
   try{
     if(i===-2&&seat)await send('state');
     else if(i>=0)await actions[i](text);
   }catch(e){
     notice=e.message;until=Date.now()+3500;
     if(!seat||/removed|session has ended|not in this room|load your place/i.test(notice)){seat=s=round=undefined;}
   }
   const v=draw();
   if(Date.now()<until)v.detail=notice+'\n'+v.detail;
   return v;
 };
}
module.exports={roomSeat,request};
