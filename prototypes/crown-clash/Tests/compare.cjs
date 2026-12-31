const assert=require('node:assert/strict');
const {evaluateRow}=require('../../../api/game');
const {quality}=require('../../../lib/crown-clash-bot');
let rows=0,bots=0,jokers=0;
require('node:readline').createInterface({input:process.stdin}).on('line',s=>{
 const t=JSON.parse(s);
 if(t.hand){assert(Math.abs(t.quality-quality(t.hand))<1e-9);bots++;return;}
 const r=evaluateRow(t.row,t.hands.map((cards,id)=>({cards,id})));
 assert.deepEqual(t.losers,r.losers);
 assert.equal(t.penalty,r.penalty);
 assert.deepEqual(t.effective,r.entries.map(e=>e.as||e.cards));
 if(t.hands.flat().includes('JK'))jokers++;
 rows++;
}).on('close',()=>{
 assert.equal(rows,2006);assert.equal(bots,500);assert(jokers>0);
 console.log({rows,bots,jokers});
});
