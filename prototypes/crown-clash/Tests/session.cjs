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
    const totals=room.players.map((p,i)=>room.results.reduce((sum,row)=>
        sum+(row.losers.includes(p.id)?row.penalty:0),Number(i===t.late)));
    const standings=room.players.map(({id},seat)=>({
        seat,rank:room.winners.length?1+totals.filter(n=>n<totals[seat]).length:0,
        points:totals[seat],rows:room.results.filter(row=>row.losers.includes(id)).length,
        hits:room.results.filter(row=>row.hitIds.includes(id)).length,
        calls:room.results.filter(row=>!row.tie&&row.picks[id]).length,
        late:seat===t.late,wins:room.wins[id]||0,title:room.titles[id],
    })).sort((a,b)=>a.points-b.points);
    assert.deepEqual(t.standings,standings);
    for(let i=0;i<4;i++){
        assert.equal(t.wins[i],room.wins[id(i)]||0);
        assert.deepEqual(t.stats[i],{...room.sess[id(i)],title:room.titles[id(i)]});
    }
};
