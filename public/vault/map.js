// All distances are in world units. A plank disappears in the final minute.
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
  const gardenRadius=7.6;
  const routes=gardens.flatMap((end,i)=>[i,(i+1)%4].map(index=>{
    const a=islands[index],dx=end.x-a.x,dz=end.z-a.z,length=Math.hypot(dx,dz);
    const at=(d,w=0)=>({x:a.x+(dx*d-dz*w)/length,z:a.z+(dz*d+dx*w)/length});
    return {a,end,at,length,angle:Math.atan2(-dz,dx),pad:at(6.9),dx:dx/length,dz:dz/length};
  }));
  // The match has three acts. The vault wakes at 1:30, and the way out opens
  // in the final minute.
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
  const crates=gardens.map((_,i)=>around(i,Math.PI,3.3));
  const docks=gardens.map((_,i)=>around(i,0,5));
  const kind=(tricks,i)=>tricks?.[i]??i;
  // Ember tiles glow for 1.6 seconds, drop for 1.8, then return.
  const tilePhase=(k,left)=>(left+k*1500)%9000;
  const tile=(k,left)=>{const t=tilePhase(k,left);return t<1800?2:t<3400?1:0};
  const HOLE=1.12;
  const gardenSize=left=>left>45000?gardenRadius:Math.max(6.25,gardenRadius-1.35*(45000-left)/30000);
  // Wind sweeps across its garden for 1.7 of every 5 seconds.
  function wind(left){
    const t=left%5000;
    if(t>1700)return null;
    const a=Math.floor(left/5000)*2.4,push=2.7*Math.sin(Math.PI*t/1700);
    return {x:Math.cos(a)*push,z:Math.sin(a)*push};
  }
  const gardenAt=p=>gardens.findIndex(g=>(p.x-g.x)**2+(p.z-g.z)**2<gardenRadius**2);
  const origin={x:0,z:0};
  const shrines=axes.map((_,i)=>point(i,14));
  // Node 0 is the bank, 1–4 the islands and 5–8 the gardens.
  const nodes=[origin,...islands,...gardens],sizes=[4.4,4.1,4.1,4.1,4.1,gardenRadius,gardenRadius,gardenRadius,gardenRadius];
  const links=nodes.map(()=>[]);
  for(let i=0;i<4;i++)for(const [a,b] of [[0,i+1],[i+1,i+5],[(i+1)%4+1,i+5]]){links[a].push(b);links[b].push(a)}
  const hops=nodes.map((_,from)=>{
    const next=nodes.map(()=>from),seen=new Set([from]),queue=[];
    for(const n of links[from]){next[n]=n;seen.add(n);queue.push(n)}
    while(queue.length){const at=queue.shift();for(const n of links[at])if(!seen.has(n)){seen.add(n);next[n]=next[at];queue.push(n)}}
    return next;
  });
  function region(p){
    let best=0,near=Infinity;
    for(let i=0;i<nodes.length;i++){const d=Math.hypot(p.x-nodes[i].x,p.z-nodes[i].z)-sizes[i];if(d<near){near=d;best=i}}
    return best;
  }
  // Aim along the bridges: line up with the next crossing before stepping on it.
  function toward(p,goal){
    const from=region(p),to=region(goal);
    if(from===to&&Math.hypot(p.x-nodes[from].x,p.z-nodes[from].z)<sizes[from])return goal;
    const next=from===to?from:hops[from][to];
    let a=nodes[from],b=nodes[next];
    if(from===to){
      // Already past the halfway point of a bridge into the goal's platform.
      let line=Infinity;
      for(const n of links[from]){
        const q=nodes[n],l=Math.hypot(q.x-b.x,q.z-b.z),off=Math.abs((p.x-b.x)*(q.z-b.z)-(p.z-b.z)*(q.x-b.x))/l;
        const along=((p.x-b.x)*(q.x-b.x)+(p.z-b.z)*(q.z-b.z))/l;
        if(along>0&&off<line){line=off;a=q}
      }
    }
    const l=Math.hypot(b.x-a.x,b.z-a.z),ux=(b.x-a.x)/l,uz=(b.z-a.z)/l;
    const along=(p.x-a.x)*ux+(p.z-a.z)*uz,off=(p.x-a.x)*uz-(p.z-a.z)*ux;
    const ahead=Math.min(l,Math.max(0,along)+(Math.abs(off)>.8?0.15:1.6));
    return {x:a.x+ux*ahead,z:a.z+uz*ahead};
  }
  function bankTarget(p){
    // Follow a bridge instead of pointing across the void from a garden.
    if(Math.max(Math.abs(p.x),Math.abs(p.z))<4.4||Math.min(Math.abs(p.x),Math.abs(p.z))<1.5)return origin;
    let nearest=islands[0];
    for(const hub of islands)if(distance(p,hub)<distance(p,nearest))nearest=hub;
    for(const b of routes){
      if(b.a===nearest&&distance(p,b.end)<gardenRadius){
        const offset=Math.abs((p.z-nearest.z)*b.dx-(p.x-nearest.x)*b.dz);
        if(offset>1.5)return b.at(b.length-5);
      }
    }
    return nearest;
  }
  const trap=(i,left)=> left>0 && (left+i*1600)%6600 < 1350;
  const gap=(i,left)=>left<60000-i*12000;
  function floor(p,left,tricks) {
    if (distance(p,origin)<4.4) return 0;
    for(let i=0;i<4;i++){
      if(distance(p,shrines[i])<1.44) return 1;
      if(distance(p,islands[i])<4.1) return 0;
      const [x,z]=axes[i], along=p.x*x+p.z*z;
      if (Math.abs(p.z*x-p.x*z)<1.55 && along>3 && along<9 && (!gap(i,left)||Math.abs(along-6)>1.04)) return 0;
    }
    const size=gardenSize(left);
    for(let i=0;i<4;i++){
      const g=gardens[i];
      if((p.x-g.x)**2+(p.z-g.z)**2>=size**2)continue;
      if(kind(tricks,i)===3)for(let k=0;k<6;k++)if(tile(k,left)===2&&distance(p,ring(i,k))<HOLE)return -5;
      return 0;
    }
    for(const b of routes){
      const x=p.x-b.a.x,z=p.z-b.a.z,d=x*b.dx+z*b.dz;
      if(d>3&&d<b.length-6&&Math.abs(z*b.dx-x*b.dz)<2)return 0;
    }
    return -5;
  }
  // Commands use the simulation clock. Keep the direction that was active
  // before a turn, even when both were delivered in a single request.
  function direction(samples,at) {
    for(let i=samples.length-1;i>=0;i--)if(samples[i].at<=at)return samples[i];
    return origin;
  }
  // A full sack is heavy. Everyone can catch a greedy player.
  const load=bag=>bag>=200?.78:bag>=100?.89:1;
  function velocity(input,carrying,bag=0) {
    const length=Math.hypot(input.x,input.z);
    if(!length)return origin;
    const scale=(carrying?3.05:4.65*load(bag))/length;
    return {x:input.x*scale,z:input.z*scale};
  }
  return {VERSION:3,LENGTH,WAKE,RUN,DOCK,HOLE,TRICKS,act,ring,mushrooms,crates,docks,kind,tile,tilePhase,gardenSize,wind,gardenAt,nodes,region,toward,load,outward,
    bankTarget,gardens,gardenRadius,routes,jackpot,direction,velocity,axes,origin,islands,shrines,point,distance,floor,trap,gap};
})();
if(typeof module!=='undefined') module.exports=vaultMap;
