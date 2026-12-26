// Short-lived signaling is independent of deals, room versions and action retries.
// Only participating seats poll this key. No audio is routed through the game API.
const kv = require('./kv');
const crypto = require('node:crypto');
const {callAction} = require('./voice-signals');

module.exports = async function crownVoice(room, me, data, game='cc') {
  const members = room.players.filter(p => !p.bot && !p.released && !p.departed);
  const key = game + '-voice:' + room.code;
  const prune = doc => {
    for (const [id, entry] of Object.entries(doc.rtc)) {
      if (entry.until <= Date.now() || !members.some(p => p.id === id && p.tkh === entry.seat)) delete doc.rtc[id];
    }
  };
  const doc = await kv.update(key, state => {
    state ||= {rtc:{}};
    prune(state);
    const own = state.rtc[me.id];
    if (data.op === 'sync') {
      if (!own || own.session !== data.session) throw Object.assign(Error('Voice session ended.'), {status:409});
      if (own.until > Date.now() + 15000) return; // read-only between heartbeats
    } else {
      callAction(state, me, data, members);
    }
    if (state.rtc[me.id]) Object.assign(state.rtc[me.id], {seat:me.tkh, until:Date.now()+30000});
    return state;
  }, 40);
  if (data.op === 'leave' || data.op === 'signal') return {ok:true};
  prune(doc);
  const calls = {}, inbox = {};
  for (const [id, peer] of Object.entries(doc.rtc)) {
    calls[id] = peer.session;
    const signal = doc.rtc[me.id].inbox[id];
    if (signal?.session === peer.session) inbox[id] = signal;
  }
  const result = {calls, inbox, meId:me.id};
  if(data.op==='join')result.livekit=await require('./livekit').voiceGrant(game,doc.rtc[me.id],me.id,data.session);
  const {LAST_TRAIN_TURN_URL:urls, LAST_TRAIN_TURN_SECRET:secret} = process.env;
  if (urls && secret) {
    const username = (Math.floor(Date.now()/1000)+600) + ':' + me.id;
    result.turn = {urls, username, credential:crypto.createHmac('sha1',secret).update(username).digest('base64')};
  }
  return result;
};
