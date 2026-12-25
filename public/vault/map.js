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
  const origin={x:0,z:0};
  const shrines=axes.map((_,i)=>point(i,14));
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
  // Replay only the part of the local path the server hasn't simulated.
  // Never extrapolate indefinitely through a network outage.
  function predict(p,samples,tick,now,carrying) {
    let x=p.x,z=p.z,t=tick;
    const end=Math.min(now,tick+950);
    if(p.stun>t){
      const dt=Math.max(0,Math.min(end,p.stun)-t)/1000;
      x+=p.dx*dt;z+=p.dz*dt;t=p.stun;
    }
    let u=direction(samples,t);
    for(let i=0;i<=samples.length&&t<end;i++){
      const next=samples[i];
      if(next&&next.at<=t)continue;
      const until=next?Math.min(end,next.at):end;
      const v=velocity(u,carrying);
      x+=v.x*(until-t)/1000;z+=v.z*(until-t)/1000;
      t=until;u=next;
    }
    return {x,z};
  }
  return {direction,velocity,predict,axes,origin,islands,shrines,point,distance,floor,trap,gap};
})();
if(typeof module!=='undefined') module.exports=vaultMap;
