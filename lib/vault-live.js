// This bridge runs on Vercel. Send only the public game view to the VM.
function endpoint(){
  try{
    const url=new URL(process.env.VAULT_SERVER_URL);
    const local=!process.env.VERCEL&&url.hostname==='127.0.0.1'&&url.protocol==='http:';
    if((local||url.protocol==='https:')&&process.env.VAULT_SERVER_SECRET?.length>=32)return url.origin;
  }catch{}
}
async function syncRun(room,snapshot,command){
  const url=endpoint();
  if(!url)return null;
  try{
    const response=await fetch(url+'/sync',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(2200),
      headers:{authorization:'Bearer '+process.env.VAULT_SERVER_SECRET,'content-type':'application/json'},
      body:JSON.stringify({snapshot,command,protocol:1})
    });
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
module.exports={syncRun,configured:()=>!!endpoint(),lobbyHealth};
