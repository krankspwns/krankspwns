const {profile}=require('./player-record');
const kv = require('./kv');
const P = require('./platform');
const {need} = P;
const {GAMES:switchGames,readRoom} = require('./room-switch');
const GAMES = {...switchGames, vault:{max:12}};
const supported = ['reckoning','last-train','vault'];
const presence = id => 'presence:'+id;
const recent = id => 'recent:'+id;
const week = 7*86400;
const recentRef = (uid,id) => P.subHash('recent:'+uid,id);
const history = async uid => ((await kv.get(recent(uid)))?.rows || []).filter(r=>r.at>Date.now()-week*1000);
const key = id => 'friends:' + id;
const code = id => P.subHash('friends',id).slice(0,10).toUpperCase();
const index = tag => 'friend-code:' + tag;
const empty = () => ({v:0,links:{}});
const active = link => link.invite?.expires > Date.now();
function publicInvite(link) {
  if (!active(link)) return;
  const {game,room,locked,expires}=link.invite;
  return {game,room,locked,expires};
}
const count = doc => Object.values(doc?.links || {}).filter(l=>l.state==='incoming' || active(l)).length;

async function register(uid) {
  const tag = code(uid);
  const entry = await kv.get(index(tag));
  if (!entry) await kv.cas(index(tag),0,{uid});
  need((entry || await kv.get(index(tag)))?.uid === uid,409,'Friend code unavailable.');
  return tag;
}

// Drop expired room codes on the next inbox read without overwriting concurrent updates.
async function inbox(uid) {
  const doc = await kv.get(key(uid));
  if (!doc) return null;
  let expired = false;
  for (const link of Object.values(doc.links)) {
    if (link.invite && !active(link)) { delete link.invite; expired = true; }
  }
  if (expired) await kv.cas(key(uid),doc.v,doc);
  return doc;
}

async function list(uid) {
  const [tag,doc] = await Promise.all([register(uid),inbox(uid)]);
  const links = doc?.links || {};
  const ids = Object.keys(links);
  const rows=await history(uid);
  const online=ids.filter(id=>links[id].state==='friend');
  const [users,activity,profiles]=await Promise.all([
    kv.getMany(ids.map(id=>'acct:'+id)),kv.getMany(online.map(presence)),
    kv.getMany(rows.map(r=>'acct:'+r.id))
  ]);
  const seen=new Map(online.map((id,i)=>[id,activity[i]]));
  const recentPlayers=profiles.flatMap((u,i)=>{
    if(!u || u.id===uid || links[u.id]?.state==='friend')return [];
    const {av,bd,acc}=P.eqOf(u);
    return [{profile:profile(u),ref:recentRef(uid,u.id),name:u.nick||'Player',av,bd,acc,game:rows[i].game,state:links[u.id]?.state||'none'}];
  });
  const people = users.flatMap((u,i)=>{
    if (!u) return [];
    const link = links[ids[i]];
    const {av,bd,acc} = P.eqOf(u);
    return [{profile:profile(u),code:code(u.id),name:u.nick || 'Player',av,bd,acc,state:link.state,
      online:!!seen.get(u.id),game:seen.get(u.id)?.game,invite:publicInvite(link)}];
  });
  return {code:tag,people,recent:recentPlayers};
}

async function checkRoom(uid,game,roomCode,current) {
  need(!require('./game-access').privateGames.includes(game),403,'This game is private.');
  need(typeof game==='string' && Object.hasOwn(GAMES,game) && typeof roomCode==='string' && /^[A-Z]{4}$/.test(roomCode),400,'Invalid room.');
  const room = current || await readRoom(game,roomCode);
  need(room && room.phase==='lobby' && !room.switchedTo && !room.paused,409,'This lobby is no longer open.');
  const members = room.players.filter(p=>!p.departed && !p.released && !p.kicked);
  const sender = members.find(p=>!p.bot && (room.acct?.[p.id] || room.social?.acct?.[p.id])===uid);
  need(sender,403,'Join this lobby with your account first.');
  need(members.length<GAMES[game].max,409,'The room is full.');
  return {game,room:roomCode,senderSeat:sender.id,locked:!!room.lock,expires:Date.now()+600000};
}

// Validate against the exact lobby snapshot the join will save. A recycled
// room code cannot inherit an invitation from another seat.
async function authorizeJoin(uid,game,room,ref) {
  const invalid='Invite unavailable. Ask your friend for a new invite.';
  need(uid && typeof ref.friend==='string' && /^[A-F0-9]{10}$/.test(ref.friend),403,invalid);
  const other=(await kv.get(index(ref.friend)))?.uid;
  const link=other && (await kv.get(key(uid)))?.links[other];
  const inv=link?.invite;
  need(link?.state==='friend' && active(link) && inv.expires===ref.expires &&
    inv.game===game && inv.room===room.code && inv.locked,403,invalid);
  const current=await checkRoom(other,game,room.code,room);
  need(inv.senderSeat===current.senderSeat,403,invalid);
}

async function change(uid,other,op,invite,expires) {
  const keys = [key(uid),key(other)];
  for (let n=0;n<8;n++) {
    const [a,b] = (await kv.getMany(keys)).map(d=>d || empty());
    need(!a.closing && !b.closing,409,'Account unavailable.');
    const mine = a.links[other], theirs = b.links[uid];
    if (op==='request') {
      need(!mine && !theirs,409,'Already connected or pending. Refresh your list.');
      need(Object.keys(a.links).length<80 && Object.keys(b.links).length<80,409,'Friend list is full.');
      need(Object.values(b.links).filter(l=>l.state==='incoming').length<20,409,'Too many pending requests.');
      a.links[other]={state:'outgoing'};
      b.links[uid]={state:'incoming'};
    } else if (op==='accept') {
      need(mine?.state==='incoming' && theirs?.state==='outgoing',409,'Request no longer available.');
      a.links[other]={state:'friend'};
      b.links[uid]={state:'friend'};
    } else if (op==='remove') {
      if (!mine) return;
      delete a.links[other];
      delete b.links[uid];
    } else {
      need(mine?.state==='friend' && theirs?.state==='friend',403,'Only friends can exchange invites.');
      if (op==='invite') {
        need(!active(theirs) || theirs.invite.expires < Date.now()+570000,429,'Invite already sent. Wait 30 seconds to resend.');
        theirs.invite = invite;
      } else if (op==='dismiss') {
        need(!expires || mine.invite?.expires===expires,409,'Invite changed. Refresh your list.');
        delete mine.invite;
      } else need(false,400,'Unknown friend action.');
    }
    if (await kv.casPair(keys,[a,b])) return;
  }
  need(false,409,'Your list changed. Please refresh.');
}

// Resolve both seats on each tap. Neither account IDs nor friend codes go to the roster.
async function roomMembers(uid,{room,pid,tok,game='last-train'}) {
  need(supported.includes(game) && typeof room==='string' && /^[A-Z]{4}$/.test(room) && typeof tok==='string' && tok,400,'Invalid seat.');
  const current=await readRoom(game,room);
  need(current && !current.switchedTo && current.phase!=='closed',409,'Room unavailable.');
  const members=[...current.players,...(current.observers || [])].filter(p=>!p.bot && !p.departed && !p.released && !p.kicked && !p.inactive);
  const sender=members.find(p=>p.id===pid);
  need(sender && (game==='last-train'?sender.tokenHash:sender.tkh)===P.sha(tok) && current.acct?.[pid]===uid,403,'Join this room with your account first.');
  await P.assertRoomGrant(uid,current.accountEpoch?.[pid]);
  return {current,members,sender};
}

// One short-lived activity marker per account. Never expose a room code or a role.
async function heartbeat(uid,body){
  let game;
  if(body.room && supported.includes(body.game)){
    const {current,members,sender}=await roomMembers(uid,body);
    game=body.game;
    const playing=p=>current.players.includes(p)&&!p.spectator;
    if(current.phase!=='lobby' && playing(sender)){
      const at=Date.now();
      const ids=new Set(members.filter(playing).map(p=>current.acct[p.id]).filter(id=>id && id!==uid));
      if(ids.size)await kv.update(recent(uid),doc=>{
        const old=doc?.rows || [];
        if([...ids].every(id=>old.some(r=>r.id===id && r.game===game && at-r.at<300000)))return;
        return {rows:[...[...ids].map(id=>({id,game,at})),...old.filter(r=>!ids.has(r.id)&&at-r.at<week*1000)].slice(0,24)};
      },week);
    }
  }
  await kv.set(presence(uid),{game},90);
  return {};
}

async function roomFriend(uid,body) {
  const {target,pid,op}=body;
  const {current:train,members}=await roomMembers(uid,body);
  need(members.some(p=>p.id===target) && pid!==target,409,'Player unavailable.');
  const other=train.acct[target];
  if (!other) {
    need(op==='trainStatus',409,'This player is a guest.');
    return {state:'guest'};
  }
  need(other!==uid,400,'You cannot add yourself.');
  const recipient=await P.getUser(other);
  need(recipient && (recipient.roomEpoch || 0)===(train.accountEpoch?.[target] || 0),409,'Player unavailable.');
  const current=(await kv.get(key(uid)))?.links[other]?.state || 'none';
  if (op==='trainStatus') return {state:current,profile:profile(recipient)};
  if (current==='friend' || (op==='trainRequest' && current!=='none')) return {state:current};
  if (op==='trainRequest') await Promise.all([register(uid),register(other)]);
  await change(uid,other,op==='trainRequest'?'request':'accept');
  return {state:op==='trainRequest'?'outgoing':'friend'};
}

async function handle(uid,body) {
  const op = body.op;
  if(op==='presence'){
    need(await kv.hit('friend-heartbeat:'+uid,60)<=16,429,'Please wait.');
    return heartbeat(uid,body);
  }
  if (op==='count') return {count:count(await inbox(uid))};
  if (op==='list') {
    need(await kv.hit('friend-list:'+uid,60)<=30,429,'Please wait before refreshing again.');
    return list(uid);
  }
  if (op==='trainStatus') {
    need(await kv.hit('friend-status:'+uid,60)<=60,429,'Please wait before refreshing again.');
    return roomFriend(uid,body);
  }
  need(await kv.hit('friends:'+uid,60)<=40,429,'Please wait a minute before trying again.');
  if (['trainRequest','trainAccept'].includes(op)) return roomFriend(uid,body);
  if(op==='recentRequest' || op==='recentAccept'){
    const row=(await history(uid)).find(r=>recentRef(uid,r.id)===body.ref);
    need(row && row.id!==uid && await P.getUser(row.id),409,'Player unavailable.');
    await Promise.all([register(uid),register(row.id)]);
    await change(uid,row.id,op==='recentRequest'?'request':'accept');
    return list(uid);
  }
  const tag = String(body.friend || '').replace(/[ -]/g,'').toUpperCase();
  need(/^[A-F0-9]{10}$/.test(tag),400,'Enter a 10-character friend code.');
  const other = (await kv.get(index(tag)))?.uid;
  need(other && await P.getUser(other),404,'Friend code not found.');
  need(other!==uid,400,'That’s your own friend code.');
  if (op==='request') await register(uid);
  const invite = op==='invite' ? await checkRoom(uid,body.game,body.room) : null;
  if (op==='open') {
    const link = (await kv.get(key(uid)))?.links[other];
    need(link?.state==='friend' && active(link),409,'Invite expired. Refresh your list.');
    need(!body.expires || link.invite.expires===body.expires,409,'Invite changed. Refresh your list.');
    const {game,room} = link.invite;
    await checkRoom(other,game,room);
    return {game,room};
  }
  await change(uid,other,op,invite,body.expires);
  return list(uid);
}

async function erase(uid) {
  const doc = await kv.update(key(uid),d=>d ? {...d,closing:true} : undefined);
  const ids = Object.keys(doc?.links || {});
  for (let i=0;i<ids.length;i+=8) {
    await Promise.all(ids.slice(i,i+8).map(id=>kv.update(key(id),d=>{
      if (!d) return;
      delete d.links[uid];
      return d;
    })));
  }
  await Promise.all([kv.del(presence(uid)),kv.del(recent(uid))]);
  const k = index(code(uid));
  if ((await kv.get(k))?.uid===uid) await kv.del(k);
  await kv.del(key(uid));
}
async function exportActivity(uid) {
  const rows=await history(uid);
  const profiles=await kv.getMany(rows.map(r=>'acct:'+r.id));
  return {presence:await kv.get(presence(uid)),recent:rows.flatMap((row,i)=>profiles[i]?
    [{name:profiles[i].nick||'Player',game:row.game,at:new Date(row.at).toISOString()}]:[])};
}
module.exports = {handle,authorizeJoin,erase,exportActivity,exportData:async uid=>{
  const doc=await kv.get(key(uid));
  return Object.entries(doc?.links || {}).map(([id,l])=>({code:code(id),state:l.state,invite:publicInvite(l)}));
}};
