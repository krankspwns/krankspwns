process.env.LAST_TRAIN_AUTO_SHUFFLE = 'off';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
let r;
const { call, startRedis } = require('./helpers');
const uuid = () => crypto.randomUUID();
const rejected = (fn, status) => assert.throws(fn, e => e.status === status);
function fixture(roles = r.plan(12), discussion = 'in-person') {
  const room = { code: 'TEST', nightMode: 'legacy', rulesVersion: 2, version: 1, nightOrder: ['saboteur','medic','brave','careful','inspector','witness'], match: 1, round: 0, step: 0, settings: { extra: 'brave', blocker: true, discussion, events: false }, medicine: { heal: 1, poison: 1 }, history: [], speeches: [], players: roles.map((role,i) => ({ id: 'p'+i, name: role+i, role, originalRole: role, alive: true, used: {}, reports: [] })) };
  room.hostId = room.players[0].id; room.seatOrder = room.players.map(p => p.id).reverse(); r.beginNight(room); r.advance(room); return room;
}
const person = (room, role) => room.players.find(p => p.role === role && p.alive);
function turn(room, role) { while (room.phase === 'night' && r.nightRole(room) !== role) r.advance(room); assert.equal(r.nightRole(room), role); }
function morning(room) { while(room.phase === 'night')r.advance(room); assert.equal(room.phase,'gathering'); r.advance(room); assert.equal(room.phase,'morning'); }
function attack(room, target) { for(const p of r.alive(room).filter(p=>r.group(p)==='saboteur'))r.nightChoice(room,p,{attackId:target}); }
function sharedNightTests() {
  // New Crew roles.
  const crewRoom = roles => { const room = fixture(roles); room.nightMode = 'shared'; room.settings.footsteps = true; r.phase(room, 'night', 45); return room; };
  const toResponses = room => { r.advance(room); assert.equal(r.nightRole(room), 'responses'); };
  const toMorning = room => { while (room.phase === 'night') r.advance(room); };
  {
    const room=crewRoom(['saboteur','blocker','inspector','guard','medic','passenger']);
    const [a,b,c]=room.players;
    const session=uuid(), peer=uuid();
    const teamCall=(p,op,extra={})=>r.floorAction(room,p,{action:'call',channel:'saboteurs',session,op,...extra});
    rejected(()=>teamCall(c,'join'),403);
    rejected(()=>teamCall({...a,observer:true},'join'),403);
    for(const flag of ['bot','departed','alive']) {
      b[flag]=flag!=='alive';
      assert.equal(r.view(room,a).nightVoice,undefined);
      rejected(()=>teamCall(a,'join'),403);
      b[flag]=flag==='alive';
    }
    teamCall(a,'join');
    teamCall(b,'join',{session:peer});
    const description={type:'offer',sdp:'m=audio 9'};
    teamCall(a,'signal',{peer,to:b.id,description});
    assert.equal(r.view(room,b).inbox[a.id].sdp,description.sdp);
    rejected(()=>teamCall(a,'signal',{peer,to:c.id,description}),409);
    for(const field of ['nightVoice','calls','inbox'])assert.equal(r.view(room,c)[field],undefined);
    toResponses(room);
    assert.equal(r.view(room,b).calls[a.id],session);
    teamCall(a,'leave');
    assert.deepEqual(r.view(room,b).inbox,{});
    toMorning(room);
    assert.deepEqual(room.rtc,{});
    rejected(()=>teamCall(b,'join'),403);
  }
  // Anonymous encounters, empty rooms and single-use visits all use real cabin order.
  const patrol=()=>crewRoom(['guard','medic','passenger','inspector','saboteur','blocker']);
  // The same arc survives the morning report even when join order differs from cabin order.
  for (const n of [4, 9, 12]) {
    const room = crewRoom(['saboteur', 'medic', ...Array(n - 2).fill('passenger')]);
    room.openFloor = true;
    toMorning(room);
    const spots = r.view(room,room.players[0]).spots;
    assert.deepEqual(Object.keys(spots), room.seatOrder);
    const arc = room.seatOrder.map(id => spots[id]);
    assert(arc[0].x < arc[n - 1].x && arc[0].y > arc[Math.floor(n / 2)].y);
    assert.equal(arc[0].y, arc[n - 1].y);
    r.advance(room);
    r.advance(room);
    assert.deepEqual(r.view(room,room.players[1]).spots, spots);
    for (const p of room.players) {
      const {x,y} = spots[p.id];
      r.floorAction(room,p,{action:'roam',x,y});
      assert.equal(room.loungeSpots[p.id].angle, undefined);
    }
  }
  {
    const room=patrol(), [a,b,c]=room.players;
    room.openFloor=true;
    const punch=(actor,target)=>r.floorAction(room,actor,{action:'punch',targetId:target.id});
    morning(room);
    rejected(()=>punch(a,b),403);
    r.advance(room);
    const before=JSON.stringify([room.players,room.deadline,room.votes]);
    rejected(()=>punch(a,a),409);
    rejected(()=>punch(a,c),409);
    const origin=room.loungeSpots[b.id];
    punch(a,b);
    const landing=room.loungeSpots[b.id];
    assert.notDeepEqual(landing,origin);
    assert.deepEqual(r.view(room,b).spots[b.id],landing);
    assert.deepEqual(r.view(room,c).spots[b.id],landing);
    r.floorAction(room,b,{action:'roam',x:origin.x,y:origin.y});
    assert.deepEqual(room.loungeSpots[b.id],landing);
    assert.equal(r.view(room,c).punches[0].to,b.id);
    rejected(()=>punch(a,b),429);
    rejected(()=>punch(c,b),429);
    assert.equal(JSON.stringify([room.players,room.deadline,room.votes]),before);
    room.punches[0].at-=4200;
    assert.deepEqual(r.view(room,c).punches,[]);
    assert.deepEqual(r.view(room,c).spots[b.id],landing);
    r.floorAction(room,b,{action:'roam',x:origin.x,y:origin.y,bump:landing.bump});
    assert.equal(room.loungeSpots[b.id].x,origin.x);
    punch(a,b);
    assert.equal(room.punches.length,1);
    const spots=JSON.stringify(room.loungeSpots);
    r.floorAction(room,c,{action:'punch',targetId:null,direction:1});
    assert.equal(room.punches.at(-1).to,null);
    assert.equal(JSON.stringify(room.loungeSpots),spots);
    r.advance(room);
    rejected(()=>punch(a,b),403);
    assert.equal(r.view(room,c).punches,undefined);
  }
  // A corner and a bystander rule out a straight push. The landing must still be playable.
  {
    const room=patrol(), [a,b,c]=room.players;
    room.openFloor=true;
    morning(room); r.advance(room);
    room.loungeSpots[a.id]={x:.86,y:1};
    room.loungeSpots[b.id]={x:1,y:1};
    room.loungeSpots[c.id]={x:1,y:.72};
    r.floorAction(room,a,{action:'punch',targetId:b.id});
    const {x,y}=room.loungeSpots[b.id];
    assert(x>=0 && x<=1 && y>=0 && y<=1 && (x!==1 || y!==1));
    for(const [id,p] of Object.entries(room.loungeSpots))
      if(id!==b.id)assert(Math.hypot((p.x-x)*12,(p.y-y)*4.5)>=1);
  }
  for(const [picks,duration] of [[[],120],[[2,3,5],210],[[2,2,3],150],[[2,2,2,3],150],[[5],300],[[5,5,5,5,5,5],300]]){
    const room=patrol(),[a,b,c]=room.players;
    room.openFloor=true;
    morning(room);
    const pick=(p,minutes)=>r.floorAction(room,p,{action:'minutes',minutes});
    assert.equal(room.duration,10);
    assert.equal(r.view(room,a).minutes,null);
    assert.equal(r.view(room,b).timeZones[a.id],null);
    const move = (x,y,minutes=null) => r.floorAction(room,a,{action:'minutes',minutes,x,y});
    rejected(()=>move(1.1,.4),400);
    rejected(()=>move(.3,undefined),400);
    // Where a traveller stands is the vote, whatever the request claims.
    for(const [x,y,zone] of [[.2,.2,2],[.8,.1,3],[.1,.9,4],[.53,.8,5]]){
      move(x,y,2);
      assert.deepEqual(r.view(room,b).timeSpots[a.id],{x,y});
      assert.equal(r.view(room,b).timeZones[a.id],zone);
    }
    // Stepping back onto the medallion takes the vote back.
    move(.53,.55);
    assert.equal(r.view(room,a).minutes,null);
    pick(a,2);
    assert(r.view(room,b).timeSpots[a.id].x<.5);
    move(.5,.5);
    rejected(()=>pick(a,1),409);
    picks.forEach((m,i)=>pick(room.players[i],m));
    r.advance(room);
    assert.equal(room.duration,duration);assert.equal(r.speakerId(room),null);
    assert.equal(r.view(room,b).timeZones,undefined);
    rejected(()=>pick(a,4),409);
    rejected(()=>r.floorAction(room,b,{action:'roam',x:-1,y:0}),400);
    r.floorAction(room,b,{action:'roam',x:.4,y:.5});
    assert.equal(r.view(room,a).spots[b.id].x,.4);
    rejected(()=>r.floorAction(room,c,{action:'roam',x:.4,y:.5}),409);
    r.floorAction(room,a,{action:'loungeChat',text:'What happened?'});
    assert.equal(r.view(room,b).messages.length,1);
    const session=uuid(),peer=uuid();
    r.floorAction(room,a,{action:'call',op:'join',session});
    r.floorAction(room,b,{action:'call',op:'join',session:peer});
    r.floorAction(room,a,{action:'call',op:'signal',session,peer,to:b.id,description:{type:'offer',sdp:'m=audio 9'}});
    assert.equal(r.view(room,b).inbox[a.id].session,session);
    assert.deepEqual(r.view(room,c).inbox,{});
    r.advance(room);
    assert.equal(room.duration,15);
    assert.deepEqual(room.rtc,{});
    rejected(()=>r.floorAction(room,a,{action:'loungeChat',text:'too late'}),403);
    for(const p of room.players)r.vote(room,p,{targetId:c.id});
    assert.equal(room.phase,'voting');assert(!r.view(room,b).totals);
    room.deadline=Date.now()-1;r.timed(room);
    const v=r.view(room,b);
    assert.equal(v.totals[c.id],6);assert(!v.history.at(-1).outs[0].alignment);
    assert(!v.players.find(p=>p.id===c.id).alignment);
    room.deadline-=7100;r.timed(room);
    assert.equal(r.view(room,b).history.at(-1).outs[0].alignment,'good');
  }
  const go=(room,who,op,extras={})=>r.corridor(room,who,{op,...extras});
  // The waiting scene shows the actor at home. The server must agree, so
  // another visitor cannot find their cabin empty after the action resolves.
  for (const [role,power] of Object.entries({guard:'guard',brave:'cover',porter:'post',steward:'pill',conductor:'manifest',medic:'poison'})) {
    const room=crewRoom([role,'passenger','inspector','saboteur','blocker','careful']);
    const actor=person(room,role), target=person(room,'passenger');
    if (role==='medic'||role==='conductor') toResponses(room);
    go(room,actor,'out');
    go(room,actor,'step',{dir:-1});
    go(room,actor,'enter',{targetId:target.id});
    assert(r.corridorView(room,actor).at);
    const choose=role==='medic'?r.medicineChoice:r.nightChoice;
    choose(room,actor,{power,targetId:target.id});
    assert.equal(r.corridorView(room,actor).at,0,role);
  }
  // A closed door is never a temporarily empty cabin. Walking past it is legal.
  for (const role of ['saboteur','blocker','inspector']) {
    const room=patrol(), walker=person(room,role), out=person(room,'passenger');
    const next=person(room,'guard');
    room.seatOrder=[walker.id,out.id,next.id,...room.seatOrder.filter(id=>![walker.id,out.id,next.id].includes(id))];
    r.remove(room,[out.id]);
    go(room,walker,'out');
    go(room,walker,'step',{dir:1});
    const op=role==='blocker'?'mark':'enter';
    rejected(()=>go(room,walker,op,{targetId:out.id}),409);
    assert(!room.night.choices[walker.id]);
    assert(!r.corridorView(room,walker).empty);
    room.deadline-=250;
    go(room,walker,'step',{dir:1});
    go(room,walker,op,{targetId:next.id});
    assert.equal(room.night.choices[walker.id][role==='inspector'?'targetId':'attackId'],next.id);
  }
  for (const op of ['dust','bomb']) {
    const room=patrol(), [,,,i,b]=room.players;
    const [walker,other,dir]=op==='dust'?[i,b,-1]:[b,i,1];
    go(room,other,'out');
    go(room,walker,'out');
    go(room,walker,'step',{dir});
    go(room,walker,'enter',{targetId:other.id});
    assert(r.corridorView(room,walker).empty);
    other.alive=false;
    rejected(()=>go(room,walker,op,{targetId:other.id}),409);
    assert(!room.night.choices[walker.id]);
    assert(!room.night.bombs?.[walker.id]);
    go(room,walker,'exit');
    assert(!r.corridorView(room,walker).empty);
  }
  {
    const room=patrol(),[, ,p,i,b,ally]=room.players;
    room.round=2;
    for(const who of [p,i,b,ally])go(room,who,'out');
    const seen=who=>r.corridorView(room,who);
    assert.deepEqual(seen(b).team,[{id:ally.id,seat:1}]);
    assert.equal(seen(b).nearby.find(o=>o.ally)?.ally,ally.id);
    for(const who of [p,i]) {
      assert.equal(seen(who).team.length,0);
      assert(seen(who).nearby.length);
      for(const o of seen(who).nearby)assert.deepEqual(Object.keys(o).sort(),['dir','seat']);
    }
    assert.equal(seen(i).nearby.length,3);
    go(room,b,'hide');assert.equal(seen(i).nearby.length,2);
    rejected(()=>go(room,i,'flash'),409);assert.equal(seen(i).nearby.length,2);
    rejected(()=>go(room,p,'flash'),403);
    go(room,p,'step',{dir:-1});
    rejected(()=>go(room,p,'enter',{targetId:i.id}),403);
    go(room,i,'step',{dir:-1});
    go(room,i,'enter',{targetId:b.id});
    assert(seen(i).empty);assert(!room.night.choices[i.id]);
    rejected(()=>go(room,i,'bomb',{targetId:b.id}),403);
    go(room,i,'exit');go(room,b,'return');
    go(room,i,'enter',{targetId:b.id});
    assert.deepEqual(room.night.choices[i.id],{power:'check',targetId:b.id});
    assert.equal(i.reports.length,0);
    rejected(()=>go(room,i,'out'),403);
    go(room,p,'return');rejected(()=>go(room,p,'listen'),409);
    rejected(()=>go(room,p,'peek'),409);
    r.nightChoice(room,ally,{power:'block',targetId:i.id});
    toResponses(room);assert.equal(i.reports.at(-1).type,'check-blocked');
    assert.equal(room.night.attackId,null);
  }
  {
    const room=patrol(),[,,p,i,b,ally]=room.players;
    rejected(()=>go(room,p,'out'),403);
    rejected(()=>go(room,i,'search',{dir:0}),403);
    assert.throws(()=>r.listen(room,p),/device/);
    const read=()=>r.view(room,p).receiver;
    assert.deepEqual(read(),{legacy:false,parts:[],listening:false,doorMs:null,doorDuration:3200,found:false,tried:[],log:[],count:0,zone:2,pending:null,moving:0});
    for(const dir of [-1,15,1.5])rejected(()=>go(room,p,'search',{dir}),400);
    rejected(()=>r.submitNight(room,ally,{attackId:p.id}),403);
    rejected(()=>r.submitNight(room,ally,{power:'block',targetId:i.id,attackId:p.id}),403);
    rejected(()=>go(room,ally,'mark',{targetId:p.id}),409);
    room.night.receivers[p.id].spots=[10,11];
    go(room,p,'roam',{dir:1});
    rejected(()=>go(room,p,'search',{dir:11}),409);
    room.deadline-=600;
    go(room,p,'search',{dir:9});
    rejected(()=>go(room,p,'roam',{dir:1}),409);
    rejected(()=>go(room,p,'search',{dir:11}),409);
    room.deadline-=1500;r.timed(room);
    assert(!read().found);assert.deepEqual(read().tried,[]);
    room.deadline-=600;r.timed(room);
    assert.deepEqual(read().tried,[9]);
    // A free walk may cross the cabin between searches.
    go(room,p,'search',{dir:0});assert.equal(read().zone,0);
    room.deadline-=2100;r.timed(room);
    assert.deepEqual(read().tried,[9,0]);
    rejected(()=>go(room,p,'search',{dir:9}),409);
    go(room,i,'out');
    const step=(who,dir)=>{room.deadline-=300;go(room,who,'step',{dir});};
    step(i,1);
    go(room,p,'search',{dir:10});
    room.deadline-=2100;r.timed(room);
    assert.deepEqual(read().parts,[10]);assert(!read().found);
    assert(!('spots' in read()));
    step(i,1);step(i,-1);
    go(room,p,'search',{dir:11});
    room.deadline-=2100;r.timed(room);
    assert(read().found);assert(!read().listening);
    step(i,-1);step(i,1);
    assert.equal(read().log.length,0);assert.equal(read().count,0);
    room.deadline-=2700;r.timed(room);
    assert(read().listening);
    for(const dir of [1,-1,-1,1,1,-1])step(i,dir);
    go(room,ally,'out');step(ally,-1);assert.equal(r.corridorView(room,ally).at,6);
    rejected(()=>go(room,ally,'enter',{targetId:room.players[0].id}),403);
    step(ally,-1);step(ally,-1);
    assert.deepEqual(read().log.map(x=>[x.walker,x.dir]),[['A',-1],['A',1],['A',-1],['B',-1]]);
    assert.equal(read().count,2);assert.equal(r.view(room,b).receiver,null);
    rejected(()=>go(room,ally,'mark',{targetId:i.id}),403);
    go(room,ally,'mark',{targetId:p.id});
    assert.equal(r.corridorView(room,ally).at,0);
    toResponses(room);
    assert.deepEqual(r.corridorView(room,ally).strike,{by:b.id,target:p.id,bomb:false,alreadySeen:false});
    assert.equal(r.corridorView(room,p).strike,undefined);
    rejected(()=>go(room,p,'out'),403);
    r.beginNight(room);r.advance(room);
    assert(room.night.receivers[p.id].spots.every(x=>![10,11].includes(x)));
    assert.equal(read().found,false);assert.equal(read().log.length,0);
    assert.equal(r.corridorView(room,b).lead,ally.id);
    go(room,p,'out');
  }
  {
    const room=patrol(),[guard,medic,p,i,b,ally]=room.players;
    room.seatOrder=[b.id,p.id,i.id,guard.id,medic.id,ally.id];
    room.night.receivers[p.id].spots=[6,7];
    for(const dir of [6,7]){
      go(room,p,'search',{dir});
      room.deadline-=2100;r.timed(room);
    }
    room.deadline-=3300;r.timed(room);
    assert(r.view(room,p).receiver.listening);
    r.nightChoice(room,ally,{attackId:i.id});
    toResponses(room);
    assert.deepEqual(r.view(room,p).receiver.log,[], 'replay routes cannot backfill live footsteps');
    assert.equal(r.corridorView(room,b).strike.alreadySeen,false);
    toMorning(room);
    assert.deepEqual(room.nightLog.at(-1).footsteps[0].route,[1,2,3]);
    assert.equal(r.view(room,p).receiver.count,0);
  }
  // Searching spans both night windows. A pause must not consume search time.
  {
    const room=patrol(),p=person(room,'passenger');
    const d=room.night.receivers[p.id];
    d.spots=[6,8];
    go(room,p,'search',{dir:6});
    room.deadline-=2100;r.timed(room);
    room.deadline=Date.now()+1000;
    go(room,p,'search',{dir:8});
    room.paused=true;room.pauseRemaining=750;
    assert(!r.timed(room));
    assert(r.view(room,p).receiver.pending.ms>1400);
    room.paused=false;room.deadline=Date.now()-1;
    r.timed(room);
    assert.equal(room.night.index,1);
    assert(!d.found);
    room.deadline-=1100;
    assert(r.timed(room));
    assert(d.found && !d.listening);
    room.deadline-=3300; r.timed(room);
    assert(d.listening);
  }
  {
    const room=patrol(),p=person(room,'passenger');
    for(let i=0;i<60;i++){
      const old=room.night.receivers[p.id].spots;
      r.beginNight(room);
      const next=room.night.receivers[p.id].spots;
      assert.equal(new Set(next).size,2);
      assert(next.every(x=>x>=0 && x<15 && !old.includes(x)));
    }
  }
  for(const save of ['none','guard','heal','outvoted']){
    const room=patrol(),[g,m,p,i,b,ally]=room.players;
    go(room,i,'out');go(room,b,'out');
    rejected(()=>go(room,b,'enter',{targetId:i.id}),409);
    rejected(()=>go(room,b,'bomb',{targetId:i.id}),403);
    go(room,b,'step',{dir:1});go(room,b,'enter',{targetId:i.id});
    assert(!room.night.choices[b.id]);assert(r.corridorView(room,b).empty);
    go(room,b,'bomb',{targetId:i.id});
    rejected(()=>r.nightChoice(room,b,{attackId:p.id}),409);
    if(save==='guard')r.nightChoice(room,g,{power:'guard',targetId:i.id});
    if(save==='outvoted'){
      room.players.push({...ally,id:'extra',role:'saboteur',used:{},reports:[]});room.seatOrder.push('extra');
      for(const attacker of [ally,room.players.at(-1)])r.nightChoice(room,attacker,{attackId:p.id});
    }
    toResponses(room);
    assert.equal(room.night.bomb,save!=='outvoted');
    if(save==='heal')r.medicineChoice(room,m,{power:'heal'});
    toMorning(room);
    assert.equal(i.alive,save!=='none');assert.equal(g.alive,save!=='guard');assert.equal(p.alive,save!=='outvoted');
  }
  {
    const room=patrol(),p=person(room,'passenger');
    room.round=2;go(room,p,'out');room.deadline-=15100;
    assert.equal(r.corridorView(room,p).at,0);
    rejected(()=>go(room,p,'out'),409);
  }
  for (const variant of ['bad','good','disguise','frame','blocked']) {
    const room=crewRoom(['passenger','inspector','saboteur','forger','framer','blocker']);
    const [p,i,b,f,fr,bl]=room.players;
    const target=['good','frame'].includes(variant)?p:b;
    go(room,i,'out');
    go(room,i,'step',{dir:target===p?1:-1});
    rejected(()=>go(room,i,'dust',{targetId:target.id}),403);
    room.round=2;go(room,target,'out');
    go(room,i,'enter',{targetId:target.id});
    rejected(()=>go(room,i,'dust',{targetId:bl.id}),403);
    go(room,i,'dust',{targetId:target.id});
    rejected(()=>go(room,i,'out'),403);
    if(variant==='disguise')r.nightChoice(room,f,{power:'disguise',targetId:b.id});
    if(variant==='frame')r.nightChoice(room,fr,{power:'frame',targetId:p.id});
    if(variant==='blocked')r.nightChoice(room,bl,{power:'block',targetId:i.id});
    toResponses(room);
    assert.equal(i.reports.length,1);
    const report=i.reports[0];
    if(variant==='blocked')assert.deepEqual(report,{type:'check-blocked',round:room.round});
    else {
      assert.equal(report.dust,true);
      assert.equal(report.alignment,['bad','frame'].includes(variant)?'bad':'good');
    }
    assert(!JSON.stringify(r.view(room,bl)).includes('"dust"'));
    rejected(()=>r.nightChoice(room,i,{power:'check',targetId:bl.id}),409);
  }
  // Conductor: an attacker and a Brave protector "walked"; a traveller who stayed in did not; a disguised attacker hides the walk.
  {
    const room = crewRoom(['careful', 'brave', 'passenger', 'conductor', 'medic', 'saboteur', 'saboteur']), c = person(room, 'conductor'), b = person(room, 'brave');
    const [s1, s2] = room.players.filter(p => r.group(p) === 'saboteur'), victim = person(room, 'passenger');
    r.nightChoice(room, b, { power: 'cover', targetId: person(room, 'careful').id });
    r.nightChoice(room, s1, { attackId: victim.id }); r.nightChoice(room, s2, { attackId: victim.id });
    toResponses(room);
    rejected(() => r.nightChoice(room, c, { power: 'manifest', targetId: c.id }), 400);
    r.nightChoice(room, c, { power: 'manifest', targetId: s1.id });
    assert.deepEqual(c.reports.at(-1), { type: 'manifest', round: 1, targetId: s1.id, walked: true });
    const room2 = crewRoom(['careful', 'brave', 'passenger', 'conductor', 'medic', 'saboteur', 'saboteur']), c2 = person(room2, 'conductor'), b2 = person(room2, 'brave'), p2 = person(room2, 'passenger');
    r.nightChoice(room2, b2, { power: 'cover', targetId: p2.id }); toResponses(room2);
    r.nightChoice(room2, c2, { power: 'manifest', targetId: b2.id }); assert.equal(c2.reports.at(-1).walked, true);
    const room3 = crewRoom(['careful', 'brave', 'passenger', 'conductor', 'medic', 'forger', 'saboteur']), c3 = person(room3, 'conductor'), f = person(room3, 'forger'), t = person(room3, 'passenger');
    r.nightChoice(room3, f, { attackId: t.id }); r.nightChoice(room3, f, { power: 'disguise', targetId: f.id });
    r.nightChoice(room3, person(room3, 'saboteur'), { attackId: t.id });
    toResponses(room3); r.nightChoice(room3, c3, { power: 'manifest', targetId: f.id });
    assert.equal(c3.reports.at(-1).walked, false);
  }
  // Night Porter: learns who came to the watched door; never the same cabin two nights running.
  {
    const room = crewRoom(['careful', 'brave', 'passenger', 'porter', 'medic', 'saboteur', 'saboteur']), porter = person(room, 'porter'), b = person(room, 'brave'), target = person(room, 'passenger');
    r.nightChoice(room, porter, { power: 'post', targetId: target.id }); r.nightChoice(room, b, { power: 'cover', targetId: target.id });
    attack(room, target.id); toMorning(room);
    const rep = porter.reports.find(x => x.type === 'post'); assert.equal(rep.targetId, target.id);
    assert.ok(rep.ids.includes(b.id)); assert.ok(rep.ids.some(id => r.group(room.players.find(p => p.id === id)) === 'saboteur')); assert.ok(target.alive);
    room.phase = 'voteResult'; r.advance(room); r.advance(room);
    rejected(() => r.nightChoice(room, porter, { power: 'post', targetId: target.id }), 409);
    r.nightChoice(room, porter, { power: 'post', targetId: b.id });
  }
  // Guard: takes an attack that would land on the guarded traveller, and stays safe if something else saved them.
  {
    const room = crewRoom(['careful', 'brave', 'passenger', 'guard', 'medic', 'saboteur', 'saboteur']), guard = person(room, 'guard'), target = person(room, 'passenger');
    r.nightChoice(room, guard, { power: 'guard', targetId: target.id }); attack(room, target.id); toMorning(room);
    assert.ok(target.alive); assert.equal(guard.alive, false); assert.deepEqual(room.history[0].outs.find(o => o.id === guard.id).causes, ['attack']);
    const room2 = crewRoom(['careful', 'brave', 'passenger', 'guard', 'medic', 'saboteur', 'saboteur']), g2 = person(room2, 'guard'), t2 = person(room2, 'passenger');
    r.nightChoice(room2, g2, { power: 'guard', targetId: t2.id }); r.nightChoice(room2, person(room2, 'brave'), { power: 'cover', targetId: t2.id }); attack(room2, t2.id); toMorning(room2);
    assert.ok(t2.alive); assert.ok(g2.alive);
  }
  // Steward: the pill stops the taker's power and keeps them safe from the attack; a pilled Saboteur's attack vote is ignored.
  {
    const room = crewRoom(['careful', 'brave', 'passenger', 'steward', 'inspector', 'saboteur', 'saboteur']), st = person(room, 'steward'), ins = person(room, 'inspector');
    r.nightChoice(room, st, { power: 'pill', targetId: ins.id }); attack(room, ins.id); toResponses(room);
    r.nightChoice(room, ins, { power: 'check', targetId: st.id }); assert.equal(ins.reports.at(-1).type, 'check-blocked');
    toMorning(room); assert.ok(ins.alive); assert.ok(ins.reports.some(x => x.type === 'sleep'));
    const room2 = crewRoom(['careful', 'brave', 'passenger', 'steward', 'inspector', 'saboteur']), st2 = person(room2, 'steward'), bad = person(room2, 'saboteur');
    r.nightChoice(room2, st2, { power: 'pill', targetId: bad.id }); r.nightChoice(room2, bad, { attackId: person(room2, 'careful').id }); toMorning(room2);
    assert.equal(room2.history[0].outs.length, 0);
  }
  // Signalman: once per game; after a Signal Stop a tied vote removes nobody and has no re-vote.
  {
    const room = crewRoom(['careful', 'brave', 'passenger', 'signalman', 'medic', 'saboteur', 'saboteur']), sig = person(room, 'signalman');
    toResponses(room); r.nightChoice(room, sig, { power: 'signal' }); toMorning(room); assert.equal(room.signalRound, 1);
    r.advance(room); r.beginVote(room);
    const [a, b] = r.alive(room).slice(0, 2), voters = r.alive(room);
    voters.forEach(v => r.vote(room, v, { targetId: v.id === a.id ? b.id : v.id === b.id ? a.id : null }));
    const tally = room.history.at(-1); assert.equal(tally.reason, 'signal'); assert.equal(tally.outs.length, 0); assert.equal(room.phase, 'voteResult'); assert.ok(a.alive && b.alive);
    assert.equal(sig.used.signal, true);
  }
  // Framer: a framed good traveller reads BAD to tonight's Inspector check.
  {
    const room = crewRoom(['careful', 'brave', 'passenger', 'inspector', 'medic', 'framer', 'saboteur']), f = person(room, 'framer'), ins = person(room, 'inspector'), good = person(room, 'careful');
    rejected(() => r.nightChoice(room, f, { power: 'frame', targetId: person(room, 'saboteur').id }), 400);
    r.nightChoice(room, f, { attackId: person(room, 'passenger').id }); r.nightChoice(room, f, { power: 'frame', targetId: good.id });
    assert.equal(room.night.choices[f.id].attackId, person(room, 'passenger').id);
    rejected(() => r.nightChoice(room, f, { power: 'frame', targetId: good.id }), 409);
    toResponses(room); r.nightChoice(room, ins, { power: 'check', targetId: good.id }); assert.equal(ins.reports.at(-1).alignment, 'bad');
  }
  // Silencer: the gagged traveller skips the next lounge, and everyone sees it.
  {
    const room = crewRoom(['careful', 'brave', 'passenger', 'inspector', 'medic', 'silencer', 'saboteur']), sil = person(room, 'silencer'), quiet = person(room, 'careful');
    r.nightChoice(room, sil, { power: 'gag', targetId: quiet.id }); toMorning(room); r.advance(room); r.advance(room);
    assert.equal(room.phase, 'discussion'); assert.ok(!room.speakingOrder.includes(quiet.id));
    assert.deepEqual(room.speeches.find(m => m.id === quiet.id), { round: 1, id: quiet.id, text: '', gagged: true });
  }
  // Smuggler: tonight's attack walk is silent: no footsteps and invisible to the Conductor.
  {
    const room = crewRoom(['careful', 'brave', 'passenger', 'conductor', 'medic', 'smuggler', 'saboteur']), sm = person(room, 'smuggler'), c = person(room, 'conductor'), t = person(room, 'passenger');
    // Using the power before choosing a target does not count as choosing Skip.
    r.nightChoice(room, sm, { power: 'smuggle' }); assert.equal(r.view(room, sm).me.teamChoices.find(c => c.id === sm.id).selected, false);
    for (const s of room.players.filter(p => r.group(p) === 'saboteur')) { r.nightChoice(room, s, { attackId: t.id }); }
    toResponses(room);
    r.nightChoice(room, c, { power: 'manifest', targetId: sm.id }); assert.equal(c.reports.at(-1).walked, false);
    toMorning(room); assert.equal(t.alive, false); assert.ok(room.nightLog[0].silentWalk); assert.ok(!room.nightLog[0].footsteps.some(w => w.kind === 'saboteur'));
  }
  // Bad mixes: several specials, one per Saboteur.
  {
    assert.deepEqual(r.validateLoadout(10, { crew: ['inspector'], passengers: [], bad: ['framer', 'silencer', 'smuggler'] }), { crew: ['inspector'], passengers: [], bad: ['framer', 'silencer', 'smuggler'] });
    rejected(() => r.validateLoadout(8, { crew: ['inspector'], passengers: [], bad: ['framer', 'silencer', 'smuggler'] }), 400);
    const roles = r.plan(8, { roles: { crew: ['inspector'], passengers: [], bad: ['framer', 'smuggler'] } });
    assert.deepEqual(['framer', 'smuggler'].map(k => roles.filter(x => x === k).length), [1, 1]); assert.equal(roles.length, 8);
  }
  // Loadouts: any Crew mix; a Trainee still needs Inspector or Medic; a 5-player Crew member brings information.
  {
    assert.deepEqual(r.validateLoadout(8, { crew: ['guard', 'steward'], passengers: [], saboteur: 'normal' }).crew, ['guard', 'steward']);
    rejected(() => r.validateLoadout(8, { crew: ['trainee', 'guard'], passengers: [], saboteur: 'normal' }), 400);
    rejected(() => r.validateLoadout(5, { crew: ['guard'], passengers: [], saboteur: 'normal' }), 400);
    assert.deepEqual(r.validateLoadout(5, { crew: ['porter'], passengers: [], saboteur: 'normal' }).crew, ['porter']);
    for (let i = 0; i < 40; i++) { const l = r.randomLoadout(5 + (i % 8)); r.validateLoadout(5 + (i % 8), l); }
  }
  // Five-player backup: the single Crew member falls on night 1, so a random Passenger takes the job (and the medicine state).
  for (const crewRole of ['inspector', 'medic']) {
    const room = fixture(['careful', 'witness', 'passenger', crewRole, 'saboteur']); room.nightMode = 'shared'; r.phase(room, 'night', 45);
    const crew = person(room, crewRole), passengers = room.players.filter(p => r.group(p) === 'passenger');
    attack(room, crew.id); r.advance(room);
    if (crewRole === 'medic') r.medicineChoice(room, crew, { power: 'poison', targetId: passengers[0].id });
    morning(room);
    assert.ok(!room.winner);
    const heirs = room.players.filter(p => p.alive && p.role === crewRole); assert.equal(heirs.length, 1);
    assert.ok(passengers.includes(heirs[0])); assert.equal(heirs[0].originalRole === crewRole, false); assert.equal(heirs[0].promotedAt, 1);
    assert.deepEqual(heirs[0].reports.at(-1), { round: 1, type: 'promotion', role: crewRole, backup: true });
    if (crewRole === 'medic') assert.deepEqual(room.medicine, { heal: 1, poison: 0 });
  }
  // Not after the first night, and not in bigger games: losing every Crew member still ends the journey.
  {
    const room = fixture(['careful', 'witness', 'passenger', 'inspector', 'saboteur']); room.nightMode = 'shared'; room.round = 2; r.phase(room, 'night', 45);
    attack(room, person(room, 'inspector').id); while (room.phase === 'night') r.advance(room); assert.equal(room.winner, 'bad');
    const six = fixture(['careful', 'witness', 'passenger', 'inspector', 'saboteur', 'saboteur']); six.nightMode = 'shared'; r.phase(six, 'night', 45);
    attack(six, person(six, 'inspector').id); while (six.phase === 'night') r.advance(six); assert.equal(six.winner, 'bad');
  }
  const shared = () => { const room = fixture(['careful','brave','witness','passenger','inspector','medic','trainee','saboteur','blocker']); room.nightMode = 'shared'; r.phase(room, 'night', 45); return room; };
  for (const blockedRole of [null, 'careful', 'brave', 'medic', 'inspector', 'witness']) {
    const room = shared(), c = person(room,'careful'), b = person(room,'brave'), m = person(room,'medic'), i = person(room,'inspector'), w = person(room,'witness'), bad = person(room,'blocker');
    const patient = person(room,'passenger');
    assert.equal(r.nightRole(room),'moves');
    rejected(()=>r.nightChoice(room,i,{power:'check',targetId:bad.id}),403);
    rejected(()=>r.medicineChoice(room,m,{power:'heal'}),403);
    r.nightChoice(room,c,{power:'lock'}); r.nightChoice(room,b,{power:'cover',targetId:patient.id});
    attack(room,patient.id);
    if (blockedRole) r.nightChoice(room,bad,{power:'block',targetId:person(room,blockedRole).id,attackId:patient.id});
    r.nightChoice(room,bad,{attackId:patient.id}); // Editing attack must not cancel its block.
    for (const p of room.players) {
      const v = r.view(room,p); assert.equal(v.nightPhase,1); assert.equal(v.duration,45); assert.equal('patientId' in v.me,false);
      if (r.group(p)!=='saboteur') assert.equal('teamChoices' in v.me,false);
      assert.ok(v.players.every(q=>!q.role));
    }
    assert.equal(room.phase,'night'); r.advance(room); assert.equal(r.nightRole(room),'responses'); assert.equal(room.duration,45);
    rejected(()=>r.nightChoice(room,bad,{attackId:i.id}),403);
    rejected(()=>r.nightChoice(room,b,{power:'pass'}),403);
    if (blockedRole==='medic') { rejected(()=>r.medicineChoice(room,m,{power:'heal'}),409); assert.equal(room.medicine.heal,1); assert.equal(r.view(room,m).me.patientId,null); }
    else r.medicineChoice(room,m,{power:'heal'});
    r.nightChoice(room,i,{power:'check',targetId:bad.id}); r.nightChoice(room,w,{power:'watch'});
    assert.equal(i.reports[0].type,blockedRole==='inspector'?'check-blocked':'check');
    assert.equal(w.reports[0].type,blockedRole==='witness'?'watch-blocked':'watch');
    if(blockedRole!=='inspector')assert.equal(i.reports[0].alignment,'bad');
    assert.equal(room.phase,'night'); r.advance(room); assert.equal(room.phase,'gathering');
    const out=room.history[0].outs.find(p=>p.id===patient.id);
    if(blockedRole==='brave'||blockedRole==='medic')assert.equal(out,undefined);
    else assert.deepEqual(out.causes,['overdose']);
    for(const p of room.players)assert.ok(r.view(room,p).history[0].outs.every(o=>!o.role&&!o.group));
  }
  // Actual fatal causes, including simultaneous attack and poison, are public without exact roles.
  for(const kind of ['attack','poison','both','overdose']) {
    const room=shared(),target=person(room,'passenger'),med=person(room,'medic');
    if(kind!=='poison')attack(room,target.id);
    if(kind==='overdose')r.nightChoice(room,person(room,'brave'),{power:'cover',targetId:target.id});
    r.advance(room);
    if(kind==='poison'||kind==='both')r.medicineChoice(room,med,{power:'poison',targetId:target.id});
    if(kind==='overdose')r.medicineChoice(room,med,{power:'heal'});
    r.advance(room);const causes=kind==='both'?['attack','poison']:[kind];
    assert.deepEqual(room.history[0].outs[0].causes,causes);
    assert.deepEqual(r.view(room,med).history[0].outs[0].causes,causes);
  }
  // Spent or removed powers do not shorten the two windows; old nights upgrade at a boundary.
  const room=shared();room.players.forEach(p=>p.used={lock:true,cover:true,watch:true,block:true});
  r.advance(room);assert.equal(room.duration,45);r.advance(room);assert.equal(room.phase,'gathering');
  const old=fixture();delete old.nightMode;assert.equal(r.nightRole(old),'saboteur');r.beginNight(old);r.advance(old);assert.equal(r.nightRole(old),'moves');assert.equal(old.duration,45);
}
function socialTests() {
  // Reactions, shop, throws and pins: separate Last Train wallet, never at night, never on the step fence.
  const room=fixture(['careful','brave','witness','passenger','inspector','medic','trainee','saboteur','blocker']);room.nightMode='shared';
  const [a,b,c]=room.players,bad=person(room,'saboteur');
  assert.equal(room.phase,'night');rejected(()=>r.emote(room,a,'laugh',1000),409);rejected(()=>r.throwGift(room,a,'tomato',b.id,1000),409);
  room.phase='gathering';rejected(()=>r.emote(room,a,'ez',1000),400);
  assert.equal(r.emote(room,a,'sus',1000),true);assert.equal(r.emote(room,a,'shh',1500),false);assert.equal(r.emote(room,a,'eyes',2000),true);
  assert.deepEqual(r.view(room,b).emotes.map(x=>x.e),['sus','eyes']);
  a.alive=false;assert.equal(r.emote(room,a,'rip',4000),true);a.alive=true; // ghosts may still react
  assert.equal(r.view(room,a).me.wallet.wp,r.START_WP);
  rejected(()=>r.buy(room,a,'frame','rainbow'),402);rejected(()=>r.buy(room,a,'hat','x'),400);rejected(()=>r.buy(room,a,'gift','ghost'),400);
  r.buy(room,a,'frame','silver');rejected(()=>r.buy(room,a,'frame','silver'),409);
  assert.equal(r.view(room,a).me.wallet.wp,r.START_WP-15);assert.equal(r.view(room,b).players.find(p=>p.id===a.id).frame,'silver');
  r.wear(room,a,'');assert.equal(r.view(room,b).players.find(p=>p.id===a.id).frame,'');rejected(()=>r.wear(room,a,'gold'),403);
  rejected(()=>r.throwGift(room,a,'tomato',b.id,5000),403);
  r.buy(room,a,'gift','tomato');assert.equal(r.view(room,a).me.wallet.gifts.tomato,3);
  rejected(()=>r.throwGift(room,a,'tomato',a.id,5000),400);
  assert.equal(r.throwGift(room,a,'tomato',b.id,5000),true);assert.equal(r.throwGift(room,a,'tomato',b.id,5500),false);
  assert.equal(r.view(room,c).gifts[0].to,b.id);assert.equal(r.view(room,a).me.wallet.gifts.tomato,2);
  // A speaker's first five seconds are protected.
  room.phase='discussion';room.speakingOrder=[b.id];room.speakerIndex=0;room.duration=20;room.deadline=Date.now()+18000;
  rejected(()=>r.throwGift(room,a,'tomato',b.id,Date.now()),409);room.deadline=Date.now()+10000;assert.equal(r.throwGift(room,a,'tomato',b.id,Date.now()),true);
  // Suspect pins are public counts only, and reset each night.
  room.phase='voting';r.suspect(room,a,bad.id);r.suspect(room,b,bad.id);rejected(()=>r.suspect(room,c,c.id),400);
  const pinned=r.view(room,c);assert.equal(pinned.players.find(p=>p.id===bad.id).pins,2);assert.equal(pinned.me.suspect,null);assert.equal(r.view(room,a).me.suspect,bad.id);
  assert.ok(!JSON.stringify(pinned).includes('"suspects"'));
  r.suspect(room,a,null);assert.equal(r.view(room,c).players.find(p=>p.id===bad.id).pins,1);
  r.beginNight(room);assert.deepEqual(room.suspects,{});
  // Vote WP, last words and the longer result screen.
  room.phase='voting';room.electorate=r.alive(room).map(p=>p.id);room.votes={};room.voteAttempt=1;
  for(const p of r.alive(room))room.votes[p.id]={targetId:p.id===bad.id?a.id:bad.id,weight:1};
  const before=r.balance(room,b);r.resolveVote(room);
  assert.equal(room.phase,'voteResult');assert.equal(room.duration,20);assert.equal(r.balance(room,b),before+5);
  rejected(()=>r.lastWords(room,a,'Not me'),403);r.lastWords(room,bad,'  You will regret this  ');rejected(()=>r.lastWords(room,bad,'Again'),409);
  assert.equal(r.view(room,a).history.at(-1).lastWords.text,'You will regret this');
  assert.ok(r.view(room,b).history.at(-1).votes.length>0);
  // Finishing pays the winners, survivors and awards, and keeps a session tally.
  room.winner='good';r.finish(room);assert.equal(room.phase,'finished');
  const v=r.view(room,b);assert.ok(v.me.wallet.earnings.some(e=>e.reason==='Your team won'&&e.n===20));
  assert.ok(v.awards.eye.includes(b.id));assert.equal(v.session[b.id].wins,1);assert.equal(v.session[bad.id].wins,0);
  // Speaking time setting
  room.settings.speakSeconds=45;r.beginDiscussion(room);assert.equal(room.duration,45);
}
function roundFiveTests() {
  const shared = (roles, event) => { const room = fixture(roles); room.nightMode = 'shared'; room.settings.events = false; if (event) room.event = { key: event, round: room.round }; r.phase(room, 'night', 45); return room; };
  // Witness: two sightings, Watch or Glimpse; a glimpse shows two faces, one a Saboteur (three with a single Saboteur).
  {
    const room = shared(['witness','passenger','passenger','inspector','medic','saboteur','saboteur']), w = person(room,'witness');
    r.advance(room); r.nightChoice(room, w, { power: 'glimpse' });
    const g = w.reports.at(-1); assert.equal(g.type, 'glimpse'); assert.equal(g.ids.length, 2); assert.ok(!g.ids.includes(w.id));
    assert.equal(g.ids.filter(id => r.group(room.players.find(p => p.id === id)) === 'saboteur').length, 1);
    assert.equal(r.sightsLeft(w), 1); assert.equal(r.view(room, w).me.sightsLeft, 1);
    w.used.sight = 1; room.night.choices = {}; r.nightChoice(room, w, { power: 'watch' }); assert.equal(r.sightsLeft(w), 0); assert.equal(w.used.watch, true);
    room.night.choices = {}; rejected(() => r.nightChoice(room, w, { power: 'glimpse' }), 409);
    const solo = shared(['witness','passenger','passenger','inspector','saboteur']), w2 = person(solo,'witness'); r.advance(solo); r.nightChoice(solo, w2, { power: 'glimpse' }); assert.equal(w2.reports.at(-1).ids.length, 3);
    const legacy = shared(['witness','passenger','passenger','inspector','saboteur']), w3 = person(legacy,'witness'); w3.used.watch = true; r.advance(legacy); rejected(() => r.nightChoice(legacy, w3, { power: 'watch' }), 409);
  }
  // Forger: Disguise makes one Saboteur read GOOD to the Inspector tonight; allowed even as the only Saboteur.
  {
    r.validateLoadout(5, { crew: ['inspector'], passengers: [], saboteur: 'forger' }); rejected(() => r.validateLoadout(5, { crew: ['inspector'], passengers: [], saboteur: 'blocker' }), 400);
    const room = shared(['passenger','passenger','inspector','medic','forger','saboteur']), f = person(room,'forger'), mate = person(room,'saboteur'), i = person(room,'inspector');
    rejected(() => r.nightChoice(room, f, { power: 'disguise', targetId: i.id }), 400);
    r.nightChoice(room, f, { power: 'disguise', targetId: mate.id }); rejected(() => r.nightChoice(room, f, { power: 'disguise', targetId: f.id }), 409);
    r.nightChoice(room, f, { attackId: i.id }); assert.equal(room.night.choices[f.id].disguiseId, mate.id);
    r.advance(room); r.nightChoice(room, i, { power: 'check', targetId: mate.id }); assert.equal(i.reports.at(-1).alignment, 'good');
    const next = shared(['passenger','passenger','inspector','medic','forger','saboteur']), i2 = person(next,'inspector'); r.advance(next); r.nightChoice(next, i2, { power: 'check', targetId: person(next,'forger').id }); assert.equal(i2.reports.at(-1).alignment, 'bad');
  }
  // Carriage events.
  {
    const cut = shared(['witness','passenger','inspector','medic','saboteur'], 'power-cut'); r.advance(cut);
    rejected(() => r.nightChoice(cut, person(cut,'inspector'), { power: 'check', targetId: person(cut,'saboteur').id }), 409); rejected(() => r.nightChoice(cut, person(cut,'witness'), { power: 'glimpse' }), 409); assert.equal(r.sightsLeft(person(cut,'witness')), 2);
    const quiet = shared(['witness','passenger','inspector','medic','saboteur'], 'quiet'); rejected(() => r.sendLetter(quiet, quiet.players[0], quiet.players[1].id, 'Psst'), 409);
    const moon = shared(['witness','passenger','inspector','medic','saboteur'], 'full-moon'); moon.deadline = Date.now() + 5000; rejected(() => r.nightChoice(moon, person(moon,'saboteur'), { attackId: moon.players[0].id }), 409);
    moon.deadline = Date.now() + 44000; r.nightChoice(moon, person(moon,'saboteur'), { attackId: moon.players[0].id });
    const day = shared(['witness','passenger','inspector','medic','saboteur'], 'express'); day.settings.speakSeconds = 30; r.beginDiscussion(day); assert.equal(day.duration, 15); r.beginVote(day); assert.equal(day.duration, 30);
    day.event = { key: 'long-tunnel', round: day.round }; r.beginDiscussion(day); assert.equal(day.duration, 60);
    day.event = { key: 'fog', round: day.round }; day.phase = 'discussion'; rejected(() => r.emote(day, day.players[0], 'laugh', 1), 409); assert.equal(r.view(day, day.players[0]).socialOpen, false);
    const sealed = shared(['witness','passenger','inspector','medic','saboteur'], 'sealed'); sealed.sealedRounds = [sealed.round]; r.beginVote(sealed);
    for (const p of r.alive(sealed)) sealed.votes[p.id] = { targetId: person(sealed,'passenger').id, weight: 1 };
    r.resolveVote(sealed); assert.equal(r.view(sealed, sealed.players[0]).history.at(-1).votes, null); assert.equal(r.view(sealed, sealed.players[0]).history.at(-1).sealed, true);
    const bag = shared(['witness','passenger','inspector','medic','saboteur'], 'luggage'); r.advance(bag); r.advance(bag);
    for (const p of r.alive(bag)) { const clue = p.reports.find(x => x.type === 'clue'); assert.ok(clue); assert.notEqual(clue.targetId, p.id); const t = bag.players.find(q => q.id === clue.targetId); assert.notEqual(t.role, clue.role); assert.notEqual(r.group({ role: clue.role }), 'saboteur'); }
    assert.equal(bag.nightLog.length, 1);
    const view = r.view(bag, bag.players[0]); assert.equal(view.nightLog, null); assert.ok(!JSON.stringify(view).includes('"nightLog":['));
  }
  // Ghost guess: only out good players, once, scored at the finale.
  {
    const room = shared(['witness','passenger','inspector','medic','saboteur','saboteur']), out = person(room,'passenger'), bad = room.players.filter(p => r.group(p) === 'saboteur');
    rejected(() => r.ghostGuess(room, out, bad.map(p => p.id)), 409);
    out.alive = false; rejected(() => r.ghostGuess(room, out, [bad[0].id]), 400); r.ghostGuess(room, out, bad.map(p => p.id)); rejected(() => r.ghostGuess(room, out, bad.map(p => p.id)), 409);
    // A Saboteur ghost guesses who still holds a power, never a teammate.
    // A Saboteur ghost matches each power still aboard to a traveller, never a teammate.
    bad[0].alive = false; const sv = r.view(room, bad[0]).me; assert.equal(sv.ghostKind, 'powers'); assert.deepEqual(sv.ghostRoles, ['witness', 'inspector', 'medic']);
    const holder = k => room.players.find(p => p.role === k).id;
    rejected(() => r.ghostGuess(room, bad[0], [bad[1].id, holder('inspector'), holder('medic')]), 400);
    r.ghostGuess(room, bad[0], [holder('witness'), holder('medic'), holder('inspector')]);
    room.winner = 'good'; r.finish(room); const v = r.view(room, out);
    assert.ok(v.me.wallet.earnings.some(e => e.reason === 'Ghost guess: 2 right' && e.n === 10)); assert.ok(v.me.wallet.earnings.some(e => e.reason === 'Ghost guess: all right')); assert.ok(v.ghosts[out.id]);
    assert.ok(r.view(room, bad[0]).me.wallet.earnings.some(e => e.reason === 'Ghost guess: 1 right' && e.n === 5)); assert.deepEqual(v.ghosts[bad[0].id].roles, ['witness', 'inspector', 'medic']); assert.ok(Array.isArray(v.nightLog));
  }
  // Restart: deal again or back to the platform, seating observers.
  {
    const room = shared(['witness','passenger','inspector','medic','saboteur']); room.observers = [{ id: 'o1', name: 'Late', observer: true, alive: false, avatarIndex: 3, used: {}, reports: [] }];
    r.restart(room, 'lobby'); assert.equal(room.phase, 'lobby'); assert.equal(room.players.length, 6); assert.deepEqual(room.observers, []); assert.ok(room.players.every(p => !p.role && p.alive === undefined)); assert.equal(room.seatOrder, null);
    assert.equal(r.view(room, room.players[5]).players.length, 6);
    r.restart(room, 'deal'); assert.equal(room.phase, 'briefing'); assert.ok(room.players.every(p => p.role));
  }
  // Footsteps on a looped corridor: the walker takes the shorter way; only listening travellers hear; the clue never names the destination.
  const listenAll = room => { room.night.listen = Object.fromEntries(room.players.map(p => [p.id, { flips: ['heads'], heads: true }])); };
  {
    const room = shared(['passenger','passenger','passenger','passenger','inspector','medic','saboteur']);
    const bad = room.players.find(p => r.group(p) === 'saboteur'), others = room.players.filter(p => p !== bad);
    room.seatOrder = [bad.id, ...others.map(p => p.id)];
    while (r.nightRole(room) !== 'moves') r.advance(room); listenAll(room);
    r.nightChoice(room, bad, { attackId: others[1].id }); while (room.phase === 'night') r.advance(room);
    const log = room.nightLog.at(-1).footsteps[0]; assert.deepEqual([log.kind, log.by, log.from, log.to, log.route, log.heardBy], ['saboteur', bad.id, 1, 3, [1, 2, 3], others[0].id]);
    const rep = others[0].reports.find(x => x.type === 'footsteps'); assert.equal(rep.cabin, 2); assert.equal(rep.dir, 1); assert.deepEqual(rep.from, [1, 7, 6]); assert.match(rep.time, /^[1-3]:\d\d AM$/);
    const loop = shared(['passenger','passenger','passenger','passenger','inspector','medic','saboteur']); const b2 = loop.players.find(p => r.group(p) === 'saboteur'), o2 = loop.players.filter(p => p !== b2);
    loop.seatOrder = [b2.id, ...o2.map(p => p.id)]; while (r.nightRole(loop) !== 'moves') r.advance(loop); listenAll(loop); r.nightChoice(loop, b2, { attackId: o2[4].id }); while (loop.phase === 'night') r.advance(loop);
    assert.deepEqual(loop.nightLog.at(-1).footsteps[0].route, [1, 7, 6]); assert.equal(loop.nightLog.at(-1).footsteps[0].heardBy, o2[5].id); assert.deepEqual(o2[5].reports.find(x => x.type === 'footsteps').from, [1, 2, 3]);
    // Nobody listening: the walk happens but nobody hears it.
    const deaf = shared(['passenger','passenger','passenger','passenger','inspector','medic','saboteur']); const b3 = deaf.players.find(p => r.group(p) === 'saboteur'), o3 = deaf.players.filter(p => p !== b3);
    deaf.seatOrder = [b3.id, ...o3.map(p => p.id)]; while (r.nightRole(deaf) !== 'moves') r.advance(deaf); r.nightChoice(deaf, b3, { attackId: o3[2].id }); while (deaf.phase === 'night') r.advance(deaf);
    assert.equal(deaf.nightLog.at(-1).footsteps[0].heardBy, null); assert.ok(deaf.players.every(p => !p.reports.some(x => x.type === 'footsteps')));
  }
  {
    // Coin flips: phase 1 only, good travellers only, at most two flips, stop after heads.
    const room = shared(['passenger','passenger','passenger','brave','inspector','medic','saboteur']); const good = room.players.find(p => p.role === 'brave'), bad = room.players.find(p => r.group(p) === 'saboteur');
    while (r.nightRole(room) !== 'moves') r.advance(room);
    assert.throws(() => r.listen(room, bad), /Only good/);
    r.listen(room, good); const first = room.night.listen[good.id];
    if (first.heads) assert.throws(() => r.listen(room, good), /already listening/); else { r.listen(room, good); assert.equal(first.flips.length, 2); assert.throws(() => r.listen(room, good)); }
    assert.deepEqual(r.view(room, good).me.listen, first);
    r.advance(room); assert.throws(() => r.listen(room, room.players.find(p => p.role === 'inspector')), /phase 1/);
    // Brave walks to whoever they protect, and can be heard like a Saboteur.
    const b = shared(['passenger','passenger','passenger','brave','inspector','medic','saboteur']); const brave = b.players.find(p => p.role === 'brave'), rest = b.players.filter(p => p !== brave);
    b.seatOrder = [brave.id, ...rest.map(p => p.id)]; while (r.nightRole(b) !== 'moves') r.advance(b); listenAll(b);
    r.nightChoice(b, brave, { power: 'cover', targetId: rest[1].id }); while (b.phase === 'night') r.advance(b);
    const bw = b.nightLog.at(-1).footsteps.find(w => w.kind === 'brave'); assert.deepEqual([bw.by, bw.route, bw.heardBy], [brave.id, [1, 2, 3], rest[0].id]);
  }
  {
    const room = shared(['passenger','passenger','passenger','inspector','saboteur']); const bad = room.players.find(p => r.group(p) === 'saboteur'), next = room.players.find(p => p !== bad);
    room.seatOrder = [bad.id, next.id, ...room.players.filter(p => p !== bad && p !== next).map(p => p.id)];
    while (r.nightRole(room) !== 'moves') r.advance(room); listenAll(room); r.nightChoice(room, bad, { attackId: next.id }); while (room.phase === 'night') r.advance(room);
    assert.equal(room.nightLog.at(-1).footsteps[0].heardBy, null);
    const off = shared(['passenger','passenger','passenger','inspector','saboteur']); off.settings.footsteps = false; const b2 = off.players.find(p => r.group(p) === 'saboteur');
    while (r.nightRole(off) !== 'moves') r.advance(off); r.nightChoice(off, b2, { attackId: off.players.find(p => p !== b2).id }); while (off.phase === 'night') r.advance(off);
    assert.deepEqual(off.nightLog.at(-1).footsteps, []); assert.throws(() => r.listen(off, off.players[0]));
  }
  {
    const room=shared(['passenger','passenger','passenger','passenger','inspector','medic','saboteur','saboteur']);
    const [a,b]=room.players.slice(-2);
    rejected(()=>r.nightChoice(room,a,{power:'walk',walkerId:b.id}),403);
    for(let n=0;n<4;n++){
      assert.equal(r.corridorView(room,b).lead,n%2?b.id:a.id);
      r.advance(room);assert(!r.corridorView(room,a).strike);
      r.beginNight(room);r.advance(room);
    }
  }
  // A locked door clicks: listening neighbours on either side hear which cabin; others and a blocked lock hear nothing.
  for (const blocked of [false, true]) {
    const room = shared(['careful','passenger','passenger','passenger','inspector','medic','saboteur','blocker']), c = person(room,'careful'), order = room.seatOrder, at = order.indexOf(c.id), n = order.length;
    const near = [order[(at + n - 1) % n], order[(at + 1) % n]].map(id => room.players.find(p => p.id === id)), far = room.players.find(p => p.id === order[(at + 3) % n]);
    while (r.nightRole(room) !== 'moves') r.advance(room);
    for (const p of [...near, far]) (room.night.listen ||= {})[p.id] = { flips: ['heads'], heads: true };
    r.nightChoice(room, c, { power: 'lock' }); if (blocked) r.nightChoice(room, person(room,'blocker'), { power: 'block', targetId: c.id, attackId: near[0].id });
    while (room.phase === 'night') r.advance(room);
    const heard = p => p.reports.some(x => x.type === 'lock' && x.near.includes(at + 1) && !('cabin' in x));
    if (!blocked) { assert.ok(near.every(heard)); assert.ok(!heard(far)); assert.deepEqual(room.nightLog.at(-1).locks[0].heardBy.sort(), near.map(p => p.id).sort()); }
    else { assert.equal(room.nightLog.at(-1).blockedId, c.id); assert.ok(![...near, far].some(heard)); }
  }
  // Two tails, then rubbing the coin earns exactly one more flip; heads plus a steady ear gives sharp ears,
  // which names the side of a lock click.
  {
    const room = shared(['careful','brave','trainee','speaker','inspector','medic','saboteur']), c = person(room,'careful'), order = room.seatOrder, at = order.indexOf(c.id), n = order.length;
    const near = [order[(at + 1) % n], order[(at + n - 1) % n]].map(id => room.players.find(p => p.id === id)).find(p => r.group(p) !== 'saboteur'); while (r.nightRole(room) !== 'moves') r.advance(room);
    assert.throws(() => r.earnFlip(room, near), /used up/);
    room.night.listen = { [near.id]: { flips: ['tails', 'tails'], heads: false } };
    assert.throws(() => r.listen(room, near), /used your flips/); r.earnFlip(room, near); assert.throws(() => r.earnFlip(room, near), /used up/);
    room.night.listen[near.id].flips.push('tails'); r.earnFlip(room, near); assert.equal(room.night.listen[near.id].bonus, 2);
    room.night.listen[near.id].flips.push('tails'); assert.throws(() => r.earnFlip(room, near), /used up/); assert.throws(() => r.listen(room, near), /used your flips/);
    assert.deepEqual(r.RUB_TAPS, [15, 25]);
    room.night.listen[near.id] = { flips: ['heads'], heads: true }; r.sharpen(room, near); assert.throws(() => r.sharpen(room, person(room,'saboteur')), /Only good/);
    r.nightChoice(room, c, { power: 'lock' }); while (room.phase === 'night') r.advance(room);
    const rep = near.reports.find(x => x.type === 'lock'); assert.ok(rep.sharp); assert.deepEqual(rep.near, [at + 1]);
  }
  // Ghost guesses: open until the journey ends, naming only Saboteurs still aboard from travellers still aboard.
  {
    const room = shared(['passenger','passenger','passenger','inspector','medic','saboteur']); const bad = room.players.find(p => r.group(p) === 'saboteur'), out = room.players.find(p => p.role === 'passenger');
    while (r.nightRole(room) !== 'moves') r.advance(room); r.nightChoice(room, bad, { attackId: out.id }); while (room.phase === 'night') r.advance(room);
    assert.equal(out.alive, false); assert.equal(r.view(room, out).me.ghostOpen, true); assert.equal(r.view(room, out).me.ghostNeed, 1);
    for (let n = 0; n < 3; n++) { while (room.phase !== 'gathering') r.advance(room); r.advance(room); }
    assert.equal(r.view(room, out).me.ghostOpen, true);
    const gone = room.players.find(p => p.role === 'passenger' && p !== out); gone.alive = false;
    assert.throws(() => r.ghostGuess(room, out, [gone.id]), /Choose 1/); r.ghostGuess(room, out, [bad.id]);
    // Two Saboteurs with one already out: the guess names just one, never the one already out.
    const two = shared(['passenger','passenger','inspector','medic','saboteur','saboteur']), ghost = person(two, 'passenger'), [b1, b2] = two.players.filter(p => r.group(p) === 'saboteur');
    ghost.alive = false; b1.alive = false; assert.equal(r.view(two, ghost).me.ghostNeed, 1);
    assert.throws(() => r.ghostGuess(two, ghost, [b1.id, b2.id]), /Choose 1/); assert.throws(() => r.ghostGuess(two, ghost, [b1.id]), /Choose 1/); r.ghostGuess(two, ghost, [b2.id]);
    two.winner = 'good'; r.finish(two); assert.ok(r.view(two, ghost).me.wallet.earnings.some(e => e.reason === 'Ghost guess: all right'));
  }
  // Ghost Climb: open to every player who is out, before or after their guess; a finished climb reveals one chosen role.
  {
    const room = shared(['passenger','passenger','passenger','inspector','medic','saboteur']); const bad = room.players.find(p => r.group(p) === 'saboteur'), out = room.players.find(p => p.role === 'passenger'), alive = room.players.find(p => p.role === 'inspector');
    assert.throws(() => r.ghostClimb(room, alive), /opens once/);
    while (r.nightRole(room) !== 'moves') r.advance(room); r.nightChoice(room, bad, { attackId: out.id }); while (room.phase === 'night') r.advance(room);
    assert.equal(r.view(room, out).me.climbOpen, true);
    r.ghostClimb(room, out); assert.ok(r.view(room, out).me.ghostClimb.seed >= 0);
    assert.throws(() => r.ghostReveal(room, out, alive.id), /peak/);
    room.climbs[out.id].startedAt -= r.CLIMB_MIN_MS + 1; r.ghostReveal(room, out, alive.id);
    assert.deepEqual(out.reports.at(-1), { type: 'ghostReveal', round: room.round, targetId: alive.id, role: 'inspector' });
    assert.throws(() => r.ghostReveal(room, out, bad.id), /Start a climb/);
    r.ghostClimb(room, out); room.climbs[out.id].startedAt -= r.CLIMB_MIN_MS + 1; assert.throws(() => r.ghostReveal(room, out, alive.id), /not seen/);
    assert.equal(r.view(room, alive).me.climbOpen, false); assert.ok(!r.view(room, alive).me.reports.some(x => x.type === 'ghostReveal'));
  }
  // Ghost Climb courses: deterministic per seed, and every jump is proven possible with the game's own physics.
  {
    const fs = require('node:fs'), vm = require('node:vm'), sandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname, '../public/last-train-climb.js'), 'utf8'), sandbox);
    const { ghostClimbCourse, ghostClimbSim } = sandbox.window;
    for (let seed = 1; seed <= 12; seed++) {
      const a = ghostClimbCourse(seed), b = ghostClimbCourse(seed);
      assert.deepEqual(a.blocks.map(x => [x.x, x.y, x.z, x.kind]), b.blocks.map(x => [x.x, x.y, x.z, x.kind]));
      assert.ok(a.blocks.some(x => x.kind === 'peak') && a.blocks.some(x => x.kind === 'gold') && a.top > 4);
    }
    // Standing still on the start platform never falls through.
    const sim = ghostClimbSim(ghostClimbCourse(3).blocks); for (let i = 0; i < 120; i++) sim.step(1 / 60, i * 16.7, 0, 0, false);
    assert.equal(sim.me.y, .5); assert.ok(sim.me.ground);
  }
  // Auto shuffle draws a valid new mix whenever a journey starts; mornings give everyone time to think.
  {
    const room = shared(['witness','passenger','inspector','medic','saboteur']); room.settings.autoShuffle = true; room.settings.roles = null;
    for (let i = 0; i < 6; i++) { r.restart(room, 'deal'); assert.ok(room.settings.roles); assert.deepEqual(r.validateLoadout(5, room.settings.roles), room.settings.roles); assert.equal(room.players.filter(p => r.group(p) === 'saboteur').length, 1); }
    // A mix the host shuffled or picked in the lobby is kept for that journey only.
    const kept = r.randomLoadout(5); room.settings.roles = kept; room.settings.mixPicked = true; r.restart(room, 'deal');
    assert.deepEqual(room.settings.roles, kept); assert.equal(room.settings.mixPicked, undefined);
    assert.equal(r.TIMERS.morning, 30);
  }
}
function engineTests() {
  const counts = [[3,1,1],[2,2,2],[3,2,2],[4,2,2],[4,3,2],[4,3,3],[5,3,3],[6,3,3]];
  for(let n=5;n<=12;n++){
    const roles=r.plan(n);assert.equal(roles.length,n);assert.ok(roles.includes('witness'));
    assert.deepEqual(['passenger','crew','saboteur'].map(g=>roles.filter(role=>r.ROLES[role].group===g).length),counts[n-5]);
    assert.equal(roles.includes('trainee'),n>=9);assert.equal(roles.includes('blocker'),n===12);
  }
  assert.deepEqual(r.plan(4),[]);assert.deepEqual(r.plan(13),[]);assert.ok(r.plan(12,{extra:'speaker',blocker:false}).includes('speaker'));
  // Starting thresholds and the real deal agree at every supported player count.
  for(let n=5;n<=12;n++){
    const room={players:Array.from({length:n},(_,i)=>({id:'p'+i,name:'Player '+i})),settings:{discussion:'chat',events:false}};
    r.start(room);assert.equal(room.players.length,n);assert.ok(room.players.every(p=>p.role));
    const view=r.view(room,room.players[0]);assert.deepEqual(['passenger','crew','saboteur'].map(g=>view.counts[g]),counts[n-5]);
    assert.equal(view.mix.reduce((total,m)=>total+m.count,0),n);assert.equal(view.me.role,null);
  }
  for(const n of [4,13])rejected(()=>r.start({players:Array.from({length:n},(_,i)=>({id:'p'+i})),settings:{}}),409);
  // An already-dealt six-player game retains its original mix until replay.
  {
    const room=fixture(['careful','witness','passenger','inspector','medic','saboteur']);
    assert.equal(r.view(room,room.players[0]).mix.find(m=>m.role==='saboteur').count,1);
    r.start(room);assert.equal(r.view(room,room.players[0]).mix.find(m=>m.role==='saboteur').count,2);
  }
  // Every new journey asks for fresh shuffle entropy; refreshing the same match preserves the deal.
  {
    const room={players:Array.from({length:6},(_,i)=>({id:'p'+i,name:'Player '+i})),settings:{discussion:'chat',events:false}};
    const original=crypto.randomInt;let calls=0;
    try {
      crypto.randomInt=limit=>{calls++;return limit-1;};r.start(room);const first=room.players.map(p=>p.role);
      assert.equal(calls,16);assert.equal(room.match,1);assert.deepEqual(room.players.map(p=>p.id),['p0','p1','p2','p3','p4','p5']);
      for(const p of room.players)r.view(room,p);assert.equal(calls,16);assert.deepEqual(room.players.map(p=>p.role),first);
      crypto.randomInt=()=>{calls++;return 0;};r.start(room);
      assert.equal(calls,32);assert.equal(room.match,2);assert.notDeepEqual(room.players.map(p=>p.role),first);
      assert.deepEqual(room.players.map(p=>p.role).sort(),first.sort());
    }finally{crypto.randomInt=original;}
  }
  // Custom mixes allow all normal Passengers, one special Saboteur at most, and more Passengers than Crew except the six-player 2/2 split.
  for(let n=5;n<=12;n++){
    const slots=r.teamSlots(n),roles={crew:['medic'],passengers:[],saboteur:n===5?'normal':'blocker'};
    r.validateLoadout(n,roles);const mix=r.plan(n,{roles});assert.equal(mix.length,n);assert.equal(mix.filter(k=>k==='passenger').length,slots.good-1);
    assert.equal(mix.filter(k=>k==='blocker').length,n===5?0:1);
    for(let i=0;i<20;i++){const chosen=r.randomLoadout(n);r.validateLoadout(n,chosen);const mix=r.plan(n,{roles:chosen});assert.equal(mix.length,n);const passengers=mix.filter(k=>r.ROLES[k].group==='passenger').length;assert.ok(n===6?passengers>=chosen.crew.length:passengers>chosen.crew.length);}
  }
  r.validateLoadout(6,{crew:['inspector','medic'],passengers:[],saboteur:'normal'});
  rejected(()=>r.validateLoadout(6,{crew:['inspector','medic','trainee'],passengers:[],saboteur:'normal'}),400);
  rejected(()=>r.validateLoadout(5,{crew:['inspector','medic'],passengers:[],saboteur:'normal'}),400);
  rejected(()=>r.validateLoadout(7,{crew:['trainee'],passengers:[],saboteur:'normal'}),400);
  rejected(()=>r.validateLoadout(7,{crew:['medic','medic'],passengers:[],saboteur:'normal'}),400);
  rejected(()=>r.validateLoadout(5,{crew:['medic'],passengers:[],saboteur:'blocker'}),400);
  // Letters are private to sender and recipient, never public history, and stay in the letterbox once read.
  {
    const room=fixture(),[sender,recipient,other]=room.players;
    r.sendLetter(room,sender,recipient.id,'Meet me near cabin 4.');
    const id=r.view(room,recipient).me.letters[0].id;
    assert.equal(r.view(room,recipient).me.letters[0].text,'Meet me near cabin 4.');
    assert.equal(r.view(room,recipient).me.letters[0].read,false);
    assert.equal(r.view(room,sender).me.letters[0].to,recipient.id);assert.equal(r.view(room,sender).me.letters[0].read,true);
    assert.deepEqual(r.view(room,other).me.letters,[]);assert.ok(!JSON.stringify(r.view(room,other)).includes('Meet me near cabin 4.'));
    r.dismissLetters(room,other,[id]);assert.equal(room.letters[0].read,false);
    r.dismissLetters(room,recipient,[id]);assert.equal(room.letters.length,1);assert.equal(r.view(room,recipient).me.letters[0].read,true);
    r.dismissLetters(room,recipient,[id]);assert.equal(room.letters.length,1);
    rejected(()=>r.sendLetter(room,sender,sender.id,'Self'),400);
    rejected(()=>r.sendLetter(room,sender,'not-here','No'),400);
    rejected(()=>r.sendLetter(room,sender,recipient.id,' '.repeat(20)),400);
    rejected(()=>r.sendLetter(room,sender,recipient.id,'x'.repeat(501)),400);
    rejected(()=>r.dismissLetters(room,recipient,'all'),400);
    sender.alive=false;rejected(()=>r.sendLetter(room,sender,recipient.id,'A clue from beyond'),403);
    rejected(()=>r.sendLetter(room,recipient,sender.id,'A clue'),403);
    other.alive=false;r.sendLetter(room,sender,other.id,'We can watch together.');
    const kept=room.letters.length;room.players.forEach(p=>{p.alive=true;p.departed=false;});r.start(room);assert.equal(room.letters.length,kept);
  }
  {
    const room=fixture(),[sender,recipient]=room.players;
    for(let i=0;i<8;i++)r.sendLetter(room,sender,recipient.id,'Letter '+i);
    rejected(()=>r.sendLetter(room,sender,recipient.id,'Too fast'),429);
  }
  // Closed roles remain private in every public path, including history and group counts.
  {
    const room=fixture(),before=r.view(room,room.players[0]).counts;
    const outs=r.remove(room,[person(room,'medic').id,person(room,'witness').id,person(room,'saboteur').id]);room.history.push({round:1,type:'night',outs});
    for(const p of room.players){const view=r.view(room,p);assert.ok(view.players.filter(q=>!q.alive).every(q=>!('role' in q)&&!('group' in q)&&['good','bad'].includes(q.alignment)));assert.ok(view.history[0].outs.every(q=>!('role' in q)&&!('group' in q)));assert.deepEqual(view.counts,before);}
    room.phase='finished';assert.ok(r.view(room,room.players[0]).players.every(p=>p.role));assert.ok(r.view(room,room.players[0]).history[0].outs.every(p=>p.role));
  }
  // Careful locks first; the full night still resolves together, including a later Blocker.
  for(const blocked of [false,true]){
    const room=fixture();room.nightOrder=[...r.NIGHT];const c=person(room,'careful'),b=person(room,'blocker');assert.equal(r.nightRole(room),'careful');r.nightChoice(room,c,{power:'lock'});r.advance(room);assert.equal(r.nightRole(room),'saboteur');attack(room,c.id);if(blocked)r.nightChoice(room,b,{power:'block',targetId:c.id,attackId:c.id});morning(room);assert.equal(c.alive,!blocked);
  }
  // Opening sequence keeps identities sealed until the cabin. Seats are a separate fixed shuffle.
  {
    const room={players:Array.from({length:12},(_,i)=>({id:'p'+i,name:'Player '+i})),settings:{discussion:'chat',events:false}};
    r.start(room);assert.equal(room.phase,'briefing');assert.equal(room.duration,20);assert.equal(new Set(room.seatOrder).size,12);
    for(const p of room.players){const v=r.view(room,p);assert.equal(v.me.role,null);assert.ok(!('allies' in v.me));assert.ok(v.players.every(q=>!q.role));}
    const seats=[...room.seatOrder];r.advance(room);assert.equal(room.phase,'boarding');assert.equal(r.view(room,room.players[0]).me.role,null);
    r.advance(room);assert.equal(room.phase,'settling');assert.ok(r.view(room,room.players[0]).me.role);r.advance(room);
    for(const role of r.SHARED_NIGHT){assert.equal(r.nightRole(room),role);assert.equal(room.duration,45);r.advance(room);}
    assert.equal(room.phase,'gathering');r.advance(room);r.advance(room);assert.equal(room.phase,'discussion');assert.deepEqual(room.speakingOrder,seats);
    for(const id of seats){assert.equal(r.speakerId(room),id);assert.equal(room.duration,20);r.advance(room);}
    assert.equal(room.phase,'voting');r.resolveVote(room);assert.equal(room.phase,'voteResult');r.advance(room);assert.equal(room.phase,'settling');assert.deepEqual(room.seatOrder,seats);
  }
  // Self and teammate attacks, editable proposals, real stage validation, one shared attack.
  for(const targetIndex of [0,1]){
    const room=fixture(),bad=room.players.filter(p=>r.group(p)==='saboteur'),w=person(room,'witness'),m=person(room,'medic'),target=bad[targetIndex];
    r.nightChoice(room,bad[0],{attackId:w.id});r.nightChoice(room,bad[0],{attackId:target.id});attack(room,target.id);
    rejected(()=>r.nightChoice(room,w,{power:'watch'}),403);assert.equal(room.phase,'night');assert.equal(r.nightRole(room),'saboteur');
    turn(room,'medic');assert.equal(room.night.attackId,target.id);assert.equal(r.view(room,m).me.patientId,target.id);
    r.medicineChoice(room,m,{power:'heal'});assert.equal(r.nightRole(room),'medic');rejected(()=>r.medicineChoice(room,m,{power:'poison',targetId:bad[2].id}),409);
    turn(room,'witness');r.nightChoice(room,w,{power:'watch'});morning(room);assert.equal(target.alive,true);assert.equal(w.reports[0].targetId,target.id);assert.equal(room.medicine.heal,0);
    r.beginNight(room);r.advance(room);attack(room,target.id);turn(room,'medic');rejected(()=>r.medicineChoice(room,m,{power:'heal'}),409);r.medicineChoice(room,m,{power:'poison',targetId:bad[2].id});morning(room);
    assert.equal(target.alive,false);assert.equal(bad[2].alive,false);assert.equal(room.medicine.poison,0);
    r.beginNight(room);r.advance(room);turn(room,'medic');rejected(()=>r.medicineChoice(room,m,{power:'poison',targetId:w.id}),409);
  }
  // Only actual attack targets count. Missing choices and Skip never cancel one.
  {
    const room=fixture(),bad=room.players.filter(p=>r.group(p)==='saboteur');
    r.nightChoice(room,bad[0],{attackId:bad[0].id});r.nightChoice(room,bad[1],{attackId:bad[1].id});
    const original=crypto.randomInt;
    try{for(const [index,expected] of [bad[0].id,bad[1].id].entries()){crypto.randomInt=()=>index;r.settleAttack(room);assert.equal(room.night.attackId,expected);}}finally{crypto.randomInt=original;}
    r.nightChoice(room,bad[2],{attackId:bad[0].id});r.settleAttack(room);assert.equal(room.night.attackId,bad[0].id);
    const skipped=fixture();r.settleAttack(skipped);assert.equal(skipped.night.attackId,null);
    const solo=fixture(r.plan(6)),team=solo.players.filter(p=>r.group(p)==='saboteur'),target=person(solo,'witness');
    r.nightChoice(solo,team[0],{attackId:target.id});r.settleAttack(solo);assert.equal(solo.night.attackId,target.id);
    r.nightChoice(solo,team[1],{attackId:null});r.settleAttack(solo);assert.equal(solo.night.attackId,target.id);
    morning(solo);assert.equal(target.alive,false);
  }
  // Brave now shields, never redirects. Heal + shield kills the original target by overdose.
  for(const healed of [false,true]){
    const room=fixture(),b=person(room,'brave'),w=person(room,'witness'),m=person(room,'medic');attack(room,w.id);
    turn(room,'medic');if(healed)r.medicineChoice(room,m,{power:'heal'});turn(room,'brave');r.nightChoice(room,b,{power:'cover',targetId:w.id});morning(room);
    assert.equal(w.alive,!healed);assert.equal(b.alive,true);assert.equal(b.used.cover,true);
  }
  // Poison bypasses both a door and a shield. A locked door does not prevent overdose.
  {
    const room=fixture(),c=person(room,'careful'),b=person(room,'brave'),m=person(room,'medic');attack(room,c.id);turn(room,'medic');r.medicineChoice(room,m,{power:'poison',targetId:c.id});
    turn(room,'brave');r.nightChoice(room,b,{power:'cover',targetId:c.id});turn(room,'careful');r.nightChoice(room,c,{power:'lock'});morning(room);assert.equal(c.alive,false);assert.equal(b.alive,true);
  }
  {
    const room=fixture(),c=person(room,'careful'),b=person(room,'brave'),m=person(room,'medic');attack(room,c.id);turn(room,'medic');r.medicineChoice(room,m,{power:'heal'});
    turn(room,'brave');r.nightChoice(room,b,{power:'cover',targetId:c.id});turn(room,'careful');r.nightChoice(room,c,{power:'lock'});morning(room);assert.equal(c.alive,false);
  }
  for(const blockedRole of ['medic','brave','careful','inspector','witness']){
    const room=fixture(),block=person(room,'blocker'),p=person(room,blockedRole),victim=person(room,'passenger');
    attack(room,blockedRole==='careful'?p.id:victim.id);
    r.nightChoice(room,block,{power:'block',targetId:p.id,attackId:blockedRole==='careful'?p.id:victim.id});r.nightChoice(room,block,{attackId:blockedRole==='careful'?p.id:victim.id});assert.equal(room.night.blockedId,p.id,'changing attack preserves block');
    turn(room,blockedRole);
    if(blockedRole==='medic'){assert.equal(r.view(room,p).me.patientId,null);rejected(()=>r.medicineChoice(room,p,{power:'heal'}),409);assert.deepEqual(room.medicine,{heal:1,poison:1});}
    else r.nightChoice(room,p,{power:{brave:'cover',careful:'lock',inspector:'check',witness:'watch'}[blockedRole],...(['brave','inspector'].includes(blockedRole)?{targetId:victim.id}:{})});
    morning(room);if(blockedRole==='brave')assert.equal(victim.alive,false);if(blockedRole==='careful')assert.equal(p.alive,false);
    if(['witness','inspector'].includes(blockedRole)){assert.equal(p.reports[0].type,blockedRole==='witness'?'watch-blocked':'check-blocked');assert.ok(!('targetId' in p.reports[0]));}
    r.beginNight(room);r.advance(room);rejected(()=>r.nightChoice(room,block,{power:'block',targetId:victim.id}),409);
  }
  // Medic poison survives their death; Trainee gets remaining supplies, never a refill.
  {
    const room=fixture(),m=person(room,'medic'),t=person(room,'trainee'),bad=person(room,'saboteur');room.medicine.heal=0;attack(room,m.id);turn(room,'medic');r.medicineChoice(room,m,{power:'poison',targetId:bad.id});morning(room);
    assert.equal(m.alive,false);assert.equal(bad.alive,false);assert.equal(t.role,'medic');assert.deepEqual(room.medicine,{heal:0,poison:0});assert.ok(!('medicine' in r.view(room,m).me));
  }
  {
    const room=fixture(),m=person(room,'medic'),ins=person(room,'inspector'),t=person(room,'trainee');r.remove(room,[m.id,ins.id]);assert.equal(t.role,'inspector');assert.equal(t.reports.length,1);
  }
  {
    const room=fixture(['passenger','careful','witness','medic','saboteur']),m=person(room,'medic'),bad=person(room,'saboteur');attack(room,m.id);turn(room,'medic');r.medicineChoice(room,m,{power:'poison',targetId:bad.id});morning(room);assert.equal(room.winner,'good');r.advance(room);assert.equal(room.phase,'finished');
  }
  for(const g of ['passenger','crew']){const room=fixture();r.remove(room,room.players.filter(p=>r.group(p)===g).map(p=>p.id));assert.equal(room.winner,'bad');}
  // Private truthful reports appear before night resolution; no new power in a promotion night.
  for(const dies of [true,false]){
    const room=fixture(),w=person(room,'witness'),ins=person(room,'inspector'),bad=person(room,'saboteur');attack(room,dies?ins.id:bad.id);turn(room,'inspector');r.nightChoice(room,ins,{power:'check',targetId:bad.id});turn(room,'witness');r.nightChoice(room,w,{power:'watch'});morning(room);
    assert.equal(ins.reports.length,1);assert.equal(ins.reports[0].alignment,'bad');assert.equal(w.reports[0].targetId,dies?ins.id:bad.id);
  }
  // Statements enforce seat order and one statement per 20-second turn, even for host.
  {
    const room=fixture(undefined,'chat');morning(room);r.advance(room);const order=[...room.speakingOrder],first=room.players.find(p=>p.id===order[0]),other=room.players.find(p=>p.id!==first.id);
    rejected(()=>r.speak(room,other,'My claim'),403);r.speak(room,first,'  I saw   the target.  ');assert.equal(room.speeches[0].text,'I saw the target.');rejected(()=>r.speak(room,first,'Another message'),409);rejected(()=>r.finishSpeech(room,first),403);
    assert.equal(r.speakerId(room),order[1],'sharing hands the floor to the next player immediately');
    for(const id of order.slice(1)){assert.equal(r.speakerId(room),id);r.speak(room,room.players.find(p=>p.id===id),'My turn is complete.');}assert.equal(room.phase,'voting');assert.deepEqual(room.seatOrder,order);
  }
  // Private team chat rejects outsiders and stops being delivered after the Saboteur turn or death.
  {
    const room=fixture(),bad=person(room,'saboteur'),w=person(room,'witness');r.whisper(room,bad,'Choose seat two.');assert.equal(r.view(room,bad).me.whispers.length,1);assert.ok(!('whispers' in r.view(room,w).me));rejected(()=>r.whisper(room,w,'I can see you'),403);
    turn(room,'medic');assert.ok(!('whispers' in r.view(room,bad).me));rejected(()=>r.whisper(room,bad,'Too late'),403);r.remove(room,[bad.id]);r.beginNight(room);r.advance(room);assert.ok(!('teamChoices' in r.view(room,bad).me));
  }
  for(const kind of ['skip','missing']){
    const room=fixture();r.beginVote(room);
    if(kind==='skip')for(const id of room.electorate)room.votes[id]={targetId:null,weight:1};
    r.resolveVote(room);assert.equal(room.phase,'voteResult');assert.equal(room.history[0].reason,'skip');assert.equal(room.history[0].outs.length,0);
  }
  // One player vote beats every abstention, including when the other ballots time out.
  for(const explicit of [true,false]){
    const room=fixture(r.plan(6));r.beginVote(room);const target=person(room,'saboteur');
    if(explicit)for(const id of room.electorate)room.votes[id]={targetId:null,weight:1};
    room.votes[room.electorate[0]]={targetId:target.id,weight:1};r.resolveVote(room);
    assert.equal(target.alive,false);assert.equal(room.history[0].outs[0].id,target.id);assert.equal(room.voteAttempt,1);
  }
  // A first tie resets every ballot and fences late requests. Only tied players can receive runoff votes.
  for(const outcome of ['decided','tied','all-skip']){
    const room=fixture(),targets=room.players.filter(p=>r.group(p)==='saboteur').slice(0,2);r.beginVote(room);const step=room.step;
    room.electorate.forEach((id,i)=>room.votes[id]={targetId:targets[i%2].id,weight:1});r.resolveVote(room);
    assert.equal(room.phase,'revoteInfo');assert.equal(room.duration,7);assert.equal(room.voteAttempt,2);assert.equal(room.step,step+1);assert.deepEqual(room.votes,{});
    assert.deepEqual(room.voteCandidates,targets.map(p=>p.id));assert.equal(room.history[0].reason,'revote');assert.ok(targets.every(p=>p.alive));
    assert.equal(r.view(room,targets[0]).voteAttempt,2);assert.equal(r.view(room,targets[0]).me.vote,null);
    rejected(()=>r.vote(room,room.players[0],{targetId:targets[0].id}),409);r.advance(room);assert.equal(room.phase,'voting');assert.equal(room.duration,45);
    rejected(()=>r.vote(room,room.players[0],{targetId:person(room,'witness').id}),400);
    room.electorate.forEach((id,i)=>room.votes[id]={targetId:outcome==='all-skip'?null:targets[outcome==='decided'?0:i%2].id,weight:1});
    const original=crypto.randomInt;try{crypto.randomInt=()=>1;r.resolveVote(room);}finally{crypto.randomInt=original;}
    assert.equal(room.phase,'voteResult');assert.equal(room.history.length,2);assert.equal(room.history[1].attempt,2);
    assert.equal(room.history[1].reason,outcome==='decided'?'voted':'random');assert.equal(room.history[1].outs[0].id,targets[outcome==='decided'?0:1].id);
    r.advance(room);assert.equal(room.phase,'settling');assert.equal(room.voteAttempt,1);assert.equal(room.voteCandidates,null);
  }
  {
    const room=fixture(r.plan(12,{extra:'speaker'})),s=person(room,'speaker'),bad=person(room,'saboteur');r.beginVote(room);const others=room.players.filter(p=>p.id!==s.id);others.forEach((p,i)=>room.votes[p.id]={targetId:i<5?bad.id:null,weight:1});r.vote(room,s,{targetId:bad.id,doubled:true});assert.equal(bad.alive,false);assert.equal(s.used.double,true);assert.equal(room.history[0].votes.find(v=>v.id===s.id).weight,2);
    r.beginVote(room);rejected(()=>r.vote(room,s,{targetId:room.players[0].id,doubled:true}),403);
  }
}
// Side quests, ghost whispers, vote betting and Quick Journey.
function funTests() {
  const deal=()=>{const room={code:'FUNN',players:Array.from({length:8},(_,i)=>({id:'p'+i,name:'P'+i})),settings:{discussion:'chat',events:false},history:[]};r.start(room);return room;};
  {
    const room=deal();
    for(const p of room.players){const q=room.quests[p.id];assert.ok(r.QUESTS[q.key]);const team=r.group(p)==='saboteur'?'bad':'good';assert.ok(['any',team].includes(r.QUESTS[q.key].team));}
    const me=room.players[0];room.quests[me.id]={key:'penpal',n:0,done:false};
    const others=room.players.slice(1,5);
    r.sendLetter(room,me,others[0].id,'hi');r.sendLetter(room,me,others[0].id,'again');assert.equal(room.quests[me.id].n,1);
    r.sendLetter(room,me,others[1].id,'hi');r.sendLetter(room,me,others[2].id,'hi');assert.equal(room.quests[me.id].done,true);
    assert.ok(room.earnings[me.id].some(e=>e.reason==='Side quest: Pen Pal'&&e.n===10));
    assert.equal(r.view(room,me).me.quest,null);r.advance(room);r.advance(room);const v=r.view(room,me);assert.equal(v.me.quest.name,'Pen Pal');assert.equal(v.me.quest.done,true);assert.equal(r.view(room,room.players[1]).quests,null);
  }
  {
    // Crowd and misdirection score as soon as the vote is public; the hunter quest waits for the end.
    const room=deal();while(room.phase!=='morning')r.advance(room);r.beginDiscussion(room);
    const good=r.alive(room).filter(p=>r.group(p)!=='saboteur'),bad=r.alive(room).filter(p=>r.group(p)==='saboteur');
    const voter=bad[0],hunter=good[1];room.quests[voter.id]={key:'misdirect',n:0,done:false};room.quests[good[2].id]={key:'crowd',n:0,done:false};room.quests[hunter.id]={key:'hunter',n:0,done:false};
    r.beginVote(room);for(const p of r.alive(room))r.vote(room,p,{targetId:p.id===hunter.id?bad[1].id:p.id===good[0].id?bad[0].id:good[0].id});
    assert.equal(good[0].alive,false);assert.equal(room.quests[voter.id].done,true);assert.equal(room.quests[good[2].id].n,1);assert.equal(room.quests[hunter.id].n,0);
  }
  {
    // A ghost whispers once, before climbing; it reaches the living traveller at the next dawn with the ghost's name.
    const room=deal();while(room.phase!=='morning')r.advance(room);
    const ghost=r.alive(room)[0];ghost.alive=false;const to=r.alive(room)[0],about=r.alive(room)[1];
    assert.equal(r.view(room,ghost).me.whisperOpen,true);
    rejected(()=>r.ghostWhisper(room,ghost,{targetId:to.id,word:'Hello'}),400);
    rejected(()=>r.ghostWhisper(room,to,{targetId:about.id,word:'Liar'}),409);
    r.ghostWhisper(room,ghost,{targetId:to.id,word:'Liar',aboutId:about.id});
    rejected(()=>r.ghostWhisper(room,ghost,{targetId:to.id,word:'Trust'}),409);
    assert.ok(!to.reports.some(x=>x.type==='ghostWhisper'));
    r.beginDiscussion(room);while(room.phase!=='gathering'&&!room.winner)r.advance(room);
    if(!room.winner&&to.alive){const w=to.reports.find(x=>x.type==='ghostWhisper');assert.deepEqual([w.from,w.word,w.aboutId],[ghost.id,'Liar',about.id]);}
    const climber=r.alive(room).find(p=>p.id!==to.id);if(climber&&!room.winner){climber.alive=false;r.ghostClimb(room,climber);assert.equal(r.view(room,climber).me.whisperOpen,false);}
  }
  {
    // Ghosts and observers bet on the vote; a right bet pays back double and an unsettled bet is refunded.
    const room=deal();while(room.phase!=='morning')r.advance(room);
    const ghost=r.alive(room)[0];ghost.alive=false;const living=r.alive(room),target=living[0];
    const start=r.balance(room,ghost);
    rejected(()=>r.bet(room,living[1],{targetId:target.id,stake:5}),409);
    rejected(()=>r.bet(room,ghost,{targetId:target.id,stake:7}),400);
    r.bet(room,ghost,{targetId:target.id,stake:10});assert.equal(r.balance(room,ghost),start-10);
    rejected(()=>r.bet(room,ghost,{targetId:null,stake:5}),409);
    r.beginDiscussion(room);while(room.phase==='discussion')r.advance(room);
    for(const p of r.alive(room))r.vote(room,p,{targetId:p.id===target.id?living[1].id:target.id});
    assert.equal(target.alive,false);assert.equal(r.balance(room,ghost),start+10);assert.equal(room.betLog.at(-1).won,true);
    if(!room.winner){r.advance(room);while(room.phase!=='morning'&&!room.winner&&room.phase!=='finished')r.advance(room);
      if(room.phase==='morning'){const before=r.balance(room,ghost);r.bet(room,ghost,{targetId:null,stake:5});r.restart(room,'lobby');assert.equal(r.balance(room,ghost),before);}}
  }
  {
    // Quick Journey shortens every wait and caps speaking turns at 20 seconds.
    const room=deal();room.settings.quick=true;room.settings.speakSeconds=45;r.start(room);assert.equal(room.duration,12);
    while(room.phase!=='night')r.advance(room);assert.equal(room.duration,30);
    while(room.phase!=='morning')r.advance(room);assert.equal(room.duration,15);
    r.beginDiscussion(room);assert.equal(room.duration,20);r.beginVote(room);assert.equal(room.duration,25);
  }
}
(async()=>{
  const redis=process.argv.includes('--redis')?await startRedis():null;
  try{
    if(redis){process.env.UPSTASH_REDIS_REST_URL=redis.url;process.env.UPSTASH_REDIS_REST_TOKEN='test';}
    // Rules also import the store. Configure Redis before either module is loaded,
    // otherwise the API silently uses memory while the test edits Redis rooms.
    r=require('../lib/last-train-rules');
    engineTests();sharedNightTests();socialTests();roundFiveTests();funTests();
    const handler=require('../api/last-train');assert.equal((await call(handler,'null')).s,400);
    const enter=(action,data)=>call(handler,{action,requestId:uuid(),...data});
    const host=(await enter('create',{name:'Host'})).j,joined=await Promise.all(Array.from({length:11},(_,i)=>enter('join',{code:host.code,name:'Guest '+i})));
    if(redis){
      assert.ok(await redis.client.get('last-train:room:'+host.code),'Redis mode must persist API-created rooms in Redis');
      assert.equal(globalThis.__lastTrainRooms.has(host.code),false,'Redis mode must not fall back to memory');
    }
    assert.ok(joined.every(v=>v.s===200));const seats=[host,...joined.map(v=>v.j)];
    const get=s=>call(handler,null,{code:s.code,pid:s.meId},{'x-tok':s.tok});
    const post=async(s,action,extra={})=>{const v=(await get(s)).j;return call(handler,{action,requestId:uuid(),code:s.code,pid:s.meId,tok:s.tok,match:v.match,round:v.round,step:v.step,...extra});};
    // The host can remove a player: in the lobby they leave; mid-journey they are signed out and cannot rejoin.
    {
      const kh=(await enter('create',{name:'Kicker'})).j,ks=[kh];for(let i=0;i<5;i++)ks.push((await enter('join',{code:kh.code,name:'Kick '+i})).j);
      assert.equal((await post(ks[1],'kick',{targetId:ks[2].meId})).s,403);
      assert.equal((await post(kh,'kick',{targetId:kh.meId})).s,400);
      assert.equal((await post(kh,'kick',{targetId:ks[5].meId})).s,200);assert.equal((await get(kh)).j.players.length,5);
      const gone=await get(ks[5]);assert.equal(gone.s,410);assert.equal(gone.j.error,'The host removed you from this room.');
      ks.pop();ks.push((await enter('join',{code:kh.code,name:'Kick new'})).j);
      assert.equal((await post(kh,'start')).j.phase,'briefing');
      assert.equal((await post(kh,'kick',{targetId:ks[1].meId})).s,200);
      const v=(await get(kh)).j;assert.equal(v.players.length,6);assert.ok(v.players.find(p=>p.id===ks[1].meId).departed&&v.players.find(p=>p.id===ks[1].meId).kicked);
      assert.equal((await get(ks[1])).s,410);
      assert.equal((await enter('join',{code:kh.code,name:'Kick 0',recoveryCode:'anything'})).s,403);
    }
    const raw=async()=>redis?JSON.parse(await redis.client.get('last-train:room:'+host.code)):structuredClone(globalThis.__lastTrainRooms.get(host.code));
    const save=async room=>redis?redis.client.set('last-train:room:'+host.code,JSON.stringify(room)):globalThis.__lastTrainRooms.set(host.code,structuredClone(room));
    const expire=async()=>{const room=await raw();room.deadline=Date.now()-1;await save(room);return (await get(host)).j;};
    const custom={crew:['medic'],passengers:[],saboteur:'normal'};
    // Authenticated, idempotent delivery and recipient-only removal survive ordinary phase changes.
    const mailView=(await get(host)).j,mailReq={action:'letter',code:host.code,pid:host.meId,tok:host.tok,requestId:uuid(),match:mailView.match,round:mailView.round,step:mailView.step,targetId:seats[1].meId,text:'Private API letter.'};
    assert.equal((await call(handler,mailReq)).s,200);assert.equal((await call(handler,mailReq)).s,200);
    const inbox=(await get(seats[1])).j.me.letters;assert.equal(inbox.length,1);assert.equal(inbox[0].text,'Private API letter.');
    assert.equal((await get(host)).j.me.letters[0].to,seats[1].meId);assert.deepEqual((await get(seats[2])).j.me.letters,[]);
    assert.equal((await post(seats[2],'dismissLetters',{letterIds:[inbox[0].id]})).s,200);assert.equal((await get(seats[1])).j.me.letters[0].read,false);
    assert.equal((await post(seats[1],'dismissLetters',{letterIds:[inbox[0].id],round:-1,step:-1})).s,200);assert.equal((await get(seats[1])).j.me.letters[0].read,true);
    assert.equal((await post(host,'letter',{targetId:seats[1].meId,text:'Old journey',match:99})).s,409);
    assert.equal((await call(handler,{...mailReq,requestId:uuid(),tok:'wrong-token'})).s,401);
    // Reactions and the shop are not turn actions: a stale step never rejects them.
    assert.equal((await post(seats[1],'emote',{e:'laugh',step:-5})).s,200);assert.equal((await get(host)).j.emotes.at(-1).e,'laugh');
    assert.equal((await post(seats[1],'emote',{e:'trophy'})).s,400);
    assert.equal((await post(seats[1],'buy',{kind:'frame',key:'gold',step:-5})).s,200);assert.equal((await get(host)).j.players.find(p=>p.id===seats[1].meId).frame,'gold');
    assert.equal((await post(seats[1],'buy',{kind:'frame',key:'rainbow'})).s,402);
    assert.equal((await post(seats[1],'shuffleRoles')).s,403);
    assert.equal((await post(host,'settings',{events:false,extra:'brave',blocker:true,discussion:'chat',roles:{crew:['trainee'],passengers:[],saboteur:'normal'}})).s,400);
    assert.equal((await post(host,'settings',{events:false,extra:'brave',blocker:true,discussion:'chat',roles:custom})).s,200);
    assert.equal((await get(host)).j.mix.find(m=>m.role==='passenger').count,8);
    const shuffleView=(await get(host)).j,shuffleReq={action:'shuffleRoles',code:host.code,pid:host.meId,tok:host.tok,requestId:uuid(),match:shuffleView.match,round:shuffleView.round,step:shuffleView.step};
    const shuffled=await call(handler,shuffleReq);assert.equal(shuffled.s,200);assert.deepEqual((await call(handler,shuffleReq)).j.settings.roles,shuffled.j.settings.roles);
    assert.equal((await post(host,'settings',{events:false,extra:'brave',blocker:true,discussion:'chat',roles:null})).s,200);
    assert.equal((await post(seats[1],'settings',{extra:'brave',blocker:true,discussion:'chat'})).s,403);
    assert.equal((await post(host,'settings',{events:false,extra:'brave',blocker:true,discussion:'chat'})).s,200);assert.equal((await post(host,'start')).j.phase,'briefing');
    for(const s of seats){const v=(await get(s)).j;assert.equal(v.me.role,null);assert.ok(v.players.every(p=>!p.role));}
    // A late arrival watches as an Observer: no role, no actions, and a seat at the next journey.
    const late=await enter('join',{code:host.code,name:'Late'});assert.equal(late.s,200);assert.equal(late.j.me.observer,true);assert.equal(late.j.me.role,null);assert.equal(late.j.me.alive,false);
    const lateSeat={code:host.code,meId:late.j.meId,tok:late.j.tok};assert.equal((await post(lateSeat,'ready')).s,403);assert.equal((await post(lateSeat,'emote',{e:'wow'})).s,409);
    assert.ok((await get(host)).j.observers.some(o=>o.name==='Late'));assert.ok(!(await get(host)).j.players.some(p=>p.name==='Late'));
    assert.equal((await post(lateSeat,'leave')).s,200);assert.ok(!(await get(host)).j.observers.some(o=>o.name==='Late'));
    const ready=await Promise.all(seats.map(s=>post(s,'ready')));assert.ok(ready.every(v=>v.s===200));assert.equal((await get(host)).j.phase,'boarding');await expire();assert.equal((await get(host)).j.phase,'settling');await expire();
    assert.equal((await get(host)).j.nightPhase,1);assert.equal((await get(host)).j.duration,45);
    const views=(await Promise.all(seats.map(get))).map(v=>v.j);assert.equal(new Set(views[0].players.map(p=>p.avatarIndex)).size,12,'neutral human portraits are unique and independent of roles');const bad=views.filter(v=>v.me.group==='saboteur'),w=views.find(v=>v.me.role==='witness'),m=views.find(v=>v.me.role==='medic'),ins=views.find(v=>v.me.role==='inspector');
    const seatFor=v=>seats.find(s=>s.meId===v.meId);
    for(const v of views){assert.ok(v.players.every(p=>!('role' in p)&&!('group' in p)&&!('tokenHash' in p)));assert.equal('allies' in v.me,v.me.group==='saboteur');assert.ok(!('night' in v)&&!('receipts' in v));}
    const fence=(await get(host)).j;await post(host,'pause');assert.equal((await post(seatFor(bad[0]),'night',{attackId:bad[0].meId})).s,409);await post(host,'resume');
    assert.equal((await post(host,'advance')).s,409,'host cannot shorten private turns');assert.equal((await post(seatFor(w),'night',{power:'watch'})).s,403);
    const targetId=bad[0].meId;
    const voter=seatFor(bad.find(v=>v.meId!==targetId && v.meId!==v.corridor.lead));
    assert.equal((await post(voter,'night',{attackId:targetId})).s,403);
    let outside=(await post(voter,'corridor',{op:'out'})).j;
    const dest=outside.players.find(p=>p.id===targetId).seat;
    const dir=(dest-outside.corridor.at+12)%12<=6?1:-1;
    for(let i=0;i<6 && outside.corridor.at!==dest;i++){
      if(i)await new Promise(resolve=>setTimeout(resolve,220));
      outside=(await post(voter,'corridor',{op:'step',dir})).j;
    }
    assert.equal((await post(voter,'corridor',{op:'mark',targetId})).s,200);
    assert.equal((await get(host)).j.nightPhase,1);
    const whisperReq={action:'whisper',code:host.code,pid:bad[0].meId,tok:seatFor(bad[0]).tok,requestId:uuid(),match:fence.match,round:fence.round,step:(await get(host)).j.step,text:'Same target, team.'};
    assert.equal((await call(handler,whisperReq)).s,200);assert.equal((await call(handler,whisperReq)).s,200);assert.equal((await get(seatFor(bad[1]))).j.me.whispers.length,1);assert.ok(!('whispers' in (await get(seatFor(w))).j.me));
    await expire();assert.equal((await get(host)).j.nightPhase,2);assert.equal((await get(seatFor(m))).j.me.patientId,bad[0].meId);
    const medView=(await get(host)).j,medReq={action:'medicine',code:host.code,pid:m.meId,tok:seatFor(m).tok,requestId:uuid(),match:medView.match,round:medView.round,step:medView.step,power:'poison',targetId:bad[1].meId};
    assert.equal((await call(handler,medReq)).s,200);assert.equal((await call(handler,medReq)).s,200);assert.equal((await post(seatFor(m),'medicine',{power:'heal'})).s,409);
    await post(seatFor(ins),'night',{power:'check',targetId:bad[2].meId});await post(seatFor(w),'night',{power:'watch'});await expire();await expire();
    const morningView=(await get(host)).j;assert.equal(morningView.phase,'morning');assert.equal(morningView.history[0].outs.length,2);assert.equal((await get(seatFor(w))).j.me.reports[0].targetId,bad[0].meId);
    assert.equal((await get(seatFor(ins))).j.me.reports[0].alignment,'bad');assert.equal((await call(handler,medReq)).s,200,'replay after a phase change remains idempotent');
    await expire();let speaking=(await get(host)).j;assert.equal(speaking.phase,'discussion');assert.equal((await post(host,'advance')).s,409,'cannot cut the ordered speaking round');
    const order=[...speaking.speakingOrder];assert.equal(order.length,10);
    for(const pid of order){
      const s=seats.find(s=>s.meId===pid);assert.equal((await get(s)).j.speakerId,pid);
      assert.equal((await post(s,'speak',{text:'I think the last Saboteur is still hiding.'})).s,200);assert.equal((await post(s,'speak',{text:'Again'})).s,409);
    }
    const voting=(await get(host)).j;assert.equal(voting.phase,'voting');assert.equal(voting.speeches.length,10);
    const living=seats.filter(s=>order.includes(s.meId));const voted=await Promise.all(living.map(s=>post(s,'vote',{targetId:bad[2].meId})));assert.ok(voted.every(v=>v.s===200));
    const result=(await get(host)).j;assert.equal(result.phase,'voteResult');assert.equal(result.history[1].outs[0].alignment,'bad');assert.equal(result.history[1].votes.length,10);assert.ok(result.players.filter(p=>p.alive).every(p=>!p.role));
    const done=await expire();assert.equal(done.phase,'finished');assert.equal(done.winner,'good');assert.ok(done.players.every(p=>p.role));
    assert.equal(done.me.recoveryCode,undefined);
    assert.equal((await enter('join',{code:host.code,name:'Host',recoveryCode:'legacy'})).s,409);
    assert.deepEqual((await get(host)).j.players.map(p=>p.avatarIndex),done.players.map(p=>p.avatarIndex));
    const fresh=host;await post(fresh,'start');await expire();await expire();await expire();
    const before=(await get(fresh)).j,left=(await post(fresh,'leave')).j;assert.notEqual(left.hostId,fresh.meId);assert.deepEqual(left.counts,before.counts);assert.equal(left.me.alive,true);
    assert.equal((await enter('join',{code:host.code,name:'Host'})).s,409);
    // Old local seats survive the journey upgrade, but obsolete simultaneous-night matches reset safely.
    const old=await raw();delete old.rulesVersion;old.phase='quiet';await save(old);const upgrade=(await get(seats[1])).j;assert.equal(upgrade.phase,'lobby');assert.equal(upgrade.me.role,null);assert.ok(upgrade.notice);
    if(redis){assert.ok(await redis.client.ttl('last-train:room:'+host.code)>0);redis.fault.unavailable=true;assert.equal((await get(seats[1])).s,503);redis.fault.unavailable=false;}
    console.log('Last Train '+(redis?'Redis':'memory')+': cinematic phases, sealed introduction, fixed seats, two shared 45-second phases, legacy night compatibility and public death causes, editable self/team attacks, target abstentions, runoff votes, random second ties, overdose, medicine limits, private chat, reports, promotion, ordered speaking, voting, 12-player concurrency, recovery and migration passed');
  }finally{if(redis)await redis.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
