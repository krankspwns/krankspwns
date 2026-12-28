// Render-only contact history. The server owns the feet, velocity and hit tick.
const unit=x=>Math.min(1,Math.max(0,x));
function ease(x){x=unit(x);return x*x*(3-2*x)}
export function stride(a,p,height,dt,now,active,gentle){
  const airborne=active&&height>.055;
  const speed=Math.hypot(p.dx||0,p.dz||0);
  a.touchdown=!!(active&&!airborne&&a.airborne&&a.peak>.23);
  if(a.touchdown){a.landedAt=now;a.weight=unit(.36+a.peak*.28)}
  if(!active)a.landedAt=undefined;
  a.peak=airborne?Math.max(height,a.peak||0):0;
  a.airborne=airborne;
  const f=unit((now-(a.landedAt??-Infinity))/310);
  const impact=f<.28?ease(f/.28):1-ease((f-.28)/.72);
  a.squash=gentle?0:impact*(a.weight||0);
  const blend=1-Math.exp(-dt*19);
  a.pace=(a.pace||0)+((active&&!airborne?unit(speed/4.8):0)-(a.pace||0))*blend;
  a.flight=(a.flight||0)+((airborne?1:0)-(a.flight||0))*blend;
  a.drive=gentle?0:a.flight*Math.max(-1,Math.min(1,(p.vy||0)/6));
  a.turn=gentle||!active?0:Math.max(-1,Math.min(1,((p.dx||0)*Math.cos(a.face)-(p.dz||0)*Math.sin(a.face))/5));
  a.speed=speed;
}
// Retract before a charged strike. Uncoil through contact at 80 ms and
// follow through on a different arc so a swing never plays in reverse.
export function follow(ms,heavy){
  return ease(ms/92)*(1-ease((ms-92)/(heavy?355:240)));
}

// Move with predicted input every draw. Only carry a visual correction when
// a new authoritative base replaces the prediction, never feed it into physics.
export function reconcile(a,pos,x,z,dx,dz,at,base){
  const dt=(at-a.frameAt)/1000;
  if(!(dt>=0&&dt<.15)||!a.base){
    a.errorX=a.errorZ=0;
  }else if(a.base!==base){
    a.errorX=pos.x+dx*dt-x;
    a.errorZ=pos.z+dz*dt-z;
  }
  a.base=base;
  const distance=Math.hypot(a.errorX,a.errorZ);
  // Hide small packet corrections. Recover quickly after a collision or
  // knockback, and snap discontinuities such as a respawn.
  const decay=distance<.002||distance>2.5?0:Math.exp(-dt*(16+Math.min(22,distance*20)));
  pos.x=x+(a.errorX*=decay);
  pos.z=z+(a.errorZ*=decay);
}
