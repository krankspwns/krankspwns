const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os');
const dir=fs.mkdtempSync(os.tmpdir()+'/rooms-');
const path=dir+'/test.sock';
const server=require('./local.cjs').server(path);
const {once}=require('node:events');
process.env.PARTY_SOCKET=path;
(async()=>{
 await once(server,'listening');
 for(const game of [0,1]){
   const a=require('./game.cjs')(),b=require('./game.cjs')();
   a();b();await a(9);let v=await a(game);
   const menu=await b(9);
   const join=menu.options.findIndex(t=>t.endsWith(v.title.slice(-4)));
   assert(join>=0);
   let peer=await b(join);assert(!peer.options.includes('Start'));
   v=await a(-2);assert.equal(v.names.length,2);
   if(game)for(let i=0;i<4;i++)v=await a(v.options.indexOf('Add bot'));
   v=await a(v.options.indexOf('Start'));
   peer=await b(-2);
   assert.equal(v.phase,game?'briefing':'dealt');
   assert.equal(peer.phase,v.phase);
   for(const view of [v,peer])assert(!/tokenHash|recoveryCode|"tok"/.test(JSON.stringify(view)));
   if(!game){
     assert.equal(v.cards.length,7);assert(!v.cards.some(c=>peer.cards.includes(c)));
     await a(0);v=await a(1);assert.equal(v.selected,-1);
     v=await a(7);peer=await b(7);assert(!v.cards&&!peer.cards);
   }else{
     assert(v.options.includes('Ready'));await a(0);await b(0);
   }
   await b(-3);await a(-3);
 }
 console.log('Two isolated local seats passed create, join, start, privacy and exit in both public games');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server.close();fs.rmSync(dir,{recursive:true,force:true});});
