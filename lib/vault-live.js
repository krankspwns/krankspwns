// This bridge runs on Vercel. Send only the public game view to the VM.
const crypto=require('node:crypto');
const {VERSION}=require('../public/vault/map');
// Pin the Mac in source alongside the browser CSP. Never take a target from
// a room, request or tunnel redirect. Local test nodes use loopback only.
const primary=require('./vault-primary.json');
function mac(){
  if(!process.env.VAULT_SIGNING_KEY)return;
  if(primary.host)return 'https://'+primary.host;
  if(!process.env.VERCEL&&/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.VAULT_TEST_MAC||''))return process.env.VAULT_TEST_MAC;
}
function endpoint(){
  try{
    const url=new URL(process.env.VAULT_SERVER_URL);
    const local=!process.env.VERCEL&&url.hostname==='127.0.0.1'&&url.protocol==='http:';
    if(process.env.VAULT_SIGNING_KEY){
      if(local||url.origin==='https://krankspwns-vault-rush.onrender.com')return url.origin;
      return;
    }
    if((local||url.protocol==='https:')&&process.env.VAULT_SERVER_SECRET?.length>=32)return url.origin;
  }catch{}
}
// The private key stays on Vercel. Self-hosted deployments retain bearer auth.
function send(url,payload,timeout){
  const body=JSON.stringify(payload);
  let authorization='Bearer '+process.env.VAULT_SERVER_SECRET;
  if(process.env.VAULT_SIGNING_KEY){
    const key=crypto.createPrivateKey({key:Buffer.from(process.env.VAULT_SIGNING_KEY,'base64'),type:'pkcs8',format:'der'});
    const prefix='Vault1 '+Date.now()+'.'+crypto.randomBytes(16).toString('hex');
    const audience=url===mac()?url+'\n':'';
    authorization=prefix+'.'+crypto.sign(null,Buffer.from(audience+prefix+'\nPOST /sync\n'+body),key).toString('base64');
  }
  return fetch(url+'/sync',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(timeout),
    headers:{authorization,'content-type':'application/json'},body
  });
}
async function checkLive(backupOnly=false){
  const primary=mac();
  if(primary&&!backupOnly){
    const result=await probe(primary,1300);
    if(result.authenticated){
      const backup=endpoint();
      return {...result,server:'mac',...(backup&&{routes:[primary,backup].map(url=>url.replace(/^http/,'ws')+'/latency')})};
    }
  }
  return probe(endpoint(),6000);
}
async function probe(url,timeout){
  if(!url)return {authenticated:false,status:'unconfigured'};
  try{
    const response=await send(url,{probe:true,protocol:1,map:VERSION},timeout);
    // A sleeping proxy can reject POST immediately. Wake via the public GET
    // route, but only a subsequent signed probe may declare the game ready.
    if(url!==mac()&&[502,503,504].includes(response.status)){
      try{
        const wake=await fetch(url+'/health',{redirect:'error',signal:AbortSignal.timeout(1500)});
        await wake.body?.cancel();
      }catch{/* Keep the original gateway status for the lobby retry. */}
    }
    if(!response.ok)return {authenticated:false,status:'server-'+response.status};
    const result=await response.json();
    if(result.authenticated===true&&result.protocol===1&&result.map===VERSION)return {authenticated:true,protocol:1,map:VERSION};
    return {authenticated:false,status:'protocol-mismatch'};
  }catch(error){
    return {authenticated:false,status:error.name==='TimeoutError'?'timeout':'unavailable'};
  }
}
async function syncRun(room,snapshot,command,allocate=false,preferRender=false){
  const primary=mac();
  if(allocate){
    delete room.macOrigin;
    // The host can prefer the configured backup only at allocation. Never
    // accept a destination from the browser or split an existing match.
    if(primary&&preferRender&&endpoint()){
      const grant=await sync(endpoint(),room,snapshot,command);
      if(grant)return grant;
      const fallback=await sync(primary,room,snapshot,command);
      if(fallback)room.macOrigin=primary;
      return fallback;
    }
    if(primary){
      const grant=await sync(primary,room,snapshot,command);
      if(grant){room.macOrigin=primary;return grant}
    }
  }else if(room.macOrigin){
    return room.macOrigin===primary?sync(primary,room,snapshot,command):null;
  }
  return sync(endpoint(),room,snapshot,command);
}
async function sync(url,room,snapshot,command){
  if(!url)return null;
  try{
    const response=await send(url,{snapshot,command,protocol:1,map:VERSION},url===mac()?1500:2200);
    if(!response.ok)return null;
    const {state,ticket,map}=await response.json();
    if(map!==VERSION)return null;
    if(state.start!==room.start||state.tick<room.tick||state.code!==snapshot.code||
      !['run','results'].includes(state.phase)||typeof ticket!=='string')return null;
    // Keep credentials, host assignment and seat membership on Vercel.
    const players=room.players.map(p=>{
      const q=state.players.find(x=>x.id===p.id);
      if(!q)throw Error('Missing seat');
      return {...q,id:p.id,tkh:p.tkh,bot:p.bot,departed:p.departed};
    });
    Object.assign(room,{players,tick:state.tick,phase:state.phase,loot:state.loot,chests:state.chests,flare:state.flare,world:state.world});
    return {url:url.replace(/^http/,'ws')+'/play',ticket};
  }catch{return null}
}
module.exports={checkLive,syncRun,configured:()=>!!endpoint()};
