// This bridge runs on Vercel. Send only the public game view to the VM.
const crypto=require('node:crypto');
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
    authorization=prefix+'.'+crypto.sign(null,Buffer.from(prefix+'\nPOST /sync\n'+body),key).toString('base64');
  }
  return fetch(url+'/sync',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(timeout),
    headers:{authorization,'content-type':'application/json'},body
  });
}
async function checkLive(){
  const url=endpoint();
  if(!url)return {authenticated:false,status:'unconfigured'};
  try{
    const response=await send(url,{probe:true,protocol:1},6000);
    if(!response.ok)return {authenticated:false,status:'server-'+response.status};
    const result=await response.json();
    if(result.authenticated===true&&result.protocol===1)return {authenticated:true,protocol:1};
    return {authenticated:false,status:'protocol-mismatch'};
  }catch(error){
    return {authenticated:false,status:error.name==='TimeoutError'?'timeout':'unavailable'};
  }
}
async function syncRun(room,snapshot,command){
  const url=endpoint();
  if(!url)return null;
  try{
    const response=await send(url,{snapshot,command,protocol:1},2200);
    if(!response.ok)return null;
    const {state,ticket}=await response.json();
    if(state.start!==room.start||state.tick<room.tick||state.code!==room.code||
      !['run','results'].includes(state.phase)||typeof ticket!=='string')return null;
    // Keep credentials, host assignment and seat membership on Vercel.
    const players=room.players.map(p=>{
      const q=state.players.find(x=>x.id===p.id);
      if(!q)throw Error('Missing seat');
      return {...q,id:p.id,tkh:p.tkh,bot:p.bot,departed:p.departed};
    });
    Object.assign(room,{players,tick:state.tick,phase:state.phase,loot:state.loot,chests:state.chests,flare:state.flare});
    return {url:url.replace(/^http/,'ws')+'/play',ticket};
  }catch{return null}
}
// A new lobby can wake a sleeping Render service while people join.
// No health polling, no credentials, no extra traffic when nobody plays.
function lobbyHealth(){
  const origin=endpoint();
  if(origin&&new URL(origin).hostname.endsWith('.onrender.com'))return origin+'/health';
}
module.exports={checkLive,syncRun,configured:()=>!!endpoint(),lobbyHealth};
