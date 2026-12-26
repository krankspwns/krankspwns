const {need}=require('./vault');
module.exports=function parseInput(input,now){
  need(input&&typeof input==='object',400,'Invalid input');
  const {x,z,seq,op}=input;
  need([x,z].every(n=>Number.isFinite(n)&&Math.abs(n)<=1)&&Number.isSafeInteger(seq)&&['','jump','grab','exit','punch'].includes(op),400,'Invalid move');
  const command={x,z,seq,op,at:now};
  if(input.actions!==undefined){
    need(Array.isArray(input.actions)&&input.actions.length<=16,400,'Invalid actions');
    let prior=0;
    command.actions=input.actions.map(a=>{
      need(a&&Number.isSafeInteger(a.seq)&&a.seq>prior&&Number.isSafeInteger(a.at)&&
        ['jump','grab','exit','punch'].includes(a.op),400,'Invalid action');
      prior=a.seq;
      return {seq:a.seq,op:a.op,at:Math.max(now-1250,Math.min(now,a.at))};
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
  return command;
};
