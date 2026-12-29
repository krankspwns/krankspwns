'use strict';
const http=require('node:http');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {WebSocketServer}=require('ws');
const {advance,change,activity,expireIdle}=require('../../lib/vault');
const {VERSION,createVaultMap}=require('../../public/vault/map');
const {createSimulation}=require('../../public/vault/simulation');
const previous=createSimulation(createVaultMap(true));
const priorRules=new Map([29,30,31,32,33,34,35,36,37,38,39,40,41,42].map(version=>[
  version,createSimulation(createVaultMap(false,version)).advance
]));
// Update and test compatibility explicitly before introducing another ruleset.
const maps=[19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43];
if(!maps.includes(VERSION))throw Error('Check compatibility with the live gateway before releasing this map');
const parseInput=require('../../lib/vault-input');

// Changes are computed once per room against a detached wire snapshot.
// [key] deletes, [key,value] replaces, [key,0,changes] patches a child.
function changes(before,after){
  const ops=[];
  for(const k of Object.keys(before))if(!Object.hasOwn(after,k))ops.push([k]);
  for(const k of Object.keys(after)){
    const a=before[k],b=after[k];
    if(a===b)continue;
    if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
       (!Array.isArray(a)||a.length===b.length)){
      const sub=changes(a,b);
      if(sub.length)ops.push([k,0,sub]);
    }else ops.push([k,b]);
  }
  return ops;
}
// Reduce decimal noise in the display stream only. Physics, score and
// recovery checkpoints continue to use full precision.
function wireNumber(key,value){
  return typeof value==='number'&&!Number.isInteger(value)?Math.round(value*10000)/10000:value;
}
// Version 1 packs frequent player fields into a bitmask and ordered values.
// Older clients keep the existing generic delta representation.
const fields=['x','z','y','dx','dz','vy','angle','run','grounded','seq'];
function pack(ops){
  const players=ops.find(op=>op[0]==='players')?.[2];
  if(!players)return;
  for(const player of players){
    if(!player[2])continue;
    let mask=0;
    const extra=[],values=[];
    for(const op of player[2]){
      const i=fields.indexOf(op[0]);
      if(i<0||op.length!==2||typeof op[1]!=='number')extra.push(op);
      else{mask|=1<<i;values[i]=op[1]}
    }
    if(mask){
      player[1]=mask;
      player[2]=extra;
      for(let i=0;i<fields.length;i++)if(mask&(1<<i))player.push(values[i]);
    }
  }
}
function encode(game,r){
  const full=JSON.stringify({tick:r.tick,start:r.start,players:r.players,chests:r.chests,
    loot:r.loot,flare:r.flare,world:r.world,done:r.phase==='results'},wireNumber);
  const current=JSON.parse(full),base=game.frameId||0,id=base+1;
  game.frameId=id;
  const keyframe='{"frameId":'+id+','+full.slice(1);
  // Share one diff per requested baseline, even when slower clients skip
  // frames. A stalled receiver falls back to a single fresh keyframe.
  const history=game.history||=new Map(),patches=new Map();
  function from(prior,compact=false){
    if(!history.has(prior)||id%120===1||current.done)return keyframe;
    const key=compact?-prior:prior;
    if(!patches.has(key)){
      const ops=changes(history.get(prior),current);
      if(compact)pack(ops);
      const patch=JSON.stringify({base:prior,frameId:id,ops});
      patches.set(key,patch.length<keyframe.length?patch:keyframe);
    }
    return patches.get(key);
  }
  history.set(id,current);
  history.delete(id-6);
  return {full,keyframe,base,id,from,get delta(){const d=from(base);return d===keyframe?undefined:d}};
}
function measure(c,now){
  if(c.probeAt&&now-c.probeAt<2000)return;
  c.probeAt=now;
  c.nonce=crypto.randomBytes(8);
  c.ping(c.nonce);
}
function pace(c,now){
  if(c.bufferedAmount>8192||c.rtt>c.best+90)c.slowUntil=now+2000;
  if(c.bufferedAmount>=32768)return false;
  const stride=!c.delta||c.slowUntil>now?2:1;
  return !c.sentAt||now-c.sentAt>=stride*1000/60-2;
}
function serve(game,now){
  const r=game.state;
  if(expireIdle(r,now,true)){
    for(const p of r.players)if(p.inactive)game.peers.get(p.id)?.close(1008,'Inactive for 60 seconds');
  }
  // The scheduler uses a shared absolute clock. Do not repeatedly round
  // individual 16.67 ms waits or allow one delayed frame to cause a burst.
  const tick=game.version<29?previous.advance:priorRules.get(game.version)||advance;
  tick(r,game.inputs,now);
  let packet;
  for(const c of game.peers.values()){
    if(c.readyState!==1)continue;
    measure(c,Date.now());
    if(!pace(c,now)||c.finished)continue;
    c.finished=r.phase==='results';
    packet||=encode(game,r);
    c.send(c.delta?packet.from(c.frameId,c.compact):packet.full);
    c.frameId=packet.id;c.sentAt=now;
  }
}
// Production public key. Mac signatures also cover the exact configured origin.
const renderKey='MCowBQYDK2VwAyEA/7Fz/p7wM3P9XGlzXSDKvasxIhrcioe4YI6eqWr4QME=';
function createServer({secret,origins,maxRooms=12,publicKey,commit,drainFile,audience=''}){
  if((!publicKey&&(!secret||secret.length<32))||!origins?.length)throw Error('Set a strong shared secret and allowed origins');
  const auth=Buffer.from('Bearer '+secret);
  const verifier=publicKey&&crypto.createPublicKey({key:Buffer.from(publicKey,'base64'),format:'der',type:'spki'});
  const used=new Map();
  const rooms=new Map(),tickets=new Map();
  const instance=audience?crypto.randomUUID():undefined;
  // Only a local file can request a drain. Expire it if the updater dies.
  const draining=()=>drainFile && Date.now()-fs.statSync(drainFile,{throwIfNoEntry:false})?.mtimeMs<90000;
  const ws=new WebSocketServer({noServer:true,maxPayload:16384});
  const server=http.createServer(async(req,res)=>{
    const reply=(status,body={})=>{
      res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});
      res.end(JSON.stringify(body));
    };
    if(req.url==='/health'&&req.method==='GET')return reply(200,{ok:true,protocol:1,maps,commit,instance,
      ...(drainFile&&{drained:!!draining()&&rooms.size===0})});
    if(req.url!=='/sync'||req.method!=='POST')return reply(404);
    const bearer=Buffer.from(req.headers.authorization||'');
    const signed=verifier&&/^(Vault1 (\d{13})\.[a-f0-9]{32})\.([A-Za-z0-9+/]{86}==)$/.exec(req.headers.authorization||'');
    if(verifier?!signed:bearer.length!==auth.length||!crypto.timingSafeEqual(bearer,auth))return reply(403);
    try{
      let raw='';
      req.setEncoding('utf8');
      for await(const chunk of req){
        raw+=chunk;
        if(raw.length>131072)return reply(413);
      }
      if(signed){
        const [,prefix,time,signature]=signed;
        if(Math.abs(Date.now()-Number(time))>30000||used.has(prefix)||
          !crypto.verify(null,Buffer.from(audience+prefix+'\nPOST /sync\n'+raw),verifier,Buffer.from(signature,'base64')))return reply(403);
        used.set(prefix,Number(time)+30000);
      }
      const {snapshot:s,command,protocol,probe,map}=JSON.parse(raw);
      // Vercel may lag Render. Keep the negotiated rules pinned for each room.
      // 19/20 open by contact, 21 has plain HP chests, 22 has tiered loot, 23 adds rocket rides, 24 adds charged gear, 25 rebalances island travel and combat.
      const version=map===undefined?19:map;
      const supported=maps.includes(version);
      if(!supported)return reply(409);
      if(probe===true&&protocol===1)return reply(200,{authenticated:true,protocol,map:version});
      if(protocol!==1||s.phase!=='run'||!s.players.some(p=>p.id===s.meId&&!p.bot&&!p.departed))return reply(409);
      if(!Array.isArray(s.chests)||s.chests.some(c=>
        (version>=21)!==Number.isFinite(c.hp)||(version>=22)!==Number.isInteger(c.tier)))return reply(409);
      const key=s.code+'/'+s.start,now=Date.now();
      let game=rooms.get(key);
      if((game?.version??version)!==version||version===19&&s.world?.springs)return reply(409);
      if(!game){
        if(draining()||rooms.size>=maxRooms)return reply(503);
        if(version<28&&s.world)delete s.world.solidGear;
        if(version<27&&s.world)delete s.world.impactGear;
        if(version<26&&s.world)delete s.world.expedition;
        if(version<25&&s.world)delete s.world.islandRush;
        if(version<24&&s.world)delete s.world.chargedGear;
        if(version<23&&s.world)delete s.world.rocketRide;
        if(version>=25&&s.world)s.world.hz=60;
        game={version,state:s,inputs:Object.create(null),peers:new Map()};
        rooms.set(key,game);
      }
      game.last=now;
      const r=game.state;
      if(s.version>=r.version){
        r.version=s.version;
        r.hostId=s.hostId;
        for(const p of s.players)if(p.departed){
          const q=r.players.find(v=>v.id===p.id);
          if(q&&!q.departed){
            q.departed=true;q.bag=0;
            game.peers.get(p.id)?.close(1008);
          }
        }
      }
      if(command&&!game.peers.has(s.meId)){
        activity(r,r.players.find(p=>p.id===s.meId),command);
        game.inputs[s.meId]=command;
      }
      // One short-lived, single-use login. No tokens in URLs or logs.
      const ticket=crypto.randomBytes(32).toString('base64url');
      tickets.set(ticket,{key,id:s.meId,until:now+12000});
      return reply(200,{state:r,ticket,map:version});
    }catch{return reply(400)}
  });
  // A single synthetic pair has its own socket pool, no access to the
  // ticket store, and no room code, persistence or matchmaking side effects.
  const tests=new WebSocketServer({noServer:true,maxPayload:1024});
  let trial,cooldown=0;
  function endTrial(){
    const old=trial;trial=null;
    if(old)for(const c of old.peers.values())c.terminate();
  }
  // Small, fixed replies on a separate pool. No simulation or ticket.
  const probes=new WebSocketServer({noServer:true,maxPayload:8});
  server.on('upgrade',(req,socket,head)=>{
    if(req.url==='/latency'&&origins.includes(req.headers.origin)&&probes.clients.size<32&&!draining()){
      probes.handleUpgrade(req,socket,head,c=>{
        const timeout=setTimeout(()=>c.terminate(),3500);
        c.on('close',()=>clearTimeout(timeout));
        c.on('error',()=>c.terminate());
        let n=0;
        c.on('message',data=>{
          if(++n>3||data.toString()!=='ping')return c.terminate();
          c.send('pong');
          if(n===3)c.close();
        });
      });
      return;
    }
    if(req.url==='/benchmark'&&origins.includes(req.headers.origin)&&tests.clients.size<4&&!draining()){
      tests.handleUpgrade(req,socket,head,c=>attach(c,true));return;
    }
    if(req.url!=='/play'||!origins.includes(req.headers.origin)||ws.clients.size>=maxRooms*16){
      socket.destroy();return;
    }
    ws.handleUpgrade(req,socket,head,client=>ws.emit('connection',client));
  });
  ws.on('connection',client=>attach(client,false));
  function attach(client,testing){
    client.on('pong',data=>{
      if(!client.nonce?.equals(data))return;
      client.nonce=null;
      const elapsed=Math.max(0,Date.now()-client.probeAt);
      if(client.metrics&&client.readyState===1&&client.bufferedAmount<8192)client.send(JSON.stringify({rtt:elapsed}));
      client.best=Math.min(client.best??Infinity,elapsed);
      client.rtt=client.rtt==null?elapsed:.75*client.rtt+.25*elapsed;
    });
    let game,id,windowAt=0,count=0;
    const timeout=setTimeout(()=>client.terminate(),4500);
    client.on('error',()=>client.terminate());
    client.on('close',()=>{
      clearTimeout(timeout);
      if(testing&&game&&game===trial)return endTrial();
      if(game?.peers.get(id)===client)game.peers.delete(id);
    });
    client.on('message',data=>{
      try{
        const now=Date.now();
        if(now-windowAt>=1000){count=0;windowAt=now}
        if(++count>60)return client.close(1008);
        const m=JSON.parse(data);
        if(!game){
          client.compact=m.compact===1;
          if(testing){
            if(!trial){
              if(now<cooldown||m.benchmark!==1||m.join)return client.close(1013);
              const players=['Fox','Panda'].map(name=>({name,id:crypto.randomUUID(),av:name.toLowerCase()}));
              const state={phase:'lobby',players,hostId:players[0].id};
              change(state,players[0],{action:'start'},now);
              state.world.hz=60;
              trial={state,peers:new Map(),inputs:Object.create(null),join:crypto.randomUUID(),expires:now+20000};
              cooldown=now+30000;
            }else if(trial.peers.size!==1||m.join!==trial.join)return client.close(1013);
            game=trial;id=game.state.players[game.peers.size].id;
            clearTimeout(timeout);
            client.delta=true;
            game.peers.set(id,client);
            client.send(JSON.stringify({join:game.join,id,start:game.state.start,commit}));
            return;
          }
          const grant=tickets.get(m.ticket);
          if(!grant||grant.until<now)return client.close(1008);
          tickets.delete(m.ticket);
          const target=rooms.get(grant.key);
          if(!target?.state.players.some(p=>p.id===grant.id&&!p.departed))return client.close(1008);
          clearTimeout(timeout);
          game=target;id=grant.id;
          client.metrics=m.metrics===1;
          client.delta=m.delta===1;
          game.peers.get(id)?.close(1008);
          game.peers.set(id,client);
          return;
        }
        if(game.peers.get(id)!==client||m.start!==game.state.start)return client.close(1008);
        if(testing&&(m.input?.op!==''||m.input.actions||m.input.path))return client.close(1008);
        const input=parseInput(m.input,now);
        // Bound compensation using measured latency, never client time.
        if(client.rtt!=null)input.rewind=Math.min(90,client.rtt+17);
        if(!testing)activity(game.state,game.state.players.find(p=>p.id===id),input);
        game.inputs[id]=input;
      }catch{client.close(1008)}
    });
  }
  let interval,next=Date.now();
  function pump(){
    const clock=Date.now();
    if(Math.abs(clock-next)>100)next=clock;
    if(clock>=Math.round(next)){
      const now=next;
      for(const [key,ticket] of tickets)if(ticket.until<clock)tickets.delete(key);
      for(const [key,game] of rooms){
        if(clock-game.last>18000||clock>game.state.end+30000){
          for(const c of game.peers.values())c.terminate();
          rooms.delete(key);continue;
        }
        serve(game,now);
      }
      if(trial){
        if(clock>=trial.expires||draining())endTrial();
        else serve(trial,now);
      }
      do{next+=1000/60}while(Math.round(next)<=clock);
    }
    interval=setTimeout(pump,Math.max(1,Math.round(next)-Date.now()));
  }
  pump();
  const cleanup=setInterval(()=>{
    const now=Date.now();
    for(const [prefix,expires] of used)if(expires<now)used.delete(prefix);
  },15000);
  server.on('close',()=>clearInterval(cleanup));
  server.on('close',()=>{clearTimeout(interval);endTrial();probes.close();tests.close();ws.close()});
  return server;
}
// Render terminates TLS and forwards HTTP and WebSocket upgrades on PORT.
// A self-hosted instance stays behind its local Caddy proxy.
function listenAddress(env){
  return env.RENDER==='true'
    ? [Number(env.PORT||10000),'0.0.0.0']
    : [Number(env.VAULT_PORT||8080),'127.0.0.1'];
}
module.exports={createServer,listenAddress,encode};
if(require.main===module){
  const host=process.env.VAULT_MAC_HOST;
  const audience=host?'https://'+host+'\n':'';
  const publicKey=host||process.env.RENDER_EXTERNAL_HOSTNAME==='krankspwns-vault-rush.onrender.com'?renderKey:null;
  createServer({publicKey,audience,drainFile:host&&process.env.VAULT_DRAIN_FILE,commit:process.env.RENDER_GIT_COMMIT,secret:process.env.VAULT_SERVER_SECRET,origins:process.env.VAULT_ORIGINS?.split(',').map(s=>s.trim()).filter(Boolean)})
    .listen(...listenAddress(process.env),()=>console.log('Vault Rush ready'));
}
