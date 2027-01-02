const assert=require('node:assert/strict'),R=require('../../../lib/last-train-rules');
module.exports=t=>{
    if(t.goals){
        const expected=Object.entries(R.QUESTS).filter(([,q])=>
            ['any',t.bad?'bad':'good'].includes(q.team)&&t.n>=(q.players||0));
        assert.deepEqual(t.goals,expected.map(([key,q])=>({key,name:q.name,goal:q.goal,
            target:q.target,team:q.team,minimum:q.players||0,end:!!q.end})));
        return;
    }
    const players=['passenger','saboteur','passenger','medic','guard'].map((role,i)=>({id:'p'+i,role,alive:true}));
    if(t.live){
        const key=t.live;
        if(key==='misdirect')players[0].role='saboteur';
        const room={players,phase:'discussion',history:[],settings:{},round:1,
            quests:{p0:{key,n:0,done:false}},seatOrder:players.map(p=>p.id)};
        if(key==='penpal'){
            for(const id of [1,1,2,3,4])R.sendLetter(room,players[0],'p'+id,'Hello');
        }else if(key==='lowkey'){
            R.beginVote(room);R.beginVote(room,['p1','p2']);
            assert.equal(room.quests.p0.n,1);
            room.round++;R.beginVote(room);
        }else for(const id of [2,3]){
            R.beginVote(room);
            room.votes.p0={targetId:'p'+id,weight:2};
            R.resolveVote(room);room.round++;
        }
        assert.equal(t.count,room.quests.p0.n);
        assert.equal(t.reward,10);
        assert.equal(room.quests.p0.done,true);
        return;
    }
    const targetId=t.success?'p1':'p2';
    const votes=[{id:'p0',targetId,weight:2}];
    if(!t.success)votes.push({id:'p1',targetId:'p0',weight:1});
    const room={players,settings:{},round:2,winner:'good',quests:{p0:{key:t.key,n:0,done:false}},
        history:[1,2].map(round=>({type:'vote',round,outs:[],votes})),
        pinLog:[1,2].map(round=>({round,pins:{p0:targetId}}))};
    R.finish(room);
    assert.equal(room.quests.p0.n,t.count);
    assert.equal(room.quests.p0.done,t.success);
};
