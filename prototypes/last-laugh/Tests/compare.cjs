// Compare every C# draw to the web rules with identical inserts and choices.
const R=require('../../../lib/hot-joker-rules');
const assert=require('node:assert/strict');
const lines=require('node:readline').createInterface({input:process.stdin});
let discards,pairs,order,hands,taker,placed,games=0,draws=0,finished=0;
function place(i){if(!hands[i].length&&!placed.includes(i))placed.push(i);}
lines.on('line',line=>{
 const row=JSON.parse(line);
 if(row.deck){
   assert.equal(games,finished);
   games++;
   order=Array.from({length:row.count},(_,i)=>i);
   hands=order.map(()=>[]);placed=[];
   row.deck.forEach((card,i)=>hands[i%row.count].push(card));
   pairs=[];discards=[];
   for(const i of order){
     const laid=R.layDown(hands[i]);
     discards.push(laid.sets.map(set=>set.cards));
     pairs.push(laid.ranks.length);
     hands[i]=laid.hand;place(i);
   }
   taker=row.Taker;
   assert(R.alive(order,hands).includes(taker));
 }else{
   draws++;
   const from=R.sourceFor(order,hands,taker);
   if(row.move>=0){
     assert.notEqual(from,0);
     hands[0].splice(row.move,0,hands[0].shift());
   }
   const [card]=hands[from].splice(row.pick,1);
   assert(row.insert>=0&&row.insert<=hands[taker].length);
   hands[taker].splice(row.insert,0,card);
   const laid=R.layDown(hands[taker]);
   assert.equal(row.pair,laid.ranks[0]??null);
   discards[taker].push(...laid.sets.map(set=>set.cards));
   pairs[taker]+=laid.ranks.length;
   hands[taker]=laid.hand;place(from);place(taker);
   assert.deepEqual(row.Placed,placed);
   if(R.alive(order,hands).length===1){
     finished++;
     assert.deepEqual(hands[row.Loser],['JK']);
     assert.equal(row.Taker,-1);
   }else{
     taker=R.nextTaker(order,hands,taker);
     assert.equal(row.Taker,taker);
     assert.equal(row.Source,R.sourceFor(order,hands,taker));
     assert.equal(row.Loser,-1);
   }
 }
 assert.deepEqual(row.Discards,discards);
 assert.deepEqual(row.Pairs,pairs);
 assert.deepEqual(row.Hands,hands);
});
lines.on('close',()=>{
 assert.equal(finished,240);
 console.log('Last Laugh parity passed for',finished,'games and',draws,'draws');
});
