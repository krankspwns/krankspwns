// One local seat per connection. Tokens remain in this process.
const {randomUUID}=require('node:crypto');
const endpoints=['game','last-train'];
const games=['crown-clash','last-train'];
const titles=['Crown Clash','Last Train'];
const looks=['fox','panda','owl','rabbit','cat','dog'];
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
 let n,seat,s,actions=[],selected=-1,hand=[],round,notice='',until=0;
 async function send(action,data={}){
   const args={...seat,name:user,version:s?.version,match:s?.match,round:s?.round,step:s?.step,lotNumber:s?.lotNumber,
     board:s?.board,dealStep:s?.dealStep,turn:s?.turn,...data};
   const next=await request(n,action,args);
   if(action==='leave'){
     if(s.hostId===seat.pid)tables.delete(n+'-'+seat.code);
     seat=s=round=undefined;return;
   }
   if(next.tok)seat={tok:next.tok,pid:next.meId,code:next.code};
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
   const visible=[me,...s.players.filter(p=>p!==me&&!p.departed)].slice(0,6);
   Object.assign(v,{game:games[n],title:titles[n]+'    /    '+s.code,phase:s.phase,
     actors:visible.map((p,i)=>looks[i]),names:visible.map(p=>p.name),
     detail:s.players.filter(p=>!p.departed).map(p=>p.name+(p.id===s.hostId?' (host)':'')).join('   ')});
   if(['lobby','finished'].includes(s.phase)){
     if(s.phase==='finished')v.detail=s.winReason||s.winningTeam||s.winner||
       (s.loser?name(s.loser)+' holds the Joker':s.scores?.join('  /  ')||'Match complete');
     if(host){
       doIt('Add bot','addBot');
       if(s.players.some(p=>p.bot))doIt('Remove bot','removeBot');
       doIt('Start',n===0?'deal':'start');
       for(const q of peers.filter(p=>!p.bot))doIt('Remove '+q.name,'kick',{target:q.id,targetId:q.id});
     }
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
     if(s.phase==='briefing'&&!s.me.ready)doIt('Ready','ready');
     if(s.phase==='night'&&s.me.alive){
       const hall=s.corridor;
       if(hall){
         const target=s.players[hall.at-1];
         v.detail='Corridor   /   '+(hall.at?'Door '+hall.at+'   '+target.name:'Home')+'   /   '+Math.ceil(hall.remaining/1000)+'s left'+
           '\n'+hall.nearby.map(q=>'Footsteps at '+q.seat).join('  ');
         if(hall.at&&target.id!==s.meId){
           const op=hall.empty?(s.nightRole==='saboteur'?'bomb':'dust'):'enter';
           doIt(op+' '+target.name,'corridor',{op,targetId:target.id});
         }
         if(!hall.at)doIt('Enter hall','corridor',{op:'out'});
         else{
           for(const dir of [-1,1])doIt(dir<0?'Left':'Right','corridor',{op:'step',dir});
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
       v.detail=(s.speeches||[]).map(q=>name(q.id)+'   '+q.text).join('\n');
       if(s.speakerId===seat.pid||s.canTalk)for(const q of peers)doIt('Suspect '+q.name,s.openFloor?'loungeChat':'speak',{text:'I suspect '+q.name});
       if(host&&s.openFloor)doIt('End discussion','endFloor');
     }
     if(s.phase==='voting'&&s.me.alive&&!s.me.vote){
       for(const q of peers.filter(q=>!s.voteCandidates||s.voteCandidates.includes(q.id)))doIt(q.name,'vote',{targetId:q.id});
       doIt('Skip','vote');
     }
     if(host&&['morning','voteResult'].includes(s.phase))doIt('Continue','advance');
   }
   return v;
 }
 return async i=>{
   if(i===-3){
     if(seat)try{await send('leave');}catch{}
     seat=s=round=undefined;return;
   }
   try{
     if(i===-2&&seat)await send('state');
     else if(i>=0)await actions[i]();
   }catch(e){
     notice=e.message;until=Date.now()+3500;
     if(!seat||/removed|not in this room|load your place/i.test(notice)){seat=s=round=undefined;}
   }
   const v=draw();
   if(Date.now()<until)v.detail=notice+'\n'+v.detail;
   return v;
 };
}
module.exports={roomSeat,request};
