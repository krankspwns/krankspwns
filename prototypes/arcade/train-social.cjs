// Work only with this seat's projected state. Reveal the debrief after finish.
const labels={laugh:'Laugh',wow:'Wow',cry:'Cry',think:'Thinking',angry:'Angry',cool:'Cool',
 sus:'Suspicious',shh:'Quiet',eyes:'Watching',heart:'Heart',oof:'Oof',rip:'RIP',aiyo:'Aiyo',
 steady:'Steady',faster:'Faster',gg:'Good game',wp:'Well played',gl:'Good luck'};
const awards={eye:'Sharp eye',liar:'Best bluff',guard:'Guardian'};

function questCard(q){
 if(!q)return '';
 const status=q.done?'Complete':q.end?'Scored at journey end':q.n+'/'+q.target;
 return '\nSide quest    /    +'+q.wp+' C\n'+q.name+'    /    '+status+'\n'+q.goal;
}
function finalQuests(s){
 if(s.phase!=='finished')return [];
 return Object.entries(s.quests||{}).flatMap(([id,q])=>{
   const player=s.players.find(p=>p.id===id);
   return player&&q?[{player:player.name,key:q.key,count:q.n}]:[];
 });
}
function debrief(s,tab){
 if(s.phase!=='finished')return '';
 const name=id=>s.players.find(p=>p.id===id)?.name||'Former traveller';
 const names=ids=>ids.map(name).join(', ')||'None';
 const lines=[];
 if(tab==='Results'){
   lines.push(s.winReason||'Journey complete');
   for(const [id,title] of Object.entries(awards))lines.push(title+'   /   '+names(s.awards?.[id]||[]));
   for(const p of s.players.filter(p=>p.role)){
     const q=s.quests?.[p.id];
     lines.push(p.name+'   /   '+p.role+(p.alive?'   •   aboard':'   •   out')+
       (q?'   /   '+q.name+' '+q.n+'/'+q.target:''));
   }
 }else if(tab==='Session'){
   for(const p of s.players){
     const t=s.session?.[p.id];
     if(t)lines.push(p.name+'   /   '+t.wins+' wins in '+t.journeys+' journeys   /   '+
       Object.entries(awards).map(([k,title])=>title+' '+t[k]).join('   •   '));
   }
 }else if(tab==='Ballots'){
   for(const e of s.history.filter(e=>e.type==='vote')){
     lines.push('Round '+e.round+'   /   Vote '+e.attempt+'   /   '+e.reason);
     for(const b of e.votes||[])lines.push(name(b.id)+' → '+(b.targetId?name(b.targetId):'Skip')+(b.weight>1?' ×'+b.weight:''));
     lines.push('Out   /   '+names(e.outs.map(o=>o.id)));
     if(e.lastWords)lines.push(name(e.lastWords.id)+'   /   '+e.lastWords.text);
   }
 }else if(tab==='Nights'){
   const moves={attackId:'Attack',blockedId:'Blocked',disguiseId:'Disguised',frameId:'Framed',gagId:'Silenced',
     lockId:'Locked',coverId:'Covered',healId:'Healed',poisonId:'Poisoned',sleepId:'Asleep',guardTook:'Intercepted'};
   for(const n of s.nightLog||[]){
     lines.push('Night '+n.round+(n.event?'   /   '+n.event:'')+(n.bomb?'   /   Bomb':''));
     for(const [key,title] of Object.entries(moves))if(n[key])lines.push(title+'   /   '+name(n[key]));
     for(const key of ['guards','posts','manifests','checks','sights']){
       for(const a of n[key]||[])lines.push(name(a.by)+'   /   '+(a.type||key)+(a.targetId?' → '+name(a.targetId):'')+(a.stopped?' (blocked)':''));
     }
     if(n.signal)lines.push('Signal   /   '+name(n.signal.by)+(n.signal.stopped?' (blocked)':''));
     lines.push('Out   /   '+names(n.outs.map(o=>o.id)));
   }
 }
 return lines.join('\n')||'No entries this journey.';
}

function social(){
 let panel;
 const reset=()=>{panel=null;};
 function draw(s,v,add,send){
   const name=id=>s.players.find(p=>p.id===id)?.name||'Former traveller';
   const pins=s.pinsOpen&&s.me.alive&&!s.me.observer&&!s.me.departed;
   const tabs=['Results','Ballots','Nights','Session'];
   if(panel==='Side quests'&&(s.paused||s.phase!=='finished'))reset();
   if(s.paused||panel==='Reactions'&&!s.socialOpen||panel==='Suspicion pins'&&!pins||
      tabs.includes(panel)&&s.phase!=='finished')reset();
   if(!panel)return false;
   v.phase=panel;
   if(panel==='Side quests'){
     v.questRows=finalQuests(s);
     v.detail='Side quests for this journey';
     add('Back to results',()=>{panel='Results';});
     return true;
   }
   if(panel==='Reactions'){
     v.detail=recent(s)||'Choose a reaction for the table.';
     for(const key of s.emoteKeys)if(labels[key])add(labels[key],async()=>{await send('emote',{e:key});reset();});
   }else if(panel==='Suspicion pins'){
     v.detail='Pin totals are public. Your choice is private.\n'+totals(s);
     v.secret=s.me.suspect?'You pinned '+name(s.me.suspect):'No pin selected';
     if(s.me.suspect)add('Clear pin',async()=>{await send('suspect',{targetId:null});reset();});
     for(const p of s.players)if(p.alive&&!p.departed&&p.id!==s.meId)
       add('Pin '+p.name,async()=>{await send('suspect',{targetId:p.id});reset();});
   }else{
     v.detail=debrief(s,panel);
     if(panel==='Results'&&finalQuests(s).length)add('Side quests',()=>{panel='Side quests';});
     for(const tab of tabs)if(tab!==panel)add(tab,()=>{panel=tab;});
   }
   add('Back to table',reset);
   return true;
 }
 function recent(s){
   if(!s.socialOpen)return '';
   return s.emotes.filter(m=>s.now-m.at<8000&&labels[m.e]).slice(-3)
     .map(m=>(s.players.find(p=>p.id===m.id)?.name||'Traveller')+' · '+labels[m.e]).join('    ');
 }
 function totals(s){
   return s.players.filter(p=>p.pins>0).map(p=>p.name+' ×'+p.pins).join('    ')||'No pins yet';
 }
 function attach(s,v,add){
   if(s.paused)return;
   if(s.phase==='finished')add('Journey summary',()=>{panel='Results';});
   if(s.socialOpen){
     add('Reactions',()=>{panel='Reactions';});
     const line=recent(s);
     if(line)v.detail=line+'\n'+v.detail;
   }
   if(s.pinsOpen){
     if(s.players.some(p=>p.pins))v.detail='Pins   /   '+totals(s)+'\n'+v.detail;
     if(s.me.alive&&!s.me.observer&&!s.me.departed)add('Suspicion pins',()=>{panel='Suspicion pins';});
   }
 }
 return {draw,attach,reset};
}
module.exports={social,debrief,questCard};
