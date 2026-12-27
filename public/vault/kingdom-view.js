import {healingAreas,springLift} from './healing.js';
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
    }).catch(()=>{loading=null;trigger.textContent=shot===14?'Activate spring':'Activate pad'}).finally(()=>{trigger.disabled=false});
    trigger.disabled=true;
  }
  function showLaunch(now){
    if(shot!==11){runner.visible=false;return}
    const ms=now-launchAt,age=ms/1000;
    const playing=launchAt>0&&ms<1160;
    runner.visible=!!fox&&!still;
    const d=direction*(launchAt===0?-2.65:ms<0?Math.max(-2.65,-.48+age*3.94):Math.min(2.65,-.48+age*2.7));
    const h=Math.max(0,age*(12.4-10.9*age));
    runner.position.set(pad.x-.8*d,0,pad.z-.6*d);
    const actor={x:runner.position.x,z:runner.position.z,y:h,vy:ms<0?0:12.4-age*21,
      bounce:playing&&ms>=0?launchAt:0,bouncePad:3};
    const heights=kit.jumpPads(pads,playing?[actor]:[],now,still);
    if(!runner.visible)return;
    runner.position.y=Math.max(h,heights[3]*(1-T.MathUtils.smoothstep(Math.abs(d),.65,1.46)));
    runner.rotation.y=direction===1?-2.15:1.15;
    const flying=playing&&ms>=0&&ms<1140;
    idle.weight=0;
    walk.weight=playing&&!flying?1:0;
    jump.weight=flying?1:0;
    walk.time=now*.0015%walk.getClip().duration;
    jump.time=flying?ms/1140*jump.getClip().duration:0;
    fox.mixer.update(0);
  }

  function showHealing(now){
    if(shot!==14)return;
    const ms=now-healAt,travel=still?0:815;
    const d=healAt?2.85*(1-Math.min(1,ms/(travel||1))):2.85;
    const elapsed=ms-travel*(1-vaultMap.springRadius/2.85);
    const hp=healAt?Math.min(100,36+Math.max(0,elapsed)*.03):36;
    runner.visible=!!fox;
    runner.position.set(spring.x+.8*d,0,spring.z+.6*d);
    runner.rotation.y=-2.21-1.61*T.MathUtils.smoothstep(healAt?ms:0,travel,travel+360);
    if(still&&healAt){runner.position.set(spring.x,0,spring.z);runner.rotation.y=-3.82}
    const {x,z}=runner.position;
    runner.position.y=springLift(runner.position);
    const healing=healAt&&elapsed>=0&&hp<100?now-elapsed:0;
    const pad={owner:healing?'fox':null,until:hp===100?now-elapsed+64000/30+vaultSimulation.SPRING_COOLDOWN:0};
    updateHealing({world:{springs:[pad]},players:[{id:'fox',x,y:0,z,hp,healing}]},now,camera,still);
    if(!fox)return;
    walk.weight=healAt&&d>0&&!still?1:0;
    idle.weight=1-walk.weight;jump.weight=0;
    idle.time=still?0:now*.001%idle.getClip().duration;
    walk.time=now*.0015%walk.getClip().duration;
    fox.mixer.update(0);
  }
  const target=new T.Vector3(),offset=new T.Vector3(),axis=new T.Vector3(0,1,0);
  let shot=0,drag=0,turn=0,dirty=true;
  const trigger=document.querySelector('#trigger');
  let previewUntil=0;
  trigger.onclick=()=>{
    if(shot===14){
      healAt=performance.now();
      if(still)for(let i=0;i<=10;i++)setTimeout(()=>{dirty=true},2150+i*1000);
    }else if(shot===11){
      if(launchAt&&performance.now()-launchAt<1160&&!still)return;
      if(launchAt)direction*=-1;
      launchAt=performance.now()+(still?0:550);
    }
    else previewUntil=performance.now()+1350;
    dirty=true;
    setTimeout(()=>{dirty=true},1360);
  };
  function choose(index){
    healAt=0;updateHealing(null);
    trigger.hidden=index!==14&&index!==10&&index!==11;
    trigger.textContent=index===14?'Heal fox':index===11?(still?'Activate pad':'Launch fox'):'Activate boost';
    trigger.disabled=false;
    if(index===14||index===11&&!still)loadRunner();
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
    else if(shot===14){target.set(spring.x,1.48,spring.z);offset.set(3.75,2.66,-4.82)}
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
    camera.position.copy(offset).applyAxisAngle(axis,turn).add(target);
    camera.fov=2*Math.atan(Math.tan((shot?27:15)*Math.PI/180)*Math.max(1,1.59/camera.aspect))*180/Math.PI;
    camera.updateProjectionMatrix();camera.lookAt(target);
    showLaunch(now);showHealing(now);
    kit.update({t,now,previewUntil,bankAge:still?Infinity:t%6,dt:.03,eye:camera.position,aim:camera.position,focus:target,tricks:[1,0,3,2],run:false});
    bosses.forEach((o,i)=>o.update({x:i?10:-10,z:-1.85,mode:'hunt',hp:200,lives:3,steps:0,angle:i?-.35:.35,at:0},now,t,.03,'',still));
    renderer.render(scene,camera);
  }
  draw(performance.now());document.querySelector('p').hidden=true;
}
start().catch(e=>{console.error(e);document.querySelector('p').textContent='Could not load the map. Check WebGL and reload.'});
