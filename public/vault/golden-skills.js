import * as T from '/vendor/three-0.170.0.module.min.js';

const ease=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp,pi=Math.PI;
export const salvoGap=.165;
export const goldenSkills={
  rocket:{title:'Rocket Fist',wind:1.03,hit:.34,end:1.86},
  barrage:{title:'Solar Barrage',wind:1.2,hit:.68,end:2.76},
  rush:{title:'Bull Rush',wind:1.06,hit:.4,end:2.1},
  judgment:{title:'Divine Judgment',wind:1.68,hit:.46,end:2.65}
};

export function goldenMoves(scene,models,make,gentle){
  const [gold,foe]=models;
  const shadow=gold.children.find(o=>o.geometry?.type==='CircleGeometry');
  const joint=n=>gold.getObjectByName(n),spine=joint('Chest').parent,head=joint('Helmet');
  const arms=[-1,1].map(s=>{
    const cap=joint('Shoulder '+s);
    return {s,cap,upper:joint('Upper arm '+s),elbow:joint('Gauntlet '+s),
      leg:joint('Leg '+s).parent,home:cap.position.clone()};
  });
  const fist=joint('Fist -1'),wrist=fist.position.clone();
  const {add,lit,std,box,ball,glow}=make;
  const amber=lit(0xff9614),sun=lit(0xfff7ad),metal=std(0xffad28,.24,.65),iron=std(0x312439,.39,.58);
  const group=parent=>{const o=new T.Group();parent.add(o);return o};
  const root=group(scene),rocket=group(root),battery=group(root),rush=group(root),judgment=group(root);
  const halo=glow(root,0xff7c0a,4),burst=glow(root,0xffcf39,5),flash=glow(root,0xfff7d0,4);
  const light=new T.PointLight(0xffaa2e,0,7);root.add(light);
  const tmp=new T.Object3D(),p=new T.Vector3(),q=new T.Vector3(),dir=new T.Vector3();
  const origin=new T.Vector3(),target=new T.Vector3(),axis=new T.Vector3(0,1,0);
  function batch(parent,geo,material,count){
    const o=new T.InstancedMesh(geo,material,count);
    o.frustumCulled=false;parent.add(o);return o;
  }
  function write(o,i){
    tmp.updateMatrix();o.setMatrixAt(i,tmp.matrix);
    if(i===o.count-1)o.instanceMatrix.needsUpdate=true;
  }
  function line(o,i,a,b,r){
    dir.subVectors(b,a);
    tmp.position.lerpVectors(a,b,.5);tmp.scale.set(r,dir.length()+.025,r);
    tmp.quaternion.setFromUnitVectors(axis,dir.normalize());write(o,i);
  }
  const spark=batch(root,new T.OctahedronGeometry(1),sun,gentle?18:54);
  const ring=new T.TorusGeometry(1,.022,5,56);
  const wave=add(root,ring,lit(0xffffb0,{transparent:true,depthWrite:false}));
  const cable=batch(rocket,new T.CylinderGeometry(1,1,1,7),sun,24);
  const coil=batch(rocket,new T.TorusGeometry(1,.174,5,24),amber,12);
  const jet=glow(rocket,0xff5824,3);
  const pods=arms.map(()=>{
    const mount=group(battery);
    add(mount,box,iron,0,0,0,1.04,.91,.87);
    add(mount,box,metal,0,.38,0,1.14,.19,.96);
    for(const dx of [-.24,.24]){
      add(mount,new T.CylinderGeometry(.22,.23,.62,10),iron,dx,.53,0);
      add(mount,new T.CylinderGeometry(.16,.16,.08,10),sun,dx,.86,0);
    }
    return mount;
  });
  const missiles=Array.from({length:6},(_,i)=>{
    const body=group(battery);
    add(body,new T.CylinderGeometry(.128,.144,.53,8),metal);
    add(body,new T.ConeGeometry(.149,.32,8),iron,0,.41);
    add(body,new T.CylinderGeometry(.158,.158,.1,8),sun,0,-.19);
    add(body,new T.ConeGeometry(.12,.69,7),amber,0,-.56,1,1,1,pi);
    const trail=batch(battery,new T.CylinderGeometry(1,1,1,6),i%2?amber:sun,13);
    return {body,trail};
  });
  const trail=batch(rush,new T.OctahedronGeometry(1),amber,32);
  const horns=arms.map(()=>{
    const horn=group(rush);
    add(horn,new T.ConeGeometry(.3,1.82,8),metal,.68,.09,0,1,1,1,-1.05);
    add(horn,new T.CylinderGeometry(.34,.36,.19,10),sun,-.09,-.26,0,1,1,1,-1.18);
    add(horn,ball,iron,-.22,-.34,0,.4,.42,.4);
    return horn;
  });
  const seal=group(judgment);
  for(const r of [1.32,1.51,2.22])add(seal,ring,r===1.51?amber:sun,0,0,0,r,r,r);
  const rays=batch(seal,new T.OctahedronGeometry(1),sun,24);
  const pillar=batch(judgment,new T.CylinderGeometry(.09,.28,1,6),sun,16);
  const ground=add(judgment,ring,amber,0,.12,0,1,1,1,-pi/2);
  const corona=glow(judgment,0xff7815,8);
  const shaft=add(judgment,new T.CylinderGeometry(1.36,2.76,11,32,1,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{strength:{value:0},clock:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform float strength,clock;
      void main(){
        float beam=pow(abs(sin(31.416*v.x+clock+v.y)),14.);
        float streak=pow(abs(sin(119.38*v.x-clock*.6)),24.);
        float fade=pow(1.-v.y,2.);
        gl_FragColor=vec4(1.,.49+.33*beam,.065+.25*streak,
          strength*fade*(.29+.7*beam+.62*streak));
      }`
  }),.88,5.5,0);
  const slab=batch(judgment,new T.DodecahedronGeometry(1),std(0x753e33,.37,.24),24);
  const path=(out,u,i)=>{
    out.lerpVectors(origin,target,u);
    out.y+=Math.sin(pi*u)*(1.52+.45*(i%3));
    out.z+=Math.sin(pi*u)*(i%2?.76:-.76);
    return out;
  };
  // Only translations and fist scale survive a normal rig update.
  function reset(){
    fist.position.copy(wrist);fist.scale.setScalar(1);
    for(const a of arms)a.cap.position.copy(a.home);
    root.visible=false;
  }
  function draw(f){
    if(!f?.skill.golden)return;
    const {name,t,charge,release,hit,skill}=f;
    root.visible=true;
    rocket.visible=name==='rocket';battery.visible=name==='barrage';
    rush.visible=name==='rush';judgment.visible=name==='judgment';
    const hold=charge*(1-ease(t,skill.end-1,skill.end-.26));
    const size=gold.scale.x;
    const returnTrip=ease(hit,.46,skill.end-skill.hit-.34);
    const travel=ease(t,0,skill.hit);
    const lastShot=f.shot;
    const since=hit;
    const pulse=since<0?0:1-ease(since,0,battery.visible?.22:.47);
    target.set(foe.position.x-foe.scale.x*1.05,foe.scale.x*2.55,1.06);
    if(rocket.visible){
      const {upper,elbow}=arms[0];
      spine.rotation.y+=hold*(-.49+.78*release);
      upper.rotation.x=lerp(upper.rotation.x,-.38-1.03*release,hold);
      elbow.rotation.x=lerp(elbow.rotation.x,-1.12+.96*release,hold);
      fist.parent.localToWorld(origin.copy(wrist));
      const flight=travel*(1-ease(hit,.24,.78));
      p.copy(origin).lerp(target,flight);p.y+=Math.sin(pi*flight)*.54;
      fist.position.copy(p);fist.parent.worldToLocal(fist.position);
      fist.scale.setScalar(1+flight*.68);
      halo.position.copy(p);jet.position.copy(p);jet.position.x-=.65;
      jet.material.opacity=flight;
      // Seat the cable inside the gauntlet even when the fist is extended.
      origin.copy(wrist);origin.y+=.38;
      fist.parent.localToWorld(origin);
      q.copy(origin);
      for(let i=0;i<cable.count;i++){
        const u=(i+1)/cable.count;
        dir.lerpVectors(origin,halo.position,u);
        dir.y-=Math.sin(pi*u)*flight*(.35+.12*Math.cos(u*16-t*15));
        p.copy(dir);line(cable,i,q,p,.082*flight);q.copy(p);
      }
      for(let i=0;i<coil.count;i++){
        const u=(i+.5)/coil.count;
        tmp.position.lerpVectors(origin,halo.position,u);tmp.position.y-=Math.sin(pi*u)*flight*.35;
        tmp.rotation.set(0,1.15,0);tmp.scale.setScalar(flight*(.26+.085*Math.sin(t*18-u*7)));
        write(coil,i);
      }
    }
    if(battery.visible){
      spine.rotation.x-=hold*.22;
      for(const [i,a] of arms.entries()){
        a.cap.position.y-=hold*.2;a.cap.position.x+=hold*a.s*.88;
        a.cap.rotation.z-=a.s*hold*1.19;
        const pod=pods[i];
        a.cap.parent.localToWorld(pod.position.copy(a.home));
        pod.position.y+=1.13*hold;
        pod.rotation.z=-.48;pod.scale.setScalar(hold*size*.91);
      }
      halo.position.copy(pods[0].position);halo.position.y+=.65;
      missiles.forEach(({body,trail},i)=>{
        const u=(t-i*salvoGap)/skill.hit;
        body.visible=u>=0&&u<=1;trail.visible=u>=0&&u<1.29;
        if(!trail.visible)return;
        origin.copy(pods[i%2].position);origin.y+=.61;origin.x+=.26;
        target.y=foe.scale.x*(1.67+(i%3)*.78);
        path(body.position,u,i);path(q,u+.012,i);
        body.scale.setScalar(1.35);body.quaternion.setFromUnitVectors(axis,q.sub(body.position).normalize());
        path(q,Math.min(1,u),i);
        for(let j=0;j<trail.count;j++){
          path(p,Math.min(1,Math.max(0,u-(j+1)*.023)),i);
          line(trail,j,q,p,.11*(1-j/13));q.copy(p);
        }
      });
      target.y=foe.scale.x*(1.67+(lastShot%3)*.78);
    }
    if(rush.visible){
      const run=travel*(1-returnTrip);
      gold.position.x+=run*(7.76-size*3.03)-charge*(1-release)*.6;
      spine.rotation.x+=hold*.56;
      head.rotation.x-=hold*.47;
      for(const [i,a] of arms.entries()){
        const stride=a.s*Math.sin(t*33)*hold;
        a.leg.rotation.x+=stride*.72;
        a.leg.position.y+=Math.max(0,stride)*.37;
        a.upper.rotation.x+=hold*(.58-.41*stride);
        head.localToWorld(horns[i].position.set(a.s*.86,.48,.84));
        horns[i].scale.setScalar(hold*size);
      }
      halo.position.copy(gold.position);halo.position.y+=1.29*size;
      for(let i=0;i<trail.count;i++){
        const u=(i*.618+12+t*2.4)%1;
        tmp.position.set(gold.position.x-u*(2.4+travel*3),.24+(i%9)*.36,(i%5)*.4-.7);
        tmp.scale.set((.4+travel*1.5)*hold*(1-u)*(1-ease(hit,0,.55)),.038,.038);
        tmp.rotation.set(0,0,0);write(trail,i);
      }
    }
    if(judgment.visible){
      const ascent=ease(t,-1.16,-.5);
      const drop=travel*travel,air=ascent*(1-drop);
      gold.position.x+=ascent*(1-returnTrip)*(2.1+drop*2.62);
      gold.position.y+=(gentle?1.26:3.46)*air;
      spine.rotation.x+=.68*drop*hold;
      spine.position.y-=.39*drop*hold;
      for(const a of arms){
        a.upper.rotation.z+=a.s*air*1.32;
        a.upper.rotation.x-=hold*(.74+.56*drop);
      }
      const power=charge*(1-ease(hit,0,.36));
      shaft.material.uniforms.strength.value=ease(hit,-.14,.06)*(1-ease(hit,.12,.88));
      shaft.material.uniforms.clock.value=t*(gentle?1:5);
      seal.position.copy(gold.position);seal.position.y+=size*2.4;seal.position.z=-1.56;
      seal.rotation.z=t*(gentle?.32:1.23);seal.scale.setScalar(power*1.43);
      for(let i=0;i<rays.count;i++){
        const a=i*pi/12;
        tmp.position.set(2.33*Math.cos(a),2.33*Math.sin(a),0);
        tmp.rotation.set(0,0,a);tmp.scale.set(i%3?.43:.99,.115,.08);write(rays,i);
      }
      halo.position.copy(seal.position);corona.position.copy(seal.position);corona.material.opacity=power*.66;
      target.set(.88,.16,.75);
      ground.position.x=target.x;ground.scale.setScalar(3.89*power);
      for(let i=0;i<pillar.count;i++){
        const a=i*pi/8,u=hit-i%3*.04,h=ease(u,0,.17)*(1-ease(u,.19,.74))*(3.1+i%5);
        tmp.position.set(.88+2.72*Math.sin(a),h/2,2.72*Math.cos(a));
        tmp.rotation.set(0,0,-.1*Math.sin(a));tmp.scale.set(.8*h/6,h,.82*h/6);write(pillar,i);
      }
      for(let i=0;i<slab.count;i++){
        const a=i*2.4,u=Math.max(0,hit),r=u*(2+i%6);
        tmp.position.set(.88+r*Math.cos(a),Math.max(0,u*(6+i%7)-11*u*u),r*Math.sin(a));
        tmp.rotation.set(a,u*6,u*9);
        tmp.scale.setScalar(hit<0?0:(.12+i%4*.067)*(1-ease(hit,.49,1.17)));write(slab,i);
      }
    }
    if(shadow)shadow.position.y=.035-gold.position.y/size;
    halo.material.opacity=charge*(1-ease(t,0,.51))*.89;
    light.position.copy(since<0?halo.position:target);light.position.z+=.9;
    light.intensity=(gentle?9:24)*(halo.material.opacity+pulse);
    flash.position.copy(target);burst.position.copy(target);
    flash.scale.set(7*pulse,1.6*pulse,1);
    flash.material.opacity=burst.material.opacity=pulse;
    wave.visible=since>=0&&since<.51;wave.position.copy(target);
    wave.rotation.set(judgment.visible?-pi/2:0,0,0);
    wave.scale.setScalar(.42+Math.max(0,since)*(judgment.visible?15:6));
    wave.material.opacity=1-ease(since,.05,.5);
    spark.visible=since>=0&&since<.69;
    if(spark.visible)for(let i=0;i<spark.count;i++){
      const a=i*2.4,r=since*(3+i%8);
      tmp.position.copy(target);
      tmp.position.x+=r*Math.cos(a);tmp.position.y+=r*Math.sin(a)-since*5*since;
      tmp.position.z+=r*Math.sin(i*7.1)*.6;
      tmp.rotation.set(0,0,a);tmp.scale.set(.26*(1-ease(since,.11,.69)),.045,.045);write(spark,i);
    }
  }
  return {reset,draw};
}
