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

const sparks=new T.OctahedronGeometry(.07);
const size=4.2,veil=new T.PlaneGeometry(size,size);
const auraPoint=new T.Object3D();

// Project only the current posed avatar into a small silhouette. The projection
// matches the camera-facing quad at the actor's depth, even off centre.
const maskScene=new T.Scene(),maskCamera=new T.PerspectiveCamera(),centre=new T.Vector3();
maskScene.matrixWorldAutoUpdate=false;
maskScene.overrideMaterial=new T.MeshBasicMaterial({depthTest:false,depthWrite:false,toneMapped:false,side:T.DoubleSide});
maskCamera.matrixAutoUpdate=false;
export function drawAuras(renderer,camera,actors){
  const previous=renderer.getRenderTarget();
  for(const actor of actors.values()){
    if(!actor.aura?.visible||!actor.model||!actor.root.visible)continue;
    const {glow}=actor;
    // SkinnedMesh updates its inverse bind matrix in updateMatrixWorld.
    actor.root.updateMatrixWorld(true);
    centre.setFromMatrixPosition(glow.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    const depth=-centre.z,proj=camera.projectionMatrix.elements;
    glow.visible=depth>.1&&Math.abs(centre.x)<depth/proj[0]+size/2&&Math.abs(centre.y)<depth/proj[5]+size/2;
    if(!glow.visible)continue;
    maskCamera.matrix.copy(camera.matrixWorld);maskCamera.matrixWorldNeedsUpdate=true;
    const m=maskCamera.projectionMatrix.copy(camera.projectionMatrix).elements;
    m[0]=m[5]=2*depth/size;
    m[8]=2*centre.x/size;m[9]=2*centre.y/size;
    maskCamera.projectionMatrixInverse.copy(maskCamera.projectionMatrix).invert();
    const uni=glow.material.uniforms,right=camera.matrixWorld.elements;
    uni.wind.value=actor.wind.x*right[0]+actor.wind.z*right[2];
    actor.auraMotes.rotation.y=Math.atan2(right[8],right[10]);
    // Borrow the hierarchy without reparenting it or updating the pose twice.
    maskScene.children[0]=actor.model.scene;
    try{
      renderer.setRenderTarget(actor.mask);
      renderer.render(maskScene,maskCamera);
    }finally{
      maskScene.children.length=0;
      renderer.setRenderTarget(previous);
    }
  }
}

function corona(tint,texture){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{mask:{value:texture},wind:{value:0},tint:{value:tint},phase:{value:0},kind:{value:0},charge:{value:0},flash:{value:0}},
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=position.xy;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float phase,kind,charge,flash,wind;
      uniform vec3 tint;
      uniform sampler2D mask;
      float sampleBody(vec2 uv,float level){
        return textureLod(mask,uv,level).r;
      }
      void main(){
        float rise=smoothstep(.19,.87,v.y);
        float appear=1.-smoothstep(.0,.14,v.y-.12-charge*.8);
        if(appear<.01)discard;
        vec2 uv=v;
        float s=uv.x*115.+wind*uv.y*61.;
        float wave=sin(s+2.3*sin(uv.y*15.-phase*7.+s*.21)+phase*2.);
        float spikes=.5+.5*wave;
        if(kind<.5)spikes=.5+.5*sin(uv.y*45.-phase*10.+s*.22);
        else if(kind<1.5)spikes=pow(.5+.5*sin(s*.64+phase*3.+uv.y*11.),3.);
        else if(kind<2.5)spikes=abs(fract(s*.075+phase*.24)-.5)*2.;
        float reach=(.05+.105*spikes+.05*flash)*(.45+.65*rise);
        vec2 dir=vec2(-wind*(1.15-.4*rise)+.145*wave,kind>2.5?1.26:1.);
        float core=sampleBody(uv,0.);
        float close=sampleBody(uv,1.8);
        float soft=sampleBody(uv,3.45);
        float rim=max(close*1.95,soft*1.04);
        float flame=0.;
        for(int i=1;i<=6;i++){
          float f=float(i)/6.;
          float a=sampleBody(uv-dir*reach*f,1.5+f);
          flame=max(flame,a*(1.-f*.82));
        }
        float energy=max(rim,flame);
        float alpha=(smoothstep(.04,.55,energy)+soft*.7)*appear*(1.-core);
        vec3 c=mix(tint*tint*.65,tint,smoothstep(.12,.63,energy));
        c=mix(c,vec3(1.),smoothstep(.57,.98,energy)*.96);
        gl_FragColor=vec4(c,min(.98,alpha));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(veil,material);
  mesh.visible=false;
  mesh.position.y=1.12;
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
    actor.mask=new T.WebGLRenderTarget(128,128,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    actor.wind=new T.Vector3();
    actor.glow=corona(mat.color,actor.mask.texture);
    const motes=new T.InstancedMesh(sparks,mat,24);
    motes.frustumCulled=false;
    group.add(motes,actor.glow);
    actor.auraMotes=motes;
  }
  const group=actor.aura,[motes,glow]=group.children;
  group.visible=true;
  group.position.copy(actor.rig.position);group.position.y+=.09;
  const f=charging?Math.max(.05,Math.min(1,(now-charging.at)/2000)):1;
  const kind=charging?vaultMap.kind(tricks,charging.i):p.aura.kind;
  const flash=charging||quiet?0:Math.max(0,1-(now-p.aura.until+30000)/430);
  motes.material.color.setHex(vaultMap.powers[kind].color);
  if(quiet)t=0;
  const u=glow.material.uniforms;
  u.kind.value=kind;u.phase.value=t;u.charge.value=f;u.flash.value=flash;
  actor.wind.set(quiet?0:(p.dx||0)/8,0,quiet?0:(p.dz||0)/8).clampLength(0,1);
  const o=auraPoint;
  for(let k=0;k<motes.count;k++){
    const h=(k*.618+t*(kind===3?.73:.46))%1,a=k*2.4+t*(kind===1?2.8:1.3);
    const size=.27+.73*Math.sin(h*Math.PI),side=k%2?1:-1;
    o.position.set(side*(.71+.2*Math.sin(a)+.13*flash),f*h*2.45,-.19+.13*Math.cos(a));
    o.rotation.set(0,a,kind===0?side*.67:kind===1?a:0);
    o.scale.setScalar(size*.64);
    if(kind===0)o.scale.y*=2;
    if(kind===1&&k%3===0)o.scale.y*=2.6;
    if(kind===2)o.scale.y*=1.75;
    if(kind===3){o.scale.x*=.65;o.scale.y*=3.1}
    o.updateMatrix();motes.setMatrixAt(k,o.matrix);
  }
  motes.instanceMatrix.needsUpdate=true;
}
