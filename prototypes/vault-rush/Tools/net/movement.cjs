// Generate golden trajectories from the unmodified browser/server simulation.
const {change,advance}=require('../../../../lib/vault');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const start=1700000000000;
const cases=[];
function trace(name,initial,turns,n=60){
 const p={id:'pilot',name:'Test'},r={players:[p],hostId:p.id,phase:'lobby'};
 change(r,p,{action:'start'},start-3000);
 Object.assign(r,{loot:[],chests:[],tricks:[0,0,0,0]});
 Object.assign(r.world,{hz:60,pads:[],crates:[],guards:[]});
 Object.assign(p,initial);
 const base={...p},samples=[];
 let x=0,z=0,seq=0;
 for(let k=1;k<=n;k++){
   const op=turns[k]?.[2]||'';
   if(turns[k])[x,z]=turns[k];
   const at=start+Math.round(k*1000/60);
   advance(r,{pilot:{at,x,z,face:0,seq:op?++seq:seq,op}},at);
   if(k%5===0)samples.push([k,...[p.x,p.z,p.y,p.dx,p.dz,p.vy].map(v=>+(v||0).toFixed(5))]);
 }
 cases.push({name,base,turns,samples});
}
trace('turn',{}, {1:[1,0],23:[0,1],42:[0,0]});
trace('double dash',{}, {1:[1,0,'jump'],15:[1,0,'jump'],25:[1,0,'jump']});
trace('slide',{}, {1:[0,1],12:[0,1,'slide'],48:[0,0]});
trace('stun',{dx:7,stun:start+310},{1:[-1,0]});
trace('charge',{bag:205},{1:[1,0,'charge'],32:[1,0,'smash']});
trace('wall',{x:28.1,z:0,y:.7,vy:1},{1:[0,1]},18);
trace('stairs',{z:-18,y:.3},{1:[0,-1]},45);
const flat={x:-7,z:0};
for(const [name,turns] of Object.entries({
 punch:{20:[1,0,"punch"]},airPunch:{10:[1,0,"jump"],15:[1,0,"punch"]},
 smashSlide:{5:[1,0,"charge"],40:[1,0,"smash"],45:[1,0,"slide"]},
 punchSlide:{20:[1,0,"punch"],25:[1,0,"slide"]},
 slidePunch:{6:[1,0,"slide"],20:[1,0,"punch"]}
}))trace(name,flat,{1:[1,0],...turns});
if(process.argv.includes('--seeded')){
 let seed=43;
 const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 const ops=['punch','slide','charge','smash','jump'];
 for(let i=0;i<1000;i++){
   const at=5+next()%12;
   trace('pair'+i,flat,{1:[1,0],[at]:[1,0,ops[i%5]],[at+1+next()%12]:[1,0,ops[Math.floor(i/5)%5]]},35);
 }
 process.stdout.write(JSON.stringify({start,cases}));return;
}
const data=JSON.stringify({start,cases})+'\n';
const file=path.join(__dirname,'../../Unity6/Assets/Resources/Steps.json');
if(process.argv.includes('--write'))fs.writeFileSync(file,data);else assert.equal(data,fs.readFileSync(file,'utf8'));
console.log('Web movement samples',cases.map(x=>x.name));
