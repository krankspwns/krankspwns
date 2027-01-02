const assert=require('node:assert/strict');
const real=Date.now;
let now=real();
Date.now=()=>now;
try{
 const session=require('./game.cjs');
 let votes=0,finished=0,travel=0;
 for(let i=0;i<12;i++){
   const s=session();
   const intro=s();assert.equal(intro.phase,'briefing');assert.equal(intro.routes[intro.options.indexOf('Practice tasks')],'museum-tasks');
   let v=s(0);
   const start=v.map.at(-1);
   for(const q of v.map.filter(q=>q.w&&q.label))assert.equal(v.options[q.actionPlusOne-1],q.label);
   v=s(v.options.indexOf('Gallery'));
   for(let tick=0;tick<1000;tick++){
     now+=1000;
     if(v.map&&v.map.at(-1).x!==start.x)travel++;
     if(!v.poll){
       assert.match(v.detail,/thief/);
       assert.equal(s(0).phase,'briefing');finished++;break;
     }
     if(v.phase==='voting'&&v.options.length){v=s(0);votes++;}
     else if(v.options.includes('Begin vote'))v=s(v.options.indexOf('Begin vote'));
     else if(v.options.includes('Continue'))v=s(0);
     else v=s(-2);
   }
 }
 assert(travel&&votes&&finished);
 console.log({travel,votes,finished});
}finally{Date.now=real;}
