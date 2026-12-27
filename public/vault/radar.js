// North is always screen-up. The white marker turns with the camera.
const {gardens,routes,islands,jackpot,point,kind,arenaRadius,gardenRadius}=vaultMap;
const hues=['#5da24a','#a066df','#5fb8dc','#e58a3a'];
export function radar(canvas,r,now,yaw){
  const ctx=canvas.getContext('2d');
  const scale=108/(gardens[0].x+gardenRadius+2);
  ctx.setTransform(scale,0,0,scale,108,108);
  ctx.clearRect(-50,-50,100,100);
  for(const g of gardens)line(vaultMap.origin,g,2*vaultMap.bridge.width,'#d6ad6d');
  ctx.lineCap='round';ctx.lineJoin='round';
  function dot(p,size,color,edge){
    ctx.beginPath();ctx.arc(p.x,p.z,size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    if(edge){ctx.strokeStyle=edge;ctx.lineWidth=.55;ctx.stroke()}
  }
  function line(a,b,width,color){ctx.beginPath();ctx.moveTo(a.x,a.z);ctx.lineTo(b.x,b.z);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
  for(const g of gardens)dot(g,gardenRadius,'#d9c9b4','#ffffffd8');
  dot(vaultMap.origin,arenaRadius,'#d9c9b4','#ffffffd8');
  for(const {lane,pad} of routes){
    for(let j=1;j<lane.length;j++)line(lane[j-1],lane[j],3.2,'#f4efe6');
    dot(pad,1.3,'#048e98','#ffc144');
  }
  for(let i=0;i<4;i++)line(point(i,3),point(i,9),2.8,'#c08d5c');
  for(const a of islands)dot(a,4,'#8fae6a');
  gardens.forEach((g,i)=>dot(g,gardenRadius-.4,hues[kind(r.tricks,i)]));
  dot(vaultMap.origin,4.4,'#2c3a55','#ffd277');dot(vaultMap.origin,1.9,'#6ff0ff');
  const crown=(p,k=1)=>{
    ctx.save();ctx.translate(p.x,p.z);ctx.scale(k,k);ctx.beginPath();ctx.moveTo(-3.6,-2);ctx.lineTo(-1.8,0);ctx.lineTo(0,-3);ctx.lineTo(1.8,0);
    ctx.lineTo(3.6,-2);ctx.lineTo(2.8,2.2);ctx.lineTo(-2.8,2.2);ctx.closePath();ctx.fillStyle='#ffd84a';ctx.strokeStyle='#5b3205';ctx.lineWidth=.8;ctx.stroke();ctx.fill();ctx.restore();
  };
  const active=jackpot(r.start,now);
  for(const g of r.loot)if(!g.wait&&(g.crown||g.garden!==undefined&&g.garden===active))crown(g,g.royal?1.25:1);
  for(const pad of r.world?.pads||[])dot(pad,.85,'#04dada','#fff');
  for(const [i,s] of vaultMap.springs.entries()){
    const pad=r.world?.springs?.[i];
    if(pad?.until>now){
      dot(s,2.05,'#373344','#ffba54');
      line({x:s.x-1,z:s.z},{x:s.x+1,z:s.z},.85,'#ffcf64');
      continue;
    }
    if(pad?.owner!=null){
      dot(s,2.35,'#136681','#93ffff');
      dot(s,.89,'#eaffff');
      continue;
    }
    dot(s,2.05,'#00755a','#e3fff0');
    line({x:s.x-1.12,z:s.z},{x:s.x+1.12,z:s.z},.95,'#fff');
    line({x:s.x,z:s.z-1.12},{x:s.x,z:s.z+1.12},.95,'#fff');
  }
  for(const gate of vaultMap.passages)dot(gate,1.15,'#5f2b97','#f3ccff');
  const drop=r.world?.drop;
  if(drop)dot(vaultMap.drops[drop.i],2.4+.25*Math.sin(now*.008),drop.contested?'#df4621':'#ffb915','#fffddd');
  const me=r.players.find(p=>p.id===r.meId);
  for(const s of r.world?.stations||[])if(now>=s.active&&now<s.until){
    const friendly=s.by===me.id||r.team&&me.side===s.side;
    dot(s,vaultSimulation.FIELD.radius,friendly?'#07d9a675':'#ff782065',friendly?'#74ffdb':'#ffa358');
    dot(s,.65,'#fff');
  }
  for(const b of r.world?.peels||[])if(b.by===me.id&&b.land<=now&&b.until>now)dot(b,1,'#ffe034','#673f06');
  for(const p of r.players)if(!p.out&&!p.departed&&p!==me){
    if(r.world?.wanted===p.id)dot(p,2.5,'#481522','#ffbd44');
    if(r.team&&p.side===me.side&&p.hp===0)dot(p,2.4,'#bc3852','#fff');
    dot(p,1.35,r.team&&me.side===p.side?'#35e8c0':'#ff4f4a','#1b1035');if(p.crown)crown({x:p.x,z:p.z-2.6},.62);
  }
  for(const [i,g] of (r.world?.guards||[]).entries()){
    if(g.mode==='dead'||g.mode==='daze')continue;
    ctx.save();ctx.translate(g.x,g.z);ctx.rotate(Math.PI/4);ctx.fillStyle=g.mode==='wind'?'#ff2f2f':i?'#9846ff':'#f5a210';ctx.strokeStyle='#fff';ctx.lineWidth=.8;
    ctx.beginPath();ctx.rect(-1.9,-1.9,3.8,3.8);ctx.fill();ctx.stroke();ctx.restore();
  }
  if(!me.out){
    ctx.save();ctx.translate(me.x,me.z);ctx.rotate(yaw);
    ctx.beginPath();ctx.moveTo(0,-3.6);ctx.lineTo(2.55,2.35);ctx.lineTo(0,1.25);ctx.lineTo(-2.55,2.35);ctx.closePath();
    ctx.strokeStyle='#12102b';ctx.lineWidth=1.4;ctx.stroke();
    ctx.fillStyle='white';ctx.fill();ctx.restore();
  }
}
