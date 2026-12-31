const assert=require('node:assert/strict');
const R=require('../../../lib/heist-rules');
const spots=[[18,20],[50,14],[82,24],[14,55],[86,58],[30,86],[70,84]].map(([x,y])=>({x:x/100,y:y/100}));
let events=0,timeoutBallots=0,approaches=0,trails=0,cameras=0;
let botChecks=0,paths=0,wins=0,votes=0,matches=0,meetings=0;
const sites=[...R.W.STATIONS,...R.W.TRANSPORT,...R.W.JOINTS,R.W.EMERGENCY,R.W.CCTV];
let circuits=0,completed=0,delayed=0;
async function verify(){
for await(const line of require('node:readline').createInterface({input:process.stdin})){
 const a=JSON.parse(line);
 if(a.approach){require("./approach.cjs")(a);approaches++;continue;}
 if("eventCase" in a){
   const clock=Date.now;
   try{
     let now=100000;
     Date.now=()=>now;
     const players=Array.from({length:6},(_,id)=>({id,team:id===1?"thief":"staff",alive:true,
       pos:id===4?R.W.CCTV:{x:[245,240,250,690,240,240][id],y:240},jobs:[{done:false}]}));
     players[4].camera={until:125000};
     const room={phase:"live",step:1,players,bodies:[],events:[]};
     R.knockout(room,players[1],{step:1,targetId:2});
     now+=a.eventCase;
     const event=R.view(room,players[a.observer]).events[0];
     assert.equal(a.caption,!!event);
     if(event&&a.eventCase<1200){
       assert.equal(a.x,event.x);assert.equal(a.y,event.y);
       assert(Math.abs(a.radius-(18+a.eventCase*.02))<1e-5);
       assert(Math.abs(a.opacity-(1-a.eventCase/1200))<1e-6);
     }else assert.equal(a.opacity,0);
     events++;
   }finally{Date.now=clock;}
   continue;
 }
 if("trailCase" in a){
   const clock=Date.now;
   try{
     let now=100000;
     Date.now=()=>now;
     const players=Array.from({length:6},(_,id)=>({id,team:id===1?"thief":"staff",alive:true,
       pos:{x:id===0?a.x:id===2?240.5:240,y:240},jobs:[{done:false}]}));
     const room={phase:"live",step:1,players,bodies:[],events:[]};
     R.knockout(room,players[1],{step:1,targetId:2});
     players[0].alive=!a.ghost;
     if(a.dark)room.sabotage={kind:"lights",until:120000};
     now+=a.trailCase;
     const view=R.view(room,players[0]);
     assert.equal(a.vision,view.me.vision);
     const visible=view.trails;
     assert.equal(a.prints.length,4*visible.length);
     a.prints.forEach(({x,y,opacity},i)=>{
       const t=visible[0];
       assert.equal(x,t.x+t.dx*i*9+(i%2?3:-3));
       assert.equal(y,t.y+t.dy*i*9);
       assert(Math.abs(opacity-(1-(now-t.at)/18000))<1e-6);
     });
     trails++;
   }finally{Date.now=clock;}
   continue;
 }
 if("cameraCase" in a){
   const clock=Date.now;
   try{
     let now=100000;
     Date.now=()=>now;
     const me=a.players[0],victim=a.players[2];
     const room={phase:"live",step:1,players:a.players,bodies:[{playerId:victim.id,...victim.pos}]};
     R.camera(room,me,{step:1});
     now+=a.cameraCase;
     const view=R.view(room,me);
     assert.deepEqual(a.nearby,view.nearby.map(p=>p.id));
     assert.deepEqual(a.feed,view.me.camera?.players.map(({id,bag})=>({id,bag}))??null);
     assert.equal(a.ready,now>=view.me.cameraAt);
     assert.equal(view.bodies.length,0);
     cameras++;
   }finally{Date.now=clock;}
   continue;
 }
 if(a.repairCase){require("./repairs.cjs")(a);continue;}
 if("statue" in a){require("./statues.cjs")(a);continue;}
 if("guideCase" in a){
   const route=R.W.route(sites[a.guideCase],sites[2],a.door<0?[]:[R.W.DOORS[a.door].id]);
   assert.deepEqual(a.points,route.slice(1).map(({x,y})=>({x,y})));
   let length=0,next=(a.seconds*24)%13,n=0;
   for(let i=1;i<route.length;i++){
     const from=route[i-1],dx=route[i].x-from.x,dy=route[i].y-from.y;
     const span=Math.hypot(dx,dy);
     if(!span)continue;
     const angle=Math.atan2(dx,-dy);
     if(!length)assert(Math.abs(Math.sin((a.angle-angle)/2))<1e-6);
     for(;next<length+span&&n<90;next+=13){
       const mark=a.arrows[n],k=(next-length)/span;
       assert(Math.hypot(mark.x-from.x-k*dx,mark.y-from.y-k*dy)<1e-5);
       assert(Math.abs(Math.sin((mark.heading-angle)/2))<1e-6);
       assert(Math.abs(mark.alpha-(.35+.65*Math.max(0,Math.sin(a.seconds/.26-n*.7))))<1e-6);
       n++;
     }
     length+=span;
   }
   assert.equal(a.arrows.length,n);
   assert.equal(a.distance,Math.max(1,Math.round(length/10)));continue;
 }
 if("routeCase" in a){require("./routes.cjs")(a);continue;}
 if(a.bot){require("./bots.cjs")(a);botChecks++;continue;}
 if('path' in a){
   const {d,j,k,path}=a;
   const route=R.W.route(sites[j],sites[k],d<0?[]:[R.W.DOORS[d].id]);
   assert.deepEqual(path,route?.slice(1).map(({x,y})=>({x,y}))??null);paths++;continue;
 }
 if('bad' in a){
   const players=Array.from({length:a.bad+a.good},(_,i)=>({alive:true,team:i<a.bad?'thief':'staff'}));
   assert.equal(a.winner,R.win({players,joints:[{done:a.done>=1},{done:a.done>=2}]}));wins++;continue;
 }
 if(a.delayed){
   const clock=Date.now;
   try{
     let now=30000;
     Date.now=()=>now;
     const players=Array.from({length:a.delayed},(_,i)=>({id:String(i),alive:true,team:i===1?'thief':'staff',jobs:[{done:false}]}));
     const room={players,step:0,chat:[],history:[],phase:'discussion',deadline:now+a.seconds*1000};
     now=room.deadline-1;R.tick(room);assert.equal(room.phase,'discussion');
     now++;R.tick(room);assert.equal(room.phase,'voting');assert.equal(room.deadline-now,25000);
     if(a.submitted)R.vote(room,players[0],{step:room.step,targetId:'1'});
     now=room.deadline+(a.submitted?5000:0);R.tick(room);
     assert.equal(room.phase,'verdict');
     assert.deepEqual(room.verdict.ballots.map(b=>Number(b.target??-1)),a.ballots);
     assert.equal(room.deadline-now,a.duration);
     delayed++;
   }finally{Date.now=clock;}
   continue;
 }
 if(a.timeoutBallot){
   const clock=Date.now;
   try{
     let now=20000;
     Date.now=()=>now;
     const players=Array.from({length:a.timeoutBallot},(_,i)=>({id:String(i),alive:true,team:i===1?'thief':'staff',jobs:[{done:false}]}));
     const room={players,step:0,chat:[],history:[]};
     R.beginVote(room);
     for(const [i,v] of a.votes.entries())R.vote(room,players[i+1],{step:room.step,targetId:v<0?null:String(v)});
     now+=24999;R.tick(room);
     assert.equal(room.phase,'voting');
     now++;R.tick(room);
     assert.equal(room.phase,'verdict');
     assert.equal(room.verdict.ballots[0].target,null);
     assert.equal(Number(room.verdict.out??-1),a.removed);
     assert.equal(room.deadline-now,8000);
     timeoutBallots++;
   }finally{Date.now=clock;}
   continue;
 }
 if(a.votes){
   const electorate=a.votes.map((_,i)=>String(i));
   const room={players:electorate.map(id=>({id,team:'staff',alive:true})),electorate,
     votes:a.votes.map(i=>i<0?null:String(i)),history:[],chat:[],step:0};
   R.resolveVote(room);assert.equal(a.why,room.verdict.reason);assert.equal(a.removed,Number(room.verdict.out??-1));votes++;continue;
 }
 if(a.reason){
   const room={players:a.players,joints:a.joints,recovery:a.recovery,phase:'live',step:1};
   const winner=R.win(room);
   assert.equal(a.winner,winner);
   R.finish(room,winner);
   assert.equal(a.reason,room.reason);
   assert.deepEqual({done:a.publicDone,total:a.publicTotal},room.publicProgress);
   const roles=R.view(room,room.players[0]).roles;
   assert.deepEqual(a.champions,roles.filter(p=>p.team===winner).map(p=>p.id));
   assert.deepEqual(a.roles,roles.map(p=>p.role[0].toUpperCase()+p.role.slice(1)));
   matches++;meetings+=a.meetings;continue;
 }
 const {r,ok,kind,target,right,answers,hits}=JSON.parse(line);
 if(r){assert.equal(R.W.circuitValid(r),ok);circuits++;continue;}
 const puzzle={left:target,right,sequence:target,spots:target?.map(i=>spots[i])};
 assert(R.proofValid({kind:['wires','memory','scan','circuit'][kind],puzzle},kind===2?hits:answers));
 completed++;
}
require("./routes.cjs").finish();
require("./repairs.cjs").finish();
require("./statues.cjs").finish();
assert.equal(delayed,18);assert.equal(timeoutBallots,8);
assert.equal(approaches,240);
assert.equal(trails,48);assert.equal(events,30);
assert.equal(cameras,5);
assert.equal(circuits,4096);
assert.equal(completed,400);
assert.deepEqual([paths,wins,votes,matches],[176,108,500,48]);
assert.equal(botChecks,800);console.log({delayed,botChecks,circuits,completed,paths,wins,votes,matches,meetings});
}
verify().catch(e=>{console.error(e);process.exitCode=1;});
