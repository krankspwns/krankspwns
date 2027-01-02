const fs=require('node:fs');
const {change}=require('../lib/vault');
const player={id:'you',name:'You',av:'rabbit'};
const room={phase:'lobby',version:1,hostId:player.id,meId:player.id,players:[player]};
for(const [id,av] of [['Mochi','panda'],['Pip','cat'],['Scout','fox']])
  room.players.push({id,name:id,av,bot:true});
change(room,player,{action:'start',easy:true},0);
Object.assign(player,{x:3.55,z:-8.18});
room.tricks=[1,2,3,0];
room.loot.push({x:1.22,z:-5.68,value:10},{x:.3,z:-4.7,value:25},{x:3.4,z:-3.1,value:10});
Object.assign(room.players[1],{x:16,z:6});Object.assign(room.players[2],{x:-15,z:6});Object.assign(room.players[3],{x:-8,z:-10});
fs.writeFileSync('public/vault-prototype/match.json',JSON.stringify(room));
