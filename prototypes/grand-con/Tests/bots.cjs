// Drive the legacy decision function with the same public meeting and private memory.
const R=require('../../../lib/heist-rules'),bots=require('../../../lib/heist-bot');
const assert=require('node:assert/strict');
module.exports=t=>{
 const players=t.people.map(p=>({...p,id:String(p.id),team:p.thief?'thief':'staff'}));
 const bot=players[t.bot];
 bot.bot=true;bot.botMemory={accused:String(t.suspect)};
 const room={players,phase:'discussion',chat:[],votes:{}};
 const {view,chat,vote}=R,random=Math.random;
 let text,target,i=0;
 try{
   Math.random=()=>{assert(i<t.rolls.length);return t.rolls[i++];};
   R.view=()=>({events:[],players:players.map(({id,alive})=>({id,alive})),
      me:{position:{x:t.x,y:t.y},allies:bot.thief?players.filter(p=>p.thief).map(p=>p.id):[]}});
   R.chat=(_,p,message)=>{text=message.text;};
   R.vote=(_,p,ballot)=>{target=Number(ballot.targetId??-1);};
   bots.tick(room);room.phase='voting';bot.botAt=0;bots.tick(room);
   assert.equal(text,t.text);assert.equal(target,t.target);assert.equal(i,t.rolls.length);
 }finally{Object.assign(R,{view,chat,vote});Math.random=random;}
};
