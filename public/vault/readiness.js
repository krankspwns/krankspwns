// Wake once on selection. Retry only while a visible lobby needs the server.
const refreshMs=8*60*1000;
let state='checking',pending,timer,checked=0,deadline=0,badge,holding=false;
const labels={checking:'Checking server',retrying:'Reconnecting',ready:'Server ready',fallback:'Retry server'};
const waiting=()=>state==='checking'||state==='retrying';
function paint(){
  if(!badge)return;
  const elapsed=Math.floor((Date.now()-(deadline-90000))/1000);
  badge.dataset.state=state;
  badge.textContent=state==='retrying'&&elapsed>=5?'Reconnecting · '+elapsed+'s':labels[state];
  badge.disabled=state!=='fallback';
  badge.title=state==='ready'?'Real-time server ready':'You can still start a run using the backup connection.';
  const start=document.getElementById('start');
  if(start)start.textContent=holding?labels[state]+'… Tap to start now':state==='fallback'?'Start run · Backup':'Start run';
}
function schedule(){
  clearTimeout(timer);
  if(!badge||document.hidden)return;
  const now=Date.now();
  if(state==='ready'){
    // Keep long-lived lobbies connected even when scheduled health checks are late.
    if(now>=checked+refreshMs){
      deadline=now+90000;
      return probe();
    }
    timer=setTimeout(schedule,checked+refreshMs-now);
  }else if(waiting()){
    if(now>=deadline){
      state='fallback';
      pending?.abort();
    }else{
      // Roster changes replace the badge. Never restart the retry delay on redraw.
      const due=checked+5000-now;
      if(!pending&&due<=0)return probe();
      timer=setTimeout(schedule,Math.min(deadline-now,pending?1000:due,1000));
    }
  }
  paint();
}
async function probe(){
  if(pending||document.hidden)return;
  const controller=new AbortController();
  pending=controller;
  const timeout=setTimeout(()=>controller.abort(),9000);
  if(state!=='retrying')state='checking';
  schedule();
  try{
    const res=await fetch('/api/vault?health=1',{credentials:'omit',signal:controller.signal,cache:'no-store'});
    const result=await res.json();
    if(res.ok&&result.authenticated===true&&result.protocol===1)state='ready';
    else if(['unconfigured','server-403','protocol-mismatch'].includes(result.status))state='fallback';
  }catch{/* Temporary network or cold-start failure. */}
  clearTimeout(timeout);
  if(state==='checking')state='retrying';
  checked=Date.now();
  pending=null;
  schedule();
}
// Give the live connection a short head start. A second tap skips the wait.
export function serverReady(limit=8000){
  if(!waiting())return {done:Promise.resolve(),waiting:false,skip(){}};
  let skip;
  holding=true;paint();
  const until=Date.now()+limit;
  const done=new Promise(resolve=>{
    skip=resolve;
    (function look(){!waiting()||Date.now()>until?resolve():setTimeout(look,150)})();
  });
  return {done:done.then(()=>{holding=false;paint()}),waiting:true,skip};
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
