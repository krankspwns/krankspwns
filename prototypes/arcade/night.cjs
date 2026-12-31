// Derive controls from one player's projection. Never request a new attack
// through a power button. The corridor owns target selection.
// Occupied visits have no flag in corridorView. Remember only an accepted
// entry on this connection while the same patrol remains at the same door.
function visitAfter(visiting,before,next,action,data){
 const h=next.corridor;
 if(action==='join'||action==='create'||next.phase!=='night'||before?.match!==next.match||
    before?.round!==next.round||before?.nightPhase!==next.nightPhase)return false;
 if(next.paused)return visiting;
 if(!h?.at||h.empty||(!before?.paused&&before?.corridor?.at!==h.at))return false;
 if(action==='corridor')return data.op==='enter';
 return visiting;
}
function controls(s,v,doIt,visiting=false){
 const m=s.me,used=m.used||{},stage=s.nightRole,role=m.role;
 if(!m.alive||m.departed||m.observer||s.phase!=='night'||s.paused)return;
 const hall=s.corridor,cut=s.event?.key==='power-cut';
 const others=s.players.filter(p=>p.id!==s.meId&&p.alive&&!p.departed);
 const team=new Set((m.allies||[]).map(p=>p.id));
 const name=id=>s.players.find(p=>p.id===id)?.name||'Unknown';
 const targeted={inspector:'check',guard:'guard',porter:'post',brave:'cover',conductor:'manifest',steward:'pill'};
 const chosen=m.nightChoice;
 const bad=stage==='saboteur'&&m.group==='saboteur';
 if(hall){
   const target=others.find(p=>p.seat===hall.at);
   const inspector=role==='inspector'&&!cut&&!chosen;
   const visit=role===stage&&!chosen&&(role==='medic'?!m.blocked&&!m.medicineChoice:
     targeted[role]&&role!=='inspector'&&!(role==='brave'&&used.cover));
   const scout=['speaker','trainee','careful'].includes(role)||role==='passenger'&&s.round>1;
   const device=s.receiver;
   v.detail='Corridor   /   '+(hall.at?'Door '+hall.at+'   '+(target?.name||''):'Home')+'   /   '+Math.ceil(hall.remaining/1000)+'s left'+
     '\n'+(visiting||hall.empty?[]:hall.nearby).map(q=>(q.ally&&team.has(q.ally)?name(q.ally):'Footsteps')+' at '+q.seat+(q.dir<0?' ←':q.dir>0?' →':'')).join('  ');
   if(hall.at){
     const available=Array(s.players.length).fill(false);
     for(const p of s.players)if(p.seat>0&&p.seat<=available.length)available[p.seat-1]=!!p.alive&&!p.departed;
     const nearby=hall.empty||visiting?[]:hall.nearby.map(q=>({
       seat:q.seat,dir:q.dir,ally:!!q.ally&&m.group==='saboteur'&&team.has(q.ally)
     }));
     v.roomActivity='patrol';
     v.patrol={at:hall.at,remaining:hall.remaining,hidden:hall.hidden,empty:hall.empty,visiting,available,nearby};
     if(!visiting&&target&&(bad||inspector||visit)){
       const op=hall.empty?(bad?'bomb':'dust'):bad&&hall.lead!==s.meId?'mark':'enter';
       if(!(op==='mark'&&hall.hidden))doIt(op+' '+target.name,'corridor',{op,targetId:target.id});
     }
     if(hall.empty||visiting)doIt('Exit cabin','corridor',{op:'exit'});
     else{
       doIt(hall.hidden?'Show':'Hide','corridor',{op:'hide'});
       for(const dir of [-1,1])doIt(dir<0?'Left':'Right','corridor',{op:'step',dir});
     }
     doIt('Return','corridor',{op:'return'});
   }else{
     if((bad||inspector||visit||scout)&&!hall.done&&hall.remaining>0&&!device?.pending&&!device?.moving&&device?.doorMs==null)
       doIt('Enter hall','corridor',{op:'out'});
     if(device){
       if(device.log.length)v.secret+="\nReceiver\n"+device.log.map(e=>"Phase "+e.phase+"   /   "+e.walker+(e.dir<0?" left":" right")).join("\n");
       v.detail+='\nReceiver parts '+device.parts.length+(device.pending?'   Searching…':device.listening?'   Listening':device.found?'   Moving to door':'');
       if(!device.found&&!device.pending&&!device.moving&&(s.nightPhase===1||s.remainingMs>=2000))
         for(let dir=0;dir<(device.legacy?20:15);dir++)
           if(!device.tried.includes(dir))doIt('Search '+(dir+1),'corridor',{op:'search',dir});
     }
   }
 }
 if(bad){
   const attackId=chosen?.attackId||null;
   const power={blocker:'block',forger:'disguise',framer:'frame',silencer:'gag',smuggler:'smuggle'}[role];
   if(power&&!used[power]){
     if(power==='smuggle')doIt('Smuggle','night',{power,attackId});
     else for(const p of s.players){
       if(!p.alive||p.departed)continue;
       if(power==='disguise'?!team.has(p.id):p.id===s.meId||power==='frame'&&team.has(p.id))continue;
       doIt(power+' '+p.name,'night',{power,targetId:p.id,attackId});
     }
   }
   if(!hall?.done&&!hall?.planted&&!(s.event?.key==='full-moon'&&s.remainingMs<=(s.duration-15)*1000))
     doIt('Skip attack','night',{power:'pass'});
   return;
 }
 if(stage!==role||stage==='rest')return;
 if(role==='medic'){
   if(m.blocked||m.medicineChoice)return;
   if(m.patientId&&m.medicine.heal){
     v.secret+='\nPatient   /   '+name(m.patientId);
     doIt('Heal','medicine',{power:'heal'});
   }
   if(m.medicine.poison)for(const p of others)doIt('Poison '+p.name,'medicine',{power:'poison',targetId:p.id});
   doIt('Skip medicine','medicine',{power:'pass'});
   return;
 }
 if(chosen)return;
 const power=targeted[role];
 if(power&&!(cut&&power==='check')&&!(power==='cover'&&used.cover))for(const p of others){
   if(['post','guard','pill'].includes(power)&&used.last?.round===s.round-1&&used.last.targetId===p.id)continue;
   doIt(power+' '+p.name,'night',{power,targetId:p.id});
 }
 if(role==='witness'&&!cut&&m.sightsLeft>0)
   for(const key of ['watch','glimpse'])doIt(key,'night',{power:key});
 const solo={careful:'lock',signalman:'signal'}[role];
 if(solo&&!used[solo])doIt(solo,'night',{power:solo});
 doIt('Pass night action','night',{power:'pass'});
}

function journalReports(s){
 const name=id=>s.players.find(p=>p.id===id)?.name||'Unknown';
 return (s.me.reports||[]).map(q=>{
   const parts=[q.type];
   if(q.targetId)parts.push(name(q.targetId));
   if(q.ids)parts.push(q.ids.map(name).join(', ')||'No visitors');
   if(q.alignment)parts.push(q.alignment);
   if(q.role)parts.push(q.role);
   if(q.dust)parts.push('Dust trace');
   if(q.walked!=null)parts.push(q.walked?'Walked':'Stayed in');
   if(q.time)parts.push(q.time);
   if(q.type==='ghostWhisper')parts.push(name(q.from),q.word,q.aboutId?name(q.aboutId):'');
   if(Array.isArray(q.from))parts.push('Possible origins '+q.from.join(', '));
   if(q.near)parts.push('Near '+q.near.join(', '));
   return {night:q.round,kind:q.type,message:parts.join('   /   ')};
 });
}
// Render only the current guest's team projection. Never copy a vote or
// corridor position into persistent notebook reports or the public table.
function teamActive(s){
 const m=s.me;
 return s.phase==='night'&&!s.paused&&m.alive&&!m.departed&&!m.observer&&m.group==='saboteur';
}
function teamStatus(s){
 if(!teamActive(s))return [];
 const m=s.me,hall=s.corridor;
 const names=new Map(s.players.map(p=>[p.id,p.name]));
 const name=id=>names.get(id)||'Unknown';
 const allies=new Set((m.allies||[]).filter(p=>p.alive).map(p=>p.id));
 allies.add(s.meId);
 const lines=[];
 if(s.nightPhase===2){
   lines.push('Attack target   /   '+(m.attackId?name(m.attackId):'No attack'));
   if(hall?.strike&&allies.has(hall.strike.by))
     lines.push('Executor   /   '+name(hall.strike.by)+(hall.strike.bomb?'   /   Bomb':''));
   return lines;
 }
 if(s.nightRole!=='saboteur'||!Array.isArray(m.teamChoices))return [];
 if(allies.has(hall?.lead))lines.push('Lead   /   '+name(hall.lead));
 lines.push('Team votes');
 for(const q of m.teamChoices){
   if(!allies.has(q.id))continue;
   const vote=!q.selected?'Pending':q.attackId?name(q.attackId):'Skip';
   const door=q.id===s.meId?hall?.at:hall?.team?.find(p=>p.id===q.id)?.seat;
   const where=Number.isInteger(door)&&door>0&&door<=s.players.length?'   /   Door '+door:'';
   lines.push((q.id===s.meId?'You':name(q.id))+'   /   '+vote+where);
 }
 return lines;
}
function reports(s,rows=journalReports(s)){
 return [s.me.role,...teamStatus(s),...rows.slice().reverse().map(r=>'Night '+r.night+'   /   '+r.message)].join('\n');
}
function teamChat(s){
 const m=s.me;
 if(!teamActive(s)||s.nightRole!=='saboteur'||s.nightPhase===2||!Array.isArray(m.whispers))return null;
 const sent=m.whispers.filter(q=>q.id===s.meId).length;
 const names=new Map(s.players.map(p=>[p.id,p.name]));
 const lines=m.whispers.slice().reverse().map(q=>(names.get(q.id)||'Former traveller')+'   /   '+q.text);
 return {teamRound:s.round,incoming:m.whispers.length-sent,
   teamLog:['Team only    /    '+sent+' of 6 sent',...teamStatus(s),...lines].join('\n')};
}
module.exports={teamChat,controls,reports,journalReports,visitAfter};
