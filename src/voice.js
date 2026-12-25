// Keep the audio session alive when the chat drawer closes or the table redraws.
let crownVoice;
function syncCrownVoice(show) {
  if (!crownVoice) { document.body.dataset.voice = 'off'; return; }
  if (!show || crownVoice.owner !== session || !chatOn() || st.players.find(p => p.id === st.meId)?.released) {
    crownVoice.call.leave();
    crownVoice.controls.remove();
    crownVoice = null;
  }
}
function crownVoiceControls() {
  if (crownVoice) return crownVoice.controls;
  const owner = session, controls = el('div', { class: 'cc-voice' });
  if (!window.trainCall || !owner || st.players.find(p => p.id === st.meId)?.released) return controls;
  let timer, active, failures = 0;
  const send = data => fetchJson('/api/game', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...owner, action: 'voice', ...data }),
  });
  async function refresh(id) {
    if (active !== id || owner !== session) return;
    try {
      const state = await send({ op: 'sync', session: id });
      if (active !== id || owner !== session) return;
      if (state.calls?.[owner.pid] !== id) return call.leave();
      failures = 0;
      call.sync({ ...state, canTalk: true, remainingMs: Infinity, receivedAt: Date.now() });
    } catch (error) {
      if (active !== id) return;
      if (error.status < 500 || ++failures >= 2) {
        call.leave();
        toast('Voice disconnected. Rejoin from chat.');
        return;
      }
    }
    if (active === id) timer = setTimeout(() => refresh(id), 2400);
  }
  const status = el('small', { role: 'status' });
  function paint(button, joining, live, id, connected, peers, failed) {
    const state = joining ? 'joining' : live === undefined ? 'off' : live ? 'live' : 'muted';
    controls.dataset.mic = state;
    document.body.dataset.voice = state;
    button.textContent = t(joining ? 'callBusy' : live === undefined ? 'callJoin' : live ? 'callMute' : 'callUnmute');
    status.hidden = joining || live === undefined;
    status.textContent = !peers ? t('callWaiting') : !connected ? t(failed ? 'callFailed' : 'callLinking') : t('callConnected') + ' ' + connected + '/' + peers;
    if (active === id || joining) return;
    clearTimeout(timer);
    active = id;
    if (id) {
      failures = 0;
      timer = setTimeout(() => refresh(id), 0);
    }
  }
  const call = window.trainCall(controls, send, msg => toast(msg), false, { keepAudio: true, exit: t('callExit'), paint });
  controls.prepend(status);
  crownVoice = { owner, controls, call };
  return controls;
}
