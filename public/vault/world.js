import {activations,itemPose} from './activation.js';
import {shieldInterior} from './shield-inside.js';
import {summonEffects,fitSuit} from './summons.js';
import {diveImpacts} from './dive-impact.js';
import {jointMatrices,weaponBatches} from './combat-work.js';
import {fieldBatches} from './field-batches.js';
import {rigBatches} from './rig-batch.js';
import {detail,prepareDetail,propBatches} from './detail.js';
import {islandEffects,showAura,drawAuras,handAura} from './island-fx.js';
import {spearMotion,throwPose,firstPersonThrow,firstPersonDive} from './spear-pose.js';
import {netLauncher,netEffects} from './nets.js';
import {explosions} from './explosion.js';
import {stride,follow,reconcile} from './motion.js';
import {strikeMotion,tossMotion,TOSSED} from './strike-pose.js';
import {swingTrail} from './armoury.js';
import {chestKick} from './treasure.js';
import {healingAreas,springLift,springRecoil} from './healing.js';
import * as T from '/vendor/three-0.170.0.module.min.js';
import {character,standAt} from '/avatars3d/studio.js';
import {limited} from '/last-train-resolution.js';
import {scenery} from './scenery.js';
import {finisher} from './finish.js';
import {warmer} from './warm.js';
import {equipment,stash,frameStats,mobileScale,framePacer} from './reuse.js';
import {guardian} from './guardian.js';
import {props} from './props.js';
import {handmaker,hammerBracer} from './hands.js';

const {gardens,jackpot,floor,crates}=vaultMap;
const {haul,down,DOWN,HP,maxHP,WEAPONS,SLIDE,cool}=vaultSimulation;
const ice=0x62ffef;
const glow=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
const phone=matchMedia('(pointer: coarse)').matches;
// Dropping detail is fast. Upgrades need several steady windows so a short
// lull between fights cannot keep reallocating the drawing buffer.
export function governor(start,change,ceiling=2){
  let tier=start,last=0,skip=30,stalls=0,steady=0,pressure=false;
  const times=[];
  function reset(){
    steady=stalls=times.length=0;
    skip=24;
  }
  function set(n){
    reset();
    pressure=false;
    if(n!==tier){tier=n;change(n)}
  }
  function lower(){
    if(tier)set(tier-1);
    else{reset();pressure=true}
  }
  return {
    get tier(){return tier},
    get pressure(){return pressure},
    set,
    frame(ms,auto,lobby=false,hold=false){
      const gap=ms-last;last=ms;
      if(!auto)return;
      stalls=gap>125?stalls+1:0;
      if(stalls>=5){lower();return}
      if(gap>400){steady=times.length=0;return}
      if(skip>0){skip--;return}
      times.push(gap);
      if(times.length<24)return;
      times.sort((a,b)=>a-b);
      const median=times[12],tail=times[19];times.length=0;
      // A steady 30 Hz lobby (including iOS Low Power Mode) is fine.
      // Reserve sub-native resolution for sustained severe stalls.
      if(!tier&&median>42){lower();return}
      if(tier&&(median>(lobby?36:20)||tail>(lobby?48:30))){lower();return}
      const fast=pressure?median<36&&tail<42:median<18.5&&tail<21;
      steady=fast?steady+1:0;
      if(steady>=5&&(pressure||tier<ceiling&&!hold))set(pressure?tier:tier+1);
    }
  };
}

// Cap both dimensions and total pixels on wide phones and tablets.
export function renderDensity(w,h,dpr,tier,lobby,pressure){
  const goal=lobby?[1.35,1.75,2.25]:[1.15,1.45,1.85];
  const width=lobby?[1280,1560,2048]:[1050,1320,1680];
  const pixels=lobby?1600000:1300000;
  return Math.min(dpr,goal[tier],width[tier]/w,Math.sqrt(pixels/(w*h)))*(pressure?.75:1);
}
export function world(canvas,layer,read,feel,benchmark=false,hd=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.08,260);
  scene.add(camera);
  const showShield=shieldInterior(camera),effects=activations(camera,scene);
  // High-DPI phones supersample instead of paying for a multisampled
  // framebuffer as well. Desktop and low-DPI screens use hardware AA.
  const renderer=new T.WebGLRenderer({canvas,antialias:!limited&&(!phone||devicePixelRatio<1.5),powerPreference:'high-performance'});
  const prebuild=benchmark?null:warmer(renderer,scene,camera);
  const finish=limited||benchmark?null:finisher(renderer,renderer.getContextAttributes().antialias?4:0);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  renderer.shadowMap.enabled=!limited;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const kit=scenery(scene,renderer,limited,phone,false,benchmark,hd),make=props(scene,kit,limited);
  const chests=[],actors=new Map(),mines=[],peels=[],medStations=[],throws=[];
  const best=limited?1:2,shadowAt=new T.Vector3(1e3,0,0);
  const level=governor(best,n=>{
    kit.setTier(n);shadowAt.x=1e3;shadow.opacity=n===2?.22:.42;canvas.dataset.quality=n;
  },best);
  const box=make.box,diamond=new T.OctahedronGeometry();
  function mesh(g,m,x,y,z,w,h,d,parent=scene){
    const o=new T.Mesh(g,m);o.scale.set(w,h,d);o.position.set(x,y,z);parent.add(o);return o;
  }
  const updateSummons=summonEffects(scene,make);
  const blasts=explosions(scene),islandFX=islandEffects(scene,make);
  const halo=glow(ice),light=glow(0xffe596),magenta=glow(0xff5a3c);
  function band(x,y,z,r,c,w=.04,parent=scene){
    const m=mesh(new T.RingGeometry(r-w,r,48),c,x,y,z,1,1,1,parent);
    m.rotation.x=-Math.PI/2;return m;
  }
  // Opposite poles sweep inward in a single draw. The outer rim stays at pickup range.
  const fluxMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:{value:0}},
    vertexShader:`varying vec2 local;
      void main(){local=position.xy/2.9;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 local;
      uniform float clock;
      void main(){
        float r=length(local);
        float phase=clock+5.*r;
        float pole=dot(normalize(local),vec2(cos(phase),sin(phase)));
        float arc=pow(abs(pole),12.)*smoothstep(.19,.62,r);
        float edge=smoothstep(.976,.988,r);
        vec3 c=mix(vec3(.96,.045,.28),vec3(.025,.88,1.),smoothstep(-.4,.4,pole));
        gl_FragColor=vec4(c+.28*edge,max(edge*.78,arc*.72));
        #include <colorspace_fragment>
      }`
  });
  // A low dome with two counter-coloured currents. Both faces are visible
  // so first-person players can see the perimeter from inside.
  const fieldGeo=new T.SphereGeometry(1,32,10,0,Math.PI*2,0,Math.PI/2);
  const fieldMat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    uniforms:fluxMaterial.uniforms,
    vertexShader:`varying vec3 local;
      void main(){local=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 local;uniform float clock;
      void main(){
        float h=local.y;
        float a=atan(local.z,local.x)+h*3.-clock*.68;
        float wave=.5+.5*cos(19.*h-clock*2.);
        float streak=pow(abs(cos(a*3.)),16.)*pow(wave,3.);
        vec3 c=mix(vec3(1.,.046,.37),vec3(.03,.82,1.),.5+.5*cos(a));
        gl_FragColor=vec4(c+.42*streak,(.032+.52*streak+.38*pow(1.-h,18.))*(1.-smoothstep(.68,1.,h)));
        #include <colorspace_fragment>
      }`
  });
  const exhaust=new T.ConeGeometry(1,1,8).rotateX(-Math.PI/2);
  const mint=glow(0x53ffd1);
  const updateHealing=healingAreas(scene,limited,kit.finery);
  // Pairs of violet transit seals behind the shrines.
  const violet=glow(0xcb8aff),blue=glow(0x5deaff);
  const stations=vaultMap.passages.map(({x,z},i)=>{
    const gate=new T.Group();scene.add(gate);
    gate.position.set(x,floor({x,z}),z);
    const paint=i===3?glow(0xffec83):violet;
    const rim=band(0,make.finery?.10:.065,0,1.42,paint,make.finery?.018:.09,gate);
    if(make.finery)gate.add(make.finery.gate(make,i===3));
    else mesh(make.drum(1.34,1.4,.08,8),i===3?make.gold:make.dark,0,.04,0,1,1,1,gate);
    const sigil=mesh(new T.RingGeometry(.65,.74,4),paint,0,.1,0,1,1,1,gate);
    sigil.rotation.x=-Math.PI/2;if(make.finery)sigil.visible=false;
    make.beam(gate,i===3?0xffba30:0xab54ff,1.4,1.8,.48);
    return {gate,rim,sigil};
  });
  const enamelBlue=make.std(0x275887,.28,.58,{normalMap:kit.M.panel.normalMap});
  const supply=new T.Group(),parcel=new T.Group();scene.add(supply);supply.add(parcel);
  const edge=band(0,.065,0,2.1,light,.13,supply);
  const capture=band(0,.08,0,1.92,mint,.08,supply);
  make.beam(supply,0xffaa29,2.06,5,.28);
  if(make.finery)parcel.add(make.finery.parcel(make,light));
  else mesh(box,enamelBlue,0,0,0,1.34,1.05,1.34,parcel);
  if(!make.finery)for(const sign of [-1,1])mesh(box,make.gold,0,sign*.39,0,1.43,.18,1.43,parcel);
  if(!make.finery)mesh(box,light,0,0,0,1.37,.08,1.37,parcel);
  const star=mesh(diamond,make.gold,0,1,0,.34,.53,.34,parcel);
  make.glow(parcel,0xffb730,2.5,0,1,0,.7);
  // A projected pool of gold light avoids adding a point light to every shader.
  const accent=mesh(new T.CircleGeometry(2.1,32),new T.MeshBasicMaterial({
    map:starGlow(),color:0xffac32,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false
  }),0,.07,0,1,1,1,supply);
  accent.rotation.x=-Math.PI/2;
  function starGlow(){
    const c=document.createElement('canvas');c.width=c.height=128;
    const g=c.getContext('2d'),fade=g.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,'white');fade.addColorStop(1,'transparent');
    g.fillStyle=fade;g.fillRect(0,0,128,128);
    return new T.CanvasTexture(c);
  }
  const core=new T.Group();scene.add(core);
  const beacon=mesh(diamond,make.std(0x9ff8ff,.05,.1,{emissive:0x2bd8f0,emissiveIntensity:1.3,flatShading:true}),0,6.5,0,.62,1.05,.62,core);
  make.glow(core,0x6ff0ff,5,0,6.5,0,.65);
  const column=make.beam(core,0x7df3ff,1.35,6.2,.22);column.rotation.x=Math.PI;
  // A ring closes in while your gold is being counted.
  const counter=band(0,.05,0,1.95,glow(0x8dfff0),.12);counter.visible=false;
  const jewels=make.gems(), practiceBank=window.vaultPractice?.bank(scene,make);
  const crown=make.crown(),royal=make.crown(true),shaft=make.beam(scene,0xffc95c,.55,16,.5);scene.add(crown,royal);
  const spare=[];
  const pods=crates.map(c=>{const o=make.crate();o.position.set(c.x,floor(c),c.z);scene.add(o);return o});
  const rigs=rigBatches(),frustum=new T.Frustum(),clip=new T.Matrix4(),bounds=new T.Sphere();
  const lightRight=new T.Vector3().crossVectors(kit.sun.up,kit.sunDir).normalize();
  const lightUp=new T.Vector3().crossVectors(kit.sunDir,lightRight),toLight=new T.Vector3();
  function renderRig(asset,root,boss,lift=0){
    if(!asset||!root.visible)return;
    bounds.center.copy(root.position);bounds.center.y+=lift+(boss?3:1);
    bounds.radius=boss?9:3.6;
    const outside=!frustum.intersectsSphere(bounds);
    // Cull in the sun's projection too. An offscreen character can still
    // cast into the visible scene when the shadow map is refreshed.
    toLight.subVectors(bounds.center,shadowAt);
    const extent=kit.sun.shadow.camera.right+bounds.radius;
    const shadows=kit.sun.castShadow&&renderer.shadowMap.needsUpdate&&
      Math.abs(toLight.dot(lightRight))<=extent&&Math.abs(toLight.dot(lightUp))<=extent;
    if(outside&&!shadows){rigs.cull(asset);return}
    rigs.begin(asset,boss,shadows);
  }
  const weapons=weaponBatches(scene);
  const batches=propBatches(scene,crates.length);
  const guards=['golden','obsidian'].map(kind=>guardian(scene,make,kind,limited));
  const motes=new T.BufferGeometry(),coords=[];
  for(let i=0;i<(limited?120:320);i++)coords.push(Math.random()*56-28,Math.random()*9-1,Math.random()*56-28);
  motes.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const stars=new T.Points(motes,new T.PointsMaterial({color:0xfff2c8,size:.055,transparent:true,opacity:.75,depthWrite:false}));scene.add(stars);
  // Wind is easier to read as streaks crossing the garden.
  const streaks=[];
  for(let i=0;i<22;i++){const m=mesh(new T.PlaneGeometry(1,.025),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false,side:T.DoubleSide}),0,0,0,1,1,1);m.visible=false;streaks.push(m)}
  const shadow=new T.MeshBasicMaterial({color:0x141a24,transparent:true,opacity:.42,depthWrite:false});
  kit.setTier(level.tier);canvas.dataset.quality=level.tier;if(level.tier===2)shadow.opacity=.22;
  // One instanced corona per charging socket. Keep these off the pooled
  // weapon itself, so returning a weapon never transfers its charge.
  const moteGeo=new T.OctahedronGeometry(1);
  const haloGeo=new T.TorusGeometry(1,.039,5,36);
  const energy=[0xffae24,0x42eaff,0xfff4bf].map(color=>new T.MeshBasicMaterial({color,toneMapped:false}));
  // A pair of tapered lightning ribbons climbs the shaft to the tip.
  const coilMaterial=glow(0x57edff);
  coilMaterial.side=T.DoubleSide;
  const coilGeo=new T.BufferGeometry(),corners=[],triangles=[];
  for(let arm=0;arm<2;arm++)for(let i=0;i<=36;i++){
    const u=i/36,a=u*8.4+arm*Math.PI+.15*Math.sin(i*2.1);
    const radius=(.24+.06*Math.sin(i*2.7))*Math.sin(u*Math.PI);
    const j=corners.length/3;
    for(const side of [-1,1]){
      const r=radius+side*.028*Math.sin(u*Math.PI);
      corners.push(r*Math.cos(a),r*Math.sin(a),1.2-u*1.47);
    }
    if(i)triangles.push(j-2,j-1,j,j,j-1,j+1);
  }
  coilGeo.setAttribute('position',new T.Float32BufferAttribute(corners,3));
  coilGeo.setIndex(triangles);
  function energize(socket,k,t,gentle,plunge=false){
    const weapon=socket.userData.gear,hammer=socket.userData.kind==='hammer';
    let fx=socket.userData.corona;
    if(fx)fx.visible=false;
    if(!weapon||!k||(!hammer&&socket.userData.kind!=='spear'))return;
    if(!fx){
      fx=socket.userData.corona=new T.Group();socket.add(fx);
      const dust=new T.InstancedMesh(moteGeo,energy[0],socket===right?54:18);
      dust.frustumCulled=false;fx.userData.dust=dust;
      fx.add(new T.Mesh(haloGeo,energy[0]),new T.Mesh(haloGeo,energy[2]),dust);
      fx.userData.pose=new T.Object3D();
    }
    fx.visible=true;
    fx.position.set(0,0,hammer?-.67:-1.34).multiply(weapon.scale).applyQuaternion(weapon.quaternion).add(weapon.position);
    fx.quaternion.copy(weapon.quaternion);
    const [outer,inner,dust]=fx.children;
    outer.material=dust.material=energy[hammer?0:1];
    const size=weapon.scale.x;
    if(!hammer&&!fx.userData.coil){
      fx.userData.coil=new T.Mesh(coilGeo,coilMaterial);
      fx.add(fx.userData.coil);
      fx.userData.star=make.glow(fx,0x37eaff,1,0,0,-.12);
      fx.userData.core=new T.Mesh(moteGeo,energy[2]);
      fx.add(fx.userData.core);
    }
    if(fx.userData.coil){
      const {coil,star,core}=fx.userData;
      coil.visible=star.visible=core.visible=!hammer;
      coil.rotation.z=gentle?0:t*9;
      coil.scale.set(size*k,size*k,size);
      const pulse=gentle?1:1+.09*Math.sin(25*t);
      star.scale.setScalar(size*(.34+.91*k)*pulse);
      star.material.opacity=.3+.45*k;
      core.position.z=-.18*size;
      core.scale.set(.12,.12,.37).multiplyScalar(k*size*pulse);
    }
    const r=(hammer?.35:.32)*size*(.55+.45*k);
    outer.scale.setScalar(r);inner.scale.setScalar(r*(.45+.39*k));
    outer.rotation.set(.44,.42,gentle?0:t*4);
    outer.position.z=hammer?0:.71*size*(1-k);
    inner.position.z=hammer?0:-.16*size;
    inner.rotation.set(-.54,.24,gentle?0:-t*5);
    dust.count=gentle?0:Math.ceil((plunge?54:18)*k);
    const pose=fx.userData.pose;
    const near=socket===right&&!hammer;
    for(let i=0;i<dust.count;i++){
      if(plunge){
        // Accelerating streaks spiral down the visible shaft and collapse
        // into the point. Keep them clear of the camera near the wrist.
        const h=(i*.618+k*(1.35+1.6*k))%1,a=i*1.73+5*h+3*k;
        const radius=(.085+.29*(1-h))*(.65+.35*k)*size;
        const spark=Math.sin(h*Math.PI)*size;
        pose.position.set(radius*Math.cos(a),radius*Math.sin(a),size*(.68-.87*h));
        pose.rotation.set(.48*Math.cos(a),.48*Math.sin(a),a);
        pose.scale.set(.017*spark,.017*spark,(i%3?.025+.062*k:.023)*spark);
        pose.updateMatrix();dust.setMatrixAt(i,pose.matrix);
        continue;
      }
      const a=i*2.4+t*3,u=1-((t*1.9+i*.618)%1);
      // Keep the first-person charge sparks ahead of the wrist.
      pose.position.set(r*Math.cos(a)*u*(near?1.2:1.8),r*Math.sin(a)*u*(near?1.2:1.8),r*u*(hammer?Math.cos(i)*1.8:near?2.2:4));
      pose.rotation.set(0,0,a);pose.scale.set(r*(.12+.24*k),r*.065,r*.08);
      pose.updateMatrix();dust.setMatrixAt(i,pose.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
  }
  const shadowGeo=new T.CircleGeometry(.5,24);
  const field=fieldBatches(scene,shadowGeo,shadow,pods,stations);
  const bubbleGeo=new T.SphereGeometry(1.15,28,20),bubbleMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{phase:{value:0}},
    vertexShader:`varying float rim;
      varying vec3 shell;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        shell=normal;
        rim=1.-clamp(dot(normalize(normalMatrix*normal),normalize(-p.xyz)),0.,1.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying float rim;
      varying vec3 shell;
      uniform float phase;
      void main(){
        vec3 ice=mix(vec3(.08,.68,1.),vec3(.72,1.,.94),smoothstep(.42,.93,rim));
        vec3 n=normalize(shell);
        float wave=sin(phase+n.y*10.+n.x*2.);
        float sheen=smoothstep(.91,1.,wave)*smoothstep(.06,.55,rim);
        vec3 opal=mix(vec3(.32,.1,.93),ice,smoothstep(-.7,.65,n.y+.3*wave));
        float glint=pow(max(0.,dot(n,normalize(vec3(-.6,.7,.4)))),32.);
        #ifdef FRACTURED
          vec3 cell=abs(fract(n*2.6+.06*sin(n.yzx*29.))-.5);
          float seam=1.-smoothstep(.006,.025,min(cell.x,min(cell.y,cell.z)));
          opal=mix(opal,vec3(1.,.46,.13),.32+seam*.55);
          sheen+=seam*1.8;
        #endif
        gl_FragColor=vec4(opal+vec3(.48,.62,.5)*sheen+glint,.04+.84*rim*rim+.18*sheen+.24*glint);
        #include <colorspace_fragment>
      }`
  });
  const cracked=bubbleMat.clone();
  cracked.defines={FRACTURED:1};cracked.uniforms=bubbleMat.uniforms;
  // Only the parsed avatar travels between seats. Labels, movement history,
  // player IDs and combat state always belong to the current seat.
  function disposeModel(model){
    model.silhouette?.dispose();
    for(const group of model.rigGroups||[])group.dispose();
    model.retired=true;detail(model,0,1);
    model.scene.traverse(m=>{
      m.geometry?.dispose();m.material?.map?.dispose();
      m.material?.emissiveMap?.dispose();m.material?.dispose();
    });
  }
  const avatars=stash(limited?2:4,disposeModel);
  function restoreJoints(a){
    for(const j of a.joints)if(j){
      j.joint.quaternion.copy(j.rest);j.joint.position.copy(j.position);
    }
    a.model.elbow?.quaternion.identity();
  }
  function retire(id,a){
    a.blade?.dispose();
    hold(a.gear,'');
    if(a.model){
      restoreJoints(a);
      a.mixer.stopAllAction();
      a.model.scene.removeFromParent();
      avatars.put(a.key,a.model);
    }
    scene.remove(a.root,a.rope);
    a.ring.geometry.dispose();a.ring.material.dispose();
    if(a.aura){
      const [motes,glow]=a.aura.children;
      a.mask.dispose();a.facets.dispose();a.fire?.dispose();motes.dispose();glow.material.dispose();
    }
    if(a.pull){scene.remove(a.pull);a.pull.geometry.dispose()}
    a.field?.removeFromParent();
    const corona=a.gear.userData.corona;
    corona?.userData.dust.dispose();
    corona?.userData.star?.material.dispose();
    if(a.quake){a.quake.root.removeFromParent();a.quake.mat.dispose();a.quake.marks.dispose();a.quake.lane.dispose()}
    a.label.remove();actors.delete(id);
  }
  function actor(p){
    const root=new T.Group(),rig=new T.Group();root.add(rig);scene.add(root);
    const contact=mesh(shadowGeo,shadow,0,.05,0,1,1,1,root);
    contact.rotation.x=-Math.PI/2;
    const ring=band(0,.07,0,.71,glow(ice),.075,root);
    const label=document.createElement('span');layer.append(label);
    const tag=document.createElement('b'),hp=document.createElement('i'),gold=document.createElement('em');
    label.append(tag,hp,gold);
    const bag=make.sack();bag.position.set(0,.78,-.42);rig.add(bag);
    const hat=make.crown(),bubble=mesh(bubbleGeo,bubbleMat,0,.95,0,1,1,1,root),pillar=make.beam(root,0xffc95c,.4,14,.45);
    hat.position.y=2.02;hat.scale.setScalar(.72);rig.add(hat);
    const rope=mesh(make.drum(.025,.025,1,6),make.gold,0,0,0,1,1,1);
    const gear=new T.Group();gear.position.set(.42,.72,.22);rig.add(gear);
    const a={gear,root,rig,ring,contact,label,tag,hp,gold,bag,hat,bubble,pillar,rope,pos:new T.Vector3(),face:0};
    actors.set(p.id,a);
    a.look=a.key=p.av+'/'+(p.acc||'');
    const cached=avatars.take(a.key);
    const ready=cached?Promise.resolve(cached):character(p.av,p.acc).catch(()=>{
      a.key='fox/';return character('fox');
    });
    a.readyAsset=ready.then(model=>{
      if(!root.parent){avatars.put(a.key,model);return}
      a.model=model;
      standAt(model,1.85);
      rig.add(model.scene);a.mixer=model.mixer;
      a.palm=model.scene.getObjectByName('HandSocket_R');
      a.joints=['Arm_R','Arm_L','Leg_R','Leg_L','Head','Torso'].map(name=>{
        const joint=model.scene.getObjectByName(name);
        return joint&&{joint,rest:joint.quaternion.clone(),position:joint.position.clone()};
      });
      model.scene.traverse(m=>{if(m.isMesh)m.castShadow=!limited});
      for(const clip of model.animations)if(['Idle','Celebrate'].includes(clip.name))a[clip.name]=model.mixer.clipAction(clip).reset().setEffectiveWeight(1).play();
      label.dataset.loaded='yes';
    }).catch(()=>{label.textContent='Model unavailable'});
    return a;
  }
  // First person hands. A pivot per arm keeps every move on a clean arc.
  const hands=new T.Group();camera.add(hands);
  const nose=new T.Group();hands.add(nose);
  const maker=handmaker(),right=maker.hand(1),left0=maker.hand(-1);
  hands.add(right,left0);
  const bracer=hammerBracer();right.arm.add(bracer);
  const showHandAura=handAura(right,left0,maker.energy);
  // The wrist can roll around a handle without swinging the whole sleeve
  // through the camera. Keep the forearm directed toward the elbow.
  const forearm=new T.Quaternion().setFromEuler(new T.Euler(.52,.64,-.12));
  const ownHat=make.crown();ownHat.scale.setScalar(.34);hands.add(ownHat);
  const guardPose=(p,now)=>p.block?smooth(0,55,now-p.block)*(1-smooth(290,395,now-p.block)):0;
  const gauntlet=make.glow(right,0xffb14a,.5,0,0,-.05,0);
  // A tapered pair of speed lines follows each glove through the extension.
  const streak=new T.BufferGeometry();
  streak.setAttribute('position',new T.Float32BufferAttribute([
    -.042,.04,0,-.035,.052,0,.03,.11,.28,
    -.027,.056,.005,-.022,.06,.005,.028,.095,.21
  ],3));
  const trails=[right,left0].map((hand,i)=>{
    const m=mesh(streak,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false}),0,0,0,i?-1:1,1,1,hand);
    m.visible=false;return m;
  });
  // Carried items are built when first seen and shown in the holder's hand.
  const bladeTrail=swingTrail(hands);
  const showNets=netEffects(scene,vaultSimulation.NET);
  const buildGear=kind=>kind==='net'?netLauncher(make.finery):make.gear(kind);
  let gearPool=equipment(buildGear,limited?10:24),loaded=false;
  make.armouryReady().then(parts=>{
    if(!parts)return;
    gearPool=equipment(buildGear,limited?10:24);
    loaded=true;
  });
  const handSize={net:.67,hammer:.67,spear:.8,bomb:.62,medkit:.66,bubble:.7,hook:.72,rocket:.75,magnet:.8};
  function hold(parent,kind,scale=1){
    if(parent.userData.kind===kind&&parent.userData.loaded===loaded)return;
    parent.userData.kind=kind;
    if(parent.userData.gear){
      if(parent.userData.loaded===loaded)gearPool.release(parent.userData.gear);
      else parent.userData.gear.removeFromParent();
    }
    parent.userData.loaded=loaded;
    const o=kind?gearPool.acquire(kind,parent===right):null;
    if(o){o.scale.setScalar(scale);parent.add(o)}
    parent.userData.gear=o;
    if(o&&parent.parent!==scene)gripGear(parent,kind,parent===right);
    parent.userData.drawn=performance.now();
  }
  // The curled first-person fingers close around a transverse axis just below
  // the knuckles. Avatar hand sockets already give us the centre of the fist.
  function gripGear(parent,kind,first){
    const gear=parent.userData.gear;
    if(!gear)return;
    if(first){
      gear.position.set(0,-.033,-.027);
      if(kind==='hammer'||kind==='spear')gear.rotation.set(0,Math.PI/2,kind==='hammer'?0:-Math.PI/2);
      else if(kind==='medkit')gear.position.y-=.155*gear.scale.x;
      else if(kind==='hook')gear.position.y+=.06;
      else if(kind==='magnet'){
        gear.position.set(0,-.035,-.026);gear.rotation.set(1.22,0,Math.PI,'ZXY');
      }else if(kind==='mine'){
        gear.position.set(0,.035,-.065);gear.rotation.x=.38;
      }else if(kind==='banana'){
        gear.position.set(.079,-.011,.002);gear.rotation.z=Math.PI;
      }else{
        gear.position.set(0,kind==='rocket'?-.061:-.052,-.038);gear.rotation.z=Math.PI;
      }
    }else if(kind==='hammer')gear.rotation.z=Math.PI/2;
    else if(kind==='medkit')gear.position.y=-.155*gear.scale.x;
    else if(kind==='hook')gear.position.y=.105;
    else if(!WEAPONS[kind])gear.position.z=-.105;
  }
  function unfold(parent,age,force,gentle){
    const gear=parent.userData.gear;
    if(!gear?.parts?.length)return;
    const open=smooth(0,260,age),action=force+Math.sin(Math.PI*open)*.32;
    for(const part of gear.parts){
      const {axis,sign}=part.userData;
      // Keep fuse and handle seated while their moving sections deploy.
      if(parent.userData.kind==='bomb')part.position.y=.009*action;
      else if(parent.userData.kind==='medkit')part.position.y=sign*.014*force;
      else if(axis==='roll')part.rotation.z=sign*(open*.65+action*1.2+
        (reduceEffects||gentle?0:.42*Math.sin(age*.002)));
      else if(axis==='fin')part.rotation.x=-.9*(1-open)+.62*action;
      else part.position[axis]=sign*((open-1)*.038+action*.055);
    }
  }
  hands.traverse(m=>{m.castShadow=false;m.receiveShadow=false;m.frustumCulled=false});
  // Springs give the hands weight: they lag, overshoot and settle.
  const spring=(k,c)=>{let x=0,v=0;return {to(goal,dt){const n=Math.min(4,Math.ceil(dt/.012));for(let i=0;i<n;i++){v+=((goal-x)*k-v*c)*dt/n;x+=v*dt/n}return x},kick(n){v+=n}}};
  const swayX=spring(150,17),swayY=spring(170,18),landing=spring(210,19),draw0=spring(120,17),tilt=spring(90,16);
  let lastYaw=0,lastPitch=0,heldKind='',kicked=0;
  const smooth=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)};
  // Contact is four simulation steps after release. Recoil stays local to the fist.
  const strikeCurve=(age,heavy)=>smooth(0,80,age)*(1-smooth(heavy?140:105,heavy?440:310,age));
  const slidePose=(p,now)=>p.slide&&p.y<=vaultSimulation.levelAt(p)+.05?smooth(0,95,now-p.slide)*(1-smooth(SLIDE-205,SLIDE,now-p.slide)):0;
  const liftItem=p=>p.usedKind==='bubble'||p.usedKind==='magnet';
  const inHand=(p,now)=>p.crown?'':now-p.used<340&&p.usedKind?
    (p.usedKind==='bubble'&&now-p.used>150?'':liftItem(p)||['rocket','hook','net'].includes(p.usedKind)?p.usedKind:
      now-p.used<85&&(p.usedKind==='medkit'||p.usedKind==='banana'||p.usedKind==='mine')?p.usedKind:''):p.item||(
    p.weapon&&p.swing>=(p.used||0)&&now-p.swing<(p.heavy===p.swing?440:310)?p.weapon:'');
  const throwRotation=new T.Quaternion();
  const usePose=(p,now)=>p.used?smooth(0,90,now-p.used)*(1-smooth(180,360,now-p.used)):0;
  // Impact: a flash and an expanding ring where a blow lands.
  // One shared set of tapered spokes per hit, oriented towards the camera.
  const cuts=[],spokes=new T.BufferGeometry();
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6+.09*Math.sin(i*3),x=Math.cos(a),y=Math.sin(a);
    const r=i%3===0?1.13:i%2?.87:.66;
    cuts.push(.32*x-.048*y,.32*y+.048*x,0,.32*x+.048*y,.32*y-.048*x,0,x*r,y*r,0);
  }
  spokes.setAttribute('position',new T.Float32BufferAttribute(cuts,3));
  const hits=Array.from({length:6},()=>{const o=new T.Group();o.visible=false;scene.add(o);
    const fan=mesh(spokes,new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,
      side:T.DoubleSide,blending:T.AdditiveBlending}),0,0,0,1,1,1,o);
    const flash=make.glow(o,0xffe2a8,1,0,0,0,1),ring=mesh(new T.RingGeometry(.82,1,40),new T.MeshBasicMaterial({color:0xfff0c8,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}),0,0,0,1,1,1,o);return {o,flash,fan,ring,at:-9,size:1}});
  // Reuse one floating damage readout per victim so a multi-hit skill
  // shows every target, even if the centre reticle reports just one hit.
  function damageReadout(root){
    const c=document.createElement('canvas');c.width=192;c.height=96;
    const ctx=c.getContext('2d'),map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;
    const tag=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
    root.add(tag);
    return {tag,paint(value,color){
      ctx.clearRect(0,0,192,96);ctx.font='900 68px sans-serif';ctx.textAlign='center';
      ctx.lineJoin='round';ctx.strokeStyle='#32172e';ctx.lineWidth=10;
      ctx.strokeText('−'+value,96,72);ctx.fillStyle=color;ctx.fillText('−'+value,96,72);
      map.needsUpdate=true;
    }};
  }
  const landings=diveImpacts(scene);
  let nextHit=0;
  function impact(x,y,z,time,size=1,tone=0xffe2a8,flat){
    const h=hits[nextHit++%hits.length];
    h.fan.material.color.setHex(tone);
    h.o.position.set(x,y,z);h.at=time;h.size=size;h.flat=flat;h.flash.material.color.setHex(tone);h.ring.material.color.setHex(tone);h.o.visible=true;
  }
  // Share geometry between windups. Only allocate a marker for an actual charge.
  const quakeEdge=new T.RingGeometry(3.92,4,64),quakeMarks=new T.RingGeometry(3.45,3.82,4,1,0,.24);
  const guideDisc=new T.CircleGeometry(4,64),bullseye=new T.RingGeometry(.42,.57,24);
  const shadowDisc=new T.MeshBasicMaterial({color:0x071635,transparent:true,opacity:.32,depthWrite:false});
  const pose=new T.Object3D(),rushFin=new T.BoxGeometry(.76,.035,.14);
  function marker(){
    const root=new T.Group(),mat=new T.MeshBasicMaterial({color:0xffbe41,transparent:true,depthWrite:false,toneMapped:false});
    const edge=new T.Mesh(quakeEdge,mat),marks=new T.InstancedMesh(quakeMarks,mat,16);
    for(let i=0;i<16;i++)marks.setMatrixAt(i,new T.Matrix4().makeRotationZ(i*Math.PI/8));
    root.rotation.x=-Math.PI/2;root.add(edge,marks);scene.add(root);
    const lane=new T.InstancedMesh(rushFin,mat,12);
    const disc=new T.Mesh(guideDisc,shadowDisc),centre=new T.Mesh(bullseye,mat);
    disc.position.z=-.025;disc.renderOrder=-1;
    root.add(lane,disc,centre);
    return {root,mat,marks,edge,lane,disc,centre};
  }
  const flying=[],seenBlast=new Set();
  // One owner-only marker. The tip of its pointer stays on the exact
  // landing coordinate as the camera moves and the floor foreshortens.
  const pin=document.createElement('canvas');pin.width=256;pin.height=192;
  const ink=pin.getContext('2d'),mapPin=new T.CanvasTexture(pin);
  mapPin.colorSpace=T.SRGBColorSpace;
  const rangePin=new T.Sprite(new T.SpriteMaterial({map:mapPin,depthTest:false,depthWrite:false,toneMapped:false}));
  rangePin.center.set(.5,0);rangePin.renderOrder=80;scene.add(rangePin);
  let previousPin='';
  function showRange(player,h){
    const d=player?.dive;
    rangePin.visible=!!d&&!d.land;
    if(!rangePin.visible)return;
    rangePin.position.set(d.x,d.y+.035,d.z);
    const depth=-q.copy(rangePin.position).applyMatrix4(camera.matrixWorldInverse).z;
    if(depth<=.08){rangePin.visible=false;return}
    const size=2*depth/camera.projectionMatrix.elements[5]*Math.max(.12,42/h);
    rangePin.scale.set(size*4/3,size,1);
    const meters=Math.round(Math.hypot(d.x-player.x,d.z-player.z));
    const key=meters+d.kind+d.limited;
    if(previousPin===key)return;
    previousPin=key;
    const accent=d.limited?'#ff7364':d.kind==='hammer'?'#ffd05b':'#54eeff';
    ink.clearRect(0,0,256,192);
    ink.beginPath();ink.roundRect(19,7,218,86,38);
    ink.fillStyle='#0a1734';ink.fill();ink.lineWidth=6;ink.strokeStyle=accent;ink.stroke();
    ink.font='bold 58px sans-serif';ink.textAlign='center';ink.fillStyle='#ffffff';
    ink.fillText(meters+' m',128,70);
    ink.beginPath();ink.moveTo(99,134);ink.lineTo(128,151);ink.lineTo(157,134);
    ink.lineTo(128,184);ink.closePath();ink.fillStyle=accent;ink.fill();
    ink.lineWidth=7;ink.strokeStyle='#0a1734';ink.stroke();
    mapPin.needsUpdate=true;
  }
  const aim=new T.Vector3(),eye=new T.Vector3(),v=new T.Vector3(),focus=new T.Vector3(),q=new T.Vector3();
  const allyTone=0x45ffcf,rivalTone=0xff5367;
  let crouch=0,graphics,last=0,phase,frame=0,bob=0,land=0,roll=0,shake=0,look=0,gait=0,fovNow=72;
  const pacer=framePacer(),stats=frameStats(),scale=mobileScale(),seen=new Set(),sparks=[];
  let reduceEffects=false;
  const warm=['bomb','spear','medkit','hammer'];
  // Compact active sparks into one draw, regardless of how many bursts overlap.
  const particles=new T.InstancedMesh(diamond,glow(0xffffff),limited?36:72);
  particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  particles.setColorAt(0,light.color);
  particles.instanceColor.setUsage(T.DynamicDrawUsage);
  particles.frustumCulled=false;
  for(let i=0;i<particles.count;i++){
    const m=new T.Object3D();
    m.visible=false;m.scale.set(.07,.11,.07);sparks.push(m);
  }
  particles.count=0;scene.add(particles);
  let nextSpark=0;
  function burst(pos,time,material,count=9,power=1){
    if(reduceEffects)count=Math.ceil(count/2);
    for(let i=0;i<count;i++){
      const m=sparks[nextSpark++%sparks.length],a=i*Math.PI*2/count+Math.random();
      m.visible=true;m.userData.color=material.color;
      m.position.copy(pos);m.position.y+=.8;
      const state=m.userData;state.time=time;state.x=Math.cos(a)*2*power;
      state.z=Math.sin(a)*2*power;state.vy=(1+Math.random()*3)*power;
    }
  }
  function carry(o,amount){
    // The sack grows quickly at first, then keeps bulging.
    const s=amount?.13+.05*Math.sqrt(amount/25):0;
    o.visible=amount>0;if(!s)return s;
    o.scale.setScalar(s);o.coins.visible=amount>=60;return s;
  }
  // Three restores its own context. Keep the lobby cover until a fresh frame lands.
  let lost=false;
  canvas.addEventListener('webglcontextlost',()=>{
    lost=true;
    delete canvas.dataset.ready;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;
    shadowAt.set(1e3,0,0);
  });
  let prior=0;
  function pulse(hz){return Math.floor(last*hz/1000)!==Math.floor(prior*hz/1000)}
  function draw(ms){
    if(!benchmark){
      requestAnimationFrame(draw);
      if(lost||canvas.hidden||document.hidden||innerHeight>=innerWidth||!pacer.due(ms))return;
    }else renderer.info.reset();
    const {room:r,now,preview,view,peer,confirmed}=read();
    landings.begin();
    let hitPulse=0,slamDip=0;
    const run=r?.phase==='run', people=r?.players||[preview],left=run?r.end-now:vaultMap.LENGTH;
    const fast=run,phase5=!benchmark||view.optimize;
    kit.maps.set(true);
    const w=benchmark?view.width||960:canvas.clientWidth,h=benchmark?w/2:canvas.clientHeight,dt=Math.min(.06,(ms-last)/1000),t=ms/1000;prior=last;last=ms;
    const sampled=stats.sample(ms);
    const auto=view.graphics==='auto'&&run;
    pacer.tune(auto,sampled,stats);
    if(sampled&&auto)finish?.judge(pacer.target<pacer.native||stats.p95>Math.max(1700/pacer.target,20));

    if(sampled){
      canvas.dataset.fps=stats.fps;
      canvas.dataset.frameP50=stats.p50.toFixed(1);
      canvas.dataset.frameP95=stats.p95.toFixed(1);
    }
    reduceEffects=!benchmark&&(view.graphics==='performance'||(view.graphics!=='ultra'&&stats.slow));
    // Adaptive load shedding can thin ambient particles, but never suppress
    // an attack telegraph or the weapon's arc on a slow frame.
    const lowCombat=view.gentle||view.graphics==='performance';
    fluxMaterial.uniforms.clock.value=view.gentle||reduceEffects?0:t*4;
    bubbleMat.uniforms.phase.value=view.gentle||reduceEffects?0:t*2.6;
    if(view.graphics!==graphics||run!==(phase==='run')){
      graphics=view.graphics;
      level.set(graphics==='performance'?0:graphics==='ultra'?2:graphics==='balanced'||(run&&phone)?1:best);
    }
    // On fast displays, spare time in a match goes to frames instead of a heavier look.
    level.frame(ms,graphics==='auto',!run,run&&pacer.native>60);
    const budget=scale(phone&&auto&&!level.pressure,sampled,stats);
    const density=benchmark?1:renderDensity(w,h,devicePixelRatio,level.tier,!run,level.pressure)*budget;
    if(canvas.width!==Math.floor(w*density)||canvas.height!==Math.floor(h*density))renderer.setSize(w*density,h*density,false);
    const pads=run?r.world?.pads:null;
    const padHeights=kit.jumpPads(pads,people,now,view.gentle);
    const stepMs=run&&r.world?.hz===60?17:vaultSimulation.STEP;
    const player=run&&people.find(p=>p.id===r.meId);
    // Let the blast clear before returning to first person inside the plume.
    const rocketCam=run&&(player.returnTrip||player.rocketUntil>now||player.rocketCrash>now-680);
    const playing=run&&!player.out,first=playing&&!view.chase&&!player.returnTrip&&!player.robot,out=playing&&down(player,now);
    camera.aspect=w/h;
    seen.clear();
    for(const p of people)if(!p.departed)seen.add(p.id);
    for(const [id,a] of actors)if(!seen.has(id))retire(id,a);
    for(const [i,p] of people.entries()){
      if(p.departed)continue;
      const own=p.id===r?.meId;
      const previous=actors.get(p.id);
      if(previous&&!run&&previous.look!==p.av+'/'+(p.acc||''))retire(p.id,previous);
      const a=actors.get(p.id)||actor(p);
      const {root,rig,label,ring}=a;
      // Always local-relative, including when Coral is the home team.
      const team=run&&r.team&&player,ally=team&&p.side===player.side;
      const relation=team&&!own?(ally?'ally':'rival'):'';
      if(a.relation!==relation){
        a.relation=relation;
        if(relation)label.dataset.team=relation;
        else delete label.dataset.team;
        ring.scale.setScalar(relation==='ally'?1.22:1);
      }
      const color=team?(ally?allyTone:rivalTone):run&&p.boost>now?0xfff4a9:own?ice:0xffcc69;
      if(a.tone!==color){
        a.tone=color;
        ring.material.color.setHex(color);
        label.style.setProperty('--tone','#'+color.toString(16).padStart(6,'0'));
      }
      const title=run&&r.world?.wanted===p.id?'⚑ 60 · ':run&&r.team&&p.hp===0&&player.side===p.side?'✚ ':'';
      const text=title+p.name+(run&&p.out?' ✓':'');
      if(a.tag.textContent!==text)a.tag.textContent=text;
      const carried=run?haul(p):0;
      if(a.carried!==carried){a.carried=carried;a.gold.textContent=carried+' G'}
      const flat=run&&down(p,now);
      const health=p.hull??p.hp,limit=p.hull!=null?vaultSimulation.ROBOT_HP:maxHP(p);
      const status=run&&!p.out?(flat?'ko':health<=.3*limit?'low':'ok'):null;
      if(a.status!==status||a.health!==health||a.limit!==limit){
        a.limit=limit;
        a.status=status;a.health=health;
        a.hp.textContent=flat?'KO':Math.ceil(health??HP)+(a.limit>HP?'/'+a.limit:'')+(p.hull!=null?' Hull':' HP');
        if(status)label.dataset.hp=status;else delete label.dataset.hp;
        label.style.setProperty('--hp',(health??HP)/a.limit*100+'%');
      }
      root.visible=!(run&&p.out)&&!(first&&own);
      const surfing=run&&!flat&&p.rocketUntil>now;
      hold(a.gear,run&&!flat&&!surfing&&!p.robot?inHand(p,now):'',1.25);
      const hide=!r||!root.visible||(playing&&own);
      if(label.hidden!==hide)label.hidden=hide;
      const count=Math.min(4,people.length),lane=Math.floor(i/4);
      const tx=run?p.x:((i%4)-(Math.min(count,people.length-lane*4)-1)/2)*1.69;
      const tz=run?p.z:1.2-lane*1.72;
      const dx=p.dx||0,dz=p.dz||0;
      // Render between fixed physics ticks. Retain the visual offset only
      // across server corrections, never across a respawn.
      const fraction=run?Math.min(stepMs,Math.max(0,now-r.tick))/1000:0;
      const x=tx+dx*fraction,z=tz+dz*fraction;
      a.height=p.y+(p.vy||0)*fraction;
      if(!a.ready||phase!==r?.phase||a.up!==p.up||Math.hypot(root.position.x-x,root.position.z-z)>5){
        root.position.set(x,0,z);a.ready=true;a.base=null;
      }else if(run&&own){
        reconcile(a,root.position,x,z,dx,dz,Math.min(now,r.tick+stepMs),confirmed);
      }else if(!(run&&peer&&peer(p.id,root.position,a))){
        root.position.lerp(v.set(x,0,z),1-Math.exp(-dt*14));
      }
      a.up=p.up;
      const recoil=run&&!view.gentle&&springRecoil(p,now);
      if(recoil)root.position.set(recoil.x,0,recoil.z);
      a.frameAt=run?Math.min(now,r.tick+stepMs):now;
      const ground=run?vaultSimulation.levelAt(p):0;
      root.position.y=ground+(run?Math.max(0,springLift(root.position)-p.y):0);
      stride(a,p,p.y-ground,dt,now,run&&!flat,view.gentle);
      if(run&&p.dive?.kind==='hammer')a.dropAt=p.dive.land??p.dive.release+380;
      const diveHit=run&&p.slam&&Math.abs(p.slam.at-a.dropAt)<100&&now>=p.slam.at&&now-p.slam.at<650;
      if(a.touchdown&&!diveHit&&!view.gentle&&!reduceEffects){
        burst(root.position,t,halo,6,.55);
        impact(x,ground+.075,z,t,.7+a.weight*.5,0xffe4a8,true);
      }
      const event=Math.max(p.pick||0,p.hit||0,p.banked||0);
      if(run&&p.boost>now&&p.boost!==a.boost)burst(root.position,t,halo);
      a.boost=p.boost;
      if(run&&event&&event!==a.event&&now-event<700)burst(root.position,t,p.hit===event?magenta:p.pick===event?light:halo,p.banked===event?24:p.hit===event?16:9,p.banked===event?1.7:1.2);
      if(run&&p.hit>(a.struck||0)&&now-p.hit<300){
        const source=people.find(v=>v.id===p.by);
        const weapon=source&&Math.abs(p.hit-source.swing)<180?source.weapon:null;
        const robot=source?.robot;
        if(p.taken>0&&source?.id===r.meId&&!own){
          a.damage??=damageReadout(root);
          a.damage.paint(p.taken,robot==='astral'?'#ffd3ff':robot?'#bcff74':'#ffdf84');
          a.damage.at=p.hit;
        }
        if(robot){
          impact(x,p.y+.1,z,t,2.4,robot==='astral'?0xe075ff:0x79ff82,true);
          burst(root.position,t,robot==='astral'?violet:mint,18,1.9);
        }
        const tone=robot==='astral'?0xee87ff:robot?0x81ff70:weapon==='hammer'?0xffa429:weapon==='spear'||p.taken===50?0x66edff:0xffe2a8;
        impact(root.position.x+.35*Math.sin(p.from||0),p.y+1.05,root.position.z+.35*Math.cos(p.from||0),t,.9+(p.taken||0)/30,tone);
      }
      if(a.damage){
        const {tag,at}=a.damage,f=(now-at)/720;
        tag.visible=run&&f>=0&&f<1;
        if(tag.visible){
          tag.position.set(0,(p.robot?3.6:2.35)+(view.gentle?.45:1.12*Math.sqrt(f)),0);
          const pop=view.gentle?1:1+.36*Math.sin(Math.PI*Math.min(1,f*4));
          tag.scale.set(1.75*pop,.875*pop,1);
          tag.material.opacity=1-smooth(.55,1,f);
        }
      }
      a.struck=p.hit||0;a.event=event;
      const blow=run&&p.swing&&!flat&&!p.robot?strikeMotion(now-p.swing,p.heavy===p.swing):null;
      // The arm waits for the hips, but the body faces the target from the first frame.
      const jab=blow?Math.max(blow.arm,now-p.swing<40?.001:0):run&&p.swing&&!flat?strikeCurve(now-p.swing,p.heavy===p.swing):0;
      const slide=run&&!flat?slidePose(p,now):0,use=run&&!flat?usePose(p,now):0;
      if(run&&p.used&&p.used!==a.used){
        a.used=p.used;
        if(now-p.used<350&&liftItem(p))impact(x,p.y+.15,z,t,1.55,p.usedKind==='bubble'?ice:0xffbf46,true);
      }
      if(run&&p.magnet>now){
        const pull=a.pull ||= band(0,.09,0,2.9,fluxMaterial,2.38);
        pull.visible=true;pull.position.set(x,ground+.09,z);
        const radius=r.world.chargedGear?vaultSimulation.MAGNET_RADIUS:2.9;
        const size=radius*(view.gentle?1:smooth(0,260,now-p.magnet+7000)*smooth(0,240,p.magnet-now));
        pull.scale.setScalar(size/2.9);
        const field=a.field ||= mesh(fieldGeo,fieldMat,x,ground,z,1,1,1);
        field.visible=true;field.position.set(x,ground+.07,z);field.scale.set(size,size*.41,size);

      }else if(a.pull){a.pull.visible=false;a.field.visible=false}
      // Pool mounted rockets with carried ones. The mount has its own
      // pivot so the avatar can lean without moving the motor off course.
      if(surfing&&!a.board){
        const board=a.board=new T.Group();root.add(board);
        a.mount=new T.Group();board.add(a.mount);
        a.burner=new T.Group();board.add(a.burner);
        mesh(exhaust,blue,0,0,.96,.32,.32,2,a.burner);
        mesh(exhaust,light,0,0,.47,.36,.36,1.05,a.burner);
        make.glow(a.burner,0x6fffff,1.9,0,0,.1);
      }
      if(a.board){
        a.board.visible=surfing;
        hold(a.mount,surfing?'rocket':'',6);
      }
      if(surfing){
        const age=now-p.launch;
        const size=smooth(0,180,age)*smooth(0,160,p.rocketUntil-now);
        // Centre the 0.26 m fuselage under both boots, nose facing forward.
        const motor=a.mount.userData.gear;
        motor.position.set(0,-.12,.72);motor.rotation.set(0,0,0);
        unfold(a.mount,age,.35,view.gentle);
        a.board.position.y=p.y-ground-.43*size-.42*Math.sin(Math.PI*smooth(0,340,age));
        a.board.rotation.set(0,p.angle+Math.PI,0);
        a.board.scale.setScalar(Math.max(.001,size));
        a.burner.position.z=1.41;
        a.burner.scale.z=view.gentle?1:1+.13*Math.sin(t*38);
        if(!view.gentle&&!reduceEffects&&!(a.jet>t)){
          burst(q.set(x-Math.sin(p.angle)*2,p.y-.45,z-Math.cos(p.angle)*2),t,frame%2?blue:light,3,.48);
          a.jet=t+.055;
        }
      }
      if(run&&!view.gentle&&!reduceEffects&&p.bounce>now-900&&p.vy>4&&!(a.padTrail>t)){
        burst(q.set(root.position.x,a.height+.08,root.position.z),t,blue,3,.55);
        a.padTrail=t+.065;
      }
      if(run&&(slide||p.wall)&&!(a.trail>t)){
        burst(q.set(x-dx*.055,p.wall?p.y:ground+.065,z-dz*.055),t,p.wall?blue:light,2,slide?.48:1);
        a.trail=t+.08;
      }
      const block=run?guardPose(p,now):0,upper=p.upper&&p.upper===p.swing?jab:0;
      const flash=Math.max(p.parry||0,p.finish||0,p.warp||0,p.revived||0,p.cache||0,p.double||0);
      if(run&&flash&&flash!==a.flash&&now-flash<320){
        const tone=flash===p.warp?violet:flash===p.finish||flash===p.cache?light:mint;
        impact(x,p.y+.14,z,t,1.8,tone.color.getHex(),true);
        burst(root.position,t,tone,12,1.45);
      }
      a.flash=flash;
      const hit=run&&p.hit?Math.max(0,1-(now-p.hit)/420):0;
      const moving=run&&Math.hypot(dx,dz)>.1;
      const cast=run&&!flat?spearMotion(p,now,vaultSimulation.CHARGE_MS):null;
      const dir=run?(jab&&Number.isFinite(p.swingAngle)?p.swingAngle:moving&&!use&&!cast?Math.atan2(dx,dz):p.angle):.28*Math.sin(t*.7+i);
      a.face+=Math.atan2(Math.sin(dir-a.face),Math.cos(dir-a.face))*(1-Math.exp(-dt*(jab?42:19)));
      const sweep=run&&!flat&&p.swing?follow(now-p.swing,p.heavy===p.swing):0;
      const charging=run&&!flat&&p.charge;
      const releasing=run&&!flat&&p.weapon==='hammer'&&p.swing&&p.swing===p.heavy;
      const windup=p.rushAt?1:charging?smooth(0,vaultSimulation.chargeTime(p,r.world),now-p.charge):
        releasing?1-smooth(0,80,now-p.swing):0;
      const side=p.hand===-1?-1:1,swung=blow&&p.weapon==='hammer';
      // The hips lead, and the chest carries the rest of the turn a moment later.
      const pelvis=!blow?0:swung?.6*blow.hips:side*(p.weapon==='spear'?.16:.2)*blow.hips;
      const chest=!blow?0:swung?.52*blow.chest:side*(.3*blow.chest-.2*blow.load);
      const twist=blow?pelvis+chest:p.weapon==='hammer'?sweep*1.05:p.weapon==='spear'?jab*.32:side*.28*jab;
      rig.rotation.set(.22*jab-.67*hit-.38*upper,a.face+(blow&&a.joints?.[5]?pelvis:twist),.38*hit+(p.wall?.42*p.wallSide:0),'YXZ');
      if(p.returnTrip){
        rig.rotation.set(.59,p.angle,0,'YXZ');
        if(!view.gentle&&pulse(30))burst(q.set(x,p.y+.33,z),t,halo,3,.5);
      }
      if(p.returned&&a.landedGate!==p.returned&&now-p.returned<350){
        a.landedGate=p.returned;impact(x,.12,z,t,2.4,ice,true);
      }
      if(p.goldRush&&a.goldRush!==p.goldRush&&now-p.goldRush<450){
        a.goldRush=p.goldRush;
        impact(x,p.y+.1,z,t,4,0xffbb32,true);
        if(!view.gentle)burst(q.set(x,p.y+.55,z),t,light,24,1.6);
      }
      if(surfing){rig.rotation.y=p.angle;rig.rotation.x=.19}
      const slip=run&&p.slip?Math.max(0,1-(now-p.slip)/780):0;
      if(slip)rig.rotation.x=-1.35*Math.sin(slip*Math.PI);
      // Knocked out: flat on the back, then up again.
      if(flat){const age=now-p.ko;rig.rotation.set(-1.45*Math.min(1,age/260,(DOWN-age)/340),a.face,0,'YXZ')}
      // Lean back into a slide, forward into a sprint.
      if(slide){rig.rotation.x=-.94*slide;rig.rotation.z+=slide*.23}
      else if(run&&!flat&&!jab)rig.rotation.x+=.13*Math.min(1,(p.run||0)/1000);
      if(run&&!flat){
        rig.rotation.x+=.22*a.squash-.12*a.drive-.11*windup;
        rig.rotation.z-=.14*a.turn*(1-slide);
      }
      if(p.dive){
        rig.rotation.y=p.angle;
        rig.rotation.x=p.dive.land?.87:p.dive.kind==='spear'?.2*windup:-.29*windup;
        if(!(first&&own)&&!view.gentle&&!reduceEffects&&pulse(30)){
          const core=p.dive.kind==='spear'?blue:light;
          burst(q.set(x,p.y+1,z),t,core,p.dive.land?6:2,p.dive.land?.88:.45);
        }
      }
      if(p.rushAt){
        rig.rotation.x=.57;
        rig.rotation.y=p.rushAngle;
        if(!view.gentle&&!reduceEffects&&(!a.rushDust||now-a.rushDust>48)){
          a.rushDust=now;
          burst(q.set(x,ground+.18,z),t,light,6,.7);
        }
      }
      const compress=.13*a.squash+.11*slide;
      rig.scale.set(1+compress*.43,1-compress,1+compress*.43);
      const grip=p.hand===1?jab:0,lift=liftItem(p)?use:0;
      const held=a.gear.userData.kind,hammer=held==='hammer';
      unfold(a.gear,ms-a.gear.userData.drawn,Math.max(grip,use),view.gentle);
      a.gear.rotation.set(hammer?-1.24+1.52*grip:held==='medkit'?0:-.38+.38*grip,Math.PI-twist*1.5,.42*lift,hammer?'ZXY':'XYZ');
      a.gear.position.set(-.42+.27*lift,.72+.38*lift+.26*grip,.22+.5*grip+.35*lift);
      energize(a.gear,first&&own?0:windup,t,view.gentle);
      const braced=hammer||held==='spear';
      rig.rotation.y-=windup*(braced?.14:.52);
      if(hammer){
        a.gear.rotation.x+=.38*(sweep-grip)-.83*windup;
        rig.rotation.z-=.14*windup;
      }
      if(held==='net')a.gear.rotation.x=-.06+.26*use;
      if(cast){
        rig.rotation.y+=.14*windup-.39*cast.turn+.27*cast.reach;
        rig.rotation.x+=.09*cast.reach;
        rig.rotation.z+=.14*cast.draw-.13*cast.finish;
      }
      if(held==='spear'&&cast){
        a.gear.rotation.set(.38-.35*cast.lift-.21*cast.reach+.37*cast.draw,a.face+Math.PI,0,'YXZ');
        a.gear.quaternion.premultiply(throwRotation.copy(rig.quaternion).invert());
      }else if(held==='spear'){
        a.gear.rotation.x+=.33*grip+.29*windup;
        a.gear.rotation.y+=.18*windup;
      }
      const load=carry(a.bag,run?p.bag:0);a.bag.position.set(0,.62+load*.5,-.3-load);
      a.hat.visible=run?!!p.crown:r?.phase==='results'&&p.score>0&&p.score===Math.max(...people.map(q=>q.score));a.hat.rotation.y=t;a.pillar.visible=run&&a.hat.visible&&!own;
      const shielded=p.shield>now;
      const broken=p.popped&&now-p.popped>=0&&now-p.popped<145;
      a.bubble.material=broken||shielded&&p.shieldHits===1?cracked:bubbleMat;
      a.bubble.visible=!!(run&&!flat&&(shielded||p.safe>now&&!(p.assembleUntil>now)||broken));
      if(run&&p.shieldHit&&p.shieldHit!==a.shieldHit&&now-p.shieldHit<420){
        const popped=p.shieldHit===p.popped;
        impact(x,p.y+.95,z,t,popped?2.75:1.35,popped?0x83faff:0xffd879);
        if(!view.gentle){
          burst(q.set(x,p.y+.14,z),t,halo,popped?30:8,popped?2:.74);
          if(popped)impact(x,p.y+.1,z,t,2.3,0x89ddff,true);
        }
      }
      a.shieldHit=p.shieldHit;
      if(a.quake)a.quake.root.visible=false;
      if(run&&r.world.expedition&&(p.dive||hammer&&(charging||p.rushAt))&&!flat&&!p.crown){
        const {root:zone,mat,marks,lane,edge,disc,centre}=a.quake ||= marker();
        const angle=p.rushAt?p.rushAngle:own?Math.PI-view.yaw:p.angle;
        zone.visible=true;
        lane.visible=!p.dive&&!!r.world.impactGear;
        edge.visible=marks.visible=!lane.visible;
        disc.visible=centre.visible=!!p.dive;
        if(p.dive){
          zone.position.set(p.dive.x,p.dive.y+.13,p.dive.z);
          zone.rotation.set(-Math.PI/2,0,0);
        }else if(lane.visible){
          zone.position.set(x,ground+.1,z);
          zone.rotation.set(-Math.PI/2,angle,0,'YXZ');
          lane.count=0;
          for(let i=0;i<6;i++){
            const dist=p.rushAt?-i*.8:1+i*1.35+(view.gentle?0:t*3%1);
            if(!vaultMap.inside({x:x+dist*Math.sin(angle),z:z+dist*Math.cos(angle)},.6))break;
            for(const side of [-1,1]){
              pose.position.set(side*(p.rushAt?.73:.32),-dist,0);
              pose.rotation.set(0,0,side*(p.rushAt?1.5:.58));
              pose.scale.set(p.rushAt?1:.85+.15*windup,1,1);
              pose.updateMatrix();lane.setMatrixAt(lane.count++,pose.matrix);
            }
          }
          lane.instanceMatrix.needsUpdate=true;lane.frustumCulled=false;
        }else zone.position.set(x+1.45*Math.sin(angle),ground+.13,z+1.45*Math.cos(angle));
        mat.color.setHex(p.dive?.limited?0xff6248:p.dive?.kind==='spear'?0x44ebff:windup>=1?0xffef99:0xffa633);
        mat.opacity=.32+.52*windup;
        marks.scale.setScalar(.25+.75*windup);marks.rotation.z=view.gentle?0:t*1.8;
      }
      if(p.pinned&&p.pinned!==a.pinAt){
        a.pinAt=p.pinned;
        if(now-p.pinned<300){impact(x,p.y+1,z,t,1.7,0x59ebff);burst(root.position,t,blue,10)}
      }
      if(diveHit&&!view.gentle){
        const age=now-p.slam.at;
        landings.draw(p.slam.x,ground,p.slam.z,age,false,reduceEffects);
        if(own){
          hitPulse=1-smooth(0,245,age);
          slamDip=1-smooth(70,380,age);
        }
      }
      if(run&&p.weapon==='hammer'&&p.heavy===p.swing&&p.swing&&now-p.swing>=80&&now-p.swing<330&&a.slamAt!==p.swing){
        a.slamAt=p.swing;
        const slam=p.slam?.at===p.swing?p.slam:null;
        const mx=slam?.x??x+1.45*Math.sin(p.swingAngle),mz=slam?.z??z+1.45*Math.cos(p.swingAngle);
        impact(mx,ground+.09,mz,t,r.world.expedition?4:2.3,0xffac32,true);
        if(r.world.expedition&&!view.gentle){
          impact(mx,ground+.16,mz,t,3.25,0xffed94,true);
          if(!reduceEffects)for(let i=0;i<10;i++){
            const angle=i*Math.PI/5;
            burst(q.set(mx+2.75*Math.sin(angle),ground-.55,mz+2.75*Math.cos(angle)),t,light,3,.9);
          }
        }
        impact(mx,ground+.45,mz,t,1.55,0xffe385);
        if(!view.gentle)burst(q.set(mx,ground-.48,mz),t,light,18,1.4);
      }
      if(a.bubble.visible){
        const inflate=smooth(0,310,now-p.shield+vaultSimulation.SHIELD_MS);
        const hit=view.gentle?0:1-smooth(0,240,now-(p.shieldHit||0));
        a.bubble.scale.setScalar(broken?1+(view.gentle?0:.48*smooth(0,145,now-p.popped)):shielded?.35+.65*inflate+.015*Math.sin(t*3)-.17*hit:.95);
      }
      a.rope.visible=!!(run&&p.hook&&root.visible);
      if(a.rope.visible){q.set(p.hook.x,p.hook.y??floor(p.hook)+.2,p.hook.z);v.copy(root.position);v.y=1.2+p.y;a.rope.position.copy(v).lerp(q,.5);a.rope.scale.y=v.distanceTo(q);a.rope.quaternion.setFromUnitVectors(camera.up,q.sub(v).normalize())}
      // Keep the hips above the shadow as the body reclines around its foot pivot.
      const forward=jab*.4+slide*.32;
      rig.position.set(Math.sin(a.face)*forward,run?Math.max(0,a.height-ground)+.09*slide:0,Math.cos(a.face)*forward);
      if(recoil){
        rig.position.y+=recoil.lift;
        rig.rotation.x+=recoil.lean*(p.springPush.x*Math.sin(a.face)+p.springPush.z*Math.cos(a.face));
        rig.rotation.z-=recoil.lean*(p.springPush.x*Math.cos(a.face)-p.springPush.z*Math.sin(a.face));
      }
      // Place visible feet on the loading cap until the ballistic arc
      // clears it. Keep the first-person camera on its normal trajectory.
      if(padHeights&&root.visible&&!flat&&rig.position.y<2.1){
        for(const [j,pad] of pads.entries()){
          const d=vaultMap.distance(root.position,pad);
          if(d<1.46)rig.position.y=Math.max(rig.position.y,padHeights[j]*(1-smooth(.65,1.46,d)));
        }
      }
      a.suited=run&&!!p.robot;
      if(a.suited){
        // The exosuit supplies strike and gait motion. Keep the underlying
        // avatar planted inside its torso even during lunges and knockback.
        rig.position.set(0,Math.max(0,a.height-root.position.y),0);
        rig.scale.setScalar(1);
        fitSuit(rig,p,now);
      }
      showAura(a,run&&!flat&&root.visible?p:null,t,now,view.gentle,r?.tricks);
      const action=run&&!flat&&(jab||sweep||cast||windup||use||hit||p.rushAt);
      if(action)a.fullUntil=now+350;
      a.fullPose=run&&now<a.fullUntil;
      if(a.mixer&&root.visible){
        restoreJoints(a);
        const walk=flat||p.robot?0:a.pace*(1-slide)*(1-.65*jab),win=r?.phase==='results';
        a.model.walk(dt,walk,true);
        if(a.Idle)a.Idle.weight=win?0:1-walk;
        if(a.Celebrate)a.Celebrate.weight=win?1:0;
        // Only thin distant base clips. Aim, reactions and weapon poses still
        // run each frame, and skipped time is carried into the next sample.
        const hz=fast&&!own&&!a.fullPose?(a.rigOffscreen?10:root.position.distanceToSquared(eye)>400?30:0):0;
        a.clipTime=(a.clipTime||0)+dt;
        if(!hz||!a.sampledPose||Math.floor(ms*hz/1000+i*.37)!==Math.floor(prior*hz/1000+i*.37)){
          a.mixer.update(a.clipTime);a.clipTime=0;a.sampledPose=true;
          for(const j of a.joints)if(j){j.rest.copy(j.joint.quaternion);j.position.copy(j.joint.position)}
        }
        if(!a.suited){
          const [rightArm,leftArm,rightLeg,leftLeg,head]=a.joints;
          if(run&&!flat){
            const cheer=1-smooth(0,740,now-Math.max(p.koed||0,p.banked||0,p.opened||0));
            const recoil=hit*hit,falling=Math.max(0,-a.drive),rising=Math.max(0,a.drive);
            const flight=surfing?0:a.flight*(1-slide),apex=flight*(1-Math.min(1,Math.abs(a.drive)));
            const torso=a.joints[5],planted=!a.airborne&&!slide&&!surfing?1-Math.min(1,a.pace*2.5):0;
            const toss=TOSSED.has(p.usedKind)?tossMotion(now-p.used):null;
            if(blow){
              torso?.joint.rotateY(chest);
              torso?.joint.rotateX(swung?.1*blow.chest:.03*blow.chest-.07*blow.load);
              // Step into it when standing still. Running legs keep their stride.
              const step=planted*blow.hips,lead=side>0?leftLeg:rightLeg,rear=side>0?rightLeg:leftLeg;
              if(lead){lead.joint.position.z+=.075*step;lead.joint.rotateX(-.32*step)}
              if(rear){rear.joint.position.z-=.05*step;rear.joint.rotateX(.26*step)}
              const reach=(swung?.12:.07)*step;
              rig.position.y-=.035*step;rig.position.x+=reach*Math.sin(a.face);rig.position.z+=reach*Math.cos(a.face);
              // The free hand comes up to cover the chin.
              if(!braced&&!held)(side>0?leftArm:rightArm)?.joint.rotateX(-1.15*blow.guard);
              if(!braced&&!held)(side>0?rightArm:leftArm)?.joint.rotateX(.42*blow.load);
            }else if(hammer&&windup){
              torso?.joint.rotateY(-.34*windup);torso?.joint.rotateX(-.13*windup);
            }
            if(toss&&!cast){
              torso?.joint.rotateY(.3*toss.chest-.26*toss.back);
              torso?.joint.rotateX(.17*toss.chest-.08*toss.back);
              head?.joint.rotateY(.2*toss.back-.22*toss.chest);
              rightArm?.joint.rotateX(.75*toss.back-.5*toss.send+.3*toss.flick);
              leftArm?.joint.rotateX(-.6*toss.back+.55*toss.chest);
              if(leftLeg){leftLeg.joint.position.z+=.05*planted*toss.chest;leftLeg.joint.rotateX(-.22*planted*toss.chest)}
            }
            if(surfing){
              rightArm?.joint.rotateZ(-1.08);leftArm?.joint.rotateZ(1.08);
              rightLeg?.joint.rotateX(-.32);leftLeg?.joint.rotateX(.32);
              head?.joint.rotateX(-.16);
            }
            head?.joint.rotateX(.46*slide-.28*recoil+.22*a.squash-.15*cheer+.14*windup);
            head?.joint.rotateZ(-.25*recoil-.13*cheer+.08*a.turn);
            head?.joint.rotateY(blow&&torso?-.3*pelvis-.85*chest:-.54*twist);
            // Legs trail on the way up, tuck at the top and reach for the floor on the way down.
            rightLeg?.joint.rotateX(.34*flight*rising-.86*apex-.5*flight*falling+.38*a.squash);
            leftLeg?.joint.rotateX(.5*flight*rising+.3*apex-.28*flight*falling-.36*a.squash);
            if(!jab&&!use&&!block){
              rightArm?.joint.rotateZ(-.47*recoil-(held?.24:.46)*falling-(held?0:.5)*rising-(braced?.64:.28)*windup);
              leftArm?.joint.rotateZ(.57*recoil+.46*falling+.5*rising+1.38*cheer);
              rightArm?.joint.rotateX((hammer?-.16:held==='spear'?-.22:.89)*windup+.46*a.drive);
              leftArm?.joint.rotateX(-.73*windup-.38*a.drive-.62*cheer);
            }
          }
          rightArm?.joint.rotateX((held&&!flat?-.48:0)+.55*slide-1.7*grip-1.28*use-1.96*block-.74*upper);
          if(hammer)rightArm?.joint.rotateZ(-.34*(1-grip));
          if(held==='medkit'&&!flat)rightArm?.joint.rotateX(-.48*(1-use));
          leftArm?.joint.rotateX(-.38*slide-1.7*(jab-grip)-.85*lift-1.96*block-.74*upper);
          const airtime=now-p.bounce;
          if(!view.gentle&&!flat&&airtime>=0&&airtime<2050&&p.y>ground&&!jab&&!use){
            const lift=smooth(40,220,airtime)*(1-smooth(1350,2050,airtime));
            rightArm?.joint.rotateZ(-.83*lift);leftArm?.joint.rotateZ(.83*lift);
            rightLeg?.joint.rotateX(-.62*lift);leftLeg?.joint.rotateX(.34*lift);
          }
          rightLeg?.joint.rotateX(-1.04*slide);
          leftLeg?.joint.rotateX(-.26*slide);
          if(cast){
            const stood=!slide&&!a.airborne&&!moving;
            throwPose(a,cast,stood);
            if(stood)rig.position.y-=.05*cast.plant;
          }
          // Follow the actual palm, keeping weapon size independent of avatar scale.
          if(a.palm&&a.gear.userData.gear){
            const pos=a.gear.position.set(0,0,0);
            for(let node=a.palm;node&&node!==rig;node=node.parent){
              pos.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
            }
          }
          // Carry the head outside the avatar silhouette, then sweep inward.
          if(hammer)a.gear.rotation.z=(a.gear.position.x<0?1:-1)*(.36-.21*windup)*(1-grip);
        }
      }
      const trace=root.visible&&!lowCombat&&grip>0&&held===p.weapon&&now-p.swing<=230;
      if(trace&&!a.blade)a.blade=swingTrail(root);
      a.blade?.(a.gear,held,p.swing,now-p.swing,trace);
    }
    const mine=actors.get(r?.meId);
    hands.visible=false;
    // Shake and tilt are strong only with full effects on.
    const strong=!view.gentle;
    if(run&&strong&&r.world?.plunges)for(const d of r.world.plunges){
      const age=now-d.land;
      if(age>=0&&d.by===r.meId)hitPulse=Math.max(hitPulse,1-smooth(0,220,age));
      landings.draw(d.x,d.y,d.z,age,true,reduceEffects);
    }
    const turnX=Math.atan2(Math.sin(view.yaw-lastYaw),Math.cos(view.yaw-lastYaw)),turnY=view.pitch-lastPitch;lastYaw=view.yaw;lastPitch=view.pitch;
    const g=playing?vaultSimulation.closestGuard(r.world,player):null;
    if(playing){
      const {x,z}=mine.root.position;
      const yaw=view.yaw+(view.back?Math.PI:0),dx=Math.sin(yaw),dz=-Math.cos(yaw);
      const height=Math.max(0,mine.root.position.y+mine.rig.position.y);
      const speed=Math.hypot(player.dx||0,player.dz||0),grounded=Math.abs(height-vaultSimulation.levelAt(player))<.03;
      const sliding=slidePose(player,now);
      if(grounded&&!sliding&&speed>.6&&!(player.stun>now))gait+=dt*speed*1.42;
      if(Math.floor(gait/Math.PI)!==bob){bob=Math.floor(gait/Math.PI);feel?.step?.(speed)}
      if(mine.touchdown){land=t;feel?.land?.()}

      const dip=mine.squash*.13;
      const hurt=player.hit?Math.max(0,1-(now-player.hit)/480):0;
      const quake=g?.slam?Math.max(0,1-(now-g.slam)/520)*Math.max(0,1-Math.hypot(g.x-x,g.z-z)/16):0;
      const thud=g?.mode==='hunt'?Math.pow(Math.abs(Math.cos(g.steps*2.1)),14)*Math.max(0,1-Math.hypot(g.x-x,g.z-z)/11)*.3:0;
      shake=strong?Math.max(hitPulse*.8,chestKick(now-(player.opened||0)),hurt*.55,quake,thud,player.landed&&now-player.landed<140?.35:0):0;
      if(first){
        const sway=grounded?(1-sliding)*Math.min(1,speed/4.65)*(strong?1:.25):0;
        crouch+=((sliding*.72)-crouch)*Math.min(1,dt*15);
        eye.set(x,1.48-crouch+height-dip*(strong?1:.4)+Math.abs(Math.sin(gait))*.04*sway,z);
        const target=player.dive;
        let pitch=view.pitch;
        if(slamDip&&!view.back&&!out){
          pitch+=Math.min(0,-.72-pitch)*slamDip;
          eye.y-=.19*hitPulse;
        }
        if(target&&!target.land&&!view.back){
          eye.y=player.y+vaultSimulation.DIVE_EYE;
        }
        if(target?.land&&!view.back){
          const tilt=Math.atan2(target.y-eye.y,Math.max(1.5,Math.hypot(target.x-x,target.z-z)));
          pitch+=(tilt-pitch)*smooth(0,100,now-target.release);
        }
        aim.set(x+dx,eye.y+Math.tan(pitch),z+dz);
        const strafe=((player.dx||0)*Math.cos(yaw)+(player.dz||0)*Math.sin(yaw))/4.65;
        roll+=((strong?-strafe*.022+.10*hurt+.13*crouch+(player.wall?.19*player.wallSide:0):0)-roll)*Math.min(1,dt*9);
        // Hands
        hands.visible=!view.back&&!out;
        const age=now-player.used,activating=liftItem(player)&&age>=0&&age<620&&!(player.swing>player.used)&&!player.crown;
        const riding=player.rocketUntil>now;
        hold(nose,riding?'rocket':'');
        if(riding){
          const lift=smooth(0,235,now-player.launch);
          nose.scale.setScalar(.75+.91*lift);
          nose.position.set(.22*(1-lift),-.17-.43*lift,-.46+.035*lift);
          nose.rotation.set(.13*(1-lift),0,0);
          nose.userData.gear.position.set(0,0,0);
          nose.userData.gear.rotation.set(0,0,0);
          unfold(nose,now-player.launch,.48,view.gentle);
        }
        const kind=riding?'':player.hook?'hook':activating?(age<440?player.usedKind:''):inHand(player,now),weapon=WEAPONS[kind],heavy=!!player.swing&&player.heavy===player.swing;
        bracer.visible=kind==='hammer'&&maker.bare;
        if(kind!==heldKind){heldKind=kind;if(!activating)draw0.kick(-4.2)}
        hold(right,kind,handSize[kind]||1);
        // A camera switch can skip the empty-hand frames between two uses.
        if(!activating&&(kind==='magnet'||kind==='bubble')&&right.userData.gear){
          right.userData.gear.scale.setScalar(handSize[kind]);
          gripGear(right,kind,true);
        }
        const sw=player.swing?strikeCurve(now-player.swing,heavy):0;
        const lefty=player.hand===-1;
        const wind=player.rushAt?1:player.charge?smooth(0,vaultSimulation.chargeTime(player,r.world),now-player.charge):0;
        const run=Math.min(1,(player.run||0)/900)*sway;
        const s1=Math.sin(gait),s2=Math.abs(Math.cos(gait));
        const lx=swayX.to(Math.max(-.08,Math.min(.08,-turnX*1.5)),dt),ly=swayY.to(Math.max(-.06,Math.min(.06,turnY*1.3)),dt);
        const fall=landing.to(grounded?0:Math.max(-.05,Math.min(.05,-(player.vy||0)*.007)),dt),up=draw0.to(0,dt),lean=tilt.to(-strafe*.10,dt);
        if(land===t)landing.kick(-.9);
        if(player.landed>kicked){kicked=player.landed;swayY.kick(heavy?-1.1:-.6)}
        maker.dress(player.av);
        const y0=-.215-dip*.25+fall+up*.35+ly-s2*.012*sway;
        const toss=Math.max(0,1-(now-(player.hurl||0))/300);
        // Right arm
        const r0=lefty?0:sw;
        right.position.set(.235-.15*r0+lx+s1*.018*sway-wind*.02,y0+.10*Math.max(0,r0)+run*.02*s1+wind*.09,-.42-.25*r0+wind*.05-toss*.22);
        right.rotation.set(.16+.14*run*s1-.12*r0+wind*.35,.20+.16*r0,-.16+lean-.55*Math.max(0,r0)*(kind?0:1));
        if(kind==='hammer'){
          const arc=Math.sin(r0*Math.PI);
          // Keep the handle seated in the fist and the head outside the reticle.
          right.position.x+=.055+.045*arc-.08*r0+.075*wind;
          right.position.y+=.025+.07*arc-.105*r0;
          right.position.z-=.14+.045*wind;
          right.rotation.set(-.42+.69*wind+.22*arc-1.36*r0,.08+.25*r0,-1.73+lean,'YXZ');
        }
        if(kind==='spear'){right.position.z-=.12*r0;right.position.y-=.07*Math.max(0,r0);right.position.x+=.04*r0;right.position.y+=.055;right.rotation.set(-1.41-.08*r0,.12,-1.56,'YXZ');if(wind)right.position.z+=.08*wind}
        if(kind==='medkit'){
          right.position.y+=.166;right.position.z-=.115;right.position.x-=.025;
          right.rotation.set(.08,.08,-.08+lean);
        }else if(kind==='net'){
          const kick=player.usedKind==='net'?usePose(player,now):0;
          right.position.x+=.032;right.position.y+=.042;right.position.z+=kick*.064;
          right.rotation.set(.04+.23*kick,.14,.02+lean);
        }else if(kind&&!weapon&&kind!=='hook'){
          right.position.y+=.05;right.rotation.z=-2.96+lean;
        }
        unfold(right,ms-right.userData.drawn,Math.max(r0,wind,usePose(player,now)),view.gentle);
        right.pose(kind?'grip':r0||wind||run>.3?'fist':'open');
        // Left arm supports weapons, answers with every second punch.
        const l0=lefty?sw:0,two=weapon&&kind==='hammer';
        left0.position.set(-.235+.15*l0+lx-s1*.018*sway,y0+.10*Math.max(0,l0)-run*.02*s1-(kind&&!two?.05:0),-.42-.25*l0);
        left0.rotation.set(.16-.14*run*s1-.12*l0,-.20-.16*l0,.16+lean+.55*Math.max(0,l0));
        left0.pose(l0||run>.3?'fist':'open');
        if(player.upper&&player.upper===player.swing){
          const hand=lefty?left0:right;
          hand.position.y+=.17*sw;hand.rotation.x+=.9*sw;
        }
        // Empty hands rest a little higher, clear of the health bar.
        if(!weapon)left0.position.y+=.03;if(!kind)right.position.y+=.03;
        const cover=player.swing&&!kind&&!player.upper?strikeMotion(now-player.swing,heavy)?.guard||0:0;
        if(cover){
          // The other fist stays up while this one is out.
          const other=lefty?right:left0;
          other.position.y+=.06*cover;other.position.x+=(lefty?-.05:.05)*cover;
          if(cover>.3)other.pose('fist');
        }
        const guard=guardPose(player,now);
        if(guard){
          left0.position.x+=.095*guard;right.position.x-=.095*guard;
          left0.position.y+=.18*guard;right.position.y+=.18*guard;
          left0.rotation.z-=.95*guard;right.rotation.z+=.95*guard;
          left0.pose('fist');if(!kind)right.pose('fist');
        }
        if(sliding){
          left0.position.y+=.05*sliding;left0.position.x-=.07*sliding;
          left0.rotation.z+=.95*sliding;left0.pose('open');
          right.position.z+=.06*sliding;right.rotation.z-=.52*sliding;
        }
        const followThrough=player.swing?follow(now-player.swing,heavy):0;
        if(kind==='hammer'){
          right.rotation.y+=.38*(followThrough-r0);
          right.rotation.z+=.32*followThrough;
          right.position.y-=.04*followThrough;
        }else if(kind==='spear'){
          right.rotation.x-=.16*wind;
          right.position.z+=.065*wind+.05*(followThrough-r0);
        }
        if(!sliding&&!guard){
          left0.position.y+=.055*mine.drive-.035*mine.squash;
          left0.rotation.z+=.32*mine.drive;
          right.position.y-=.036*mine.drive+.025*mine.squash;
        }
        const cast=spearMotion(player,now,vaultSimulation.CHARGE_MS);
        const use=usePose(player,now);
        if(activating){
          const raise=smooth(0,205,age),release=smooth(205,520,age);
          const shield=player.usedKind==='bubble';
          const reach=raise*(1-release);
          right.position.lerp(q.set(.024,-.115,-.564),reach);
          left0.position.lerp(q.set(-.175,-.135,-.52),reach);
          left0.rotation.z-=.48*reach;
          if(age>200){right.pose('open');left0.pose('open')}
          const gear=right.userData.gear;
          if(gear){
            const shrink=smooth(shield?235:175,440,age);
            gear.scale.setScalar(handSize[kind]*(1-shrink));
            gear.position.set(0,-.052,-.038);
            gear.position.y-=.063*raise;
            gear.position.z-=.045*raise;
            if(shield&&gear.parts?.length)gear.parts[0].rotation.z+=raise*2.5;
          }
        }else if(use&&!cast&&player.usedKind==='banana'){
          right.position.x-=.14*use;right.position.y+=.12*use;
          right.rotation.x-=.65*use;right.position.z-=.12*use;
        }
        itemPose(right,left0,player,now,kind);
        gauntlet.material.color.setHex(player.counter>now||guard?0x53ffeb:0xffb14a);
        gauntlet.material.opacity=player.counter>now?.8:Math.max(guard,wind)*.9;
        for(let i=0;i<trails.length;i++){
          const m=trails[i];
          m.visible=strong&&sw>.01&&i===Number(lefty)&&!player.weapon&&!player.crown;
          if(m.visible){
            m.material.color.setHex(heavy?0xffcd57:0xe3faff);
            m.material.opacity=.66*sw;
          }
        }
        const plunge=cast?.plunge;
        const power=plunge?T.MathUtils.clamp(1+cast.age/vaultSimulation.CHARGE_MS,0,1):wind;
        energize(right,power,t,view.gentle,plunge);
        bladeTrail(right,kind,player.swing,now-player.swing,!lowCombat&&kind===player.weapon);
        if(kind||player.usedKind==='bomb'&&age<490)right.arm.quaternion.copy(right.quaternion).invert().multiply(forearm);
        else right.arm.quaternion.identity();
        if(cast)firstPersonThrow(right,left0,cast,camera.aspect);
        if(player.dive?.kind==='hammer')mine.diveLand=player.dive.land??player.dive.release+380;
        else if(!player.slam||Math.abs(player.slam.at-mine.diveLand)>40)mine.diveLand=0;
        if(kind==='hammer'&&mine.diveLand&&now-mine.diveLand<530)
          firstPersonDive(right,left0,now-mine.diveLand,camera.aspect);
        else right.flex(0);
        ownHat.visible=!!player.crown;ownHat.position.set(.0+lx,y0+.015,-.60);ownHat.rotation.set(.35,t*.6,0);
        if(player.crown){right.position.set(.15+lx,y0-.02,-.50);left0.position.set(-.15+lx,y0-.02,-.50);right.rotation.set(.25,.35,-.2);left0.rotation.set(.25,-.35,.2);right.pose('grip');left0.pose('grip')}
      }else{
        // Follow the full arc and pull back to keep the landing zone visible.
        const rise=height-floor(player);
        const high=smooth(1.5,6,rise);
        const targetY=(player.robot?2.16:1.36)+floor(player)+rise*(.63+.33*high);
        const pitch=Math.max(-1.24,Math.min(player.robot?-.49:-.07,view.pitch-(player.robot?.39:.17))-.32*high);
        const distance=player.robot?8.4:rocketCam?6:4.6+2.6*high;
        const back=distance*Math.cos(pitch);
        eye.set(x-dx*back,targetY-distance*Math.sin(pitch),z-dz*back);
        eye.y=Math.max(eye.y,floor(eye)+.48);
        aim.set(x,targetY,z);roll=0;
        if(player.robot){
          // Look past the shoulder so the raised fists don't cover the target.
          eye.x-=dz*1.85;eye.z+=dx*1.85;
          aim.x-=dz*.65;aim.z+=dx*.65;
        }
        // Frame the landing circle beside the avatar, including the spear's flight.
        const target=player.dive||r.world?.plunges?.find(d=>d.by===player.id&&now<d.land+280);
        if(target){
          const depth=Math.hypot(target.x-x,target.z-z);
          const tilt=Math.atan2(height+1.3-target.y,depth+1);
          const blend=smooth(0,220,now-target.release+1000)*(target.land?1-smooth(target.land,target.land+280,now):1);
          const back=6+depth*.16,side=3.6;
          eye.lerp(q.set(x-dx*back+dz*side,height+4+Math.sin(tilt)*4,z-dz*back-dx*side),blend);
          aim.lerp(q.set((x+target.x)/2,(height+1+target.y)/2,(z+target.z)/2),blend);
        }
      }
      if(out&&first){
        // Drop to the ground, look up at the sky, then get back up.
        const age=now-player.ko,k=Math.min(1,age/330,(DOWN-age)/420),e=k*k*(3-2*k);
        eye.y+=(floor(player)+.42-eye.y)*e;aim.set(x+dx,eye.y+Math.tan(view.pitch)*(1-e)+.42*e,z+dz);roll=(strong?.95:.25)*e;
      }
      if(shake){
        eye.x+=Math.sin(t*71)*.055*shake;eye.y+=Math.sin(t*83)*.06*shake;aim.y+=Math.sin(t*67)*.02*shake;
      }
      const wide=first?72+(strong?(player.dash>now-240||player.slide>now-300?9:5*Math.min(1,(player.run||0)/1000))+(player.boost>now?6:0)+(player.hook||player.launch>now-500?9:0):0):59;
      const kick=strong&&player.bounce>now-650?7*(1-smooth(100,650,now-player.bounce)):0;
      fovNow+=(wide+kick+hitPulse*8-fovNow)*Math.min(1,dt*10);camera.fov=fovNow;focus.set(x,0,z);
    }else{
      const dist=(people.length>8?8.6:people.length>2?7:6)*Math.max(1,1.92/camera.aspect);
      aim.set(-dist*.168*camera.aspect,1.25,0);eye.set(-dist*.168*camera.aspect+Math.sin(t*.16)*.3,people.length>4?4:people.length>2?2.7:2.1,dist+1.1);
      focus.set(0,0,0);camera.fov=people.length>2?55:42;roll=0;
    }
    // Only the summoner gets the orbit. Return along an arc so the
    // camera never passes through the suit on the way back to chase view.
    if(playing&&player.assembleUntil>now&&!view.gentle){
      const age=now-player.boarded,root=actors.get(player.id).root.position;
      const back=smooth(2480,3400,age),zoom=smooth(450,2250,age);
      const orbit=player.angle-.66+zoom*1.1;
      const delta=Math.atan2(eye.x-root.x,eye.z-root.z)-orbit;
      const az=orbit+back*Math.atan2(Math.sin(delta),Math.cos(delta));
      const range=(6.85-2.03*zoom)*(1-back)+back*Math.hypot(eye.x-root.x,eye.z-root.z);
      const height=1.92+.06*smooth(350,1750,age);
      aim.lerp(q.set(root.x,root.y+height,root.z),1-back);
      eye.set(root.x+Math.sin(az)*range,eye.y*back+(1-back)*(root.y+1.02+1.57*zoom),root.z+Math.cos(az)*range);
      roll=0;
    }
    if(benchmark&&view.castCamera){eye.set(0,6,13.5);aim.set(0,3.25,0);camera.fov=53}
    else if(benchmark){eye.set(player.x,8.5,22.5);aim.set(0,1,2);camera.fov=56}
    camera.position.copy(eye);camera.lookAt(aim);if(roll)camera.rotateZ(roll);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    // A practice client may draw the unarmed model in its own renderer.
    if(view.unarmed?.(camera,hands,right,left0,player,maker))hands.visible=false;
    if(first&&player.hook&&hands.visible){
      const rope=mine.rope,h=player.hook;
      rope.visible=true;
      right.getWorldPosition(v);
      q.set(h.x,h.y??floor(h)+.2,h.z);
      rope.position.copy(v).lerp(q,.5);rope.scale.y=v.distanceTo(q);
      rope.quaternion.setFromUnitVectors(camera.up,q.sub(v).normalize());
    }
    showRange(first&&!view.back&&!out?player:null,h);
    showShield(first&&!out?player:null,now,view.gentle);
    showHandAura(first&&!out?player:null,t,now,view.gentle,r?.tricks);
    updateHealing(run?r:null,now,camera,view.gentle);
    let bankAge=Infinity;
    if(run&&strong)for(const p of people)if(p.banked)bankAge=Math.min(bankAge,(now-p.banked)/1000);
    kit.update({t,dt,bankAge,people,now,gentle:view.gentle,eye,aim:first||!playing?eye:aim,focus,left,tricks:r?.tricks,run});
    if(fast)frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let simplified=0;
    for(const a of actors.values()){
      if(detail(a.model,run&&a.root.visible&&!a.fullPose?a.root.position.distanceToSquared(eye):0,14*14))simplified++;
      if(fast){
        bounds.center.copy(a.root.position);bounds.center.y+=a.rig.position.y+1;bounds.radius=3.6;
        a.rigOffscreen=!frustum.intersectsSphere(bounds);
      }
      if(a.label.hidden)continue;
      const at=a.pos.copy(a.root.position);at.y+=(a.suited?3.33:2.24)+a.rig.position.y+(a.hat.visible?.45:0);at.project(camera);
      const far=a.root.position.distanceToSquared(eye)>(a.hat.visible?625:225);
      const beacon=a.relation==='ally'&&far;
      if(a.beacon!==beacon){a.beacon=beacon;a.label.classList.toggle('beacon',beacon)}
      const hidden=Math.abs(at.z)>1||Math.abs(at.x)>1.3||far&&!beacon;
      if(a.offscreen!==hidden){a.label.style.visibility=hidden?'hidden':'';a.offscreen=hidden}
      if(hidden)continue;
      const screenX=(at.x+1)*w/2;
      const labelX=Math.round(a.relation==='ally'?Math.max(52,Math.min(w-52,screenX)):screenX);
      const floor=run?(Math.abs(labelX-w/2)<130?138:94):0;
      const labelY=Math.round(Math.max(beacon?floor-20:floor,(1-at.y)*h/2));
      if(a.labelX!==labelX||a.labelY!==labelY){
        a.labelX=labelX;a.labelY=labelY;
        a.label.style.transform='translate(-50%,-100%) translate('+labelX+'px,'+labelY+'px)';
      }
    }
    core.visible=true;beacon.rotation.y=t*.6;beacon.position.y=6.5+.12*Math.sin(t*1.7);
    const pour=playing&&player.pour?Math.min(1,(player.fill||0)/vaultSimulation.POUR):0;
    counter.visible=pour>0;if(pour)counter.scale.setScalar(1.05-.85*pour);
    if(pour&&pulse(15))burst(q.set(mine.root.position.x,.2,mine.root.position.z),t,light,2,.7);
    stars.rotation.y=t*.02;
    const loot=run?r.loot:people.length===1?[
      {x:-1.45,z:1.3,value:21},{x:1.42,z:1.5,value:65},{x:-1.04,z:1.65,value:11},{x:1.17,z:.8,value:25}
    ]:[];
    islandFX(run?r:null,t,now,view.gentle,focus);
    updateSummons(run?r:null,actors,now,t,eye,view.gentle);
    const active=run&&r.world?.claimed==null?jackpot(r.start,now):-1;
    let hats=0;
    crown.visible=royal.visible=shaft.visible=false;for(const m of spare)m.visible=false;
    const prize=(x,y,z,big)=>{
      const m=big?royal:hats===0?crown:spare[hats-1] ||= (()=>{const o=make.crown();scene.add(o);return o})();
      if(!big)hats++;
      m.visible=true;m.scale.setScalar(big?1.7:1.35);m.position.set(x,y,z);m.rotation.set(.12,t*1.4,0);
      shaft.visible=true;shaft.position.set(x,8,z);
    };
    effects.begin(first&&!out?player:null,now,view.gentle);
    jewels.begin(t,view.gentle);
    for(const [i,g] of loot.entries()){
      if(g.garden===active)continue;
      if(run&&(Math.abs(g.x-focus.x)>27||Math.abs(g.z-focus.z)>27))continue;
      if(run&&g.pullTo!=null){
        const owner=people.find(o=>o.id===g.pullTo);
        if(owner){
          const f=smooth(g.pullAt,g.arrive,now);
          const dx=g.x-owner.x,dz=g.z-owner.z,bend=strong?.29*Math.sin(f*Math.PI):0;
          let gx=owner.x+dx*(1-f)-dz*bend,gz=owner.z+dz*(1-f)+dx*bend;
          const local=first&&owner===player;
          let gy=(floor(g)+.62)*(1-f)+(owner.y+.87)*f+2*bend;
          if(local){
            // Converge below the reticle even if the runner passes the spawn.
            // The simulation still awards the pickup only at g.arrive.
            const draw=smooth(.09,.93,f);
            v.set(gx,gy,gz).applyMatrix4(camera.matrixWorldInverse);
            const side=Math.sign(v.x)||1;
            v.x=v.x*(1-draw)+side*.16*Math.sin(Math.PI*f)*draw;
            v.y=v.y*(1-draw)-.165*draw;
            v.z=Math.min(-.36,v.z*(1-draw)-.43*draw);
            v.applyMatrix4(camera.matrixWorld);
            gx=v.x;gy=v.y;gz=v.z;
          }
          const size=local?1-smooth(.15,.98,f):1;
          if(g.crown||g.garden!==undefined&&g.garden===active)prize(gx,gy,gz,g.royal);
          else{
            jewels.put(gx,gy,gz,g.value>=75?3:g.value>=50?2:g.value>=25?1:0,strong?t*7+i:i,size,size*size);
            if(local&&!view.gentle)effects.trail(gx,gy,gz,dx,floor(g)+.62-gy,dz,f,i);
          }
          continue;
        }
      }
      if(g.wait){
        const age=g.claimAt?now-g.claimAt:now-g.wait+(g.garden!==undefined?20000:g.slow||16000);
        if(!g.magnetic&&age>=0&&age<480&&strong&&(!first||(g.x-eye.x)**2+(g.z-eye.z)**2>1))
          jewels.collect(g.x,.62+Math.max(0,floor(g)),g.z,g.value>=75?3:g.value>=50?2:g.value>=25?1:0,t*1.8+i,age);
        continue;
      }
      if(g.crown||g.garden!==undefined&&g.garden===active){prize(g.x,floor(g)+1.15+.1*Math.sin(t*2.4),g.z,g.royal);continue}
      const tier=g.value>=75?3:g.value>=50?2:g.value>=25?1:0;
      let gy=.62+Math.max(0,floor(g))+(strong?.1*Math.sin(t*3+i):0);
      if(g.loose&&g.hold>now&&g.fromX===undefined){
        const origin=r.chests.find(c=>c.open===g.hold-420&&Math.abs(Math.hypot(g.x-c.x,g.z-c.z)-1.5)<.01);
        if(origin){
          jewels.release(origin.x,origin.z,g.x,g.z,gy,now-origin.open,tier,t*1.8+i);
          continue;
        }
      }
      if(g.fromX!==undefined&&g.hold>now){
        const f=smooth(0,650,now-g.hold+650);
        jewels.put(g.fromX+(g.x-g.fromX)*f,gy+1.6*(1-f)+Math.sin(Math.PI*f)*2.1,g.fromZ+(g.z-g.fromZ)*f,tier,t*6+i);
        continue;
      }
      if(g.hold>now){const k=(g.hold-now)/450;gy+=Math.sin(Math.min(1,k)*Math.PI)*1.2}
      if(first&&(g.x-eye.x)**2+(g.z-eye.z)**2+(gy-eye.y)**2<.72)continue;
      jewels.put(g.x,gy,g.z,tier,strong?t*1.8+i:i);
    }
    effects.end();
    practiceBank?.(player,jewels,t);
    jewels.end();
    for(let i=0;i<4;i++){
      const c=r?.chests?.[i],m=chests[i] ||= (()=>{const o=make.chest();scene.add(o);return o})();
      // Keep the preloaded models out of the lineup and clear them on match exit.
      const age=run&&c?.wait&&c.open?now-c.open:-1;
      m.visible=run&&!!c&&(!c.wait||age>=0&&age<1100);
      if(!m.visible)continue;
      m.position.set(c.x,0,c.z);
      let near=0;
      if(run&&age<0&&!view.gentle)for(const p of people){
        if(p.hp>0&&!p.out&&!p.departed&&p.y<1&&!(p.stun>now))
          near=Math.max(near,1-smooth(1.25,4,Math.hypot(p.x-c.x,p.z-c.z)));
      }
      const hitAge=c?.hit?now-c.hit:Infinity;
      m.pose(age,t,view.gentle,near,c?.hp,hitAge,run&&age<0&&Math.hypot(c.x-focus.x,c.z-focus.z)<8,c?.tier);
      if(strong&&run&&age<0&&hitAge>=0&&hitAge<180&&m.userData.hit!==c.hit){
        impact(c.x,.74,c.z,t,.74);burst(m.position,t,light,6,.84);m.userData.hit=c.hit;
      }
      m.rotation.y=i*.8;
    }
    stations.forEach(({gate,rim,sigil})=>{
      gate.visible=run;
      if(!run)return;
      sigil.rotation.z=t*1.2;
      rim.scale.setScalar(.94+.06*Math.sin(4*t));
    });
    const drop=run&&r.world?.drop;
    supply.visible=!!drop;
    if(drop){
      const at=vaultMap.drops[drop.i],age=now-drop.at;
      supply.position.set(at.x,0,at.z);
      parcel.position.y=(.82+(first?2.38*(1-smooth(.85,2.1,vaultMap.distance(at,player))):0))+12*(1-smooth(0,2500,age))+.08*Math.sin(4*t);
      parcel.rotation.y=t*.65;star.rotation.y=t*2;
      edge.material=drop.contested?magenta:light;
      capture.scale.setScalar(1-.73*drop.progress/2000);
      accent.material.opacity=.6+.2*Math.sin(t*4);
    }
    pods.forEach((o,i)=>{
      const c=r?.world?.crates?.[i];
      if(!run){o.visible=false;return}
      const near=1-smooth(1,4,Math.hypot(focus.x-o.position.x,focus.z-o.position.z));
      o.pose(c,t+i,now,near,!strong);
      // A broken crate with no free slot shows exactly what Replace will take.
      if(c?.exposed||o.drop){
        const drop=o.drop ||= new T.Group();
        if(!drop.parent)o.add(drop);
        const kind=c?.exposed?vaultSimulation.ITEMS[c.roll]:'';
        hold(drop,kind,kind==='spear'?.47:kind==='hammer'?.83:1.65);
        drop.visible=!!kind;
        if(kind){
          drop.rotation.y=strong?t*1.7:.5;
          drop.position.y=o.core.position.y;
          unfold(drop,ms-drop.userData.drawn,0,view.gentle);
        }
      }
      if(run&&c?.broken&&c.broken!==o.userData.broken&&now-c.broken<450){
        burst(o.position,t,light,16,1.6);impact(o.position.x,o.position.y+.8,o.position.z,t,1.35);
      }
      o.userData.broken=c?.broken;
    });
    const list=(pool,data,build,place)=>{for(let i=0;i<Math.max(pool.length,data.length);i++){const d=data[i],m=pool[i] ||= (()=>{const o=build();scene.add(o);return o})();m.visible=!!d;if(d)place(m,d)}};
    list(medStations,run&&r.world?.stations||[],make.station,(m,d)=>m.pose(d,now,d.by===player.id||r.team&&player.side===d.side,
      people.some(p=>!p.out&&!p.departed&&p.healing&&p.hp>0&&p.hp<maxHP(p)&&vaultSimulation.fieldFor(r,p,now)===d),view.gentle,first&&d.by===player.id));
    list(mines,run&&r.world?.solidGear&&r.world.peels||[],make.mine,(m,d)=>{
      const age=now-d.land,k=Math.min(1,Math.max(0,1+age/565));
      m.visible=age>=-565&&d.until>now;
      if(!m.visible)return;
      const ground=floor(d)+.035;
      m.position.set(d.fromX+(d.x-d.fromX)*k,d.fromY+(ground-d.fromY)*k+3.8*k*(1-k),d.fromZ+(d.z-d.fromZ)*k);
      if(first&&d.by===player.id&&k<.52){
        // Ease from the palm into the world arc without crossing the lens.
        const leave=1-smooth(0,.52,k);
        right.getWorldPosition(q);
        q.x+=(d.x-d.fromX)*k;q.z+=(d.z-d.fromZ)*k;
        q.y+=.055+.55*k;
        m.position.lerp(q,leave);
      }
      m.scale.setScalar(first&&d.by===player.id?.45+.55*smooth(0,.55,k):1);
      const friendly=people.find(p=>p.id===d.by)?.side===player.side;
      m.pose(age,d.arm-d.land,friendly,view.gentle);
    });
    list(peels,run&&!r.world?.solidGear&&r.world?.peels||[],make.peel,(m,d)=>{
      // A handheld banana
      // travels from the palm and unfolds only when the trap becomes live.
      const floorY=floor(d),age=now-(d.land??d.until-15000);
      const k=Math.max(0,Math.min(1,1+age/565));
      const flying=age<0&&!!d.land;
      m.visible=age>=-565&&d.until>now;
      m.fruit.visible=flying;m.skin.visible=!flying;
      if(flying){
        m.position.set(d.fromX+(d.x-d.fromX)*k,d.fromY+(floorY-d.fromY)*k+3.8*k*(1-k),d.fromZ+(d.z-d.fromZ)*k);
        m.fruit.rotation.z=k*Math.PI*2;
      }else{
        const spread=smooth(0,175,age);
        m.position.set(d.x,floorY+.045,d.z);
        m.skin.scale.set(.45+.55*spread,1.6-.6*spread,.45+.55*spread);
        m.skin.rotation.y=spread*.7;
        m.unfold(spread);
        m.skin.position.y=view.gentle?0:.085*Math.sin(Math.PI*spread);
      }
    });
    list(throws,run&&r.world?.toss||[],()=>make.crown(),(m,d)=>{m.position.set(d.x,d.y,d.z);m.rotation.set(t*9,t*5,0)});
    showNets(run&&r.world?.nets||[],people,now,view.gentle,actors,r?.world?.guards);
    let shots=run&&r.world?.shots||[];
    if(run&&r.world?.plunges?.length){
      shots=shots.slice();
      for(const d of r.world.plunges){
        const age=now-d.land,span=d.land-d.release,f=Math.max(0,Math.min(1,1+age/span));
        const vx=(d.x-d.sx)*1000/span,vz=(d.z-d.sz)*1000/span,vy=(d.y-d.sy-1.4)*1000/span;
        shots.push({kind:'spear',plunge:true,by:d.by,at:d.release,vx,vy,vz,
          x:d.sx+(d.x-d.sx)*f,z:d.sz+(d.z-d.sz)*f,y:d.sy+1.4+vy*f*span/1000,
          pinAt:age>=0?d.land:0,until:d.land+650});
        const owner=actors.get(d.by);
        if(age>=0&&age<350&&owner&&owner.plungeAt!==d.land){
          owner.plungeAt=d.land;
          impact(d.x,d.y+.1,d.z,t,4,0x37daff,true);
          impact(d.x,d.y+.18,d.z,t,3.3,0xdcffff,true);
          impact(d.x,d.y+.5,d.z,t,1.85,0x75daff);
          if(strong)for(let j=0;j<12;j++){
            const a=j*Math.PI/6;
            burst(q.set(d.x+2*Math.sin(a),d.y,d.z+2*Math.cos(a)),t,j%2?blue:halo,3,1.25);
          }
        }
      }
    }
    for(let i=0;i<Math.max(flying.length,shots.length);i++){
      const d=shots[i],o=flying[i] ||= (()=>{const o=new T.Group();scene.add(o);return o})();o.visible=!!d;if(!d)continue;
      hold(o,d.kind,1.3);
      if(o.userData.fuse)o.userData.fuse.visible=false;
      unfold(o,now-d.at,d.kind==='bomb'?.45+.45*Math.sin((now-d.at)*.026):1,view.gentle);
      const f=Math.max(0,Math.min(.02,(now-r.tick)/1000));o.position.set(d.x+d.vx*f,d.y+d.vy*f,d.z+d.vz*f);
      if(d.kind==='spear'){
        o.rotation.set(Math.atan2(d.vy,Math.hypot(d.vx,d.vz)),Math.atan2(-d.vx,-d.vz),0,'YXZ');
        // The shot position tracks the blade, not the grip. Extend the shaft
        // behind it as it clears the camera, so it never fills the first frame.
        const age=now-d.at,extend=smooth(50,300,age),lodged=!!d.pinAt;
        const length=Math.max(1.25+1.75*extend,(d.caught?.length||0)*.78);
        const bloom=smooth(0,155,age),width=lodged?2.2:1.25+6.15*bloom;
        if(lodged){
          o.visible=now<d.until;
          o.position.set(d.x,d.y,d.z);
          o.translateZ(-.35);
        }
        const leave=lodged?0:1-smooth(0,110,age);
        const owner=actors.get(d.by);
        const localPlunge=d.plunge&&first&&d.by===player.id&&!lodged;
        if(localPlunge){
          // Transfer the shaft from the moving wrist, then converge on the
          // authoritative flight line as the blade clears the hand.
          const grip=right.getWorldPosition(q);
          grip.x+=d.vx*age*.001;grip.y+=d.vy*age*.001;grip.z+=d.vz*age*.001;
          o.position.lerp(grip,leave);
          o.translateX(.32*Math.sin(Math.PI*Math.min(1,age/280)));
          o.rotation.x+=.14*leave;
        }else if(leave&&owner?.palm&&owner.root.visible){
          // The simulation launches at chest height. Blend the visual shaft
          // out of the actual grip before it follows that trajectory.
          const hand=owner.palm.getWorldPosition(q);
          hand.x+=d.vx*age*.001;hand.z+=d.vz*age*.001;
          o.position.lerp(hand,leave);
          o.rotation.x-=.15*leave;
        }else{
          o.translateX(.38*leave);
          o.position.y-=.16*leave;
        }
        const spear=o.userData.gear;
        const girth=d.plunge&&!lodged?1.3+2.5*smooth(95,245,age):width;
        const size=localPlunge?.8+.2*smooth(0,95,age):1;
        // Keep the rear cap clear of the thrower's lens as the projectile grows.
        const localCast=first&&d.by===player.id&&!d.plunge&&!lodged;
        const distance=localCast?camera.position.distanceTo(o.position):Infinity;
        const shaft=Math.min(length*size,Math.max(.32,distance*.19));
        const radius=Math.min(girth*size,Math.max(.72,distance*.42));
        spear.scale.set(radius,radius,shaft);
        spear.position.z=1.42*shaft*(1-leave);
        spear.rotation.z=((d.pinAt||now)-d.at)*.012;
        const wake=o.userData.trail ||= make.spearWake(o);
        wake.visible=!lodged&&(!localPlunge||age>70);wake.rotation.z=spear.rotation.z;
        wake.scale.setScalar(vaultSimulation.SPEAR_RADIUS*(.18+.82*bloom));
      }else{
        if(o.userData.trail)o.userData.trail.visible=false;
        const age=now-d.at;
        if(first&&d.by===player.id&&age<145){
          right.getWorldPosition(q);
          q.y+=age*.002;q.x+=d.vx*age*.001;q.z+=d.vz*age*.001;
          o.position.lerp(q,1-smooth(0,145,age));
        }
        o.rotation.set(age*.008,age*.005,0);
        const fuse=o.userData.fuse ||= make.glow(o,0xff8e20,.58,.074,.338,-.078);
        fuse.visible=true;
        fuse.material.opacity=view.gentle?.64:.55+.25*Math.sin(t*35)+.2*smooth(650,1100,age);
        o.userData.gear.scale.setScalar(1.55+.39*smooth(800,1150,age));
      }
      if(d.kind==='bomb'&&pulse(20))burst(q.set(d.x,d.y-.7,d.z),t,light,1,.3);
    }
    for(const b of run&&r.world?.blasts||[]){
      const key=b.at+'/'+Math.round(b.x*9);if(seenBlast.has(key)||now-b.at>500)continue;seenBlast.add(key);if(seenBlast.size>60)seenBlast.clear();
      const ground=floor(b);
      const explosive=b.kind==='bomb'||b.kind==='rocket'||b.kind==='mine';
      if(explosive)blasts.ignite(b,ground,t);
      impact(b.x,ground+.12,b.z,t,b.r,explosive?0xffa047:0xffe0a0,true);
      impact(b.x,ground+.9,b.z,t,explosive?3.4:1.8,0xffc070);
      if(!explosive)burst(q.set(b.x,ground+.2,b.z),t,light,22,2);
    }
    blasts.draw(t,reduceEffects,view.gentle,fast?frustum:null);
    for(const h of hits)if(h.o.visible){
      const k=(t-h.at)/(h.flat?.45:.24);if(k>=1){h.o.visible=false;continue}
      const e=1-(1-k)*(1-k);h.flash.visible=!h.flat;h.flash.scale.setScalar(h.size*(.7+1.1*e));h.flash.material.opacity=(1-k)*(1-k);
      h.fan.visible=!lowCombat&&!h.flat&&k<.8;
      if(h.fan.visible){
        h.fan.quaternion.copy(camera.quaternion);
        h.fan.rotateZ(.48*e);
        h.fan.scale.setScalar(h.size*(.23+.53*e));
        h.fan.material.opacity=(1-k/.8)**2;
      }
      h.ring.scale.setScalar(h.size*(h.flat?1:.5)*(.25+.75*e));h.ring.material.opacity=.85*(1-k);if(h.flat)h.ring.rotation.set(-Math.PI/2,0,0);else h.ring.quaternion.copy(camera.quaternion);
    }
    guards.forEach((guard,i)=>{
      const state=run&&r.world?.guards?.[i];
      guard.update(state,now,t,dt,r?.meId,lowCombat);
      const casting=state&&(state.mode==='wind'||state.mode==='rest');
      if(detail(guard.asset,run&&guard.visible&&!casting?guard.position.distanceToSquared(eye):0,23*23))simplified++;
    });
    const windy=run?r.tricks?.indexOf(1):-1,gust=windy>=0?vaultMap.wind(left):null;
    streaks.forEach((m,i)=>{
      m.visible=!!gust&&(!reduceEffects||i%2===0);if(!m.visible)return;
      const l=Math.hypot(gust.x,gust.z)||1,ux=gust.x/l,uz=gust.z/l,s=((t*9+i*3.1)%15)-7.5,w0=((i*37%22)/22-.5)*12;
      const gx=gardens[windy].x+ux*s-uz*w0,gz=gardens[windy].z+uz*s+ux*w0;
      m.position.set(gx,floor({x:gx,z:gz})+.4+(i%6)*.38,gz);m.rotation.y=-Math.atan2(uz,ux);m.scale.x=1.1+.5*l;m.material.opacity=.5*Math.min(1,l/1.4)*(1-Math.abs(s)/7.5);
    });
    let sparkCount=0;
    for(const m of sparks)if(m.visible){
      const a=m.userData;
      m.position.x+=a.x*dt;m.position.z+=a.z*dt;m.position.y+=a.vy*dt;
      a.vy-=13*dt;m.rotation.z+=dt*9;
      if(t-a.time>.6){m.visible=false;continue}
      m.updateMatrix();
      particles.setMatrixAt(sparkCount,m.matrix);
      particles.setColorAt(sparkCount++,a.color);
    }
    particles.visible=sparkCount>0;
    particles.count=sparkCount;
    if(sparkCount)particles.instanceMatrix.needsUpdate=particles.instanceColor.needsUpdate=true;
    phase=r?.phase;
    // Keep shadows on a fixed budget at any display cadence. On phones the
    // scenery's shadows are kept and only redrawn after a few steps.
    if(kit.sun.castShadow){
      if(level.tier===2?pulse(phone||reduceEffects?15:30):shadowAt.distanceToSquared(focus)>12||pulse(.25)){renderer.shadowMap.needsUpdate=true;shadowAt.copy(focus);kit.follow(focus)}
    }
    // Spread CPU preparation over lobby frames. Never build extra models in combat.
    if(!run&&performance.now()-ms<12){
      if(warm.length)gearPool.warm(warm.pop());
      else if(!guards.some(g=>rigs.warm(g.asset,true))){
        for(const a of actors.values())if(rigs.warm(a.model,false))break;
      }
    }
    frame++;
    kit.optimize(camera,run?frustum:null);
    kit.filterCourt(phase5&&run?frustum:null,kit.sun.castShadow&&renderer.shadowMap.needsUpdate);
    kit.impostors(camera);
    try{
      if(fast){
        for(const a of actors.values()){
          jointMatrices(a.model,phase5);
          renderRig(a.model,a.root,false,a.rig.position.y);
        }
        for(const g of guards){
          jointMatrices(g.asset,phase5);
          renderRig(g.asset,g,true);
        }
      }
      if(run)drawAuras(renderer,camera,actors,ms,phase5);
      if(run)field.begin(actors,frustum);
      if(run)batches.begin(camera,pods,chests);
      if(run&&phase5)weapons.begin(actors);
      const finished=finish?.on&&level.tier>0&&view.graphics!=='performance';
      if(finished)finish.render(scene,camera);else renderer.render(scene,camera);
      canvas.dataset.finish=finished?'on':'off';
    }finally{
      if(run&&phase5)weapons.end();
      if(run)batches.end();
      if(run)field.end();
      if(fast)rigs.end();
    }
    if(!canvas.dataset.ready&&renderer.info.render.calls>0&&!renderer.getContext().isContextLost()){
      canvas.dataset.ready='yes';
    }
    if(frame>20&&canvas.dataset.ready)prebuild?.(ms);
    if(frame===1||frame%15===0){
      canvas.dataset.calls=renderer.info.render.calls;canvas.dataset.triangles=renderer.info.render.triangles;
    }
    if(benchmark)return {simplified,surfaceBytes:kit.sizes[+!!phase5],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
  }
  if(benchmark){
    renderer.info.autoReset=false;
    return {draw,format:()=>kit.maps.format,async ready(){
      await Promise.all([kit.maps.ready(),kit.comparison.ready,make.armouryReady(),make.treasureReady,...guards.map(g=>g.ready),
        ...Array.from(actors.values(),a=>a.readyAsset)]);
      const models=[...Array.from(actors.values(),a=>a.model),...guards.map(g=>g.asset)];
      await Promise.all(models.map(prepareDetail));
      if(models.some(m=>!m?.levels?.length)||!loaded||pods.some(p=>!p.parts)||chests.some(c=>!c.parts))
        throw Error('Some match models failed to load. Reload to retry.');
    }};
  }
  // Draw visible geometry first. Compiling every hidden effect before the
  // first frame can leave the entry screen waiting indefinitely on mobile;
  // prebuild() makes them between frames afterwards.
  requestAnimationFrame(draw);
}
