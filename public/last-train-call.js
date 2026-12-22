// Explicit opt-in, audio-only WebRTC. One offerer per pair, with complete ICE descriptions.
window.trainCall = function (controls, signal, note) {
  let stream,
    session,
    joining = false,
    enabled = true,
    pending = false,
    epoch = 0,
    chain = Promise.resolve();
  const peers = new Map();
  const action = document.createElement('button'),
    exit = document.createElement('button');
  controls.append(action, exit);
  exit.textContent = 'Leave voice';
  function paint() {
    action.disabled = joining || !enabled;
    action.textContent = joining
      ? 'Joining…'
      : stream
        ? (stream.getAudioTracks()[0].enabled ? 'Mute' : 'Unmute') +
          ' · ' +
          Array.from(peers.values()).filter((p) => p.pc.connectionState === 'connected').length
        : 'Join voice';
    exit.hidden = !stream;
  }
  function drop(id) {
    const p = peers.get(id);
    p.pc.close();
    p.audio.srcObject = null;
    p.audio.remove();
    peers.delete(id);
  }
  function stop() {
    epoch++;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    for (const id of peers.keys()) drop(id);
    joining = pending = false;
    session = null;
    paint();
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', leave);
  }
  function onHide() {
    if (document.hidden) leave();
  }
  function leave() {
    const old = session;
    stop();
    if (old) signal({ op: 'leave', session: old }).catch(() => {});
  }
  exit.onclick = leave;
  action.onclick = async () => {
    if (stream) {
      const track = stream.getAudioTracks()[0];
      track.enabled = !track.enabled;
      peers.forEach(({ audio }) => audio.play().catch(() => {}));
      paint();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection)
      return note('Voice unavailable. You can still type.');
    const token = ++epoch;
    document.addEventListener('visibilitychange', onHide);
    joining = true;
    paint();
    window.addEventListener('pagehide', leave);
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      if (token !== epoch) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = media;
      session = crypto.randomUUID();
      pending = true;
      stream.getAudioTracks()[0].onended = leave;
      await signal({ op: 'join', session });
      if (token !== epoch) return;
      joining = false;
      paint();
    } catch {
      if (token === epoch) {
        leave();
        note('Could not join voice. Check microphone access or type below.');
      }
    }
  };
  async function exchange(p, id, description) {
    const token = epoch;
    if (description) await p.pc.setRemoteDescription(description);
    if (description?.type === 'answer') return;
    await p.pc.setLocalDescription();
    if (p.pc.iceGatheringState !== 'complete')
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 2500);
        p.pc.onicegatheringstatechange = () => {
          if (p.pc.iceGatheringState === 'complete') {
            clearTimeout(timer);
            resolve();
          }
        };
      });
    if (!p.pc.localDescription?.sdp.includes('candidate:')) throw Error('No voice route');
    const data = { op: 'signal', session, to: id, peer: p.peer, description: p.pc.localDescription.toJSON() };
    const send = () => (token === epoch && peers.get(id) === p ? signal(data) : null);
    chain = chain.catch(() => {}).then(send);
    await chain;
  }
  function sync(s) {
    enabled = s.canTalk && s.remainingMs > Date.now() - s.receivedAt;
    if (!enabled) {
      stop();
      return;
    }
    if (!stream || joining) {
      paint();
      return;
    }
    if (s.calls?.[s.meId] !== session) {
      if (!pending) stop();
      return;
    }
    pending = false;
    for (const [id, p] of peers) if (s.calls[id] !== p.peer) drop(id);
    for (const [id, peer] of Object.entries(s.calls)) {
      if (id === s.meId) continue;
      let p = peers.get(id);
      const fail = () => {
        if (peers.get(id) === p) note('Voice link failed. Leave and rejoin voice or use text.');
      };
      if (!p) {
        let pc;
        try {
          pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, ...(s.turn ? [s.turn] : [])],
          });
        } catch {
          leave();
          note('Voice configuration unavailable. Use text.');
          return;
        }
        const audio = document.createElement('audio');
        audio.autoplay = true;
        audio.playsInline = true;
        controls.append(audio);
        p = { pc, audio, peer };
        peers.set(id, p);
        pc.onconnectionstatechange = () => {
          paint();
          if (pc.connectionState === 'failed') fail();
        };
        pc.ontrack = (e) => {
          audio.srcObject = e.streams[0];
          audio.play().catch(() => note('Tap Mute or Unmute to enable playback.'));
        };
        pc.addTrack(stream.getAudioTracks()[0], stream);
        if (s.meId < id) exchange(p, id).catch(fail);
      }
      const desc = s.inbox[id];
      if (!p.received && desc?.session === peer) {
        p.received = true;
        exchange(p, id, desc).catch(fail);
      }
    }
    paint();
  }
  paint();
  return { sync, leave, stop };
};
