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
 const cabin=seat=>s.players.find(p=>p.seat===seat)?.name||'Cabin '+seat;
 // Only disclose the same visible values as the English journal. In
 // particular, a blocked action must never carry the intended result.
 function facts(q){
   switch(q.type){
     case 'clue':case 'ghostReveal':return [name(q.targetId),q.role];
     case 'promotion':return [q.role,q.backup?'backup':'trainee'];
     case 'check':return [name(q.targetId),q.alignment,q.dust?'dust':''];
     case 'watch':return [q.targetId?name(q.targetId):''];
     case 'manifest':return [name(q.targetId),q.walked?'out':'in'];
     case 'glimpse':return q.ids.map(name);
     case 'post':return [name(q.targetId),...q.ids.map(name)];
     case 'sleep':return [];
     case 'footsteps':return [q.time,...q.from.map(String)];
     case 'lock':return [q.time,...[...new Set(q.near)].map(cabin)];
     case 'ghostWhisper':return [name(q.from),q.word,q.aboutId?name(q.aboutId):''];
     default:return q.type.endsWith('-blocked')?[q.type.slice(0,-8)]:null;
   }
 }
 function message(q){
   const role=s.catalog?.[q.role]?.name||q.role;
   const target=name(q.targetId);
   switch(q.type){
     case 'clue':return target+' cannot be the '+role+'.';
     case 'ghostReveal':return target+' is the '+role+'.';
     case 'promotion':return (q.backup?'Five-player backup. You lose your previous power. ':'Trainee promotion. ')+
       'You inherited the '+role+' role. Your new power starts next night.';
     case 'check':return target+' is '+q.alignment.toUpperCase()+'.'+(q.dust?' Dust trace.':'');
     case 'watch':return q.targetId?'The Saboteurs targeted '+target+'. This does not reveal their side.':'No attack was chosen.';
     case 'manifest':return target+'   /   '+(q.walked?'Walked':'Stayed in');
     case 'glimpse':return q.ids.length?'One of these travellers is a Saboteur: '+q.ids.map(name).join(', '):'The corridor was empty.';
     case 'post':return target+'   /   '+(q.ids.length?'Visitors: '+q.ids.map(name).join(', '):'No visitors');
     case 'sleep':return 'A sleeping pill stopped your power and protected you from the attack.';
     case 'footsteps':return q.time+'   /   Possible origins '+q.from.join(', ');
     case 'lock':return q.time+'   /   Lock heard next door   /   '+[...new Set(q.near)].map(cabin).join(' or ');
     case 'ghostWhisper':return name(q.from)+' whispered “'+q.word+'”'+(q.aboutId?' about '+name(q.aboutId):'')+'.';
     default:return q.type.endsWith('-blocked')?'Your '+q.type.slice(0,-8)+' was blocked. No result is known.':q.type;
   }
 }
 return (s.me.reports||[]).map(q=>({
   night:q.round,kind:q.type.endsWith('-blocked')?'blocked':q.type,message:message(q),facts:facts(q)
 }));
}
// Render only the current guest's team projection. Never copy a vote or
// corridor position into persistent notebook reports or the public table.
function teamActive(s){
 const m=s.me;
 return s.phase==='night'&&!s.paused&&m.alive&&!m.departed&&!m.observer&&m.group==='saboteur';
}
function teamStatus(s,lang=0){
 const t=(en,zh,tw)=>lang===1?zh:lang===2?tw:en;
 if(!teamActive(s))return [];
 const m=s.me,hall=s.corridor;
 const names=new Map(s.players.map(p=>[p.id,p.name]));
 const name=id=>names.get(id)||t('Unknown','未知','未知');
 const allies=new Set((m.allies||[]).filter(p=>p.alive).map(p=>p.id));
 allies.add(s.meId);
 const lines=[];
 if(s.nightPhase===2){
   lines.push(t('Attack target','袭击目标','襲擊目標')+'   /   '+(m.attackId?name(m.attackId):t('No attack','无人','無人')));
   if(hall?.strike&&allies.has(hall.strike.by))
     lines.push(t('Executor','执行者','執行者')+'   /   '+name(hall.strike.by)+(hall.strike.bomb?'   /   '+t('Bomb','炸弹','炸彈'):''));
   return lines;
 }
 if(s.nightRole!=='saboteur'||!Array.isArray(m.teamChoices))return [];
 if(allies.has(hall?.lead))lines.push(t('Lead','领队','領隊')+'   /   '+name(hall.lead));
 lines.push(t('Team votes','队伍投票','隊伍投票'));
 for(const q of m.teamChoices){
   if(!allies.has(q.id))continue;
   const vote=!q.selected?t('Pending','待决定','待決定'):q.attackId?name(q.attackId):t('Skip','跳过','跳過');
   const door=q.id===s.meId?hall?.at:hall?.team?.find(p=>p.id===q.id)?.seat;
   const where=Number.isInteger(door)&&door>0&&door<=s.players.length?'   /   '+t('Door','房门','房門')+' '+door:'';
   lines.push((q.id===s.meId?t('You','你','你'):name(q.id))+'   /   '+vote+where);
 }
 return lines;
}
function teamCopy(s){
 const teamStatusText=teamStatus(s).join('\n');
 if(!teamStatusText)return {};
 return {teamStatus:teamStatusText,teamZh:teamStatus(s,1).join('\n'),teamTw:teamStatus(s,2).join('\n')};
}
function cardHeader(s){
 const supplies=s.me.role==='medic'&&s.me.alive&&s.me.medicine;
 const card=[s.me.role,...teamStatus(s)];
 if(supplies)card.push('Heal '+(supplies.heal?'available':'used')+'   /   Poison '+(supplies.poison?'available':'used'));
 return card.join('\n');
}
function reports(s,rows=journalReports(s),header=cardHeader(s)){
 return [header,...rows.slice().reverse().map(r=>'Night '+r.night+'   /   '+r.kind+'   /   '+r.message)].join('\n');
}
function teamChat(s){
 const m=s.me;
 if(!teamActive(s)||s.nightRole!=='saboteur'||s.nightPhase===2||!Array.isArray(m.whispers))return null;
 const sent=m.whispers.filter(q=>q.id===s.meId).length;
 const names=new Map(s.players.map(p=>[p.id,p.name]));
 const lines=m.whispers.slice().reverse().map(q=>(names.get(q.id)||'Former traveller')+'   /   '+q.text);
 return {teamRound:s.round,sent,incoming:m.whispers.length-sent,
   teamLog:['Team only    /    '+sent+' of 6 sent',...teamStatus(s),...lines].join('\n')};
}
module.exports={teamChat,teamCopy,controls,cardHeader,reports,journalReports,visitAfter};
