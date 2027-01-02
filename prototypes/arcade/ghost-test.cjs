const assert=require('node:assert/strict');
const R=require('../../lib/last-train-rules');
const ghost=require('./ghost.cjs');
module.exports=async function testGhost(){
 for(const role of ['passenger','saboteur']){
   const players=['Ada','Bo','Cal','Dot','Eli','Fae'].map((name,i)=>({id:'private-'+i,name}));
   const room={players,settings:{events:false}};
   R.start(room);room.seatOrder=players.map(p=>p.id);
   players.forEach((p,i)=>p.originalRole=p.role=[role,'passenger','inspector','medic','saboteur','passenger'][i]);
   R.beginNight(room);R.phase(room,'night',45);
   const me=players[0],ui=ghost();
   function render(){
     const options=new Map(),v={secret:''};
     ui.draw(R.view(room,me),v,(label,fn)=>options.set(label,fn),async(action,data)=>{
       if(action==='ghostGuess')R.ghostGuess(room,me,data.ids);
       else if(action==='ghostWhisper')R.ghostWhisper(room,me,data);
       else assert.fail(action);
     });
     assert(!JSON.stringify(v).includes('private-'));
     return {options,v};
   }
   async function click(label){
     const {options}=render();
     assert(options.has(label),label+' missing in '+[...options.keys()]);
     await options.get(label)();
   }
   assert.equal(render().options.size,0);
   me.alive=false;
   await click('Ghost guess');await click('Bo');await click('Undo');
   if(role==='saboteur'){
     assert(!render().options.has('Eli'));
     await click('Cal');assert(!render().options.has('Cal'));await click('Dot');
   }else await click('Eli');
   await click('Lock guess');
   assert(!render().options.has('Ghost guess'));
   assert.deepEqual(room.ghosts[me.id].ids,role==='saboteur'?['private-2','private-3']:['private-4']);
   await click('Ghost whisper');await click('Bo');await click('Watch');
   assert(!render().options.has('About Bo'));await click('About Dot');await click('Send whisper');
   assert(!render().options.has('Ghost whisper'));
   assert.equal(room.ghostWhispers[me.id].aboutId,'private-3');
   assert.equal(R.view(room,players[2]).me.whisper,null);
 }
 console.log('Ghost guesses, team exclusion, undo, one-word whispers and recipient isolation passed');
};
