const {need}=require('./vault');
const OPS=['jump','grab','punch','smash','charge','slide','block','revive','swap','replace'];
module.exports=function parseInput(input,now){
  need(input&&typeof input==='object',400,'Invalid input');
  const {x,z,seq,op}=input;
  need([x,z].every(n=>Number.isFinite(n)&&Math.abs(n)<=1)&&Number.isSafeInteger(seq)&&['',...OPS].includes(op),400,'Invalid move');
  const command={x,z,seq,op,at:now};
  if(input.actions!==undefined){
    need(Array.isArray(input.actions)&&input.actions.length<=16,400,'Invalid actions');
    let prior=0;
    command.actions=input.actions.map(a=>{
      need(a&&Number.isSafeInteger(a.seq)&&a.seq>prior&&Number.isSafeInteger(a.at)&&
        OPS.includes(a.op),400,'Invalid action');
      prior=a.seq;
      if(a.face!==undefined)need(Number.isFinite(a.face)&&Math.abs(a.face)<=7,400,'Invalid action heading');
      if(a.pitch!==undefined)need(Number.isFinite(a.pitch)&&a.pitch>=-1.12&&a.pitch<=.68,400,'Invalid action pitch');
      return {seq:a.seq,op:a.op,...(a.pitch!==undefined&&{pitch:a.pitch}),...(a.face!==undefined&&{face:a.face}),at:Math.max(now-1250,Math.min(now,a.at))};
    });
  }
  if(input.path!==undefined){
    need(Array.isArray(input.path)&&input.path.length>0&&input.path.length<=48,400,'Invalid path');
    let prev=0;
    command.path=input.path.map(m=>{
      need(m&&Number.isSafeInteger(m.at)&&m.at>=prev&&[m.x,m.z].every(n=>Number.isFinite(n)&&Math.abs(n)<=1),400,'Invalid path');
      prev=m.at;
      return {at:Math.max(now-1250,Math.min(now,m.at)),x:m.x,z:m.z};
    });
  }
  if(input.face!==undefined){
    need(Number.isFinite(input.face)&&Math.abs(input.face)<=7,400,'Invalid heading');
    command.face=input.face;
  }
  if(input.pitch!==undefined){
    need(Number.isFinite(input.pitch)&&input.pitch>=-1.12&&input.pitch<=.68,400,'Invalid aim pitch');
    command.pitch=input.pitch;
  }
  return command;
};
