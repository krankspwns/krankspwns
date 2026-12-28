import {world} from './world.js';

const {rotations,casts,startCast,replayCastStep}=vaultSimulation;
const skills=[...rotations.golden,...rotations.obsidian];
const el=id=>document.getElementById(id);
const p={id:'fox',av:'fox',name:'Fox',hp:100,score:0,bag:0,angle:0,y:0,x:0,z:0};
const room={phase:'run',players:[p],meId:p.id,tricks:[0,1,2,3],flare:[],loot:[],chests:[],
  world:{hz:60,solidGear:true,chargedGear:true,expedition:true,islandRush:true,
    springs:vaultMap.springs.map(()=>({owner:null,until:0})),pads:[],crates:vaultMap.crates.map((_,i)=>({i})),blasts:[]}};
const view={yaw:0,pitch:0,chase:true,graphics:'balanced',gentle:false,castCamera:true,optimize:true,
  width:Math.max(960,Math.min(1920,Math.round(innerWidth*devicePixelRatio/2)*2))};
const params=new URLSearchParams(location.search);
const collection=params.get('highlights')==='six'?['rocket','rush','beam','crystal','blink','dimension']:
  params.has('highlights')?['judgment','titan','barrage','gravity']:null;
const highlights=collection?.map(key=>skills.indexOf(key));
const playLabel=highlights?'Play '+highlights.length:'Play all';
let index=Math.max(0,skills.indexOf(params.get('skill')||(collection?.[0]||'titan'))),clock=100000,guard,impact,game;
let simulated,stage,first,tick;
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,loop=params.has('loop'),speed=1,frame=0,last;
const buttons=skills.map((skill,i)=>{
  const button=document.createElement('button');
  button.textContent=casts[skill].cue.split(' · ')[0];
  button.dataset.number=String(i+1).padStart(2,'0');
  button.onclick=()=>{loop=true;select(i);play(true)};
  el(rotations.golden.includes(skill)?'golden':'obsidian').append(button);
  return button;
});
function select(i){
  index=i;
  const skill=skills[i],kind=rotations.golden.includes(skill)?'golden':'obsidian';
  const close=casts[skill].jump;
  Object.assign(p,{x:close?.95:3,z:close?.5:skill==='blink'?-1.8:1.8,hit:0,hp:100,up:(p.up||0)+1});
  first=simulated=clock;tick=0;
  Object.assign(p,{dx:0,dz:0,vy:0,y:0,stun:0,grounded:clock});
  if(skill==='rush'||skill==='beam'){p.x=1;p.z=.35}
  if(skill==='crystal'){p.x=1.65;p.z=2.25}
  guard={kind,cycle:rotations[kind].indexOf(skill),x:-p.x,z:-p.z,steps:0,target:p.id,lives:3,hp:150};
  if(skill==='rush'||skill==='beam'){guard.x=-5;guard.z=-1}
  // Reuse the server's target lock, hit zones and travel paths.
  startCast(guard,p,clock);
  // Start the fox inside the rim of the pull so its direction is visible.
  if(skill==='gravity'){p.x+=1.5;p.z+=.45}
  impact=guard.until;
  // Physics sees one Guardian. The renderer reserves the first slot for Gold.
  stage={...room,world:{...room.world,guards:[guard]}};
  p.angle=guard.angle-Math.PI;
  room.world.guards=kind==='golden'?[guard]:[null,guard];
  buttons.forEach((button,n)=>button.setAttribute('aria-pressed',String(n===i)));
  el('title').textContent=buttons[i].textContent;
  el('arena').dataset.kind=kind;
  el('progress').max=casts[skill].wind+1350;
  el('list').textContent=loop?playLabel:'Loop this';
}
function draw(){
  while(first+Math.round((tick+1)*1000/60)<=clock){
    const previous=simulated;
    simulated=first+Math.round(++tick*1000/60);
    replayCastStep(stage,guard,p,simulated,(simulated-previous)/1000);
  }
  room.tick=clock;room.start=clock-30000;room.end=clock+210000;
  game.draw(clock);
  el('progress').value=clock-impact+casts[guard.skill].wind;
}
function step(time){
  if(last!=null)clock+=Math.min(time-last,100)*speed;
  last=time;
  if(clock>=impact+1350){
    const next=highlights?highlights[(highlights.indexOf(index)+1)%highlights.length]:(index+1)%skills.length;
    select(loop?index:next);
  }
  draw();
  frame=requestAnimationFrame(step);
}
function play(on){
  cancelAnimationFrame(frame);last=null;paused=!on;
  el('play').textContent=on?'Pause':'Play';
  if(on)frame=requestAnimationFrame(step);
}
async function setup(){
  select(index);
  game=world(el('stage'),document.createElement('div'),()=>({room,view,now:clock}),null,true);
  draw();await game.ready();draw();
  el('loading').hidden=true;el('controls').disabled=false;
  el('play').onclick=()=>play(paused);
  el('list').onclick=()=>{loop=!loop;el('list').textContent=loop?playLabel:'Loop this';play(true)};
  el('speed').onclick=()=>{speed=speed===1?.5:1;el('speed').textContent=speed===1?'1×':'½×'};
  document.addEventListener('visibilitychange',()=>{last=null});
  play(!paused);
}
setup().catch(error=>{console.error(error);el('loading').textContent='Could not load the arena. Reload to try again.'});
