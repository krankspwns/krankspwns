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
  const commit=signed?'a'.repeat(40):undefined;
  const server=createServer({commit,publicKey,secret,origins:[origin]});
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
    assert.deepEqual(await (await fetch(url+'/health')).json(),{ok:true,protocol:1,...(signed&&{commit})});
    assert.equal((await fetch(url+'/sync',{method:'POST'})).status,403);
    const a=await post({action:'create',name:'Sky'});
    assert.equal(a.warmup,undefined);
    assert.ok(!JSON.stringify(a).includes(secret));
    process.env.VAULT_SERVER_URL=url;
    const {checkLive}=require('../../lib/vault-live');
    const realFetch=global.fetch;
    const requests=[];
    try{
      global.fetch=async(target,opts)=>{
        requests.push([target,opts.method||'GET',!!opts.headers?.authorization]);
        return target.endsWith('/sync')?new Response(null,{status:502}):realFetch(target,opts);
      };
      assert.deepEqual(await checkLive(),{authenticated:false,status:'server-502'});
      assert.deepEqual(requests,[[url+'/sync','POST',true],[url+'/health','GET',false]]);
    }finally{global.fetch=realFetch}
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
    const activeFetch=global.fetch;
    try{
      global.fetch=async()=>new Response(null,{status:502});
      assert.equal((await call(api,{...seat(a),action:"start"})).s,503);
      assert.equal((await post(seat(a))).phase,"lobby");
    }finally{global.fetch=activeFetch}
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
    assert.equal(snap.world.crates.length,16);
    assert.equal(snap.world.pads.length,12);
    // Move the shared clock to the last bell without waiting four minutes.
    const clock=Date.now;
    let jump=0;
    Date.now=()=>clock()+jump;
    try{
      let final;
      for(let i=0;i<20&&final?.phase!=='results';i++){
        jump+=15000;
        await new Promise(resolve=>setTimeout(resolve,45));
        final=await post(seat(a));
      }
      assert.equal(final.phase,'results');
      assert.ok(final.players.every(p=>p.bag===0));
      for(const c of [one,two])c.terminate();
    }finally{Date.now=clock}
    await post({...seat(a),action:'reset'});
    const cold=await post({...seat(a),action:'start'});
    if(signed)delete process.env.VAULT_SIGNING_KEY;
    process.env.VAULT_SERVER_SECRET=secret+'wrong';
    assert.ok(!(await post(seat(a))).live);
    process.env.VAULT_SERVER_SECRET=secret;
    assert.ok(!(await post(seat(b))).live);
    if(signed)process.env.VAULT_SIGNING_KEY=signingKey;
    const retry=p=>post({...seat(p),action:'retryLive',start:cold.start});
    await retry(a);
    assert.ok(!(await post(seat(a))).live);
    await new Promise(resolve=>setTimeout(resolve,5100));
    assert.ok((await post(seat(a))).retryLive);
    await post({...seat(a),action:'retryLive',start});
    assert.ok((await post(seat(b))).retryLive);
    // Hold the readiness response open while the game continues on HTTP.
    const fetchBefore=global.fetch;
    let probes=0,release;
    const hold=new Promise(resolve=>{release=resolve});
    global.fetch=async(url,opts)=>{
      if(opts?.body&&JSON.parse(opts.body).probe){probes++;await hold}
      return fetchBefore(url,opts);
    };
    let before;
    try{
      const attempts=Promise.all([retry(a),retry(b)]);
      await new Promise(resolve=>setTimeout(resolve,150));
      assert.equal(probes,1);
      await post({...seat(a),start:cold.start,input:{x:0,z:-1,seq:4,op:''}});
      await new Promise(resolve=>setTimeout(resolve,400));
      before=await post(seat(b));
      assert.ok(!before.live&&before.players[0].z<2.6);
      release();
      await attempts;
    }finally{release();global.fetch=fetchBefore}
    const [upA,upB]=await Promise.all([post(seat(a)),post(seat(b))]);
    assert.ok(upA.live&&upB.live&&!upA.retryLive);
    assert.equal(upA.start,cold.start);
    assert.equal(upB.end,cold.end);
    assert.equal(upA.code,a.code);
    assert.ok(upA.tick>=before.tick&&upA.players[0].z<=before.players[0].z);
    const recovered=await socket(upA.live),peer=await socket(upB.live);
    await read(recovered);
    const frame=await read(peer);
    assert.equal(frame.start,cold.start);
    assert.ok(frame.players[0].z<before.players[0].z);
    // Someone leaving mid-run closes only their seat. The rest can reconnect.
    const closed=once(peer,'close');
    await post({...seat(b),action:'leave'});
    const after=await post(seat(a));
    assert.ok(after.live&&after.players[1].departed);
    assert.equal((await closed)[0],1008);
    console.log('Cold start, concurrent probes, continuing movement and two-seat upgrade passed.');
    console.log('Two live seats, ticket replay, scores, reset and HTTP failover passed.');
  }finally{
    for(const c of clients)c.terminate();
    server.close();
  }
}
main(false).then(()=>main(true)).catch(e=>{console.error(e);process.exitCode=1});
