// Per-seat UI state. Scores, penalties and the end of the call window
// always come from the existing game handler.
const rows=['High','Low','Closest to 10.5','Pattern'];
function points(s,p){
 const late=s.latePen[p.id]||0;
 const total=s.rowResults.reduce((n,r)=>n+(!r.tie&&r.losers.includes(p.id)?r.penalty:0),late);
 return {name:p.name,total,late};
}
function totals(s){
 return s.players.filter(p=>!p.spectator).map(p=>points(s,p)).sort((a,b)=>a.total-b.total);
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
 let panel,round,reactTo;
 const flips=new Map();
 function reset(){reactTo=round=panel=null;flips.clear();}
 function reveal(s,visible){
   const now=Date.now(),row=s.currentRow;
   const board={row,seats:[],faces:[],ages:[],points:[],losses:[]};
   const limit=[1,2,4,7,7][row];
   visible.forEach((p,seat)=>{
     if(p.spectator)return;
     board.seats.push(seat);
     board.points.push(points(s,p).total);
     board.losses.push(s.rowResults.reduce((mask,r)=>
       !r.tie&&r.losers.includes(p.id)?mask|(1<<r.row):mask,0));
     if(!flips.has(p.id))flips.set(p.id,[]);
     const times=flips.get(p.id);
     for(let i=0;i<7;i++){
       const card=p.board[i];
       if(i>=limit||!card?.up||card.c==='?'){
         board.faces.push('');board.ages.push(-1);continue;
       }
       // A poll, score sheet or seat reordering must not restart a flip.
       times[i]??=now;
       board.faces.push(card.c);
       board.ages.push(Math.min(1000,Math.max(0,now-times[i])));
     }
   });
   const verdict=s.rowResults.find(r=>r.row===row-1);
   // Index calls and verdicts in the same compact order as faces. The player
   // maps those indices through board.seats when positioning each effect.
   const roster=board.seats.map(i=>visible[i]);
   const index=new Map(roster.map((p,i)=>[p.id,i]));
   if(verdict&&Number.isSafeInteger(verdict.at)&&index.size===roster.length&&
      verdict.entries.length===roster.length&&new Set(verdict.entries.map(e=>e.id)).size===roster.length&&
      verdict.entries.every(e=>index.has(e.id))){
     const seat=id=>index.get(id)??-2;
     board.strike={deal:s.round,age:Math.max(0,Math.min(60000,now-verdict.at)),
       penalty:verdict.penalty,order:verdict.entries.map(e=>seat(e.id)),
       picks:roster.map(p=>{
         const id=s.allCalls[p.id]?.[row-1];
         return id==='-'?-1:seat(id);
       })};
   }
   return board;
 }
 reset();
 function draw(s,v,add,send,compose,visible){
   const host=s.isHost,me=s.players.find(p=>p.id===s.meId);
   const active=s.players.filter(p=>!p.spectator);
   const name=id=>s.players.find(p=>p.id===id)?.name||'Former player';
   const settings=s.settings;
   const done=s.currentRow===4;
   const act=(label,action,data)=>add(label,()=>send(action,data));
   if(round!==s.round){
     reset();round=s.round;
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
     const board=me.board.map(slot=>slot?.c||'');
     if(board.length===7&&board.filter(c=>!c).length===s.hand.length){
       v.cards=board;
       v.crown={pocket:s.hand.slice(),moves:Array(14*8).fill(0)};
       v.detail='High / Low / 10.5 / Pattern   •   '+(7-s.hand.length)+'/7'+
         (s.deadline?'   /   '+seconds(s.deadline):'');
       // The first seven shortcuts always tap a real card, starting in hand.
       const free=board.indexOf('');
       s.hand.forEach((card,i)=>{
         act(card,'place',{card,slot:free});
         v.crown.moves[(7+i)*8+free]=v.options.length;
       });
       board.forEach((card,slot)=>{
         if(!card)return;
         act(card,'unplace',{slot});
         v.crown.moves[slot*8+7]=v.options.length;
       });
       if(!s.hand.length)act('Lock hand','ready',{ready:true});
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
     // Map active choices to the viewer's roster without sending player IDs.
     const roster=visible.filter(p=>!p.spectator);
     if(roster.length===active.length&&roster[0]===me){
       const targets=s.myPreds.map(id=>{
         if(id==='-')return -1;
         const seat=roster.findIndex(p=>p.id===id);
         return seat>0?seat:-2;
       });
       v.prediction={seats:roster.map(p=>visible.indexOf(p)),targets,complete:s.predN,
         duration:s.predWin.until-s.predWin.from,remaining:s.predWin.until-s.now};
     }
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
     // Use public rows only. An expired blank and a deliberate skip are distinct.
     const roster=visible.filter(p=>!p.spectator);
     if(roster.length===active.length&&s.rowResults.every((r,i)=>r.row===i)){
       const index=new Map(roster.map((p,i)=>[p.id,i]));
       v.publicCalls={
         seats:roster.map(p=>visible.indexOf(p)),
         targets:roster.flatMap(p=>rows.map((_,r)=>{
           const id=s.allCalls[p.id]?.[r];
           return id==='-'?-1:index.get(id)??-2;
         })),
         late:roster.map(p=>s.latePen[p.id]||0),
         lossMasks:s.rowResults.map(r=>r.tie?0:roster.reduce((mask,p,i)=>
           r.losers.includes(p.id)?mask|(1<<i):mask,0)),
         penalties:s.rowResults.map(r=>r.penalty)
       };
     }
     v.detail=active.map(p=>p.name+'   /   '+(s.allCalls[p.id]||[]).map(id=>!id?'—':id==='-'?'Skip':name(id)).join('    ')).join('\n');
     add('Back to table',()=>{panel=null;});
     return true;
   }
   if(s.allCalls&&s.phase==='dealt')v.reveal=reveal(s,visible);
   const lines=s.rowResults.map(r=>'Row '+(r.row+1)+'   /   '+rows[r.row]+'   /   '+
     (r.tie?'Tie':r.losers.map(name).join(', ')+' +'+r.penalty)+'\n'+
     r.entries.map(e=>e.name+' '+e.cards.join(' ')).join('    ')+
     (r.hitIds?.length?'\nCorrect calls   /   '+r.hitIds.map(name).join(', '):''));
   if(!done){
     v.phase='Reveal   /   '+rows[s.currentRow];
     // The owner also receives face-down values. Never copy those into shared text.
     const edges=[0,1,2,4,7];
     const revealed=active.flatMap(p=>{
       const cards=p.board.slice(edges[s.currentRow],edges[s.currentRow+1]);
       if(!cards.some(c=>c?.up))return [];
       return [p.name+' '+cards.map(c=>c?.up?c.c:'—').join(' ')];
     });
     if(revealed.length)lines.unshift('Face up   /   '+revealed.join('    '));
     lines.push('Penalty totals   /   '+totals(s).map(t=>t.name+' '+t.total).join('    '));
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
 function attach(s,add,v,send){
   if(!panel&&s.settings.chat)add('Table chat',()=>{panel='Chat';});
   if(v.prediction){
     // Keep the row shortcuts and chat at their existing indices.
     const grid=v.prediction;
     grid.first=v.options.length;
     grid.chatPlusOne=s.settings.chat?grid.first:0;
     const choices=s.players.filter(p=>!p.spectator&&p.id!==s.meId).map(p=>p.id);
     choices.push('-');
     for(let row=0;row<4;row++)for(const id of choices){
       const target=s.myPreds[row]===id?'':id;
       add('Predict',()=>send('predict',{row,target}));
     }
   }
   if(!v.crown)return;
   // Keep the numeric socket protocol. Only expose legal moves for this seat.
   const packet=v.crown;
   packet.buttons=v.options.length;
   for(let from=0;from<7+packet.pocket.length;from++){
     if(from<7&&!v.cards[from])continue;
     for(let slot=0;slot<7;slot++){
       const index=from*8+slot;
       if(from===slot||packet.moves[index])continue;
       if(from<7)add('Move',()=>send('move',{from,to:slot}));
       else add('Place',()=>send('place',{card:packet.pocket[from-7],slot}));
       packet.moves[index]=v.options.length;
     }
   }
 }
 return {draw,reset,attach};
}
module.exports={crownRoom,totals,pending};
