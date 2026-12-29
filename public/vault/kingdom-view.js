import {healingAreas,springLift,springRecoil} from './healing.js';
import * as T from '/vendor/three-0.170.0.module.min.js';
import {scenery} from './scenery.js';
import {props} from './props.js';
import {character,standAt} from '/avatars3d/studio.js';
import {guardian} from './guardian.js';

const canvas=document.querySelector('canvas'),buttons=[...document.querySelectorAll('nav button')];
async function start(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.02;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.32,340);
  const kit=scenery(scene,renderer,false,true,true),make=props(scene,kit,true);
  const bosses=['golden','obsidian'].map(kind=>guardian(scene,make,kind,true));
  kit.setTier(2);
  scene.fog.density=.0019;
  const pads=[-1,1].flatMap(s=>[ {x:21*s,z:9},{x:10*s,z:24},{x:23*s,z:-8} ]);
  const runner=new T.Group(),pad=pads[3];
  scene.add(runner);runner.visible=false;
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const updateHealing=healingAreas(scene,false),spring=vaultMap.springs[0];
  let healAt=0,idle,fox,walk,jump,loading,launchAt=0,direction=1;
  function loadRunner(){
    if(loading){trigger.disabled=!fox;return}
    loading=character('fox').then(model=>{
      fox=model;standAt(fox,1.72);runner.add(fox.scene);
      idle=fox.mixer.clipAction(fox.animations.find(a=>a.name==='Idle')).play();
      walk=fox.mixer.clipAction(fox.animations.find(a=>a.name==='Walk')).play();
      jump=fox.mixer.clipAction(fox.animations.find(a=>a.name==='Jump')).play();
      dirty=true;
    }).catch(()=>{loading=null;trigger.textContent=shot===15?'Fox unavailable':shot===14?'Activate spring':'Activate pad'}).finally(()=>{if(shot!==14)trigger.disabled=shot===15&&!fox});
    trigger.disabled=true;
  }
  const ascent=vaultSimulation.PAD_SPEED/21,peak=10.5*ascent*ascent;
  const flight=ascent+Math.sqrt(peak/14);
  function showLaunch(now){
    if(shot!==11){runner.visible=false;return}
    const ms=now-launchAt,age=ms/1000;
    const playing=launchAt>0&&ms<flight*1000;
    runner.visible=!!fox&&!still;
    const d=direction*(launchAt===0?-2.65:ms<0?Math.max(-2.65,-.48+age*3.94):Math.min(2.65,-.48+age*3.13/flight));
    const gravity=age<ascent?21:28;
    const h=playing?Math.max(0,peak-.5*gravity*(age-ascent)**2):0;
    target.y=2.71+Math.max(0,h-2);
    runner.position.set(pad.x-.8*d,0,pad.z-.6*d);
    const actor={x:runner.position.x,z:runner.position.z,y:h,vy:h>0?(ascent-age)*gravity:0,
      bounce:playing&&ms>=0?launchAt:0,bouncePad:3};
    const heights=kit.jumpPads(pads,playing?[actor]:[],now,still);
    if(!runner.visible)return;
    runner.position.y=Math.max(h,heights[3]*(1-T.MathUtils.smoothstep(Math.abs(d),.65,1.46)));
    runner.rotation.y=direction===1?-2.15:1.15;
    const flying=playing&&ms>=0;
    idle.weight=0;
    walk.weight=playing&&!flying?1:0;
    jump.weight=flying?1:0;
    walk.time=now*.0015%walk.getClip().duration;
    jump.time=flying?age/flight*jump.getClip().duration:0;
    fox.mixer.update(0);
  }

  const visitor=new T.Group();
  scene.add(visitor);visitor.visible=false;
  let panda,pandaIdle,pandaWalk,visitorLoad,demo;
  function loadVisitor(){
    visitorLoad??=character('panda').then(model=>{
      panda=model;standAt(model,1.68);visitor.add(model.scene);
      pandaIdle=model.mixer.clipAction(model.animations.find(a=>a.name==='Idle')).play();
      pandaWalk=model.mixer.clipAction(model.animations.find(a=>a.name==='Walk')).play();
      dirty=true;
    }).catch(()=>{visitorLoad=null});
    trigger.disabled=true;
    Promise.all([loading,visitorLoad]).then(()=>{if(shot===14)trigger.disabled=false});
  }
  function resetDemo(){
    const patient={id:'fox',x:spring.x+1.12,z:spring.z+.84,y:0,hp:16};
    const rival={id:'panda',x:spring.x-.8,z:spring.z-.6,y:0,hp:100,dx:0,dz:0};
    demo={players:[patient,rival],world:{springs:vaultMap.springs.map(()=>({owner:null,until:0}))},tick:0};
  }
  function showHealing(now){
    visitor.visible=shot===14&&!!panda;
    if(shot===16){
      const until=healAt?healAt+(still?0:760):now+760;
      updateHealing({world:{springs:[{until,owner:null}]},players:[]},now,camera,still);
      return;
    }
    if(shot!==14)return;
    const [patient,rival]=demo.players;
    const duration=healAt?Math.max(0,now-healAt):0;
    // Script movement only. Use the same fixed-step contact and recovery as a match.
    const step=vaultSimulation.STEP,epoch=healAt+10000; // Begin out of combat.
    while(demo.tick+step<=Math.min(3200,duration)){
      demo.tick+=step;
      const t=demo.tick;
      const d=Math.max(0,1.4-t*.004);
      patient.x=spring.x+.8*d;patient.z=spring.z+.6*d;
      const stride=t>860&&t<=1220?.06:t>1460&&t<=2100?-.096:0;
      rival.x-=.8*stride;rival.z-=.6*stride;
      vaultSimulation.resolveSprings(demo,epoch+t,step/1000);
    }
    const clock=now+10000;
    updateHealing(demo,clock,camera,still);
    runner.visible=!!fox;
    runner.position.set(patient.x,springLift(patient),patient.z);
    runner.rotation.y=-2.21-1.61*T.MathUtils.smoothstep(duration,350,680);
    if(panda){
      const recoil=!still&&springRecoil(rival,clock);
      const pos=recoil||rival;
      visitor.position.set(pos.x,springLift(pos)+(recoil?.lift||0),pos.z);
      visitor.rotation.set(-(recoil?.lean||0),.927,0,'YXZ');
      pandaWalk.weight=!still&&((duration>860&&duration<1220)||(duration>1460&&duration<1920))?1:0;
      pandaIdle.weight=1-pandaWalk.weight;
      pandaWalk.time=now*.0018%pandaWalk.getClip().duration;
      pandaIdle.time=still?0:now*.001%pandaIdle.getClip().duration;
      panda.mixer.update(0);
    }
    if(!fox)return;
    walk.weight=healAt&&duration<350&&!still?1:0;
    idle.weight=1-walk.weight;jump.weight=0;
    idle.time=still?0:now*.001%idle.getClip().duration;
    walk.time=now*.0015%walk.getClip().duration;
    fox.mixer.update(0);
  }
  const target=new T.Vector3(),offset=new T.Vector3(),axis=new T.Vector3(0,1,0);
  let shot=0,drag=0,turn=0,dirty=true;
  const trigger=document.querySelector('#trigger');
  let previewUntil=0,brushAt=0;
  function showBrush(now){
    if(shot!==15||!fox||!brushAt||now-brushAt>1560)return [];
    const {beds:[bed],pad}=vaultMap.routes[0],d=(now-brushAt)*.004-3.12;
    const length=Math.hypot(pad.x,pad.z),dx=pad.x/length,dz=pad.z/length;
    const x=bed.x+dx*d-dz*.63,z=bed.z+dz*d+dx*.63;
    runner.visible=true;runner.position.set(x,0,z);runner.rotation.y=Math.atan2(dx,dz);
    idle.weight=jump.weight=0;walk.weight=1;
    walk.time=now*.0015%walk.getClip().duration;
    fox.mixer.update(0);
    return [{id:'fox',x,z,y:0,dx:4*dx,dz:4*dz,hp:100}];
  }
  trigger.onclick=()=>{
    if(shot===15)brushAt=performance.now();
    else if(shot===16){
      healAt=performance.now();
    }else if(shot===14){
      resetDemo();healAt=performance.now()-(still?700:0);
      if(still)for(let i=0;i<=10;i++)setTimeout(()=>{dirty=true},2140+i*1000);
    }else if(shot===11){
      if(launchAt&&performance.now()-launchAt<flight*1000&&!still)return;
      if(launchAt)direction*=-1;
      launchAt=performance.now()+(still?0:550);
    }
    else previewUntil=performance.now()+1350;
    dirty=true;
    setTimeout(()=>{dirty=true},1360);
  };
  function choose(index){
    healAt=0;updateHealing(null);
    brushAt=0;
    trigger.hidden=(index!==15||still)&&index!==16&&index!==14&&index!==10&&index!==11;
    trigger.textContent=index===15?'Run past flowers':index===16?'Replay recharge':index===14?'Test bubble':index===11?(still?'Activate pad':'Launch fox'):'Activate boost';
    trigger.disabled=false;
    if(index===14||(index===11||index===15)&&!still)loadRunner();
    if(index===14){resetDemo();loadVisitor()}
    launchAt=0;direction=1;
    kit.jumpPads(null,[],0);kit.jumpPads(pads,[],0);
    previewUntil=0;
    shot=index;turn=0;dirty=true;
    camera.near=shot ? .24 : 3;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===shot));
    buttons[shot].scrollIntoView({block:"nearest",inline:"nearest"});
    if(!shot){target.set(0,-4,3);offset.set(0,68,131)}
    else if(shot===1){target.set(0,9.4,-26);offset.set(0,-3.4,32)}
    else if(shot===2){target.set(-40,4,-40);offset.set(21,-2.4,21)}
    else if(shot===10){target.set(16.5,.45,6.3);offset.set(-6.3,3.1,-2.2)}
    else if(shot===11){target.set(21,2.71,9);offset.set(4.19,1.45,-5.55)}
    else if(shot===12){target.set(0,-4,28);offset.set(5,6,24)}
    else if(shot===16){target.set(spring.x,1.25,spring.z);offset.set(3.1,2.37,-3.98)}
    else if(shot===15){const bed=vaultMap.routes[0].beds[0];target.set(bed.x,.82,bed.z);offset.set(-1.58,1.07,2.44)}
    else if(shot===14){target.set(spring.x-.66,1.48,spring.z-.50);offset.set(4,2.62,-5.22)}
    else if(shot===13){target.set(34,2.5,42.8);offset.set(-2.8,1.2,-7.5)}
    else if(shot===9){target.set(0,4,-23);offset.set(14,3.7,12)}
    else if(shot===7){target.set(0,0,0);offset.set(0,15.5,24)}
    else if(shot===8){target.set(35,-5,34);offset.set(37,9,-19)}
    else{
      const g=vaultMap.gardens[[2,3,1,0][shot-3]];
      target.set(g.x,3.3,g.z);offset.set(-g.x*.18,13,-g.z*.67);
    }
    const size=shot?24:57;
    Object.assign(kit.sun.shadow.camera,{left:-size,right:size,top:size,bottom:-size,far:140});
    kit.sun.shadow.camera.updateProjectionMatrix();
    kit.sun.target.position.copy(target);kit.sun.position.copy(target).addScaledVector(kit.sunDir,68);
    renderer.shadowMap.needsUpdate=true;
  }
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas;
    renderer.setSize(w,h,false);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,1800/w));
    camera.aspect=w/h;dirty=true;
  }
  buttons.forEach((b,i)=>b.onclick=()=>choose(i));
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX};
  canvas.onpointermove=e=>{
    if(canvas.hasPointerCapture(e.pointerId)){turn+=(drag-e.clientX)*.007;drag=e.clientX;dirty=true}
  };
  window.addEventListener('resize',resize);resize();
  choose(Math.max(0,buttons.findIndex(b=>b.textContent.toLowerCase()===location.hash.slice(1).toLowerCase())));
  const compare=document.querySelector('#compare');
  let upgraded=true;
  compare.onclick=()=>{
    upgraded=!upgraded;
    kit.comparison.show(upgraded);
    compare.textContent=upgraded?'Show before':'Show after';
    dirty=true;
  };
  kit.comparison.ready.then(ok=>{compare.hidden=!ok;dirty=true});
  T.DefaultLoadingManager.onLoad=()=>{dirty=true};
  await Promise.all(bosses.map(o=>o.ready));
  let last=-Infinity;
  function draw(now){
    requestAnimationFrame(draw);
    if(!dirty&&(still||now-last<1000/30-1))return;
    dirty=false;last=now;
    const t=still?1:now/1000;
    showLaunch(now);
    camera.position.copy(offset).applyAxisAngle(axis,turn).add(target);
    camera.fov=2*Math.atan(Math.tan((shot?27:15)*Math.PI/180)*Math.max(1,1.59/camera.aspect))*180/Math.PI;
    camera.updateProjectionMatrix();camera.lookAt(target);
    showHealing(now);
    kit.update({t,now,people:showBrush(now),gentle:still,previewUntil,bankAge:still?Infinity:t%6,dt:.03,eye:camera.position,aim:camera.position,focus:target,tricks:[1,0,3,2],run:false});
    bosses.forEach((o,i)=>o.update({x:i?10:-10,z:-1.85,mode:'hunt',hp:vaultSimulation.GUARD_HP,lives:3,steps:0,angle:i?-.35:.35,at:0},now,t,.03,'',still));
    renderer.render(scene,camera);
  }
  draw(performance.now());document.querySelector('p').hidden=true;
}
start().catch(e=>{console.error(e);document.querySelector('p').textContent='Could not load the map. Check WebGL and reload.'});
