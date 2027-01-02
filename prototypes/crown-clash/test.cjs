const assert=require('node:assert/strict'),session=require('./game.cjs');
const step=session();
let v=step();
for(let round=0;round<30;round++){
 const before=v.options.slice(0,7);
 assert.equal(new Set(before).size,7);
 step(0);v=step(6);
 assert.equal(v.cards.length,7);assert.equal(v.selected,-1);
 assert.equal(v.options[6],before[0]);
 assert.equal(v.options[0],before[6]);
 if(round%2)step(8);
 v=step(7);
 for(let i=0;i<4;i++){
  assert.equal(v.options.length,4);
  assert(!v.detail.includes('Mochi'));
  v=step(i);
 }
 for(let i=0;i<4;i++){
  assert(v.hits.every(i=>Number.isInteger(i)&&i>=0&&i<4));
  assert.equal(v.detail.split('\n').length,4);
  assert.equal(v.options.length,1);
  v=step(0);
 }
 assert.match(v.phase,/Winner|Draw/);
 v=step(0);
}
console.log('30 complete deals with swaps, calls, reveals and replay passed');
