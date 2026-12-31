const assert=require('node:assert/strict');
const {evaluateRow,tallyWins}=require('../../../api/game');
const id=i=>'p'+i;
const room={wpv:2,players:Array.from({length:4},(_,i)=>({id:id(i),bot:i!==0})),wins:{}};
module.exports=t=>{
    room.round=t.round;room.allReady={id:id(t.late)};
    room.results=t.rows.map(({hands,picks,losers,penalty},index)=>{
        const row=evaluateRow(index,hands.map((cards,i)=>({id:id(i),cards})));
        assert.deepEqual(row.losers,losers.map(id));
        assert.equal(row.penalty,penalty);
        row.picks=Object.fromEntries(picks.flatMap((p,i)=>p<0?[]:[[id(i),id(p)]]));
        row.hitIds=Object.keys(row.picks).filter(i=>row.losers.includes(row.picks[i]));
        return row;
    });
    tallyWins(room);
    for(let i=0;i<4;i++){
        assert.equal(t.wins[i],room.wins[id(i)]||0);
        assert.deepEqual(t.stats[i],{...room.sess[id(i)],title:room.titles[id(i)]});
    }
};
