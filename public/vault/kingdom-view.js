import * as T from '/vendor/three-0.170.0.module.min.js';
import {scenery} from './scenery.js';
import {props} from './props.js';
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
  kit.jumpPads(pads,[],0);
  const target=new T.Vector3(),offset=new T.Vector3(),axis=new T.Vector3(0,1,0);
  let shot=0,drag=0,turn=0,dirty=true;
  const trigger=document.querySelector('#trigger');
  let previewUntil=0;
  trigger.onclick=()=>{
    previewUntil=performance.now()+1350;
    dirty=true;
    setTimeout(()=>{dirty=true},1360);
  };
  function choose(index){
    trigger.hidden=index!==10;
    previewUntil=0;
    shot=index;turn=0;dirty=true;
    camera.near=shot ? .24 : 3;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===shot));
    buttons[shot].scrollIntoView({block:"nearest",inline:"nearest"});
    if(!shot){target.set(0,-4,3);offset.set(0,68,131)}
    else if(shot===1){target.set(0,9.4,-26);offset.set(0,-3.4,32)}
    else if(shot===2){target.set(-40,4,-40);offset.set(21,-2.4,21)}
    else if(shot===10){target.set(16.5,.45,6.3);offset.set(-6.3,3.1,-2.2)}
    else if(shot===11){target.set(21,.65,9);offset.set(2.1,1.15,-2.45)}
    else if(shot===12){target.set(0,-4,28);offset.set(5,6,24)}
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
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let last=-Infinity;
  function draw(now){
    requestAnimationFrame(draw);
    if(!dirty&&(still||now-last<1000/30-1))return;
    dirty=false;last=now;
    const t=still?1:now/1000;
    camera.position.copy(offset).applyAxisAngle(axis,turn).add(target);
    camera.fov=2*Math.atan(Math.tan((shot?27:15)*Math.PI/180)*Math.max(1,1.59/camera.aspect))*180/Math.PI;
    camera.updateProjectionMatrix();camera.lookAt(target);
    kit.update({t,now,previewUntil,bankAge:still?Infinity:t%6,dt:.03,eye:camera.position,aim:camera.position,focus:target,tricks:[1,0,3,2],run:false});
    bosses.forEach((o,i)=>o.update({x:i?10:-10,z:-1.85,mode:'hunt',hp:200,lives:3,steps:0,angle:i?-.35:.35,at:0},now,t,.03,'',still));
    renderer.render(scene,camera);
  }
  draw(performance.now());document.querySelector('p').hidden=true;
}
start().catch(e=>{console.error(e);document.querySelector('p').textContent='Could not load the map. Check WebGL and reload.'});
