import {moves} from './action-icons.js';
// Updates the scoreboard in place. Only authoritative scores can trigger a gain.
const el=id=>document.getElementById(id);
let previous,animation,flash;
export function clearArcade(){
  previous=undefined;cancelAnimationFrame(animation);flash?.cancel();
  el('eliminations').replaceChildren();
}
export function scoreboard(r,player,clock,mode,rank,gentle){
  if(!el('points')){
    el('stats').innerHTML=`
      <span id="placement"><b id="rivalLabel"></b><strong id="rankValue"></strong></span>
      <span id="points"><b id="scoreLabel"></b> <strong id="scoreDigits"></strong><small id="scoreDelta"></small></span>
      <span id="koCount"><i aria-hidden="true">${moves.punch}</i><b>KO</b> <strong id="koDigits"></strong></span>`;
  }
  const set=(id,v)=>{const node=el(id);if(node.textContent!==String(v))node.textContent=v};
  set('finalClock',clock);el('finalClock').className=mode;
  const team=i=>r.players.reduce((sum,p)=>sum+(!p.departed&&p.side===i?p.score:0),0);
  const value=r.team?team(player.side):player.score;
  const rival=player.side?0:1;
  set('scoreLabel',r.team?(player.side?'Coral':'Jade'):'Score');
  set('rivalLabel',r.team?(rival?'Coral':'Jade'):'');
  set('rankValue',r.team?team(rival):(['1st','2nd','3rd'][rank-1]||rank+'th'));
  el('placement').hidden=el('koCount').hidden=r.players.length<2;
  set('koDigits',player.st?.kos||0);
  if(value===previous)return;
  const diff=value-previous;
  previous=value;
  cancelAnimationFrame(animation);flash?.cancel();
  if(!(diff>0)){set('scoreDigits',value);return}
  const from=Number(el('scoreDigits').textContent),start=performance.now();
  function roll(t){
    const f=gentle?1:Math.min(1,Math.max(0,(t-start)/480));
    set('scoreDigits',Math.round(value-(value-from)*(1-f)**3));
    if(f<1)animation=requestAnimationFrame(roll);
  }
  roll(start);
  set('scoreDelta','+'+diff);
  flash=el('scoreDelta').animate([{opacity:1,transform:gentle?'none':'translateY(5px) scale(.65)'},{opacity:1,transform:'none',offset:.22},{opacity:1,offset:.78},{opacity:0,transform:gentle?'none':'translateY(-8px)'}],1100);
}
export function knockout(r,victim,me,gentle){
  const by=r.players.find(p=>p.id===victim.by);
  const feed=el('eliminations'),row=document.createElement('div');
  const name=p=>p.id===me.id?'You':p.name;
  const hazard={guard:'Guardian',vent:'Vent',ember:'Lava'}[victim.by]||'Arena';
  row.innerHTML='<span></span><b>KO</b><span></span>';
  row.firstChild.textContent=by?name(by):hazard;
  row.lastChild.textContent=name(victim);
  row.className=by?.id===me.id?'win':victim.id===me.id?'loss':'';
  if(feed.childElementCount>=2)feed.firstChild.remove();
  feed.append(row);
  row.animate([{opacity:0,transform:gentle?'none':'translateX(-22px)'},{opacity:1,transform:'none',offset:.07},{opacity:1,offset:.88},{opacity:0}],{duration:2850,fill:'forwards'}).onfinish=()=>row.remove();
}
