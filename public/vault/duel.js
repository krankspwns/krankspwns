// Time in seconds from release. The same clock drives the rig, light, FX and hit reaction.
import * as T from '/vendor/three-0.170.0.module.min.js';
export const skills = {
  titan: {caster:0, wind:1.35, hit:.24, end:1.92, color:0xff9618, core:0xffef93},
  beam: {caster:1, wind:1.45, hit:.12, end:2.1, color:0xb145ff, core:0x61faff}
};
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);


export function duelFrame(name,age) {
  const skill=skills[name];
  const t=age-skill.wind, beam=name==='beam';
  const hit=t-skill.hit;
  const charge=smooth(age,.12,skill.wind-.18);
  const release=beam?smooth(t,-.08,.06):smooth(t,-.24,0);
  const hold=1-smooth(t,beam?1.06:.38,skill.end-.22);
  const recoil=smooth(hit,0,.11)*(1-smooth(hit,beam?.98:.21,skill.end-skill.hit-.18));
  const sweep=smooth(t,-.04,1.08);
  const phase=t<-.24?'Charging':t<0?'Release':hit<0?'Strike':t<(beam?1.05:.55)?'Impact':'Recovery';
  return {skill,beam,t,hit,charge,release,hold,recoil,sweep,phase,
    face:smooth(age,0,.38)*(1-smooth(t,skill.end-.58,skill.end)),
    flash:hit<0?0:1-smooth(hit,0,.24),
    power:charge*(1-smooth(t,beam?.94:0,beam?1.15:.29))};
}

// The authored arm joints have different rest angles. Blend from the idle pose
// into explicit joint angles, leaving the model's breakaway parts intact.
export function duelRig(model) {
  const joint=name=>model.getObjectByName(name);
  const head=joint('Helmet'),spine=joint('Chest').parent;
  const arms=[-1,1].map(s=>({s,upper:joint('Upper arm '+s),elbow:joint('Gauntlet '+s),hand:joint('Fist '+s)}));
  const lerp=T.MathUtils.lerp;
  return (f,attacking,gentle)=>{
    const {beam,t,charge,hold,release,recoil,sweep}=f;
    if(!attacking){
      const bounce=beam||gentle||f.hit>.54?0:Math.max(0,Math.sin(f.hit*5.8))*recoil;
      model.position.x+=(beam?-1:1)*recoil*(gentle?.24:.88);
      model.position.y+=bounce*.78;
      spine.rotation.x-=recoil*.36;
      head.rotation.x-=recoil*.18;
      for(const {s,upper} of arms)upper.rotation.z+=s*recoil*.58;
      return;
    }
    const weight=charge*hold,up=weight*(1-release),down=release*hold;
    if(beam){
      spine.rotation.x+=-.27*up+.21*down;
      head.rotation.x+=.19*up+(.18-.78*sweep)*down;
      head.rotation.y+=.28*weight;
      for(const {s,upper,elbow} of arms){
        upper.rotation.z+=s*(.48*up+.86*down);
        upper.rotation.x-=.54*up;
        elbow.rotation.x-=.39*weight;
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
  const hands=[-1,1].map(s=>models[0].getObjectByName('Fist '+s));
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
  function update(f){
    root.visible=!!f;light.intensity=0;
    if(!f)return;
    const {skill,beam,t,power,charge,sweep,release}=f;
    const {color,core}=skill;
    const caster=models[skill.caster],victim=models[1-skill.caster],scale=caster.scale.x;
    const firing=beam?smooth(t,-.04,.06)*(1-smooth(t,.94,1.14)):0;
    const burst=t<0?0:1-smooth(t,.03,.58);
    if(beam){
      eye.localToWorld(points[0].set(0,-.078,1.11));
      start.copy(points[0]);
      end.copy(victim.position);end.y=(.48+3.45*sweep)*victim.scale.x;
      end.z=.9;end.x+=1.08*victim.scale.x;
    }else{
      hands.forEach((hand,i)=>hand.localToWorld(points[i].set(0,-.33,.24)));
      start.copy(points[0]).lerp(points[1],.5);
      end.copy(caster.position);end.x+=2.48*scale;end.y=.13;end.z=.58;
    }
    light.position.copy(start);light.position.z+=.5;
    light.color.setHex(color);light.intensity=(power*21+burst*34)*(gentle?.4:1);
    emitters.forEach(({core:ball,aura,circle},i)=>{
      const k=i&&beam?0:power;
      const p=points[i];
      ball.position.copy(p);aura.position.copy(p);circle.position.copy(p);
      ball.scale.setScalar((beam?.42:.87)*k);
      aura.scale.setScalar((beam?4.6:5.3)*k);
      circle.scale.setScalar((beam?1:1.34)*(1.36-.59*charge+.12*Math.sin(t*8)));
      circle.rotation.set(t*3,i+t*4,t);
      tint(ball,core,k*(beam?.96:.48));tint(aura,color,k);tint(circle,core,k*.82);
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
      const swing=smooth(t,-.24,-.14)*(1-smooth(t,0,.13));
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
    disk.position.copy(end);disk.rotation.x=-Math.PI/2;disk.scale.setScalar(4.65*charge);
    tint(disk,color,!beam&&t<0?.18*charge:0);
    rings.forEach((o,i)=>{
      const age=t-i*.105;
      if(beam){
        const u=(Math.max(0,t)*1.7+i/3)%1;
        o.position.copy(start).lerp(end,u);o.lookAt(end);
        o.scale.setScalar(.26+.23*(1-u));tint(o,i?color:core,firing*.91);
      }else{
        o.position.copy(end);o.rotation.set(-Math.PI/2,0,0);
        o.scale.setScalar(t<0?4.65:.44+Math.max(0,age)*15);
        tint(o,i===1?color:core,t<0?(i?0:charge):age<0?0:1-smooth(age,.14,.54));
      }
    });
    seams.position.copy(end);seams.scale.setScalar(smooth(t,0,.14));
    tint(seams,0xff8422,!beam&&t>=0?1-smooth(t,.42,1.64):0);
    rocks.visible=!beam&&t>=0&&t<1.25;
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
