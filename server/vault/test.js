const {once}=require('node:events');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const WebSocket=require('ws');
const {call}=require('../../tests/helpers');
const api=require('../../api/vault');
const {createServer,listenAddress}=require('./index');

async function main(signed){
  const {generateKeyPairSync}=require('node:crypto');
  const pair=generateKeyPairSync('ed25519');
  const publicKey=signed&&pair.publicKey.export({type:'spki',format:'der'}).toString('base64');
  const signingKey=pair.privateKey.export({type:'pkcs8',format:'der'}).toString('base64');
  const secret=randomBytes(32).toString('hex'),origin='https://krankspwns.vercel.app';
  const server=createServer({publicKey,secret,origins:[origin]});
  assert.deepEqual(listenAddress({PORT:'8888'}),[8080,'127.0.0.1']);
  assert.deepEqual(listenAddress({RENDER:'true',PORT:'10001'}),[10001,'0.0.0.0']);
  server.listen(...listenAddress({RENDER:'true',PORT:'0'}));
  await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port;
  process.env.VAULT_SERVER_URL=url;
  process.env.VAULT_SERVER_SECRET=secret;
  const clients=[];
  const post=async body=>{
    const result=await call(api,body);
    assert.equal(result.s,200,result.j.error);
    return result.j;
  };
  const socket=async grant=>{
    const c=new WebSocket(grant.url,{origin});
    clients.push(c);
    await once(c,'open');
    c.send(JSON.stringify({ticket:grant.ticket}));
    return c;
  };
  const read=async c=>JSON.parse((await once(c,'message',{signal:AbortSignal.timeout(5000)}))[0]);
  try{
    assert.deepEqual(await (await fetch(url+'/health')).json(),{ok:true,protocol:1});
    assert.equal((await fetch(url+'/sync',{method:'POST'})).status,403);
    process.env.VAULT_SERVER_URL='https://test-vault.onrender.com';
    const a=await post({action:'create',name:'Sky'});
    assert.equal(a.warmup,'https://test-vault.onrender.com/health');
    assert.ok(!JSON.stringify(a).includes(secret));
    process.env.VAULT_SERVER_URL=url;
    const {checkLive}=require('../../lib/vault-live');
    if(signed){
      assert.deepEqual(await checkLive(),{authenticated:false,status:'server-403'});
      process.env.VAULT_SIGNING_KEY=signingKey;
      const original=global.fetch;
      let captured;
      try{
        global.fetch=(url,opts)=>{captured=opts;return original(url,opts)};
        assert.ok((await checkLive()).authenticated);
      }finally{global.fetch=original}
      assert.equal((await fetch(url+'/sync',captured)).status,403);
    }
    assert.ok((await checkLive()).authenticated);
    const b=await post({action:'join',code:a.code,name:'Sam'});
    assert.equal(b.warmup,undefined);
    const seat=p=>({code:a.code,pid:p.meId,tok:p.tok,action:'state'});
    const {start}=await post({...seat(a),action:'start'});
    const first=await post(seat(a)),second=await post(seat(b));
    const one=await socket(first.live),two=await socket(second.live);
    assert.ok(!JSON.stringify(await read(one)).includes(a.tok));
    const replay=await socket(first.live);
    assert.equal((await once(replay,'close'))[0],1008);
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,start-Date.now())));
    one.send(JSON.stringify({start,input:{x:0,z:-1,seq:1,op:'jump'}}));
    let updates=0,snap;
    do{snap=await read(two);updates++}while(snap.tick<start+400&&updates<20);
    assert.ok(updates>=3&&snap.players[0].z<1.5&&snap.players[0].y>0);
    assert.ok(!snap.players[0].tkh&&!snap.acct);
    one.send(JSON.stringify({start,input:{x:0,z:0,seq:2,op:'exit'}}));
    two.send(JSON.stringify({start,input:{x:0,z:1,seq:3,op:''}}));
    do{snap=await read(two)}while(snap.tick<start+900);
    assert.ok(snap.players[0].out);
    two.send(JSON.stringify({start,input:{x:0,z:0,seq:4,op:'exit'}}));
    do{snap=await read(two)}while(!snap.done&&snap.tick<start+1600);
    assert.ok(snap.done);
    const final=await post(seat(a));
    assert.equal(final.phase,'results');
    assert.ok(final.players.every(p=>p.score===40));
    await post({...seat(a),action:'reset'});
    await post({...seat(a),action:'start'});
    if(signed)delete process.env.VAULT_SIGNING_KEY;
    process.env.VAULT_SERVER_SECRET=secret+'wrong';
    assert.ok(!(await post(seat(a))).live);
    process.env.VAULT_SERVER_SECRET=secret;
    assert.ok(!(await post(seat(b))).live);
    console.log('Two live seats, ticket replay, scores, reset and HTTP failover passed.');
  }finally{
    for(const c of clients)c.terminate();
    server.close();
  }
}
main(false).then(()=>main(true)).catch(e=>{console.error(e);process.exitCode=1});
