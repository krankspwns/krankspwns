// Time in seconds from release. The same clock drives the rig, light, FX and hit reaction.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {riftEffect} from './rift.js';
import {goldenSkills,salvoGap} from './golden-skills.js';
import {obsidianSkills,rainGap} from './obsidian-skills.js';
export const skills = {
  ...Object.fromEntries(Object.entries(obsidianSkills).map(([key,value])=>[key,{...value,caster:1,obsidian:true}])),
  ...Object.fromEntries(Object.entries(goldenSkills).map(([key,value])=>[key,{...value,caster:0,golden:true}])),
  slam: {title:'Slam',caster:0,wind:.95,hit:.09,end:1.82,color:0xff6820,core:0xffffb1},
  meteor: {title:'Meteor',caster:0,wind:1.5,hit:.04,end:1.93,color:0xff381c,core:0xffdf61},
  rift: {title:'Rift',caster:1,wind:1.25,hit:.37,end:2.35,color:0xad34ff,core:0x54ffff},
  titan: {title:'Titan Smash',caster:0, wind:1.35, hit:.24, end:1.92, color:0xff9618, core:0xffef93},
  beam: {title:'Void Beam',caster:1, wind:1.45, hit:.12, end:2.1, color:0xb145ff, core:0x61faff}
};
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);


export function duelFrame(name,age) {
  const skill=skills[name];
  const t=age-skill.wind, beam=name==='beam';
  const elapsed=t-skill.hit;
  const volleys=name==='barrage'?6:name==='dimension'?8:1;
  const gap=name==='dimension'?rainGap:salvoGap;
  const shot=Math.max(0,Math.min(volleys-1,Math.floor(elapsed/gap)));
  const hit=elapsed-shot*gap;
  const charge=smooth(age,.12,skill.wind-.18);
  const release=beam?smooth(t,-.08,.06):smooth(t,-.24,0);
  const hold=1-smooth(t,beam?1.06:.38,skill.end-.22);
  const recoil=smooth(hit,0,.11)*(1-smooth(hit,beam?.98:.21,skill.end-skill.hit-.18));
  const sweep=smooth(t,-.04,1.08);
  const phase=t<-.24?'Charging':t<0?'Release':hit<0?'Strike':skill.golden||skill.obsidian?
    hit<.51?'Impact':'Recovery':t<(beam||name==='rift'?1.05:.55)?'Impact':'Recovery';
  return {name,skill,beam,t,hit,shot,charge,release,hold,recoil,sweep,phase,
    face:smooth(age,0,.38)*(1-smooth(t,skill.end-.58,skill.end)),
    flash:hit<0?0:1-smooth(hit,0,.24),
    power:charge*(1-smooth(t,beam?.94:0,beam?1.15:.29))};
}

// The authored arm joints have different rest angles. Blend from the idle pose
// into explicit joint angles, leaving the model's breakaway parts intact.
export function duelRig(model) {
  const joint=name=>model.getObjectByName(name);
  const head=joint('Helmet'),spine=joint('Chest').parent;
  const iris=joint('Iris');
  const shadow=model.children.find(o=>o.geometry?.type==='CircleGeometry');
  function groundShadow(){
    if(shadow&&model.scale.y>0)shadow.position.y=.035-model.position.y/model.scale.y;
  }
  const arms=[-1,1].map(s=>({s,upper:joint('Upper arm '+s),elbow:joint('Gauntlet '+s),hand:joint('Fist '+s)}));
  const lerp=T.MathUtils.lerp;
  return (f,attacking,gentle)=>{
    if(iris){
      const turn=f?.beam?smooth(f.t,-1.35,.06):0;
      iris.rotation.z=turn*turn*Math.PI*(gentle?2:6);
      iris.scale.setScalar(1+Math.sin(Math.PI*turn)*.21);
    }
    if(!f){groundShadow();return;}
    const {name,beam,t,charge,hold,release,recoil}=f;
    if(f.skill.obsidian||(f.skill.golden&&attacking))return;
    if(!attacking){
      if(f.skill.golden){
        const barrage=name==='barrage',heavy=name==='judgment'||name==='rush';
        const bump=Math.sin(Math.PI*T.MathUtils.clamp(f.hit/salvoGap,0,1));
        const reaction=barrage?(.13*f.shot+.32*bump)*(1-smooth(f.hit,.14,.79)):recoil;
        model.position.x+=reaction*(gentle?.24:heavy?1.56:.89);
        if(!gentle&&!barrage)model.position.y+=Math.sin(Math.PI*T.MathUtils.clamp(f.hit/.59,0,1))*(heavy?1.62:.66);
        spine.rotation.x-=reaction*.46;
        head.rotation.x-=reaction*.19;
        for(const {s,upper} of arms)upper.rotation.z+=s*reaction*.68;
        groundShadow();return;
      }
      if(name==='rift'){
        const lift=smooth(f.hit,0,.17)*(1-smooth(f.hit,.36,.64));
        model.position.y+=lift*(gentle?.36:1.57);
        model.position.x+=.41*f.charge*(1-f.release)-recoil*.91;
        spine.rotation.x-=recoil*.42;
        head.rotation.x-=lift*.25;
        for(const {s,upper} of arms)upper.rotation.z+=s*(lift*.86+recoil*.25);
        groundShadow();
        return;
      }
      const bounce=beam||gentle||f.hit>.54?0:Math.max(0,Math.sin(f.hit*5.8))*recoil;
      model.position.x+=(f.skill.caster?-1:1)*recoil*(gentle?.24:.88);
      model.position.y+=bounce*(name==='slam'?1.55:.78);
      groundShadow();
      spine.rotation.x-=recoil*.36;
      head.rotation.x-=recoil*.18;
      for(const {s,upper} of arms)upper.rotation.z+=s*recoil*.58;
      return;
    }
    groundShadow();
    const weight=charge*hold,up=weight*(1-release),down=release*hold;
    if(beam){
      // Dip toward the opponent's feet, then track the rising ray.
      const bow=weight*(1-f.sweep);
      spine.rotation.x=.18*bow;
      head.rotation.set(.38*bow-.1*f.sweep*hold,0,0);
      for(const {s,upper,elbow} of arms){
        upper.rotation.z+=s*(.48*up+.86*down);
        upper.rotation.x-=.54*up;
        elbow.rotation.x-=.39*weight;
      }
    }else if(name==='slam'){
      const leap=smooth(t,-.68,-.32)*(1-smooth(t,-.31,0));
      const crouch=smooth(t,-.94,-.69)*(1-smooth(t,-.69,-.48));
      const retreat=smooth(t,.64,1.4);
      model.position.x+=2.85*smooth(t,-.65,-.03)*(1-retreat);
      model.position.y+=(gentle?.68:1.94)*leap+(gentle?0:.75)*Math.sin(retreat*Math.PI);
      groundShadow();
      spine.position.y-=.49*(down+crouch);
      spine.rotation.x+=.39*down+.31*crouch;
      for(const {s,upper,elbow} of arms){
        upper.rotation.z+=s*(1.25*leap+.21*down);
        upper.rotation.x-=.45*leap+.31*down;
        elbow.rotation.x-=.55*leap;
      }
    }else if(name==='meteor'){
      const cast=smooth(t,-.61,-.3),reach=charge*hold;
      spine.rotation.x+=(-.23+.64*cast)*reach;
      head.rotation.x-=.19*reach;
      for(const {s,upper,elbow} of arms){
        upper.rotation.x=lerp(upper.rotation.x,-2.43+.86*cast,reach);
        upper.rotation.z+=s*.51*reach;
        elbow.rotation.x=lerp(elbow.rotation.x,-.39,reach);
      }
    }else if(name==='rift'){
      model.position.y+=(gentle?.12:.57)*up;
      groundShadow();
      spine.rotation.y+=.38*up+.29*down;
      spine.rotation.x+=.37*down;
      for(const {s,upper,elbow} of arms){
        upper.rotation.x-=(s===1?1.78:.52)*up+1.27*down;
        upper.rotation.z+=s*(.16*up+1.09*down);
        elbow.rotation.x-=.42*up;
      }
    }else{
      spine.rotation.x+=-.29*up+.73*down;
      spine.position.y+=.17*up-.255*down;
      head.rotation.x+=.17*up-.64*down;
      for(const {s,upper,elbow,hand} of arms){
        upper.rotation.x=lerp(upper.rotation.x,lerp(-2.46,-1.19,release),weight);
        upper.rotation.z=lerp(upper.rotation.z,s*(.29-.38*release),weight);
        elbow.rotation.x=lerp(elbow.rotation.x,-.28,weight);
        hand.rotation.x=lerp(hand.rotation.x,0,weight);
      }
    }
  };
}

// Reuse one pool for either attack. No timers, per-particle meshes or texture downloads.
export function combatFX(scene,models,gentle){
  const root=new T.Group();scene.add(root);
  const eye=models[1].getObjectByName('Helmet');
  const hands=models.map(o=>[-1,1].map(s=>o.getObjectByName('Fist '+s)));
  const points=[new T.Vector3(),new T.Vector3()];
  const start=new T.Vector3(),end=new T.Vector3(),axis=new T.Vector3();
  const temp=new T.Object3D();
  const light=new T.PointLight(0xffffff,0,8);
  scene.add(light);
  const unlit=()=>new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  function mesh(geo){
    const o=new T.Mesh(geo,unlit());root.add(o);return o;
  }
  function tint(o,c,opacity){
    o.material.color.setHex(c);o.material.opacity=opacity;o.visible=opacity>.005;
  }
  const sphere=new T.SphereGeometry(1,20,12);
  const ring=new T.RingGeometry(.955,1,64);
  const halo=document.createElement('canvas');halo.width=halo.height=128;
  const ctx=halo.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [p,a] of [[0,1],[.14,.8],[.34,.37],[.65,.1],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(halo);
  function flare(){
    const o=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}));
    root.add(o);return o;
  }
  const emitters=points.map(()=>({core:mesh(sphere),aura:flare(),circle:mesh(ring)}));
  const impact=flare(),spark=flare();
  const rings=[mesh(ring),mesh(ring),mesh(ring)];
  const disk=mesh(new T.CircleGeometry(1,64));
  const tube=new T.CylinderGeometry(1,1,1,16,1,true).rotateX(Math.PI/2);
  const rays=[mesh(tube),mesh(tube),mesh(tube),mesh(tube)];
  // Two tapered plasma coils follow the laser axis, or trail the fists.
  const trails=points.map(()=>{
    const geo=new T.BufferGeometry(),indices=[];
    for(let i=0;i<80;i+=2)indices.push(i,i+1,i+2,i+1,i+2,i+3);
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(82*3),3));
    geo.setIndex(indices);
    const trail=mesh(geo);trail.frustumCulled=false;return trail;
  });
  const dust=new T.InstancedMesh(new T.OctahedronGeometry(1),unlit(),gentle?16:72);
  const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({color:0x5a4561,roughness:.57,flatShading:true}),gentle?6:22);
  for(const o of [dust,rocks]){o.frustumCulled=false;root.add(o)}
  // Jagged stone seams radiate from the strike and cool in place.
  const verts=[];
  for(let i=0;i<16;i++){
    let x=0,z=0;
    for(let j=1;j<=6;j++){
      const a=i*2.4+.19*Math.sin(j*31+i),r=j*(.37+.09*(i%4));
      const u=r*Math.cos(a),v=r*Math.sin(a),w=.055-.006*j;
      const dx=w*Math.sin(a),dz=-w*Math.cos(a);
      verts.push(x-dx,0,z-dz,x+dx,0,z+dz,u+dx,0,v+dz,x-dx,0,z-dz,u+dx,0,v+dz,u-dx,0,v-dz);
      x=u;z=v;
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  const seams=mesh(geometry);
  const riftFX=riftEffect(root,gentle);
  const specials=specialEffects(root,mesh,flare,gentle);
  function update(f){
    root.visible=!!f;light.intensity=0;
    if(!f)return;
    const {name,skill,beam,t,power,charge,sweep,release}=f;
    const titan=name==='titan',rift=name==='rift';
    const {color,core}=skill;
    const caster=models[skill.caster],victim=models[1-skill.caster],scale=caster.scale.x;
    const firing=beam?smooth(t,-.04,.06)*(1-smooth(t,.94,1.14)):0;
    const impactTime=rift?f.hit:t;
    const burst=impactTime<0?0:1-smooth(impactTime,.03,.58);
    if(beam){
      eye.localToWorld(points[0].set(0,-.078,1.11));
      start.copy(points[0]);
      end.copy(victim.position);end.y=(.48+3.45*sweep)*victim.scale.x;
      end.z=.9;end.x+=1.08*victim.scale.x;
    }else{
      hands[skill.caster].forEach((hand,i)=>hand.localToWorld(points[i].set(0,-.33,.24)));
      start.copy(points[0]).lerp(points[1],.5);
      end.copy(caster.position);end.x+=2.48*scale;end.y=.13;end.z=.58;
    }
    if(name==='slam')end.set(-1.03,.12,0);
    if(name==='meteor')end.set(3.28,.15,1.04);
    if(rift){
      start.set(.04,3.08,.92);
      end.set(-4.43,.13,1.18);
    }
    riftFX(f,points);
    specials(f,end);
    light.position.copy(!beam&&impactTime>=0?end:start);light.position.z+=.5;
    light.color.setHex(color);light.intensity=(power*21+burst*34)*(gentle?.4:1);
    emitters.forEach(({core:ball,aura,circle},i)=>{
      const k=i&&beam?0:beam?power*(.28+.72*firing):power;
      const p=points[i];
      ball.position.copy(p);aura.position.copy(p);circle.position.copy(p);
      ball.scale.setScalar((beam?.42:.87)*k);
      aura.scale.setScalar((beam?4.6:5.3)*k);
      circle.scale.setScalar((beam?1:1.34)*(1.36-.59*charge+.12*Math.sin(t*8)));
      if(beam)eye.getWorldQuaternion(circle.quaternion);
      else circle.rotation.set(t*3,i+t*4,t);
      tint(ball,core,beam?firing:k*.48);tint(aura,color,k);tint(circle,core,(beam&&!i?power:k)*.82);
    });
    const distance=axis.subVectors(end,start).length();
    rays.forEach((ray,i)=>{
      const guide=i===3;
      const alpha=guide?(t<0?charge*.65:0):firing*[.96,.56,.33][i];
      tint(ray,[0xffffff,core,color,color][i],beam?alpha:0);
      if(!ray.visible)return;
      ray.position.copy(start).lerp(end,.5);ray.lookAt(end);
      const radius=guide?.023:[.072,.19,.39][i]*firing*(1+.06*Math.sin(t*41));
      ray.scale.set(radius,radius,distance);
    });
    trails.forEach((trail,i)=>{
      const swing=titan?smooth(t,-.24,-.14)*(1-smooth(t,0,.13)):0;
      tint(trail,i?color:core,(beam?firing:swing)*(gentle?.27:.9));
      if(!trail.visible)return;
      const pos=trail.geometry.attributes.position;
      for(let j=0;j<=40;j++){
        const u=j/40,a=u*13-t*13+i*Math.PI;
        const width=beam?.042:.36*(1-u);
        if(beam){
          const radius=.49*Math.sin(u*Math.PI);
          const x=start.x+axis.x*u,y=start.y+axis.y*u+radius*Math.sin(a),z=start.z+axis.z*u+radius*Math.cos(a);
          pos.setXYZ(2*j,x,y-width,z);
          pos.setXYZ(2*j+1,x,y+width,z);
        }else{
          const p=points[i],span=u*release*scale;
          const x=p.x+span*(3.6-5.2*u),y=p.y+span*(6.6-2.1*u);
          pos.setXYZ(2*j,x-width,y,p.z);
          pos.setXYZ(2*j+1,x+width,y+.7*width,p.z);
        }
      }
      pos.needsUpdate=true;
    });
    spark.position.copy(end);spark.scale.setScalar(beam?2.4:4.6);
    impact.position.copy(end);impact.scale.set(beam?4:9,beam?4:3.4,1);
    tint(spark,core,beam?firing:burst);tint(impact,color,beam?firing:burst);
    const radius=titan?4.65:name==='slam'?3.05:2.35;
    disk.position.copy(end);disk.rotation.x=-Math.PI/2;disk.scale.setScalar(radius*charge);
    tint(disk,color,!beam&&!rift&&t<0?.18*charge:0);
    rings.forEach((o,i)=>{
      const age=impactTime-i*.105;
      if(beam){
        const u=(Math.max(0,t)*1.7+i/3)%1;
        o.position.copy(start).lerp(end,u);o.lookAt(end);
        o.scale.setScalar(.26+.23*(1-u));tint(o,i?color:core,firing*.91);
      }else{
        o.position.copy(end);o.rotation.set(-Math.PI/2,0,0);
        o.scale.setScalar(impactTime<0?radius:.44+Math.max(0,age)*15);
        tint(o,i===1?color:core,rift&&impactTime<0?0:t<0?(i?0:charge):age<0?0:1-smooth(age,.14,.54));
      }
    });
    seams.position.copy(end);seams.scale.setScalar(smooth(impactTime,0,.14));
    tint(seams,color,!beam&&impactTime>=0?1-smooth(impactTime,.42,1.64):0);
    rocks.visible=!beam&&!rift&&t>=0&&t<1.25;
    if(rocks.visible){
      for(let i=0;i<rocks.count;i++){
        const a=i*2.4,r=.55+t*(1.4+i%4);
        temp.position.set(end.x+r*Math.sin(a),Math.max(.03,t*(4+i%6)-9*t*t),end.z+r*Math.cos(a));
        temp.rotation.set(i+t*7,a,t*4);
        const s=(.11+.044*(i%5))*(1-smooth(t,.58,1.25));
        temp.scale.set(s,s*.76,s*1.35);temp.updateMatrix();rocks.setMatrixAt(i,temp.matrix);
      }
      rocks.instanceMatrix.needsUpdate=true;
    }
    if(rift){dust.visible=false;return}
    tint(dust,t<0?color:core,t<0?charge:1-smooth(t,beam?1:.32,beam?1.38:.83));
    if(!dust.visible)return;
    for(let i=0;i<dust.count;i++){
      const a=i*2.4+t*(t<0?3:.36),u=(i*.618+10+t*1.82)%1;
      const r=t<0?(1-u)*2.25+.33:beam?u*1.48:t*(3+i%7);
      temp.position.copy(t<0?points[beam?0:i%2]:end);
      temp.position.x+=r*Math.cos(a);
      temp.position.y+=t<0||beam?r*Math.sin(a):t*(4+i%9)-12*t*t;
      temp.position.z+=r*Math.cos(a*3);
      temp.rotation.set(0,0,a);
      temp.scale.set(.07+.13*u,.034,.034);
      temp.updateMatrix();dust.setMatrixAt(i,temp.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
  }
  return update;
}

// Keep the larger set pieces pooled. Each effect is evaluated at the displayed
// time so interrupting a move or replaying it slowly leaves no orphan particles.
function specialEffects(root,mesh,flare,gentle){
  const temp=new T.Object3D();
  function batch(geo,material,count){
    const m=new T.InstancedMesh(geo,material,count);
    root.add(m);m.frustumCulled=false;
    return m;
  }
  function place(m,i,x,y,z,w,h,d,rx,ry,rz){
    temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz);temp.scale.set(w,h,d);
    temp.updateMatrix();m.setMatrixAt(i,temp.matrix);
  }
  const stone=new T.MeshStandardMaterial({color:0x57445a,emissive:0xb93108,metalness:.34,roughness:.6,flatShading:true});
  const slabs=batch(new T.DodecahedronGeometry(1),stone,21);
  const streaks=batch(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false,color:0xffbd43}),gentle?14:38);
  const lava=mesh(new T.IcosahedronGeometry(1,1)),heat=flare();
  const plume=Array.from({length:9},()=>flare());
  lava.material.blending=T.NormalBlending;lava.material.color.setHex(0xff9b18);
  heat.material.color.setHex(0xff4117);
  const core=new T.Vector3();
  return ({name,t},end)=>{
    const meteor=name==='meteor',slam=name==='slam';
    lava.visible=heat.visible=meteor&&t<.15;
    slabs.visible=slam&&t>0&&t<1.24||lava.visible;
    streaks.visible=slabs.visible;

    for(const flame of plume)flame.visible=lava.visible;
    if(lava.visible){
      // Forge a cracked, incandescent boulder overhead, then accelerate it
      // diagonally into the marked spot. The tail follows the approach vector.
      const u=smooth(t,-.65,0),fall=u*u;
      const size=smooth(t,-1.38,-.67)*(1-smooth(t,0,.15));
      core.set(-1.14,6.45,.98).lerp(end,fall);
      core.y+=.86*fall*size;
      plume.forEach((flame,i)=>{
        const v=(i/9+t*2.4+6)%1,span=v*(.88+u*4)*size;
        flame.position.copy(core);
        flame.position.x-=span*.59+.17*Math.sin(i*17+t*11);
        flame.position.y+=span*.81;flame.position.z+=.64;
        flame.scale.setScalar((1-v)*size*3.05);
        flame.material.color.setHex(v>.36?0xff3c05:0xff9b15);
        flame.material.opacity=.72*(1-v);
      });
      lava.position.copy(core);lava.scale.setScalar(.94*size);
      heat.position.copy(core);heat.position.z+=1.2;heat.scale.setScalar(size*5.8);
      heat.material.opacity=.58;
      stone.emissiveIntensity=.16;
      for(let i=0;i<slabs.count;i++){
        const a=i*2.4+t*3,y=(2*i+1)/slabs.count-1,r=Math.sqrt(1-y*y);
        place(slabs,i,core.x+size*r*Math.cos(a),core.y+size*y,core.z+size*r*Math.sin(a),
          .44*size,.36*size,.36*size,0,-a,i);
      }
      for(let i=0;i<streaks.count;i++){
        const v=(i*.618+10+t*2.2)%1,a=i*2.4+t*3;
        const r=size*(1-v*.72),length=v*(.52+4.5*u)*size;
        place(streaks,i,core.x-length*.59+r*Math.cos(a),core.y+length*.81+.8*r*Math.sin(a),core.z+r*Math.sin(a),
          r*.09,r*(.28+u*.61),r*.09,0,0,.61+.19*Math.sin(a));
      }
    }else if(slabs.visible){
      // A circular ridge punches up in the wake of the landing.
      const rise=smooth(t,0,.19)*(1-smooth(t,.36,1.24));
      stone.emissiveIntensity=rise*.67;
      for(let i=0;i<slabs.count;i++){
        const a=i*Math.PI*2/slabs.count,r=1.2+1.74*smooth(t,0,.3);
        const h=(.52+i%4*.23)*rise;
        place(slabs,i,end.x+r*Math.cos(a),h*.56,end.z+r*Math.sin(a),.58*rise,h,.56*rise,0,-a,-.56);
      }
      for(let i=0;i<streaks.count;i++){
        const a=i*2.4,r=1.4+t*5,h=rise*(.69+.37*(i%6))*(1-smooth(t,.11,.48));
        place(streaks,i,end.x+r*Math.cos(a),h*.67,end.z+r*Math.sin(a),.055,h,.055,0,-a,-.54);
      }
    }
    if(slabs.visible)slabs.instanceMatrix.needsUpdate=streaks.instanceMatrix.needsUpdate=true;
  };
}
