const assert=require('node:assert/strict'),R=require('../../../lib/last-train-rules');
let pills=0,whispers=0,promotions=0,boosts=0;
let steps=0,finished=0,runoffs=0;
require('node:readline').createInterface({input:process.stdin}).on('line',s=>{
 const t=JSON.parse(s);
 if(t.dialogue)return require("./dialogue.cjs")(t);
 if(t.sequential)return require("./sequential.cjs").check(t);
 if(t.teamCase)return require("./team.cjs").check(t);
 if(t.botCase)return require("./bots.cjs").check(t);
 if(t.scouts)return require("./scouts.cjs")(t);
 if(t.patrol)return require("./corridor.cjs")(t);
 if(t.course)return require("./climb.cjs")(t);
 if(t.spirit)return require("./spirit.cjs")(t);
 if(t.orderCase||t.clockCase||t.speechCase)return require("./clock.cjs")(t);
 if(t.questCase)return require("./quests.cjs")(t);
 if(t.eventCase)return require("./events.cjs")(t);
 if(t.honours)return require("./shared.cjs").honours(t);
 if(t.shared)return require("./shared.cjs").check(t);
 if(t.ghostCase)return require("./shared.cjs").ghost(t);
 if(t.sleeper||t.promotion||t.word){
    const roles=[t.sleeper?'steward':t.promotion?'trainee':'inspector','saboteur','medic','passenger','passenger','passenger'];
    const players=roles.map((role,i)=>({id:'p'+i,role,alive:true,reports:[],used:{}}));
    const room={players,phase:'night',round:1,history:[],settings:{},seatOrder:players.map(p=>p.id),step:1};
    if(t.sleeper){
       room.night={choices:{p0:{power:'pill',targetId:'p'+t.sleeper},p1:{attackId:'p'+t.target}}};
       R.settleAttack(room);assert.equal(room.night.attackId,t.attack<0?null:'p'+t.attack);
       R.resolveNight(room);assert.deepEqual(players.map(p=>p.alive),t.alive);pills++;
    }else if(t.promotion){
       R.remove(room,['p2']);assert.equal(players[0].role,t.promotion);promotions++;
    }else{
       players[0].alive=false;
       R.ghostGuess(room,players[0],['p'+t.guess]);
       R.ghostWhisper(room,players[0],{targetId:'p'+t.recipient,word:t.word,aboutId:'p'+t.about});
       assert.equal(room.ghostWhispers.p0.word,t.word);whispers++;
    }
    return;
 }
 const players=t.roles.map((role,i)=>({id:'p'+i,role,alive:t.alive[i]}));
 const room={players,round:1};
 R.remove(room,[]);
 assert.equal(room.winner??null,t.result===null?null:t.result==='Travellers win'?'good':'bad');
 if(t.result)finished++;
 if(t.ballots){
    const counts=players.map((_,i)=>t.ballots.filter(x=>x===i).length);
    if(t.doubled){assert.equal(t.roles[0],'speaker');counts[t.ballots[0]]++;boosts++;}
    const top=Math.max(...counts);
    const removed=t.before.findIndex((a,i)=>a&&!t.alive[i]);
    const replay={players:t.original.map((role,i)=>({role,id:'p'+i,bot:true,alive:t.before[i],reports:[],used:{}})),
      history:[],step:1,phase:'voting',round:1,settings:{},votes:{},signalRound:t.signal?1:0,
      voteAttempt:t.runoff?2:1,voteCandidates:t.runoff?.map(i=>'p'+i)};
    replay.electorate=replay.players.filter(p=>p.alive).map(p=>p.id);
    for(const [i,p] of replay.players.entries())if(p.alive)
       R.vote(replay,p,{targetId:t.ballots[i]<0?null:'p'+t.ballots[i],doubled:i===0&&t.doubled});
    const vote=replay.history.at(-1);
    assert.equal(vote.reason==='revote',t.phase==='tie');
    if(vote.reason==='random')assert(vote.tiedIds.includes('p'+removed));
    else assert.equal(vote.outs[0]?.id??null,removed<0?null:'p'+removed);
    if(removed>=0)assert.equal(counts[removed],top);
    if(t.phase==='tie'){
       assert(!t.signal&&top>0&&counts.filter(n=>n===top).length>1);
       assert.equal(removed,-1);runoffs++;
    }
 }
 steps++;
}).on('close',()=>{require("./clock.cjs").finish();require("./dialogue.cjs").finish();require("./scouts.cjs").finish();require("./team.cjs").finish();require("./sequential.cjs").finish();require("./bots.cjs").finish();require('./shared.cjs').finish();assert.deepEqual([pills,whispers,promotions],[25,8,1]);assert(boosts);assert.equal(finished,420);assert(runoffs);console.log({pills,whispers,promotions,boosts,steps,finished,runoffs});});
