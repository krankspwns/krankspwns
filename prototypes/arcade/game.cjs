// All data stays in this practice process. No purchases or account grants.
const catalog=require('../../lib/catalog');
const roster=require('../../public/models/avatars/manifest.json').avatars;
// Joker Bomb and Museum Hide and Seek run in real time inside Unity, so only the
// native menu (Runtime/OfflineRoom.cs) offers them.
const games=[
 ['Crown Clash','crown-clash'],['Last Train','last-train'],
 ['Hidden Alliance','bridge']
];
function arcade(saved){
 const wallet=catalog.emptyWallet();
 if(catalog.AVATARS.includes(saved))catalog.equipInto(wallet,'av',saved);
 let play,game,ui,preview=0,category,room;
 function seated(defaults){
   const actors=defaults.slice(),selected=wallet.eq.av;
   if(selected){
     const bot=actors.indexOf(selected);
     if(bot>0)actors[bot]=actors[0];
     actors[0]=selected;
   }
   return actors;
 }
 function home(){
   play=null;
   const v={title:'THE GAME ROOM',phase:'Practice tables',game:'arcade',active:0,
     routes:games.map(([,id])=>id),actors:seated(['fox','panda','rabbit','ninja']),names:['You','Mochi','Pip','Kira'],
     detail:'Local practice    /    Select a table to begin\nChoose Games to return here. Arrows change pages. Keys 1–9 and 0 select actions.',
     options:[...games.map(g=>g[0]),'Characters','Shop','Royal Shop',...(process.env.PARTY_SOCKET?['Local rooms']:[])]};
   ui=i=>{
     if(i===games.length+3){
       room=require('./local.cjs').connect(process.env.PARTY_SOCKET);
       return inRoom({index:-1,avatar:wallet.eq.av||"fox"});
     }
     if(i<games.length){
       game=games[i][1];play=require('../'+game+'/game.cjs')();
       return turn();
     }
     category=['free','shop','royal'][i-games.length];preview=0;
     if(category==='free'&&wallet.eq.av)
       preview=Math.max(0,roster.filter(a=>a.tier==='free').findIndex(a=>a.id===wallet.eq.av));
     return collection();
   };
   return v;
 }
 function turn(i){
   const v=play(i);
   const actors=seated(v.actors);
   return {...v,game,actors,arcade:true};
 }
 function collection(){
   const pool=roster.filter(a=>category==='royal'?!['free','shop'].includes(a.tier):a.tier===category);
   const item=pool[preview],free=catalog.AVATARS.includes(item.id);
   const cost=catalog.royalCost('av',item.id)??catalog.PRICES.av[item.id];
   const price=free?'Free character':cost==null?'Exclusive':cost+(category==='royal'?' Royals':' Crowns');
   const controls=['Previous','Next',...(free?['Equip']:[]),'Games'];
   const v={arcade:true,game:'arcade',fitting:controls.length,title:category==='royal'?'ROYAL SHOP':free?'CHARACTERS':'SHOP',
     phase:item.name+'    /    '+item.tier.toUpperCase(),active:0,actors:[item.id],names:[item.name],
     detail:price+'    •    '+(preview+1)+' of '+pool.length+'\n'+(free?'Equip as your guest character.':'Preview only. Your real balance and inventory stay unchanged.'),
     options:[...controls,...pool.map(a=>a.name)]};
   ui=i=>{
     if(i===0||i===1){preview=(preview+(i===0?-1:1)+pool.length)%pool.length;return collection();}
     if(i>=controls.length&&i<v.options.length){preview=i-controls.length;return collection();}
     if(free&&i===2)catalog.equipInto(wallet,'av',item.id);
     return home();
   };
   return v;
 }
 async function inRoom(i){
   if(i===-3){room(-3);room=null;return home();}
   try{return {...await room(i),arcade:true};}
   catch{room=null;return {...home(),detail:'Local seat unavailable. Joining again creates a new seat.'};}
 }
 return i=>room?inRoom(i):i===undefined||i===-3?home():play?turn(i):ui(i);
}
module.exports=arcade;
if(require.main===module)require('../shared-unity/pipe.cjs')(arcade(process.env.PARTY_GUEST_AVATAR));
