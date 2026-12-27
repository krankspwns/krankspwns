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
