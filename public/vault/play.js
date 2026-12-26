import {radar} from './radar.js';
import {lobbyStatus,serverReady} from './readiness.js';
import {transport} from './live.js';
import {world} from './world.js';
import {hud as sense,icon} from './hud.js';
const $=id=>document.getElementById(id);
let room,seat,clock=0,preview={id:'preview',name:'',av:'fox'},timer,notice,layout='',busy=false;
const path=[],actions=[];
const predict=vaultSimulation.createPrediction();
// The way you look is the way you punch, throw and hook.
const heading=()=>Math.atan2(Math.sin(view.yaw),-Math.cos(view.yaw));
const scene=at=>predict(room,path,actions,at,heading());
let team=false,seq=Date.now(),input={x:0,z:0,seq,op:''},voice,voiceTimer,active;
const now=()=>Date.now()+clock;
const own=()=>room?.players.find(p=>p.id===room.meId);
const code=new URLSearchParams(location.search).get('room')?.toUpperCase()||'';
const keys=new Set();
const view={yaw:0,pitch:-.24,chase:false,back:false,gentle:matchMedia('(prefers-reduced-motion: reduce)').matches};
const options={look:100,buzz:true,gentle:view.gentle,graphics:'auto'};
try{Object.assign(options,JSON.parse(localStorage.getItem('vr-options')))}catch{}
view.gentle=options.gentle;view.graphics=options.graphics;
const effects=sense(options);
let easy=false,waking=null;
// A quiet in-game question instead of a browser alert.
function ask(title,body,yes,go){
  const d=$('ask');reset();
  d.querySelector('h2').textContent=title;d.querySelector('p').textContent=body;
  const [no,ok]=d.querySelectorAll('button');ok.textContent=yes;
  no.onclick=()=>d.close();ok.onclick=()=>{d.close();go()};
  if(!d.open)d.showModal();
}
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
  stream.close();effects.reset();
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
  ()=>({key:inputKey()+'/'+Math.round(heading()*12),input:{...input,face:heading(),path,actions}}),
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
  const update=!stream.active()&&room?.phase==='run'&&(!own()?.out||own().aboard)&&(move!==lastInput||((input.x||input.z||actions.length)&&started-sent>=300));
  try{
    const snap=await api('state',update?{input:{...input,face:heading(),path,actions},start:room.start}:{});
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
  if(fresh){effects.reset();view.back=false;if(s.phase==='results')effects.play.horn()}
  if(!p||s.phase==='closed'){stop();return}
  seq=Math.max(seq,p.seq||0);
  while(actions.length&&actions[0].seq<=p.seq)actions.shift();
  if(fresh||s.phase!=='run'||p.out!==old.out||s.hostId!==oldHost)render();
}
// Solo targets, tuned against the bots' own pace.
const STARS=[500,1000,1600];
function entry(name,joinCode){
  const nick=window.Platform?.account()?.nick||$('name')?.value.trim()||'';
  action(name,{name:nick,code:joinCode});
}
function render(){
  const p=own(),phase=room?.phase,run=phase==='run',host=room?.hostId===p?.id;
  const account=window.Platform?.account(),people=room?.players||[];
  preview={id:'preview'+(account?.eq?.av||'fox')+(account?.eq?.acc||''),av:account?.eq?.av||'fox',acc:account?.eq?.acc,name:''};
  $('back').hidden=!!room;$('leave').hidden=!room;$('voice').hidden=!room;
  $('app').classList.toggle('run',run);$('panel').hidden=run;$('controls').hidden=!run||p.out&&!p.aboard;
  if(!run)setText('stats',room?'VAULT RUSH':'THE GAME ROOM');
  if(!people.length||people.length%2)team=false;
  const sig=[phase,people.length,host,team,easy,account?.id,people.map(q=>q.id).join()].join('/');
  if(layout===sig)return;
  layout=sig;
  if(phase!=='lobby')lobbyStatus(null);
  if(!room){
    $('panel').innerHTML='<small>Sky vaults · 1–12 players</small><h1 class="turn-name"><span>Vault</span> <span>Rush</span></h1><p>Rob the sky city. Get out before it falls.</p>'+
      (!account?'<input id="name" placeholder="Your name" maxlength="16" aria-label="Your name">':'')+
      '<button class="primary" id="create">Create room</button><div class="row"><input id="code" placeholder="Code" maxlength="4" aria-label="Room code"><button id="join">Join</button></div>';
    $('code').value=code;$('create').onclick=()=>entry('create');$('join').onclick=()=>entry('join',$('code').value.trim());
    $('code').onkeydown=e=>{if(e.key==='Enter')$('join').click()};
    return;
  }
  if(phase==='lobby'){
    const bots=people.some(q=>q.bot);
    $('panel').innerHTML='<div class="party"><small>Raid party · '+people.length+'/12</small><button id="serverStatus" aria-live="polite"></button></div><div class="row"><button id="roomCode" title="Copy room code"></button><button id="invite">Invite</button></div>'+
      (host?'<div class="row"><button id="add">+ Bot</button><button id="remove">− Bot</button>'+(bots?'<button id="bots">'+(easy?'Easy':'Sharp')+' bots</button>':'')+'</div><button id="mode"></button><p id="desc"></p><button class="primary" id="start">Start run</button>':'<p>Waiting for the host to start the run.</p>');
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
      setText('desc',team?'Jade: '+people.filter((_,i)=>i%2===0).map(p=>p.name).join(', ')+' · Coral: '+people.filter((_,i)=>i%2).map(p=>p.name).join(', '):even?'Highest score wins. Tap above to switch to teams.':people.length===1?'Earn up to three stars against the Guardian.':'Teams unlock with an even player count.');
      $('mode').onclick=()=>{team=!team;render()};
      $('start').onclick=async()=>{
        effects.play.click();
        if(waking){waking.skip();return}
        const wait=serverReady(),code=room.code;
        if(wait.waiting){
          waking=wait;tell('Waking the game server for a smooth run…');setText('start','Waking server… Tap to start now');
          await wait.done;waking=null;
          if($('start'))setText('start','Start run');
          if(room?.code!==code||room.phase!=='lobby')return;
        }
        action('start',{team,easy});
      };
      if(waking)setText('start','Waking server… Tap to start now');
      if($('bots'))$('bots').onclick=()=>{easy=!easy;render()};
    }
  }else if(phase==='results'){
    $('panel').innerHTML='<small>Run complete</small><h2 id="winner"></h2><div id="scores"></div><div id="awards"></div>';
    const totals=new Map();
    for(const q of people){
      const name=room.team?['Jade','Coral'][q.side]:q.name;
      totals.set(name,(totals.get(name)||0)+q.score);
    }
    const scores=[...totals].sort((a,b)=>b[1]-a[1]),top=Math.max(1,scores[0][1]);
    const stars=STARS.filter(n=>p.score>=n).length;
    setText('winner',people.length===1?'★'.repeat(stars)+'☆'.repeat(3-stars)+(stars===3?' Master thief':stars?' Clean getaway':' Try again'):scores[0][1]===scores[1]?.[1]?'Draw':scores[0][0]+' wins!');
    if(people.length===1&&stars<3)scores.push(['Next star',STARS[stars]]);
    scores.forEach(([n,v],i)=>{
      const el=document.createElement('p');el.style.setProperty('--w',Math.min(100,v/top*100)+'%');
      el.innerHTML='<b></b><span></span>';el.firstChild.textContent=(people.length>1?i+1+'. ':'')+n;el.lastChild.textContent=v+' gold';$('scores').append(el);
    });
    const award=(title,pick,unit)=>{
      const best=[...people].sort((a,b)=>pick(b)-pick(a))[0];
      if(!pick(best))return;
      const el=document.createElement('p');el.innerHTML='<small></small><b></b>';el.firstChild.textContent=title;el.lastChild.textContent=best.name+' · '+pick(best)+unit;$('awards').append(el);
    };
    award('Biggest haul',q=>q.st?.best||0,' gold');award('Best shover',q=>q.st?.shoves||0,'');award('Most falls',q=>q.st?.falls||0,'');
    if(host){const b=document.createElement('button');b.className='primary';b.textContent='Back to lobby';b.onclick=()=>action('reset');$('panel').append(b)}
  }
}
const label=(id,name,words)=>{
  const el=$(id),key=name+words;
  if(el.dataset.face===key)return;
  el.dataset.face=key;el.innerHTML=icon(name)+'<span></span>';el.lastChild.textContent=words;
};
function hud(){
  if(room?.phase!=='run')return;
  const at=now(),current=scene(at);
  if(current.phase!=='run')return;
  const p=current.players.find(q=>q.id===room.meId),left=Math.max(0,Math.ceil((room.end-at)/1000)),wait=Math.ceil((room.start-at)/1000);
  const w=current.world,g=w?.guard,act=vaultMap.act(room.end-at),docked=room.end-at<vaultMap.DOCK;
  radar($('radar'),current,at,view.yaw);
  effects.run(current,at,view,tell);
  const score=i=>current.players.filter(q=>q.side===i).reduce((n,q)=>n+q.score,0);
  const time=wait>0?'4:00':Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  const rank=1+current.players.filter(q=>!q.departed&&q.score>p.score).length;
  const board=room.team?'<strong>Jade '+score(0)+'</strong> Coral '+score(1):'<span>Bank '+p.score+(room.players.length>1?' · '+(['1st','2nd','3rd'][rank-1]||rank+'th'):'')+'</span>';
  const stats='<i class="'+(act===2?'late':'')+'">'+time+'</i><b>Bag '+vaultSimulation.haul(p)+'</b>'+board;
  if($('stats').innerHTML!==stats)$('stats').innerHTML=stats;
  const aboard=!!p.aboard,ready=!(p.tossed>at-10000);
  for(const id of ['radar','compass','stick','views','jump'])$(id).hidden=aboard;
  if(aboard){
    $('grab').hidden=false;$('grab').disabled=$('punch').disabled=!ready;
    label('grab','coins','Gift');label('punch','banana','Banana');
    setText('hint',ready?'Send coins to the runner in last place, or a banana to the leader':'Ready again in '+Math.ceil((10000-(at-p.tossed))/1000)+'s');
    return;
  }
  const home=Math.hypot(p.x,p.z)<2,air=p.y>.35&&!p.hang;
  const shrine=vaultMap.shrines.findIndex(s=>vaultMap.distance(s,p)<1.44&&p.y>=.85);
  const alone=room.players.filter(q=>!q.departed&&!q.out).length===1;
  const c=current.chests.find(c=>c.ids.includes(p.id)),near=current.chests.find(c=>!c.wait&&vaultMap.distance(c,p)<1.85);
  const friend=current.players.find(q=>q!==p&&q.hang&&vaultMap.distance(p,q)<2.4);
  const loaded=vaultSimulation.haul(p)>0,ship=w&&act===2,berth=ship?vaultMap.docks[w.dock]:null;
  const target=ship?vaultMap.toward(p,berth):vaultMap.bankTarget(p);
  setText('goal',ship?'Airship':'Bank');
  $('compass').lastChild.style.transform='rotate('+(Math.atan2(target.z-p.z,target.x-p.x)-view.yaw)+'rad)';
  $('grab').hidden=!c&&!near&&shrine<0&&!p.item&&!friend;
  $('grab').disabled=!friend&&!c&&shrine>=0&&current.flare[shrine]>at-7500;
  if(friend)label('grab','hand','Pull up');
  else if(shrine>=0&&!c)label('grab','hand','Trap');
  else if(c||near)label('grab','hand',c?'Drop':alone?'Open':'Lift');
  else if(p.item)label('grab',p.item,'Use');
  label('jump',air&&!p.dashed?'dash':'jump',p.hang?'Climb':air&&!p.dashed?'Dash':'Jump');
  label('punch',p.crown?'throw':'punch',p.crown?'Throw':'Punch');
  $('punch').disabled=p.swing>at-800;
  $('punch').classList.toggle('ready',p.charge>at-3000&&at-p.charge>=450&&!p.crown);
  const prize=vaultMap.jackpot(room.start,at),crown=current.loot.find(q=>q.garden===prize&&prize>=0),worn=current.players.find(q=>q.crown&&q!==p);
  const garden=vaultMap.gardenAt(p),trick=garden<0?-1:vaultMap.kind(current.tricks,garden);
  setText('hint',wait>0?'Drag to look around · '+wait:
    p.hang?'Hanging on! Tap Jump to climb':
    p.pour?'Banking… hold your ground':
    p.stun>at?'':
    c?c.ids.length===1?'Waiting for a partner':'Walk together to the bank':
    docked?'Board the airship: bank everything +100':
    ship?'Follow the arrow to the airship berth':
    g?.mode==='wind'&&vaultMap.distance(g,p)<4?'Jump the slam!':
    g?.mode==='rest'&&vaultMap.distance(g,p)<4?'Hold Punch, then release to smash it':
    p.crown?'Bank the crown, or throw it to a friend':
    vaultSimulation.haul(p)>=200?'Full sack! Bank now for ×1.5':
    loaded&&home?'Stand still on the vault to bank':
    shrine>=0?'Trigger the vent at the bridge':
    near?(alone?'Open the chest for 60 gold':'Two players can lift a chest'):
    trick===3?'Glowing tiles are about to drop':
    worn?worn.name+' has the crown · Take it!':
    loaded?vaultSimulation.haul(p)<100?'100 in the sack banks ×1.25':'Bank for ×1.25, or push to 200 for ×1.5':
    act===1?'Smash the Guardian three times for +300':
    crown?.wait?'Crown taken · Collect gems':'Crown +150 on your map · Moves in '+Math.ceil((30000-(at-room.start)%30000)/1000)+'s');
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
function reset(){drag=null;held=0;view.back=false;steering=undefined;keys.clear();move(0,0)}
// Keep camera, stick and action touches independent, even across control boundaries.
const look=$('look');
look.onpointerdown=e=>{
  if(drag||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  look.setPointerCapture(e.pointerId);
};
look.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return;
  const scale=Math.PI/Math.max(300,innerWidth*.53)*options.look/100;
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
  const button=$({charge:'punch',smash:'punch'}[op]||op);
  if(room?.phase!=='run'||innerHeight>=innerWidth||own().out&&!own().aboard||now()<room.start||button.hidden||button.disabled&&op!=='smash')return;
  if(actions.length>=16)return tell('Waiting for the connection…');
  input.op=op;input.seq=++seq;
  actions.push({op,seq,at:now()});
  if(op==='jump')effects.play.jump();
  wake();
}
// Tap to punch. Hold for a moment, then let go to smash.
let held=0;
function pull(){if(held||$('punch').disabled)return;held=Date.now();if(own()?.aboard)return;use('charge')}
function release(){if(!held)return;const heavy=Date.now()-held>=470&&!own()?.aboard;held=0;use(heavy?'smash':'punch')}
$('punch').onpointerdown=e=>{if(e.button===0){e.preventDefault();$('punch').setPointerCapture(e.pointerId);pull()}};
$('punch').onpointerup=$('punch').onpointercancel=release;
$('punch').onclick=e=>{if(e.detail===0&&!held)use('punch')};
$('behind').innerHTML=icon('back');
$('behind').onpointerdown=e=>{e.preventDefault();$('behind').setPointerCapture(e.pointerId);view.back=true};
$('behind').onpointerup=$('behind').onpointercancel=$('behind').onlostpointercapture=()=>view.back=false;
$('behind').oncontextmenu=e=>e.preventDefault();
for(const op of ['jump','grab']){
  // A secondary touch often never generates a click while the stick is held.
  $(op).onpointerdown=e=>{if(e.button===0){e.preventDefault();use(op)}};
  $(op).onclick=e=>{if(e.detail===0)use(op)}; // keyboard and assistive activation
}
function keyboard(e){
  if(room?.phase!=='run'||innerHeight>=innerWidth||document.querySelector('dialog[open]'))return;
  const key=e.key.toLowerCase(),op={' ':'jump',e:'grab'}[key];
  if(key==='f'){e.preventDefault();if(!e.repeat)e.type==='keydown'?pull():release();return}
  if(key==='q'){view.back=e.type==='keydown';return}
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
$('leave').onclick=()=>ask('Leave Vault Rush?',room?.phase==='run'?'Your seat and any gold in your sack will be lost.':'You can come back with the room code.','Leave',()=>action('leave'));
const store=()=>{try{localStorage.setItem('vr-options',JSON.stringify(options))}catch{}};
$('settings').onclick=()=>{
  reset();
  const prefs=window.GameAudio?.prefs?.()||{sfx:true,music:true};
  $('optMotion').checked=!options.gentle;$('optBuzz').checked=options.buzz;$('optLook').value=options.look;$('optGraphics').value=options.graphics;
  $('optSound').checked=prefs.sfx;$('optMusic').checked=prefs.music;$('options').showModal();
};
$('optMotion').onchange=e=>{options.gentle=view.gentle=!e.target.checked;store()};
$('optBuzz').onchange=e=>{options.buzz=e.target.checked;store()};
$('optLook').oninput=e=>{options.look=Number(e.target.value);store()};
$('optGraphics').onchange=e=>{options.graphics=view.graphics=e.target.value;store()};
$('optSound').onchange=e=>window.GameAudio?.setSfx(e.target.checked);
$('optMusic').onchange=e=>window.GameAudio?.setMusic(e.target.checked);
addEventListener('pointerdown',effects.wake,{passive:true});addEventListener('keydown',effects.wake);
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
  setInterval(hud,50);setInterval(proximity,180);
  try{world($('sky'),$('labels'),()=>{const at=now();return {room:scene(at),preview,now:at,view}},effects.feel)}
  catch(e){console.error(e);tell('Enable WebGL to play Vault Rush.')}
}
init();
