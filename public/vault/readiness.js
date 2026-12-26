// Wake once on selection. Retry only while a visible lobby needs the server.
let state='waking',pending,timer,checked=0,deadline=0,badge,holding=false;
const labels={waking:'Waking server',ready:'Server ready',fallback:'Retry server',stale:'Check server'};
function paint(){
  if(!badge)return;
  const elapsed=Math.floor((Date.now()-(deadline-90000))/1000);
  badge.dataset.state=state;
  badge.textContent=state==='waking'&&elapsed>=5?'Waking · '+elapsed+'s':labels[state];
  badge.disabled=state==='ready'||state==='waking';
  badge.title=state==='ready'?'Real-time server ready':'You can still start a run using the backup connection.';
  const start=document.getElementById('start');
  if(start)start.textContent=holding?'Waking server… Tap to start now':state==='fallback'?'Start run · Backup':'Start run';
}
function schedule(){
  clearTimeout(timer);
  if(!badge||document.hidden)return;
  const now=Date.now();
  if(state==='ready'){
    if(now>=checked+600000)state='stale';
    else timer=setTimeout(schedule,checked+600000-now);
  }else if(state==='waking'){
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
  state='waking';
  schedule();
  try{
    const res=await fetch('/api/vault?health=1',{credentials:'omit',signal:controller.signal,cache:'no-store'});
    const result=await res.json();
    if(res.ok&&result.authenticated===true&&result.protocol===1)state='ready';
    else if(['unconfigured','server-403','protocol-mismatch'].includes(result.status))state='fallback';
  }catch{/* Temporary network or cold-start failure. */}
  clearTimeout(timeout);
  checked=Date.now();
  pending=null;
  schedule();
}
// Starting on a sleeping server would leave the run on the slow backup. Give
// it a moment to wake; resolves early if the player would rather not wait.
export function serverReady(limit=45000){
  if(state!=='waking')return {done:Promise.resolve(),waiting:false,skip(){}};
  let skip;
  holding=true;paint();
  const until=Date.now()+limit;
  const done=new Promise(resolve=>{
    skip=resolve;
    (function look(){state!=='waking'||Date.now()>until?resolve():setTimeout(look,150)})();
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
