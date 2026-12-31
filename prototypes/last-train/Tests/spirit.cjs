const assert=require('node:assert/strict'),R=require('../../../lib/last-train-rules');
module.exports=t=>{
    assert.deepEqual(R.WHISPER_WORDS,t.words);
    assert.deepEqual(R.BET_STAKES,[5,10]);
    const players=t.roles.map((role,id)=>({id:'p'+id,role,alive:id!==0,reports:[]}));
    const room={players,phase:'morning',round:1};
    const me=players[0];
    const clock=Date.now;
    try{
        let time=0;Date.now=()=>time;
        R.ghostClimb(room,me);
        assert.throws(()=>R.ghostWhisper(room,me,{word:'Wait',targetId:'p1'}),/not available/);
        time=11999;assert.throws(()=>R.ghostReveal(room,me,'p1'),/peak/);
        time++;R.ghostReveal(room,me,'p1');
        assert.equal(me.reports[0].role,t.role);
        assert.throws(()=>R.ghostReveal(room,me,'p2'),/Start a climb/);
        R.ghostClimb(room,me);time+=12000;
        assert.throws(()=>R.ghostReveal(room,me,'p1'),/another traveller/);
    }finally{Date.now=clock;}
};
