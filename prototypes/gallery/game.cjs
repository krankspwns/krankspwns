const R=require('../../api/grand-con')._rules,B=require('../../lib/grand-con-bot');
const names=['You','Ollie','Pip','Sage','Finn','Milo'],actors=['wizard','owl','rabbit','frog','fox','lion'];
function session(){
 const players=names.map((name,i)=>({name,id:String(i),bot:i>0,tokenHash:'offline-'+i}));
 const room={code:'DEMO',players,settings:{},hostId:'0',rulesVersion:2};
 let actions;
 return index=>{
   if(!actions)R.start(room);else actions[index]();
   const local=()=>R.view(room,players[0]);
   if(room.phase==='forging'&&room.forgerId!=='0'){
     const move=B.decide(R.view(room,players[room.forgerId]));
     R.deliver(room,move.targetId);
   }
   if(room.phase==='discussion'&&!room.claims.length){
     for(const p of players.slice(1)){
       const move=B.decide(R.view(room,p));
       room.claims.push({id:p.id,text:move.text,choice:move.choice});
     }
   }
   const v=local(),m=v.me,doc=m.document;
   const result={game:'gallery',actors,names,title:'GRAND CON    /    GALLERY',options:[],
     phase:'Lot '+v.lotNumber+'    '+v.lot.name+'    •    House '+v.score.house+'   Ring '+v.score.ring,
     secret:(m.team==='ring'?'Ring   /   Mislead the House. This lot is '+(m.ring.genuine?'real':'fake')+'. Allies: '+m.ring.allies.map(id=>names[id]).join(', '):'House   /   Identify the real lots.')+
      (doc?'\n'+doc.source+'   '+doc.text+'\n'+doc.question:'')+
      (m.auditReport?'\nAudit of lot '+m.auditReport.round+'   '+m.auditReport.text:'')};
   actions=[];
   function add(label,fn){result.options.push(label);actions.push(fn);}
   switch(room.phase){
    case 'forging':
      result.detail='Choose one replacement before the clues are delivered.\n'+m.ring.options.map(o=>names[o.ownerId]+'   '+o.source+'    '+o.altered).join('\n');
      for(const o of m.ring.options)if(o.altered)add(names[o.ownerId],()=>R.deliver(room,o.ownerId));
      break;
    case 'discussion':
    case 'voting':
      result.detail=v.lot.claim+'\n'+v.claims.map(c=>names[c.id]+'    '+c.text).join('\n');
      if(room.phase==='discussion'){
        if(!m.auditUsed)for(const p of players.slice(1))add('Audit '+p.name,()=>{
          const d=room.documents.find(d=>d.ownerId===p.id);
          players[0].auditUsed=true;
          players[0].auditReport={round:v.lotNumber,targetId:p.id,source:d.source,text:d.text};
        });
        for(const [label,choice] of [['Claim real','approve'],['Claim fake','reject'],['Unsure','unsure']])
          add(label,()=>{room.claims.push({id:'0',choice,text:label});R.advance(room);});
      }else{
        for(const [label,choice] of [['Vote REAL','approve'],['Vote FAKE','reject']])
          add(label,()=>{
            room.votes['0']=choice;
            for(const p of players.slice(1))room.votes[p.id]=B.decide(R.view(room,p)).choice;
            R.advance(room);
          });
      }
      break;
    case 'reveal':{
      const h=v.history.at(-1);
      result.detail=(h.genuine?'REAL':'FAKE')+'    '+h.approvals+' approvals   •   Point to '+h.pointTo+'\n'+h.explanation+
        '\nChanged clue   '+names[h.tamper.ownerId]+'   '+h.tamper.original+'  →  '+h.tamper.altered+
        '\n'+h.votes.map(b=>names[b.id]+' '+b.choice).join('    ');
      add(v.winningTeam?'Standings':'Next lot',()=>{if(v.winningTeam)room.phase='finished';else{room.lot++;R.beginLot(room);}});
      break;
    }
    case 'finished':
      result.phase=v.winningTeam.toUpperCase()+' wins';
      result.detail=v.players.map(p=>p.name+'   '+p.team).join('\n');
      add('Play again',()=>R.start(room));
   }
   return result;
 };
}
module.exports=session;
if(require.main===module)require('../shared-unity/pipe.cjs')(session());
