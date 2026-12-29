// Only count committed multiplayer results. A losing room CAS must never change a profile.
const kv = require('./kv');
const {createHash} = require('node:crypto');
const pending = new WeakMap();
const games = ['reckoning','last-train','vault','bridge','hot-joker','grand-heist','grand-con'];

function profile(user) {
  const stats = {};
  for (const game of games) {
    const entry = user.records?.[game];
    if (entry) stats[game] = {played:entry.played, wins:entry.wins};
  }
  // Public precision stops at the month. No wallet, room, provider or account identifiers.
  return {joined:user.created ? new Date(user.created).toISOString().slice(0,7) : null, stats};
}

function stage(room,game,match,players,winners) {
  const humans = players.filter(p=>!p.bot && !p.departed && !p.released && !p.inactive && !p.kicked && !p.observer);
  if (humans.length < 2) return;
  const seen = new Set(), jobs = [];
  for (const p of humans) {
    const uid = room.acct?.[p.id] || room.social?.acct?.[p.id];
    if (!uid || seen.has(uid)) continue;
    seen.add(uid);
    const epoch = room.accountEpoch?.[p.id] ?? room.social?.epoch?.[p.id] ?? 0;
    const key = createHash('sha256').update(JSON.stringify([game,room.code,match,p.id])).digest('hex');
    jobs.push({uid,epoch,key,won:winners.includes(p.id)});
  }
  if (jobs.length) pending.set(room,{game,jobs});
}

async function flush(room) {
  const result = pending.get(room);
  if (!result) return;
  pending.delete(room);
  const {game,jobs} = result;
  await Promise.all(jobs.map(async ({uid,epoch,key,won})=>{
    for (let attempt=0;attempt<2;attempt++) {
      try {
        await kv.update('acct:'+uid, user=>{
          if (!user || (user.roomEpoch || 0)!==epoch || user.recordKeys?.includes(key)) return undefined;
          const entry = (user.records ||= {})[game] ||= {played:0,wins:0};
          entry.played++;
          if (won) entry.wins++;
          user.recordKeys = [...(user.recordKeys || []),key].slice(-48);
          return user;
        });
        return;
      } catch {
        if (attempt) console.warn('Could not record match result',game);
      }
    }
  }));
}

function vault(room) {
  const players=room.players.filter(p=>!p.departed);
  const score=p=>room.team ? players.reduce((n,q)=>n+(q.side===p.side?q.score:0),0) : p.score;
  const best=Math.max(...players.map(score));
  const leaders=players.filter(p=>score(p)===best);
  const draw=room.team ? new Set(leaders.map(p=>p.side)).size!==1 : leaders.length!==1;
  stage(room,'vault',room.start,players,draw?[]:leaders.map(p=>p.id));
  return flush(room);
}
module.exports={profile,stage,flush,vault};
