// Per-seat UI state. Scores, penalties and the end of the call window
// always come from the existing game handler.
const rows=['High','Low','Closest to 10.5','Pattern'];
function totals(s){
 return s.players.filter(p=>!p.spectator).map(p=>{
   const late=s.latePen[p.id]||0;
   const total=s.rowResults.reduce((n,r)=>n+(!r.tie&&r.losers.includes(p.id)?r.penalty:0),late);
   return {name:p.name,total,late};
 }).sort((a,b)=>a.total-b.total);
}
function pending(s){
 if(!s.settings.drink||!s.allReady)return;
 const active=s.players.filter(p=>!p.spectator);
 for(const row of ['late',...s.rowResults.map(r=>r.row)]){
   const result=s.rowResults.find(r=>r.row===row);
   const owed=active.filter(p=>!s.drunk[row]?.[p.id]&&(row==='late'?s.latePen[p.id]:
     !result.tie&&result.losers.includes(p.id)));
   if(owed.length)return {row,owed};
 }
}
function crownRoom(){
 let panel,round,hand,selected,reactTo;
 function reset(){reactTo=round=panel=null;hand=[];selected=-1;}
 reset();
 function draw(s,v,add,send,compose){
   const host=s.isHost,me=s.players.find(p=>p.id===s.meId);
   const active=s.players.filter(p=>!p.spectator);
   const name=id=>s.players.find(p=>p.id===id)?.name||'Former player';
   const settings=s.settings;
   const done=s.currentRow===4;
   const act=(label,action,data)=>add(label,()=>send(action,data));
   if(round!==s.round){
     reset();round=s.round;hand=s.hand.slice();
   }
   const summary=(settings.timer?settings.timer+'s':'Untimed')+'   /   Jokers '+(settings.jokers?'on':'off')+
     '   /   Penalty ×'+settings.mult+'   /   Calls '+settings.predSec+'s'+(settings.drink?'   /   Drink mode':'');
   if(!settings.chat&&panel==='Chat')panel=null;
   if(panel==='Chat'){
     v.phase='Table chat';
     const messages=s.chat.filter(m=>!m.sys).reverse();
     const reacting=messages.find(m=>m.n===reactTo);
     const back=()=>{panel=reactTo=null;};
     if(reacting){
       v.detail=reacting.name+'    /    '+reacting.text;
       for(const e of ['heart','laugh','up','fire','wow'])
         add(e,async()=>{await send('creact',{n:reacting.n,e});reactTo=null;});
       add('Cancel',()=>{reactTo=null;});
     }else{
       reactTo=null;
       v.detail=messages.map(m=>{
         const reactions=Object.entries(s.chatR[m.n]||{}).map(([e,ids])=>e+' ×'+ids.length).join('  ');
         return '#'+m.n+'   '+m.name+'    /    '+m.text+(reactions?'   •   '+reactions:'');
       }).join('\n')||'No messages yet.';
       compose('chat','Table chat',140);
       for(const m of messages)add('React #'+m.n,()=>{reactTo=m.n;});
     }
     add('Back to table',back);
     return true;
   }
   if(panel==='Settings'&&host&&(s.phase==='lobby'||done)){
     v.phase='Table settings';v.detail=summary+'\nChat and drink mode changes take effect immediately.';
     const change=(label,key,value)=>act(label,'settings',{[key]:value});
     for(const n of [0,30,45,60,90,120])change(n?'Arrange '+n+'s':'Untimed','timer',n);
     for(const n of [7,10,15,20,25,30])change('Calls '+n+'s','predSec',n);
     for(const n of [.5,1,2,3])change('Penalty ×'+n,'mult',n);
     for(const key of ['jokers','chat','drink'])change((settings[key]?'Disable ':'Enable ')+key,key,!settings[key]);
     add('Back to table',()=>{panel=null;});
     return true;
   }
   if(s.phase==='lobby'){
     v.detail+='\n'+summary;
     if(host)add('Settings',()=>{panel='Settings';});
     return false;
   }
   const waiting=active.filter(p=>!p.ready);
   const seconds=until=>Math.max(0,Math.ceil((until-s.now)/1000))+'s';
   if(waiting.length){
     v.detail='Waiting for '+waiting.map(p=>p.name).join(', ')+(s.deadline?'   /   '+seconds(s.deadline):'');
     if(me.spectator)return true;
     if(me.ready){act('Unlock hand','ready',{ready:false});return true;}
     if(hand.length===7){
       v.cards=hand.slice();v.selected=selected;
       v.detail='High / Low / 10.5 / Pattern   •   Tap two to swap\n'+v.detail;
       hand.forEach((c,i)=>add(c,()=>{
         if(selected<0)selected=i;
         else{[hand[i],hand[selected]]=[hand[selected],hand[i]];selected=-1;}
       }));
       add('Lock hand',async()=>{await send('ready',{layout:hand,ready:true});selected=-1;});
     }
     return true;
   }
   const gate=pending(s);
   if(gate){
     v.detail='Waiting for '+gate.owed.map(p=>p.name).join(', ');
     if(gate.owed.includes(me))act('Done','drank',{row:gate.row});
     if(host)act('Continue for everyone','drank',{row:gate.row,all:true});
     return true;
   }
   if(s.predWin&&s.now<s.predWin.until){
     const row=s.myPreds.indexOf(null);
     v.detail=seconds(s.predWin.until)+'   /   '+s.predN+' of '+active.length+' called';
     if(me.spectator)return true;
     v.secret=s.myPreds.map((id,i)=>rows[i]+'   /   '+(!id?'Undecided':id==='-'?'Skip':name(id))).join('\n');
     if(row>=0){
       v.phase='Predict the loser   /   Row '+(row+1);
       for(const p of active)if(p!==me)act(p.name,'predict',{row,target:p.id});
       act('Skip','predict',{row,target:'-'});
     }
     s.myPreds.forEach((id,i)=>{if(id)act('Edit row '+(i+1),'predict',{row:i,target:''});});
     return true;
   }
   if(panel==='Session'){
     v.phase='Session standings';
     v.detail=active.map(p=>{
       const t=p.sess;
       return p.name+'   /   '+(t?p.wins+' wins in '+t.rounds+(t.rounds===1?' round':' rounds')+'   •   '+t.pen+' penalty   •   '+
         t.hits+'/'+t.calls+' calls   •   Best streak '+t.best:'First round');
     }).join('\n');
     add('Back to table',()=>{panel=null;});
     return true;
   }
   if(s.allCalls&&panel==='Calls'){
     v.phase='Table predictions';
     v.detail=active.map(p=>p.name+'   /   '+(s.allCalls[p.id]||[]).map(id=>!id?'—':id==='-'?'Skip':name(id)).join('    ')).join('\n');
     add('Back to table',()=>{panel=null;});
     return true;
   }
   const lines=s.rowResults.map(r=>'Row '+(r.row+1)+'   /   '+rows[r.row]+'   /   '+
     (r.tie?'Tie':r.losers.map(name).join(', ')+' +'+r.penalty)+'\n'+
     r.entries.map(e=>e.name+' '+e.cards.join(' ')).join('    ')+
     (r.hitIds?.length?'\nCorrect calls   /   '+r.hitIds.map(name).join(', '):''));
   if(!done){
     v.phase='Reveal   /   '+rows[s.currentRow];
     if(host)act('Reveal next','flipRowAll',{row:s.currentRow,up:true});
     if(!me.spectator)act('Reveal my row','flipRow',{row:s.currentRow,up:true});
   }else{
     v.phase=s.winners?.length?'Winner   /   '+s.winners.map(name).join(', '):'Draw';
     lines.unshift('Penalty totals   /   '+totals(s).map(t=>t.name+' '+t.total+(t.late?' (late +'+t.late+')':'')).join('    '),
       active.filter(p=>p.nextReady).length+' of '+active.length+' ready for another round');
     if(!me.spectator)act(me.nextReady?'Cancel ready':'Ready again','nextReady',{ready:!me.nextReady});
     if(host){
       act('Deal again','deal');
       if(s.players.length<s.maxPlayers)act('Add bot','addBot');
       if(s.players.some(p=>p.bot))act('Remove bot','removeBot');
       add('Settings',()=>{panel='Settings';});
     }
   }
   v.detail=lines.join('\n')||'Waiting for the first reveal';
   if(s.allCalls)add('Table predictions',()=>{panel='Calls';});
   add('Session standings',()=>{panel='Session';});
   return true;
 }
 function attach(s,add){
   if(!panel&&s.settings.chat)add('Table chat',()=>{panel='Chat';});
 }
 return {draw,reset,attach};
}
module.exports={crownRoom,totals,pending};
