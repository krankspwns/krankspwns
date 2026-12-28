import {knockout,clearArcade} from './arcade.js';
// Everything the player feels but does not steer: sounds, warnings, banners
// and the sack. It only reads the match; rules stay in the simulation.
import {play,score,air,wake} from './sound.js';
const {act,TRICKS,distance,shrines,wind,gardenAt,kind}=vaultMap;
const {haul,down,DOWN,HP,POUR}=vaultSimulation;
const $=id=>document.getElementById(id);
export const ITEM={net:'Net launcher',bubble:'Bubble shield',banana:'Banana',magnet:'Magnet',hook:'Grappling hook',medkit:'Medkit',rocket:'Rocket',spear:'Spear',hammer:'War hammer',bomb:'Bombs'};
const line='fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
export const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true" '+line+'>'+({
  net:'<path fill="#117787" stroke="#ffe194" stroke-width="1.4" d="M2 5Q12 1 22 5L19 18Q12 23 5 18Z"/><path stroke="#bcffff" stroke-width="1.3" d="M3 8l11 11M7 4l13 12M14 4l7 7M21 8 10 19M17 4 4 16M10 4l-7 7"/><path stroke="#ffcb55" d="M2 5h.2M22 5h-.2M5 18h.2M19 18h-.2"/>',
  block:'<path d="M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z"/><path d="m7.5 11 3 3 6-6"/>',
  jump:'<path d="M12 19V6M6 11l6-6 6 6"/>',dash:'<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>',
  slide:'<circle cx="8" cy="6" r="2"/><path d="M9.500 10l4 3.500 6 .500M9.500 10l-3 5 7 3M3 20h17"/>',
  spear:'<path d="M4 20 15 9M13 7l7-3-3 7-3-1zM6 21l-3-3"/>',hammer:'<path d="M5 21 14 9M10 5l9 6 2-3-9-6z"/>',
  bomb:'<circle cx="11" cy="14" r="6.500"/><path d="M15 9l2-2M17 7c0-2 2-3 3-2"/>',medkit:'<path d="M4 8h16v11H4zM9 8V5h6v3M12 11v5M9.500 13.500h5"/>',
  rocket:'<path d="M12 3c3 2 4 6 4 9l-2 4h-4l-2-4c0-3 1-7 4-9zM8 12l-3 4h4M16 12l3 4h-4M12 17v4"/>',
  punch:'<path d="M5 11V8.500a1.700 1.700 0 0 1 3.400 0V7a1.700 1.700 0 0 1 3.400 0 1.700 1.700 0 0 1 3.400.500 1.600 1.600 0 0 1 3.300.600V13c0 4-2.500 6.500-6.500 6.500S5 17 5 13.500zM8.400 8.500V11M11.800 7.500V11M15.200 8V11"/>',
  throw:'<path d="M4 17 3 8l5 4 4-7 4 7 5-4-1 9z"/>',
  bubble:'<circle cx="12" cy="12" r="8.500"/><path d="M8 9.500A5 5 0 0 1 11 7"/>',
  banana:'<path d="M5 6c1 8 6 12 14 11-2 3-6 4-9 3C5 18 3 12 5 6zM5 6 4 4"/>',
  magnet:'<path d="M5 4v8a7 7 0 0 0 14 0V4h-4v8a3 3 0 0 1-6 0V4zM5 8h4M15 8h4"/>',
  hook:'<path d="M12 3v9M12 12c-5 0-7 3-7 7M12 12c5 0 7 3 7 7M12 12v8M5 19l-2-2M5 19l2-2M19 19l-2-2M19 19l2-2"/>',
  hand:'<path d="M7 12V6.500a1.500 1.500 0 0 1 3 0V11 4.500a1.500 1.500 0 0 1 3 0V11 6a1.500 1.500 0 0 1 3 0v8c0 4-2 6-5 6s-4-1.500-7-6c-1-2 1-3 3-2z"/>',
  coins:'<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.700 3 3 7 3s7-1.300 7-3V7M5 12v5c0 1.700 3 3 7 3s7-1.300 7-3v-5"/>',
  back:'<path d="M4 9h11a5 5 0 0 1 0 10h-4M4 9l4-4M4 9l4 4"/>'
}[name]||'')+'</svg>';
const TITLES=[['Sneak in','Fill your sack. Bank it before someone takes it.'],['The vault wakes','Two Guardians hunt nearby runners.'],['Final minute','Bank for a multiplier or hunt rivals for +200 gold.']];
export function hud(settings){
  const seen=new Map();let current=-2,ticked=0,banner,lastStep=0,lastJingle=0,poured=0,mineHit=0,since=0;
  const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value};
  const buzz=pattern=>{if(!settings.gentle&&settings.buzz!==false)try{navigator.vibrate?.(pattern)}catch{}};
  function announce(title,sub,tone=''){
    const el=$('banner');clearTimeout(banner);
    el.innerHTML='<b></b><span></span>';el.firstChild.textContent=title;el.lastChild.textContent=sub||'';
    el.dataset.tone=tone;el.hidden=false;el.classList.remove('in');void el.offsetWidth;el.classList.add('in');
    banner=setTimeout(()=>el.hidden=true,3100);
  }
  // A hit marker and the damage dealt, right where the player is looking.
  function pop(amount,ko){
    const el=$('marker');el.classList.remove('in');void el.offsetWidth;el.dataset.ko=ko?1:0;el.lastChild.textContent=amount?Math.round(amount):'';el.classList.add('in');
  }
  // Where a sound sits, relative to the way the player is looking.
  function place(me,p,yaw,range=15){
    const d=distance(me,p);if(d>range)return {gain:0,pan:0};
    const a=Math.atan2(p.x-me.x,-(p.z-me.z))-yaw;
    return {gain:Math.pow(1-d/range,1.6),pan:Math.max(-1,Math.min(1,Math.sin(a)*Math.min(1,d/2.5))),behind:Math.cos(a)<-.2,angle:a,d};
  }
  function run(r,now,view,tell){
    const me=r.players.find(p=>p.id===r.meId);
    if(!me)return;
    const left=r.end-now,phase=now<r.start?-1:act(left),yaw=view.yaw+(view.back?Math.PI:0);
    if(phase!==current){
      if(phase>=0){announce(...TITLES[phase],['','gold','red'][phase]);if(phase===1)play.roar();if(phase===2)play.horn()}
      current=phase;
    }
    score(phase);
    const secs=Math.ceil(left/1000);
    if(secs!==ticked){
      const near=secs<=30&&secs>=27,final=secs<=10&&secs>0;
      if(final&&!me.out)play.tick();
      if(near&&ticked>30)play.horn();
      ticked=secs;
    }
    const fresh=(p,key,limit=500)=>{
      const id=p.id+key,stamp=p[key]||0,old=seen.get(id);
      if(old===undefined){seen.set(id,stamp);return false}
      if(stamp<=old)return false;
      seen.set(id,stamp);return now-stamp<limit;
    };
    if(fresh({id:me.id,dropAt:r.world?.drop?.at},'dropAt',1800)&&!me.out){
      play.horn();announce('Supply drop','Hold the gold circle for 100 gold','gold');
    }
    let threat=null;
    for(const p of r.players){
      if(p.departed)continue;
      const own=p===me,at=own?undefined:place(me,p,yaw);
      const eliminated=fresh(p,'ko',900);
      if(eliminated)knockout(r,p,me,settings.gentle);
      if(at&&!at.gain&&!p.crown){for(const k of ['pick','hit','swing','dash','bounce','slip'])seen.set(p.id+k,Math.max(seen.get(p.id+k)||0,p[k]||0));continue}
      if(fresh(p,'pick')&&own){play.coin(p.chain||0)}
      if(fresh(p,'jackpot',900)&&own){play.crown();tell('You have the crown! Bank it.')}
      if(fresh(p,'swing'))play[p.crown===0&&r.world?.toss.some(t=>t.by===p.id)?'throw':'swing'](at);
      if(own&&fresh(p,'landed')){
        play.hit(undefined,p.heavy===p.swing||p.item==='hammer');buzz(p.heavy===p.swing?[35,20,35]:22);
        const q=r.players.find(q=>q.id===p.struck);pop(p.guardHit===p.landed||p.chestHit===p.landed?p.dealt:q&&q.hit>now-400?q.taken:0,q?.hp===0);
      }
      if(own){
        if(fresh(p,'parry')){play.item();buzz(24)}
        if(fresh(p,'repelled'))tell('Blocked!');
        if(fresh(p,'finish'))tell('3-hit finisher!');
        if(fresh(p,'warp')){play.dash();tell('Secret passage')}
        if(fresh(p,'cache')){play.crown();tell('+100 gold · speed boost')}
        if(fresh(p,'bounty')){play.crown();tell('Bounty · +60 gold')}
        if(fresh(p,'smashed'))tell('Crate smashed · +15 gold');
        if(fresh(p,'revived')){play.heal();tell('A teammate revived you')}
        if(fresh(p,'aided'))tell('Teammate revived');
      }
      if(own&&fresh(p,'opened')){
        play.crown();
        if(p.chestBonus)tell('+'+p.chestBonus+' in your bag · Grab the gems!');
      }
      if(own&&fresh(p,'healing'))play.heal();
      if(own&&fresh(p,'used')){
        const cue={magnet:'Magnet · 7s',banana:'Banana thrown · 40s trap',medkit:'Deploying healing field · 10s'};
        if(cue[p.usedKind])tell(cue[p.usedKind]);
      }else if(own&&fresh(p,'broke')&&p.broke!==p.used)tell('It broke');
      if(fresh(p,'netHit')&&own){play.item();buzz(25)}
      if(fresh(p,'usedNet'))play.dash(at);
      if(fresh(p,'launch'))play.dash(at);
      if(fresh(p,'hit',700)){
        if(own){
          play.hurt();buzz([70,40,90]);
          mineHit=now;$('blow').style.transform='rotate('+(((p.from||0)*-1+Math.PI)-yaw)+'rad)';
          tell(p.by==='guard'?'The Guardian got you!':p.by==='vent'?'Burned! Jump over the vents.':p.by==='ember'?'Hot tile! Move when they glow.':'Hit by '+(r.players.find(q=>q.id===p.by)?.name||'a rival')+'!');
        }else play.hit(at);
      }
      if(eliminated){play.ko(at);if(p.lost)play.spill();if(own){buzz([140,60,140]);announce('Knocked out',p.lost?'You dropped '+p.lost+' gold':'Your banked gold is safe','red')}}
      if(fresh(p,'slip',700)){play.slip(at);if(own){tell('Slipped on a banana!');buzz(60)}}
      if(fresh(p,'bounce'))play.bounce(at);
      if(fresh(p,'dash'))play.dash(at);
      if(own){
        if(fresh(p,'koed',900)){play.crown();const foe=r.players.filter(q=>q.by===p.id&&q.ko>0).sort((a,b)=>b.ko-a.ko)[0];announce('KO · +'+vaultSimulation.KO_GOLD+' gold',foe?.lost?foe.name+' dropped '+foe.lost+' gold':'','gold')}
        if(fresh(p,'up',700)&&p.revived!==p.up)tell('Back up! Safe for a moment.');
        if(fresh(p,'banked',900)){play.bank();buzz([20,30,20]);$('gain').textContent='+'+p.gain;$('gain').classList.remove('in');void $('gain').offsetWidth;$('gain').classList.add('in')}
        if(fresh(p,'got',800)&&p.item&&p.got!==p.smashed){play.item();if(p.spare)tell(ITEM[p.item]+' equipped · '+ITEM[p.spare]+' in reserve');else tell(ITEM[p.item]+' · '+({net:'Catches friends and rivals for 3s',spear:'Throw · Aim for 1s before launch',hammer:'7 hits · Hold Swing for 1s then release',bomb:'Aim and throw',hook:'Aim and grapple',medkit:'Deploy a 10s healing field',rocket:r.world?.rocketRide?'Ride for 4s · Jump to hop off':'Leap up and forward'}[p.item]||'Tap Use'))}
        if(fresh(p,'popped',800)){play.item();buzz([28,35,55])}
        else if(fresh(p,'shieldHit',500)&&p.shield>now){play.item();buzz(18)}
        const boost=p.boost||0;if(boost>(seen.get('boost')||0)+400){seen.set('boost',boost);if(boost>now)play.boost()}
        if(fresh(p,'charge'))play.charge();
      }else if(!p.out&&!down(p,now)){
        // Footsteps and a jingling sack give away someone behind you.
        const speed=Math.hypot(p.dx||0,p.dz||0),key='step'+p.id;
        if(speed>1&&p.y-vaultMap.floor(p)<.05&&now-(seen.get(key)||0)>330){seen.set(key,now);play.step(at,haul(p)>=100);if(haul(p)>=60&&now-lastJingle>260){lastJingle=now;play.jingle(at,.022)}}
        const foe=!(r.team&&p.side===me.side);
        if(foe&&at.d<5.2&&Math.cos(at.angle)<.1&&(!threat||at.d<threat.d))threat=at;
      }
    }
    for(const b of r.world?.blasts||[]){const key='b'+b.at+Math.round(b.x);if(!seen.has(key)&&now-b.at<500){seen.set(key,1);play.boom(place(me,b,yaw,24))}}
    // Vault and Guardian
    const guards=r.world?.guards||[];
    for(const [i,g] of guards.entries()){
      const at=place(me,g,yaw,20),foot=Math.floor(g.steps*2.1/Math.PI);
      if(foot!==seen.get('foot'+i)){seen.set('foot'+i,foot);if(at.gain)play.stomp(at)}
      if((g.mode==='wind'?g.at:0)>(seen.get('wind'+i)||0)){seen.set('wind'+i,g.at);if(at.gain)play.windup(at,g.skill,(g.until-now)/1000)}
      if((g.slam||0)>(seen.get('slam'+i)||0)){seen.set('slam'+i,g.slam);if(at.gain){play.slam(at,g.skill);if(at.d<7)buzz(90)}}
      if((g.hit||0)>(seen.get('ghit'+i)||0)){seen.set('ghit'+i,g.hit);play.hit(at,true)}
      if((g.mode==='daze'||g.mode==='dead')&&seen.get('fall'+i)!==g.at){
        seen.set('fall'+i,g.at);
        if(now-g.at<1200){
          play.crown();
          announce((i?'Obsidian':'Golden')+(g.lives?' down!':' defeated!'),g.lives?'300 gold in gems · '+g.lives+(g.lives===1?' life left':' lives left'):'450 gold in gems · Final drop','gold');
        }
      }
    }
    let hunter=guards.findIndex(g=>g.target===me.id);
    if(hunter<0)hunter=guards.findIndex(g=>g.hp>0&&g.by===me.id&&g.hit>now-3000);
    $('hunted').hidden=me.out||hunter<0;
    if(hunter>=0){
      const g=guards[hunter],danger=g.mode==='wind';
      $('hunted').classList.toggle('obsidian',hunter===1&&!danger);
      const name=hunter?'Obsidian':'Golden';
      text('bossHealth',(g.lives??3)+' ♥ · '+g.hp+'/'+vaultSimulation.GUARD_HP);
      $('bossMeter').style.setProperty('--hp',100*g.hp/vaultSimulation.GUARD_HP+'%');
      text('pursuit',danger&&g.target===me.id?vaultSimulation.casts[g.skill]?.cue||'Dodge!':name+(g.target===me.id?' hunts you':''));
    }
    // Edges of the screen: a rival close behind, and the last blow taken.
    $('threat').style.opacity=threat&&!me.out?Math.min(.95,1.25-threat.d/5.2):0;
    if(threat)$('threat').style.setProperty('--x',50+46*Math.sin(threat.angle)+'%');
    $('blow').style.opacity=Math.max(0,1-(now-mineHit)/900);
    $('app').classList.toggle('struck',now-mineHit<260);
    const flat=down(me,now)?(now-me.ko)/DOWN:-1;
    $('veil').style.opacity=flat<0?0:Math.min(1,flat*9,(1-flat)*5);
    $('magnetFx').hidden=$('magnetStatus').hidden=!(me.magnet>now)||me.out;
    if(me.magnet>now)$('magnetFx').classList.toggle('still',settings.gentle);
    if(me.magnet>now)text('magnetTime',Math.ceil((me.magnet-now)/1000)+'s');
    const protectedNow=me.shield>now&&!me.out;
    const absorbed=!protectedNow&&me.popped>now-750&&!me.out;
    $('shieldFx').hidden=$('shieldStatus').hidden=!protectedNow&&!absorbed;
    if(protectedNow||absorbed){
      $('shieldFx').classList.toggle('absorbed',absorbed);
      text('shieldTime',absorbed?'Burst!':(me.shieldHits===2?'2 hits':'1 hit')+' · '+Math.ceil((me.shield-now)/1000)+'s');
    }
    const hp=flat>=0?0:me.hp??HP;
    $('health').classList.toggle('healing',!!me.healing);$('health').hidden=me.out;$('health').style.setProperty('--fill',hp/HP*100+'%');$('health').dataset.low=hp<=30?1:0;
    $('health').dataset.down=flat>=0?1:0;
    text('healthText',flat>=0?'Up in '+Math.ceil((1-flat)*DOWN/1000):String(Math.ceil(hp)));
    air(Math.min(1,Math.hypot(me.dx||0,me.dz||0)/14+(kind(r.tricks,gardenAt(me))===1&&gardenAt(me)>=0&&wind(left)?.5:0)));
    // Sack and banking
    const total=haul(me),bonus=total>=200?'×1.5':total>=100?'×1.25':'';
    $('sack').hidden=me.out||!total;
    $('sack').style.setProperty('--fill',Math.min(100,total/2.6)+'%');
    $('sack').dataset.tier=total>=200?2:total>=100?1:0;
    text('sackText',total+(bonus?' '+bonus:''));
    const pour=me.pour?Math.min(1,(me.fill||0)/POUR):0;
    $('pour').hidden=!pour;$('pour').style.setProperty('--turn',pour*360+'deg');
    if(pour&&now-poured>95){poured=now;play.pour(Math.floor(pour*14))}
  }
  function reset(){clearArcade();seen.clear();current=-2;mineHit=0;score(-1);air(0);for(const id of ['hunted','sack','health','pour','banner'])$(id).hidden=true;for(const id of ['threat','blow','veil'])$(id).style.opacity=0;$('app').classList.remove('struck')}
  return {run,reset,announce,wake,play,
    feel:{step:()=>play.step(undefined,false),land:()=>play.land()}};
}
