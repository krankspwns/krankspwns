// A local, deterministic preview. No rooms, live tickets or server calls.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {duelFrame,duelRig,combatFX,skills} from './duel.js';
import {obsidianMoves} from './obsidian-skills.js';
import {goldenMoves} from './golden-skills.js';
import {armorBreak,armorFrame} from './armor-break.js';
import {duelSound} from './duel-audio.js';
import {props} from './props.js';
import {guardian} from './guardian.js';

const canvas=document.querySelector('canvas'),status=document.querySelector('output');
async function start(){
 const scene=new T.Scene(),renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;
 const studio=new T.Scene();studio.background=new T.Color(0x77758d);
 function strip(x,y,z,w,h,c,v){
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(v)}));o.position.set(x,y,z);o.lookAt(0,0,0);studio.add(o)
 }
 strip(-4,4,4,4,5,0xffeecc,7);strip(4,2,4,2,6,0xfffaff,5);strip(0,6,0,5,1,0xffffff,6);strip(2,3,-4,4,6,0xab77ff,9);strip(-5,1,-2,2,5,0x6699ff,9);strip(0,-3,4,6,1,0xff8833,2);
 const pmrem=new T.PMREMGenerator(renderer),env=pmrem.fromScene(studio).texture;pmrem.dispose();
scene.environment=env;
const make=props(scene,{bevel:()=>new T.BoxGeometry(),M:{wood:{map:null},panel:{map:null,normalMap:null}}},true);
const models=['golden','obsidian'].map(k=>guardian(scene,make,k,true));
if(!(await Promise.all(models.map(o=>o.ready))).every(Boolean))throw Error('model unavailable');
const key=new T.DirectionalLight(0xffdfbc,1.74);key.position.set(-5,6,5);scene.add(key);
const rim=new T.DirectionalLight(0x9466ff,2.5);rim.position.set(3,3,-5);scene.add(rim);

for(const s of [-1,1]){
 const base=new T.Mesh(new T.CylinderGeometry(3.35,3.45,.18,72),new T.MeshStandardMaterial({color:0x28203d,roughness:.34,metalness:.45}));base.position.set(3.88*s,-.1,0);scene.add(base);
 const ring=new T.Mesh(new T.TorusGeometry(3.24,.024,6,72),new T.MeshBasicMaterial({color:s===1?0xc06cff:0xffb641}));ring.rotation.x=Math.PI/2;ring.position.set(s*3.88,0,0);scene.add(ring);
 const glow=new T.PointLight(s===1?0x992bff:0xf36f00,26,7);
 glow.position.set(s*3.88,1,-1.8);scene.add(glow);
}
const bridge=new T.Mesh(new T.BoxGeometry(4,.21,5.2),new T.MeshStandardMaterial({color:0x302742,metalness:.42,roughness:.36}));
bridge.position.y=-.14;scene.add(bridge);
const camera=new T.OrthographicCamera(-8,8,5,-5,.1,80);
camera.position.set(0,6,18);camera.lookAt(0,2.95,0);
const labels=document.querySelector('section p');
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/h;
 const ratio=Math.min(devicePixelRatio,2,1560/w);
 renderer.setSize(w*ratio,h*ratio,false);
 const half=Math.max(8,4.22*aspect);
 camera.right=half;camera.left=-half;camera.top=half/aspect;camera.bottom=-camera.top;
 camera.updateProjectionMatrix();
 labels.style.width=777/half+'%';labels.style.left=(50-388.5/half)+'%';
}
new ResizeObserver(resize).observe(canvas);
resize();
const nav=document.querySelector('nav'),rotate=nav.querySelector('[value=turn]');
nav.hidden=false;
let angle=0,spin=false,drag,action='',at=0,lives=3,last=0;
const gentle=matchMedia('(prefers-reduced-motion: reduce)').matches;
const rigs=models.map(duelRig),fx=combatFX(scene,models,gentle),sound=duelSound();
const obsidian=obsidianMoves(scene,models,make,gentle);
const golden=goldenMoves(scene,models,make,gentle);
const breaks=models.map(o=>armorBreak(scene,o,make,gentle));
const audio=document.querySelector('#audio'),slow=document.querySelector('#speed');
let speed=1,enabled=true,elapsed=0,stamp=0,phase='';
audio.onclick=()=>{
 enabled=!enabled;audio.textContent=enabled?'Sound on':'Sound off';
 audio.setAttribute('aria-pressed',enabled);
 if(!enabled)sound.stop();
};
slow.onclick=()=>{
 speed=speed===1?.4:1;
 slow.setAttribute('aria-pressed',speed<1);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.stop()});
function toggle(on){
 spin=on;rotate.textContent=spin?'Pause':'Rotate';
}
canvas.onpointerdown=e=>{
 toggle(false);drag={x:e.clientX,angle};canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
 if(drag)angle=drag.angle+(e.clientX-drag.x)*8/canvas.clientWidth;
};
canvas.onlostpointercapture=()=>drag=null;
canvas.onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   toggle(false);angle+=e.key==='ArrowLeft'?-.22:.22;e.preventDefault();
 }
};
const hint=()=>status.textContent=lives+(lives===1?' life':' lives')+' · Drag to turn';
hint();
nav.onclick=e=>{
 const next=e.target.value;
 if(!next)return;
 if(next==='turn')return toggle(!spin);
 if(action==='break')return;
 action=next;at=stamp=performance.now();elapsed=0;phase='';
 sound.stop();
 if(skills[next]||next==='break'){
   toggle(false);
   if(enabled)sound.arm();
 }
 status.textContent=e.target.textContent;
};
const guards=models.map((_,i)=>{
 const x=i?3.88:-3.88;
 return {x,z:0,steps:0,target:'viewer',zones:[{x,z:1,r:2.6}]};
});
function draw(now){
 requestAnimationFrame(draw);
 const dt=Math.min(.1,(now-last)/1000);last=now;
 if(spin)angle+=dt*.85;
 const age=now-at;
 let frame=null;
 const skill=skills[action];
 if(skill){
   // The preview owns its clock. If a device stalls, show contact and recoil
   // instead of jumping from the windup directly into the recovery pose.
   const next=elapsed+Math.max(0,now-stamp)*speed/1000;
   const contact=skill.wind+.035,reaction=skill.wind+skill.hit+.09;
   if(elapsed+.0001<contact&&next>contact+.08)elapsed=contact;
   else if(elapsed+.0001<reaction&&next>reaction+.12)elapsed=reaction;
   else elapsed=next;
   stamp=now;
   if(elapsed>=skill.wind+skill.end){
     action='';sound.stop();hint();
   }else{
     frame=duelFrame(action,elapsed);
     sound.play(frame,speed);
     if(phase!==frame.phase){
       phase=frame.phase;
       status.textContent=skill.title+' · '+phase;
     }
   }
 }
 let armor=null;
 if(action==='break'){
   const next=elapsed+Math.max(0,now-stamp)*speed/1000;
   const release=lives===1?.82:.46;
   // Preserve the instant the plates release even after a long frame.
   elapsed=elapsed<release&&next>release+.1?release+.035:next;
   stamp=now;
   armor=armorFrame(lives,elapsed);
   if(armor.over){
     armor=null;action='';lives=lives===1?3:lives-1;sound.stop();hint();
   }else{
     sound.breakArmor(armor,speed);
     if(phase!==armor.stage){phase=armor.stage;status.textContent=phase}
   }
 }
 const shake=gentle?0:(armor?.impact||frame?.flash||0)*(action==="dimension" ? .025 : .099);
 camera.position.x=shake*Math.sin(now*.145);
 const lift=({judgment:1.98,barrage:1.01,dimension:1.54,crystal:.63})[action]||0;
 camera.position.y=6+shake*Math.cos(now*.113)+lift*(frame?.face||0);
 const wide=armor?armor.charge*(1-T.MathUtils.smoothstep(armor.t,.9,armor.final?2.32:1.43)):0;
 labels.style.opacity=frame?1-frame.face:1-wide;
 const zoomOut=({beam:.035,judgment:.36,barrage:.22,meteor:.26,dimension:.29,gravity:.09,crystal:.14,blink:.08})[action]??(skill?.golden ? .045 : .17);
 camera.zoom=frame?1-zoomOut*frame.face:1-.12*wide;
 camera.updateProjectionMatrix();

 if(action==='hit'&&age>500){action='';hint()}
 golden.reset();
 models.forEach((o,i)=>{
  const g=guards[i];
  g.angle=angle+(i?-.23:.23);g.at=at;g.until=at;
  g.lives=armor?.showLives??lives;
  g.mode='hunt';

  g.hp=action==='hit'||armor?.t<0?78:200;
  g.hit=action==='hit'?at:0;g.skill=action;
  const caster=frame&&skill.caster===i;
  if(frame&&!caster&&frame.hit>=0)g.hit=now-frame.hit*1000-(action==="dimension" ? 178 : frame.skill.golden||frame.skill.obsidian ? 116 : 0);
  o.position.x=g.x;
  o.update(g,now,now/1000,dt,'viewer',gentle);
  if(frame){
    // Blend to a three-quarter duel view by the shortest arc.
    const facing=i?(frame.beam?-.69:-1.23):1.23;
    const delta=facing-g.angle;
    o.rotation.y=g.angle+Math.atan2(Math.sin(delta),Math.cos(delta))*frame.face;
  }
  rigs[i](frame,caster,gentle);
  breaks[i](armor);
 });
 golden.draw(frame);
 obsidian(frame);
 fx(frame?.skill.golden||frame?.skill.obsidian?null:frame);
 renderer.render(scene,camera);
}
requestAnimationFrame(draw);
}
start().catch(()=>{status.textContent='Could not load both models. Check WebGL and reload.'});
