const trainMessages=require('./night-test.cjs');
require('./lounge-test.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os');
// The caller need not be host. Equal names and a spectator must not shift targets.
function checkPredictionRoster(){
 const players=Array.from({length:12},(_,i)=>({id:'private-'+i,name:'Player',ready:true,spectator:i===1}));
 function view(me){
   const room=require('./crown-room.cjs').crownRoom();
   const s={phase:'dealt',round:4,players,meId:me.id,settings:{chat:false},
     predWin:{from:100,until:15100},now:1100,predN:1,myPreds:[players[2].id,null,'-',null]};
   const v={options:[]},actions=[];
   const add=(label,fn)=>{v.options.push(label);actions.push(fn);};
   const send=(action,data)=>({action,...data});
   room.draw(s,v,add,send,null,[me,...players.filter(p=>p!==me)]);
   room.attach(s,add,v,send);
   return {v,actions};
 }
 const {v,actions}=view(players[5]);
 assert.deepEqual(v.prediction.seats,[0,1,3,4,5,6,7,8,9,10,11]);
 assert.deepEqual(v.prediction.targets,[2,-2,-1,-2]);
 assert.equal(v.prediction.chatPlusOne,0);
 assert(!JSON.stringify(v).includes('private-'));
 const choices=players.filter(p=>!p.spectator&&p!==players[5]).map(p=>p.id).concat('-');
 for(let row=0;row<4;row++)for(let col=0;col<11;col++){
   const target=(row===0&&col===1)||(row===2&&col===10)?'':choices[col];
   assert.deepEqual(actions[v.prediction.first+row*11+col](),{action:'predict',row,target});
 }
 const spectator=view(players[1]);
 assert(!spectator.v.prediction&&!spectator.v.secret&&!spectator.actions.length);
}
checkPredictionRoster();
// Even the owner's full local board must not leak hidden values into the public row.
{
 const players=['A','B'].map(name=>({id:name,name,ready:true,
   board:Array.from({length:7},()=>({c:'PRIVATE',up:false}))}));
 players[0].board[4]={c:'AS',up:true};
 players[1].board[6]={c:'KD',up:true};
 const s={phase:'dealt',round:2,players,allCalls:{},meId:'A',settings:{},latePen:{A:1,B:1},rowResults:[],currentRow:3};
 const room=require('./crown-room.cjs').crownRoom(),view={};
 room.draw(s,view,()=>{},null,null,players);
 assert(view.detail.includes('AS — —')&&view.detail.includes('— — KD'));
 assert(!JSON.stringify(view).includes('PRIVATE'));
 assert.deepEqual(view.reveal.faces.filter(Boolean),['AS','KD']);
 assert.equal(view.reveal.ages.filter(age=>age===-1).length,12);
 assert.deepEqual(view.reveal.points,[1,1]);
}
// A spectator may be the local viewer, between two players or at the end.
{
 const roster=['A','B'].map((id,i)=>({id,name:'Player',ready:true,
   board:Array.from({length:7},(_,j)=>({c:j?'PRIVATE':i?'AS':'2S',up:!j}))}));
 const spectator={id:'watch',name:'Player',spectator:true};
 const verdict={row:0,at:Date.now(),losers:['A'],penalty:2,
   entries:roster.map(p=>({id:p.id,name:p.name,cards:[p.board[0].c]}))};
 const s={phase:'dealt',round:3,players:[...roster,spectator],allCalls:{A:['B'],B:['-']},
   meId:'watch',settings:{},latePen:{},rowResults:[verdict],currentRow:1};
 function inspect(visible){
   const view={};
   require('./crown-room.cjs').crownRoom().draw(s,view,()=>{},null,null,visible);
   assert(!JSON.stringify(view).includes('PRIVATE'));
   return view.reveal;
 }
 for(let i=0;i<3;i++){
   const visible=[...roster].reverse();
   visible.splice(i,0,spectator);
   const board=inspect(visible);
   assert.deepEqual(board.seats,[0,1,2].filter(j=>j!==i));
   assert.deepEqual(board.strike.order,[1,0]);
   assert.deepEqual(board.strike.picks,[-1,0]);
   assert.deepEqual(board.losses,[0,1]);
 }
 verdict.entries[1]=verdict.entries[0];
 assert(!inspect(s.players).strike);
}
const clock=Date.now;
let elapsed=0;
Date.now=()=>clock()+elapsed;
const dir=fs.mkdtempSync(os.tmpdir()+'/rooms-');
const path=dir+'/test.sock';
const server=require('./local.cjs').server(path);
const sockets=new Set();
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket));});
const {once}=require('node:events');
process.env.PARTY_SOCKET=path;
(async()=>{
 await once(server,'listening');
 await trainMessages();
 await require('./recovery-test.cjs')(dir+'/resume.sock');
 elapsed+=61000;
 await require('./equipment-test.cjs')(path);
 elapsed+=61000; // Begin the gameplay fixtures in a new local admission window.
 await require('./ghost-test.cjs')();
 await require('./activities-test.cjs')();
 await require('./social-test.cjs')();
 for(const game of [0,1]){
   const a=require('./game.cjs')(),b=require('./game.cjs')();
   a();b();a(3);a(0);assert.equal(a(2).actors[0],'unicorn');
   const opened=once(server,'connection');
   assert.equal((await a(6)).actors[0],'unicorn');let v=await a(game);
   let [hostSocket]=await opened;
   async function loseReply(run){
     // Cut the return path after the service processes a move. Only the
     // subsequent state poll may reach the restored seat.
     let dropped=false,refreshed=false;
     hostSocket.write=function(){dropped=true;this.end();return false;};
     const watch=socket=>{
       hostSocket=socket;
       let hello=true,buffer='';
       function read(chunk){
         buffer+=chunk.toString();
         if(hello&&buffer.includes('\n')){
           buffer=buffer.slice(buffer.indexOf('\n')+1);
           hello=false;
         }
         if(!hello&&buffer.includes('\n')){
           refreshed=buffer==='-2\n';
           socket.off('data',read);
         }
       }
       socket.on('data',read);
     };
     server.on('connection',watch);
     try{await run();}finally{server.off('connection',watch);}
     assert.equal(v.unconfirmedAction,true);
     assert(dropped&&refreshed&&v.localRoom,'Missing seat refresh');
     assert(!/~[a-f0-9]{64}/.test(JSON.stringify(v)));
     assert.equal(v.actors[0],'unicorn');
   }
   const menu=await b(6);
   const join=menu.options.findIndex(t=>t.endsWith(v.title.slice(-4)));
   assert(join>=0,v.detail);
   let peer=await b(join);assert(!peer.options.includes('Start'));
   v=await a(-2);assert.equal(v.names.length,2);
   for(const seat of [peer,v]){
     assert(seat.localRoom&&seat.leavePlusOne>0);
     assert.equal(seat.options[seat.leavePlusOne-1],'Leave');
   }
   assert.deepEqual(v.actors,['unicorn','fox']);
   assert.deepEqual(peer.actors,['fox','unicorn']);
   async function host(label){
     const slot=v.options.indexOf(label);
     assert(slot>=0,label+' missing in '+v.phase+' '+v.detail);
     v=await a(slot);
   }
   if(!game){
     assert(!peer.options.includes('Settings'));
     assert.deepEqual(v.actors,peer.actors.slice().reverse());
     await host('Settings');
     await host('Arrange 30s');await host('Penalty ×2');await host('Calls 20s');await host('Disable jokers');
     await host('Disable chat');peer=await b(-2);assert(!peer.options.includes('Table chat'));
     await host('Enable chat');await host('Back to table');
     peer=await b(-2);
     assert(peer.detail.includes('30s   /   Jokers off   /   Penalty ×2   /   Calls 20s'),peer.detail);
     await host('Table chat');assert.equal(v.textLimit,140);
     const originalEditor=v.editor;
     await loseReply(async()=>{v=await a({editor:v.editor,index:v.submitPlusOne-1,text:'Good luck 🦊'});});
     assert.notEqual(v.editor,originalEditor);
     assert.equal(v.detail.split('Good luck 🦊').length,2);
     // The local seat replaces its entire view on refresh. Exercise the
     // retained history beyond the API's default thirty-entry window.
     for(let i=0;i<31;i++){
       elapsed+=650;
       v=await a({editor:v.editor,index:v.submitPlusOne-1,text:'Table message '+i});
     }
     assert(v.detail.includes('Table message 30'));
     assert.equal(v.detail.split('Good luck 🦊').length,2,'Lost the retained opening message');
     peer=await b(peer.options.indexOf('Table chat'));
     peer=await b(-2);
     assert(peer.detail.includes('Good luck 🦊'),peer.detail);
     const firstMessage=peer.options.findLastIndex(t=>t.startsWith('React #'));
     assert(firstMessage>=0);
     peer=await b(firstMessage);
     assert(peer.detail.includes('Good luck 🦊'));
     peer=await b(peer.options.indexOf('heart'));
     v=await a(-2);assert(v.detail.includes('heart ×1'),v.detail);
     peer=await b(peer.options.findLastIndex(t=>t.startsWith('React #')));
     assert(peer.detail.includes('Good luck 🦊'));
     for(let i=31;i<50;i++){
       elapsed+=650;
       v=await a({editor:v.editor,index:v.submitPlusOne-1,text:'Table message '+i});
     }
     // The original message has now left the authoritative window.
     peer=await b(peer.options.indexOf('fire'));
     assert(peer.editor&&peer.detail.includes('Table message 49'));
     assert(!peer.detail.includes('Good luck 🦊')&&!peer.detail.includes('fire ×'));
     assert.equal(peer.options.filter(t=>t.startsWith('React #')).length,50);
     await host('Back to table');
     await host('Settings');await host('Disable chat');
     const disabledEditor=peer.editor;
     peer=await b({editor:disabledEditor,index:peer.submitPlusOne-1,text:'Unsent after disable'});
     assert(!peer.editor&&!peer.options.includes('Table chat'),'Stale composer after chat disabled');
     await host('Enable chat');await host('Back to table');
     peer=await b(-2);peer=await b(peer.options.indexOf('Table chat'));
     assert(peer.editor&&peer.editor!==disabledEditor);
     assert(!peer.detail.includes('Unsent after disable'));
     peer=await b(peer.options.indexOf('Back to table'));
   }
   if(game){
     await host('Reactions');
     assert.equal(v.options.length,19);
     await host('Well played');
     peer=await b(-2);assert(peer.detail.includes('Well played'),peer.detail);
     elapsed+=8500;peer=await b(-2);assert(!peer.detail.includes('Well played'));
     for(let i=0;i<10;i++)await host('Add bot');
     peer=await b(-2);
     for(const view of [v,peer]){
       assert.equal(view.names.length,12);
       assert.equal(new Set(view.actors).size,12);
       assert(!view.options.includes('Add bot'));
     }
     assert.deepEqual(Object.fromEntries(peer.names.map((name,i)=>[name,peer.actors[i]])),
       Object.fromEntries(v.names.map((name,i)=>[name,v.actors[i]])));
     if(v.options.includes('Use standard roles'))await host('Use standard roles');
     await host('Use Speaker');await host('Use Brave');
     await host('Blocker on');await host('Blocker off');
     for(let i=0;i<6;i++)await host('Remove bot');
     await host('Open lounge on');
     await host('Speeches 20s');
     assert(v.detail.includes('20s'),v.detail);
     await host('Open lounge off');
     assert(v.detail.includes('Open lounge'));
   }
   assert(!v.journal);
   v=await a(v.options.indexOf('Start'));
   peer=await b(-2);
   assert.equal(v.phase,game?'briefing':'dealt');
   assert.equal(peer.phase,v.phase);
   for(const view of [v,peer])assert(!/tokenHash|recoveryCode|"tok"/.test(JSON.stringify(view)));
   if(!game){
     assert(!v.journal&&!peer.journal);
     const dealt=v.crown.pocket,other=peer.crown.pocket;
     assert.equal(dealt.length,7);assert(!dealt.some(c=>other.includes(c)));
     assert(v.cards.every(c=>!c)&&!v.options.includes('Lock hand'));
     async function move(from,to){
       const index=v.crown.moves[8*from+to]-1;
       assert(index>=0&&index<v.options.length);
       v=await a(index);
       assert.deepEqual(v.crown.pocket.concat(v.cards.filter(Boolean)).sort(),dealt.slice().sort());
     }
     await loseReply(()=>move(9,5));await move(7,5);
     assert(!v.unconfirmedAction);
     assert.equal(v.cards[5],dealt[0]);assert.equal(v.crown.pocket.at(-1),dealt[2]);
     await move(5,3);await move(7,1);await move(1,3);
     assert.equal(v.cards[1],dealt[0]);assert.equal(v.cards[3],dealt[1]);
     await move(1,7);
     const snapshot=v.crown;
     await host('Table chat');assert(!v.crown&&!v.cards);await host('Back to table');
     v=await a(-2);assert.deepEqual(v.crown,snapshot);
     peer=await b(-2);
     assert.deepEqual(peer.crown.pocket,other);assert(peer.cards.every(c=>!c));
     for(let i=0;i<6;i++)v=await a(0);
     for(let i=0;i<7;i++)peer=await b(0);
     assert.equal(v.crown.pocket.length,0);assert.equal(peer.crown.pocket.length,0);
     const arranged=v.cards;
     await host('Lock hand');assert(!v.cards&&!v.crown);
     await host('Unlock hand');assert.deepEqual(v.cards,arranged);
     v=await a(7);peer=await b(7);assert(!v.cards&&!peer.cards);
     function prediction(view,row,column){
       const grid=view.prediction;
       assert(grid&&!view.cards&&!view.crown&&!view.reveal);
       assert.equal(view.options.length,grid.first+4*grid.seats.length);
       assert.equal(view.options[grid.chatPlusOne-1],'Table chat');
       return grid.first+row*grid.seats.length+column;
     }
     v=await a(-2);
     assert.deepEqual(v.prediction.seats,[0,1]);
     assert.equal(v.prediction.duration,20000);
     await loseReply(async()=>{v=await a(prediction(v,3,0));});
     assert.deepEqual(v.prediction.targets,[-2,-2,-2,1]);
     v=await a(prediction(v,1,1));
     assert.deepEqual(v.prediction.targets,[-2,-1,-2,1]);
     peer=await b(-2);assert.deepEqual(peer.prediction.targets,[-2,-2,-2,-2]);
     await host('Table chat');assert(!v.prediction);await host('Back to table');
     v=await a(prediction(v,3,1));assert.equal(v.prediction.targets[3],-1);
     v=await a(prediction(v,3,1));v=await a(prediction(v,1,1));
     assert.deepEqual(v.prediction.targets,[-2,-2,-2,-2]);
     for(let row=1;row<=4;row++){
       v=await a(-2);peer=await b(-2);
       for(const view of [v,peer])assert(view.phase.endsWith('Row '+row),JSON.stringify(view));
       assert(!v.publicCalls&&!peer.publicCalls&&!v.options.includes('Table predictions')&&!peer.options.includes('Table predictions'));
       v=await a(0);
       if(row===1){
         await host('Edit row 1');
         assert(v.phase.endsWith('Row 1'));
         await host('Skip');
       }
       await b(0);
     }
     v=await a(-2);
     assert.equal(v.prediction.complete,2);
     assert(v.prediction.remaining<=1200);
     v=await a(prediction(v,3,0));
     assert.equal(v.prediction.complete,1);assert.equal(v.prediction.duration,20000);
     assert.equal(v.prediction.targets[3],-2);
     v=await a(prediction(v,3,0));
     assert.equal(v.prediction.complete,2);
     elapsed+=2000;
     for(let row=1;row<=4;row++){
       v=await a(-2);
       if(row===1){
         assert(!v.prediction&&v.reveal.faces.every(c=>c===''));
         await host('Table predictions');assert(!v.reveal);assert(v.detail.includes('Skip'));
         assert.deepEqual(v.publicCalls.targets,[-1,1,1,1,0,0,0,0]);
         assert.deepEqual(v.publicCalls.penalties,[]);
         assert.deepEqual(v.publicCalls.late,[0,1]);
         assert(!v.cards&&!v.crown&&!v.prediction);
         await host('Back to table');
         await host('Reveal my row');peer=await b(-2);
         assert(!peer.reveal.strike);
         assert.deepEqual(peer.reveal.faces.filter(Boolean),[arranged[0]]);
         assert.equal(peer.reveal.ages[7],0);
         elapsed+=600;peer=await b(-2);assert(peer.reveal.ages[7]>=600);
         assert(peer.detail.includes('Face up')&&peer.detail.includes(arranged[0]));
         for(const hidden of arranged.slice(1).concat(other))assert(!peer.detail.split('\n')[0].split(' ').includes(hidden));
         assert(!peer.detail.includes('Row 1')&&!peer.options.includes('Reveal next'));
       }
       assert(v.options.includes('Reveal next'),JSON.stringify(v));
       v=await a(v.options.indexOf('Reveal next'));
       peer=await b(-2);
       assert(peer.detail.includes('Row '+row),JSON.stringify(v));
       const up=[0,1,2,4,7][row];
       assert.equal(peer.reveal.row,row);
       assert.deepEqual(v.reveal.strike.order,[0,1]);
       assert.deepEqual(peer.reveal.strike.order,[1,0]);
       assert.equal(peer.reveal.strike.deal,v.reveal.strike.deal);
       assert.equal(peer.reveal.strike.penalty,v.reveal.strike.penalty);
       assert.deepEqual(peer.reveal.strike.picks,[1,row===1?-1:0]);
       assert.deepEqual(v.reveal.strike.picks,[row===1?-1:1,0]);
       assert(peer.reveal.strike.age<1500);
       if(row===1)assert(peer.reveal.ages[7]>=600&&peer.reveal.ages[0]===0);
       elapsed+=1800;
       peer=await b(-2);
       assert(peer.reveal.strike.age>=1800);
       assert(!/[a-f0-9]{8}-[a-f0-9]{4}-/.test(JSON.stringify(peer.reveal.strike)));
       assert.deepEqual(peer.reveal.faces.slice(7).filter(Boolean),arranged.slice(0,up));
       assert.equal(peer.reveal.faces.filter(Boolean).length,2*up);
       assert.deepEqual(peer.reveal.points,v.reveal.points.slice().reverse());
       elapsed+=3000;
     }
     assert(v.detail.includes('Penalty totals')&&v.detail===peer.detail);
     const finalText=v.detail;
     await host('Table predictions');
     const report=v.publicCalls;
     assert.equal(report.penalties.length,4);
     for(let i=0;i<2;i++){
       const score=report.penalties.reduce((n,p,r)=>n+((report.lossMasks[r]&(1<<i))?p:0),report.late[i]);
       assert(finalText.split('\n')[0].includes(v.names[i]+' '+score));
     }
     peer=await b(peer.options.indexOf('Table predictions'));
     assert.deepEqual(peer.publicCalls.late,[1,0]);
     assert.deepEqual(peer.publicCalls.targets,[1,1,1,1,-1,0,0,0]);
     assert.deepEqual(peer.publicCalls.lossMasks,report.lossMasks.map(mask=>((mask&1)<<1)|(mask>>1)));
     peer=await b(peer.options.indexOf('Back to table'));
     await host('Back to table');
     await host('Session standings');assert(v.detail.includes('wins in 1 round'),v.detail);
     await host('Back to table');await host('Ready again');
     peer=await b(-2);assert(peer.detail.includes('1 of 2 ready'),peer.detail);
     await host('Cancel ready');
     assert(v.options.includes('Deal again'),JSON.stringify(v));
     await host('Settings');await host('Enable drink');await host('Back to table');
     for(let i=0;i<5&&v.options.includes('Continue for everyone');i++)await host('Continue for everyone');
     v=await a(v.options.indexOf('Deal again'));
     assert(!v.reveal);assert.equal(v.cards?.length,7,JSON.stringify(v));
     peer=await b(-2);
     for(let i=0;i<7;i++){v=await a(0);peer=await b(0);}
     await host('Lock hand');await b(peer.options.indexOf('Lock hand'));
     v=await a(-2);await host('Continue for everyone');
     elapsed+=22000;
     for(let i=0;i<4;i++){
       v=await a(-2);
       await host('Reveal next');
       if(v.options.includes('Continue for everyone'))await host('Continue for everyone');
     }
     assert(v.detail.includes('Penalty totals'));
     await host('Ready again');peer=await b(-2);
     peer=await b(peer.options.indexOf('Ready again'));
     v=await a(-2);assert.equal(v.cards?.length,7);assert.equal(peer.cards?.length,7);
     assert.equal(v.crown.pocket.length,7);
     v=await a(v.crown.moves[7*8+5]-1);
     const stale=v.crown.moves[5*8+2]-1;
     elapsed+=31000;
     v=await a(stale);
     assert(!v.crown&&!v.cards,'Expired drag retained private hand');
     peer=await b(-2);assert(!peer.crown&&!peer.cards);
   }else{
     for(const view of [v,peer]){
       assert(!view.secret?.includes('Side quest'));
       assert(!view.detail.includes('Side quest')&&!view.questRows);
       assert(view.journal.enabled);
       assert.deepEqual(view.journal.cabins,[0,1,2,3,4,5]);
       assert.deepEqual(view.journal.reports,[]);
     }
     const journey=v.journal.journey;
     await loseReply(()=>host('Pause'));
     assert.equal(v.phase,'Paused');
     assert.deepEqual(v.journal.cabins,[0,1,2,3,4,5]);
     elapsed+=60000;
     peer=await b(-2);
     assert.equal(peer.phase,'Paused');assert.deepEqual(peer.options,[]);
     await host('Resume');
     assert.equal(v.journal.journey,journey);
     assert.equal(v.phase,'briefing');await host('Ready');
     peer=await b(-2);assert(peer.options.includes('Ready'));await b(peer.options.indexOf('Ready'));
     let walked=false,whispered=false,lastWords=false,discussion=false;
     const phases=new Set();
     for(let tick=0;tick<240;tick++){
       elapsed+=6000;
       v=await a(-2);peer=await b(-2);
       phases.add(v.phase);
       if(v.phase==='night'){
         assert(v.secret.includes('Side quest    /    +10 C'));
         assert(!v.detail.includes('Side quest')&&!v.questRows);
       }
       if(v.phase==='finished')break;
       if(v.phase==='night'&&!whispered){
         for(const [client,view,other] of [[a,v,b],[b,peer,a]])if(view.options.includes('Team chat')){
           let team=await client(view.options.indexOf('Team chat'));
           assert.equal(team.textLimit,160);
           const text='Midnight signal';
           team=await client({editor:team.editor,index:team.submitPlusOne-1,text});
           assert(team.secret.includes(text)&&!team.detail.includes(text));
           const outside=await other(-2);
           if(!outside.options.includes('Team chat'))assert(!JSON.stringify(outside).includes(text));
           await client(team.options.indexOf('Back to night'));
           whispered=true;
           break;
         }
       }
       if(v.phase==='voteResult'){
         for(const [client,view,other] of [[a,v,b],[b,peer,a]])if(view.editor){
           assert.equal(view.textLimit,120);
           const text='Good luck';
           const sent=await client({editor:view.editor,index:view.submitPlusOne-1,text});
           assert(!sent.editor);
           assert((await other(-2)).detail.includes(text));
           lastWords=true;
           break;
         }
       }
       if(v.phase==='night'){
         assert(!v.options.includes('Reactions')&&!v.options.includes('Suspicion pins'));
         assert(!v.options.includes('Journey summary'));
       }
       if(v.phase==='morning'&&v.options.includes('Suspicion pins')){
         await host('Suspicion pins');
         const pin=v.options.find(o=>o.startsWith('Pin '));
         if(pin){
           await host(pin);
           peer=await b(-2);
           assert(peer.detail.includes(pin.slice(4)+' ×'),peer.detail);
           assert(!peer.secret?.includes('You pinned'));
           await host('Suspicion pins');
           assert.equal(v.secret,'You pinned '+pin.slice(4));
           await host('Clear pin');
         }else await host('Back to table');
       }
       if(v.phase==='morning'&&v.map){
         const tile=v.map.find(t=>t.label==='3 minutes');
         v=await a(tile.actionPlusOne-1);
         assert(v.detail.includes('Your choice   /   3 minutes'),v.detail);
         await host('Clear time choice');
         assert(v.detail.includes('Undecided'));
       }
       if(v.phase==='discussion'&&v.options.includes('End discussion')){
         for(const [client,view] of [[a,v],[b,peer]])if(view.editor){
           assert.equal(view.textLimit,280);
           const message={editor:view.editor,index:view.submitPlusOne-1,text:'Meet by the window'};
           const sent=await client(message);
           assert.notEqual(sent.editor,message.editor,sent.detail);
           const other=await (client===a?b:a)(-2);
           assert(other.detail.includes(message.text),other.detail);
           discussion=true;
           v=await a(-2);
           break;
         }
         await host('Lounge floor');
         assert(v.map.length>=28);
         const tile=v.map.find(t=>t.actionPlusOne>0);
         if(tile&&!walked){
           assert.equal(v.options[tile.actionPlusOne-1],tile.label);
           v=await a(tile.actionPlusOne-1);
           const marker=v.map.find(t=>t.label==='You');
           assert(Math.abs(marker.x-(tile.x+tile.w/2))<1&&Math.abs(marker.y-(tile.y+122.5))<1,v.detail);
           walked=true;
         }
         await host('Read messages');assert(!v.map);
         await host('End discussion');
       }
       if(v.phase==='voting')for(const [client,view] of [[a,v],[b,peer]])if(view.options.includes('Skip'))await client(0);
     }
     await host('Journey summary');
     assert.equal(v.phase,'Results');assert(v.detail.includes('Best bluff'));
     peer=await b(-2);assert.equal(peer.phase,'finished');assert(!v.journal&&!peer.journal);
     await host('Side quests');
     assert.deepEqual(v.options,['Back to results']);
     assert.equal(v.questRows.length,6);
     assert.deepEqual(v.questRows.map(q=>q.player).sort(),[...v.names].sort());
     assert(v.questRows.every(row=>Object.keys(row).sort().join(',')==='count,key,player'));
     peer=await b(-2);assert(!peer.questRows&&peer.phase==='finished');
     await host('Back to results');assert.equal(v.phase,'Results');assert(!v.questRows);
     for(const [tab,expected] of [['Ballots','Vote 1'],['Nights','Night 1'],['Session','wins in']]){
       await host(tab);
       assert(v.detail.includes(expected),v.detail);
       assert(!/undefined|tokenHash|recoveryCode|[a-f0-9]{8}-[a-f0-9]{4}-/.test(v.detail));
     }
     await host('Back to table');assert.equal(v.phase,'finished');
     console.log("Message paths",{whispered,lastWords,discussion});
     for(const phase of ['night','morning','discussion','voting','finished'])assert(phases.has(phase),JSON.stringify([...phases]));
   }
   await b(-3);await a(-3);
 }
 console.log('Dropped hand move, call and Train pause replies recovered without replay');
 console.log('Two isolated local seats passed create, join, start, privacy and exit in both public games');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{if(process.exitCode)for(const socket of sockets)socket.destroy();server.close();fs.rmSync(dir,{recursive:true,force:true});});
