const assert=require('node:assert/strict'),R=require('../../../lib/last-train-rules');
module.exports=t=>{
    assert(Object.hasOwn(R.EVENTS,t.key));
    assert.deepEqual(t.Reactions,R.EMOTES);
    const players=['inspector','passenger','saboteur','speaker','witness'].map((role,i)=>({role,id:'p'+i,alive:true,used:{}}));
    const room={players,settings:{},seatOrder:players.map(p=>p.id),round:1,event:{key:t.key,round:1},
        phase:'night',nightMode:'shared',night:{index:0,choices:{}},speeches:[]};
    const letter=()=>R.sendLetter(room,players[0],'p1',' Hello\u200b    there ');
    if(t.key==='quiet')assert.throws(letter,/Quiet carriage/);
    else {letter();assert.equal(room.letters[0].text,'Hello there');}
    R.beginDiscussion(room);
    assert.equal(t.speech,room.duration*1000);
    if(t.key==='fog')assert.throws(()=>R.emote(room,players[0],'laugh'),/Fogged windows/);
    else {
        assert(R.emote(room,players[0],'laugh',1000));
        assert(!R.emote(room,players[0],'wow',1899));
        assert(R.emote(room,players[0],'wow',1900));
    }
    R.beginVote(room);assert.equal(t.vote,room.duration*1000);
};
