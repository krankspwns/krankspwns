// All distances are in world units. The arena is one solid floor: a round
// main ring that opens into four corner gardens, with a wall all the way round.
// Bump VERSION with any rule or map change: a live server on an older version
// is skipped until it redeploys, and the run stays on HTTP.
const vaultMap = (() => {
  const axes = [[1,0],[0,1],[-1,0],[0,-1]];
  const radius = 12;
  const distance = (a,b) => Math.hypot(b.x-a.x,b.z-a.z);
  function point(i,along,across=0) {
    const [x,z]=axes[i];
    return {x:x*along-z*across,z:z*along+x*across};
  }
  const islands=axes.map((_,i)=>point(i,radius));
  // Each outer garden joins two neighbouring shrines, creating a circuit.
  const gardens=axes.map((_,i)=>point(i,17,17));
  const gardenRadius=7.6,arenaRadius=19.4;
  const routes=gardens.flatMap((end,i)=>[i,(i+1)%4].map(index=>{
    const a=islands[index],dx=end.x-a.x,dz=end.z-a.z,length=Math.hypot(dx,dz);
    const at=(d,w=0)=>({x:a.x+(dx*d-dz*w)/length,z:a.z+(dz*d+dx*w)/length});
    return {a,end,at,length,angle:Math.atan2(-dz,dx),pad:at(6.9),dx:dx/length,dz:dz/length};
  }));
  // The match has three acts. The vault wakes at 1:30, and the airship
  // arrives in the final minute.
  const LENGTH=240000,WAKE=150000,RUN=60000,DOCK=42000;
  const act=left=>left>WAKE?0:left>RUN?1:2;
  // Small crowns move between gardens until the Guardian takes the Royal Crown.
  const jackpot=(start,now)=>LENGTH-(now-start)<=WAKE?-1:Math.floor(Math.max(0,now-start)/30000)%4;
  // Each match deals the four garden tricks to different corners.
  const TRICKS=['bounce','wind','ice','ember'];
  const outward=i=>Math.atan2(gardens[i].z,gardens[i].x);
  const around=(i,angle,r)=>({x:gardens[i].x+r*Math.cos(outward(i)+angle),z:gardens[i].z+r*Math.sin(outward(i)+angle)});
  const ring=(i,k)=>around(i,Math.PI/6+k*Math.PI/3,4.6);
  const mushrooms=gardens.map((_,i)=>[0,1,2].map(k=>around(i,k*Math.PI*2/3,2.9)));
  // Gadgets sit in the gardens, weapons on the four plazas around the bank.
  const crates=[...gardens.map((_,i)=>around(i,Math.PI,3.3)),...gardens.map((_,i)=>({x:Math.cos(outward(i))*10.2,z:Math.sin(outward(i))*10.2,weapon:true}))];
  const docks=gardens.map((_,i)=>around(i,0,5));
  const kind=(tricks,i)=>tricks?.[i]??i;
  // Ember tiles glow for 1.6 seconds, then burn for 1.8.
  const tilePhase=(k,left)=>(left+k*1500)%9000;
  const tile=(k,left)=>{const t=tilePhase(k,left);return t<1800?2:t<3400?1:0};
  const HOLE=1.12;
  // Wind sweeps across its garden for 1.7 of every 5 seconds.
  function wind(left){
    const t=left%5000;
    if(t>1700)return null;
    const a=Math.floor(left/5000)*2.4,push=2.7*Math.sin(Math.PI*t/1700);
    return {x:Math.cos(a)*push,z:Math.sin(a)*push};
  }
  const gardenAt=p=>gardens.findIndex(g=>(p.x-g.x)**2+(p.z-g.z)**2<gardenRadius**2);
  const origin={x:0,z:0};
  // One spring off each shrine path, clear of the vents and garden gates.
  const springs=axes.map((_,i)=>point(i,10.1,10.1)),springRadius=1.85;
  const onSpring=p=>p.y<=.05&&springs.some(s=>(p.x-s.x)**2+(p.z-s.z)**2<=springRadius**2);
  const shrines=axes.map((_,i)=>point(i,14));
  // Places worth running to when the Guardian is close.
  const nodes=[origin,...islands,...gardens];
  const inside=(p,margin=0)=>Math.hypot(p.x,p.z)<=arenaRadius-margin||gardens.some(g=>distance(p,g)<=gardenRadius-margin);
  // Slide along the wall: the nearest point that is still in the arena.
  function contain(p,margin=.5){
    if(inside(p,margin))return p;
    let best,near=Infinity;
    for(const [c,r] of [[origin,arenaRadius],...gardens.map(g=>[g,gardenRadius])]){
      const d=distance(c,p),out=d-(r-margin);
      if(out<near){near=out;const k=(r-margin-1e-6)/d;best={x:c.x+(p.x-c.x)*k,z:c.z+(p.z-c.z)*k}}
    }
    return best;
  }
  // Straight there, except through a garden's gateway when a wall is between.
  function toward(p,goal){
    const from=gardenAt(p),to=gardenAt(goal);
    if(from===to)return goal;
    const gate=i=>({x:gardens[i].x*.72,z:gardens[i].z*.72});
    if(from>=0&&distance(p,gate(from))>1.2)return gate(from);
    return to>=0&&distance(p,gate(to))>1.2&&distance(p,gardens[to])>distance(gate(to),gardens[to])?gate(to):goal;
  }
  const bankTarget=()=>origin;
  const trap=(i,left)=> left>0 && (left+i*1600)%6600 < 1350;
  // Shrines are a raised step. Everything else is level ground.
  const floor=p=>shrines.some(s=>distance(p,s)<1.44)?1:0;
  // Commands use the simulation clock. Keep the direction that was active
  // before a turn, even when both were delivered in a single request.
  function direction(samples,at) {
    for(let i=samples.length-1;i>=0;i--)if(samples[i].at<=at)return samples[i];
    return origin;
  }
  // A full sack is heavy. Everyone can catch a greedy player.
  const load=bag=>bag>=200?.78:bag>=100?.89:1;
  function velocity(input,bag=0) {
    const length=Math.hypot(input.x,input.z);
    if(!length)return origin;
    const scale=4.65*load(bag)/length;
    return {x:input.x*scale,z:input.z*scale};
  }
  // Counterweight ferries run on the same clock on both sides of the socket.
  const ferry=(i,ms)=>point(i,7+3.2*Math.sin(ms*.00115+i*Math.PI),-4.9);
  const passages=axes.map((_,i)=>point(i,17.45));
  const drops=axes.map((_,i)=>point(i,5.65,0));
  return {VERSION:11,ferry,passages,drops,springs,springRadius,onSpring,LENGTH,WAKE,RUN,DOCK,HOLE,TRICKS,act,ring,mushrooms,crates,docks,kind,tile,tilePhase,wind,gardenAt,nodes,toward,inside,contain,arenaRadius,load,outward,
    bankTarget,gardens,gardenRadius,routes,jackpot,direction,velocity,axes,origin,islands,shrines,point,distance,floor,trap};
})();
if(typeof module!=='undefined') module.exports=vaultMap;
