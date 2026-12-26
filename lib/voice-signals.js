// Audio-only WebRTC signaling shared by Last Train and Crown Clash.
// Each game decides which seats may participate before calling this helper.
const need = (ok, status, message) => { if (!ok) throw Object.assign(Error(message), { status }); };
function callAction(room, me, data, members) {
  const { session, to, peer, description } = data;
  need(typeof session === 'string' && /^[a-zA-Z0-9-]{16,50}$/.test(session),400,'Invalid call.');
  if (data.op === 'join') {
    // New call after the last participant leaves or the phase changes.
    const channel = Object.values(room.rtc).find(p => p.channel)?.channel || require('node:crypto').randomUUID();
    room.rtc[me.id] = { session, channel, inbox: {} };
    return;
  }
  need(room.rtc[me.id]?.session === session,409,'Call ended.');
  if (data.op === 'leave') { delete room.rtc[me.id]; return; }
  need(data.op === 'signal' && to !== me.id && members.some(p => p.id === to) &&
    room.rtc[to]?.session === peer && !!peer,409,'Player left the call.');
  need(description?.type === (me.id < to ? 'offer' : 'answer') && typeof description.sdp === 'string' &&
    description.sdp.length < 12000 && /^m=audio /m.test(description.sdp) && !/^m=(?!audio )/m.test(description.sdp),400,'Invalid voice connection.');
  room.rtc[to].inbox[me.id] = { session, type: description.type, sdp: description.sdp };
}
module.exports = {callAction};
