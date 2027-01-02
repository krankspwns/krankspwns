// GAMES=<folder of web builds> node chosen-cards.cjs <port>: the same loopback host, with deals and roles the tests can choose
const M=require('node:module'),c=M.prototype._compile;globalThis.__rig={};
M.prototype._compile=function(s,f){
  if(f.endsWith('/api/game.js')){if(process.env.ALLFACES)s=s.replace('AVATARS.includes(b.avatar) ||','true ||');const a='      room.deck = deck; // leftovers';if(!s.includes(a))throw Error('deal moved');s=s.replace(a,`      { const g = globalThis.__rig[room.code]; if (g?.cards) { room.players.forEach((p, i) => { p.hand[0] = g.cards[i]; }); for (const p of room.players) for (let k = 1; k < 7; k++) while (p.hand[k] === 'JK' || g.cards.includes(p.hand[k])) p.hand[k] = deck.shift(); } if (g?.round) room.round = g.round - 1; }\n`+a);}
  if(f.endsWith('/lib/last-train-rules.js')){const a='const roles = shuffle(plan(room.players.length, room.settings));';if(!s.includes(a))throw Error('roles moved');s=s.replace(a,a+` { const g = globalThis.__rig[room.code]; if (g?.role) { let i = roles.indexOf(g.role); if (i < 0) { i = roles.findIndex(r => ['inspector','medic','witness','conductor','porter','trainee'].includes(r)); roles[i] = g.role; } [roles[0], roles[i]] = [roles[i], roles[0]]; } }`);}
  return c.call(this,s,f);};
const http=require('node:http'),make=http.createServer;
http.createServer=h=>make((q,r)=>{const u=new URL(q.url,'http://x');if(u.pathname==='/__rig'){let b='';q.on('data',d=>b+=d);q.on('end',()=>{const g=JSON.parse(b);globalThis.__rig[g.code]=g;r.end('{}');});return;}return h(q,r);});
require('./host.cjs');
