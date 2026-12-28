import {routeChoice} from './network.js';
const route=routeChoice();
export const preferRender=route.useBackup;
let routes;
function sample(){
  if(!document.hidden&&badge&&document.getElementById('start'))route.check(routes);
}
// A visible lobby keeps checking until the signed gateway confirms this build.
// The start endpoint also has to allocate the match before it can leave the lobby.
const refreshMs=30000;
let state='checking',pending,timer,checked=0,since=Date.now(),badge,lastWake=0,newMap=0;
const labels={update:'Refresh game',deploy:'Server updating',checking:'Checking server',retrying:'Reconnecting',ready:'Server ready',offline:'Retry server'};
export const serverReady=()=>state==='ready'&&Date.now()-checked<refreshMs;
function paint(){
  if(!badge)return;
  const elapsed=Math.floor((Date.now()-since)/1000);
  badge.dataset.state=state;
  badge.textContent=state==='retrying'&&elapsed>=5?'Reconnecting · '+elapsed+'s':labels[state];
  badge.disabled=state==='ready'||state==='checking'||!!pending;
  badge.title=state==='ready'?'Real-time server ready':'Waiting for the real-time server. Your room stays open.';
  const start=document.getElementById('start');
  if(start){
    const reason=start.dataset.blocked;
    start.disabled=!!reason||!serverReady();
    start.textContent=reason||(start.disabled?'Waiting for server':'Start run');
  }
}
function schedule(){
  clearTimeout(timer);
  paint();
  if(!badge||document.hidden||pending)return;
  // A tab kept open across deploys cannot change its loaded simulation.
  // Reload only a restorable lobby, once per new version, never a running match.
  if(state==='update'){
    try{
      const key='vr-refresh-map';
      if(localStorage.getItem('vr-seat')&&sessionStorage.getItem(key)!==String(newMap)){
        sessionStorage.setItem(key,String(newMap));
        location.reload();
        return;
      }
    }catch{/* The refresh button remains usable with storage disabled. */}
  }
  const delay=state==='ready'?refreshMs:state==='offline'?15000:5000;
  const due=checked+delay-Date.now();
  if(due<=0)return probe();
  timer=setTimeout(schedule,state==='retrying'?Math.min(1000,due):due);
}
// Render's sleeping proxy can hold or reject a signed POST. Start a public
// GET alongside slow probes, but only the signed response can unlock Start.
function wakeServer(){
  if(document.hidden||Date.now()-lastWake<60000)return;
  lastWake=Date.now();
  const wake=new AbortController(),stop=setTimeout(()=>wake.abort(),55000);
  fetch('https://krankspwns-vault-rush.onrender.com/health',{
    mode:'no-cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:wake.signal
  }).catch(()=>{}).finally(()=>clearTimeout(stop));
}
async function probe(){
  if(pending||document.hidden)return;
  const controller=new AbortController();
  pending=controller;
  const slow=setTimeout(wakeServer,1500);
  const timeout=setTimeout(()=>controller.abort(),9000);
  if(state==='ready')since=Date.now();
  if(state!=='retrying')state='checking';
  paint();
  let result;
  try{
    const res=await fetch('/api/vault?health=1',{credentials:'omit',signal:controller.signal,cache:'no-store'});
    result=res.ok?await res.json():{status:'server-'+res.status};
  }catch{/* A background tab or a sleeping gateway may time out. */}
  clearTimeout(slow);clearTimeout(timeout);
  if(pending!==controller)return;
  pending=null;checked=Date.now();
  if(result?.authenticated===true&&result.protocol===1&&result.map===vaultMap.VERSION){
    state='ready';routes=result.routes;sample();
  }else if(result?.authenticated===true&&result.protocol===1&&Number.isInteger(result.map)&&result.map>vaultMap.VERSION){
    newMap=result.map;
    state='update';
  }else if(result?.status==='protocol-mismatch'){
    state='deploy';
  }else{
    const unavailable=['unconfigured','server-403'].includes(result?.status);
    state=unavailable||checked-since>=90000?'offline':'retrying';
    if(!unavailable&&(!result||/^(timeout|unavailable|server-50[234])$/.test(result.status)))wakeServer();
  }
  schedule();
}
export function recheck(){
  checked=0;since=Date.now();
  if(!pending)probe();
}
export function lobbyStatus(button){
  badge=button;
  if(button)sample();else route.check(null);
  if(button)button.onclick=()=>state==='update'?location.reload():recheck();
  schedule();
}
function resume(){
  if(!badge||document.hidden)return;
  if(!serverReady()&&!pending)recheck();
  else schedule();
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return resume();
  clearTimeout(timer);
  pending?.abort();
  pending=null;
});
window.addEventListener('online',resume);
window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
probe();

export function networkChanged(){
  route.check(null);
  sample();
}
