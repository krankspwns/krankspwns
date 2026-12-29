import * as T from '/vendor/three-0.170.0.module.min.js';

// One chassis per dock. Only its owner can move it off the platform.
const clamp=x=>Math.min(1,Math.max(0,x));
const tau=Math.PI*2;
// Use the same pose in the arena and the close-up lessons. The feet enter
// the greaves, the torso grows into the cuirass and the head stays exposed.
export function fitSuit(rig,p,now){
  const u=p.assembleUntil>now?clamp((now-p.boarded-240)/1060):1,fit=u*u*(3-2*u);
  rig.position.y+=.97*fit;
  rig.scale.multiplyScalar(1+.04*fit);
  rig.rotation.set(0,p.angle,0);
}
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
  const base=group(scene),body=group(base),limbs=[],plates=[],rotor=group(body,0,1.65,-.77);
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
  // Convex overlapping armour scales with rolled borders and a raised central ridge.
  const scaleShape=new T.Shape();
  scaleShape.moveTo(0,-.59);
  scaleShape.bezierCurveTo(.32,-.38,.54,-.16,.49,.26);
  scaleShape.quadraticCurveTo(.2,.48,0,.5);
  scaleShape.quadraticCurveTo(-.2,.48,-.49,.26);
  scaleShape.bezierCurveTo(-.54,-.16,-.32,-.38,0,-.59);
  const shell=new T.ExtrudeGeometry(scaleShape,{depth:.12,curveSegments:5,bevelSize:.042,bevelThickness:.055,bevelSegments:3});
  const pos=shell.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)+.125-.57*pos.getX(i)**2-.21*pos.getY(i)**2);
  shell.computeVertexNormals();
  function armor(o,x,y,z,w,h,c,twist=0,turn=0){
    const joint=group(o,x,y,z);
    joint.rotation.set(0,turn,twist,'YXZ');
    add(joint,shell,gold,0,0,0,w,h,.64);
    add(joint,shell,c,0,.012,.043,w*.88,h*.89,.68);
    for(const side of [-1,1])
      add(joint,box,light,side*w*.129,-h*.095,.235,w*.29,.028,.024,0,0,side*.56);
    return joint;
  }
  // Two halves of a gorget swivel shut from behind the neck. The brow
  // stays open for ears, hair, hats and the equipped character's face.
  const collar=[];
  for(const side of [-1,1]){
    const guard=group(base);
    collar.push({side,guard});
    for(const [r,h,y,c] of [[.83,.32,1.99,hull],[.86,.043,2.14,gold],[.84,.046,1.86,light]]){
      const curve=new T.CylinderGeometry(r,r*.94,h,18,1,true,side>0?.57:Math.PI,Math.PI-.57);
      const edge=curve.attributes.position;
      for(let j=0;j<edge.count;j++){
        const f=Math.max(0,edge.getZ(j)/r);
        edge.setY(j,edge.getY(j)-.29*f*f);
      }
      curve.computeVertexNormals();
      add(guard,curve,c,0,y,0,1,1,.86);
    }
    const ear=group(guard,side*.76,2.28,-.06);
    ear.rotation.y=side*1.28;
    for(const [r,z,c] of [[.355,0,dark],[.31,.08,gold],[.267,.14,hull],[.206,.17,dark],[.141,.2,light]])
      add(ear,drum(r,r,.098,12),c,0,0,z,1,1,1,Math.PI/2);
    add(ear,ring,hot,0,0,.246,.19,.19,.19);
    blade(guard,astral?porcelain:trim,side*.76,2.3,-.17,.29,.57,.27,side);
    armor(guard,.65*side,1.94,.48,.34,.51,hull,-side*.45,side*.72);
    for(let j=0;j<3;j++){
      add(guard,box,j===1?light:gold,side*(.33+.085*j),1.82+j*.034,.686-.055*j,.08,.083,.117,0,side*.61);
    }
  }
  // Lower chest and hinged neck plates overlap below the chin.
  body.scale.y=.88;
  dome(body,dark,0,1.58,0,.91,.69,.75);
  band(body,hull,1.76,.97,.57,.82);
  for(const [y,r,h,c] of [[1.11,.56,.2,dark],[1.24,.65,.09,gold],[1.98,.96,.11,gold],[2.06,.89,.09,dark],[2.12,.83,.043,light]])
    band(body,c,y,r,h,r*.86);
  for(const side of [-1,1]){
    const face=group(base);face.scale.y=.88;plates.push({face,side});face.rotation.y=side<0?Math.PI:0;
    for(const [z,r,c] of [[.76,.46,gold],[.8,.4,dark],[.83,.32,trim],[.86,.255,dark]])
      add(face,drum(r,r,.09,astral?12:8),c,0,1.61,z,1,1,1,Math.PI/2);
    for(const d of [-1,1]){
      armor(face,.58*d,1.6,.65,.49,.77,astral?porcelain:trim,-d*.74,d*.72);
    }
    // Recessed iris in a machined bezel, with individually lit register marks.
    add(face,ring,hot,0,1.61,.963,.26,.26,.26);
    for(let j=0;j<16;j++){
      const a=tau*j/16;
      add(face,box,j%4?gold:hot,.363*Math.sin(a),1.61+.363*Math.cos(a),.906,.034,j%4?.052:.094,.045,0,0,-a);
    }
    for(const sign of [-1,1]){
      for(let i=0;i<3;i++){
        const plate=group(face,sign*(.42+.079*i),1.13+i*.105,.59);
        plate.rotation.set(-.16,sign*.59,sign*.35);
        add(plate,box,i===2?trim:hull,0,0,0,.62,.135,.17);
        add(plate,box,i===1?light:gold,0,-.048,.089,.55,.024,.025);
      }
    }
    if(astral){
      for(let j=0;j<4;j++)add(face,gem,j%2?light:hot,0,1.61,.97,.053,j%2?.17:.232,.058,0,0,j*Math.PI/4);
    }else{
      for(let j=-1;j<=1;j++)add(face,gem,j?light:hot,.09*j,1.59,.97,.056,j?.145:.215,.07,0,0,-j*.65);
    }
    for(const sign of [-1,1]){
      for(let i=0;i<3;i++)add(face,box,i===1?light:gold,sign*(.52+.115*i),1.69,.71-i*.09,.068,.26-i*.047,.08,0,sign*.51,-sign*.44);
      blade(face,astral?porcelain:trim,.27*sign,1.23,.78,.29,.67,1.03,sign);
    }
  }
  for(const sign of [-1,1]){
    const leg=group(base,sign*.47,1.13),arm=group(base,sign*1.13,1.92);
    limbs.push({sign,leg,arm});
    // Outer shoulder shells and floating talons separate from the core during descent.
    for(const d of [-1,1]){
      armor(arm,sign*.29,.05,d*.36,.46,.76,astral?porcelain:hull,-sign*d*.42,d===1?sign*.94:Math.PI-sign*.94);
      if(astral){
        armor(arm,sign*.26,-.75,d*.24+.14,.31,.88,porcelain,sign*d*.31,d===1?sign*.7:Math.PI-sign*.7);
        armor(leg,0,-.25,d*.23,.48,.69,trim,0,d===1?0:Math.PI);
      }else{
        armor(arm,sign*.19,-.86,d*.48+.145,.67,.66,hull,0,d===1?0:Math.PI);
        armor(leg,0,-.62,d*.47,.54,.53,trim,0,d===1?0:Math.PI);
        for(let n=-1;n<=1;n++)add(leg,box,dark,n*.22,-.96,d*.49,.195,.21,.34);
      }
    }
    // Paired hydraulic connectors, shoulder caps and luminous inlaid vents.
    for(const d of [-1,1]){
      add(arm,drum(.088,.088,.67,10),dark,-sign*.34,0,d*.16,0,0,Math.PI/2);
      for(let n=0;n<3;n++)add(arm,drum(.104,.104,.046,10),n===1?light:gold,-sign*(.43+n*.075),0,d*.16,0,0,Math.PI/2);
      const cap=group(arm,0,.055,d*(astral?.43:.57));
      if(d<0)cap.rotation.y=Math.PI;
      for(const r of [.274,.365])add(cap,ring,r<.3?light:gold,0,0,.044,r,r,r);
      for(let j=0;j<8;j++){
        const a=tau*j/8;
        add(cap,box,j%2?gold:porcelain,.322*Math.sin(a),.322*Math.cos(a),.038,.078,.059,.073,0,0,-a);
      }
    }
    for(let j=0;j<3;j++){
      const vane=group(arm,sign*(astral?.33:.45),-.21+j*.138,.04);
      vane.rotation.z=sign*.22;
      add(vane,box,astral?porcelain:trim,0,0,0,.31,.134,.75);
      add(vane,box,j===1?hot:gold,sign*.155,0,0,.018,.045,.55);
    }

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
  // Keep only the moving joints. Batch the fixed detailing into each joint
  // before cast() merges equal materials, including nested trim and vents.
  for(const joint of [...collar.map(c=>c.guard),...plates.map(p=>p.face),...limbs.flatMap(l=>[l.leg,l.arm])]){
    for(const child of [...joint.children]){
      if(!child.isGroup)continue;
      const meshes=[];
      child.traverse(o=>{if(o.isMesh)meshes.push(o)});
      for(const mesh of meshes)joint.attach(mesh);
      joint.remove(child);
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
  // The rendered path uses the same launch position, direction and end point as the host.
  const skill=group(scene),trail=[];
  if(astral){
    dome(skill,hot,0,0,0,.42,.42,.89);
    for(let i=0;i<4;i++){
      const a=i*tau/4;
      add(skill,gem,light,.31*Math.cos(a),.31*Math.sin(a),-1.35,.12,.12,1.84);
      add(skill,ring,i%2?light:hot,0,0,-i*.46,.68-i*.09,.68-i*.09,.72);
    }
    cast(skill);
  }else{
    const thorns=group(skill);
    for(const side of [-1,0,1]){
      const z=side===0?.24:0;
      add(thorns,drum(.015,.31,1.9,6),trim,.73*side,.86,z,1,1,1,.33,0,-side*.36);
      add(thorns,gem,light,.99*side,1.67,z+.26,.125,.56,.13,.33,0,-side*.36);
      add(thorns,gem,hot,.72*side,.58,z-.12,.063,.57,.1,.27,0,-side*.38);
    }
    cast(thorns);
    for(let i=0;i<10;i++){
      const row=i?thorns.clone():thorns;
      skill.add(row);trail.push(row);
    }
  }
  function displaySkill(p,now){
    const a=p.tech;
    if(!a)return 0;
    const age=(now-a.at)/1000,speed=astral?40:18,front=age*speed;
    skill.visible=true;
    skill.position.set(a.x,a.y,a.z);
    skill.rotation.y=a.angle;
    if(astral){
      const d=Math.min(a.range,front);
      skill.position.set(a.x+Math.sin(a.angle)*d,a.y+1.3,a.z+Math.cos(a.angle)*d);
      skill.scale.setScalar(clamp(1-(front-d)/7));
      skill.rotation.z=age*8;
    }else{
      for(let i=0;i<trail.length;i++){
        const row=trail[i],d=.48+1.23*i,k=(front-d)/7.2;
        row.visible=d<=a.range&&k>=0&&k<1;
        if(!row.visible)continue;
        const y=vaultMap.floor({x:a.x+Math.sin(a.angle)*d,z:a.z+Math.cos(a.angle)*d});
        row.position.set(0,y-a.y,d);
        row.scale.y=Math.sin(Math.sqrt(k)*Math.PI);
      }
    }
    return Math.sin(Math.PI*clamp(age/.52));
  }
  // Separate moving gauntlets from the baked armour. A short flare follows
  // the wrist through contact and disappears before the recovery.
  for(const limb of limbs){
    const fx=limb.burst=group(limb.arm,limb.sign*.12,-1.05,.16);
    for(let j=0;j<2;j++)add(fx,ring,j?light:hot,0,-.28*j,0,.49+j*.09,.49+j*.09,1,Math.PI/2);
    for(let j=0;j<7;j++){
      const a=tau*j/7;
      add(fx,gem,j%2?light:hot,.48*Math.sin(a),.16,.48*Math.cos(a),.048,.47,.048);
    }
    cast(fx);
  }
  // The sky gate is in world space so its rings can expand past the chassis.
  const drop=group(scene),gate=group(drop,0,4.1),floorRing=group(drop,0,.09),sparks=group(drop);
  const ray=m.lit(astral?0xb17aff:0x72ffaf,{transparent:true,opacity:.22,blending:T.AdditiveBlending,depthWrite:false});
  const tube=add(drop,drum(1.55,.9,6,40),ray,0,3);
  for(const [r,c] of [[1.55,light],[1.3,gold],[.92,hot]]){
    add(gate,ring,c,0,0,0,r,r,r,Math.PI/2);
    add(floorRing,ring,c,0,0,0,r,r,r,Math.PI/2);
  }
  for(let i=0;i<32;i++){
    const a=i*tau/32,x=Math.sin(a),z=Math.cos(a);
    add(gate,box,i%4?hot:light,x*1.7,0,z*1.7,.09,.14,i%4?.18:.48,0,a);
    add(sparks,gem,i%3?hot:light,x*(1.4+.19*(i%4)),.17+(i*7%23)*.094,z*(1.4+.19*(i%4)),.025,.09+.12*(i%3),.025,0,a,.22);
  }
  cast(drop);
  const ease=x=>{const u=clamp(x);return u*u*(3-2*u)};
  return (s,p,actor,now,t,quiet)=>{
    wave.visible=drop.visible=skill.visible=false;
    base.visible=!!p;
    if(!p)return;
    const fire=displaySkill(p,now);
    const pos=actor?.root.position;
    base.position.set(pos?.x??p.x,Math.max(pos?.y??p.y,actor?.height??p.y),pos?.z??p.z);
    base.rotation.y=p.angle;
    const age=p.assembleUntil>now?now-p.boarded:4000;
    const lock=(at,duration)=>ease((age-at)/duration);
    const k=lock(470,890),chest=lock(1580,620),flare=lock(2080,340)*(1-lock(2420,590));
    if(age<3200){
      drop.visible=true;drop.position.copy(base.position);
      gate.scale.setScalar(.001+lock(0,360)*(1-lock(1800,620)));
      gate.rotation.y=quiet?0:age*.002;
      gate.position.y=4.1+lock(400,700)*1.4;
      tube.visible=!quiet;
      ray.opacity=.17*lock(0,300)*(1-lock(1780,600))+.29*flare;
      floorRing.scale.setScalar(.001+lock(0,430)*(1-lock(2600,550))*(.86+lock(2110,670)*1.45));
      sparks.visible=!quiet;
      sparks.scale.setScalar(.001+flare*(.7+lock(2040,850)));
      sparks.rotation.y=t*1.6;
    }
    // Descend from outside the frame, brake, then close radially onto the pilot.
    for(const {face,side} of plates){
      face.position.set(0,6*(1-lock(1240,660)),side*(1-chest)*1.93);
      face.rotation.x=side*(1-chest)*.58;
    }
    for(const {side,guard} of collar){
      const close=lock(1560+side*75,650);
      guard.position.set(side*1.48*(1-close),4*(1-lock(1030,680)),-.68*(1-close));
      guard.rotation.y=side*.83*(1-close);
    }
    rotor.position.y=1.98+6*(1-lock(1150,920));
    const pulse=p?.pulse?clamp((now-p.pulse)/820):1;
    const wind=ease(pulse/.13)*(1-ease((pulse-.15)/.85));
    // Match fist extension to the simulation's 80 ms contact frame.
    const ageHit=now-(p.swing||0),castAge=now-(p.tech?.at||0);
    const punch=ageHit>=0&&ageHit<450;
    const reach=punch?ease(ageHit/80)*(1-ease((ageHit-110)/300)):0;
    const cock=punch?Math.sin(Math.PI*clamp(ageHit/68)):0;
    const drive=castAge>=0&&castAge<500?ease(castAge/65)*(1-ease((castAge-95)/405)):0;
    const recoil=quiet?0:1-ease((now-(p.hit||0))/260);
    const power=quiet?.45:1;
    base.rotation.x=power*(.095*reach+.11*drive*(astral?-1:1)-.14*recoil);
    base.rotation.y-=power*.29*reach;
    body.position.z=-1.58*(1-lock(1100,1470));
    body.position.y=7*(1-k)+(quiet?0:(astral?.12:.046)*Math.sin(t*5)+(astral?.39*wind:-.38*wind));
    for(const {face} of plates)face.position.y+=body.position.y;
    for(const {guard} of collar)guard.position.y+=Math.min(.1,body.position.y)*.26;
    hot.color.setHex(flare>.54?0xffffff:astral?0x8cffff:0xffec73);
    body.rotation.x=quiet?0:.21*wind+(astral?-.13:.37)*fire;
    rotor.rotation.z=quiet?0:t*.86+pulse*tau;


    for(const {sign,leg,arm,burst} of limbs){
      const boot=lock(140+sign*80,710),armDrop=lock(760+sign*115,805),grip=lock(1490+sign*90,510);
      leg.position.set(sign*(.47+1.26*(1-boot)),1.13+6.8*(1-boot),0);
      leg.rotation.z=sign*(1-boot)*.51;
      arm.position.set(sign*(1.13+(1-grip)*1.29),1.92+6*(1-armDrop)+body.position.y*.35,.25*(1-grip));
      const stride=p&&!quiet?Math.sin(t*9)*Math.min(.49,Math.hypot(p.dx||0,p.dz||0)*.08)*sign:0;
      const strike=sign===1?reach:0;
      const brace=sign===-1?reach:0;
      const force=Math.max(strike,drive,wind);
      leg.rotation.x=astral?-.32*force:stride+.27*sign*reach;
      arm.position.x-=sign*.37*strike;
      arm.position.z+=power*(.72*strike-.22*brace+.24*drive);
      arm.position.y-=.22*strike+power*(astral?0:.48*wind+.28*drive);
      arm.rotation.x=-stride*.6-1.21*strike-.49*brace+(sign===1?.55* cock:0)
        -(astral?1.46:.38)*drive-(astral?1.32:.12)*wind-.38*fire;
      arm.rotation.y=sign*(-.42*strike+(astral?-.38*drive:.22*drive));
      arm.rotation.z=sign*(.14+(1-grip)*.67+wind*(astral?1.05:.45)+.35*brace);
      burst.visible=force>.05;
      burst.scale.setScalar(.72+.52*force);
      burst.rotation.y=quiet?0:t*sign*12;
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
    root.visible=(s.hp>0||(type<2?s.owner!=null:now-s.broken<1400))&&vaultMap.distance(s,eye)<41;
    if(!root.visible)return;
    root.position.set(s.x,vaultMap.floor(s),s.z);
    const f=s.hp?0:clamp((now-s.broken)/1400);
    core.visible=ghost.visible=s.hp>0;
    core.position.y=1.78+(quiet?0:.095*Math.sin(t*3));core.rotation.y=t*.63;
    core.scale.setScalar(.8+.2*s.hp/300+.12*clamp(1-(now-(s.hit||0))/250));
    ghost.position.y=3.47;ghost.rotation.y=Math.atan2(eye.x-s.x,eye.z-s.z);
    tag(s.hp?s.hp+' / 300 HP':type<2?'SUIT READY':'SUMMONING','#'+color.toString(16),4.7);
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
