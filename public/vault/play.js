import {radar} from './radar.js';
import {lobbyStatus} from './readiness.js';
import {transport} from './live.js';
import {world} from './world.js';
const $=id=>document.getElementById(id);
let room,seat,clock=0,preview={id:'preview',name:'',av:'fox'},timer,notice,layout='',busy=false;
const path=[],actions=[];
const predict=vaultSimulation.createPrediction();
const scene=at=>predict(room,path,actions,at);
let team=false,seq=Date.now(),input={x:0,z:0,seq,op:''},voice,voiceTimer,active;
const now=()=>Date.now()+clock;
const own=()=>room?.players.find(p=>p.id===room.meId);
const code=new URLSearchParams(location.search).get('room')?.toUpperCase()||'';
const keys=new Set();
const view={yaw:0,pitch:-.24,chase:false};
let axisX=0,axisZ=0,drag;
try{view.chase=localStorage.getItem('vr-view')==='chase'}catch{}
function cameraButton(){
  const button=$('cameraMode');
  button.lastChild.textContent=view.chase?'3P':'1P';
  button.title=view.chase?'Switch to first person':'Switch to chase view';
  button.setAttribute('aria-label',button.title);
}
cameraButton();
$('cameraMode').onclick=()=>{
  view.chase=!view.chase;
  cameraButton();
  try{localStorage.setItem('vr-view',view.chase?'chase':'first')}catch{}
};
const tell=msg=>{$('note').textContent=msg;clearTimeout(notice);notice=setTimeout(()=>$('note').textContent='',2300)};
const setText=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value};
const save=()=>{
  try{
    if(seat){localStorage.setItem('vr-seat',JSON.stringify(seat));localStorage.setItem('arcade-last-game','vault')}
    else localStorage.removeItem('vr-seat');
  }catch{}
};
try{seat=JSON.parse(localStorage.getItem('vr-seat'))}catch{}
async function api(action,data={},owner=seat){
  const started=Date.now();
  const res=await fetch('/api/vault',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...owner,...data,action}),signal:AbortSignal.timeout(6500)});
  const result=await res.json();
  if(!res.ok)throw Object.assign(Error(result.error),{status:res.status});
  if(result.received)result.offset=Math.round(((result.received-started)+(result.now-Date.now()))/2);
  return result;
}
function stop(){
  stream.close();
  voice?.leave();clearTimeout(voiceTimer);active=null;
  seat=room=null;save();clearTimeout(timer);layout='';team=false;reset();render();
}
function schedule(delay){
  clearTimeout(timer);
  timer=setTimeout(poll,delay);
}
let flight=false,lastInput='',sent=0,revision=0,retrying=false;
const inputKey=()=>revision+'/'+input.seq;
const stream=transport(
  ()=>({key:inputKey(),input:{...input,path,actions}}),
  update=>{
    if(room?.phase!=='run'||room.start!==update.start||room.tick>update.tick)return;
    adopt({...room,...update,offset:clock});
  },
  ()=>{lastInput='';wake()}
);
async function poll(){
  if(!seat||flight)return;
  if(document.hidden)return schedule(1300);
  const owner=seat,started=Date.now();
  flight=true;
  const move=inputKey();
  const update=!stream.active()&&room?.phase==='run'&&!own()?.out&&(move!==lastInput||((input.x||input.z||actions.length)&&started-sent>=300));
  try{
    const snap=await api('state',update?{input:{...input,path,actions},start:room.start}:{});
    if(owner!==seat)return;
    if(update){lastInput=move;sent=started}
    const {live,retryLive,...state}=snap;
    if(retryLive&&!retrying){
      retrying=true;
      // Keep input polling independent of a sleeping server's response time.
      api('retryLive',{start:state.start},owner).catch(()=>{}).finally(()=>{retrying=false});
    }
    if(live&&state.phase==='run'&&state.start===room?.start){
      stream.connect(live,state.start);
      // A slower HTTP checkpoint must not replace a newer socket frame.
      if(stream.active()&&state.tick<room.tick){
        room.version=Math.max(room.version,state.version);
        room.hostId=state.hostId;
        return;
      }
    }else stream.close();
    adopt(state);
  }catch(e){
    if(owner===seat){
      if([403,404].includes(e.status))stop();
      tell(e.message);
    }
  }finally{
    flight=false;
    if(seat)schedule(stream.active()?2500:room?.phase==='run'?(move!==inputKey()?0:Math.max(12,165-(Date.now()-started))):1100);
  }
}
async function action(name,data={}){
  if(busy)return;
  busy=true;
  const owner=seat;
  try{
    const snap=await api(name,data);
    if(owner!==seat)return;
    if(name==='leave'){stop();return}
    if(snap.tok){
      seat={code:snap.code,pid:snap.meId,tok:snap.tok};save();
      history.replaceState(null,'','/vault.html');
      if(name==='join')window.Platform?.roomJoined?.(snap.code);
    }
    adopt(snap);schedule(110);
  }catch(e){tell(e.message)}finally{busy=false}
}
let audio;
function tone(freq){
  try{
    audio ||= new AudioContext();
    if(audio.state==='suspended')audio.resume();
    const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
    o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*1.7,t+.13);
    g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.0001,t+.2);
    o.connect(g).connect(audio.destination);o.start();o.stop(t+.21);
  }catch{}
}
function adopt(s){
  if(room&&s.version<room.version)return;
  const oldHost=room?.hostId,old=own(),fresh=s.phase!==room?.phase;
  if(fresh){view.yaw=0;view.pitch=-.24;stream.close();actions.length=0;reset();input.seq=++seq;input.op='';lastInput=''}
  const offset=s.offset??s.now-Date.now();
  // Jitter in response time must not wind the render clock back.
  clock=fresh||Math.abs(offset-clock)>2000?offset:clock+Math.max(-2,Math.min(2,offset-clock));
  room=s;
  if(fresh){path.length=0;path.push({at:now(),x:0,z:0})}
  const p=own();
  if(!p||s.phase==='closed'){stop();return}
  seq=Math.max(seq,p.seq||0);
  while(actions.length&&actions[0].seq<=p.seq)actions.shift();
  if(!fresh&&s.phase==='run'){
    if(p.jackpot&&p.jackpot!==old.jackpot)tell('Crown +150 · Bank it!');
    if(p.fall!==old.fall)tell('Fell! Your banked gold is safe.');
    else if(p.hit!==old.hit){tone(85);tell('Knocked back!')}
    else if(p.score>old.score){tone(880);tell('Banked +'+(p.score-old.score))}
    else if(p.pick!==old.pick)tone(580);
  }
  if(fresh||s.phase!=='run'||p.out!==old.out||s.hostId!==oldHost)render();
}
function entry(name,joinCode){
  const nick=window.Platform?.account()?.nick||$('name')?.value.trim()||'';
  action(name,{name:nick,code:joinCode});
}
function render(){
  const p=own(),phase=room?.phase,run=phase==='run',host=room?.hostId===p?.id;
  const account=window.Platform?.account(),people=room?.players||[];
  preview={id:'preview'+(account?.eq?.av||'fox')+(account?.eq?.acc||''),av:account?.eq?.av||'fox',acc:account?.eq?.acc,name:''};
  $('back').hidden=!!room;$('leave').hidden=!room;$('voice').hidden=!room;
  $('panel').hidden=run;$('controls').hidden=!run||p.out;
  if(!run)setText('stats',room?'VAULT RUSH':'THE GAME ROOM');
  if(!people.length||people.length%2)team=false;
  const sig=[phase,people.length,host,team,account?.id,people.map(q=>q.id).join()].join('/');
  if(layout===sig)return;
  layout=sig;
  if(phase!=='lobby')lobbyStatus(null);
  if(!room){
    $('panel').innerHTML='<small>Sky vaults · 1–12 players</small><h1 class="turn-name"><span>Vault</span> <span>Rush</span></h1><p>Grab treasure. Bank it before the bridges fall.</p>'+
      (!account?'<input id="name" placeholder="Your name" maxlength="16" aria-label="Your name">':'')+
      '<button class="primary" id="create">Create room</button><div class="row"><input id="code" placeholder="Code" maxlength="4" aria-label="Room code"><button id="join">Join</button></div>';
    $('code').value=code;$('create').onclick=()=>entry('create');$('join').onclick=()=>entry('join',$('code').value.trim());
    $('code').onkeydown=e=>{if(e.key==='Enter')$('join').click()};
    return;
  }
  if(phase==='lobby'){
    const bots=people.some(q=>q.bot);
    $('panel').innerHTML='<div class="party"><small>Raid party · '+people.length+'/12</small><button id="serverStatus" aria-live="polite"></button></div><div class="row"><button id="roomCode" title="Copy room code"></button><button id="invite">Invite</button></div>'+
      (host?'<div class="row"><button id="add">+ Bot</button><button id="remove">− Bot</button></div><button id="mode"></button><p id="desc"></p><button class="primary" id="start">Start run</button>':'<p>Waiting for the host to start the run.</p>');
    lobbyStatus($('serverStatus'));
    setText('roomCode',room.code);
    $('roomCode').onclick=async()=>{try{await navigator.clipboard.writeText(room.code);tell('Room code copied')}catch{tell(room.code)}};
    $('invite').onclick=async()=>{
      if(account)return Platform.openFriends(room.code);
      const url=location.origin+'/vault.html?room='+room.code;
      try{await navigator.clipboard.writeText(url);tell('Invite link copied')}catch{tell('Share code '+room.code)}
    };
    if(host){
      $('add').disabled=people.length>=12;$('remove').disabled=!bots;
      $('add').onclick=()=>action('bot');$('remove').onclick=()=>action('bot',{remove:true});
      const even=people.length%2===0;
      $('mode').disabled=!even;
      setText('mode',team?'Teams · Jade vs Coral ⇄':people.length===1?'Solo run':'Free-for-all'+(even?' · Switch to teams':''));
      setText('desc',team?'Jade: '+people.filter((_,i)=>i%2===0).map(p=>p.name).join(', ')+' · Coral: '+people.filter((_,i)=>i%2).map(p=>p.name).join(', '):even?'Highest score wins. Tap above to switch to teams.':people.length===1?'Bank 400 gold to win. Add a player to unlock teams.':'Teams unlock with an even player count.');
      $('mode').onclick=()=>{team=!team;render()};
      $('start').onclick=()=>{tone(350);action('start',{team})};
    }
  }else if(phase==='results'){
    $('panel').innerHTML='<small>Run complete</small><h2 id="winner"></h2><div id="scores"></div>';
    const totals=new Map();
    for(const q of people){
      const name=room.team?['Jade','Coral'][q.side]:q.name;
      totals.set(name,(totals.get(name)||0)+q.score);
    }
    const scores=[...totals].sort((a,b)=>b[1]-a[1]);
    setText('winner',people.length===1?(p.score>=400?'Vault mastered':'Try for 400 gold'):scores[0][1]===scores[1][1]?'Draw':scores[0][0]+' wins!');
    scores.forEach(([n,v])=>{const el=document.createElement('p');el.textContent=n+' · '+v+' gold';$('scores').append(el)});
    if(host){const b=document.createElement('button');b.className='primary';b.textContent='Back to lobby';b.onclick=()=>action('reset');$('panel').append(b)}
  }
}
function hud(){
  if(room?.phase!=='run')return;
  const current=scene(now());
  const p=current.players.find(q=>q.id===room.meId),left=Math.max(0,Math.ceil((room.end-now())/1000)),wait=Math.ceil((room.start-now())/1000);
  radar($('radar'),current,now(),view.yaw);
  const score=i=>room.players.filter(q=>q.side===i).reduce((n,q)=>n+q.score,0);
  const text=wait>0?'5:00':Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  const board=room.team?'<strong>Jade '+score(0)+'</strong> Coral '+score(1):'Bank '+p.score+(room.players.length===1?'/400':'');
  const stats=text+'<b>Bag '+p.bag+'</b>'+board+(p.out?' · Escaped':'');
  if($('stats').innerHTML!==stats)$('stats').innerHTML=stats;
  const home=Math.hypot(p.x,p.z)<2;
  const shrine=vaultMap.shrines.findIndex(s=>vaultMap.distance(s,p)<1.44&&p.y>=.85);
  const alone=room.players.filter(q=>!q.departed&&!q.out).length===1;
  const c=current.chests.find(c=>c.ids.includes(p.id)),near=current.chests.find(c=>!c.wait&&vaultMap.distance(c,p)<1.85);
  const target=vaultMap.bankTarget(p);
  $('compass').lastChild.style.transform='rotate('+(Math.atan2(target.z-p.z,target.x-p.x)-view.yaw)+'rad)';
  $('exit').hidden=!home||wait>0;
  $('grab').hidden=!c&&!near&&shrine<0;
  $('grab').disabled=!c&&shrine>=0&&current.flare[shrine]>now()-7500;
  setText('grab',c?'Drop':shrine>=0?'Trap':alone?'Open':'Lift');
  $('punch').disabled=p.swing>now()-800;
  const prize=vaultMap.jackpot(room.start,now());
  const crown=current.loot.find(g=>g.garden===prize);
  const objective=crown?.wait?'Crown taken · Collect gems':'Crown +150 · Moves in '+Math.ceil((30000-(now()-room.start)%30000)/1000)+'s';
  setText('hint',wait>0?'Drag to look around · '+wait:c?c.ids.length===1?'Waiting for a partner':'Walk together to the bank':shrine>=0?'Trigger the trap at the bridge':near?(alone?'Open the chest for 60 gold':'Two players can lift a chest'):home?'Escape now for +40 or keep raiding':p.boost>now()?'Speed boost!':left<=60?'Bridges breaking · Jump the gaps!':p.bag?'Follow the arrow to bank your bag':objective);
}
function wake(){if(!stream.active()&&!flight&&seat)schedule(0)}
function move(x,z){
  const len=Math.max(1,Math.hypot(x,z));
  axisX=x/len;axisZ=z/len;
  const cos=Math.cos(view.yaw),sin=Math.sin(view.yaw);
  input.x=axisX*cos-axisZ*sin;input.z=axisX*sin+axisZ*cos;
  if(room?.phase==='run'){
    const last=path.at(-1),at=Math.max(now(),last.at);
    if(input.x!==last.x||input.z!==last.z)revision++;
    while(path.length>1&&path[1].at<at-1250)path.shift();
    // Bound high-frequency pointer events, preserving the start and stop.
    if(at-last.at<32&&(last.x||last.z)&&(input.x||input.z)){
      last.x=input.x;last.z=input.z;
    }else if(input.x!==last.x||input.z!==last.z){
      path.push({at,x:input.x,z:input.z});
      if(path.length>48)path.shift();
    }
  }
  $('stick').firstChild.style.transform='translate('+axisX*62+'%,'+axisZ*62+'%)';
}
let steering;
function reset(){drag=null;steering=undefined;keys.clear();move(0,0)}
// Keep camera, stick and action touches independent, even across control boundaries.
const look=$('look');
look.onpointerdown=e=>{
  if(drag||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  look.setPointerCapture(e.pointerId);
};
look.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return;
  const scale=Math.PI/Math.max(300,innerWidth*.53);
  view.yaw+=(e.clientX-drag.x)*scale;
  view.pitch=Math.max(-1.12,Math.min(.68,view.pitch-(e.clientY-drag.y)*scale*.72));
  drag.x=e.clientX;drag.y=e.clientY;
  if(axisX||axisZ)move(axisX,axisZ);
};
look.onpointerup=look.onpointercancel=look.onlostpointercapture=e=>{
  if(e.pointerId===drag?.id)drag=null;
};
const stick=$('stick');
function steer(e){
  const b=stick.getBoundingClientRect();
  move((e.clientX-b.left-b.width/2)/(b.width*.32),(e.clientY-b.top-b.height/2)/(b.height*.32));
}
stick.onpointerdown=e=>{
  if(steering!==undefined)return;
  steering=e.pointerId;stick.setPointerCapture(steering);steer(e);wake();
};
stick.onpointermove=e=>{if(e.pointerId===steering)steer(e)};
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
  if(e.pointerId===steering){steering=undefined;move(0,0);wake()}
};
function use(op){
  if(room?.phase!=='run'||innerHeight>=innerWidth||own().out||now()<room.start||$(op).disabled||$(op).hidden)return;
  if(op==='exit'&&!confirm('Escape for +40 gold and watch the rest of this run?'))return;
  if(actions.length>=16)return tell('Waiting for the connection…');
  input.op=op;input.seq=++seq;
  actions.push({op,seq,at:now()});
  tone(op==='punch'?95:320);wake();
}
for(const op of ['jump','grab','punch']){
  // A secondary touch often never generates a click while the stick is held.
  $(op).onpointerdown=e=>{if(e.button===0){e.preventDefault();use(op)}};
  $(op).onclick=e=>{if(e.detail===0)use(op)}; // keyboard and assistive activation
}
$('exit').onclick=()=>use('exit');
function keyboard(e){
  if(room?.phase!=='run'||innerHeight>=innerWidth||document.querySelector('dialog[open]'))return;
  const key=e.key.toLowerCase(),op={' ':'jump',e:'grab',f:'punch'}[key];
  if(key==='v'&&e.type==='keydown'&&!e.repeat&&!own().out){$('cameraMode').click();return}
  if(op){e.preventDefault();if(e.type==='keydown'&&!e.repeat)use(op);return}
  if(!['a','s','d','w','arrowleft','arrowright','arrowup','arrowdown'].includes(key))return;
  e.preventDefault();
  if(e.repeat)return;
  if(e.type==='keydown')keys.add(key);else keys.delete(key);
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  move(down('d','arrowright')-down('a','arrowleft'),down('s','arrowdown')-down('w','arrowup'));wake();
}
addEventListener('keydown',keyboard);addEventListener('keyup',keyboard);addEventListener('blur',reset);
addEventListener('resize',()=>{if(innerHeight>=innerWidth)reset()});
$('help').onclick=()=>{reset();$('rules').showModal()};
$('leave').onclick=()=>{if(confirm('Leave Vault Rush?'))action('leave')};
$('app').rotationLook=()=>own()||preview;
function setupVoice(){
  const send=data=>api('voice',data);
  async function refresh(id){
    try{
      const data=await send({op:'sync',session:id});
      if(active!==id)return;
      voice.sync({...data,canTalk:true,remainingMs:Infinity,receivedAt:Date.now()});
      if(active===id)voiceTimer=setTimeout(()=>refresh(id),2300);
    }catch{if(active===id)voice.leave()}
  }
  voice=window.trainCall($('voice'),async data=>{
    const res=await send(data);
    if(data.op==='join'){active=data.session;voiceTimer=setTimeout(()=>refresh(active),100)}
    return res;
  },tell,false,{paint(button,joining,mic,id){
    if(!id&&!joining){active=null;clearTimeout(voiceTimer)}
    button.textContent=joining?'Joining…':mic===undefined?'Voice':mic?'Mute':'Unmute';
  }});
}
function proximity(){
  if(!room||!voice)return;
  for(const [id,audio] of voice.tracks()){
    const q=room.players.find(q=>q.id===id);
    const d=q?vaultMap.distance(q,own()):Infinity;
    audio.volume=room.phase==='run'?Math.max(0,Math.min(1,(10-d)/6)):1;
    audio.muted=room.phase==='run'&&(d>=10||q?.out!==own().out);
  }
}
addEventListener('platform-account-change',render);
function init(){
  if(!window.Platform||!window.trainCall)return setTimeout(init,60);
  setupVoice();render();
  if(seat&&code&&code!==seat.code)seat=null;
  if(seat)poll();
  else if(code)Platform.joinAccepted((room,locked,nick)=>action('join',{code:room,name:nick}));
  else if(!seat)render();
  setInterval(hud,100);setInterval(proximity,180);
  try{world($('sky'),$('labels'),()=>{const at=now();return {room:scene(at),preview,now:at,view}})}
  catch{tell('Enable WebGL to play Vault Rush.')}
}
init();
