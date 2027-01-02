const R=require('../../../lib/bridge-rules'),B=require('../../../api/bridge')._rules;
const assert=require('node:assert/strict');
const bot=require('../../../lib/bridge-bot'),crypto=require('node:crypto');
const {mock}=require('node:test');
const decisions={bidding:0,calling:0,playing:0,forced:0,hidden:0,revealed:0,rare:0};
function compareBot(t,phase,run){
 let index=0;
 const random=mock.method(crypto,'randomInt',limit=>{
   assert.equal(limit,1e6);
   assert(index<t.rolls.length,'Missing decision roll in '+phase);
   return t.rolls[index++];
 });
 try{
   const expected=run();
   assert.equal(t.decision,expected,phase+' at move '+moves+' expected '+expected+' got '+t.decision);
   assert.equal(index,t.rolls.length,'Unused decision roll in '+phase+' at move '+moves);
   decisions[phase]++;
 }finally{random.mock.restore();}
}
let room,total=0,moves=0;
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
 const t=JSON.parse(line);
 if(t.board){
   room={board:t.board,seats:[0,1,2,3],scores:[0,0,0,0],history:[]};
   B.startDeal(room);
   assert(t.Hands.every(R.playable));
   room.d.hands=t.Hands;room.d.original=t.Hands.map(h=>h.slice());return;
 }
 if(t.contract){
   compareBot(t,'rare',()=>bot.callCard(t.hand,{denom:t.contract[1]}));return;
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
 const seat=d.turn,hand=d.hands[seat];
 compareBot(t,phase,()=>{
   if(phase==='bidding')return bot.bid(d.calls,hand);
   if(phase==='calling')return bot.callCard(hand,d.contract);
   const iAmPartner=seat!==d.declarer&&d.original[seat].includes(d.called);
   if(legal.length===1)decisions.forced++;
   if(iAmPartner)decisions[d.revealed?'revealed':'hidden']++;
   return bot.play({hand,legal,trick:d.trick,trump:d.contract.denom==='N'?null:d.contract.denom,
      seat,declarer:d.declarer,called:d.called,iAmPartner,revealed:d.revealed,partner:d.revealed?d.partner:null});
 });
 const missing=R.deck().filter(c=>!d.hands[d.turn].includes(c));
 const timeout=phase==='bidding'?'P':phase==='calling'?
    missing.findLast(c=>R.rankOf(c)===12)??missing[0]:
    legal.slice().sort((a,b)=>R.rankOf(a)-R.rankOf(b))[0];
 assert.equal(t.timeout,timeout);
 B[{bidding:'doCall',calling:'doCallCard',playing:'doPlay'}[phase]](room,t.move);
}).on('close',()=>{assert.equal(total,120);assert.equal(decisions.rare,3);assert(Object.values(decisions).every(n=>n>0));console.log({total,moves,decisions});});
