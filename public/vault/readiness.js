// Start one signed probe on entry, before the player creates or joins a room.
// Only retry while a visible lobby is waiting for a cold server.
let state='waking',pending,timer,checked=0,deadline=0,badge;
const labels={waking:'Waking server',ready:'Server ready',fallback:'Retry server',stale:'Check server'};
function paint(){
  if(!badge)return;
  badge.dataset.state=state;
  badge.textContent=labels[state];
  badge.disabled=state==='ready'||state==='waking';
  badge.title=state==='ready'?'Real-time server ready':'You can still start a run using the backup connection.';
}
function schedule(){
  clearTimeout(timer);
  paint();
  if(!badge||document.hidden||pending)return;
  if(state==='ready'){
    timer=setTimeout(()=>{state='stale';paint()},Math.max(0,checked+600000-Date.now()));
  }else if(state==='waking'){
    if(Date.now()<deadline)timer=setTimeout(probe,5000);
    else{state='fallback';paint()}
  }
}
async function probe(){
  if(pending||document.hidden)return;
  pending=true;
  state='waking';
  paint();
  try{
    const res=await fetch('/api/vault?health=1',{credentials:'omit',signal:AbortSignal.timeout(9000)});
    const result=await res.json();
    if(res.ok&&result.authenticated===true&&result.protocol===1)state='ready';
    else if(['unconfigured','server-403','protocol-mismatch'].includes(result.status))state='fallback';
  }catch{/* Temporary network or cold-start failure. */}
  checked=Date.now();
  pending=false;
  schedule();
}
// Starting on a sleeping server would leave the run on the slow backup. Give
// it a moment to wake; resolves early if the player would rather not wait.
export function serverReady(limit=45000){
  if(state!=='waking')return {done:Promise.resolve(),waiting:false,skip(){}};
  let skip;
  const until=Date.now()+limit;
  const done=new Promise(resolve=>{
    skip=resolve;
    (function look(){state!=='waking'||Date.now()>until?resolve():setTimeout(look,150)})();
  });
  return {done,waiting:true,skip};
}
export function lobbyStatus(button){
  const entering=button&&!badge;
  badge=button;
  if(entering)deadline=Date.now()+90000;
  if(button)button.onclick=()=>{deadline=Date.now()+90000;probe()};
  if(entering&&Date.now()-checked>30000)probe();
  schedule();
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&badge&&Date.now()-checked>30000){
    deadline=Date.now()+90000;
    probe();
  }else schedule();
});
probe();
