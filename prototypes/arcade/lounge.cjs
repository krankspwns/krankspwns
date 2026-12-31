// Render only the public floor coordinates in this seat's current view.
// Action indexes carry destinations. The UI never receives raw room identifiers.
module.exports=function lounge(s,v,doIt){
 const dawn=s.phase==='morning';
 const positions=dawn?s.timeSpots:s.spots;
 if(!positions||dawn&&!s.canChooseTime)return;
 const map=v.map=[];
 function tile(x,y,w,h,label,action,data){
   let actionPlusOne=0;
   if(action){
     doIt(label,action,data);
     actionPlusOne=v.options.length;
   }
   map.push({x,y,w,h,label:action?label:'',actionPlusOne});
 }
 if(dawn){
   for(let i=0;i<4;i++)tile(800*(i%2),490*Math.floor(i/2),800,490,(i+2)+' minutes','minutes',{minutes:i+2});
   doIt('Clear time choice','minutes',{x:.5,y:.5});
   v.detail='Your choice   /   '+(s.minutes?s.minutes+' minutes':'Undecided')+'\n'+v.detail;
 }else{
   const here=positions[s.meId];
   const active=s.me.alive&&!s.me.departed&&!s.me.observer&&here;
   for(const p of s.players){
     const spot=positions[p.id];
     if(active&&spot&&p.id!==s.meId&&p.alive&&!p.departed&&
        Math.hypot((spot.x-here.x)*12,(spot.y-here.y)*5)<=3)
       doIt('Punch '+p.name,'punch',{targetId:p.id});
   }
   for(let row=0;row<4;row++)for(let col=0;col<7;col++){
     const x=(col+.5)/7,y=(row+.5)/4;
     const free=active&&Object.entries(positions).every(([id,p])=>
       id===s.meId||Math.hypot((p.x-x)*12,(p.y-y)*4.5)>=1);
     tile(col*1600/7,row*245,1600/7,245,'Walk '+String.fromCharCode(65+row)+(col+1),
       free?'roam':null,{x,y,bump:here?.bump});
   }
   const recent=(s.punches||[]).filter(hit=>hit.to).at(-1);
   const name=id=>s.players.find(p=>p.id===id)?.name;
   v.detail=(active?'Tap a free tile to move.':'Watching the lounge.')+
     (recent?'\n'+name(recent.from)+' hit '+name(recent.to):'')+'\n'+v.detail;
 }
 for(const p of s.players){
   const spot=positions[p.id];
   if(spot&&p.alive&&!p.departed)map.push({x:spot.x*1600,y:spot.y*980,label:p.id===s.meId?'You':p.name});
 }
};
