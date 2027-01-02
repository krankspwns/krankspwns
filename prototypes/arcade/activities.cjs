// Per-seat challenge navigation. The room owns the seed, roles, flips and reveals.
// Movement and balance run in the Unity player, independently of socket polls.
module.exports=function activities(){
 let key,mode,peak,rubs;
 function sync(s,v){
   const m=s.me;
   const listen=m.alive&&!m.departed&&!m.observer&&m.group!=='saboteur'&&
     s.phase==='night'&&s.nightPhase===1&&!s.receiver&&s.settings.footsteps!==false;
   const climb=m.climbOpen&&!m.alive&&!m.departed&&!m.observer;
   const run=climb&&m.ghostClimb&&!m.ghostClimb.done?m.ghostClimb:null;
   const id=run?'climb-'+run.seed:listen?'listen-'+s.round:null;
   const next=id?s.code+'-'+s.match+'-'+id:null;
   if(next!==key){key=next;peak=false;rubs=0;mode=run&&mode==='start'?'climb':null;}
   if(key)v.activityKey=key;
   if(s.paused)mode=null;
   return {listen,climb,run};
 }
 function draw(s,v,add,send){
   const {listen,climb,run}=sync(s,v);
   if(s.paused)return false;
   if(climb){
     const seen=new Set(s.me.reports.filter(r=>r.type==='ghostReveal').map(r=>r.targetId));
     const choices=s.players.filter(p=>p.id!==s.meId&&!seen.has(p.id));
     if(!choices.length)return false;
     if(!run){
       if(mode==='confirm'){
         v.phase='Ghost climb';
         v.detail='Reach the peak to learn one role. Starting a climb closes any unused ghost whisper.';
         add('Start climb',async()=>{
           await send('ghostClimb');
           mode='start';
         });
         add('Cancel',()=>{mode=null;});
         return true;
       }
       add('Ghost climb',()=>{mode='confirm';});
     }else if(mode==='climb'){
       v.phase='Ghost climb';
       add('Back',()=>{mode=null;});
       if(peak){
         v.detail='Peak reached. Choose a traveller to learn their role privately.';
         for(const p of choices)add('Reveal '+p.name,()=>send('ghostReveal',{targetId:p.id}));
       }else{
         v.courseSeed=run.seed;v.roomActivity='climb';
       }
       return true;
     }else add(peak?'Reveal role':'Resume climb',()=>{mode='climb';});
   }
   if(listen){
     const coin=s.me.listen||{flips:[],bonus:0};
     if(mode!=='listen'){
       add('Listen at door',()=>{mode='listen';});
       return false;
     }
     v.phase='Listen at door';
     const bonus=coin.bonus||0,left=2+bonus-coin.flips.length;
     if(coin.heads){
       v.detail=coin.sharp?'Sharp hearing active. Check your private card at dawn.':
         'Hold to lean. Keep the needle in green for eight seconds.';
       if(!coin.sharp)v.roomActivity='balance';
     }else if(left>0){
       v.detail=(coin.flips.length?'Tails. ':'')+'Flip heads to hear footsteps. Flips left   /   '+left;
       add('Flip',()=>send('listen'));
     }else if(bonus<2){
       const needed=[15,25][bonus];
       v.detail='Rub the coin to earn another flip.';
       add('Rub '+rubs+' / '+needed,async()=>{
         if(rubs+1<needed){rubs++;return;}
         await send('earnFlip');rubs=0;
       });
     }else v.detail='All four flips landed tails. Try again next night.';
     v.detail+='   /   '+Math.ceil(s.remainingMs/1000)+'s';
     add('Back',()=>{mode=null;});
     return true;
   }
   return false;
 }
 async function complete(s,send){
   if(s.paused)return;
   if(mode==='climb'&&s.me.ghostClimb&&!s.me.ghostClimb.done)peak=true;
   if(mode==='listen'&&s.me.listen?.heads&&!s.me.listen.sharp){
     mode=null;
     await send('sharpen');
   }
 }
 return {sync,draw,complete};
};
