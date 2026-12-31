const R=require('../../../api/grand-con')._rules,cases=require('../../../lib/grand-con-cases'),assert=require('node:assert/strict');
let score,total=0,finished=0,missed=0;
module.exports=t=>{
    if(t.number===0)score={house:0,ring:0};
    const players=Array.from({length:t.count},(_,i)=>({id:'p'+i,team:i?'house':'ring'}));
    const c=cases.find(x=>x.id===t.id);
    assert.equal(t.Tile,['painting','record','crown','clock','mask','medal','comic','ball'].indexOf(c.art));
    const room={settings:{discussionSeconds:[0,60,90,120][t.mode]},players,score,lot:0,history:[],lots:[{caseId:t.id,genuine:t.genuine}]};
    const clock=Date.now;
    try{
        let now=10000;Date.now=()=>now;
        R.beginLot(room);
        for(const duration of [t.forge,t.discussion,t.voting]){
            assert.equal(room.deadline-now,duration);
            if(room.phase==='voting')players.forEach(({id},i)=>{
                if(t.voted[i])room.votes[id]=t.votes[i]?'approve':'reject';
            });
            now=room.deadline-1;assert(!R.timed(room));now++;assert(R.timed(room));
        }
        assert.deepEqual(room.score,{house:t.house,ring:t.con});
        assert.equal(room.history[0].votes[0].choice,t.missed?'missed':'approve');
        assert.deepEqual(t.choices,room.history[0].votes.map(v=>({approve:'REAL',reject:'FAKE',missed:'MISSED'})[v.choice]));
        total++;if(t.missed)missed++;
        if(t.house===3||t.con===3)finished++;
    }finally{Date.now=clock;}
};
process.on('exit',()=>{assert.equal(finished,36);console.log({timedGames:finished,timedLots:total,missed});});
