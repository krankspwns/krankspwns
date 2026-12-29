// North is always screen-up. The white marker turns with the camera.
const {gardens,routes,islands,jackpot,kind,arenaRadius,gardenRadius}=vaultMap;
// The four garden identities shuffle each match. Cache the engraved base
// separately from the fast-moving players, hazards and objectives.
const terrain=new WeakMap();
function mapPlate(canvas,r,scale){
  const key=r.tricks?.join(',')||'';
  const cached=terrain.get(canvas);
  if(cached?.key===key)return cached.layer;
  const layer=document.createElement('canvas');
  layer.width=canvas.width;layer.height=canvas.height;
  const ctx=layer.getContext('2d');
  ctx.setTransform(scale,0,0,scale,layer.width/2,layer.height/2);
  ctx.lineJoin=ctx.lineCap='round';
  const ink='#09152f',gold='#eac480';
  function fill(color,edge,width=.65){
    ctx.fillStyle=color;ctx.fill();
    if(edge){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke()}
  }
  function disk(x,y,radius,color,edge,width){
    ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);fill(color,edge,width);
  }
  function path(points,color,width){
    ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function enamel(radius,hi,lo){
    const g=ctx.createLinearGradient(0,-radius,0,radius);
    g.addColorStop(0,hi);g.addColorStop(1,lo);return g;
  }
  ctx.fillStyle=enamel(48,'#162b51','#080e24');ctx.fillRect(-52,-52,104,104);
  for(let i=-48;i<=48;i+=8){
    path([[-50,i],[50,i]],'#9ecfff19',.3);
    path([[i,-50],[i,50]],'#9ecfff19',.3);
  }
  for(const radius of [35,43])disk(0,0,radius,'transparent','#84beed45',.36);
  for(let i=0;i<40;i++){
    ctx.rotate(Math.PI/20);
    path([[0,39],[0,i%5?40.3:42]],i%5?'#7a9dc7':gold,.5);
  }
  for(const g of gardens){
    const bridge=[[0,0],[g.x,g.z]];
    path(bridge,ink,11);path(bridge,gold,9);path(bridge,'#32627e',6.6);
    path(bridge,'#92e0ec',.75);
  }
  disk(0,0,arenaRadius+1.7,ink);
  disk(0,0,arenaRadius,enamel(29,'#557fa0','#233757'),gold,1.35);
  disk(0,0,26.8,'#1b3556','#a5c8d9');
  disk(0,0,22.5,'#29496a','#547694',1.3);
  for(const {lane,pad} of routes){
    path(lane.map(p=>[p.x,p.z]),'#90b8c7',1.7);
    disk(pad.x,pad.z,1.15,'#47e8fa',ink);
  }
  for(const a of islands)disk(a.x,a.z,4,'#30756d','#88beab');
  disk(0,0,8.7,'#10263f',gold);
  for(let i=0;i<8;i++){
    ctx.rotate(Math.PI/4);
    ctx.beginPath();ctx.moveTo(0,i%2?-11:-7);ctx.lineTo(2,0);ctx.lineTo(-2,0);fill(i%2?gold:'#b48654');
  }
  disk(0,0,4.4,ink,'#ffe298');disk(0,0,2,'#6ff0ff');
  const palette=[['#61eda8','#086456'],['#d08cff','#5125af'],['#8decff','#136aca'],['#ffbb4d','#b62c3a']];
  gardens.forEach((g,i)=>{
    const id=kind(r.tricks,i),[hi,lo]=palette[id];
    ctx.save();ctx.translate(g.x,g.z);
    disk(0,.9,gardenRadius+1,ink);
    disk(0,0,gardenRadius,enamel(11,hi,lo),gold,1);
    disk(0,0,8.8,'#111b49ad',hi);
    if(id===0){
      for(const x of [-1,1]){
        ctx.beginPath();ctx.ellipse(x*2.2,-1,2.4,5.6,x*.78,0,Math.PI*2);fill(hi);
      }
      path([[0,1],[0,5]],'#eeffbc',1.6);
    }else if(id===1){
      ctx.rotate(-.46);ctx.beginPath();ctx.ellipse(0,0,7,3,0,0,Math.PI*2);fill('transparent','#f8c7ff',1.4);
      disk(0,0,3.6,hi,'#fff');
    }else if(id===2){
      for(let j=0;j<3;j++){ctx.rotate(Math.PI/3);path([[0,-6],[0,6]],'#d6ffff',1.9)}
      disk(0,0,1.8,hi);
    }else{
      ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(2,0);ctx.lineTo(5,-3);ctx.bezierCurveTo(9,7,-8,10,-5,0);ctx.closePath();fill('#ff8644');
      disk(0,3,2.6,'#ffe582');
    }
    ctx.restore();
  });
  ctx.fillStyle='#ffefca';ctx.font='bold 6px sans-serif';ctx.textAlign='center';ctx.fillText('N',0,-40);
  terrain.set(canvas,{key,layer});return layer;
}
export function radar(canvas,r,now,yaw){
  const ctx=canvas.getContext('2d'),half=canvas.width/2;
  const scale=half/(gardens[0].x+gardenRadius+3.2);
  ctx.resetTransform();ctx.drawImage(mapPlate(canvas,r,scale),0,0);
  ctx.setTransform(scale,0,0,scale,half,half);
  ctx.lineCap='round';ctx.lineJoin='round';
  function dot(p,size,color,edge){
    ctx.beginPath();ctx.arc(p.x,p.z,size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    if(edge){ctx.strokeStyle=edge;ctx.lineWidth=.55;ctx.stroke()}
  }
  function line(a,b,width,color){ctx.beginPath();ctx.moveTo(a.x,a.z);ctx.lineTo(b.x,b.z);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
  const crown=(p,k=1)=>{
    ctx.save();ctx.translate(p.x,p.z);ctx.scale(k,k);ctx.beginPath();ctx.moveTo(-3.6,-2);ctx.lineTo(-1.8,0);ctx.lineTo(0,-3);ctx.lineTo(1.8,0);
    ctx.lineTo(3.6,-2);ctx.lineTo(2.8,2.2);ctx.lineTo(-2.8,2.2);ctx.closePath();ctx.fillStyle='#ffd84a';ctx.strokeStyle='#5b3205';ctx.lineWidth=.8;ctx.stroke();ctx.fill();ctx.restore();
  };
  const active=r.world?.claimed==null?jackpot(r.start,now):-1;
  for(const pad of vaultMap.launchers)dot(pad,1.35,'#123a52','#70ffff');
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
    if(r.team&&p.side===me.side){
      ctx.beginPath();ctx.moveTo(p.x,p.z+3.7);ctx.lineTo(p.x-3.6,p.z-2.6);ctx.lineTo(p.x+3.6,p.z-2.6);
      ctx.closePath();ctx.fillStyle='#45ffcf';ctx.strokeStyle='#06233b';ctx.lineWidth=.95;ctx.fill();ctx.stroke();
      if(!p.hp){
        line({x:p.x-2,z:p.z},{x:p.x+2,z:p.z},1.3,'#b31832');
        line({x:p.x,z:p.z-2},{x:p.x,z:p.z+2},1.3,'#b31832');
      }
    }else{
      dot(p,2.22,'#fffbeb','#080e26');dot(p,1.77,r.team?'#ff5367':'#ff3d54');
    }
    if(p.crown)crown({x:p.x,z:p.z-2.6},.62);
  }
  for(const [i,g] of (r.world?.guards||[]).entries()){
    if(g.mode==='dead'||g.mode==='daze')continue;
    ctx.save();ctx.translate(g.x,g.z);ctx.rotate(Math.PI/4);ctx.fillStyle=g.mode==='wind'?'#ff2f2f':i?'#9846ff':'#f5a210';ctx.strokeStyle=g.owner?(g.side===me.side?'#50ffbf':'#ff475a'):'#fff';ctx.lineWidth=.8;
    ctx.beginPath();ctx.rect(-1.9,-1.9,3.8,3.8);ctx.fill();ctx.stroke();ctx.restore();
    if(g.owner)crown({x:g.x,z:g.z-1.8},.82);
  }
  if(!me.out){
    ctx.save();ctx.translate(me.x,me.z);ctx.rotate(yaw);
    const beam=ctx.createLinearGradient(0,0,0,-21);
    beam.addColorStop(0,'#40faffb3');beam.addColorStop(1,'#40faff00');
    ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,21,-2.14,-1);ctx.fill();
    ctx.scale(1.27,1.27);
    ctx.beginPath();ctx.moveTo(0,-3.6);ctx.lineTo(2.55,2.35);ctx.lineTo(0,1.25);ctx.lineTo(-2.55,2.35);ctx.closePath();
    ctx.strokeStyle='#12102b';ctx.lineWidth=1.4;ctx.stroke();
    ctx.fillStyle='white';ctx.fill();ctx.restore();
  }
}
