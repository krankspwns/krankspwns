'use strict';
const http=require('node:http');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {WebSocketServer}=require('ws');
const {advance,STEP}=require('../../public/vault/simulation');
const {VERSION}=require('../../public/vault/map');
// Update and test compatibility explicitly before introducing another ruleset.
const maps=[19,20,21,22,23,24,25];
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
function encode(game,r){
  const full=JSON.stringify({tick:r.tick,start:r.start,players:r.players,chests:r.chests,
    loot:r.loot,flare:r.flare,world:r.world,done:r.phase==='results'});
  const current=JSON.parse(full),base=game.frameId||0,id=base+1;
  game.frameId=id;
  const keyframe='{"frameId":'+id+','+full.slice(1);
  let delta;
  if(game.previous&&id%60!==1&&!current.done){
    const patch=JSON.stringify({base,frameId:id,ops:changes(game.previous,current)});
    if(patch.length<keyframe.length)delta=patch;
  }
  game.previous=current;
  return {full,keyframe,delta,base,id};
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
        if(version<25&&s.world)delete s.world.islandRush;
        if(version<24&&s.world)delete s.world.chargedGear;
        if(version<23&&s.world)delete s.world.rocketRide;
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
      if(command&&!game.peers.has(s.meId))game.inputs[s.meId]=command;
      // One short-lived, single-use login. No tokens in URLs or logs.
      const ticket=crypto.randomBytes(32).toString('base64url');
      tickets.set(ticket,{key,id:s.meId,until:now+12000});
      return reply(200,{state:r,ticket,map:version});
    }catch{return reply(400)}
  });
  server.on('upgrade',(req,socket,head)=>{
    if(req.url!=='/play'||!origins.includes(req.headers.origin)||ws.clients.size>=maxRooms*16){
      socket.destroy();return;
    }
    ws.handleUpgrade(req,socket,head,client=>ws.emit('connection',client));
  });
  ws.on('connection',client=>{
    let game,id,windowAt=0,count=0;
    const timeout=setTimeout(()=>client.terminate(),4500);
    client.on('error',()=>client.terminate());
    client.on('close',()=>{
      clearTimeout(timeout);
      if(game?.peers.get(id)===client)game.peers.delete(id);
    });
    client.on('message',data=>{
      try{
        const now=Date.now();
        if(now-windowAt>=1000){count=0;windowAt=now}
        if(++count>60)return client.close(1008);
        const m=JSON.parse(data);
        if(!game){
          const grant=tickets.get(m.ticket);
          if(!grant||grant.until<now)return client.close(1008);
          tickets.delete(m.ticket);
          const target=rooms.get(grant.key);
          if(!target?.state.players.some(p=>p.id===grant.id&&!p.departed))return client.close(1008);
          clearTimeout(timeout);
          game=target;id=grant.id;
          client.delta=m.delta===1;
          game.peers.get(id)?.close(1008);
          game.peers.set(id,client);
          return;
        }
        if(game.peers.get(id)!==client||m.start!==game.state.start)return client.close(1008);
        game.inputs[id]=parseInput(m.input,now);
      }catch{client.close(1008)}
    });
  });
  const interval=setInterval(()=>{
    const now=Date.now();
    for(const [key,ticket] of tickets)if(ticket.until<now)tickets.delete(key);
    for(const [key,game] of rooms){
      const r=game.state;
      if(now-game.last>18000||now>r.end+30000){
        for(const c of game.peers.values())c.terminate();
        rooms.delete(key);continue;
      }
      // Batch fixed 20 ms physics steps on the broadcast clock. Keep one
      // step for timestamped turns without holding back four steps of play.
      advance(r,game.inputs,now-STEP);
      if(!game.peers.size)continue;
      const packet=encode(game,r);
      for(const c of game.peers.values()){
        if(c.readyState!==1||c.bufferedAmount>=32768)continue;
        // New and backlogged clients always resume with a complete frame.
        if(!c.delta)c.send(packet.full);
        else{
          c.send(c.frameId===packet.base&&packet.delta||packet.keyframe);
          c.frameId=packet.id;
        }
      }
    }
  },1000/30);
  const cleanup=setInterval(()=>{
    const now=Date.now();
    for(const [prefix,expires] of used)if(expires<now)used.delete(prefix);
  },15000);
  server.on('close',()=>clearInterval(cleanup));
  server.on('close',()=>{clearInterval(interval);ws.close()});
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
