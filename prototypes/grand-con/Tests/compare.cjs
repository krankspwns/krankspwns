const assert=require('node:assert/strict');
const R=require('../../../lib/heist-rules');
const spots=[[18,20],[50,14],[82,24],[14,55],[86,58],[30,86],[70,84]].map(([x,y])=>({x:x/100,y:y/100}));
let circuits=0,completed=0;
for(const line of require('fs').readFileSync(0,'utf8').trim().split('\n')){
 const {r,ok,kind,target,right,answers}=JSON.parse(line);
 if(r){assert.equal(R.W.circuitValid(r),ok);circuits++;continue;}
 const puzzle={left:target,right,sequence:target,spots:target?.map(i=>spots[i])};
 assert(R.proofValid({kind:['wires','memory','scan','circuit'][kind],puzzle},kind===2?answers.map(i=>spots[i]):answers));
 completed++;
}
assert.equal(circuits,4096);
assert.equal(completed,400);
console.log({circuits,completed});
