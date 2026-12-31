const assert=require('node:assert/strict'),rules=require('../../../lib/last-train-rules');
const players=Array.from({length:8},(_,i)=>({id:'p'+i,alive:true,role:i?'passenger':'inspector',used:{}}));
const room={players,seatOrder:players.map(p=>p.id),nightMode:'shared',phase:'night',
    round:1,settings:{},deadline:45000,night:{index:0,choices:{}}};
module.exports=t=>{
    const clock=Date.now;
    try{
        Date.now=()=>t.time;
        rules.corridor(room,players[0],t);
        const view=rules.corridorView(room,players[0]);
        for(const key of ['at','hidden','remaining'])assert.equal(t[key],view[key],key+' after '+t.op);
    }finally{Date.now=clock;}
};
