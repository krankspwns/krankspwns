const directory = require('../lib/room-directory');
const admission = require('../lib/room-admission');
const crypto = require('node:crypto');
const store = require('../lib/last-train-store');
const rules = require('../lib/last-train-rules');
const voice = require('../lib/last-train-voice');
const B=require('../lib/practice-bots'),bots=require('../lib/last-train-bot');
const P = require('../lib/platform');
const { AVATARS } = require('../lib/catalog');
const { need, present } = rules;
const hash = value => crypto.createHash('sha256').update(String(value)).digest('hex');
const secret = () => crypto.randomBytes(24).toString('base64url');
const equal = (a, b) => crypto.timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
// Names stay short so they fit under a seat in the lounge and on the carriage map.
const NAME_MAX = 10;
const cleanName = value => Array.from(String(value || '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, '').replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('').trim();
// The directory, train and observer views all resolve the same free animal index.
// Guests can pick the same animal. Older clients still get a random assignment.
function guestAnimal(user, avatar, available) {
  const index = AVATARS.indexOf(avatar);
  if (!user && index >= 0) return index;
  return available?.length ? available[crypto.randomInt(available.length)] : crypto.randomInt(12);
}
function player(name) { const tok = secret(); return { p: { id: crypto.randomUUID(), name, tokenHash: hash(tok) }, tok }; }
function view(room, me) {
  const result = rules.view(room, me);
  if (result.calls?.[me.id] && process.env.LAST_TRAIN_TURN_URL && process.env.LAST_TRAIN_TURN_SECRET) {
    const username = (Math.floor(Date.now()/1000)+600) + ':' + me.id;
    result.turn = { urls: process.env.LAST_TRAIN_TURN_URL, username,
      credential: crypto.createHmac('sha1',process.env.LAST_TRAIN_TURN_SECRET).update(username).digest('base64') };
  }
  // Only the equipped model and accessory are public. No inventory or account identifiers.
  for (const p of result.players) {
    p.look = (room.acct?.[p.id] && room.looks?.[p.id]) || { av: AVATARS[p.avatarIndex % AVATARS.length] };
  }
  return result;
}
// signed-in players: WP lives in their account; frames they own there are available here too
async function hydrate(room, p, profile) {
  const uid = room.acct?.[p.id]; if (!uid) return;
  const user = profile || await P.getUser(uid); if (!user) return;
  (room.snap ||= {})[p.id] = user.pts;
  const { av, acc = '' } = P.eqOf(user);
  const previous = room.looks?.[p.id];
  (room.looks ||= {})[p.id] = { av, acc };
  const w = rules.wallet(room, p.id); for (const f of user.owned.bd) if (!w.frames.includes(f)) w.frames.push(f);
  return previous?.av !== av || previous?.acc !== acc;
}
async function link(room, p, uid, user) {
  if (!user) return;
  (room.acct ||= {})[p.id] = uid;
  (room.accountEpoch ||= {})[p.id] = user.roomEpoch || 0;
  await hydrate(room, p, user);
}
async function commit(room) {
  for (const [pid, uid] of Object.entries(room.acct || {})) {
    const net = rules.netOf(room, pid), done = room.sync?.[pid] || 0; if (net === done) continue;
    const n = ((room.syncN ||= {})[pid] || 0) + 1, key = 'last-train:' + room.code + ':' + pid + ':' + n;
    try { const user = net > done ? await P.earn(uid, net - done, key) : await P.credit(uid, net - done, key, room.accountEpoch?.[pid] || 0); (room.snap ||= {})[pid] = user.pts; (room.sync ||= {})[pid] = net; room.syncN[pid] = n; }
    catch (e) { if (![401,404].includes(e.status)) throw e; delete room.acct[pid]; }
  }
}
const save = async (room) => { await commit(room); await store.save(room); await require('../lib/player-record').flush(room); };
async function execute(req, body) {
  const action = req.method === 'GET' ? (body.voice ? 'voice' : 'state') : body.action;
  if (req.method === 'GET' && body.rooms === '1') return store.lobbies.list();
  need(['advertise','punch','roam','minutes','loungeChat','call','endFloor','corridor','voice', 'beginVoice', 'speakVoice', 'addBot', 'removeBot', 'switchGame', 'state', 'create', 'join', 'settings', 'shuffleRoles', 'start', 'ready', 'night', 'medicine', 'advance', 'speak', 'finishSpeech', 'whisper', 'letter', 'dismissLetters', 'vote', 'pause', 'resume', 'leave', 'emote', 'buy', 'wear', 'throw', 'suspect', 'listen', 'earnFlip', 'sharpen', 'ghostClimb', 'ghostReveal', 'lastWords', 'ghostGuess', 'restart', 'kick', 'ghostWhisper', 'bet'].includes(action), 400, 'Unknown choice. Please reload.');
  if (action === 'create') {
    const uid=await P.identify(req), user=uid && await P.getUser(uid);
    const name = cleanName(user ? user.nick || 'Player' : body.name); need(name, 400, 'Enter your name.');
    let code;
    for (let i = 0; i < 10; i++) {
      code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(24)]).join('');
      if (!await store.load(code)) break;
      code = null;
    }
    need(code, 503, 'Please try creating the room again.');
    const { p, tok } = player(name); p.avatarIndex = guestAnimal(user, body.avatar);
    const room = { code, version: 0, hostId: p.id, phase: 'lobby', rulesVersion: 2, settings: { extra: 'brave', blocker: true, discussion: 'chat', speakSeconds: 45, autoShuffle: process.env.LAST_TRAIN_AUTO_SHUFFLE !== 'off' }, players: [p], history: [], step: 0 };
    Object.assign(room, await directory.access(body));
    await link(room, p, uid, user); await save(room); await store.lobbies.announce(room); return { ...view(room, p), tok };
  }
  const code = String(body.code || '').toUpperCase(); need(/^[A-Z]{4}$/.test(code), 400, 'Enter a four-letter room code.');
  // A room that was just written can briefly read as missing from the database; look once more before saying it is gone.
  let room = await store.load(code);
  if (!room) { await new Promise(done => setTimeout(done, 350)); room = await store.load(code); }
  need(room, 404, 'Room not found.');
  const switched = await require('../lib/room-switch').handle('last-train', room, req, body, commit); if (switched) return switched;
  let upgraded = false;
  // Repair older abandoned rooms too, even when no new traveller joins.
  const eligible = [...present(room).filter(p => !p.bot), ...(room.observers || []).filter(p => !p.departed)];
  if (!eligible.some(p => p.id === room.hostId) && eligible.length) { room.hostId = eligible[0].id; upgraded = true; }
  if (room.rulesVersion !== 2) {
    Object.assign(room, { rulesVersion: 2, phase: 'lobby', round: 0, step: (room.step || 0) + 1, deadline: null, duration: null, night: null, votes: {}, history: [], speeches: [], seatOrder: null, paused: false, winner: null, receipts: [], notice: 'Last Train has a new journey and night order. The host can start the new game.' });
    room.settings = { ...room.settings, discussion: 'in-person' };
    for (const p of room.players) { delete p.role; delete p.originalRole; delete p.alive; p.used = {}; p.reports = []; }
    upgraded = true;
  }
  if (action === 'join') {
    const uid=await P.identify(req), user=uid && await P.getUser(uid);
    const name = cleanName(user ? user.nick || 'Player' : body.name); need(name, 400, 'Enter your name.');
    room.observers ||= [];
    const retry=admission.replay('last-train',room,body,name,[...room.players,...room.observers]);if(retry)return {...view(room,retry.p),tok:retry.tok};
    await directory.check(room,body,'last-train',user?.id);
    const people=[...room.players,...room.observers];
    const owned=uid && people.find(p=>!p.bot && room.acct?.[p.id]===uid);
    const seatName=user && !owned ? admission.uniqueName(name,people,NAME_MAX) : name;
    if (!owned) {
      const conflict = people.find(p => Array.from(p.name).slice(0, NAME_MAX).join('').toLowerCase() === seatName.toLowerCase());
      need(!conflict?.kicked, 403, 'The host removed you from this room.');
      need(!conflict, 409, 'That name is taken. Choose another name.');
    }
    let me = owned, tok;
    if (me) {
      const replay = P.seatToken(uid,'lt:'+code,me.id,body.requestId);
      need(!me.kicked, 403, 'The host removed you from this room.');
      if (me.recoveryReceipt === body.requestId && replay && equal(me.tokenHash, hash(replay))) return { ...view(room, me), tok: replay };
      if (room.rtc) delete room.rtc[me.id];
      tok = replay; me.tokenHash = hash(tok); me.departed = false; me.recoveryReceipt = body.requestId;
    } else {
      // Mid-journey arrivals watch as Observers and take a seat when the next journey starts.
      const watching = room.phase !== 'lobby';
      if (watching) { need(room.settings.observers !== false, 409, 'This journey has started. The host has turned off observers.'); need(room.observers.length < 12, 409, 'This room has enough observers.'); }
      else need(room.players.length < 12, 409, 'This room already has 12 players.');
      const created = player(seatName); me = created.p; tok = admission.remember('last-train',me,body,name)||created.tok; me.tokenHash=hash(tok);
      const taken = [...room.players.map((p, index) => p.avatarIndex ?? index), ...room.observers.map(o => o.avatarIndex)];
      const available = Array.from({ length: 12 }, (_, i) => i).filter(i => !taken.includes(i));
      me.avatarIndex = guestAnimal(user, body.avatar, available);
      if (watching) { me.observer = true; me.alive = false; room.observers.push(me); } else room.players.push(me);
    }
    if (!room.players.some(p => p.id === room.hostId && !p.departed)) room.hostId = me.id;
    await link(room, me, uid, user); await save(room); return { ...view(room, me), tok };
  }
  // A phone the host removed hears so plainly instead of a generic sign-in error.
  need(!(room.kicked || []).includes(body.pid), 410, 'The host removed you from this room.');
  const me = room.players.find(p => p.id === body.pid) || (room.observers || []).find(p => p.id === body.pid);
  need(me && body.tok && equal(me.tokenHash, hash(body.tok)), 401, 'This session has ended.');
  if (action==='advertise') {
    need(me.id===room.hostId && !me.departed && !me.kicked,403,'Only the host can refresh a listing.');
    await store.lobbies.announce(room);
    return {ok:true};
  }
  const response=async()=>{
    const result=view(room,me);
    if(action==='call'&&body.op==='join'&&result.calls?.[me.id]===body.session){
      const scope=room.phase==='night'?'train-night':'train-lounge';
      result.livekit=await require('../lib/livekit').voiceGrant(scope,room.rtc[me.id],me.id,body.session);
    }
    return result;
  };
  const fingerprint = hash(JSON.stringify([action, ...(action==='call' ? [body.op,body.session,body.peer,body.description,body.channel] : []),
    ...(action==='punch' ? [body.direction] : []), ...(action==='roam' ? [body.x,body.y,body.bump] : []), ...(action==='minutes' ? [body.minutes,body.x,body.y] : []), ...(body.openFloor===undefined ? [] : [body.openFloor]), body.match, body.round, body.step, body.power, body.targetId, body.attackId, body.doubled, body.extra, body.blocker, body.discussion, body.text, body.roles, body.letterIds, body.ids, body.to, body.events, body.observers, body.autoShuffle, body.footsteps, body.e, body.kind, body.key, body.item, body.frame, body.voiceId, body.mimeType, body.durationMs, body.word, body.aboutId, body.stake, body.quick, ...(action === 'corridor' ? [body.op,body.dir] : []),body.audioData ? hash(body.audioData) : null]));
  const receipt = (room.receipts || []).find(r => r.pid === me.id && r.id === body.requestId);
  if (action !== 'state' && receipt) { need(receipt.fingerprint === fingerprint, 409, 'That request was already used. Reload the game.'); return response(); }
  need(!me.kicked, 410, 'The host removed you from this room.');
  if(action==='state' && body.hall==='1' && room.phase==='night' && room.deadline>Date.now() && !room.paused && Number(body.step)===room.step)
    return {version:room.version,step:room.step,corridor:rules.corridorView(room,me)};
  const lookChanged = action!=='corridor' && await hydrate(room, me);
  need(!me.departed || ['state', 'voice', 'dismissLetters', 'wear', 'buy'].includes(action), 403, 'You have left this journey.');
  need(!me.observer || ['endFloor', 'state', 'voice', 'emote', 'leave', 'bet'].includes(action) || action === 'restart' && body.to === 'lobby' && room.hostId === me.id && !present(room).some(p => !p.bot), 403, 'Observers watch this journey. You take a seat when the next journey starts.');
  let changed = rules.timed(room);
  changed=bots.tick(room)||changed;
  if (action === 'voice') {
    const speech = room.speeches?.find(m => m.audio?.id === body.voice);
    need(speech, 404, 'Recording not found.');
    need(me.id === speech.id || room.phase !== 'discussion' || room.round !== speech.round || rules.speakerId(room) !== speech.id, 409, 'You can listen after their turn ends.');
    const clip = await store.loadVoice(code, room.match, body.voice); need(clip, 404, 'This recording has expired.');
    if (changed || upgraded || lookChanged) await save(room); return clip;
  }
  if (action === 'state') { if (changed || upgraded || lookChanged) await save(room); return view(room, me); }
  // Versioned phase fences stop delayed choices applying to a different night or phase.
  if (action === 'speakVoice') need(body.match === room.match && body.round === room.round, 409, 'This recording belongs to an earlier turn.');
  else if (['letter', 'dismissLetters'].includes(action)) need(body.match === (room.match || 0), 409, 'A new journey has started. Open your letters again.');
  // Reactions, the shop and pins are not tied to a turn, so a phase change never rejects them.
  else if (!['leave', 'kick', 'ghostWhisper', 'bet', 'emote', 'buy', 'wear', 'throw', 'suspect', 'ghostGuess', 'restart', 'listen', 'earnFlip', 'sharpen', 'ghostClimb', 'ghostReveal'].includes(action)) need(body.match === (room.match || 0) && body.round === (room.round || 0) && body.step === (room.step || 0), 409, 'The game moved on. Check the current screen.');
  const host = () => need(room.hostId === me.id, 403, 'Only the host can do that.');
  need(!room.paused || ['resume', 'leave', 'kick', 'dismissLetters', 'speakVoice', 'emote', 'buy', 'wear', 'throw'].includes(action) || action === 'restart' && body.to === 'lobby' && room.hostId === me.id, 409, 'The game is paused.');
  if (['addBot','removeBot'].includes(action)) {
    host(); need(['lobby','finished'].includes(room.phase),409,'Change bots before the game starts.');
    if(action==='addBot'){need(present(room).length<12,409,'This room already has 12 players.');B.add(room,12);}
    else B.remove(room,body.targetId);
  }
  if (action === 'settings') {
    host(); need(['lobby','finished'].includes(room.phase), 409, 'Change roles before the game starts.');
    need(['brave', 'speaker'].includes(body.extra) && typeof body.blocker === 'boolean' && ['in-person', 'chat'].includes(body.discussion), 400, 'Choose the role mix on screen.');
    const speakSeconds = body.speakSeconds === undefined ? room.settings.speakSeconds || 45 : body.speakSeconds;
    need(rules.SPEAK_SECONDS.includes(speakSeconds), 400, 'Choose 15, 20, 30 or 45 seconds.');
    const roles = body.roles === undefined ? room.settings.roles || null : body.roles === null ? null : rules.validateLoadout(present(room).length, body.roles);
    // A mix the host picks or shuffles is kept for the next journey, even with auto shuffle on.
    const mixPicked = roles !== null && (JSON.stringify(roles) !== JSON.stringify(room.settings.roles || null) || !!room.settings.mixPicked);
    room.settings = { openFloor: typeof body.openFloor === 'boolean' ? body.openFloor : room.settings.openFloor, mixPicked, extra: body.extra, blocker: body.blocker, discussion: body.discussion, speakSeconds, roles, events: body.events === undefined ? room.settings.events !== false : !!body.events, observers: body.observers === undefined ? room.settings.observers !== false : !!body.observers, autoShuffle: body.autoShuffle === undefined ? !!room.settings.autoShuffle : !!body.autoShuffle, footsteps: body.footsteps === undefined ? room.settings.footsteps !== false : !!body.footsteps, quick: body.quick === undefined ? !!room.settings.quick : !!body.quick };
  }
  if (action === 'shuffleRoles') { host(); need(['lobby','finished'].includes(room.phase), 409, 'Shuffle roles before the journey starts.'); room.settings.roles = rules.randomLoadout(present(room).length); room.settings.mixPicked = true; }
  if (action === 'start') { host(); need(['lobby', 'finished'].includes(room.phase), 409, 'A game is already running.'); room.openFloor = room.settings.openFloor ?? (body.openFloor === true); rules.start(room); }
  if (action === 'ready') {
    need(room.phase === 'briefing' && me.alive, 409, 'You cannot use Ready now.');
    room.ready[me.id] = true;
    if (rules.alive(room).filter(p => !p.departed).every(p => room.ready[p.id])) rules.board(room);
  }
  if (['punch','roam','minutes','loungeChat','call'].includes(action)) rules.floorAction(room,me,body);
  if (action === 'endFloor') {
    host(); need(room.openFloor && room.phase === 'discussion',409,'Discussion has ended.');
    rules.beginVote(room);
  }
  if (action === 'corridor') rules.corridor(room,me,body);
  if (action === 'night') rules.submitNight(room, me, body);
  if (action === 'medicine') rules.medicineChoice(room, me, body);
  if ((action==='night'||action==='medicine') && room.nightMode==='shared' && room.night.hall?.[room.night.index]?.[me.id]?.visiting)
    rules.corridor(room,me,{op:'return'});
  if (action === 'vote') rules.vote(room, me, body);
  if (action === 'beginVoice') voice.begin(room, me);
  if (action === 'speakVoice') { const clip = voice.prepare(room, me, body); await store.saveVoice(code, room.match, clip); voice.publish(room, me, clip); }
  if (action === 'speak') rules.speak(room, me, body.text);
  if (action === 'whisper') rules.whisper(room, me, body.text);
  if (action === 'letter') rules.sendLetter(room, me, body.targetId, body.text);
  if (action === 'dismissLetters') rules.dismissLetters(room, me, body.letterIds);
  if (action === 'finishSpeech') rules.finishSpeech(room, me);
  if (action === 'emote' && !rules.emote(room, me, String(body.e))) return view(room, me);
  if (room.acct?.[me.id] && ['buy','bet','wear','throw'].includes(action)) await P.assertRoomGrant(room.acct[me.id],room.accountEpoch?.[me.id] || 0);
  if (action === 'buy') rules.buy(room, me, String(body.kind), String(body.key));
  if (action === 'wear') rules.wear(room, me, String(body.frame ?? ''));
  if (action === 'throw' && !rules.throwGift(room, me, String(body.item), String(body.targetId || ''))) return view(room, me);
  if (action === 'suspect') rules.suspect(room, me, body.targetId ? String(body.targetId) : null);
  if (action === 'lastWords') rules.lastWords(room, me, body.text);
  if (action === 'ghostGuess') rules.ghostGuess(room, me, body.ids);
  if (action === 'listen') rules.listen(room, me);
  if (action === 'earnFlip') rules.earnFlip(room, me);
  if (action === 'sharpen') rules.sharpen(room, me);
  if (action === 'ghostClimb') rules.ghostClimb(room, me);
  if (action === 'ghostReveal') rules.ghostReveal(room, me, body.targetId);
  if (action === 'ghostWhisper') rules.ghostWhisper(room, me, { targetId: String(body.targetId || ''), word: String(body.word || ''), aboutId: body.aboutId ? String(body.aboutId) : null });
  if (action === 'bet') rules.bet(room, me, { targetId: body.targetId ? String(body.targetId) : null, stake: body.stake });
  if (action === 'restart') { host(); need(room.phase !== 'lobby', 409, 'There is no journey to restart.'); need(['lobby', 'deal'].includes(body.to), 400, 'Choose how to restart.'); rules.restart(room, body.to); }
  if (action === 'advance') {
    host(); need(!room.openFloor || (room.phase === 'voteResult' && (room.revealed || !room.history.at(-1).outs.length)),409,'Wait for the timer.'); need(['morning', 'voteResult'].includes(room.phase), 409, 'Everyone gets their full turn. Wait for this step to finish.'); rules.advance(room);
  }
  if (action === 'pause') {
    host(); need(!['lobby', 'finished'].includes(room.phase) && !room.paused, 409, 'There is no running timer to pause.');
    room.rtc = {};
    room.pauseRemaining = room.deadline ? Math.max(0, room.deadline - Date.now()) : null;
    room.deadline = null; room.paused = true; room.step++;
  }
  if (action === 'resume') {
    host(); need(room.paused, 409, 'The game is already running.');
    room.paused = false; room.deadline = room.pauseRemaining === null ? null : Date.now() + room.pauseRemaining; room.pauseRemaining = null; room.step++;
  }
  // The host removes a player, bot or observer. In the lobby they leave the room; during a journey their character stays
  // aboard like someone who left (so no team is revealed), and that phone cannot come back.
  if (action === 'kick') {
    host();
    const target = room.players.find(p => p.id === body.targetId) || (room.observers || []).find(o => o.id === body.targetId);
    need(target && target.id !== me.id && !target.kicked, 400, 'Choose another traveller to remove.');
    room.kicked = [...(room.kicked || []), target.id].slice(-50);
    if (target.observer) room.observers = room.observers.filter(o => o.id !== target.id);
    else if (room.phase === 'lobby') room.players = room.players.filter(p => p.id !== target.id);
    else { target.departed = true; target.kicked = true; }
  }
  if (action === 'leave' && me.observer) room.observers = room.observers.filter(o => o.id !== me.id);
  else if (action === 'leave') {
    if (room.phase === 'lobby') room.players = room.players.filter(p => p.id !== me.id);
    else me.departed = true;
    if (room.hostId === me.id) room.hostId = present(room).find(p => !p.bot && p.alive !== false)?.id || present(room).find(p=>!p.bot)?.id || null;
    // Departure never changes alive/group counts or committed actions. Timed phases handle missing input.
  }
  if (['kick', 'leave'].includes(action)) {
    if (!present(room).some(p => p.id === room.hostId && !p.bot)) room.hostId = present(room).find(p => !p.bot)?.id || (room.observers || []).find(p => !p.departed)?.id || null;
    if (room.rtc) for (const p of room.players) if (p.departed) delete room.rtc[p.id];
    rules.afterDeparture(room);
  }
  bots.tick(room);
  room.receipts = [...(room.receipts || []), { pid: me.id, id: body.requestId, fingerprint }].slice(-200);
  await save(room); return response();
}
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    need(['GET', 'POST'].includes(req.method), 405, 'Method not allowed.');
    const body = req.method === 'GET' ? { ...req.query, tok: req.headers?.['x-tok'] } : typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    need(body && typeof body === 'object' && !Array.isArray(body), 400, 'Please refresh and try again.');
    if (req.method === 'POST') {
      need(typeof body.requestId === 'string' && /^[a-zA-Z0-9_-]{16,80}$/.test(body.requestId), 400, 'Please refresh and try again.');
      if (['create', 'join'].includes(body.action)) await store.rateLimit(req.headers?.['x-forwarded-for'] || 'local');
    }
    let result;
    for (let i = 0; i < 12; i++) {
      try { result = await execute(req, body); break; }
      catch (error) { if (!(error instanceof store.Conflict) || i === 11) throw error; await new Promise(resolve => setTimeout(resolve, 5 + crypto.randomInt(40) + i * 10)); }
    }
    res.status(200).json(result);
  } catch (error) {
    const status = error instanceof store.Conflict ? 503 : error instanceof SyntaxError ? 400 : error.status || 500;
    if (status === 500) console.error(error);
    res.status(status).json({ error: status === 500 ? 'Something went wrong. Please try again.' : error.message });
  }
};
