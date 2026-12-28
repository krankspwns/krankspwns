import {gpuTimer} from './gpu-timer.js';
import {world} from './world.js';

// Scripted snapshots, without a live room, network jitter or bot decisions.
const players=['fox','samurai','ninja','fairy','cat','panda','rabbit','dragon','tiger','oni','wizard','elephant'].map((av,i)=>({
  id:String(i),av,name:av,item:['hammer','spear','net','magnet','bomb','bubble'][i%6],
  y:0,hp:100,bag:0,score:0,angle:0,side:i%2,run:1000,
  aura:i%3===1?{kind:Math.floor(i/3),until:0}:null
}));
const guards=['golden','obsidian'].map((kind,i)=>({
  kind,x:i?6:-6,z:-9,angle:0,lives:3,hp:150,steps:0,target:String(i+2),
  skill:i?'beam':'judgment',zones:[{x:i?4:-4,z:1,r:i?1.45:3.8}]
}));
const room={phase:'run',players,meId:'0',tricks:[0,1,2,3],flare:[],
  world:{hz:60,solidGear:true,chargedGear:true,expedition:true,islandRush:true,guards,
    springs:vaultMap.springs.map(()=>({owner:null,until:0})),pads:[],crates:vaultMap.crates.map((_,i)=>({i})),blasts:[]},
  loot:Array.from({length:48},(_,i)=>({x:i%12*2-11,z:Math.floor(i/12)*5-10,value:[10,25,50][i%3]})),
  chests:[-10,-4,4,10].map((x,i)=>({x,z:4,hp:100,tier:i%2}))};
const view={yaw:0,pitch:-.26,chase:true,graphics:'balanced',gentle:false};
const canvas=document.querySelector('canvas'),button=document.querySelector('button'),status=document.querySelector('[role=status]');
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const size=document.querySelector('select');
const requested=new URLSearchParams(location.search).get('width');
if(Array.from(size.options).some(o=>o.value===requested))size.value=requested;
let now=100000,interrupted=false,game;
function draw(on,elapsed,clock,warm=false){
  now=100000+clock;room.tick=now;room.start=now-14000;room.end=now+226000;
  const t=elapsed/1000;
  view.optimize=on;
  for(const [i,p] of players.entries()){
    const a=t*2+i;
    if(p.aura)p.aura.until=now+18000;
    p.x=i?((i-1)%4-1.5)*4.6+Math.sin(a)*1.5:Math.sin(t*1.57);
    p.z=i?9-6.5*Math.floor((i-1)/4)+Math.cos(a):14;
    p.dx=3*Math.cos(a);p.dz=-2*Math.sin(a);
    p.swing=now-(elapsed+i*181)%1100;p.weapon=p.item;p.swingAngle=0;
  }
  for(const [i,g] of guards.entries()){
    const age=(elapsed+900+i*360)%2000;
    g.mode=age<1500?'wind':'rest';
    g.at=now-age+(age<1500?0:1500);g.until=g.at+(age<1500?1500:500);
  }
  const age=elapsed%800;
  room.world.blasts=!warm&&age<500?[{x:Math.floor(elapsed/800)%2?4:-4,z:6,r:2.6,kind:'bomb',at:Math.round(now-age)}]:[];
  return game.draw(clock);
}

function metrics(frames){
  const times=frames.map(f=>f.ms).sort((a,b)=>b-a);
  const mean=list=>list.reduce((sum,n)=>sum+n,0)/list.length;
  const gpu=frames.map(f=>f.gpu).filter(Number.isFinite).sort((a,b)=>a-b);
  const js=frames.map(f=>f.js).sort((a,b)=>a-b);
  const percentile=(list,p)=>list.length?list[Math.ceil(list.length*p)-1].toFixed(2)+' ms':'—';
  return [
    (1000/mean(times)).toFixed(1),
    times.length<100?'—':(1000/mean(times.slice(0,Math.ceil(times.length*.01)))).toFixed(1),
    times[Math.floor(times.length*.05)].toFixed(1)+' ms',
    times[0].toFixed(1)+' ms',
    percentile(gpu,.5),percentile(gpu,.95),percentile(js,.5),
    Math.round(mean(frames.map(f=>f.triangles))).toLocaleString(),
    Math.round(mean(frames.map(f=>f.calls))),
    (frames[0].surfaceBytes/1048576).toFixed(2)+' MiB'
  ];
}
async function run(){
  size.disabled=button.disabled=true;interrupted=false;
  view.width=Number(size.value);
  const gl=canvas.getContext('webgl2');
  let timer;
  const samples=[[],[]];
  for(const cell of document.querySelectorAll('td'))cell.textContent='—';
  try{
    timer=gpuTimer(gl);
    for(const [pass,on] of [false,true,true,false].entries()){
      status.textContent='Pass '+(pass+1)+' / 4 · '+(on?'After':'Before');
      for(let i=0;i<3;i++)draw(on,0,await tick(),true);
      const start=await tick();
      let time=start;
      do{
        const sample={};
        const render=()=>{
          const begin=performance.now(),result=draw(on,time-start,time);
          sample.js=performance.now()-begin;
          return result;
        };
        const stats=timer?timer.measure(sample,render):render();
        const next=await tick();
        if(interrupted||gl.isContextLost()||!stats?.simplified)throw Error('Interrupted');
        if(gl.drawingBufferWidth!==view.width||gl.drawingBufferHeight!==view.width/2)
          throw Error('Size unavailable');
        if(next>time)samples[+on].push(Object.assign(sample,stats,{ms:next-time}));
        time=next;
      }while(time-start<4000);
      for(let i=0;timer&&timer.collect()&&i<8;i++)await tick();
      const scores=metrics(samples[+on]);
      document.querySelectorAll('tbody tr').forEach((row,i)=>row.cells[on?2:1].textContent=scores[i]);
    }
    button.textContent='Run again';
    const timing=timer?'GPU samples '+samples.map(s=>s.filter(f=>f.gpu).length).join(' / '):'GPU timer unavailable';
    status.textContent=timing+' · '+samples.map(s=>s.length).join(' / ')+' frames · '+(samples.some(s=>s.length<100)?'Fewer than 100 frames. 1% low unavailable.':'Browser refresh limits apply.');
  }catch(error){
    status.textContent=error.message==='Size unavailable'?'This render size is unavailable. Choose a smaller size.':
      'Test interrupted. Keep this tab visible and retry.';
  }finally{timer?.dispose();size.disabled=button.disabled=false}
}
async function setup(){
  game=world(canvas,document.createElement('div'),()=>({room,view,now}),null,true);
  draw(false,0,performance.now(),true);
  await game.ready();
  draw(true,950,performance.now());
  document.querySelector('#format').textContent=game.format();
  size.disabled=button.disabled=false;button.onclick=run;
  size.onchange=()=>{
    for(const cell of document.querySelectorAll('td'))cell.textContent='—';
    status.textContent='New size selected · Run the test again';
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupted=true});
  status.textContent='Four 4-second passes · Keep this tab visible';
}
setup().catch(error=>{console.error(error);status.textContent='Could not load the match. Reload to retry.'});
