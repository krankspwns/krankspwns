const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs'),os=require('node:os');
const parse=require('../shared-unity/room-input.cjs');
const dir=fs.mkdtempSync(os.tmpdir()+'/letters-'),path=dir+'/room.sock';
const server=require('./local.cjs').server(path),clients=[];
async function open(){
 const child=spawn(process.execPath,[__dirname+'/game.cjs'],{env:{PARTY_SOCKET:path},stdio:['pipe','pipe','inherit']});
 clients.push(child);
 const lines=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]();
 const c={async act(action){
   child.stdin.write(JSON.stringify(action)+'\n');
   const result=await lines.next();
   assert(!result.done,'Unexpected exit');
   c.view=JSON.parse(result.value);
   return c.view;
 },pick(label){
   const index=c.view.options.indexOf(label);
   assert(index>=0,label+' missing from '+c.view.options+' '+c.view.detail);
   return c.act(index);
 }};
 await c.act(-1);await c.pick('Local rooms');
 return c;
}
(async()=>{
 await once(server,'listening');
 const a=await open();await a.pick('Create • Last Train');
 const b=await open();await b.act(2);
 const c=await open();await c.act(2);
 await a.act(-2);await a.pick('Letters');await a.pick('Write to Player 2');
 const {editor,submitPlusOne,textLimit}=a.view;
 assert(editor);assert.equal(textLimit,500);
 await a.act(-2);assert.equal(a.view.editor,editor);
 const text='🚂'.repeat(488)+' "night"\n-3';
 const message={index:submitPlusOne-1,editor,text};
 for(const bad of [{editor:'wrong'},{index:1},{text:'x'.repeat(501)},{text:'\ud800'},{text:1}]){
   assert.throws(()=>parse(JSON.stringify({...message,...bad}),a.view));
 }
 assert.throws(()=>parse('0',a.view));
 await a.act(message);
 assert(!a.view.editor);
 assert(a.view.secret.includes('🚂'),a.view.detail);
 assert.throws(()=>parse(JSON.stringify(message),a.view));
 await b.act(-2);await c.act(-2);
 assert(!JSON.stringify(b.view).includes('🚂'));
 await c.pick('Letters');assert(!JSON.stringify(c.view).includes('🚂'));
 await b.pick('Letters (1)');
 assert(b.view.secret.includes('🚂')&&b.view.secret.includes('From Player 1'));
 assert(!b.view.detail.includes('🚂'));
 await b.pick('Mark page read');assert(!b.view.secret.includes('NEW'));
 await b.pick('Close letters');assert(!JSON.stringify(b.view).includes('🚂'));
 for(const seat of [a,b,c]){
   await seat.act(-3);
   assert(!JSON.stringify(seat.view).includes('🚂'));
 }
 console.log('Three process clients passed private letters, read status and input boundaries');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{
 for(const child of clients)child.stdin.end();
 server.close();fs.rmSync(dir,{recursive:true,force:true});
});
