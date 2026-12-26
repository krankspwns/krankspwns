// All distances are in world units. A plank disappears in the final minute.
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
  const jackpot=(start,now)=>Math.floor(Math.max(0,now-start)/30000)%4;
  const origin={x:0,z:0};
  const shrines=axes.map((_,i)=>point(i,14));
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
  function floor(p,left) {
    if (distance(p,origin)<4.4) return 0;
    for(let i=0;i<4;i++){
      if(distance(p,shrines[i])<1.44) return 1;
      if(distance(p,islands[i])<4.1) return 0;
      const [x,z]=axes[i], along=p.x*x+p.z*z;
      if (Math.abs(p.z*x-p.x*z)<1.55 && along>3 && along<9 && (!gap(i,left)||Math.abs(along-6)>1.04)) return 0;
    }
    for(const g of gardens)if((p.x-g.x)**2+(p.z-g.z)**2<gardenRadius**2)return 0;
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
  function velocity(input,carrying) {
    const length=Math.hypot(input.x,input.z);
    if(!length)return origin;
    const scale=(carrying?3.05:4.65)/length;
    return {x:input.x*scale,z:input.z*scale};
  }
  return {bankTarget,gardens,gardenRadius,routes,jackpot,direction,velocity,axes,origin,islands,shrines,point,distance,floor,trap,gap};
})();
if(typeof module!=='undefined') module.exports=vaultMap;
