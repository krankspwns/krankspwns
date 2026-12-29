const {once,on}=require('node:events');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const WebSocket=require('ws');
const {call}=require('../../tests/helpers');
require('../../lib/vault-primary.json').host=''; // Never contact a deployed host in tests.
const api=require('../../api/vault');
const {createServer,listenAddress}=require('./index');

function combatTiming(){
  const {advance,change}=require('../../lib/vault');
  const hit=(rewind,protectedNow=false)=>{
    const r={phase:'lobby',players:[{id:'a'},{id:'b'}],hostId:'a'};
    change(r,r.players[0],{action:'start'},10000);
    r.world.hz=60;
    const [p,q]=r.players;
    Object.assign(p,{x:0,z:0,angle:0,blow:r.start+100,swing:r.start+17,swingAngle:0});
    Object.assign(q,{x:0,z:2.14,dz:5});
    const inputs={a:{at:r.start,x:0,z:0,rewind},b:{at:r.start,x:0,z:1}};
    advance(r,inputs,r.start+83);
    if(protectedNow)q.safe=r.start+500;
    advance(r,inputs,r.start+100);
    const hp=q.hp;
    assert.ok(q.z>2.3);
    for(let i=7;i<=60;i++){
      const at=r.start+Math.round(i*1000/60);
      advance(r,inputs,at);
      assert.equal(r.tick,at);
    }
    return hp;
  };
  assert.equal(hit(0),100);
  assert.ok(hit(75)<100);
  assert.equal(hit(75,true),100,'current invulnerability wins');
  assert.equal(require('../../lib/vault-input')({x:0,z:0,seq:1,op:'',rewind:90},0).rewind,undefined);
}
async function motion(){
  combatTiming();
  const {routeChoice,preferBackup}=await import('../../public/vault/network.js');
  assert.ok(preferBackup(314,7));
  assert.ok(preferBackup(Infinity,15));
  assert.ok(!preferBackup(8,5)&&!preferBackup(120,110)&&!preferBackup(220,Infinity));
  const probes=[];
  const routes=routeChoice(async url=>{probes.push(url);return url==='slow'?300:8});
  routes.check(['normal','backup']);
  assert.equal(await routes.useBackup(),false);
  assert.deepEqual(probes,['normal']);
  routes.check(['slow','backup']);
  assert.equal(await routes.useBackup(),true);
  routes.check(null);
  assert.equal(await routes.useBackup(),false);
  const {mobileScale,frameStats}=await import('../../public/vault/reuse.js');
  const budget=mobileScale(),stats=frameStats();
  stats.sample(1000);
  for(let i=1;i<=60;i++)stats.sample(1000+i*1000/60);
  assert.equal(stats.fps,60);
  assert.ok(budget(true,true,{p95:33,p50:17})<1);
  for(let i=0;i<4;i++)budget(true,true,stats);
  assert.equal(budget(true,false,stats),1);
  assert.equal(budget(false,true,{p95:33,p50:17}),1);
  const {peerMotion}=await import('../../public/vault/live.js');
  const {reconcile}=await import('../../public/vault/motion.js');
  const history=peerMotion(),pos={};
  const add=(tick,at,x=tick/200)=>history.push({start:0,tick,players:[{id:'guest',x,z:0,dx:5}]},at);
  add(0,0);add(40,33);
  assert.ok(history.sample(48)('guest',pos));
  assert.ok(pos.x>0&&pos.x<.2,'between confirmed positions');
  let last=pos.x;
  for(const [tick,at] of [[60,72],[100,98],[140,146],[160,151]]){
    add(tick,at);
    history.sample(at)('guest',pos);
    assert.ok(pos.x>=last,'uneven arrivals cannot reverse steady movement');
    last=pos.x;
  }
  history.sample(300)('guest',pos);
  assert.ok(pos.x<=.921,'extrapolate at most 24 ms');
  assert.equal(history.sample(350),undefined);
  add(400,500,20);
  history.sample(500)('guest',pos);
  assert.equal(pos.x,20,'no old positions after a stall');
  history.reset();
  assert.equal(history.sample(501),undefined);
  const a={frameAt:0};
  reconcile(a,pos,1,0,0,0,0,100);
  reconcile(a,pos,1.1,0,5,0,20,100);
  assert.equal(pos.x,1.1,'immediate predicted input');
  a.frameAt=20;
  reconcile(a,pos,1,0,5,0,40,120);
  assert.ok(pos.x>1&&pos.x<1.2,'blend small correction');
  a.frameAt=40;
  reconcile(a,pos,10,0,0,0,60,140);
  assert.equal(pos.x,10,'snap large discontinuities');
}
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
  const socket=async (grant,delta)=>{
    const c=new WebSocket(grant.url,{origin});
    clients.push(c);
    await once(c,'open');
    c.send(JSON.stringify({ticket:grant.ticket,delta}));
    return c;
  };
  const read=async c=>JSON.parse((await once(c,'message',{signal:AbortSignal.timeout(5000)}))[0]);
  try{
    assert.deepEqual(await (await fetch(url+'/health')).json(),{ok:true,protocol:1,maps:[19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43],...(signed&&{commit})});
    assert.equal((await fetch(url+'/sync',{method:'POST'})).status,403);
    if(!signed){
      // Benchmark sockets cannot enter matchmaking, and gameplay cannot
      // accept a benchmark join code in place of a signed ticket.
      const connectTest=async(path,hello)=>{
        const c=new WebSocket(url.replace('http','ws')+path,{origin});
        clients.push(c);
        await once(c,'open');
        c.send(JSON.stringify(hello));
        return c;
      };
      const firstProbe=await connectTest('/benchmark',{benchmark:1,compact:1});
      const hello=await read(firstProbe);
      assert.ok(hello.join&&hello.id);
      const bad=await connectTest('/benchmark',{join:'wrong'});
      assert.equal((await once(bad,'close'))[0],1013);
      const invalid=await connectTest('/play',{ticket:hello.join});
      assert.equal((await once(invalid,'close'))[0],1008);
      const secondProbe=await connectTest('/benchmark',{benchmark:1,join:hello.join});
      // A busy event loop can deliver the handshake and keyframe together.
      // Keep the listener installed so the first delta cannot replace the keyframe.
      const frames=on(secondProbe,'message',{signal:AbortSignal.timeout(5000)});
      const partner=JSON.parse((await frames.next()).value[0]);
      assert.equal(hello.start,partner.start);
      assert.notEqual(hello.id,partner.id);
      const probeFrame=JSON.parse((await frames.next()).value[0]);
      await frames.return();
      assert.equal(probeFrame.world.hz,60);
      assert.equal(probeFrame.players.length,2);
      const ended=once(secondProbe,'close');
      firstProbe.terminate();await ended;
      const limited=await connectTest('/benchmark',{benchmark:1});
      assert.equal((await once(limited,'close'))[0],1013);
      // The previous Vercel release probes without a map version.
      const old=await fetch(url+'/sync',{method:'POST',headers:{authorization:'Bearer '+secret},
        body:JSON.stringify({protocol:1,probe:true})});
      assert.equal((await old.json()).map,19);
      for(const map of [20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,40,41,42,43,999]){
        const probe=await fetch(url+'/sync',{method:'POST',headers:{authorization:'Bearer '+secret},
          body:JSON.stringify({protocol:1,probe:true,map})});
        if(map===999)assert.equal(probe.status,409);
        else assert.equal((await probe.json()).map,map);
      }
    }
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
    const seat=p=>({code:p.code,pid:p.meId,tok:p.tok,action:'state'});
    const activeFetch=global.fetch;
    try{
      global.fetch=async()=>new Response(null,{status:502});
      assert.equal((await call(api,{...seat(a),action:"start"})).s,503);
      assert.equal((await post(seat(a))).phase,"lobby");
    }finally{global.fetch=activeFetch}
    if(signed){
      const mac=createServer({publicKey,origins:[origin],maxRooms:1});
      mac.listen(0,'127.0.0.1');
      await once(mac,'listening');
      const host='http://127.0.0.1:'+mac.address().port;
      process.env.VAULT_TEST_MAC=host;
      // Wrong audience rejects the primary and keeps Render available.
      try{
        assert.equal((await checkLive()).server,undefined);
      }finally{await new Promise(resolve=>mac.close(resolve));await new Promise(resolve=>setTimeout(resolve,50))}
      const primary=createServer({publicKey,origins:[origin],audience:host+'\n',maxRooms:1});
      primary.listen(Number(new URL(host).port),'127.0.0.1');
      await once(primary,'listening');
      try{
        const readiness=await checkLive();
        assert.equal(readiness.server,'mac');
        assert.deepEqual(readiness.routes,[host,url].map(u=>u.replace('http','ws')+'/latency'));
        const ping=new WebSocket(readiness.routes[0],{origin});
        await once(ping,'open');
        const closed=once(ping,'close');
        for(let i=0;i<3;i++){
          ping.send('ping');
          assert.equal(String((await once(ping,'message'))[0]),'pong');
        }
        await closed;
        const slower=await post({action:'create',name:'Grace'});
        await post({...seat(slower),action:'start',preferRender:true});
        assert.equal((await post(seat(slower))).live.url,url.replace('http','ws')+'/play');
        const game=await post({...seat(a),action:'start'});
        const first=await post(seat(a));
        assert.equal(first.live.url,host.replace('http','ws')+'/play');
        const c=await socket(first.live,1);
        const key=await read(c),patch=await read(c);
        assert.equal(patch.base,key.frameId);
        c.terminate();
        const other=await post({action:'create',name:'Other'});
        await post({...seat(other),action:'start'});
        const backup=url.replace('http','ws')+'/play';
        assert.equal((await post(seat(other))).live.url,backup);
        const real=global.fetch;
        try{
          global.fetch=(target,opts)=>target.startsWith(host)?Promise.reject(Error('offline')):real(target,opts);
          const recovered=await Promise.all([post(seat(a)),post(seat(b))]);
          assert.ok(recovered.every(v=>v.live.url===backup&&v.start===game.start));
        }finally{global.fetch=real}
        assert.equal((await post(seat(a))).live.url,backup);
        console.log('Signed Mac, delta socket, capacity fallback and simultaneous seat migration passed.');
      }finally{primary.close();delete process.env.VAULT_TEST_MAC}
    }
    const {start}=signed?await post(seat(a)):await post({...seat(a),action:'start'});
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
    assert.equal(snap.world.rocketRide,true);
    assert.equal(snap.world.chargedGear,true);
    assert.equal(snap.world.islandRush,true);
    assert.equal(snap.world.crates.length,16);
    assert.equal(snap.world.pads.length,12);
    assert.equal(snap.world.springs.length,4);
    // Move the shared clock to the last bell without waiting five minutes.
    const clock=Date.now;
    let jump=0;
    Date.now=()=>clock()+jump;
    try{
      let final;
      for(let i=0;i<34&&final?.phase!=='results';i++){
        jump+=10000;
        // Keep both runners playing across the simulated five-minute match.
        for(const c of [one,two])c.send(JSON.stringify({start,input:{x:i%2?1:-1,z:0,seq:i+2,op:""}}));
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
require('./benchmark')(80).then(motion).then(()=>main(false)).then(()=>main(true)).catch(e=>{console.error(e);process.exitCode=1});
