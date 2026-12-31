const assert=require('node:assert/strict'),step=require('./game.cjs')();
let v=step();
for(let i=0;i<120;i++){
 v=step(i%4);
 for(let t=0;v.cards&&t<2000;t++){
   assert.equal(v.names.length,3+i%4);
   assert.equal(new Set(v.cards.map(c=>c==='JK'?c:c.slice(0,-1))).size,v.cards.length);
   assert(v.options.every(o=>/^(Card [0-9]+|Continue|Shuffle mine)$/.test(o)));
   v=step(0);
 }
 assert.match(v.phase,/held the Joker/);
 assert.equal(v.detail.split('\n').length,3+i%4);
 v=step(0);
}
console.log('120 games with 3–6 seats passed');
