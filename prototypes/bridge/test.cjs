const assert=require('node:assert/strict'),step=require('./game.cjs')();
let v=step(),deals=0;
for(let i=0;i<20;i++){
 v=step(i%4);
 for(let n=0;n<300;n++){
  assert(v.options.length);
  if(v.cards)assert.equal(v.cards.length,new Set(v.cards).size);
  if(v.options[0]==='Next deal')deals++;
  if(v.options[0]==='New match'){deals++;v=step(0);break;}
  v=step(Math.floor(Math.random()*v.options.length));
 }
 assert.equal(v.phase,'Singaporean Bridge');
}
assert.equal(deals,100);
console.log(deals,'deals completed');
