import {openGuide} from './guide.js';
import {moves,portraits,voiceIcons} from './action-icons.js';
import {scoreboard} from './arcade.js';
import {radar} from './radar.js';
import {lobbyStatus,serverReady,recheck,preferRender,networkChanged} from './readiness.js';
import {transport,peerMotion} from './live.js';
import {celebrate} from './podium.js';
import {world} from './world.js';
import {able,choice,whenLoaded} from './hd-choice.js';
import {hud as sense,ITEM} from './hud.js';
const $=id=>document.getElementById(id);
const practice=window.vaultPractice;
const pref=key=>practice?'prototype-'+key:key;
let room,seat,clock=0,preview={id:'preview',name:'',av:'fox'},timer,notice,layout='',busy=false;
const path=[],actions=[];
const predict=vaultSimulation.createPrediction();
// The way you look is the way you punch, throw and hook.
const heading=()=>Math.atan2(Math.sin(view.yaw),-Math.cos(view.yaw));
const scene=at=>{
  if(practice && room){
    if(room.phase==='run'){
      practice.advance(room,at,{...input,path,actions,face:heading(),pitch:view.pitch,at});
      if(room.phase==='results'){effects.play.horn();render()}
    }
    return room;
  }
  return predict(room,path,actions,at,heading(),view.pitch);
};
let seq=Date.now(),input={x:0,z:0,seq,op:''},voice,voiceTimer,active;
const now=()=>Date.now()+clock;
const own=()=>room?.players.find(p=>p.id===room.meId);
const code=new URLSearchParams(location.search).get('room')?.toUpperCase()||'';
const keys=new Set();
// iPadOS can identify as a Mac and report hover when a trackpad is paired.
const mobileDevice=navigator.userAgentData?.mobile||/Android|iPhone|iPod|iPad|Mobile/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform));
const finePointer=matchMedia('(hover:hover) and (pointer:fine)');
const desktopControls=()=>!mobileDevice&&finePointer.matches;
function syncKeyHints(){$('app').classList.toggle('key-hints',desktopControls())}
finePointer.addEventListener('change',syncKeyHints);
syncKeyHints();
const view={yaw:0,pitch:-.24,chase:false,back:false,gentle:matchMedia('(prefers-reduced-motion: reduce)').matches};
const options={monitor:false,look:100,buzz:true,gentle:view.gentle,graphics:'auto'};
try{Object.assign(options,JSON.parse(localStorage.getItem(pref('vr-options'))))}catch{}
if(options.graphics==='high')options.graphics='ultra';
if(options.graphics==='low')options.graphics='performance';
if(!['auto','performance','balanced','ultra'].includes(options.graphics))options.graphics='auto';
view.gentle=options.gentle;view.graphics=options.graphics;
if(options.map!=='hd')options.map='classic';
const hd=choice(options);let mapReady=!hd;
function setGlass(value){
  options.glass=['balanced','dark'].includes(value)?value:'clear';
  $('moves').dataset.glass=$('optGlass').value=options.glass;
}
setGlass(options.glass);
const effects=sense(options);
let easy=false;
// A quiet in-game question instead of a browser alert.
function ask(title,body,yes,go){
  const d=$('ask');reset();
  d.querySelector('h2').textContent=title;d.querySelector('p').textContent=body;
  const [no,ok]=d.querySelectorAll('button');ok.textContent=yes;
  no.textContent=yes==='Remove'?'Cancel':'Stay';
  no.onclick=()=>d.close();ok.onclick=()=>{d.close();go()};
  if(!d.open)d.showModal();
}
let axisX=0,axisZ=0,drag;
try{view.chase=localStorage.getItem(pref('vr-view'))==='chase'}catch{}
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
  try{localStorage.setItem(pref('vr-view'),view.chase?'chase':'first')}catch{}
};
const tell=msg=>{$('note').textContent=msg;clearTimeout(notice);notice=setTimeout(()=>$('note').textContent='',2300)};
const setText=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value};
const save=()=>{
  if(practice)return;
  try{
    if(seat){localStorage.setItem('vr-seat',JSON.stringify(seat));localStorage.setItem('arcade-last-game','vault')}
    else localStorage.removeItem('vr-seat');
  }catch{}
};
if(!practice)try{seat=JSON.parse(localStorage.getItem('vr-seat'))}catch{}
async function api(action,data={},owner=seat,signal){
  const started=Date.now();
  const res=await fetch('/api/vault',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...owner,...data,action}),signal:signal||AbortSignal.timeout(6500)});
  const result=await res.json();
  if(!res.ok)throw Object.assign(Error(result.error),{status:res.status});
  if(result.received)result.offset=Math.round(((result.received-started)+(result.now-Date.now()))/2);
  return result;
}
function stop(){
  stream.close();effects.reset();
  voice?.leave();clearTimeout(voiceTimer);active=null;
  seat=room=null;save();clearTimeout(timer);layout='';reset();render();
}
function schedule(delay){
  clearTimeout(timer);
  timer=setTimeout(poll,delay);
}
let flight=false,lastInput='',sent=0,revision=0,retrying=false;
const inputKey=()=>revision+'/'+input.seq;
const peers=peerMotion();
const stream=transport(
  ()=>({key:inputKey()+'/'+Math.round(heading()*12)+'/'+Math.round(view.pitch*40),input:{...input,face:heading(),pitch:view.pitch,path,actions}}),
  update=>{
    if(room?.phase!=='run'||room.start!==update.start||room.tick>update.tick)return;
    if(update.tick>=room.start)peers.push(update,performance.now());
    adopt({...room,...update,offset:clock});
  },
  ()=>{peers.reset();lastInput='';wake()}
);
let pollController,networkTimer;
function recover(){
  if(room?.phase==='lobby')networkChanged();
  if(!seat||document.hidden||navigator.onLine===false)return;
  if(room?.phase==='run')stream.resume();
  if(!stream.active()){
    pollController?.abort();
    if(!flight)schedule(0);
  }
}
addEventListener('offline',()=>{
  clearTimeout(timer);pollController?.abort();
  if(room?.phase==='run'){reset();stream.close();peers.reset();lastInput=''}
});
addEventListener('online',recover);
addEventListener('pageshow',e=>{if(e.persisted)recover()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)recover()});
navigator.connection?.addEventListener('change',()=>{
  clearTimeout(networkTimer);networkTimer=setTimeout(recover,400);
});
async function poll(){
  if(!seat||flight||navigator.onLine===false)return;
  if(document.hidden)return schedule(1300);
  const owner=seat,started=Date.now();
  flight=true;
  const controller=pollController=new AbortController();
  const deadline=setTimeout(()=>controller.abort(),6500);
  const move=inputKey();
  const update=!stream.active()&&room?.phase==='run'&&!own()?.out&&(move!==lastInput||((input.x||input.z||actions.length)&&started-sent>=300));
  try{
    const snap=await api('state',update?{input:{...input,face:heading(),pitch:view.pitch,path,actions},start:room.start}:{},owner,controller.signal);
    if(owner!==seat||controller.signal.aborted)return;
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
    if(owner===seat&&!controller.signal.aborted){
      if([403,404].includes(e.status))stop();
      if(room?.phase!=='run'||e.status)tell(e.message);
    }
  }finally{
    clearTimeout(deadline);pollController=null;
    flight=false;
    if(seat)schedule(stream.active()?2500:room?.phase==='run'?(move!==inputKey()?0:Math.max(12,165-(Date.now()-started))):1100);
  }
}
async function action(name,data={}){
  if(practice){
    if(name==='leave')location.assign('/?games=1');
    if(name==='reset')location.reload();
    return;
  }
  if(busy)return;
  busy=true;
  const owner=seat;
  try{
    if(name==='start'){
      data.preferRender=await preferRender();
      if(owner!==seat||room?.phase!=='lobby')return;
    }
    const snap=await api(name,data);
    if(owner!==seat)return;
    if(name==='leave'){stop();return}
    if(snap.tok){
      seat={code:snap.code,pid:snap.meId,tok:snap.tok};save();
      history.replaceState(null,'','/vault.html');
      if(name==='join')window.Platform?.roomJoined?.(snap.code);
    }
    adopt(snap);schedule(110);
  }catch(e){
    if(name==='start'&&seat===owner&&room?.phase==='lobby')recheck();
    tell(e.message);
  }finally{busy=false}
}
function adopt(s){
  if(room&&s.version<room.version)return;
  const oldHost=room?.hostId,old=own(),fresh=s.phase!==room?.phase;
  if(fresh){view.yaw=0;view.pitch=-.24;stream.close();actions.length=0;reset();input.seq=++seq;input.op='';lastInput=''}
  const offset=s.offset??s.now-Date.now();
  // Jitter in response time must not wind the render clock back.
  clock=fresh||Math.abs(offset-clock)>2000?offset:clock+Math.max(-2,Math.min(2,offset-clock));
  room=s;
  if(fresh){peers.reset();path.length=0;path.push({at:now(),x:0,z:0})}
  const p=own();
  if(fresh){effects.reset();view.back=false;if(s.phase==='results')effects.play.horn()}
  if(!p||s.phase==='closed'){stop();return}
  seq=Math.max(seq,p.seq||0);
  // Retain the last confirmed direction and every unprocessed turn.
  if(stream.active())while(path.length>1&&path[1].at<=s.tick)path.shift();
  while(actions.length&&actions[0].seq<=p.seq)actions.shift();
  if(fresh||s.phase!=='run'||p.out!==old.out||s.hostId!==oldHost)render();
}
// Solo targets, tuned against the bots' own pace.
const STARS=[500,1000,1600];
function entry(name,joinCode){
  const nick=window.Platform?.account()?.nick||$('name')?.value.trim()||'';
  action(name,{name:nick,code:joinCode});
}
let stopCelebration;
function hall(people,me){
  const solo=!room.team;
  const panel=$('panel');
  panel.innerHTML='<div class="hallTitle"><div><small>Hall of Fame</small><h2 id="winner"></h2></div><button id="hallView" aria-controls="standings">Match awards</button></div>'+
    '<div id="standings"><div id="teams"></div><div id="highlights" hidden><div id="awards"></div><div id="knockouts"></div></div></div>'+
    '<div class="hallFoot">Gold includes KO bonuses</div>';
  const teams=(solo?['Solo']:['Jade','Coral']).map((name,side)=>{
    const members=people.filter(q=>solo||q.side===side).sort((a,b)=>b.score-a.score);
    const total=solo?members[0].score:members.reduce((n,q)=>n+q.score,0);
    return {name,side,members,total};
  }).sort((a,b)=>b.total-a.total);
  const fmt=n=>n.toLocaleString('en-US');
  const leaders=teams[0].members;
  const margin=teams[0].total-(solo?leaders[1]?.score||0:teams[1].total);
  const stars=STARS.filter(n=>me.score>=n).length;
  const single=solo&&people.length===1;
  const rating='★'.repeat(stars)+'☆'.repeat(3-stars);
  if(solo)setText('winner',single?rating+(stars===3?' Master thief':stars?' Clean getaway':' Try again'):margin?leaders[0].name+' wins!':'Draw');
  else setText('winner',margin?teams[0].name+' wins by '+fmt(margin)+' gold':'Draw');
  if(margin||solo){
    const winner=teams[0];
    $('app').classList.add('victory');
    $('sky').hidden=true;
    const stage=document.createElement('div');
    stage.id='victoryStage';
    stage.className=winner.name.toLowerCase();
    stage.innerHTML='<div class="spotlight"></div><div class="hallBrand">Hall of Fame</div>'+
      '<div class="victoryTitle"><b></b> <b>wins!</b></div><div class="victoryTotal"><b></b><span></span></div>';
    stage.querySelector('.victoryTitle b').textContent=solo?(single?'Solo':margin?leaders[0].name:'Draw'):winner.name;
    if(single)stage.querySelector('.victoryTitle b:last-child').textContent='run';
    else if(!margin)stage.querySelector('.victoryTitle b:last-child').textContent='';
    stage.querySelector('.victoryTotal b').textContent=fmt(winner.total)+' gold';
    stage.querySelector('.victoryTotal span').textContent=single?rating:margin?'Won by '+fmt(margin):'Joint first';
    const wrap=document.createElement('div');
    wrap.id='podiumArea';wrap.append(stage);panel.prepend(wrap);
    const foot=panel.querySelector('.hallFoot');
    foot.innerHTML='<div>Gold includes KO bonuses</div>';
    foot.append($('hallView'));
    if(single)foot.firstChild.textContent=stars===3?'Master thief':'Next star at '+fmt(STARS[stars])+' gold';
    stopCelebration=celebrate(stage,solo?{members:leaders.slice(0,3)}:winner,view);
  }
  for(const {name,side,members,total} of teams){
    const card=document.createElement('section');
    card.className='squad '+name.toLowerCase();
    card.innerHTML='<h3><span></span><strong></strong></h3><div class="runner columns"><span>Player</span><span>Share</span><span>KOs</span><span>Gold</span></div>';
    if(solo){
      card.id='scores';
      card.querySelector('.columns span:nth-child(2)').textContent='Rank';
    }
    card.querySelector('h3 span').textContent=solo?(single?$('winner').textContent:'Final standings'):name+(me.side===side?' · Your team':'');
    card.querySelector('strong').textContent=fmt(total);
    for(const q of members){
      const row=document.createElement('div');
      row.className='runner'+(q.id===me.id?' mine':'');
      row.innerHTML='<div><b></b></div><span></span><span></span><strong></strong>';
      const [who,share,kos,gold]=row.children;
      const face=window.AvatarArt?.el(q.av||'fox',q.acc);
      if(face){face.setAttribute('aria-hidden','true');who.prepend(face)}
      who.lastChild.textContent=q.name;
      who.title=q.name;viewPlayer(who,q);
      if(q.id===me.id)who.append('You');
      const percent=total?100*q.score/total:0;
      row.style.setProperty('--share',percent+'%');
      share.textContent=solo?'#'+(1+members.findIndex(v=>v.score===q.score)):Math.round(percent)+'%';
      kos.textContent=q.st?.kos||0;
      gold.textContent=fmt(q.score);
      card.append(row);
    }
    $('teams').append(card);
  }
  $('hallView').onclick=()=>{
    const awards=$('highlights').hidden;
    $('teams').hidden=awards;
    $('highlights').hidden=!awards;
    $('hallView').textContent=awards?(solo?'Standings':'Team scores'):'Match awards';
    $('standings').scrollTop=0;
  };
}
// Only link the guest seat that initiated login, including after an OAuth redirect.
let pendingLogin;
try{pendingLogin=sessionStorage.getItem(pref('vr-login'))}catch{}
function pending(id){
  pendingLogin=id;
  try{if(id)sessionStorage.setItem(pref('vr-login'),id);else sessionStorage.removeItem(pref('vr-login'))}catch{}
}
function accountButton(account){
  const button=$('vaultAccount');
  const guest=room?.phase==='lobby'&&room.guestSeat;
  const eq=account?.eq;
  button.hidden=!!room&&room.phase!=='lobby';
  if(button.hidden)return;
  const label=!account?'Sign in':guest?'Use account':account.nick;
  button.setAttribute('aria-label',account&&!guest?'Your account':label);
  const art=eq?.av?Platform.avatar(eq.av,eq.bd,eq.acc,28):AvatarArt.tool('profile');
  const text=document.createElement('span');text.textContent=label;
  button.replaceChildren(art,text);
  button.onclick=()=>{
    if(!account){
      pending(guest?room.meId:null);
      Platform.openLogin();
    }else if(guest)action('linkAccount');
    else Platform.openProfile();
  };
}
function viewPlayer(node,q){
  node.removeAttribute('aria-hidden');
  node.tabIndex=0;
  node.setAttribute('role','button');
  node.setAttribute('aria-label','View '+q.name);
  node.classList.add('vr-profile-link');
  node.onclick=()=>Platform.playerProfile(seat,q);
  node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();node.click()}};
}
function roster(people,host){
  const list=$('members');
  list.replaceChildren();
  setText('rosterTitle','Players · '+people.length+'/12');
  const team=room.team,names=['Jade','Coral'];
  list.classList.toggle('teams',!!team);
  const hint=$('teamHint');
  hint.hidden=!team;
  const columns=team?names.map((name,i)=>{
    const column=document.createElement('section'),heading=document.createElement('h3');
    column.dataset.side=i;
    heading.textContent=name+' · '+people.filter(p=>p.side===i).length;
    column.append(heading);list.append(column);
    return column;
  }):null;
  if(team)hint.textContent=people.length%2?'Add or remove a player to make even teams.':
    host?'Use the arrows to move players. Both teams need the same number to start.':'The host can move players between teams.';
  for(const q of people){
    const row=document.createElement('div'),who=document.createElement('strong'),role=document.createElement('small');
    row.className='member';
    who.textContent=q.name+(q.id===room.meId?' (You)':'');
    role.textContent=q.id===room.hostId?'Host':q.bot?'Bot':'Player';
    if(team)row.dataset.side=q.side;
    who.append(role);
    row.append(AvatarArt.el(q.av||'fox',q.acc),who);
    viewPlayer(row.firstElementChild,q);viewPlayer(who,q);
    if(host&&team){
      const move=document.createElement('button'),side=1-q.side;
      move.className='moveSide';
      move.textContent=side?'Coral →':'← Jade';
      move.setAttribute('aria-label','Move '+q.name+' to '+names[side]);
      move.onclick=async()=>{
        if(busy)return;
        move.disabled=true;
        hint.textContent='Moving '+q.name+' to '+names[side]+'…';
        await action('assign',{target:q.id,side});
        if(move.isConnected){move.disabled=false;hint.textContent='Could not move player. Try again.'}
      };
      row.append(move);
    }
    if(host&&q.id!==room.meId){
      const remove=document.createElement('button');
      remove.textContent='•••';remove.className='vr-more';
      remove.title='Manage '+q.name;
      remove.setAttribute('aria-label',remove.title);
      remove.onclick=()=>Platform.playerOptions(q,()=>Platform.playerProfile(seat,q),[['Remove player',()=>{
        $('roster').close();
        ask('Remove '+q.name+'?',q.bot?'This bot will leave the party.':'They will lose their current seat. They can join again with the room code.',
          'Remove',()=>action('kick',{target:q.id}));
      },true]]);
      row.append(remove);
    }
    (team?columns[q.side]:list).append(row);
  }
}
function render(){
  if(!practice)window.Platform?.trackRoom?.(seat,room);
  const p=own(),phase=room?.phase,run=phase==='run',host=room?.hostId===p?.id;
  const account=window.Platform?.account(),people=room?.players.filter(q=>!q.departed)||[];
  preview={id:'preview'+(account?.eq?.av||'fox')+(account?.eq?.acc||''),av:account?.eq?.av||'fox',acc:account?.eq?.acc,name:''};
  if(run!==$('app').classList.contains('run')&&$('drawer').open)$('drawer').close();
  $('cameraMode').hidden=$('liveNotice').hidden=!run||p.out;
  $('back').hidden=!!room;$('leave').hidden=!room;$('voice').hidden=!!practice||!room;
  if(!run&&locked())document.exitPointerLock();
  $('app').classList.toggle('run',run);$('panel').hidden=run;$('controls').hidden=!run||p.out;
  const waiting=!room||phase==='lobby';
  $('app').classList.toggle('waiting',waiting);
  if(waiting){
    if(!$('stats').querySelector('.turn-name'))$('stats').innerHTML='<h1 class="turn-name"><span>Vault</span> <span>Rush</span></h1>';
  }else if(!run)setText('stats','VAULT RUSH');
  if(!run)$('idleWarning').hidden=true;
  if(phase!=='lobby'){
    if($('roster').open&&$('roster').dataset.phase!==phase)$('roster').close();
    if($('ask').open&&$('ask').querySelector('[value=yes]').textContent==='Remove')$('ask').close();
  }
  const team=!!room?.team;
  if(account&&room?.guestSeat&&room.meId===pendingLogin&&!busy){
    pending(null);
    action('linkAccount');
  }
  const sig=[phase,people.length,host,team,easy,room?.guestSeat,account?.id,account?.nick,account?.eq?.av,account?.eq?.bd,account?.eq?.acc,people.map(q=>q.id+q.name+(team?q.side:'')).join()].join('/');
  if(layout===sig)return;
  layout=sig;
  accountButton(account);
  if(stopCelebration){
    stopCelebration();stopCelebration=null;
    $('app').classList.remove('victory');
    $('sky').hidden=false;
  }
  if(phase!=='lobby')lobbyStatus(null);
  if(practice&&!room){
    practice.entry($('panel'),match=>{
      adopt(match);
      view.yaw=-2.46;view.pitch=-.11;
    });
    return;
  }
  if(!room){
    const enteredCode=$('code')?.value??code;
    $('panel').innerHTML='<small>Sky vaults · 1–12 players</small><p>Five minutes. Bank treasure. Earn '+vaultSimulation.KO_GOLD+' gold per KO.</p>'+
      (!account?'<input id="name" placeholder="Your name" maxlength="16" aria-label="Your name">':'')+
      '<button class="primary" id="create">Create room</button><div class="row"><input id="code" placeholder="Code" maxlength="4" aria-label="Room code"><button id="join">Join</button></div><button id="mapLook"></button>';mapButton();
    $('code').value=enteredCode;$('create').onclick=()=>entry('create');$('join').onclick=()=>entry('join',$('code').value.trim());
    $('code').onkeydown=e=>{if(e.key==='Enter')$('join').click()};
    return;
  }
  if(phase==='lobby'){
    $('botTools').hidden=!host;$('roster').dataset.phase='lobby';
    $('panel').innerHTML='<div class="party"><small>Raid party · '+people.length+'/12</small><button id="serverStatus" aria-live="polite"></button></div>'+
      '<div class="row joinParty"><button id="roomCode" title="Copy room code"></button><button id="invite"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><circle cx="8" cy="8" r="4"/><path d="M1 21v-2a7 6 0 1 1 14 0v2zM18 6h2v4h4v2h-4v4h-2v-4h-4v-2h4z"/></svg>Invite</button></div>'+
      '<button id="players"><svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="9" cy="7" r="4"/><circle cx="18" cy="9" r="3" opacity=".7"/><path d="M1 21v-2a8 7 0 0 1 16 0v2zM19 21v-2q0-4-2-5 6-1 6 6v1z"/></svg>Players<span></span><b>›</b></button>'+
      (host?'<div class="row lookRow"><button id="mode"></button><button id="mapLook"></button></div><p id="desc"></p><button class="primary" id="start">Start run</button>':'<button id="mapLook"></button><p id="desc">Waiting for the host to start the run.</p>');mapButton();
    $('players').querySelector('span').textContent=team?(host?'Assign teams':'View teams'):host?'Manage':'View party';
    $('players').onclick=()=>{roster(people,host);$('roster').showModal()};
    if($('roster').open)roster(people,host);
    if(host&&team&&people.filter(q=>q.side===0).length*2!==people.length){
      $('start').dataset.blocked=people.length%2?'Need an even party':'Balance teams in Players';
    }
    lobbyStatus($('serverStatus'));
    setText('roomCode',room.code);
    $('roomCode').onclick=async()=>{try{await navigator.clipboard.writeText(room.code);tell('Room code copied')}catch{tell(room.code)}};
    $('invite').onclick=async()=>{
      if(account)return Platform.openFriends(room.code);
      const url=location.origin+'/vault.html?room='+room.code;
      try{await navigator.clipboard.writeText(url);tell('Invite link copied')}catch{tell('Share code '+room.code)}
    };
    if(!host&&team)setText('desc','Your team · '+(p.side?'Coral':'Jade'));
    if(host){
      $('add').disabled=people.length>=12;$('remove').disabled=!people.some(q=>q.bot);
      $('add').onclick=()=>action('bot');$('remove').onclick=()=>action('bot',{remove:true});
      const even=people.length%2===0;
      $('mode').disabled=!even&&!team;
      const mode=team?'Teams':people.length===1?'Solo run':'Free-for-all';
      setText('mode',mode+(team||even?' ⇄':''));
      $('mode').setAttribute('aria-label',mode+(team?' · Switch to free-for-all':even?' · Switch to teams':''));
      setText('desc',team?'Assign teams in Players.':even?'Tap to switch to teams.':'Teams require an even party.');
      $('mode').onclick=()=>action('teams',{team:!team});
      $('start').onclick=()=>{
        if(!serverReady()||busy)return;
        effects.play.click();
        $('start').disabled=true;
        $('start').textContent='Starting…';
        action('start',{team,easy});
      };
      setText('bots',easy?'Easy ⇄':'Normal ⇄');
      setText('botHelp',easy?'Easy bots move slower and attack less often.':'Normal bots chase rivals and use charged attacks.');
      $('bots').onclick=()=>{easy=!easy;render()};
    }
  }else if(phase==='results'){
    hall(people,p);
    if(people.length>1){
      const list=$('knockouts'),kos=q=>q.st?.kos||0;
      list.innerHTML='<small>KO rank · bonus included</small>';
      const fighters=[...people].sort((a,b)=>kos(b)-kos(a));
      fighters.forEach(q=>{
        const row=document.createElement('div');
        row.innerHTML='<b></b><span></span><strong></strong>';
        row.firstChild.textContent=(1+fighters.findIndex(f=>kos(f)===kos(q)))+'. '+q.name;
        row.children[1].textContent=kos(q)+' KO';
        row.lastChild.textContent='+'+kos(q)*vaultSimulation.KO_GOLD+' gold';
        list.append(row);
      });
    }
    const award=(title,pick,unit)=>{
      const best=[...people].sort((a,b)=>pick(b)-pick(a))[0];
      if(!pick(best))return;
      const el=document.createElement('p');el.innerHTML='<small></small><b></b>';el.firstChild.textContent=title;el.lastChild.textContent=best.name+' · '+pick(best)+unit;$('awards').append(el);
    };
    award('Biggest haul',q=>q.st?.best||0,' gold');award('Most punches landed',q=>q.st?.hits||0,'');
    if(people.length===1&&!$('awards').childElementCount)$('hallView').remove();
    if(host){const b=document.createElement('button');b.className='primary';b.textContent=practice?'Play again':'Back to lobby';b.onclick=()=>action('reset');($('panel').querySelector('.hallFoot')||$('panel')).append(b)}
  }
}
// The lobby buttons still use the illustrated atlas.
const art=new Image();
art.onload=()=>$('app').classList.add('illustrated');
art.src='/vault/actions.webp';
const label=(id,name,words,count='')=>{
  const el=$(id),key=name+words+count;
  if(el.dataset.face===key)return;
  el.dataset.face=key;
  const inventory=id==='equipped'||id==='swap';
  if(id==='swap'||id==='replace')el.setAttribute('aria-label',(id==='swap'?'Swap to ':'Replace ')+ITEM[name]+(count?' · '+count+' charges':''));
  const symbol=id==='replace'?'replace':name;
  // Keep the SVG mounted while the charge percentage or ammo count changes.
  if(el.dataset.symbol!==symbol){
    el.dataset.symbol=symbol;
    el.innerHTML='<i aria-hidden="true">'+(inventory?portraits[name]:moves[symbol])+'</i><span></span>';
    if(id==='swap')el.firstChild.insertAdjacentHTML('afterend','<b aria-hidden="true">'+moves.swap+'</b>');
  }
  el.querySelector('span').textContent=words;
  const badge=el.querySelector('em');
  if(!count)badge?.remove();
  else (badge||el.appendChild(document.createElement('em'))).textContent=count;
};
const captions={hop:'Hop off',jump:'Jump',double:'Double',dash:'Dash',throw:'Throw',
  counter:'Counter',upper:'Uppercut',stab:'Stab',hammer:'Swing',punch:'Punch',
  net:'Fire net',spear:'Throw',bomb:'Throw',medkit:'Deploy',rocket:'Ride',boost:'Boost',
  hook:'Grapple',bubble:'Shield',magnet:'Attract',mine:'Deploy',banana:'Throw'};
label('behind','peek','Peek');
function hud(){
  if(room?.phase!=='run')return;
  const at=now(),current=scene(at);
  if(current.phase!=='run')return;
  const p=current.players.find(q=>q.id===room.meId),left=Math.max(0,Math.ceil((room.end-at)/1000)),wait=Math.ceil((room.start-at)/1000);
  const idleLeft=Math.ceil(((p.activeAt||room.start)+(room.world?.idleLimit||60000)-at)/1000);
  const warn=$('idleWarning');
  warn.hidden=!room.world?.idleLimit||idleLeft>10||p.out||p.departed;
  if(!warn.hidden)setText('idleWarning','Move or act to stay · '+Math.max(0,idleLeft)+'s');
  const riding=p.rocketUntil>at;
  const w=current.world,g=w?.guards?.find(q=>q.target===p.id)||vaultSimulation.closestGuard(w,p),act=vaultMap.act(room.end-at);
  radar($('radar'),current,at,view.yaw);
  effects.run(current,at,view,tell);
  const time=wait>0?'5:00':Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  const rank=1+current.players.filter(q=>!q.departed&&q.score>p.score).length;
  const alert=left<=30&&left>=27,count=left<=10&&left>0;
  const clock=count?left:alert?'30 seconds':time;
  scoreboard(room,room.players.find(q=>q.id===room.meId),clock,count?'count':alert?'alert':act===2?'late':'',rank,view.gentle);
  label('equipped',p.item||'punch',p.item?'Active':'Fists',p.ammo>1?p.ammo:'');
  $('equipped').setAttribute('aria-label',ITEM[p.item]||'Fists');
  $('vacant').hidden=!!p.spare;
  $('swap').hidden=!p.spare;
  $('replace').hidden=riding||!p.spare||!vaultSimulation.nearbyGear(w,p);
  if(p.spare&&!p.robot){
    $('swap').disabled=$('replace').disabled=riding||!!(p.blow||p.charge||p.throwAt||p.rushAt);
    label('swap',p.spare,'Swap',p.spareAmmo>1?p.spareAmmo:'');
    label('replace',p.item,'Replace');
  }
  const home=Math.hypot(p.x,p.z)<2,air=p.y>vaultSimulation.levelAt(p)+.05;
  const rescue=!vaultSimulation.down(p,at)&&vaultSimulation.patient(current,p,at)&&!(p.aided>at-5000);
  const counter=p.counter>at,upper=!p.item&&air&&p.vy>1;
  const drop=w?.drop,nearDrop=drop&&vaultMap.distance(p,vaultMap.drops[drop.i])<2.1;
  const nearGate=vaultMap.passages.some(a=>vaultMap.distance(p,a)<3.4);

  const target=vaultMap.bankTarget(p);
  const yaw=view.yaw+(view.back?Math.PI:0);
  const bearing=Math.atan2(target.x-p.x,p.z-target.z)-yaw;
  const range=Math.ceil(vaultMap.distance(target,p));
  setText('range',home?'Here':range+' m');
  $('compass').classList.toggle('arrived',home);
  $('bearing').style.transform='rotate('+(-yaw)+'rad)';
  $('needle').style.transform='rotate('+bearing+'rad)';
  const prize=vaultMap.jackpot(room.start,at),bar=$('rushBar');
  const seconds=30-Math.floor(Math.max(0,at-room.start)/1000)%30;
  const onPad=vaultMap.launcherAt(p)>=0&&!air&&!p.returnTrip&&!(p.netUntil>at);
  bar.hidden=wait>0||!!p.returnTrip;
  if(!bar.hidden){
    const goal=vaultMap.gardens[prize],taken=w?.claimed!=null;
    bar.firstChild.hidden=taken;
    bar.firstChild.style.transform='rotate('+(Math.atan2(goal.x-p.x,p.z-goal.z)-yaw-Math.PI/2)+'rad)';
    bar.classList.toggle('contested',!taken&&!!w?.contested);
    const label=taken?'Next rush':w?.contested?'Contested':'Gold Rush · 250';
    if(bar.children[1].textContent!==label)bar.children[1].textContent=label;
    if(bar.lastChild.textContent!==seconds+'s')bar.lastChild.textContent=seconds+'s';
  }
  const assembly=p.assembleUntil>at;
  $('app').classList.toggle('assembling',assembly);
  const dock=vaultSimulation.dockFor(w,p,at);
  const site=w?.sites?.find(s=>vaultMap.distance(s,p)<4);
  const power=p.attune&&!w?.sites?vaultMap.kind(room.tricks,p.attune.i):p.aura?.kind;
  $('islandPower').hidden=power==null;
  if(power!=null){
    const spec=vaultMap.powers[power];
    $('islandPower').style.borderColor='#'+spec.color.toString(16);
    setText('islandPower',spec.effect+' · '+(p.attune?Math.min(100,Math.floor((at-p.attune.at)/20))+'%':Math.ceil((p.aura.until-at)/1000)+'s'));
  }

  if(w?.sites&&(p.robot||dock||p.attune||site?.hp)){
    $('islandPower').hidden=false;
    const astral=p.robot?p.robot==='astral':site?.type===1;
    $('islandPower').style.borderColor=p.robot||dock||p.attune?(astral?'#d784ff':'#56ff95'):site.type===2?'#54eaff':'#ff873b';
    setText('islandPower',assembly?'Armor incoming · Protected':p.robot?(astral?'Astral':'Verdant')+' · Pilot '+Math.ceil(p.hp)+' HP':
      dock?'Board · '+Math.ceil((dock.expires-at)/1000)+'s':
      p.attune?'Assembling · '+Math.min(100,Math.floor((at-p.attune.at)/30))+'%':
      w.summoners[3-site.type]?.includes(p.id)?'New summoner needed':'Crystal · '+site.hp+' HP');
  }
  const charging=!!(w?.chargedGear&&p.charge&&!p.crown&&(p.item==='spear'||p.item==='hammer'));
  if(!p.robot){
    const sky=p.y>vaultSimulation.levelAt(p)+.35&&(p.item==='spear'||p.item==='hammer')&&!p.crown;
    const hammerRush=p.item==='hammer'&&w?.impactGear&&!p.crown;
    $('grab').hidden=riding||!rescue&&(!p.item||p.item==='hammer'&&!hammerRush);
    $('grab').dataset.action=rescue?'revive':'grab';
    $('grab').disabled=!rescue&&p.used>at-450;
    const cooldown=Math.ceil(((hammerRush?p.rushReady:p.item==='rocket'?p.rocketReady:0)-at)/1000);
    if(rescue)label('grab','revive','Revive');
    else if(cooldown>0){
      $('grab').disabled=true;
      label('grab',hammerRush?'smash':'rocket',cooldown+'s');
    }
    else if(hammerRush){
      $('grab').disabled=air&&!sky||p.netUntil>at||p.swing>at-vaultSimulation.cool(p);
      if(!p.rushDue)label('grab','smash','Rush');
    }
    else if(!$('grab').hidden&&!p.throwAt){
      const use=p.item==='rocket'&&!w?.rocketRide?'boost':p.item;
      label('grab',use,captions[use]||'Use',p.ammo>1?p.ammo:'');
    }
    if(sky&&!rescue&&!(cooldown>0)){
      label('grab',hammerRush?'smash':'spear',hammerRush?'Dive':'Plunge');
      if(p.netUntil>at)$('grab').disabled=true;
    }
    label('slide','slide','Slide');$('slide').disabled=riding||p.lastSlide>at-1150||air;
    const jump=riding?'hop':air&&!p.double?'double':air&&!p.dashed?'dash':'jump';
    label('jump',jump,onPad?'Launch':captions[jump]);
    $('jump').disabled=!!(p.rushDue||p.rushAt||p.returnTrip);
    const armed=vaultSimulation.WEAPONS[p.item]&&!p.crown;
    $('punch').disabled=riding||!counter&&p.swing>at-vaultSimulation.cool(p);
    $('punch').classList.toggle('ready',counter||p.charge>at-3000&&at-p.charge>=vaultSimulation.chargeTime(p,w)&&!p.crown);
    const winding=!!(p.throwAt||p.rushDue||p.dive);
    if(!charging||winding){
      const strike=p.crown?'throw':counter?'counter':upper?'upper':armed?(p.item==='spear'?'stab':'hammer'):'punch';
      label('punch',strike,captions[strike],armed&&p.item==='hammer'?p.ammo+'/7':'');
    }
    $('punch').classList.toggle('charging',charging&&!winding);
    $('grab').classList.toggle('charging',charging&&winding);
    $('grab').classList.toggle('gust',charging&&winding&&!view.gentle);
    if(!rescue&&p.netUntil>at&&(p.item==='hook'||p.item==='rocket'))$('grab').disabled=true;
    if(p.dive)$('jump').disabled=true;
    if(p.returnTrip||p.dive){$('swap').disabled=$('replace').disabled=true}
    if(winding||p.rushAt||p.returnTrip)$('punch').disabled=$('grab').disabled=$('slide').disabled=true;
    if(charging){
      const percent=Math.min(100,Math.floor((at-p.charge)/100)*10);
      const action=winding?'grab':'punch';
      $(action).style.setProperty('--charge-color',p.item==='hammer'?'#ffbd47':'#57ecff');
      const verb=p.dive?'Dive':p.rushDue?'Rush':p.throwAt?'Throw':'Smash';
      label(action,p.throwAt||p.dive?.kind==='spear'?'spear':p.item==='hammer'?'smash':'stab',percent>=100?verb:percent+'%');
    }
  }
  $('inventory').hidden=!!p.robot;
  if(dock||p.robot){
    $('grab').hidden=false;$('grab').dataset.action='grab';
    const cd=p.robot?Math.ceil(((p.robotReady||0)-at)/1000):0;
    $('grab').disabled=cd>0||!!p.returnTrip;
    label('grab',dock?'board':p.robot==='astral'?'gravity':'quake',dock?'Board':cd>0?cd+'s':p.robot==='astral'?'Gravity':'Quake');
    if(p.robot){
      label('jump',onPad?'jump':air&&!p.double?'double':air&&!p.dashed?'dash':'jump',onPad?'Launch':'Jump');
      $('jump').disabled=!!p.returnTrip;
      $('punch').disabled=!!p.returnTrip||p.swing>at-600;
      $('punch').classList.remove('ready','charging');$('grab').classList.remove('charging','gust');
      $('swap').hidden=true;
      const tech=p.robot==='astral'?'plasma':'thorns';
      const remaining=Math.ceil(((p.techReady||0)-at)/1000);
      $('replace').hidden=false;$('replace').disabled=remaining>0||!!p.returnTrip;
      label('replace',tech,remaining>0?remaining+'s':tech==='plasma'?'Plasma':'Thorns');
      label('slide','hop','Exit');$('slide').disabled=!!p.returnTrip;
      label('punch','punch','Strike');
    }
  }
  // Only what changes the next few seconds. Everything else lives in the rules.
  const field=vaultSimulation.fieldFor(current,p,at);
  const nearbySpring=vaultMap.springs.findIndex(s=>vaultMap.distance(s,p)<3.5);
  const pad=w?.springs?.[nearbySpring];
  setText('hint',wait>0?(desktopControls()&&!locked()?'Click to aim with the mouse · ':desktopControls()&&locked()?'Left click punches · Right click uses items · ':'Drag to look around · ')+wait:
    dock?'Board your robot · '+(desktopControls()?'Press E':'Tap Board'):
    p.robot?(p.robot==='astral'?'Gravity + Plasma':'Quake + Thorns')+' · '+(desktopControls()?'Shift to exit':'Tap Exit'):
    site?.hp?(site.type<2?'Break the crystal to claim this robot':w.summoners[3-site.type].includes(p.id)?'You already summoned here':'Break the crystal to summon a Guardian'):
    pad?.owner===p.id&&at<pad.sealed+vaultSimulation.SPRING_HOLD?(p.hp>=vaultSimulation.maxHP(p)?'Full HP':p.healing?'Healing +30 HP/s':'Pause attacks to heal')+' · Exit in '+Math.ceil((pad.sealed+vaultSimulation.SPRING_HOLD-at)/1000)+'s':
    p.returnTrip?'Returning to the court':
    p.netUntil>at?'Caught · Move inside the net · '+Math.ceil((p.netUntil-at)/1000)+'s':
    p.dive?(p.dive.land?'':'Aim at the ground · Look down for a closer hit'):
    p.throwAt?'Aim · Spear launches automatically':
    p.rushDue?'Aim · Bull rush launches automatically':
    charging?(at-p.charge>=vaultSimulation.CHARGE_MS?'Release to smash':'Hold for a charged strike'):
    riding?'Rocket · '+Math.ceil((p.rocketUntil-at)/1000)+'s · Steer with '+(desktopControls()?'WASD':'the stick'):
    p.pour?'Banking…':
    p.stun>at?(p.pinned>at-2000?'Pinned · '+Math.ceil((p.stun-at)/1000)+'s':''):
    onPad?'Cannon · Tap Launch to fly back to the bank':
    rescue?'Tap Revive to help your teammate':
    counter?'Parried! Tap Counter':
    nearDrop?(at<drop.at+2500?'Supply drop incoming':drop.contested?'Contested · clear the circle':'Hold for '+(w.expedition?150:100)+' gold · '+Math.floor(drop.progress/20)+'%'):
    p.wall?'Wall run · jump to break away':
    nearGate&&!(p.warp>at-3000)?'Slide into the violet ring':
    g?.mode==='wind'&&g.target===p.id&&vaultSimulation.castZone(g,p,.6)?vaultSimulation.casts[g.skill]?.cue||'Dodge!':
    g?.mode==='rest'&&g.side!==p.side&&vaultMap.distance(g,p)<4?'Smash it now!':
    pad?.owner===p.id?(p.healing?'Spring · +30 HP/s':'Spring reserved · Stay out of combat'):
    pad?.owner!=null?'Spring occupied · Move around':
    field?'Healing field · '+Math.ceil((field.until-at)/1000)+'s':
    pad?.until>at?'Spring recharging · '+Math.ceil((pad.until-at)/1000)+'s':
    vaultMap.onSpring(p)&&p.hp<vaultSimulation.maxHP(p)?(p.healing?'Healing · +30 HP/s':'Stay out of combat to heal'):
    p.hp<=.3*vaultSimulation.maxHP(p)?p.item==='medkit'?'Low health! Tap Deploy':'Low health! Find a green + on the radar':
    w?.wanted===p.id?'60 gold bounty on you!':
    p.crown?'Bank the crown':
    vaultSimulation.haul(p)>=200?'Full sack! Bank now for ×1.5':
    vaultSimulation.haul(p)>=100?'Bank now for ×1.25, or push to 200':
    at-room.start<9000?'Follow the gold arrow · claim 250 gold':
    '');
  $('hint').hidden=!$('hint').textContent;
}
function wake(){if(stream.active())stream.send();else if(!flight&&seat)schedule(0)}
function move(x,z){
  const len=Math.max(1,Math.hypot(x,z));
  axisX=x/len;axisZ=z/len;
  const cos=Math.cos(view.yaw),sin=Math.sin(view.yaw);
  input.x=axisX*cos-axisZ*sin;input.z=axisX*sin+axisZ*cos;
  if(room?.phase==='run'){
    const last=path.at(-1),at=Math.max(now(),last.at);
    const changed=input.x!==last.x||input.z!==last.z;
    if(changed)revision++;
    while(path.length>1&&path[1].at<at-1250)path.shift();
    // Bound high-frequency pointer events, preserving the start and stop.
    if(last.at>room.tick&&at-last.at<20&&(last.x||last.z)&&(input.x||input.z)){
      last.x=input.x;last.z=input.z;
    }else if(input.x!==last.x||input.z!==last.z){
      path.push({at,x:input.x,z:input.z});
      if(path.length>48)path.shift();
    }
    if(changed&&stream.active())stream.send();
  }
  $('stick').firstChild.style.transform='translate('+axisX*62+'%,'+axisZ*62+'%)';
}
let steering;
function reset(){drag=null;held=0;aims.clear();peek(false);steering=undefined;stick.style.translate='';keys.clear();move(0,0)}
// Keep camera, stick and action touches independent, even across control boundaries.
const look=$('look'),stick=$('stick'),aims=new Map();
const locked=()=>document.pointerLockElement===look;
function turn(dx,dy,scale){
  view.yaw+=dx*scale;
  view.pitch=Math.max(-1.12,Math.min(.68,view.pitch-dy*scale*.72));
  if(axisX||axisZ)move(axisX,axisZ);
}
const swipe=()=>Math.PI/Math.max(300,innerWidth*.53)*options.look/100;
// The thumb on a button can keep aiming, so nobody lets go to turn.
function aimable(el){
  el.addEventListener('pointerdown',e=>{if(e.button!==0)return;el.setPointerCapture(e.pointerId);aims.set(e.pointerId,{x:e.clientX,y:e.clientY,on:false})});
  el.addEventListener('pointermove',e=>{
    const a=aims.get(e.pointerId);if(!a)return;
    // Ignore the wobble of a plain tap.
    if(!a.on&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<9)return;
    if(a.on)turn(e.clientX-a.x,e.clientY-a.y,swipe());
    a.on=true;a.x=e.clientX;a.y=e.clientY;
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>aims.delete(e.pointerId));
}
let still=null;
look.onpointerdown=e=>{
  if(e.button!==0||locked())return;
  // The stick comes to the left thumb, wherever it lands.
  if(e.pointerType==='touch'&&steering===undefined&&room?.phase==='run'&&!stick.hidden&&e.clientX<innerWidth*.4&&e.clientY>innerHeight*.38){
    const b=stick.getBoundingClientRect(),r=b.width/2,x=Math.max(r+4,e.clientX),y=Math.min(innerHeight-r-4,e.clientY);
    stick.style.translate=(x-b.left-r)+'px '+(y-b.top-r)+'px';
    steering=e.pointerId;look.setPointerCapture(steering);steer(e);wake();return;
  }
  if(drag)return;
  still=e.pointerType==='mouse'?{x:e.clientX,y:e.clientY}:null;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  look.setPointerCapture(e.pointerId);
};
look.onpointermove=e=>{
  if(e.pointerId===steering)return steer(e);
  if(e.pointerId!==drag?.id)return;
  if(still&&Math.hypot(e.clientX-still.x,e.clientY-still.y)>6)still=null;
  turn(e.clientX-drag.x,e.clientY-drag.y,swipe());
  drag.x=e.clientX;drag.y=e.clientY;
};
look.onpointerup=look.onpointercancel=look.onlostpointercapture=e=>{
  if(e.pointerId===steering)return letGo(e);
  if(e.pointerId!==drag?.id)return;
  drag=null;
  // A plain click hands the mouse to the game. Esc gives it back.
  if(e.type==='pointerup'&&still&&room?.phase==='run'&&innerHeight<innerWidth)try{look.requestPointerLock()?.catch?.(()=>{})}catch{}
  still=null;
};
// Mouse play: move to aim, left button to punch, right button for the item.
look.addEventListener('mousedown',e=>{if(!locked())return;e.preventDefault();if(e.button===0)pull();if(e.button===2)use('grab')});
addEventListener('mouseup',e=>{if(locked()&&e.button===0)release()});
addEventListener('mousemove',e=>{
  if(!locked())return;
  if(room?.phase!=='run'||document.querySelector('dialog[open]'))return document.exitPointerLock();
  const far=n=>Math.max(-160,Math.min(160,n));
  turn(far(e.movementX),far(e.movementY),.0026*options.look/100);
});
document.addEventListener('pointerlockchange',()=>{$('app').classList.toggle('mouse',locked());if(!locked())reset()});
function steer(e){
  const b=stick.getBoundingClientRect();
  move((e.clientX-b.left-b.width/2)/(b.width*.32),(e.clientY-b.top-b.height/2)/(b.height*.32));
}
stick.onpointerdown=e=>{
  if(steering!==undefined)return;
  steering=e.pointerId;stick.setPointerCapture(steering);steer(e);wake();
};
stick.onpointermove=e=>{if(e.pointerId===steering)steer(e)};
function letGo(e){
  if(e.pointerId!==steering)return;
  steering=undefined;stick.style.translate='';move(0,0);wake();
}
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=letGo;
function use(op){
  if(own()?.assembleUntil>now())return;
  const button=$({charge:'punch',smash:'punch'}[op]||op);
  if(room?.phase!=='run'||innerHeight>=innerWidth||own().out||now()<room.start||button.hidden||button.disabled&&op!=='smash')return;
  if(actions.length>=16)return tell('Waiting for the connection…');
  if(op==='grab'&&button.dataset.action==='revive')op='revive';
  input.op=op;input.seq=++seq;
  actions.push({op,seq,at:now(),face:heading(),...(op==='grab'&&{pitch:view.pitch})});
  if(op==='jump')effects.play.jump();if(op==='slide')effects.play.slide();
  wake();
}
// Tap to punch. Hold for a moment, then let go to smash.
let held=0;
function pull(){
  if(held||$('punch').disabled)return;
  if(own()?.robot||room?.world?.impactGear&&own()?.item==='hammer')return use('punch');
  held=Date.now();use('charge');
}
function release(){if(!held)return;const heavy=Date.now()-held>=470;held=0;use(heavy?'smash':'punch')}
$('punch').onpointerdown=e=>{if(e.button===0){e.preventDefault();$('punch').setPointerCapture(e.pointerId);pull()}};
$('punch').onpointerup=$('punch').onpointercancel=release;
$('punch').onclick=e=>{if(e.detail===0&&!held)use('punch')};
function peek(on){
  view.back=on;
  $('behind').classList.toggle('ready',on);
  $('behind').lastChild.textContent=on?'Rear':'Peek';
}
$('behind').onpointerdown=e=>{e.preventDefault();$('behind').setPointerCapture(e.pointerId);peek(true)};
$('behind').onpointerup=$('behind').onpointercancel=$('behind').onlostpointercapture=()=>peek(false);
$('behind').oncontextmenu=e=>e.preventDefault();
for(const id of ['punch','jump','grab','slide','swap','replace'])aimable($(id));
for(const op of ['jump','grab','slide','swap','replace']){
  // A secondary touch often never generates a click while the stick is held.
  $(op).onpointerdown=e=>{if(e.button===0){e.preventDefault();use(op)}};
  $(op).onclick=e=>{if(e.detail===0)use(op)}; // keyboard and assistive activation
}
function keyboard(e){
  if(room?.phase!=='run'||innerHeight>=innerWidth||document.querySelector('dialog[open]'))return;
  if(e.type==='keydown'&&(e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable],[aria-modal=true]')))return;
  // Keyboard layouts and input methods can report a translated letter or "Process".
  const key=/^Key[A-Z]$/.test(e.code)?e.code[3].toLowerCase():e.key.toLowerCase();
  const op={' ':'jump',e:'grab',x:'swap',z:'swap',r:'replace',shift:'slide',c:'slide'}[key];
  if(key==='f'){e.preventDefault();if(!e.repeat)e.type==='keydown'?pull():release();return}
  if(key==='q'){peek(e.type==='keydown');return}
  if(key==='v'&&e.type==='keydown'&&!e.repeat&&!own().out){$('cameraMode').click();return}
  if(op){e.preventDefault();if(e.type==='keydown'&&!e.repeat)use(op);return}
  if(!['a','s','d','w','arrowleft','arrowright','arrowup','arrowdown'].includes(key))return;
  e.preventDefault();
  // A key held across match start or a focus reset first arrives as a repeat.
  if(e.type==='keydown'){
    if(keys.has(key))return;
    keys.add(key);
  }else if(!keys.delete(key))return;
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  move(down('d','arrowright')-down('a','arrowleft'),down('s','arrowdown')-down('w','arrowup'));wake();
}
addEventListener('keydown',keyboard);addEventListener('keyup',keyboard);addEventListener('blur',reset);
// Two thumbs, a trackpad or fast taps must never zoom, highlight or open a
// menu. Browser zoom from the keyboard still works.
{
  const block=e=>{if(e.cancelable)e.preventDefault()},firm={passive:false,capture:true};
  const typing=e=>e.target.closest?.('input,textarea,[contenteditable]');
  for(const type of ['gesturestart','gesturechange','gestureend'])document.addEventListener(type,block,firm);
  document.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)block(e)},firm);
  document.addEventListener('touchmove',e=>{if(e.touches.length>1)block(e)},firm);
  for(const type of ['selectstart','dragstart','contextmenu'])document.addEventListener(type,e=>{if(!typing(e))block(e)},firm);
  for(const id of ['look','stick','moves','inventory'])if($(id))$(id).addEventListener('touchstart',e=>{block(e)},firm);
}
addEventListener('resize',()=>{if(innerHeight>=innerWidth)reset()});
const drawer=$('drawer');
$('partyProfiles').onclick=()=>{
  if(!room)return;
  $('botTools').hidden=true;
  $('roster').dataset.phase=room.phase;
  roster(room.players.filter(q=>!q.departed),false);
  $('roster').showModal();
};
$('menu').onclick=()=>{
  reset();
  if(locked())document.exitPointerLock();
  $('partyProfiles').hidden=!room||room.phase==='lobby';
  drawer.showModal();
};
// Close before opening a second dialog so focus returns to the game menu.
drawer.addEventListener('click',e=>{
  if(e.target.closest('button')||e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left)drawer.close();
},true);
$('help').onclick=()=>{reset();openGuide(view.gentle,desktopControls())};
$('leave').onclick=()=>ask('Leave Vault Rush?',practice?'This practice run will end.':room?.phase==='run'?'Your seat and any gold in your sack will be lost.':'You can come back with the room code.','Leave',()=>action('leave'));
const store=()=>{try{localStorage.setItem(pref('vr-options'),JSON.stringify(options))}catch{}};
$('settings').onclick=()=>{
  reset();
  const prefs=window.GameAudio?.prefs?.()||{sfx:true,music:true};
  $('optMonitor').checked=options.monitor;
  $('optMotion').checked=!options.gentle;$('optBuzz').checked=options.buzz;$('optLook').value=options.look;$('optGraphics').value=options.graphics;$('optMap').value=hd?'hd':'classic';
  $('optSound').checked=prefs.sfx;$('optMusic').checked=prefs.music;$('options').showModal();
};
$('optGlass').onchange=e=>{setGlass(e.target.value);store()};
$('optMonitor').onchange=e=>{options.monitor=e.target.checked;store();monitor()};
function monitor(){
  const el=$('performance');
  const show=room?.phase==='run'&&options.monitor;
  if(!show){if(!el.hidden)el.hidden=true;return}
  const {quality,rtt,server}=stream.status();
  el.hidden=false;
  const fps=$('sky').dataset.fps;
  setText('perfFps',(fps||'–')+' FPS');
  setText('perfPing',rtt==null?'– ms':rtt+' ms');
  setText('perfServer',server||'');
  setText('perfQuality',quality);
  el.dataset.signal=quality==='Good'?'good':quality==='Fair'||quality==='Measuring'?'fair':'poor';
}
$('optMotion').onchange=e=>{options.gentle=view.gentle=!e.target.checked;store()};
$('optBuzz').onchange=e=>{options.buzz=e.target.checked;store()};
$('optLook').oninput=e=>{options.look=Number(e.target.value);store()};
$('optGraphics').onchange=e=>{options.graphics=view.graphics=e.target.value;store()};
// Each look is built once, so switching reloads the page. A seat in a room is kept.
function switchMap(to){options.map=to;store();const url=new URL(location.href);url.searchParams.delete('map');location.href===url.href?location.reload():location.replace(url)}
$('optMap').onchange=e=>switchMap(e.target.value);$('optMap').disabled=!able;
function mapButton(){
  const b=$('mapLook');if(!b)return;
  b.hidden=!able;setText('mapLook',hd?'Map · HD'+(mapReady?' ⇄':' loading…'):'Map · Classic ⇄');b.onclick=()=>switchMap(hd?'classic':'hd');
}
if(hd)whenLoaded(({ok})=>{mapReady=ok;if(ok)mapButton();else{tell('HD map could not load. Using Classic.');setTimeout(()=>switchMap('classic'),1200)}});
$('optSound').onchange=e=>window.GameAudio?.setSfx(e.target.checked);
$('optMusic').onchange=e=>window.GameAudio?.setMusic(e.target.checked);
addEventListener('pointerdown',effects.wake,{passive:true});addEventListener('keydown',effects.wake);
$('app').rotationLook=()=>own()||preview;
function setupVoice(){
  const send=data=>api('voice',data);
  async function refresh(id,retries=0){
    try{
      const data=await send({op:'sync',session:id});
      if(active!==id)return;
      voice.sync({...data,canTalk:true,remainingMs:Infinity,receivedAt:Date.now()});
      if(active===id)voiceTimer=setTimeout(()=>refresh(id),2300);
    }catch(error){
      if(active!==id)return;
      if(retries<2&&(!error.status||error.status>=500||error.status===429)){
        voiceTimer=setTimeout(()=>refresh(id,retries+1),700*(retries+1));
        return;
      }
      voice.leave();
      tell('Voice disconnected. Tap the microphone to rejoin.');
    }
  }
  voice=window.trainCall($('voice'),async data=>{
    const res=await send(data);
    if(data.op==='join'){active=data.session;voiceTimer=setTimeout(()=>refresh(active),100)}
    return res;
  },tell,false,{paint(button,joining,mic,id){
    if(!id&&!joining){active=null;clearTimeout(voiceTimer)}
    const state=joining?'joining':mic===undefined?'off':mic?'live':'muted';
    if(button.dataset.state===state)return;
    const label={joining:'Joining voice',off:'Join voice',live:'Mute microphone',muted:'Unmute microphone'};
    button.classList.remove('speaking');
    function paintIcon(el,key,title){
      el.dataset.state=key;el.title=title;el.setAttribute('aria-label',title);
      el.innerHTML=voiceIcons[key];
    }
    paintIcon(button,state,label[state]);
    paintIcon(button.nextElementSibling,'leave','Leave voice');
  }});
}
const micBars=new Float32Array(7);
function updateMicMeter(){
  if(!room||!voice)return;
  const mic=$('voice').firstElementChild;
  if(mic?.dataset.state==='live'){
    const level=voice.level?.(null,true,performance.now(),micBars)||0;
    mic.classList.toggle('speaking',level>0);
  }
}
addEventListener('platform-account-change',render);
function init(){
  if(!window.Platform||!window.trainCall)return setTimeout(init,60);
  if(!practice)setupVoice();
  render();
  if(practice){view.unarmed=practice.unarmed}
  else if(seat&&code&&code!==seat.code)seat=null;
  if(seat)poll();
  else if(!practice&&code)Platform.joinAccepted((room,locked,nick)=>action('join',{code:room,name:nick}));
  else if(!seat)render();
  setInterval(monitor,500);setInterval(hud,50);setInterval(updateMicMeter,180);
  // Paint the entry controls and court before allocating the WebGL scene.
  requestAnimationFrame(()=>setTimeout(()=>{
    try{world($('sky'),$('labels'),()=>{const at=now();return {room:scene(at),preview,now:at,view,confirmed:room?.tick,peer:stream.active()&&peers.sample(performance.now())}},effects.feel,false,hd)}
    catch(e){console.error(e);tell('Enable WebGL to play Vault Rush.')}
  },0));
}
init();
