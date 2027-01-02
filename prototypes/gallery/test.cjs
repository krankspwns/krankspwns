const assert=require('node:assert/strict'),step=require('./game.cjs')();
let v=step(),audits=0,forges=0;
for(let i=0;i<100;i++){
 for(let j=0;j<30&&!v.phase.endsWith('wins');j++){
   assert(v.options.length);
   if(v.options[0].startsWith('Audit')){
     assert(!v.secret.includes('Audit of lot'));
     v=step(0);audits++;
     assert(v.secret.includes('Audit of lot'));
     assert(!v.options.some(o=>o.startsWith('Audit')));
   }else{
     if(v.detail.startsWith('Choose'))forges++;
     v=step(Math.floor(Math.random()*v.options.length));
   }
 }
 assert.match(v.phase,/wins$/);
 v=step(0);
}
assert.equal(audits,100);assert(forges);
console.log('100 matches completed',audits,'audits',forges,'forgeries');
