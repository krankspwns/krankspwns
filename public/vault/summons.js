import * as T from '/vendor/three-0.170.0.module.min.js';

// One chassis per dock. Only its owner can move it off the platform.
const clamp=x=>Math.min(1,Math.max(0,x));
const tau=Math.PI*2;
function group(parent,x=0,y=0,z=0){
  const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;
}
function badge(parent){
  const c=document.createElement('canvas');c.width=512;c.height=112;
  const ctx=c.getContext('2d'),map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
  parent.add(sprite);sprite.scale.set(4.3,.94,1);
  let last='';
  return (title,color,y)=>{
    sprite.position.y=y;
    if(last===title+color)return;
    last=title+color;
    ctx.clearRect(0,0,512,112);ctx.fillStyle='#07152beb';ctx.strokeStyle=color;ctx.lineWidth=6;
    ctx.beginPath();ctx.roundRect(6,8,500,94,32);ctx.fill();ctx.stroke();
    ctx.fillStyle=color;ctx.font='bold 56px sans-serif';ctx.fillText('♛',26,75);
    ctx.fillStyle='white';ctx.font='bold 40px sans-serif';ctx.textAlign='center';
    ctx.fillText(title,289,70,382);ctx.textAlign='left';map.needsUpdate=true;
  };
}
function chassis(scene,m,astral){
  const {add,box,ball,drum,dark,gold,white,cast}=m;
  const hull=m.std(astral?0x382179:0x026852,.26,.54);
  const trim=m.std(astral?0x9063ed:0x1cc483,.23,.52);
  const porcelain=m.std(0xf2ecff,.25,.34);
  const light=m.lit(astral?0xff83fd:0x97ff46),hot=m.lit(astral?0x8cffff:0xffec73);
  const base=group(scene),body=group(base),limbs=[],rotor=group(body,0,1.65,-.77);
  const ring=new T.TorusGeometry(1,.055,6,32),gem=new T.OctahedronGeometry();
  const dome=(o,c,x,y,z,w,h,d,tilt=0)=>add(o,ball,c,x,y,z,w,h,d,0,0,tilt);
  const band=(o,c,y,r,h,d=r)=>add(o,drum(r,r*.94,h,16),c,0,y,0,1,1,d/r);
  // Curved, tapered blades with a raised spine. Mirrored for left and right wings.
  function blade(o,c,x,y,z,w,h,tilt,side){
    const s=new T.Shape();
    s.moveTo(0,0);s.bezierCurveTo(-.46,.23,-.4,.54,.24,1);
    s.quadraticCurveTo(.22,.64,.39,.33);s.lineTo(.21,.08);s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth:.12,steps:1,curveSegments:6,bevelThickness:.037,bevelSize:.036,bevelSegments:2});
    if(side<0)g.rotateY(Math.PI);
    add(o,g,c,x,y,z-(side>0?.12:0),w,h,.86,0,0,-side*tilt);
  }
  // The cockpit surrounds the actual avatar rig. Keep its face and hat clear.
  dome(body,dark,0,1.58,0,.91,.69,.75);
  band(body,hull,1.76,.97,.57,.82);
  for(const [y,r,h,c] of [[1.11,.56,.2,dark],[1.24,.65,.09,gold],[1.98,.96,.11,gold],[2.06,.89,.09,dark],[2.12,.83,.043,light]])
    band(body,c,y,r,h,r*.86);
  for(const side of [-1,1]){
    const face=group(body);face.rotation.y=side<0?Math.PI:0;
    for(const [z,r,c] of [[.76,.46,gold],[.8,.4,dark],[.83,.32,trim],[.86,.255,dark]])
      add(face,drum(r,r,.09,astral?12:8),c,0,1.61,z,1,1,1,Math.PI/2);
    add(face,gem,hot,0,1.61,.93,.133,.23,.1);
    for(const sign of [-1,1]){
      for(let i=0;i<3;i++)add(face,box,i===1?light:gold,sign*(.52+.115*i),1.69,.71-i*.09,.068,.26-i*.047,.08,0,sign*.51,-sign*.44);
      blade(face,astral?porcelain:trim,.27*sign,1.23,.78,.29,.67,1.03,sign);
    }
  }
  for(const sign of [-1,1]){
    const leg=group(base,sign*.47,1.13),arm=group(body,sign*1.13,1.92);
    limbs.push({sign,leg,arm});
    if(astral){
      // Astral floats on twin ion drives, flanked by folding crescent vanes.
      for(const [y,r,h,c] of [[-.17,.34,.47,hull],[-.38,.35,.07,gold],[-.48,.28,.15,dark],[-.57,.25,.06,hot]])
        band(leg,c,y,r,h);
      add(leg,gem,light,0,-.7,0,.16,.32,.16);
      for(let i=0;i<3;i++){
        const x=sign*(.21+.05*i),y=.08-i*.13;
        blade(arm,i===1?hull:porcelain,x,y,-.32,.49,1.28-i*.19,.43+i*.53,sign);
        blade(arm,i===1?hot:trim,x,y,-.22,.21,1.13-i*.19,.43+i*.53,sign);
      }
      dome(arm,hull,0,0,0,.49,.44,.49);
      for(const k of [-1,1])add(arm,gem,light,0,0,k*.46,.14,.29,.09);
      // Suspended singularity with a gilded gyroscope.
      dome(arm,dark,0,-.85,.15,.36,.36,.36);
      for(const k of [-1,1])add(arm,ring,k===1?gold:light,0,-.85,.15,.48,.48,.48,.81,k*.97);
      for(let i=0;i<4;i++){
        const a=i*tau/4;
        add(arm,gem,hot,.41*Math.sin(a),-.85,.15+.41*Math.cos(a),.095,.21,.095);
      }
    }else{
      // Verdant is a walking siege engine with layered leaf armour and piston fists.
      band(leg,dark,-.34,.32,.74);
      add(leg,box,hull,0,-.77,.09,.81,.68,.84);
      add(leg,box,dark,0,-1,.11,.84,.24,1.04);
      add(leg,box,gold,0,-.87,.11,.86,.07,1.04);
      dome(leg,trim,0,-.49,.41,.34,.32,.18);
      for(let j=-1;j<=1;j++)add(leg,box,gold,j*.24,-.78,.55,.17,.2,.24,.25);
      dome(arm,hull,0,.06,0,.65,.53,.64);
      for(let i=0;i<3;i++){
        const x=sign*(i*.18-.12),y=.32-.11*i;
        blade(arm,i===1?gold:trim,x,y,-.15,.49,.87-i*.13,.18+i*.47,sign);
        blade(arm,i===1?light:hull,x,y,-.04,.23,.78-i*.13,.18+i*.47,sign);
      }
      for(const k of [-1,1]){
        dome(arm,gold,0,.08,k*.54,.36,.34,.1);
        dome(arm,dark,0,.08,k*.61,.28,.26,.08);
        add(arm,gem,light,0,.08,k*.69,.13,.22,.07);
      }
      const fist=group(arm,sign*.17,-.79,.16);
      for(const [y,r,h,c] of [[.44,.3,.43,dark],[.26,.54,.13,gold],[0,.53,.46,hull],[-.22,.57,.08,light],[-.31,.56,.12,gold]])
        band(fist,c,y,r,h);
      for(let i=0;i<8;i++){
        const a=i*tau/8;
        add(fist,box,trim,.5*Math.sin(a),.02,.5*Math.cos(a),.19,.32,.11,0,a);
      }
      for(let j=-1;j<=1;j++)add(fist,box,dark,j*.27,-.46,.1,.245,.33,.58);
    }
  }
  if(astral){
    for(const r of [.79,.96])add(rotor,ring,r<.9?light:gold,0,0,-.18,r,r,r);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      add(rotor,gem,i%2?hot:light,Math.sin(a)*.98,Math.cos(a)*.98,-.19,.073,i%2?.13:.24,.09,0,0,-a);
    }
  }
  cast(base);
  const wave=group(scene);
  for(const y of [0,.25,.5])add(wave,new T.TorusGeometry(1-y*.18,.023,6,48),light,0,y,0,1,1,1,Math.PI/2);
  for(let i=0;i<20;i++){
    const a=tau*i/20;
    add(wave,new T.OctahedronGeometry(),i%2?light:gold,Math.sin(a),.32,Math.cos(a),.026,.82,.026,0,a,.4);
  }
  cast(wave);
  return (s,p,actor,now,t,quiet)=>{
    wave.visible=false;
    base.visible=!!p||s.owner!=null;
    if(!base.visible)return;
    const pos=actor?.root.position;
    // Park on the outer lip of the dock, clear of the channeling runner.
    const x=s.x+Math.sign(s.z)*1.85,z=s.z-Math.sign(s.x)*1.85;
    base.position.set(pos?.x??x,p?p.y:vaultMap.floor({x,z})+.12,pos?.z??z);
    base.rotation.y=p?p.angle:Math.atan2(-s.x,-s.z);
    const k=p?1:clamp((now-s.built)/780);
    base.scale.setScalar(.01+(p ? .99 : .75)*k);
    const pulse=p?.pulse?clamp((now-p.pulse)/820):1;
    const wind=Math.sin(Math.PI*pulse);
    body.position.y=quiet?0:(astral?.12:.046)*Math.sin(t*5)+(astral?.39*wind:-.38*wind);
    body.rotation.x=quiet?0:.21*wind;
    rotor.rotation.z=quiet?0:t*.86+pulse*tau;
    base.rotation.y+=quiet?0:(1-k)*Math.PI;
    const swing=p?Math.sin(Math.PI*clamp((now-p.swing||0)/320)):0;
    for(const {sign,leg,arm} of limbs){
      const stride=p&&!quiet?Math.sin(t*9)*Math.min(.49,Math.hypot(p.dx||0,p.dz||0)*.08)*sign:0;
      leg.rotation.x=astral?0:stride;arm.rotation.x=-stride*.6-(sign===1?swing*1.46:0)-wind*(astral?1.18:.42);
      arm.rotation.z=sign*(.14+(1-k)*.92+wind*(astral?.91:.31));
    }
    if(!p?.pulse)return;
    const f=clamp((now-p.pulse)/820);
    if(f===1)return;
    wave.visible=true;wave.position.set(p.pulseX,vaultMap.floor({x:p.pulseX,z:p.pulseZ})+.15,p.pulseZ);
    const radius=astral?10*(1-f):7*Math.sqrt(f);
    wave.scale.set(radius,Math.sin(f*Math.PI)*1.5,radius);wave.rotation.y=t*2;
  };
}
function altar(scene,m,type){
  const {add,box,gold,dark,drum}=m,color=[0x67ff91,0xd286ff,0x63defe,0xff872a][type];
  const root=group(scene),core=group(root),ghost=group(root),tag=badge(root);
  const jewel=m.std([0x00af65,0x8629ee,0x1983eb,0xff4511][type],.14,.45,{flatShading:true,emissive:color,emissiveIntensity:.32});
  const light=m.lit(color),white=m.lit(0xfffbe3),gem=new T.OctahedronGeometry();
  add(core,gem,jewel,0,0,0,.87,1.38,.87);
  const edges=new T.LineSegments(new T.EdgesGeometry(gem),new T.LineBasicMaterial({color:0xfff7de}));
  edges.scale.set(.88,1.39,.88);core.add(edges);
  for(let j=0;j<2;j++)add(core,new T.TorusGeometry(.95,.036,6,32),j?light:gold,0,0,0,1,1,1,1.13,j*1.55);
  const shards=[];
  for(let i=0;i<8;i++){
    const a=i*tau/8,x=Math.sin(a),z=Math.cos(a);
    add(root,drum(.1,.23,.57,6),gold,x,.52,z);
    shards.push(add(root,gem,i%2?light:jewel,x,.94,z,.12,.33,.12));
  }
  // A small projection mirrors the Guardian silhouette and single eye.
  add(ghost,drum(.4,.27,.56,6),dark);
  add(ghost,box,light,0,.26,0,.62,.47,.58);
  add(ghost,box,dark,0,.27,.29,.54,.22,.09);
  add(ghost,gem,white,0,.28,.36,.14,.13,.08);
  for(const side of [-1,1]){
    add(ghost,box,light,.49*side,.06,0,.32,.36,.44);
    add(ghost,box,light,.57*side,-.27,.07,.34,.32,.4);
    add(ghost,box,light,.18*side,-.4,0,.22,.22,.31);
  }
  if(type<2){
    for(const sign of [-1,1]){
      add(ghost,gem,light,.44*sign,.42,0,.13,.39,.16,0,0,-sign*.58);
      if(type)add(ghost,new T.TorusGeometry(.64,.03,6,30),white,0,0,-.32);
    }
  }
  m.cast(ghost);
  const ritual=group(scene);
  for(const d of [1.1,1.48])add(ritual,new T.TorusGeometry(d,.025,6,48),light,0,0,0,1,1,1,Math.PI/2);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    add(ritual,gem,i%3?light:white,1.28*Math.sin(a),.09,1.28*Math.cos(a),.08,.18,.08,0,a);
  }
  m.cast(ritual);
  return (s,now,t,eye,quiet,owner)=>{
    ritual.visible=!!owner&&owner.hp>0&&now-s.broken<3000&&vaultMap.distance(owner,eye)<41;
    if(ritual.visible){
      const f=clamp((now-s.broken)/3000);
      ritual.position.set(owner.x,owner.y+.09,owner.z);
      ritual.rotation.y=quiet?0:tau*f;
      ritual.scale.setScalar(quiet?1:Math.min(1,f*7,(1-f)*5));
    }
    root.visible=(s.hp>0||now-s.broken<1400)&&vaultMap.distance(s,eye)<41;
    if(!root.visible)return;
    root.position.set(s.x,vaultMap.floor(s),s.z);
    const f=s.hp?0:clamp((now-s.broken)/1400);
    core.visible=ghost.visible=s.hp>0;
    core.position.y=1.78+(quiet?0:.095*Math.sin(t*3));core.rotation.y=t*.63;
    core.scale.setScalar(.8+.2*s.hp/300+.12*clamp(1-(now-(s.hit||0))/250));
    ghost.position.y=3.47;ghost.rotation.y=Math.atan2(eye.x-s.x,eye.z-s.z);
    tag(s.hp?s.hp+' / 300 HP':'SUMMONING','#'+color.toString(16),4.7);
    shards.forEach((o,i)=>{
      const a=i*tau/8+t*.61,d=1+f*2;
      o.position.set(Math.sin(a)*d,1+.18*Math.sin(t*3+i)+f*4,Math.cos(a)*d);
      o.scale.set(.14*(1-f),.34*(1-f),.14*(1-f));
    });
  };
}
function arrival(scene,m,slot){
  const root=group(scene),tag=badge(root),fx=group(root);
  const color=slot?0xc993ff:0xffbe41,light=m.lit(color);
  const beam=m.add(fx,m.drum(.36,1,24,14),m.lit(color,{transparent:true,opacity:.45,depthWrite:false,blending:T.AdditiveBlending}),0,12);
  const circles=[],cracks=group(fx);
  for(let i=0;i<3;i++)circles.push(m.add(fx,new T.TorusGeometry(1,.032,6,48),light,0,.1+i*.13,0,1,1,1,Math.PI/2));
  for(let i=0;i<13;i++){
    const a=i*tau/13;
    for(let j=0;j<3;j++){
      const d=.57+j*.84,x=j%2*.13;
      m.add(cracks,m.box,j===2?m.gold:light,d*Math.sin(a)+x*Math.cos(a),.035,d*Math.cos(a)-x*Math.sin(a),.086,.04,.96,0,a+(j%2?-.28:.28));
    }
  }
  m.cast(cracks);
  return (g,r,now,quiet)=>{
    root.visible=!!g?.owner&&g.hp>0;
    if(!root.visible)return;
    root.position.set(g.x,0,g.z);
    const owner=r.players.find(p=>p.id===g.owner),me=r.players.find(p=>p.id===r.meId);
    tag((owner?.name||'Pilot')+' · '+g.hp+' HP',me?.side===g.side?'#63ffd9':'#ff8791',4.7+.5*g.tier);
    fx.visible=g.mode==='rise';
    if(!fx.visible)return;
    const k=clamp((now-g.at)/3000);
    beam.scale.x=beam.scale.z=(quiet?.34:1+g.tier*.28)*Math.sin(Math.PI*k);
    beam.material.opacity=.68*(1-k);
    cracks.scale.setScalar((.7+.23*g.tier)*clamp(k*3));
    circles.forEach((o,i)=>{
      o.visible=i<g.tier;
      o.scale.setScalar(1.1+3.6*k+.48*i);
      o.position.y=quiet?.15:.12+Math.sin(k*Math.PI)*(i+.35);
    });
  };
}
export function summonEffects(scene,make){
  const stations=[],entries=[],machines=[];
  return (r,actors,now,t,eye,quiet)=>{
    for(let type=0;type<4;type++){
      const s=r?.world?.sites?.find(o=>o.type===type);
      if(!s&&!stations[type])continue;
      {
        const update=stations[type]??=altar(scene,make,type);
        update(s||{hp:0},now,t,eye,quiet,s&&r.players.find(p=>p.id===s.owner));
      }
      if(type>=2){
        const slot=3-type;
        (entries[slot]??=arrival(scene,make,slot))(s&&r.world.guards?.[slot],r,now,quiet);
      }else{
        const p=s&&r.players.find(q=>q.robot===(type?'astral':'verdant')&&!q.departed);

        const draw=machines[type]??=chassis(scene,make,type===1);
        draw(s||{},p,p&&actors.get(p.id),now,t,quiet);
      }
    }
  };
}
