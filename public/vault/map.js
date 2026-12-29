// All distances are in world units. Four diagonal bridges link the citadel to the gardens.
// Bump VERSION with any rule or map change: a live server on an older version
// must support the active and incoming web builds before a release.
function createVaultMap(legacy=false,version=legacy?28:41){
  const offset=legacy?34:31;
  const axes = [[1,0],[0,1],[-1,0],[0,-1]];
  const radius = 12;
  const distance = (a,b) => Math.hypot(b.x-a.x,b.z-a.z);
  function point(i,along,across=0) {
    const [x,z]=axes[i];
    return {x:x*along-z*across,z:z*along+x*across};
  }
  const islands=axes.map((_,i)=>point(i,radius));
  // Each outer garden joins two neighbouring shrines, creating a circuit.
  const gardens=axes.map((_,i)=>point(i,offset,offset));
  const gardenRadius=11.4,arenaRadius=29.1;
  const routes=gardens.flatMap((end,i)=>[i,(i+1)%4].map(index=>{
    const a=islands[index],dx=end.x-a.x,dz=end.z-a.z,length=Math.hypot(dx,dz);
    const at=(d,w=0)=>({x:a.x+(dx*d-dz*w)/length,z:a.z+(dz*d+dx*w)/length});
    // Branch from the court, cross the trigger and bend into the avenue.
    const pad=at(6.9),scale=k=>({x:pad.x*k,z:pad.z*k});
    // Omit the two outer beds that would sit on the north stairway.
    const beds=[-1,1].map(side=>{
      const d=Math.hypot(pad.x,pad.z);
      const outside=side*(pad.x*end.z-pad.z*end.x)<0;
      const p=scale(1+(outside?1.95:-.65)/d);
      return {x:p.x-side*pad.z*2.57/d,z:p.z+side*pad.x*2.57/d};
    }).filter(p=>p.z>-16);
    const lane=[scale(.81),pad];
    const control=scale(1.32);
    for(let k=1;k<=16;k++){
      const t=k/16,u=1-t;
      const coord=key=>u*u*pad[key]+2*t*u*control[key]+t*t*end[key]*.51;
      lane.push({x:coord('x'),z:coord('z')});
    }
    return {a,end,at,length,angle:Math.atan2(-dz,dx),pad,lane,beds,dx:dx/length,dz:dz/length};
  }));
  const LENGTH=version>=31?300000:240000,WAKE=150000,RUN=60000;
  const act=left=>left>WAKE?0:left>RUN?1:2;
  // Pre-v29 rooms stop their crown rotation when the Guardians wake.
  const jackpot=(start,now)=>legacy&&LENGTH-(now-start)<=WAKE?-1:Math.floor(Math.max(0,now-start)/30000)%4;
  // Each match deals the four garden tricks to different corners.
  const TRICKS=['bounce','wind','ice','ember'];
  const outward=i=>Math.atan2(gardens[i].z,gardens[i].x);
  const around=(i,angle,r)=>({x:gardens[i].x+r*Math.cos(outward(i)+angle),z:gardens[i].z+r*Math.sin(outward(i)+angle)});
  const launchers=gardens.map((_,i)=>around(i,Math.PI-.41,5.5));
  const seals=version>=31?gardens.map(({x,z})=>({x,z})):gardens.map((_,i)=>around(i,Math.PI+.52,4.42));
  const powers=[
    {name:'Verdant',effect:version>=41?'Verdant robot':'+20% run speed',color:0x56ff95},
    {name:'Astral',effect:version>=41?'Astral robot':'1.5\u00d7 gem value',color:0xd784ff},
    {name:'Glacier',effect:version>=41?'Obsidian Guardian':'20% less damage',color:0x54eaff},
    {name:'Inferno',effect:version>=41?'Golden Guardian':'+20% damage',color:0xff873b}
  ];
  const sealAt=p=>seals.findIndex(s=>distance(s,p)<=1.3);
  const launcherAt=p=>launchers.findIndex(o=>distance(o,p)<1.48);
  const ring=(i,k)=>around(i,Math.PI/6+k*Math.PI/3,6.9);
  // One mixed loot pool for all sixteen crates.
  const crates=[...gardens.map((_,i)=>around(i,Math.PI,4.5)),
    ...gardens.map((_,i)=>({x:Math.cos(outward(i))*10.2,z:Math.sin(outward(i))*10.2})),
    ...axes.flatMap((_,i)=>[-6,6].map(w=>point(i,21,w)))];
  const PAD_COUNT=12;
  const kind=(tricks,i)=>tricks?.[i]??i;
  // Legacy ember tiles glow for 1.6 seconds, then burn for 1.8.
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
  // One spring off each shrine path, clear of the garden gates.
  const springs=axes.map((_,i)=>point(i,10.1,10.1)),springRadius=1.85;
  // Cut the sphere at -0.6 of its radius so the opening fits the spring rim.
  // The nearest planter collision starts 2.578 units from the centre.
  const springBubble={clearance:version>=41?.24:.38,radius:springRadius/.8,center:.13+.6*springRadius/.8};
  const onSpring=p=>p.y<=.05&&springs.some(s=>(p.x-s.x)**2+(p.z-s.z)**2<=springRadius**2);
  const shrines=axes.map((_,i)=>point(i,14));
  // Places worth running to when the Guardian is close.
  const nodes=[origin,...islands,...gardens];
  // Project into the nearest bridge frame. The ends overlap both circular
  // floors, so sliding past the join never snaps the runner across a gap.
  const floors=[origin,...gardens];
  const bridge={start:27,end:legacy?40:36,width:5.65};
  const along=p=>(Math.abs(p.x)+Math.abs(p.z))*Math.SQRT1_2;
  const across=p=>(Math.abs(p.x)-Math.abs(p.z))*Math.SQRT1_2;
  const inside=(p,margin=0)=>Math.hypot(p.x,p.z)<=arenaRadius-margin||
    (along(p)>=bridge.start&&along(p)<=bridge.end&&Math.abs(across(p))<=bridge.width-margin)||
    gardens.some(g=>distance(p,g)<=gardenRadius-margin);
  function contain(p,margin=.5){
    if(inside(p,margin))return p;
    const d=Math.max(bridge.start,Math.min(bridge.end,along(p)));
    const w=Math.max(margin-bridge.width+.000001,Math.min(bridge.width-margin-.000001,across(p)));
    let best={x:(p.x<0?-1:1)*(d+w)*Math.SQRT1_2,z:(p.z<0?-1:1)*(d-w)*Math.SQRT1_2};
    let near=distance(p,best);
    for(const c of floors){
      const r=(c===origin?arenaRadius:gardenRadius)-margin;
      const dist=distance(c,p),out=dist-r;
      if(out<near){near=out;const k=(r-1e-6)/dist;best={x:c.x+(p.x-c.x)*k,z:c.z+(p.z-c.z)*k}}
    }
    return best;
  }
  const gate=(p,d)=>({x:Math.sign(p.x)*d*Math.SQRT1_2,z:Math.sign(p.z)*d*Math.SQRT1_2});
  // Each deck and bridge is convex. Take a straight line on a shared
  // surface, otherwise steer through the overlap before changing surfaces.
  const central=p=>Math.hypot(p.x,p.z)<=arenaRadius-.49;
  const onBridge=p=>along(p)>=bridge.start&&along(p)<=bridge.end&&Math.abs(across(p))<=bridge.width-.49;
  function toward(p,goal){
    const home=central(p),dest=central(goal);
    if(home&&dest)return goal;
    const same=p.x*goal.x>0&&p.z*goal.z>0;
    if(same){
      if(onBridge(p)&&onBridge(goal))return goal;
      const outer=gardenAt(p);
      if(outer>=0&&outer===gardenAt(goal))return goal;
    }
    if(!home&&!onBridge(p))return gate(p,bridge.end-1);
    if(!home&&(!same||dest))return gate(p,27.5);
    if(!same||!onBridge(p))return gate(goal,27.5);
    return gate(goal,bridge.end-1);
  }
  const bankTarget=()=>origin;
  const trap=(i,left)=> left>0 && (left+i*1600)%6600 < 1350;
  // Blender reads these same dimensions. Sample a continuous incline through
  // the treads so moving downhill doesn't alternate between falling and landing.
  const levels={axis:26,half:3,radius:8.6,steps:8,run:.35,rise:.175,landing:1.6,
    offset:7.9,dais:{r:4.12,n:6,run:.3,rise:.16},lookout:{r:4.9,n:10,run:.3,rise:.16}};
  const climb=(p,d)=>Math.max(0,Math.min(p.n,(p.r-d)/p.run))*p.rise;
  function terrace({x,z}){
    const l=levels;
    // Each corner is a mirror of the first, regardless of the biome deal.
    if(Math.abs(x)>22&&Math.abs(z)>22){
      const dx=Math.abs(x)-gardens[0].x,dz=Math.abs(z)-gardens[0].z;
      return Math.max(climb(l.dais,Math.hypot(dx,dz)),climb(l.lookout,Math.hypot(dx-l.offset,dz-l.offset)));
    }
    if(z>=l.radius-l.axis)return 0;
    const d=l.radius-Math.hypot(Math.max(0,Math.abs(x)-l.half),Math.max(0,z+l.axis));
    const flight=l.steps*l.run;
    return (Math.min(flight,Math.max(0,d))+Math.min(flight,Math.max(0,d-flight-l.landing)))*l.rise/l.run;
  }
  const onShrine=p=>shrines.some(s=>distance(p,s)<1.44);
  const floor=p=>terrace(p)||(onShrine(p)?1:0);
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
  const passages=axes.map((_,i)=>point(i,arenaRadius-2));
  const drops=axes.map((_,i)=>point(i,5.65,0));
  // Local coordinates of the island models before the match rotates them.
  const grove=axes.map((_,type)=>{
    const objects=[];
    for(let k=0;k<20;k++){
      const a=k*Math.PI/10,dx=Math.sin(a),dz=Math.cos(a);
      if(-(dx+dz)*Math.SQRT1_2>.72||routes.some(r=>r.end===gardens[0]&&Math.abs(r.dx*dz-r.dz*dx)<.44&&r.dx*dx+r.dz*dz<0)||Math.abs(a-Math.PI/4)<.5)continue;
      const tree=type!==2&&(k%4===0||type===0&&k%4===1);
      if(!tree&&k%4<2)continue;
      const small=k%4===2,crystal=k%4===3&&(type===2||k%8===7);
      const d=small?9.05:8.85;
      objects.push({k,tree,crystal,x:offset+dx*d,z:offset+dz*d,r:tree?.38:small?.39:.63,h:tree?4:small?.35:crystal&&type===2?1.7:.9});
    }
    return objects;
  });
  const edgeSolids=gardens.map((_,i)=>grove.map(group=>group.map(o=>({...o,...point(i,o.x,o.z)}))));
  const courtSolids=routes.flatMap(({beds,pad})=>{
    const d=Math.hypot(pad.x,pad.z);
    return beds.map(p=>({...p,ux:pad.x/d,uz:pad.z/d,h:.96}));
  });
  for(let i=0;i<4;i++)for(const sign of [-1,1]){
    courtSolids.push({...point(i,14.95,sign*2.32),r:.43,h:3.2});
  }
  // Curved beds at the foot of the vault, following the balcony arc in kingdom.py.
  const balcony=[];
  for(const sign of [-1,1])for(let k=0;k<15;k++){
    const a=k*.107;
    balcony.push({x:sign*(7.9+8.1*Math.cos(a)),z:-34.5+5.7+6.2*Math.sin(a),r:.57,h:1.94});
  }
  const northSolids=courtSolids.concat(balcony);
  // Rounded player against a post or a planter's oriented footprint.
  // Preserve tangential movement so a diagonal approach slides along the edge.
  function collide(next,y,tricks){
    if(next.x*next.x+next.z*next.z<12*12)return next;
    const i=gardenAt(next);
    const solids=i>=0?edgeSolids[i][kind(tricks,i)]:next.z<-21?northSolids:courtSolids;
    let out=next;
    for(const o of solids){
      const dx=out.x-o.x,dz=out.z-o.z;
      if(Math.abs(dx)>2.7||Math.abs(dz)>2.7||y>=o.h)continue;
      let x=dx,z=dz;
      if(o.ux!==undefined){
        const u=dx*o.ux+dz*o.uz,v=dz*o.ux-dx*o.uz;
        const a=u-Math.max(-2.05,Math.min(2.05,u)),b=v-Math.max(-.575,Math.min(.575,v));
        if(!a&&!b){
          // Landing on a bed pushes the runner to the closer edge.
          const shift=(v<0?-.91:.91)-v;
          out={x:out.x-o.uz*shift,z:out.z+o.ux*shift};
          continue;
        }
        x=a*o.ux-b*o.uz;z=a*o.uz+b*o.ux;
      }
      const radius=(o.r||0)+.33,d=x*x+z*z;
      if(d<radius*radius-1e-8){
        const push=radius/Math.sqrt(d||1)-1;
        out={x:out.x+(d?x*push:radius),z:out.z+z*push};
      }
    }
    return out;
  }
  return {VERSION:version,legacyPlatforms:version<33,powers,seals,sealAt,launchers,launcherAt,grove,collide,levels,terrace,onShrine,bridge,ferry,passages,drops,springs,springRadius,springBubble,onSpring,LENGTH,WAKE,RUN,HOLE,around,TRICKS,act,ring,PAD_COUNT,crates,kind,tile,tilePhase,wind,gardenAt,nodes,toward,inside,contain,arenaRadius,load,outward,
    bankTarget,gardens,gardenRadius,routes,jackpot,direction,velocity,axes,origin,islands,shrines,point,distance,floor,trap};
}
const vaultMap=createVaultMap();
if(typeof module!=='undefined')module.exports={...vaultMap,createVaultMap};
