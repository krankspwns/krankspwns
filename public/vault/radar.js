// North is always screen-up. The white marker turns with the camera.
const {gardens,routes,islands,jackpot}=vaultMap;
export function radar(canvas,r,now,yaw){
  const ctx=canvas.getContext('2d');
  ctx.setTransform(4,0,0,4,108,108);
  ctx.clearRect(-27,-27,54,54);
  function dot(p,size,color){
    ctx.beginPath();ctx.arc(p.x,p.z,size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  }
  ctx.beginPath();
  for(const a of islands){ctx.moveTo(0,0);ctx.lineTo(a.x,a.z)}
  for(const b of routes){ctx.moveTo(b.a.x,b.a.z);ctx.lineTo(b.end.x,b.end.z)}
  ctx.lineWidth=2.3;ctx.strokeStyle='#ada3be';ctx.stroke();
  for(const a of islands)dot(a,4,'#817fa4');
  gardens.forEach((g,i)=>dot(g,7.5,['#26796e','#a44e76','#427eb2','#a06432'][i]));
  dot(vaultMap.origin,4.4,'#2ac2b1');
  dot(vaultMap.origin,2,'#d0ffef');
  const active=jackpot(r.start,now);
  if(r.loot.some(g=>g.garden===active&&!g.wait)){
    const g=gardens[active];
    ctx.save();ctx.translate(g.x,g.z);ctx.fillStyle='#ffea75';
    ctx.beginPath();ctx.moveTo(-4,-2);ctx.lineTo(-2,0);ctx.lineTo(0,-3);ctx.lineTo(2,0);
    ctx.lineTo(4,-2);ctx.lineTo(3,2.4);ctx.lineTo(-3,2.4);ctx.fill();ctx.restore();
  }
  const me=r.players.find(p=>p.id===r.meId);
  for(const p of r.players)if(!p.out&&!p.departed&&p!==me){
    dot(p,1.65,'#1b1035');dot(p,1.15,r.team&&me.side===p.side?'#69ffda':'#ff7874');
  }
  if(!me.out){
    ctx.save();ctx.translate(me.x,me.z);ctx.rotate(yaw);
    ctx.beginPath();ctx.moveTo(0,-3.6);ctx.lineTo(2.55,2.35);ctx.lineTo(0,1.25);ctx.lineTo(-2.55,2.35);ctx.closePath();
    ctx.strokeStyle='#12102b';ctx.lineWidth=1.4;ctx.lineJoin='round';ctx.stroke();
    ctx.fillStyle='white';ctx.fill();ctx.restore();
  }
}
