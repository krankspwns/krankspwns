import {silhouette} from './rig-batch.js';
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
  // Twin brass trunnions support a hollow, flared barrel. Local -Z points home.
  for(const side of [-1,1]){
    add(chassis,box,blue,side*.94,.67,0,.28,.94,.82);
    for(const [x,r,m] of [[1.07,.42,gold],[1.16,.31,dark],[1.24,.17,cyan]]){
      add(chassis,drum(r,r,.14),m,x*side,.92,0,1,1,1,0,0,Math.PI/2);
    }
  }
  const tube=new T.Group();tube.name='Return cannon';chassis.add(tube);
  const profile=[[.42,-.68],[.73,-.51],[.84,-.23],[.83,.04],[.69,.7],[.73,1.14],
    [.84,1.24],[.84,1.45],[.77,1.51],[.62,1.51],[.6,1.42],[.58,-.33]];
  add(tube,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),40),blue);
  add(tube,drum(.59,.59,.08),dark,0,-.3,0);
  for(const [y,r,w,m] of [[-.34,.78,.082,gold],[.04,.81,.065,gold],[.68,.7,.036,cyan],
    [1.17,.76,.055,gold],[1.33,.84,.055,cyan],[1.48,.78,.077,gold],[1.46,.61,.04,cyan]]){
    add(tube,new T.TorusGeometry(r,w,8,40),m,0,y,0,1,1,1,Math.PI/2);
  }
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    add(tube,box,gold,.74*Math.sin(a),.39,.74*Math.cos(a),.095,.58,.08,-.18*Math.cos(a),a,.18*Math.sin(a));
  }
  cast(chassis);
  const gates=vaultMap.launchers.map(({x,z})=>{
    const pad=chassis.clone();pad.position.set(x,0,z);pad.rotation.y=Math.atan2(x,z);scene.add(pad);
    const barrel=pad.getObjectByName('Return cannon');
    const muzzle=new T.Group();barrel.add(muzzle);muzzle.position.y=1.51;
    const trail=make.beam(muzzle,0x19faff,.6,1,.48);
    const ring=add(muzzle,new T.TorusGeometry(.6,.04,8,40),cyan,0,.3,0,1,1,1,Math.PI/2);
    return {pad,trail,ring,barrel};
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
    gates.forEach(({pad,ring,trail,barrel},i)=>{
      pad.visible=!!r&&vaultMap.distance(focus,pad.position)<32;
      if(pad.visible){
        const flight=r.players.find(p=>p.returnTrip?.i===i);
        const age=flight?now-flight.returnTrip.at:-1;
        const firing=age>=240&&age<620;
        const u=quiet?.2:firing?(age-240)/380:t%1;
        const near=Math.max(0,Math.min(1,(2.75-vaultMap.distance(focus,pad.position))/1.35));
        const load=flight?Math.min(1,age/240):0;
        barrel.rotation.x=-.68-(quiet?0:load*.2);
        barrel.position.y=.93-(firing&&!quiet?.32*Math.sin(u*Math.PI):0);
        barrel.scale.y=1-.62*near*(1-load);
        ring.position.y=u*(firing?3.7:.78);
        ring.scale.setScalar(firing?1+u:1-u*.51);
        trail.scale.y=firing?1+4*(1-u):1;
        trail.position.y=trail.scale.y*.5;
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
  scene.add(group);group.position.set(position.x,vaultMap.floor(position),position.z);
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
  const portal=add(ring,new T.TorusGeometry(1.3,.055,8,48),light,0,.21,0,1,1,1,Math.PI/2);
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
    portal.position.y=left?.21:.29+.08*Math.sin(t*3);
    const key=spec.name+left+'-'+pct;
    if(last===key)return;
    last=key;
    const state=left?0xff586a:user?0xffce55:0x49ffac;
    trim.color.setHex(state);
    light.color.setHex(left?0x475979:spec.color);
    const color='#'+state.toString(16);
    ctx.clearRect(0,0,512,160);
    const bg=ctx.createLinearGradient(0,5,0,145);
    bg.addColorStop(0,color+'dc');bg.addColorStop(.13,left?'#641934f5':user?'#65420df5':'#075044f5');
    bg.addColorStop(.79,left?'#390f24f5':user?'#362510f5':'#062e33f5');bg.addColorStop(1,color+'ad');
    ctx.fillStyle=bg;ctx.strokeStyle=color;ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(27,6);ctx.lineTo(485,6);ctx.lineTo(505,26);ctx.lineTo(505,119);
    ctx.lineTo(483,141);ctx.lineTo(274,141);ctx.lineTo(256,157);ctx.lineTo(238,141);ctx.lineTo(29,141);
    ctx.lineTo(7,119);ctx.lineTo(7,26);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=color+'1b';
    for(let y=22;y<124;y+=5)ctx.fillRect(10,y,492,1);
    ctx.textAlign='center';ctx.font='bold 30px sans-serif';ctx.fillStyle=left?'#ffbdc5':color;
    ctx.fillText(spec.name.toUpperCase()+'   /   '+(left?'RECHARGE '+left+'s':user?pct+'%':'READY · 2s'),256,51,444);
    ctx.font='bold 44px sans-serif';ctx.fillStyle='#ffffff';ctx.fillText(spec.effect,256,109);
    ctx.fillStyle=color;ctx.fillRect(33,126,446*(left?1-left/30:user?pct/100:1),5);
    texture.needsUpdate=true;
  };
}

// One instanced draw per runner. Each power has a shared mesh with baked
// facet colours, so dozens of leaves or crystals need no individual lights.
function facets(build){
  const points=[],colors=[],color=new T.Color();
  build((a,b,c,hex)=>{
    points.push(...a,...b,...c);
    color.setHex(hex);
    for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b);
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geo;
}
const leaf=facets(tri=>{
  const tip=[.22,1,.04],base=[-.14,-.83,0],mid=[0,0,.24];
  for(const s of [-1,1]){
    const a=[s*.44,-.3,0],b=[s*.48,.22,0];
    tri(base,a,mid,s<0?0x0a895c:0x67d527);
    tri(a,b,mid,s<0?0x00bc75:0xb4ff47);
    tri(b,tip,mid,s<0?0x75ec39:0xe5ff87);
  }
  tri([-.25,-1.17,.06],[-.04,0,.26],[.035,0,.26],0xfff8a0);
  tri([-.04,0,.26],[.035,0,.26],tip,0xfff8a0);
});
const star=facets(tri=>{
  const point=i=>{
    const a=i*Math.PI/5,r=i%2?.45:1;
    return [Math.sin(a)*r,Math.cos(a)*r,0];
  };
  for(let i=0;i<10;i++){
    const a=point(i),b=point(i+1);
    tri(a,b,[0,0,.19],i%2?0xffb741:0xfff497);
    tri(a.map(x=>x*.58),b.map(x=>x*.58),[0,0,.26],0xfffeef);
  }
});
const shard=facets(tri=>{
  const tip=[.09,1,0],base=[-.1,-1,0];
  const edge=i=>[.32*Math.sin(i*Math.PI/3),-.17+.1*Math.cos(i*Math.PI/3),.32*Math.cos(i*Math.PI/3)];
  for(let i=0;i<6;i++){
    const a=edge(i),b=edge(i+1);
    tri(a,b,tip,[0xffffff,0x7bffff,0x25b6ff,0x3689fe,0xa6edff,0x62eaff][i]);
    tri(a,b,base,[0x50ccff,0x2777fd,0x164cca,0x5baaff,0xf1ffff,0x208eea][i]);
  }
});
const elements=[leaf,star,shard,new T.PlaneGeometry(1,1)];
const speeds=[.48,.32,.62,.98];
const population=[15,17,17,24];

// Taper each tongue independently. The inner yellow flame moves inside
// the slower red outer flame, with tiny sparks breaking off at the tips.
function fireMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec2 v;
      varying float seed;
      void main(){
        seed=float(gl_InstanceID)*2.39996;
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      varying float seed;
      uniform float time;
      void main(){
        float y=v.y, t=time*8.+seed;
        float bend=.16*sin(8.*y-t)+.08*sin(15.*y-1.4*t);
        float x=abs(v.x-.5-bend*y);
        float width=(1.-y)*(.26+.17*sin(4.*y)+.055*sin(y*13.-t));
        float shape=1.-smoothstep(width*.64,width+.045,x);
        float heat=(1.-smoothstep(.0,width+.01,x))*(1.-y);
        vec3 c=mix(vec3(1.,.035,.003),vec3(1.,.57,.008),smoothstep(.0,.39,heat));
        c=mix(c,vec3(1.,1.,.54),smoothstep(.35,.75,heat));
        float alpha=(.27*exp(-x*7.)+.9*shape)*smoothstep(0.,.15,y)*(1.-smoothstep(.79,1.,y));
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`
  });
}

const size=4.2,veil=new T.PlaneGeometry(size,size);
const auraPoint=new T.Object3D();

// Project only the current posed avatar into a small silhouette. The projection
// matches the camera-facing quad at the actor's depth, even off centre.
const maskScene=new T.Scene(),maskCamera=new T.PerspectiveCamera(),centre=new T.Vector3();
maskScene.matrixWorldAutoUpdate=false;
maskScene.overrideMaterial=new T.MeshBasicMaterial({depthTest:false,depthWrite:false,toneMapped:false,side:T.DoubleSide});
maskCamera.matrixAutoUpdate=false;
export function drawAuras(renderer,camera,actors,ms=null,compact=false){
  const previous=renderer.getRenderTarget();
  for(const actor of actors.values()){
    if(!actor.aura?.visible||!actor.model||!actor.root.visible)continue;
    if(ms!=null&&!actor.model.scene.visible){actor.auraMotes.visible=actor.glow.visible=false;actor.maskTime=null;continue}
    const {glow}=actor;
    // SkinnedMesh updates its inverse bind matrix in updateMatrixWorld.
    // Check projection before walking the full skeleton. On reused masks
    // only the glow transform is needed until the main scene pass.
    if(compact)glow.updateWorldMatrix(true,false);
    else actor.root.updateMatrixWorld(true);
    centre.setFromMatrixPosition(glow.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    const depth=-centre.z,proj=camera.projectionMatrix.elements;
    glow.visible=depth>.1&&Math.abs(centre.x)<depth/proj[0]+size/2&&Math.abs(centre.y)<depth/proj[5]+size/2;
    actor.auraMotes.visible=glow.visible;
    if(!glow.visible){actor.maskTime=null;continue}
    maskCamera.matrix.copy(camera.matrixWorld);maskCamera.matrixWorldNeedsUpdate=true;
    const m=maskCamera.projectionMatrix.copy(camera.projectionMatrix).elements;
    m[0]=m[5]=2*depth/size;
    m[8]=2*centre.x/size;m[9]=2*centre.y/size;
    maskCamera.projectionMatrixInverse.copy(maskCamera.projectionMatrix).invert();
    const uni=glow.material.uniforms,right=camera.matrixWorld.elements;
    uni.wind.value=actor.wind.x*right[0]+actor.wind.z*right[2];
    actor.auraMotes.rotation.y=Math.atan2(right[8],right[10]);
    const fire=actor.element===3;
    actor.auraMotes.position.x=-uni.wind.value*(fire?.08:.28);
    // The mask is local to the avatar. Reuse it briefly for small distant
    // silhouettes while continuing to animate their particles and wind.
    if(ms!=null&&depth>16&&actor.maskTime!=null&&ms-actor.maskTime<32&&
       Math.abs(actor.maskYaw-actor.face)<.1&&Math.abs(actor.maskView-camera.quaternion.y)<.025)continue;
    actor.maskTime=ms;actor.maskYaw=actor.face;actor.maskView=camera.quaternion.y;
    // Borrow the hierarchy without reparenting it or updating the pose twice.
    const mask=compact?silhouette(actor.model):null;
    maskScene.children[0]=actor.model.scene;
    try{
      mask?.begin(false);
      if(compact)actor.rig.updateMatrixWorld(true);
      renderer.setRenderTarget(actor.mask);
      renderer.render(maskScene,maskCamera);
    }finally{
      mask?.end();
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
        float reach=(.024+(kind>2.5?.14:kind>1.5?.075:.025)*spikes+.05*flash)*(.45+.65*rise);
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
    actor.maskTime=null;
    return;
  }
  if(!actor.aura){
    const group=actor.aura=new T.Group();
    actor.root.add(group);
    actor.facets=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
    actor.mask=new T.WebGLRenderTarget(128,128,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    actor.wind=new T.Vector3();
    actor.glow=corona(new T.Color(),actor.mask.texture);
    const motes=new T.InstancedMesh(leaf,actor.facets,24);
    motes.frustumCulled=false;
    group.add(motes,actor.glow);
    actor.auraMotes=motes;
  }
  const group=actor.aura,[motes,glow]=group.children;
  group.visible=true;
  group.position.copy(actor.rig.position);group.position.y+=.09;
  const f=charging?Math.max(.05,Math.min(1,(now-charging.at)/2000)):1;
  const kind=charging?vaultMap.kind(tricks,charging.i):p.aura.kind;
  const flash=charging||quiet?0:Math.min(1,Math.max(0,1-(now-p.aura.until+30000)/430));
  if(actor.element!==kind){
    actor.element=kind;
    motes.geometry=elements[kind];motes.count=population[kind];
    motes.material=kind===3?(actor.fire??=fireMaterial()):actor.facets;
  }
  glow.material.uniforms.tint.value.setHex(vaultMap.powers[kind].color);
  if(quiet)t=0;
  const u=glow.material.uniforms;
  u.kind.value=kind;u.phase.value=t;u.charge.value=f;u.flash.value=flash;
  actor.wind.set(quiet?0:(p.dx||0)/8,0,quiet?0:(p.dz||0)/8).clampLength(0,1);
  if(kind===3)actor.fire.uniforms.time.value=t;
  const o=auraPoint;
  for(let k=0;k<motes.count;k++){
    const seed=k*2.39996,side=k%2?1:-1;
    const h=(k*.618+t*speeds[kind])%1;
    const life=Math.sin(Math.PI*h),a=seed+t*3.7;
    if(kind===0){
      // A widening helix. High leaves pass behind the face.
      const r=.69+.47*h,depth=Math.cos(a)*r;
      o.position.set(Math.sin(a)*r,h*2.55,h>.44?-Math.abs(depth):depth);
      o.rotation.set(.45*Math.sin(a),.74*Math.sin(a*1.6),a+1.1);
      o.scale.setScalar(.19*life);
    }else if(kind===1){
      const twinkle=.5+.5*Math.cos(t*7+seed),r=.87+.29*Math.cos(a*.64);
      o.position.set(side*r,h*2.68,-.23+.22*Math.cos(a));
      o.rotation.set(0,.25*Math.sin(a),.45*Math.sin(a)+seed);
      o.scale.setScalar(life*(k%3===0?.2:.125)*(.6+.65*twinkle));
    }else if(kind===2){
      // A spray of splinters, rising fast and tumbling as they fall away.
      const reach=.52+.78*h;
      o.position.set(side*reach,.15+1.87*Math.sin(h*2.55)+.32*Math.sin(seed),-.31+.24*Math.cos(seed));
      o.rotation.set(.25*Math.sin(a),a*1.35,-side*(.12+.72*h+.24*Math.sin(seed)));
      o.scale.setScalar((k%3===0?.36:.235)*life);
    }else{
      const ember=k%3===0;
      // Root the flame bases inside the silhouette. Tips fan out over the
      // shoulders and above the ears, while sparks break away in the wake.
      const height=ember?2.68*h:.27+1.85*h;
      const radius=ember?.54+.68*h:.38+.16*Math.sin(h*Math.PI)+.13*Math.cos(seed);
      o.position.set(side*radius,height,-.18);
      o.rotation.set(0,0,-side*(.24+.18*Math.sin(a)));
      const scale=life*(.84+.16*Math.sin(t*9+seed));
      o.scale.set((ember?.12:.66)*scale,(ember?.28:1.32)*scale,1);
    }
    o.position.y*=f;
    o.scale.multiplyScalar(f*(1+flash*.42));
    o.updateMatrix();motes.setMatrixAt(k,o.matrix);
  }
  motes.instanceMatrix.needsUpdate=true;
}

// Two narrow strips leave the sight line untouched, even on ultrawide screens.
function auraFringe(){
  const geo=new T.BufferGeometry();
  const points=[];
  for(const x of [-1,.58])points.push(x,-1,0,x+.42,-1,0,x+.42,1,0,x,1,0);
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
    uniforms:{phase:{value:0},kind:{value:0},power:{value:0}},
    vertexShader:`varying vec2 pos;
      void main(){pos=position.xy;gl_Position=vec4(pos,0.,1.);}`,
    fragmentShader:`
      varying vec2 pos;
      uniform float phase,kind,power;
      void main(){
        float edge=1.-abs(pos.x),y=.5+.5*pos.y,t=phase+step(0.,pos.x)*1.64;
        float v=y*9.-t*2.,wave=sin(v+.55*sin(2.3*v+t));
        float falloff=1.-smoothstep(.01,.42,edge);
        float rim=0.;
        vec3 base,core;
        if(kind<.5){
          base=vec3(.002,.52,.22);core=vec3(.73,1.,.23);
          float path=.12+.074*sin(v*.72)+.035*wave;
          rim=exp(-54.*abs(edge-path))+.62*exp(-92.*abs(edge-.18-.105*sin(v*.72+1.6)));
        }else if(kind<1.5){
          base=vec3(.37,.025,.86);core=vec3(1.,.58,1.);
          float arc=.09+.045*wave+.062*sin(y*16.-t*1.2);
          rim=.73*exp(-25.*abs(edge-arc))+.6*exp(-95.*abs(edge-arc-.065));
        }else if(kind<2.5){
          base=vec3(.006,.28,.94);core=vec3(.45,1.,1.);
          float cut=abs(fract(y*6.-t*.38)-.5);
          float path=.035+cut*.31;
          rim=.75*exp(-58.*abs(edge-path))+.32*step(edge,path);
        }else{
          base=vec3(.96,.039,.002);core=vec3(1.,.68,.045);
          float plume=.115+.072*wave+.043*sin(23.*y-5.*t+edge*18.);
          rim=1.-smoothstep(plume-.09,plume+.04,edge);
        }
        float energy=clamp(.85*rim+.22*(1.-smoothstep(.0,.13,edge)),0.,1.);
        gl_FragColor=vec4(mix(base,core,energy),power*falloff*(.47+.46*energy)*(.98-.42*y));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=2;
  return mesh;
}

// The owner's body is hidden in first person. Reuse the island materials
// on a single camera-space batch, leaving the central sight line clear.
export function handAura(camera){
  let motes,facets,fire,fringe;
  return (p,t,now,quiet,tricks)=>{
    if(!p?.attune&&!(p?.aura?.until>now)){
      if(motes)motes.visible=false;
      return;
    }
    if(!motes){
      facets=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
      motes=new T.InstancedMesh(leaf,facets,32);
      motes.frustumCulled=false;
      camera.add(motes);
      fringe=auraFringe();
      motes.add(fringe);
      motes.renderOrder=3;
    }
    if(quiet)t=0;
    const kind=p.attune?vaultMap.kind(tricks,p.attune.i):p.aura.kind;
    const strength=p.attune?Math.min(1,Math.max(.08,(now-p.attune.at)/2000)):1;
    motes.material=kind===3?(fire??=fireMaterial()):facets;
    if(kind===3)fire.uniforms.time.value=t;
    motes.geometry=elements[kind];motes.visible=true;
    const u=fringe.material.uniforms;
    u.kind.value=kind;u.phase.value=t;u.power.value=strength*(quiet?.62:1);
    motes.count=quiet?16:kind===3?32:26;
    const half=.32/camera.projectionMatrix.elements[5],o=auraPoint;
    for(let i=0;i<motes.count;i++){
      const side=i%2?1:-1,seed=i*2.4,h=(i*.618+t*speeds[kind]*.81)%1;
      const wave=Math.sin(seed+t*3),life=Math.sin(h*Math.PI),s=half*life*strength;
      const large=i%3===0;
      let x=.83+.14*wave,y=1.93*h-1.08;
      if(kind===3){
        // Taller flames flare inward from the corners, embers climb higher.
        x=.885+.086*wave-.14*life;
        y=(large?2.05:1.4)*h-1.02;
        o.scale.set((large?.13:.37)*s,(large?.28:.88)*s,1);
        o.rotation.set(0,0,side*(.32+.19*wave));
      }else if(kind===0){
        x=.814+.19*Math.sin(seed+h*6.28-t);
        o.rotation.set(.65*wave,.78*Math.sin(seed+t*5),seed+t*3.2);
        o.scale.setScalar(s*(large?.195:.133));
      }else if(kind===1){
        const shine=.78+.22*Math.cos(7*t+seed);
        o.rotation.set(0,.26*wave,seed+t*1.28);
        o.scale.setScalar(s*shine*(large?.158:.086));
      }else{
        x=.95-.28*life+.05*wave;
        o.rotation.set(.25*wave,seed+t*2.8,-side*(.28+.62*h));
        o.scale.setScalar(s*(large?.28:.175));
      }
      o.position.set(side*x*half*camera.aspect,half*y,-.32);
      o.updateMatrix();motes.setMatrixAt(i,o.matrix);
    }
    motes.instanceMatrix.needsUpdate=true;
  };
}
