// Explicit opt-in, audio-only WebRTC. One offerer per pair, with complete ICE descriptions.
window.trainCall = function (controls, signal, note, privateTeam = false, options = {}) {
  let cloud, stream,
    session,
    joining = false,
    enabled = true,
    pending = false,
    epoch = 0,
    chain = Promise.resolve();
  const peers = new Map();
  // Meter the existing tracks locally. Nothing is recorded or sent to the game server.
  let context, local;
  function meter(media) {
    if (!context) return;
    try {
      const source = context.createMediaStreamSource(media),
        analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const samples = new Float32Array(analyser.fftSize),
        track = media.getAudioTracks()[0];
      let until = 0,
        peak = 0;
      return {
        read(now, bars) {
          if (!track.enabled || track.muted || track.readyState !== 'live') return 0;
          analyser.getFloatTimeDomainData(samples);
          // The seven bars show consecutive slices of the same local audio buffer.
          let power = 0;
          for (let i = 0; i < bars.length; i++) {
            const start = Math.floor((i * samples.length) / bars.length);
            const end = Math.floor(((i + 1) * samples.length) / bars.length);
            let sum = 0;
            for (let j = start; j < end; j++) sum += samples[j] * samples[j];
            power += sum;
            bars[i] = Math.sqrt(sum / (end - start));
          }
          const rms = Math.sqrt(power / samples.length);
          if (rms > 0.014) until = now + 210;
          peak = Math.max(peak * 0.72, Math.min(1, rms * 10));
          return now < until ? Math.max(0.16, peak) : 0;
        },
        close() {
          source.disconnect();
          analyser.disconnect();
        },
      };
    } catch {
      return null;
    }
  }
  function level(id, own, now, bars) {
    return (own ? local : peers.get(id)?.meter)?.read(now, bars) || 0;
  }
  const action = document.createElement('button'),
    exit = document.createElement('button');
  action.classList.add('voice-toggle');
  exit.classList.add('voice-exit');
  const trainVoice = controls.matches('.team-voice, .floor-controls');
  controls.append(action, exit);
  exit.textContent = options.exit || 'Leave voice';
  function paint() {
    action.disabled = joining || !enabled;
    if (privateTeam || trainVoice) controls.dataset.mic = !stream ? 'off' : stream.getAudioTracks()[0].enabled ? 'live' : 'muted';
    const connected = Array.from(peers.values()).filter((p) => p.pc ? p.pc.connectionState === 'connected' : !!p.remote).length;
    // Last Train keeps the disconnect action with the listening-only controls.
    exit.hidden = !stream || (trainVoice && controls.dataset.mic === 'live');
    if (options.paint) {
      options.paint(action, joining, stream?.getAudioTracks()[0].enabled, session, connected, peers.size, Array.from(peers.values()).some(p => p.failed));
      return;
    }
    action.textContent = joining
      ? 'Joining…'
      : stream
        ? (stream.getAudioTracks()[0].enabled ? 'Mute' : 'Unmute') +
          ' · ' +
          connected
        : privateTeam ? 'Open team mic' : 'Join voice';
  }
  function drop(id) {
    const p = peers.get(id);
    p.meter?.close();
    p.pc?.close();
    p.remote?.detach(p.audio);
    p.audio.srcObject = null;
    p.audio.remove();
    peers.delete(id);
  }
  function stop() {
    epoch++;
    const old=cloud;
    cloud=null;
    old?.room.disconnect().catch(()=>{});
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    for (const id of peers.keys()) drop(id);
    local?.close();
    local = null;
    context?.close().catch(() => {});
    context = null;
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
      if(cloud){
        const current=cloud;
        current.room.startAudio().catch(()=>{});
        const publication=current.publication;
        (track.enabled?publication.unmute():publication.mute()).catch(()=>{
          if(cloud===current){leave();note('Voice disconnected. Please rejoin.')}
        });
      }
      peers.forEach(({ audio }) => audio.play().catch(() => {}));
      paint();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection)
      return note(privateTeam ? 'Voice unavailable on this device.' : 'Voice unavailable. You can still type.');
    const token = ++epoch;
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
      context.resume().catch(() => {});
    } catch {
      /* Voice can still work without a visual meter. */
    }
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
      local = meter(media);
      session = crypto.randomUUID();
      pending = true;
      stream.getAudioTracks()[0].onended = leave;
      const joined=await signal({ op: 'join', session });
      if(token!==epoch)return;
      if(joined?.livekit)await connectCloud(joined,token);
      if (token !== epoch) return;
      joining = false;
      paint();
    } catch {
      if (token === epoch) {
        const acquired=!!stream;
        leave();
        if(acquired)return note('Voice could not connect. Please try again.');
        note(privateTeam ? 'Check microphone access and try again.' : 'Could not join voice. Check microphone access or type below.');
      }
    }
  };
  function audioElement(){
    const audio=document.createElement('audio');
    audio.autoplay=true;
    audio.playsInline=true;
    ((privateTeam||options.keepAudio)?document.body:controls).append(audio);
    return audio;
  }
  function syncCloud(s){
    const {room}=cloud;
    // Scope playback AND publication to seats still authorized by the game.
    const allowed=Object.entries(s.calls).filter(([id])=>id!==s.meId);
    const key=JSON.stringify(allowed);
    if(cloud.key!==key){
      cloud.key=key;
      room.localParticipant.setTrackSubscriptionPermissions(false,allowed.map(([id,peer])=>({
        participantIdentity:id+':'+peer,allowAll:true,
      })));
    }
    for(const [id,p] of peers)if(s.calls[id]!==p.peer)drop(id);
    for(const [id,peer] of allowed){
      let p=peers.get(id);
      if(!p){
        p={peer,audio:audioElement()};
        peers.set(id,p);
      }
      const participant=room.remoteParticipants.get(id+':'+peer);
      const remote=participant?.getTrackPublication(cloud.source)?.track;
      if(remote===p.remote)continue;
      p.meter?.close();
      p.remote?.detach(p.audio);
      p.remote=remote;
      p.meter=null;
      if(remote){
        remote.attach(p.audio);
        p.meter=meter(new MediaStream([remote.mediaStreamTrack]));
        p.audio.play().catch(()=>{if(peers.get(id)===p)note('Tap Mute or Unmute to enable playback.')});
      }
    }
    cloud.state=s;
    paint();
  }
  async function connectCloud(joined,token){
    const {Room,RoomEvent,Track}=await import('/vendor/livekit.js');
    if(token!==epoch)return;
    const room=new Room({disconnectOnPageLeave:true});
    const current=cloud={room,source:Track.Source.Microphone,state:joined};
    const refresh=()=>{if(cloud===current)syncCloud(current.state)};
    room.on(RoomEvent.TrackSubscribed,refresh);
    room.on(RoomEvent.TrackUnsubscribed,refresh);
    room.on(RoomEvent.ParticipantDisconnected,refresh);
    room.on(RoomEvent.Reconnecting,()=>{if(cloud===current)note('Reconnecting voice…')});
    room.on(RoomEvent.Reconnected,()=>{
      if(cloud!==current)return;
      current.key=null;refresh();note('Voice reconnected');
    });
    room.on(RoomEvent.Disconnected,()=>{
      if(cloud===current){leave();note('Voice disconnected. Please rejoin.')}
    });
    await room.connect(joined.livekit.url,joined.livekit.token);
    if(token!==epoch){await room.disconnect();return}
    syncCloud(joined);
    current.publication=await room.localParticipant.publishTrack(stream.getAudioTracks()[0],{
      source:current.source,dtx:true,red:true,
    });
  }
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
    if(cloud)return syncCloud(s);
    for (const [id, p] of peers) if (s.calls[id] !== p.peer) drop(id);
    for (const [id, peer] of Object.entries(s.calls)) {
      if (id === s.meId) continue;
      let p = peers.get(id);
      const fail = () => {
        if (peers.get(id) !== p) return;
        p.failed = true;
        paint();
        note(privateTeam ? 'Voice link failed. Leave and rejoin.' : 'Voice link failed. Leave and rejoin voice or use text.');
      };
      if (!p) {
        let pc;
        try {
          pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, ...(s.turn ? [s.turn] : [])],
          });
        } catch {
          leave();
          note(privateTeam ? 'Voice unavailable.' : 'Voice configuration unavailable. Use text.');
          return;
        }
        const audio=audioElement();
        p = { pc, audio, peer };
        peers.set(id, p);
        pc.onconnectionstatechange = () => {
          paint();
          if (pc.connectionState === 'failed') fail();
        };
        pc.ontrack = (e) => {
          if (peers.get(id) !== p) return;
          audio.srcObject = e.streams[0];
          p.meter?.close();
          p.meter = meter(audio.srcObject);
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
  return { sync, leave, stop, level, tracks: () => Array.from(peers, ([id,p]) => [id,p.audio]) };
};
