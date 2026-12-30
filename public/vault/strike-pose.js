// Timing of a blow or a throw, in milliseconds since the button.
// Render only: the server lands every blow at 80 ms, and the arm is fully out on that tick.
export const CONTACT=80,DONE=520;
const ease=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k)};
const live=ms=>ms>=0&&ms<DONE;

// Hips, then chest, then arm. They settle in the same order, so weight follows the blow through.
export function strikeMotion(ms,heavy){
  if(!live(ms))return null;
  const w=heavy?1:0;
  return {
    hips:ease(0,46,ms)*(1-ease(150+55*w,370+110*w,ms)),
    chest:ease(9,64,ms)*(1-ease(125+55*w,345+120*w,ms)),
    arm:ease(22,CONTACT,ms)*(1-ease(105+35*w,310+130*w,ms)),
    load:ease(0,20,ms)*(1-ease(20,58,ms)),
    guard:ease(0,60,ms)*(1-ease(210,430,ms)),
  };
}
// The item leaves on the button, so the wind-up is short and most of the throw is the follow-through.
export const TOSSED=new Set(['bomb','banana','mine','medkit']);
export function tossMotion(ms){
  if(!live(ms))return null;
  return {
    back:ease(0,42,ms)*(1-ease(42,96,ms)),
    chest:ease(28,104,ms)*(1-ease(215,470,ms)),
    send:ease(44,128,ms)*(1-ease(190,430,ms)),
    flick:ease(100,150,ms)*(1-ease(165,330,ms)),
  };
}
