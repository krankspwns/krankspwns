// A local, deterministic preview. No rooms, live tickets or server calls.
import * as T from '/vendor/three-0.170.0.module.min.js';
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
const nav=document.querySelector('nav'),rotate=nav.querySelector('button');
nav.hidden=false;
let angle=0,spin=false,drag,action='',at=0,lives=3,last=0;
const gentle=matchMedia('(prefers-reduced-motion: reduce)').matches;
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
 action=next;at=performance.now();
 status.textContent=action==='break'?(lives===1?'Final defeat':'Armor shattered'):e.target.textContent;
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
 const duration=({meteor:1500,slam:950,rift:1250})[action];
 if(action==='break'&&age>1050){lives=lives===1?3:lives-1;action='';hint()}
 if(action==='hit'&&age>500||duration&&age>duration+1350){action='';hint()}
 models.forEach((o,i)=>{
  const g=guards[i];
  g.angle=angle+(i?-.23:.23);g.at=at;g.until=at+(duration||0);
  g.lives=action==='break'?lives-1:lives;
  g.mode=action==='break'?(lives===1?'dead':'daze'):duration?(age<duration?'wind':'rest'):'hunt';
  if(g.mode==='rest')g.at=g.until;
  g.hp=action==='break'?0:action==='hit'?78:200;
  g.hit=action==='hit'||action==='break'?at:0;g.skill=action;
  o.update(g,now,now/1000,dt,'viewer',gentle);
 });
 renderer.render(scene,camera);
}
requestAnimationFrame(draw);
}
start().catch(()=>{status.textContent='Could not load both models. Check WebGL and reload.'});
