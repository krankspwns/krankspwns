const WebSocket=require('ws');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {setTimeout:wait}=require('node:timers/promises');
const {valid}=require('./mac-host');
const [host,rev,port="18761"]=process.argv.slice(2);
async function health(url){
  const r=await fetch(url+'/health',{redirect:'error',signal:AbortSignal.timeout(4000)});
  assert.ok(r.ok);
  return r.json();
}
async function check(){
  const local=await health('http://127.0.0.1:'+port);
  assert.ok(local.instance&&local.commit===rev&&local.ok&&local.protocol===1);
  assert.deepEqual(await health('https://'+host),local);
  const ws=new WebSocket('wss://'+host+'/play',{origin:'https://krankspwns.vercel.app',handshakeTimeout:4000});
  try{
    await once(ws,'open');
    ws.send('{}');
    assert.equal((await once(ws,'close',{signal:AbortSignal.timeout(5000)}))[0],1008);
  }finally{ws.terminate()}
}
async function main(){
  assert.ok(valid(host)&&['18761','18763'].includes(port));
  for(let i=0;i<20;i++){
    try{await check();console.log('Verified Mac HTTPS and WebSocket at '+host+'. Ready for routing.');return}
    catch(e){if(i===19)throw e;await wait(3000)}
  }
}
main().catch(e=>{console.error('Verification failed. Keep current routing active.',e.message);process.exitCode=1});
