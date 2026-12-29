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
  const {add,box,drum,dark,gold,white,cast}=m;
  const hull=m.std(astral?0x5833aa:0x078e79,.26,.65),light=m.lit(astral?0xf6a4ff:0x99ff86);
  const base=group(scene),body=group(base),limbs=[];
  const collar=new T.TorusGeometry(.65,.08,8,24);
  add(body,drum(.84,.54,.91,8),hull,0,1.58);
  add(body,drum(.81,.86,.14,8),gold,0,2);
  add(body,drum(.68,.65,.19,12),dark,0,2.11);
  add(body,collar,light,0,2.2,0,1,1,1,Math.PI/2);
  for(const sign of [-1,1]){
    for(const [r,z,mat] of [[.42,.72,gold],[.35,.79,dark],[.25,.84,light],[.17,.9,white]])
      add(body,drum(r,r,.12,10),mat,0,1.62,z*sign,1,1,1,Math.PI/2);
    for(let i=0;i<3;i++)add(body,box,light,sign*.47,1.42+i*.13,-.61,.21,.055,.11,0,-sign*.34);
    const leg=group(base,sign*.46,1.15),arm=group(body,sign*1.04,1.93);
    limbs.push({sign,leg,arm});
    add(leg,drum(.27,.24,.76,10),dark,0,-.33);
    add(leg,box,hull,0,-.71,.06,.68,.59,.75);
    add(leg,box,gold,0,-.84,.06,.7,.1,.79);
    add(leg,box,dark,0,-.99,.14,.75,.29,1.05);
    add(leg,box,light,0,-.93,-.4,.44,.085,.05);
    add(arm,drum(.25,.25,1,10),dark,0,-.46);
    add(arm,drum(.29,.47,.52,8),hull,0,.07);
    add(arm,drum(.49,.47,.1,8),gold,0,-.18);
    add(arm,box,white,0,.09,.38,.33,.14,.12);
    add(arm,drum(.39,.46,.6,8),hull,sign*.1,-.79,.17);
    for(const y of [-.57,-.98])add(arm,drum(.46,.46,.09,8),light,sign*.1,y,.17);
    for(let i=-1;i<=1;i++)add(arm,box,dark,sign*.1+i*.21,-1.19,.24,.19,.36,.46);
    if(astral){
      add(arm,new T.OctahedronGeometry(),light,0,.66,0,.16,.43,.16);
      add(arm,collar,gold,0,.64,0,.54,.54,.54,0,0,sign*.22);
    }else for(let i=0;i<3;i++)
      add(arm,box,i===1?gold:hull,sign*(.3+.09*i),.31+i*.08,-.21*i,.18,.77,.34,-.42,0,-sign*.46);
  }
  cast(base);
  const wave=group(scene);
  for(const y of [0,.25,.5])add(wave,new T.TorusGeometry(1-y*.18,.023,6,48),light,0,y,0,1,1,1,Math.PI/2);
  for(let i=0;i<20;i++){
    const a=tau*i/20;
    add(wave,new T.OctahedronGeometry(),i%2?light:gold,Math.sin(a),.32,Math.cos(a),.026,.82,.026,0,a,.4);
  }
  cast(wave);
  return (s,p,actor,now,t,quiet,charge)=>{
    wave.visible=false;
    base.visible=!!p||s.owner!=null||!!charge;
    if(!base.visible)return;
    const pos=actor?.root.position;
    // Park on the outer lip of the dock, clear of the channeling runner.
    const x=s.x+Math.sign(s.z)*1.85,z=s.z-Math.sign(s.x)*1.85;
    base.position.set(pos?.x??x,p?p.y:vaultMap.floor({x,z})+.12,pos?.z??z);
    base.rotation.y=p?p.angle:Math.atan2(-s.x,-s.z);
    const k=p?1:charge?clamp((now-charge.attune.at)/3000):1;
    base.scale.setScalar(.01+(p ? .99 : .75)*k);
    body.position.y=quiet?0:.055*Math.sin(t*5);
    const swing=p?Math.sin(Math.PI*clamp((now-p.swing||0)/320)):0;
    for(const {sign,leg,arm} of limbs){
      const stride=p&&!quiet?Math.sin(t*9)*Math.min(.49,Math.hypot(p.dx||0,p.dz||0)*.08)*sign:0;
      leg.rotation.x=stride;arm.rotation.x=-stride*.6-(sign===1?swing*1.46:0);
      arm.rotation.z=sign*(.14+(1-k)*.92);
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
  const {add,box,gold,dark,drum}=m,ice=type===2,color=ice?0x63defe:0xff872a;
  const root=group(scene),core=group(root),ghost=group(root),tag=badge(root);
  const jewel=m.std(ice?0x1983eb:0xff4511,.14,.45,{flatShading:true,emissive:color,emissiveIntensity:.32});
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
    tag(s.hp?s.hp+' / 300 HP':'SUMMONING',ice?'#82eeff':'#ffcb63',4.7);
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
  const stations=[],entries=[];
  return (r,actors,now,t,eye,quiet)=>{
    for(let type=0;type<4;type++){
      const s=r?.world?.sites?.find(o=>o.type===type);
      if(!s&&!stations[type])continue;
      if(type>=2){
        const update=stations[type]??=altar(scene,make,type);
        update(s||{hp:0},now,t,eye,quiet,s&&r.players.find(p=>p.id===s.owner));
        const slot=3-type;
        (entries[slot]??=arrival(scene,make,slot))(s&&r.world.guards?.[slot],r,now,quiet);
      }else{
        const p=s&&r.players.find(q=>q.robot===(type?'astral':'verdant')&&!q.departed);
        const charge=s&&r.players.find(q=>q.attune?.i===s.i);
        const draw=stations[type]??=chassis(scene,make,type===1);
        draw(s||{},p,p&&actors.get(p.id),now,t,quiet,charge);
      }
    }
  };
}
