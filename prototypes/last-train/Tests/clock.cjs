const assert=require('node:assert/strict'),R=require('../../../lib/last-train-rules');
let discussions=0;
module.exports=t=>{
    if(t.orderCase){
        const players=Array.from({length:t.seats},(_,i)=>({id:'p'+i,alive:i!==t.outSeat}));
        const room={round:1,players,settings:{},seatOrder:players.map(p=>p.id),speeches:[],
            gag:t.gag<0?null:{round:1,id:'p'+t.gag}};
        R.beginDiscussion(room);
        const order=[];
        while(room.phase==='discussion'){
            const id=room.speakingOrder[room.speakerIndex];
            order.push(Number(id.slice(1)));
            R.speak(room,players[order.at(-1)],'Present');
        }
        assert.equal(room.phase,'voting');
        assert.deepEqual(t.order,order);discussions++;return;
    }
    const players=['passenger','passenger','inspector','saboteur','speaker'].map((role,i)=>
        ({id:'p'+i,role,originalRole:role,alive:true,used:{},reports:[]}));
    const room={phase:'briefing',nightMode:'shared',settings:{events:false,quick:t.fast},players,
        history:[],round:0,seatOrder:players.map(p=>p.id),medicine:{heal:1,poison:1},speeches:[]};
    if(t.speechCase){
        room.event={round:0,key:t.key};room.settings.speakSeconds=t.seconds;
        R.beginDiscussion(room);assert.equal(room.duration*1000,t.duration);
        R.suspect(room,players[0],"p1");assert.equal(room.suspects.p0,"p1");
        R.speak(room,players[0],"  Watch\u200b  closely  ");
        assert(t.ledger.startsWith("You    "+room.speeches[0].text));
        R.suspect(room,players[0],null);assert(!room.suspects.p0);return;
    }
    const clock=Date.now;
    try{
        let time=100000;
        Date.now=()=>time;
        const durations=[];
        function record(){durations.push(room.deadline-time);}
        for(let i=0;i<3;i++){R.advance(room);record();}
        const device=room.night.receivers.p0;
        device.spots=[6,7];
        time=room.deadline-1000;
        R.corridor(room,players[0],{op:'search',dir:6});
        time=room.deadline;assert(R.timed(room));record();
        time+=999;R.timed(room);assert.deepEqual(device.parts,[]);
        time++;R.timed(room);assert.deepEqual(device.parts,[6]);
        R.corridor(room,players[0],{op:'search',dir:7});
        time+=2000;R.timed(room);assert.equal(device.useAt-(time-room.deadline),3200);
        time+=3200;R.timed(room);assert(device.listening);
        for(let i=0;i<3;i++){time=room.deadline;assert(R.timed(room));record();}
        R.beginVote(room);record();
        R.resolveVote(room);record();
        R.beginVote(room);room.votes={p1:{targetId:'p0',weight:1}};R.resolveVote(room);record();
        assert.deepEqual(t.durations,durations);
        R.lastWords(room,players[0],'  Good\u200b  luck  ');
        assert(t.message.endsWith(room.history.at(-1).lastWords.text));
        assert.throws(()=>R.lastWords(room,players[0],'again'),/already shared/);
    }finally{Date.now=clock;}
};
module.exports.finish=()=>{assert.equal(discussions,96);console.log('96 speaking orders matched legacy discussions');};
