import * as T from '/vendor/three-0.170.0.module.min.js';
import {vortex} from './rift.js';

export const obsidianSkills={
  crystal:{title:'Crystal Eruption',wind:1.16,hit:.21,end:2.04},
  gravity:{title:'Black Hole',wind:1.39,hit:.72,end:2.5},
  blink:{title:'Shadow Blink',wind:.78,hit:.53,end:1.97},
  dimension:{title:'Dimensional Rift',wind:1.72,hit:.55,end:3.01}
};
export const rainGap=.165;
const ease=T.MathUtils.smoothstep,pi=Math.PI;

// The four spells share one pool of faceted shards, luminous edges and dust.
export function obsidianMoves(scene,models,make,gentle){
  const [gold,boss]=models;
  const root=new T.Group();scene.add(root);
  const {add,lit,std,glow}=make;
  const arms=[-1,1].map(s=>boss.getObjectByName('Upper arm '+s));
  const spine=boss.getObjectByName('Chest').parent;
  const shadows=models.map(o=>o.children.find(c=>c.geometry?.type==='CircleGeometry'));
  const tmp=new T.Object3D(),color=new T.Color(),target=new T.Vector3();
  const light=new T.PointLight(0x924aff,0,9);root.add(light);
  const portal=vortex();root.add(portal);
  const flare=glow(root,0x973cff,6),hitGlow=glow(root,0x96faff,4);
  const ring=new T.TorusGeometry(1,.025,6,60);
  const rings=[0xd587ff,0x56faff,0xb448ff].map(c=>add(root,ring,lit(c,{transparent:true,depthWrite:false})));
  function pool(geo,mat,count){
    const m=new T.InstancedMesh(geo,mat,count);
    root.add(m);m.frustumCulled=false;return m;
  }
  const gem=new T.OctahedronGeometry(1);
  const shards=pool(gem,std(0xffffff,.22,.38),24);
  shards.material.emissive.setHex(0x26094d);
  const veins=pool(gem,lit(0x91ffff),24);
  const dust=pool(gem,lit(0xffffff),gentle?36:112);
  for(let i=0;i<24;i++)shards.setColorAt(i,color.setHex([0x8654ff,0x457cff,0xb37bff,0x45ffff][i%4]));
  for(let i=0;i<dust.count;i++)dust.setColorAt(i,color.setHex([0xe88cff,0x7e35f8,0x91ffff,0xf6fcff][i%4]));
  const hole=add(root,make.ball,lit(0x050119));
  const disk=add(root,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:`varying vec2 v;void main(){
      v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v; uniform float time;
    void main(){
      float r=length(v),a=atan(v.y,v.x+.0001);
      float spin=a+time+9.*r;
      float bands=pow(.5+.5*sin(7.*spin+sin(3.*a+time)),4.);
      float edge=exp(-26.*abs(.38-r));
      vec3 c=mix(vec3(.43,.06,1.),vec3(.96,.24,.7),.5+.5*cos(2.*spin));
      c=c*(.41+.63*bands)+vec3(.58,.84,1.)*edge*1.8;
      gl_FragColor=vec4(c,smoothstep(.32,.38,r)*(1.-smoothstep(.42,1.,r)));
    }`
  }));
  const slashes=[0,1,2].map(i=>add(root,new T.TorusGeometry(1,.032,6,40,pi*.87),lit(i===1?0xffffff:0x74fdff)));
  function place(m,i,x,y,z,w,h,d,angle){
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);
    tmp.rotation.set(0,i*.78,angle,'ZXY');
    tmp.updateMatrix();m.setMatrixAt(i,tmp.matrix);
  }
  function spike(i,x,y,z,w,h,angle){
    place(shards,i,x,y,z,w,h,w,angle);
    place(veins,i,x,y,z+w*.68,.065*w,h*.85,.08*w,angle);
  }
  return f=>{
    root.visible=!!f?.skill.obsidian;
    if(!root.visible)return;
    const {name,t,hit,skill,charge,shot,release}=f;
    const crystal=name==='crystal',gravity=name==='gravity',blink=name==='blink',rain=name==='dimension';
    const force=gentle?.38:1,clock=t*(gentle?.26:1);
    const hold=charge*(1-ease(t,skill.end-.99,skill.end-.31));
    const impact=hit<0?0:1-ease(hit,0,rain?.24:.49);
    const flinch=ease(hit,0,rain?.057:.12)*(1-ease(hit,rain?.07:.31,rain?.18:1.1));
    const rise=ease(hit,0,.17)*(1-ease(hit,.32,.72));
    target.set(-3.88,.18,1.36);
    shards.visible=veins.visible=crystal||rain;
    hole.visible=disk.visible=gravity;
    portal.visible=rain;
    for(const s of slashes)s.visible=blink;
    for(const r of rings)r.visible=false;
    const chest=gold.getObjectByName('Chest').parent;
    chest.rotation.x+=flinch*(blink?.48:-.32);
    gold.position.x+=force*flinch*(blink?1:-.74);
    spine.rotation.x+=hold*(release*.66-.22);
    for(const [i,arm] of arms.entries()){
      arm.rotation.x-=hold*(rain?2.13:gravity?1.15:1.51-.95*release);
      arm.rotation.z+=(i?1:-1)*hold*(rain?.94:crystal?.68:.28);
    }
    if(crystal){
      // Two concentric crowns open in opposite directions around the target.
      gold.position.y+=rise*force*1.69;
      const split=ease(hit,.38,.97);
      for(let i=0;i<24;i++){
        const outer=i>=12,a=i*pi/6+(outer?.29:0);
        const offset=(i%3)*.035;
        const k=ease(hit,offset,offset+.13)*(1-ease(hit,.48+offset,1.08+offset));
        const r=(outer?2.17:1.15)+split*(1+i%4*.38);
        const h=k*(outer?.85:1.59+.43*Math.sin(3*a))*(1-.49*Math.sin(a));
        const x=-3.88+r*Math.cos(a),z=r*Math.sin(a);
        const angle=-Math.cos(a)*(.31+split*1.65);
        spike(i,x-Math.sin(angle)*h,.08+h*(1+split),z,.51*k,h,angle);
      }
      for(const [i,r] of rings.entries()){
        r.visible=true;r.position.set(-3.88,.1+i*.04,0);r.rotation.set(-pi/2,0,0);
        r.scale.setScalar((2.86-i*.85)*charge+Math.max(0,hit)*4);
        r.material.opacity=charge*(1-ease(hit,.04,.67));
      }
    }
    if(gravity){
      const pull=ease(t,-.58,.71)*(1-ease(hit,0,.32));
      const power=ease(t,-1.04,.07)*(1-ease(hit,-.14,.1));
      target.set(-.62,2.91,1.32);
      hole.position.copy(target);disk.position.copy(target);
      disk.material.uniforms.time.value=clock*2.5;
      hole.scale.setScalar(power*1.21);disk.scale.setScalar(power*3.74);
      gold.position.x+=pull*2.32;gold.position.y+=pull*force*1.28;
      chest.rotation.z-=pull*.48;
      for(const [i,r] of rings.entries()){
        r.visible=true;r.position.copy(target);
        r.rotation.set(1.19+i*.08,.42,clock*.35+i*.48,'ZXY');
        r.scale.setScalar(hit<0?power*(2.06+i*.46):1.06+hit*(5+i));
        r.material.opacity=hit<0?power:1-ease(hit,.13,.61);
      }
    }
    if(blink){
      // Collapse into a stream of motes and reform behind Golden.
      const out=ease(t,-.23,.02),arrive=ease(t,.19,.41);
      const vanish=ease(t,.85,1.08),back=ease(t,1.21,1.48);
      const behind=t>.12&&t<1.15;
      const solid=1-out+arrive-vanish+back;
      gold.position.x+=2.74*hold;
      if(behind){
        boss.position.x=-5.18;
        boss.rotation.y=1.18;
        arms[0].rotation.x-=1.22*(1-ease(hit,.02,.42));
        spine.rotation.y+=.63-1.13*ease(hit,-.13,.12);
      }
      boss.scale.multiplyScalar(Math.max(.001,solid));
      boss.visible=solid>.01;
      target.set(-1.4,2.34*gold.scale.x,2.16);
      const sweep=ease(hit,-.12,.1)*(1-ease(hit,.12,.46));
      for(const [i,s] of slashes.entries()){
        s.position.copy(target);s.position.x+=(i-1)*.41;
        s.rotation.z=-1.09+hit*1.36;
        s.scale.set(.85*sweep,2.91*sweep,1);
      }
    }
    if(rain){
      const k=ease(t,-1.49,-.18)*(1-ease(t,1.31,1.94));
      boss.position.y+=force*1.05*hold;
      portal.position.set(-2.61,7.18,-.48);portal.rotation.z=-.08;
      portal.scale.set(8.82*k,2.36*k,1);
      portal.material.uniforms.clock.value=clock*1.62;
      portal.material.uniforms.flux.value=k;
      const lane=i=>-3.88+Math.sin(i*4.17)*1.78;
      target.set(lane(shot*3),1.12,1.35);
      for(let i=0;i<24;i++){
        const u=(t-Math.floor(i/3)*rainGap-(i%3)*.036)/skill.hit;
        const k=ease(u,0,.18)*(1-ease(u,.99,1.26));
        const fall=Math.min(1,Math.max(0,u))**2;
        const x=lane(i)+(1-fall)*1.41;
        spike(i,x,7.13-6.22*fall,1.26-(i%3)*1.12,k*.29,k*1.09,-.23);
      }
      for(const [i,r] of rings.entries()){
        const age=t-skill.hit-(shot-i)*rainGap;
        r.visible=shot>=i&&age>=0;r.position.set(lane((shot-i)*3),.13,0);
        r.rotation.set(-pi/2,0,0);r.scale.setScalar(.24+age*5);
        r.material.opacity=1-ease(age,.04,.54);
      }
    }
    for(const [i,model] of models.entries()){
      if(shadows[i])shadows[i].position.y=.035-model.position.y/model.scale.y;
    }
    if(shards.visible)shards.instanceMatrix.needsUpdate=veins.instanceMatrix.needsUpdate=true;
    hitGlow.position.copy(target);hitGlow.material.opacity=impact;
    flare.position.copy(target);flare.material.opacity=impact*.91;
    light.position.copy(target);light.position.z+=.74;light.intensity=force*(impact*29+hold*9);
    for(let i=0;i<dust.count;i++){
      const a=i*2.4+clock*2.1,u=(i*.618+12+clock*1.32)%1;
      let x=target.x,y=target.y,z=target.z;
      let h=hold*.16*(1-u);
      if(blink){
        const path=ease(t,-.19,.38)-ease(t,.85,1.43);
        x=3.88-path*9.06+Math.sin(a)*u*2;
        y=2.38+Math.cos(a)*u*2.64;z=Math.cos(a*3)*u;
        h*=1.76;
      }else if(gravity){
        const r=1.29+(1-u)*2.86+Math.max(0,hit)*7;
        x+=r*Math.cos(a);y+=r*Math.sin(a)*.52;z+=Math.cos(a*2);
        h=hold*.21*Math.sin(u*pi)*(1-ease(hit,.14,.52));
      }else{
        const r=hit<0?2.73-u:Math.max(0,hit)*(3+i%6);
        x+=r*Math.sin(a);z+=r*Math.cos(a);
        y+=hit<0?u*1.16:Math.max(0,hit*(i%9+3)-hit*hit*10);
        h*=1-ease(hit,.29,.93);
      }
      place(dust,i,x,y,z,h*.49,h,h*.49,a);
    }
    dust.instanceMatrix.needsUpdate=true;
  };
}
