const R=require('../../../lib/bridge-rules'),B=require('../../../api/bridge')._rules;
const assert=require('node:assert/strict');
let room,total=0,moves=0;
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
 const t=JSON.parse(line);
 if(t.board){
   room={board:t.board,seats:[0,1,2,3],scores:[0,0,0,0],history:[]};
   B.startDeal(room);
   assert(t.Hands.every(R.playable));
   room.d.hands=t.Hands;room.d.original=t.Hands.map(h=>h.slice());return;
 }
 const d=room.d;
 if(t.Delta){
   assert.equal(room.phase,'reveal');assert.deepEqual(t.Delta,room.history[0].delta);
   assert.deepEqual(t.Tricks,d.tricksBy);total++;return;
 }
 moves++;
 assert.equal(t.Turn,d.turn);assert.equal(t.Revealed,d.revealed);
 const phase=room.phase;
 const legal=phase==='bidding'?['P',...R.legalCalls(d.calls).bids]:phase==='calling'?R.deck():
 R.legalCards(d.hands[d.turn],d.trick[0]?.card[0],{trump:d.contract.denom==='N'?null:d.contract.denom,broken:d.trumpBroken});
 assert.deepEqual(t.legal,legal);
 const missing=R.deck().filter(c=>!d.hands[d.turn].includes(c));
 const timeout=phase==='bidding'?'P':phase==='calling'?
    missing.findLast(c=>R.rankOf(c)===12)??missing[0]:
    legal.slice().sort((a,b)=>R.rankOf(a)-R.rankOf(b))[0];
 assert.equal(t.timeout,timeout);
 B[{bidding:'doCall',calling:'doCallCard',playing:'doPlay'}[phase]](room,t.move);
}).on('close',()=>{assert.equal(total,120);console.log({total,moves});});
