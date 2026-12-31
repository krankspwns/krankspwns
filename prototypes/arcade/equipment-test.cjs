const assert=require('node:assert/strict');
const {AVATARS}=require('../../lib/catalog');
const {connect,parseInput}=require('./local.cjs');

module.exports=async function equipment(path){
 const hello=avatar=>({index:-1,avatar});
 assert.deepEqual(parseInput('-1'),{index:-1});
 for(const data of [hello('dragon'),hello('spadeking'),hello(''),hello(['fox']),
   {...hello('cat'),index:1},{...hello('dog'),extra:true}]){
   assert.throws(()=>parseInput(JSON.stringify(data)));
 }
 assert.throws(()=>parseInput(JSON.stringify(hello('fox')),{options:[]}));
 let rounds=0;
 for(const game of [0,1]){
   for(let i=0;i<AVATARS.length;i++){
     const host=connect(path),guest=connect(path);
     const a=AVATARS[i],b=AVATARS[i===0?0:(i+1)%AVATARS.length];
     try{
       assert.deepEqual((await host(hello(a))).actors,[a]);
       const lobby=await host(game);
       assert.deepEqual(lobby.actors,[a]);
       const menu=await guest(hello(b));
       const index=menu.options.findIndex(x=>x.endsWith(lobby.title.slice(-4)));
       assert(index>=2,'Room not found');
       const joined=await guest(index);
       assert.deepEqual(joined.actors,[b,a]);
       assert.deepEqual((await host(-2)).actors,[a,b]);
       rounds++;
     }finally{guest(-3);host(-3);}
   }
 }
 console.log(rounds+' local character pairings passed, including shared choices and invalid selection rejection');
};
