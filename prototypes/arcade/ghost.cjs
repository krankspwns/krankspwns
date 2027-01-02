// Per-connection choices, derived solely from the seat's redacted view.
module.exports=function ghost(){
 let mode,ids,to,word,about,signature;
 function reset(){
   mode=to=word=about=signature=null;ids=[];
 }
 reset();
 function draw(s,v,add,send){
   const m=s.me;
   if(!m.ghostOpen||m.alive||m.departed||m.observer||s.paused){reset();return false;}
   const living=s.players.filter(p=>p.alive&&!p.departed);
   const name=id=>s.players.find(p=>p.id===id)?.name||'Unknown';
   const roles=m.ghostRoles||[];
   const allies=new Set((m.allies||[]).map(p=>p.id));
   const pool=living.filter(p=>m.ghostKind!=='powers'||!allies.has(p.id));
   const key=JSON.stringify([s.match,s.round,s.phase,m.ghostNeed,roles,living.map(p=>p.id)]);
   if(key!==signature){reset();signature=key;}
   const guess=m.ghostNeed>0&&!m.ghostGuess&&pool.length>=m.ghostNeed;
   const whisper=m.whisperOpen&&living.length;
   if(mode==='guess'&&!guess||mode==='whisper'&&!whisper)reset();
   if(!mode){
     if(guess)add('Ghost guess',()=>{mode='guess';});
     if(whisper)add('Ghost whisper',()=>{mode='whisper';});
     if(m.ghostGuess)v.secret+='\nLocked guess   /   '+m.ghostGuess.ids.map((id,i)=>
       (m.ghostGuess.roles?.[i]||'Saboteur')+' — '+name(id)).join(', ');
     if(m.whisper)v.secret+='\nWhisper to '+name(m.whisper.to)+'   /   '+m.whisper.word+
       (m.whisper.aboutId?'   /   '+name(m.whisper.aboutId):'');
     return false;
   }
   v.phase=mode==='guess'?'Ghost guess':'Ghost whisper';
   if(mode==='guess'){
     const role=i=>roles[i]||'Saboteur';
     v.detail=ids.map((id,i)=>role(i)+' — '+name(id)).join('\n');
     if(ids.length<m.ghostNeed){
       v.detail+='\nChoose '+role(ids.length)+'    /    '+(ids.length+1)+' of '+m.ghostNeed;
       for(const p of pool)if(!ids.includes(p.id))add(p.name,()=>ids.push(p.id));
     }else{
       v.detail+='\nLock once for this journey.';
       add('Lock guess',async()=>{await send('ghostGuess',{ids:ids.slice()});reset();});
     }
     if(ids.length)add('Undo',()=>ids.pop());
   }else if(!to){
     v.detail='Choose a living traveller to receive one word.';
     for(const p of living)add(p.name,()=>{to=p.id;});
   }else if(!word){
     v.detail='Whisper to '+name(to);
     for(const w of s.whisperWords)add(w,()=>{word=w;});
   }else if(about===null){
     v.detail=name(to)+'   /   '+word+'\nOptionally name another traveller.';
     add('Word only',()=>{about=false;});
     for(const p of living)if(p.id!==to)add('About '+p.name,()=>{about=p.id;});
   }else{
     v.detail='To '+name(to)+'   /   '+word+(about?'   /   '+name(about):'')+'\nOne whisper per journey. Confirm the recipient and word.';
     add('Send whisper',async()=>{await send('ghostWhisper',{targetId:to,word,aboutId:about||null});reset();});
   }
   add('Cancel',reset);
   return true;
 }
 return {draw,reset};
};
