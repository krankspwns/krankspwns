// A visible lobby keeps checking until the signed gateway confirms this build.
// The start endpoint also has to allocate the match before it can leave the lobby.
const refreshMs=30000;
let state='checking',pending,timer,checked=0,since=Date.now(),badge,lastWake=0;
const labels={checking:'Checking server',retrying:'Reconnecting',ready:'Server ready',offline:'Retry server'};
export const serverReady=()=>state==='ready'&&Date.now()-checked<refreshMs;
function paint(){
  if(!badge)return;
  const elapsed=Math.floor((Date.now()-since)/1000);
  badge.dataset.state=state;
  badge.textContent=state==='retrying'&&elapsed>=5?'Reconnecting · '+elapsed+'s':labels[state];
  badge.disabled=state!=='offline';
  badge.title=state==='ready'?'Real-time server ready':'Waiting for the real-time server. Your room stays open.';
  const start=document.getElementById('start');
  if(start){
    start.disabled=!serverReady();
    start.textContent=start.disabled?'Waiting for server':'Start run';
  }
}
function schedule(){
  clearTimeout(timer);
  paint();
  if(!badge||document.hidden||pending)return;
  const delay=state==='ready'?refreshMs:state==='offline'?15000:5000;
  const due=checked+delay-Date.now();
  if(due<=0)return probe();
  timer=setTimeout(schedule,state==='retrying'?Math.min(1000,due):due);
}
async function probe(){
  if(pending||document.hidden)return;
  const controller=new AbortController();
  pending=controller;
  const timeout=setTimeout(()=>controller.abort(),9000);
  if(state==='ready')since=Date.now();
  if(state!=='retrying')state='checking';
  paint();
  let result;
  try{
    const res=await fetch('/api/vault?health=1',{credentials:'omit',signal:controller.signal,cache:'no-store'});
    if(res.ok)result=await res.json();
  }catch{/* A background tab or a sleeping gateway may time out. */}
  clearTimeout(timeout);
  if(pending!==controller)return;
  pending=null;checked=Date.now();
  if(result?.authenticated===true&&result.protocol===1&&result.map===vaultMap.VERSION){
    state='ready';
  }else{
    const unavailable=['unconfigured','server-403','protocol-mismatch'].includes(result?.status);
    state=unavailable||checked-since>=90000?'offline':'retrying';
    // A cold proxy can reject Vercel's POST. An independent browser GET can
    // wake it, but this opaque response is never proof of readiness.
    if(!unavailable&&!document.hidden&&checked-lastWake>60000&&/^server-50[234]$/.test(result?.status)){
      lastWake=checked;
      fetch('https://krankspwns-vault-rush.onrender.com/health',{
        mode:'no-cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(55000)
      }).catch(()=>{});
    }
  }
  schedule();
}
export function recheck(){
  checked=0;since=Date.now();
  if(!pending)probe();
}
export function lobbyStatus(button){
  badge=button;
  if(button)button.onclick=recheck;
  schedule();
}
document.addEventListener('visibilitychange',schedule);
probe();
