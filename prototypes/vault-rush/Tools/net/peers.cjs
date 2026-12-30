// Exercise real local guests and web decoder. No remote endpoint arguments.
const assert=require('node:assert/strict');
const WebSocket=require('../../../../server/vault/node_modules/ws');
const origin='http://127.0.0.1:3193',url=origin+'/api/vault';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function request(data){
 const res=await fetch(data?url:url+'?health=1',{redirect:'error',...(data&&{method:'POST',body:JSON.stringify(data)})});
 const msg=await res.json();assert(res.ok,msg.error);return msg;
}
async function test(){
 const {decode}=await import('../../../../public/vault/live.js');
 const n=+(process.argv[2]||12),code=process.argv[3];
 const health=await request();assert(health.authenticated&&health.map===43);
 const seats=[];
 for(let i=0;i<n;i++){
  const r=await request({action:i||code?'join':'create',name:'Runner'+i,code:seats[0]?.code||code});
  seats.push({pid:r.meId,tok:r.tok,code:r.code});
 }
 console.log('Ready',n,seats[0].code);
 if(!code)await request({...seats[0],action:'start'});
 async function play(seat,i){
  let last,frames=0,seq=0,seen=false;
  async function join(){
    let room;
    do{room=await request({...seat,action:'state'});if(room.phase==='lobby')await sleep(350)}while(room.phase==='lobby');
    assert.equal(room.live.url,'ws://127.0.0.1:3194/play');
    const ws=new WebSocket(room.live.url,{origin});
    ws.on('open',()=>ws.send(JSON.stringify({ticket:room.live.ticket,compact:1,delta:1,metrics:1})));
    ws.on('message',data=>{
      const m=JSON.parse(data);if(m.rtt!=null)return;
      last=decode(last,m);assert(last&&last.start===room.start);frames++;
      if(last.players.some(p=>p.id!==seat.pid&&p.seq>0))seen=true;
      if(frames%3===1)ws.send(JSON.stringify({start:last.start,input:{x:Math.cos(i+frames/60),z:Math.sin(i+frames/60),seq:++seq,op:seq%17?'':'punch'}}));
    });
    return ws;
  }
  let ws=await join();
  await sleep(4050);
  if(!i){ws.terminate();last=null;ws=await join()}
  await sleep(code?14000:1550);ws.close();
  assert(frames>60&&last&&seen,'peer movement after reconnect');
 }
 await Promise.all(seats.map(play));console.log('Observed peer movement and rejoined over loopback');
}
test().catch(e=>{console.error(e);process.exit(1)});
