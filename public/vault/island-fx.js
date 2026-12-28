import * as T from '/vendor/three-0.170.0.module.min.js';

// Shared geometry for the four return gates. The V points back to the bank.
export function islandEffects(scene,make){
  const {add,box,drum,lit,gold,dark,cast}=make;
  const cyan=lit(0x82fff7),blue=make.std(0x124a78,.28,.48);
  const seals=vaultMap.seals.map((p,i)=>sealDisplay(scene,make,p,i));
  const chassis=new T.Group();
  for(const [r,y,h,mat] of [[1.52,.04,.12,dark],[1.5,.11,.04,gold],[1.44,.15,.06,blue],[1.25,.19,.03,cyan],[1.17,.21,.03,dark]]){
    add(chassis,drum(r,r,h,32),mat,0,y,0);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    add(chassis,box,gold,1.38*Math.sin(a),.21,1.38*Math.cos(a),.32,.12,.21,0,a);
  }
  for(const s of [-1,1])for(const z of [-.5,0,.5]){
    add(chassis,box,cyan,s*.33,.25,z,.86,.05,.13,0,-s*.55);
  }
  cast(chassis);
  const gates=vaultMap.launchers.map(({x,z})=>{
    const pad=chassis.clone();pad.position.set(x,0,z);pad.rotation.y=Math.atan2(x,z);scene.add(pad);
    const trail=make.beam(pad,0x19faff,1.12,1.7,.25);
    const ring=add(pad,new T.TorusGeometry(1.06,.025,6,40),cyan,0,.3,0,1,1,1,Math.PI/2);
    return {pad,trail,ring};
  });
  const beacon=new T.Group();scene.add(beacon);
  make.beam(beacon,0xffac16,1.16,29,.36);
  make.beam(beacon,0xffe580,.31,32,.65);
  make.glow(beacon,0xffad27,6,0,1.4,0,.7);
  const coronet=make.crown(true);
  beacon.add(coronet);coronet.scale.setScalar(2.2);
  const halo=add(beacon,new T.TorusGeometry(2.6,.048,6,72),lit(0xffdd62),0,.06,0,1,1,1,Math.PI/2);
  const dust=new T.InstancedMesh(new T.OctahedronGeometry(.1),lit(0xffee8b),32);
  dust.frustumCulled=false;beacon.add(dust);
  const streaks=new T.InstancedMesh(box,lit(0xffdf75),4*6*4);
  scene.add(streaks);streaks.frustumCulled=false;
  const petals=new T.InstancedMesh(new T.OctahedronGeometry(.09),lit(0xffb6cd),32);
  petals.frustumCulled=false;scene.add(petals);
  const o=new T.Object3D();
  return (r,t,now,quiet,focus)=>{
    if(quiet)t=0;
    petals.visible=!quiet&&focus.z<-8&&Math.abs(focus.x)<26;
    if(petals.visible){
      for(let i=0;i<32;i++){
        const h=(i*1.71+t*.68)%4;
        o.position.set((i%2?1:-1)*(8+6*((i*.17)%1))+.54*Math.sin(i+t),4.6-h,-24+1.4*Math.sin(i*3.7+h*.4));
        o.scale.set(.95,.26,.62);o.rotation.set(i+h*2,t+i,h);
        o.updateMatrix();petals.setMatrixAt(i,o.matrix);
      }
      petals.instanceMatrix.needsUpdate=true;
    }
    for(const update of seals)update(r,t,now,focus);
    const active=r&&r.world?.claimed==null?vaultMap.jackpot(r.start,now):-1;
    beacon.visible=active>=0;
    if(beacon.visible){
      const g=vaultMap.gardens[active];
      beacon.position.set(g.x,vaultMap.floor(g),g.z);
      coronet.position.y=1.35+.15*Math.sin(t*3);
      coronet.rotation.y=t*1.7;
      halo.material.color.setHex(r.world?.contested?0xff6044:0xffdd62);
      for(let i=0;i<32;i++){
        const a=i*2.4+t,y=(t*2+i*3.25)%7;
        o.position.set(Math.sin(a)*(2-y*.2),y,Math.cos(a)*(2-y*.2));
        o.scale.set(1,1.8,1);o.rotation.set(0,a,.25);o.updateMatrix();dust.setMatrixAt(i,o.matrix);
      }
      dust.instanceMatrix.needsUpdate=true;
    }
    let n=0;
    gates.forEach(({pad,ring,trail},i)=>{
      pad.visible=!!r&&vaultMap.distance(focus,pad.position)<32;
      if(pad.visible){
        const flight=r.players.find(p=>p.returnTrip?.i===i);
        const u=quiet?.2:(flight?Math.min(1,(now-flight.returnTrip.at)/450):t%1);
        ring.position.y=.3+u*(flight?3.7:.78);
        ring.scale.setScalar(1-u*.51);
        trail.scale.y=flight?6:1.7;
      }
      if(!r)return;
      const a=Math.PI/4+i*Math.PI/2,x=Math.cos(a),z=Math.sin(a);
      if(Math.hypot(focus.x-x*31,focus.z-z*31)>28)return;
      for(let k=0;k<6;k++)for(const dir of [-1,1])for(const side of [-1,1]){
        const d=31.5+dir*((t*4+k*1.4)%8.4-4.2),l=dir*1.12+side*.26;
        o.position.set(x*d-z*l,.098,z*d+x*l);
        o.rotation.set(0,-a+dir*side*.94,0);o.scale.set(.72,.04,.11);
        o.updateMatrix();streaks.setMatrixAt(n++,o.matrix);
      }
    });
    streaks.count=n;streaks.visible=n>0;streaks.instanceMatrix.needsUpdate=true;
  };
}

// Sprites face each local camera. Repaint only on a timer/progress change.
function sealDisplay(scene,make,position,i){
  const {add,drum,gold,dark,box}=make;
  const group=new T.Group(),light=new T.MeshBasicMaterial();
  scene.add(group);group.position.set(position.x,0,position.z);
  add(group,drum(1.48,1.56,.11,12),dark,0,.044,0);
  add(group,drum(1.4,1.43,.04,12),gold,0,.112,0);
  add(group,drum(1.31,1.34,.04,12),dark,0,.138,0);
  const ring=new T.Group();group.add(ring);
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6;
    add(ring,box,light,1.19*Math.sin(a),.18,1.19*Math.cos(a),.48,.035,.085,0,a);
    if(k%3===0)add(ring,box,gold,.88*Math.sin(a),.18,.88*Math.cos(a),.24,.04,.24,0,a+.785);
  }
  for(let k=0;k<4;k++)add(ring,box,light,0,.18,0,.11,.04,k%2?1:1.48,0,k*Math.PI/4);
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=160;
  const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
  const sign=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
  // The gantry follows the bridge, while the holographic panel faces each
  // viewer independently, including runners coming back from the island.
  const heading=vaultMap.outward(i),span=vaultMap.bridge.width;
  const gate=new T.Group(),trim=new T.MeshBasicMaterial();
  group.add(gate);
  gate.position.set((vaultMap.bridge.end-1.4)*Math.cos(heading)-position.x,0,
                    (vaultMap.bridge.end-1.4)*Math.sin(heading)-position.z);
  gate.rotation.y=-heading;
  for(const side of [-1,1]){
    const z=side*span;
    add(gate,box,trim,0,3.25,z,.085,4.3,.085);
    add(gate,box,trim,0,4.54,z,.42,.42,.42,Math.PI/4);
    add(gate,box,gold,0,1.66,z,.44,.44,.44,Math.PI/4);
  }
  gate.add(sign);
  make.cast(group);
  sign.scale.set(12.4,3.875,1);
  sign.renderOrder=8;
  let last='';
  return (r,t,now,focus)=>{
    const d=vaultMap.distance(focus,position);
    group.visible=!!r&&d<53;
    if(!group.visible)return;
    ring.visible=d<26;
    const spec=vaultMap.powers[vaultMap.kind(r.tricks,i)];
    const left=Math.max(0,Math.ceil(((r.world?.sealReady?.[i]||0)-now)/1000));
    const user=r.players.find(p=>p.attune?.i===i);
    const pct=user?Math.max(0,Math.min(100,5*Math.floor((now-user.attune.at)/100))):0;
    sign.position.y=6.24+.11*Math.sin(t*2+i);
    ring.rotation.y=t*(left?0:user?1.9:.26);
    const key=spec.name+left+'-'+pct;
    if(last===key)return;
    last=key;
    trim.color.setHex(spec.color);
    light.color.setHex(left?0x475979:spec.color);
    const color='#'+spec.color.toString(16);
    ctx.clearRect(0,0,512,160);
    const bg=ctx.createLinearGradient(0,5,0,145);
    bg.addColorStop(0,color+'dc');bg.addColorStop(.13,'#142645ef');
    bg.addColorStop(.79,'#071331ee');bg.addColorStop(1,color+'ad');
    ctx.fillStyle=bg;ctx.strokeStyle=color;ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(27,6);ctx.lineTo(485,6);ctx.lineTo(505,26);ctx.lineTo(505,119);
    ctx.lineTo(483,141);ctx.lineTo(274,141);ctx.lineTo(256,157);ctx.lineTo(238,141);ctx.lineTo(29,141);
    ctx.lineTo(7,119);ctx.lineTo(7,26);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=color+'1b';
    for(let y=22;y<124;y+=5)ctx.fillRect(10,y,492,1);
    ctx.textAlign='center';ctx.font='bold 30px sans-serif';ctx.fillStyle=color;
    ctx.fillText(spec.name.toUpperCase()+'   /   '+(left?'READY IN '+left+'s':user?pct+'%':'STAND 2s'),256,51);
    ctx.font='bold 44px sans-serif';ctx.fillStyle='#ffffff';ctx.fillText(spec.effect,256,109);
    ctx.fillStyle=color;ctx.fillRect(33,126,446*(left?1-left/30:user?pct/100:1),5);
    texture.needsUpdate=true;
  };
}

const arc=new T.TorusGeometry(.68,.027,5,36);
const sparks=new T.OctahedronGeometry(.07);
const veil=new T.PlaneGeometry(3.5,3.7);
const auraPoint=new T.Object3D();

// The plane turns with the camera and sits behind opaque parts of the hero.
// Two rippling contours keep the edge bright on both sky and dark terrain.
function corona(tint){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{tint:{value:tint},phase:{value:0},kind:{value:0},charge:{value:0},flash:{value:0}},
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv*2.-1.;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=position.xy;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float phase,kind,charge,flash;
      uniform vec3 tint;
      void main(){
        float h=v.y+.67;
        if(h<0.||h>1.67*charge)discard;
        vec2 p=vec2(v.x*(1.81-.18*smoothstep(.2,.85,h)),v.y*1.52);
        float a=atan(p.y,p.x);
        float wave=sin(8.*a+phase*2.)+0.5*sin(17.*a-phase*3.);
        float edge=sin(27.*v.x+phase*2.+2.*sin(h*6.-phase*3.));
        float pulse=0.025*sin(phase*4.)+flash*.09;
        float lift=smoothstep(.35,1.32,h);
        float shape=.92+.045*wave+pulse;
        if(kind<.5)shape+=.055*sin(15.*h-phase*6.+v.x*3.);
        else if(kind<1.5)shape+=.09*pow(abs(cos(4.*a+phase*.52)),8.);
        else if(kind<2.5)shape+=.12*abs(fract(a*2.54648+.5)-.5)*2.;
        else shape+=lift*(.065+.13*edge);
        float d=length(p)-shape;
        float fire=abs(d+.04*sin(13.*h-phase*5.+a*3.));
        float body=1.-smoothstep(-.24,.24,d);
        float rim=1.-smoothstep(.0,.067,fire);
        float flare=1.-smoothstep(.0,.028,abs(d+.105+.019*wave));
        float haze=1.-smoothstep(.0,.38,abs(d));
        float opacity=(body*.66+haze*.42+rim*.48+flare*.3)*smoothstep(.0,.16,h);
        opacity*=smoothstep(0.,.24,1.67*charge-h)*(.38+.62*charge);
        vec3 c=mix(tint*tint,tint,haze*.7);
        c=mix(c,vec3(1.),.8*rim+.34*flare+.18*flash);
        gl_FragColor=vec4(c,min(1.,opacity));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(veil,material);
  mesh.position.y=1.08;
  return mesh;
}
export function showAura(actor,p,t,now,quiet,tricks){
  const charging=p?.attune;
  if(!charging&&!(p?.aura?.until>now)){
    if(actor.aura)actor.aura.visible=false;
    return;
  }
  if(!actor.aura){
    const group=actor.aura=new T.Group();
    actor.root.add(group);
    const mat=new T.MeshBasicMaterial({transparent:true,opacity:.94,depthWrite:false});
    const band=new T.Mesh(arc,mat);band.rotation.x=Math.PI/2;
    const motes=new T.InstancedMesh(sparks,mat,24);
    motes.frustumCulled=false;
    group.add(band,motes,corona(mat.color));
    actor.auraMotes=motes;
  }
  const group=actor.aura,[band,motes,glow]=group.children;
  group.visible=true;
  group.position.copy(actor.rig.position);group.position.y+=.09;
  const f=charging?Math.max(.05,Math.min(1,(now-charging.at)/2000)):1;
  const kind=charging?vaultMap.kind(tricks,charging.i):p.aura.kind;
  const flash=charging||quiet?0:Math.max(0,1-(now-p.aura.until+30000)/430);
  band.material.color.setHex(vaultMap.powers[kind].color);
  if(quiet)t=0;
  const u=glow.material.uniforms;
  u.kind.value=kind;u.phase.value=t;u.charge.value=f;u.flash.value=flash;
  band.scale.setScalar(charging?1.9-f:.99+.06*Math.sin(5*t)+flash*.52);
  const o=auraPoint;
  for(let k=0;k<motes.count;k++){
    const h=(k*.618+t*(kind===3?.73:.46))%1,a=k*2.4+t*(kind===1?2.8:1.3);
    const size=.27+.73*Math.sin(h*Math.PI),side=k%2?1:-1;
    o.position.set(side*(1.01+.18*Math.sin(a)+.13*flash),f*h*2.86,.13*Math.cos(a));
    o.rotation.set(0,a,kind===0?side*.67:kind===1?a:0);
    o.scale.setScalar(size);
    if(kind===0)o.scale.y*=2;
    if(kind===1&&k%3===0)o.scale.y*=2.6;
    if(kind===2)o.scale.y*=1.75;
    if(kind===3){o.scale.x*=.65;o.scale.y*=3.1}
    o.updateMatrix();motes.setMatrixAt(k,o.matrix);
  }
  motes.instanceMatrix.needsUpdate=true;
}
