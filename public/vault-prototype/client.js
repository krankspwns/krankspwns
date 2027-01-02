import {unarmed,loadHands} from './hands.js';

import {bank} from './bank.js';
const match=fetch('/vault-prototype/match.json').then(res=>res.json()).catch(()=>null);
window.vaultPractice={
  unarmed,bank,
  entry(panel,start){
    panel.innerHTML='<small>Vault Rush (Prototype)</small><p>Beat three bots in five minutes. Bank treasure at the centre and score KOs.</p><button class="primary" id="create">Start practice</button>';
    panel.querySelector('button').onclick=async e=>{
      const button=e.currentTarget;
      button.disabled=true;
      const room=await match;
      if(!room){button.textContent='Reload to retry';button.disabled=false;button.onclick=()=>location.reload();return}
      const now=Date.now();
      room.now=now;room.tick+=now;room.start+=now;room.end+=now;
      start(room);
    };
  },
  advance(room,now,input){
    vaultSimulation.advance(room,{you:input},now);
    const seq=room.players[0].seq||0;
    while(input.actions.length&&input.actions[0].seq<=seq)input.actions.shift();
  }
};
await import('/vault/play.js');
loadHands().catch(error=>console.warn('Using the original hand renderer',error));
