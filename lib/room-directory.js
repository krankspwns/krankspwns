// Only new rooms with a recent host heartbeat are discoverable. Admission is
// checked again against the same room version used by the game's atomic save.
const { AVATARS } = require('./catalog');
const crypto = require('node:crypto');
const derive = require('node:util').promisify(crypto.scrypt);
const lifetime = 105000;
const fail = (status, message) => { throw Object.assign(Error(message), {status}); };
async function access(body) {
  if (!body.privateRoom && !body.password) return {listed:true};
  const password = body.password;
  if (typeof password !== 'string' || password.trim().length < 4 || password.length > 10)
    fail(400, 'Use a room password of 4–10 characters.');
  const salt = crypto.randomBytes(16).toString('hex');
  return {listed:true, lock:{salt, digest:(await derive(password,salt,32)).toString('hex')}};
}
function available(room) {
  return room?.listed && room.phase === 'lobby' && !room.paused && !room.switchedTo &&
    room.players.length < 12 && room.players.some(p=>p.id===room.hostId && !p.bot && !p.departed && !p.released);
}
async function check(room, body, game, uid) {
  if ((body.fromList || body.quick) && (!available(room) || (body.quick && room.lock)))
    fail(409, 'Room no longer available.');
  if (!room.lock) return;
  if (body.friendInvite) return require('./friends').authorizeJoin(uid,game,room,body.friendInvite);
  // Older rooms may still have passwords longer than the creation limit.
  if (typeof body.password !== 'string' || !body.password || body.password.length > 64)
    fail(403, 'Room password required.');
  const key = await derive(body.password,room.lock.salt,32);
  if (!crypto.timingSafeEqual(key,Buffer.from(room.lock.digest,'hex'))) fail(403, 'Incorrect room password.');
}

// Fetch a bounded window of live lobbies in one round trip, returning only
// public fields. Resolve guest train models from the same seat index as the lobby.
const read = `
local rows={}
for _,code in ipairs(redis.call('ZREVRANGEBYSCORE',KEYS[1],'+inf',ARGV[1],'LIMIT',0,60)) do
  local raw=redis.call('GET',ARGV[2]..code)
  if raw then
    local r=cjson.decode(raw)
    if r.listed and r.phase=='lobby' and not r.paused and not r.switchedTo and #r.players<12 then
      for i,p in ipairs(r.players) do
        if p.id==r.hostId and not p.bot and not p.departed and not p.released then
          local look=p
          if ARGV[3]=='last-train' then
            look=r.acct and r.acct[p.id] and r.looks and r.looks[p.id] or {}
          end
          table.insert(rows,{code,#r.players,r.lock and 1 or 0,p.name,look.av or look.avatar or '',look.acc or '',p.avatarIndex or i-1})
          break
        end
      end
    end
  end
end
return rows`;
function directory(game, redis, memory) {
  const key='lobbies:'+game, prefix=game==='reckoning'?'room:':'last-train:room:';
  const pulses = new Map();
  // Rooms announced in the same millisecond still list newest first.
  let last=0;
  const stamp=()=>last=Math.max(Date.now(),last+.001);
  async function announce(room) {
    if (!room.listed || room.phase!=='lobby') return;
    const now=stamp();
    if (!redis) {
      for (const [code,time] of pulses) if(time<now-lifetime) pulses.delete(code);
      pulses.set(room.code,now);
      return;
    }
    // Discovery failures must never invalidate a successfully created room.
    await redis(['EVAL',`redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',ARGV[1])
      redis.call('ZADD',KEYS[1],ARGV[2],ARGV[3])
      return redis.call('EXPIRE',KEYS[1],180)`,'1',key,String(now-lifetime),String(now),room.code]).catch(()=>{});
  }
  async function list() {
    const cutoff=Date.now()-lifetime;
    const rows=redis ? await redis(['EVAL',read,'1',key,String(cutoff),prefix,game]) :
      [...pulses].filter(([,at])=>at>=cutoff).sort((a,b)=>b[1]-a[1]).slice(0,60)
        .map(([code])=>memory.get(code)).filter(available).map(r=>{
          const index=r.players.findIndex(p=>p.id===r.hostId), p=r.players[index];
          const look=game==='last-train' ? (r.acct?.[p.id] && r.looks?.[p.id]) : p;
          return [r.code,r.players.length,!!r.lock,p.name,look?.av || look?.avatar,look?.acc,p.avatarIndex ?? index];
        });
    return {rooms:rows.map(([code,count,locked,name,av,acc,index])=>({
      code,count,locked:!!locked,host:{name,av:av || AVATARS[index % AVATARS.length],acc:acc || ''}
    })).sort((a,b)=>b.count-a.count)};
  }
  return {announce,list};
}
module.exports={directory,access,check};
