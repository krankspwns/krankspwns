import {portraits} from './action-icons.js';

// Topic, icon, short takeaway, instructions, tip, animation.
function chapters(pc){
  const key=k=>pc?' ('+k+')':'';
  return [
    [
      ['Bank gold','coin','Most gold in 5 minutes wins','Run over gems to fill your sack. Stand on the central vault to bank it. In teams, your scores add up.','Bank 100 for 125 gold or 200 for 300. A heavy sack slows you down. At time up, unbanked loot counts without the bonus.','collect'],
      ['Move','slide','Run, slide and aim',pc?'Use WASD to move. Click the game to aim with the mouse. Esc releases it. Hold Q to peek behind you.':'Push the left stick to move. Drag the right side to aim, even while holding a button. Hold Peek to look behind you.','Keep moving to sprint. Slide'+key('Shift')+' to trip a rival, then jump to keep your speed. Change your camera in the menu'+key('V')+'.','dash'],
      ['Jump','jump','Double jump into an air dash','Tap Jump'+key('Space')+' once to leap, again in the air to jump higher and a third time to dash forward.','Jump along a wall to run across it. Mushrooms launch you up. Their positions change every match.','leap'],
      ['Combat','punch','Each rival KO banks 150 gold',pc?'Left click or press F to punch. Every third hit in a combo is stronger. Hold and release to smash.':'Tap Punch to attack. Every third hit in a combo is stronger. Hold and release to smash.','Punch barehanded as you rise for an uppercut. Smash a crate from a step away for 15 extra gold. With a crown, Punch throws it.','hit'],
      ['Inventory','swap','Carry two items','Walk to a crate to pick up random gear. '+(pc?'Right click or press E to use it.':'Tap the item action to use it.')+' Swap'+key('X')+' equips your reserve.','At a third crate, Replace'+key('R')+' trades the active item. When it runs out, your reserve equips automatically. See Items for every ability.','spin'],
      ['Recovery','revive','Get back into the fight','You start with 100 HP. After 5 seconds without taking damage, you heal. A KO costs both items, your crown and a third of your sack. Banked gold stays safe.','You get back up automatically. Stand near a fallen teammate and tap Revive'+key('E')+' to help them up sooner. Voice fades with distance.','heal']
    ],
    [
      ['Hammer','hammer','Rush • 40 damage','Swing to sweep. Tap Rush on the ground, aim for 1s, then charge and slam on impact or at the end.','The 4 m slam stuns for 1s. Rush has a 2s cooldown. Seven uses. A multi-hit slam costs one.'],
      ['Spear','spear','Throw • 50 damage per rival','Stab up close or tap Throw and aim for 1s. A clear shot can cross the map, piercing and carrying rivals until it hits the rim, a Guardian or a chest.','A throw spends the spear. Line up rivals with a wall to restart the 2s stun on impact. You can land seven melee hits before it breaks.'],
      ['Bomb','bomb','Throw • 50 damage','A direct hit explodes immediately. Miss and the bomb bounces once, then bursts on the next impact.','Two throws. Aim ahead of moving targets to catch them within the 4.2 m blast.'],
      ['Net','net','Fire net • 3s trap','Fire across a group to trap everyone caught, including teammates. Players can still move and attack within the mesh.','Double jumps and air dashes cannot escape. Grapples and rockets work again when the net dissolves.'],
      ['Mine','mine','Deploy • 50 damage','Plant a landmine 5 m ahead. It arms 0.6s after landing and lasts up to 40s. A rival within 1.15 m triggers a 3 m blast.','Teal mines are friendly. Jump over red mines or use a shield to absorb the blast.'],
      ['Rocket','rocket','Ride • 3 rides of 4s','Steer with '+(pc?'WASD':'the stick')+'. Release to coast or jump to dismount. Crash into a rival, active Guardian or wall to explode.','Deal 50 damage within 3.1 m and knock rivals back. You and allies are safe. Wait 2s between rides.'],
      ['Hook','hook','Grapple • 2 uses','Aim toward open ground and tap Grapple to pull yourself forward up to 13 m.','Use it to close a gap or escape a fight. No valid landing spot means you keep the charge.'],
      ['Shield','bubble','Shield • 2 hits','Activate the bubble before a fight. It absorbs two hits and lasts up to 10s.','The second hit pops the shield. Use the protected window to cross a minefield or reach the bank.'],
      ['Magnet','magnet','Attract • 7s','Pull gems from up to 4.5 m away into your sack as you run.','Activate it when a chest breaks or a Guardian drops gems. Head to the vault to secure your haul.'],
      ['Medkit','medkit','Deploy • 16 HP per second','Drop a medkit to unfold a healing field. Stand inside the ring with your teammates to recover health for 10s.','Allow 0.9s for setup. The field stays where you placed it, so pick a sheltered spot.']
    ],
    [
      ['Treasure','coin','Break chests for bigger payouts','Collect gems worth 10, 25, 50 or 75 gold. Royal chests have 100 HP and pay 150 gold. Golden chests have 150 HP and pay 250. Mythical chests have 200 HP and pay 400.','The final hit puts 30% in your sack. Grab the rest before rivals do.','collect'],
      ['Drops','throw','Hold the gold circle for 2s','Claim a supply drop for 150 gold and a speed boost. A rival in the circle freezes your progress.','Knock out the marked runner for a 60 gold bounty. Bank your loot before you lose it.','spin'],
      ['Gold Rush','boost','Follow the gold arrow','Every 30s a new island lights up. Reach its centre without rivals in the ring to bank 250 gold and release six gems. Only the first claim pays.','Other island centres bank 75 gold and give you a gem. Ride a fast lane out and tap Launch in a cyan cannon to fly back.','dash'],
      ['Powers','bubble','Stand on a portal for 2s','Green gives 20% more speed. Purple gives 1.5× gem value. Blue cuts incoming damage by 20%. Orange adds 20% damage against rivals and Guardians.','A power lasts 30s and replaces the last one. Signs glow green when ready, amber while charging and red during the shared 30s cooldown.','guard'],
      ['Springs','revive','Heal 30 HP per second','Enter a green + while injured. Your bubble pushes others away but attacks still hit. Stop fighting for 1.5s to begin healing.','Step off to release the spring. At full health it shuts down for 10s.','heal'],
      ['Guardians','smash','Two Guardians wake at 2:30','Each has three lives of 150 HP. Every point of damage banks one gold. Each life pays 300, 300 then 450. The finisher banks half and gains 25 max HP. The rest drops as gems.','If targeted, jump Titan Smash, sidestep Bull Rush and Void Beam, and leave glowing circles before they fill.','hit'],
      ['Shortcuts','hop','Cross the arena faster','Ride blue platforms or slide into a violet ring behind a shrine. The four islands change places each match.','Watch for gusts at the observatory, slippery ice at the sanctuary and burning tiles at the forge.','leap']
    ]
  ];
}

const art={...portraits,coin:'<img alt="" src="/vault/velocity-coin.svg">'};
const names={mine:'Landmine',net:'Net launcher',hook:'Grappling hook',bubble:'Bubble shield'};
export function openGuide(gentle,pc){
  const book=chapters(pc),get=id=>document.getElementById(id);
  const dialog=get('rules'),list=get('guideList'),detail=get('guideDetail');
  const stage=get('guideStage'),motion=get('guideMotion'),tabs=dialog.querySelectorAll('nav button');
  const zoom=get('guideZoom');
  let paused=gentle,clip;
  function expand(on){
    detail.classList.toggle('expanded',on);
    zoom.setAttribute('aria-pressed',String(on));
    zoom.setAttribute('aria-label',on?'Shrink replay':'Expand replay');
    detail.scrollTop=0;
  }
  function release(){
    if(clip){
      const old=clip;
      clip=null;
      old.pause();
      old.removeAttribute('src');
      old.load();
    }
    stage.replaceChildren();
  }
  function replay(icon){
    const video=document.createElement('video');
    clip=video;
    video.muted=true;
    video.loop=true;
    video.playsInline=true;
    video.disablePictureInPicture=true;
    video.onerror=()=>{
      if(clip!==video)return;
      release();
      expand(false);
      stage.textContent='Replay unavailable';
      motion.hidden=zoom.hidden=true;
    };
    // Keep paused guides visible even if mobile video preload is disabled.
    const url='/vault/lessons/'+icon;
    video.poster=url+'.webp';
    video.src=url+'.mp4';
    stage.append(video);
  }
  function playback(){
    if(clip){
      const current=clip;
      if(paused)current.pause();
      else current.play().catch(error=>{
        if(current!==clip||error.name==='AbortError')return;
        paused=true;
        playback();
      });
    }
    stage.classList.toggle('paused',paused);
    motion.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="'+(paused?'M4 1L15 8L4 15Z':'M3 2H7V14H3ZM9 2H13V14H9Z')+'"/></svg>';
    motion.setAttribute('aria-label',paused?'Play animation':'Pause animation');
  }
  function show(section,index){
    const [label,icon,tag,body,tip,fx]=book[section][index];
    Array.from(list.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
    const title=section===1?names[icon]||label:label;
    get('guideText').scrollTop=0;
    get('guideText').innerHTML='<h3>'+title+'</h3><strong>'+tag+'</strong><p>'+body+'</p><p>'+tip+'</p>';
    release();
    expand(false);
    motion.hidden=false;
    zoom.hidden=section!==1;
    detail.classList.toggle('replay',section===1);
    if(section===1){
      stage.dataset.fx='video';
      replay(icon);
      playback();
      return;
    }
    stage.dataset.fx=fx;
    stage.style.setProperty('--start',paused?'-1.55s':'0s');
    stage.innerHTML='<i>'+art[icon]+'</i><b></b>'+Array.from({length:4},(_,j)=>
      '<em style="--n:'+j+'">'+(fx==='collect'?'◆':fx==='heal'?'+':'')+'</em>').join('');
    playback();
  }
  function select(section){
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',i===section));
    list.replaceChildren();
    list.classList.toggle('gear',section===1);
    book[section].forEach(([label,icon],i)=>{
      const button=document.createElement('button');
      button.innerHTML='<span aria-hidden="true">'+art[icon]+'</span>'+label;
      button.onclick=()=>show(section,i);
      list.append(button);
    });
    list.scrollTop=0;
    show(section,0);
  }
  tabs.forEach((b,i)=>b.onclick=()=>select(i));
  motion.onclick=()=>{paused=!paused;playback()};
  get('guideClose').onclick=()=>dialog.close();
  zoom.onclick=()=>expand(!detail.classList.contains('expanded'));
  dialog.onclose=release;
  select(0);
  dialog.showModal();
}
