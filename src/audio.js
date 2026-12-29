// ---- sound: synthesised live with the Web Audio API; voice clips and the Crown Clash attack sounds are small mp3 files ----
const SAMPLE_GAIN = 0.3;   // the files are mastered hot (about -17.5 LUFS): this sits the hits a little above the synthesised ones
const SND = (() => {
  let ctx = null, master = null, sfxBus = null, musBus = null, noiseBuf = null;
  let mode = 1;   // 0 = off, 1 = sound effects, 2 = effects + background music
  try { const m = localStorage.getItem('sct-snd'); if (m === '0' || m === '1' || m === '2') mode = +m; } catch {}
  const lastPlayed = {};
  let musicTimer = null, nextT = 0, stepI = 0;

  function build(c) {
    master = c.createGain(); master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
    master.connect(comp); comp.connect(c.destination);
    sfxBus = c.createGain(); sfxBus.connect(master);
    musBus = c.createGain(); musBus.gain.value = 0; musBus.connect(master);
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC({ latencyHint: 'interactive' }); build(ctx); } catch { try { ctx = new AC(); build(ctx); } catch { ctx = null; return null; } }
      try { navigator.audioSession && (navigator.audioSession.type = 'playback'); } catch {}   // iOS 16.4+: sound even with the silent switch on
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});   // also covers iOS's 'interrupted' state (calls, Siri, app switches)
    return ctx;
  }
  // iOS keeps WebAudio muted behind the ringer switch unless a media element is playing: a silent looping clip fixes that
  let keepAlive = null;
  function silentClip() {
    if (keepAlive) return;
    try {
      const n = 800, b = new Uint8Array(44 + n); const dv = new DataView(b.buffer), w = (o, str) => [...str].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
      dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); w(36, 'data'); dv.setUint32(40, n, true); b.fill(128, 44);
      keepAlive = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); keepAlive.loop = true; keepAlive.volume = 0.01;
      keepAlive.play().catch(() => { keepAlive = null; });
    } catch { keepAlive = null; }
  }

  // building blocks
  function tone({ f = 440, f2 = null, type = 'sine', at = 0, dur = 0.15, vol = 0.2, attack = 0.005, bus = sfxBus, lp = 0 }) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); node = fl; }
    node.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise({ at = 0, dur = 0.1, vol = 0.2, type = 'bandpass', f = 2000, f2 = null, q = 1, attack = 0.003, bus = sfxBus }) {
    const t = ctx.currentTime + at, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(bus); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  // a voice-like vowel: a buzzing source shaped by two resonances (formants)
  function vowel({ f = 220, f2 = null, at = 0, dur = 0.12, vol = 0.2, a = 800, b = 1300, attack = 0.012, bus = sfxBus }) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    [[a, 1], [b, 0.6]].forEach(([fc, gain]) => { const bp = ctx.createBiquadFilter(), gg = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = fc; bp.Q.value = 6; gg.gain.value = gain; o.connect(bp); bp.connect(gg); gg.connect(g); });
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
  }
  // a soft bell: the note plus two quieter overtones that die away faster
  function bell({ f = 880, at = 0, dur = 0.6, vol = 0.1, bus = sfxBus }) {
    tone({ f, at, dur, vol, type: 'sine', bus }); tone({ f: f * 2.01, at, dur: dur * 0.6, vol: vol * 0.35, type: 'sine', bus }); tone({ f: f * 3.02, at, dur: dur * 0.3, vol: vol * 0.15, type: 'sine', bus });
  }
  const rnd = (a, b) => a + Math.random() * (b - a);

  // One continuous rise follows the wind-up. Schedule on the audio clock so a
  // slow frame can't bunch up the sparks, blade harmonics or ice chimes.
  function charge(style = 'seal', tier = 1, ms = 700) {
    const bus = ctx.createGain(), t = ctx.currentTime, dur = Math.max(0.12, ms / 1000), end = t + dur;
    bus.connect(sfxBus);
    bus.gain.setValueAtTime(0.001, t);
    bus.gain.linearRampToValueAtTime(.42, t + Math.min(.06, dur * .18));
    bus.gain.linearRampToValueAtTime(.92, Math.max(t + .07, end - .025));
    bus.gain.linearRampToValueAtTime(0.0001, end + .03);
    const pitch = 1 + (tier - 1) * .08;
    const glide = (param, from, to) => {
      param.setValueAtTime(Math.max(20, from), t);
      param.exponentialRampToValueAtTime(Math.max(20, to * pitch), end);
    };
    const layer = (src, vol, output = src) => {
      const g = ctx.createGain();
      g.gain.value = vol;
      output.connect(g); g.connect(bus); src.start(t); src.stop(end + .035);
    };
    const hum = (from, to, vol, type = 'triangle', lp = 0) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      glide(osc.frequency, from, to);
      if (lp) {
        const fl = ctx.createBiquadFilter();
        fl.type = 'lowpass'; fl.frequency.value = lp;
        osc.connect(fl); layer(osc, vol, fl);
      } else layer(osc, vol);
    };
    const rush = (from, to, vol, q = 1) => {
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
      src.buffer = noiseBuf; src.loop = true;
      filter.type = 'bandpass'; filter.Q.value = q;
      glide(filter.frequency, from, to);
      src.connect(filter); layer(src, vol, filter);
    };
    const sparks = (count, freq, vol = .30) => {
      for (let i = 0; i < count; i++) noise({ bus, at: dur * Math.sqrt((i + .25) / count),
        dur: .075, f: freq * rnd(.75, 1.3), f2: 1200, vol, q: .8 });
    };
    const shimmer = (base, vol = .18) => [1, 1.5, 2, 2.5].forEach((ratio, i) =>
      bell({ bus, at: dur * [.04, .34, .58, .78][i], f: base * ratio * pitch, vol, dur: .48 }));
    switch (style) {
      case 'dragon':
        rush(300, 2700, .34, .9); hum(115, 520, .20, 'sawtooth', 1400); hum(68, 175, .18, 'sine'); sparks(9, 3600, .30); break;
      case 'cannon':
        rush(1050, 4200, .28, 1.1); hum(82, 235, .20, 'sawtooth', 900); sparks(13, 4600, .32); break;
      case 'ice':
        rush(950, 4600, .24, 2.4); hum(440, 980, .16, 'sine'); hum(660, 1480, .09, 'triangle'); shimmer(660, .20); break;
      case 'kitsune':
        rush(520, 2900, .22, 1.8); hum(220, 680, .18, 'sine'); hum(330, 1020, .11, 'triangle'); shimmer(494, .20); break;
      case 'katana': case 'ninja': case 'swords': {
        const base = { katana: 540, ninja: 740, swords: 390 }[style];
        rush(720, 5200, .26, 1.8); hum(base, base * 1.58, .17, 'triangle');
        hum(base * 2.5, base * 3.1, .09, 'sine');
        if (style === 'swords') shimmer(base, .18);
        if (style === 'ninja') sparks(7, 5200, .26);
        if (style === 'katana') bell({ bus, at: dur * .06, f: 1480 * pitch, vol: .16, dur: .55 });
        break;
      }
      case 'thunder':
        hum(68, 285, .22, 'sawtooth', 950); rush(340, 2200, .34, .9); sparks(12, 5200, .34); break;
      case 'ufo': {
        // Classic sci-fi oscillating saucer charge with pitch wobble + rising plasma sweep
        const osc = ctx.createOscillator(), lfo = ctx.createOscillator(), lfoG = ctx.createGain();
        osc.type = 'sawtooth'; glide(osc.frequency, 190, 960);
        lfo.frequency.setValueAtTime(7, t); lfo.frequency.linearRampToValueAtTime(19, end);
        lfoG.gain.value = 38; lfo.connect(lfoG); lfoG.connect(osc.frequency);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; glide(lp.frequency, 700, 3200);
        osc.connect(lp); layer(osc, .18, lp); lfo.start(t); lfo.stop(end + .03);
        hum(182, 990, .14, 'sine'); rush(600, 3800, .20, 2.2);
        break;
      }
      case 'blackhole':
        rush(3000, 280, .36, 1.1); hum(460, 62, .24, 'sawtooth', 1200); hum(125, 680, .14, 'sine'); break;
      case 'shark': case 'kraken':
        rush(180, 1550, .40, .85); hum(78, style === 'shark' ? 340 : 210, .22, 'triangle');
        for (let i = 0; i < 6; i++) tone({ bus, at: dur * i / 7, f: rnd(260, 520), f2: 1050, vol: .14, dur: .16 });
        break;
      case 'wolf':
        vowel({ bus, f: 205, f2: 560, a: 560, b: 1220, dur, attack: dur * .5, vol: .26 });
        hum(165, 510, .18, 'triangle'); rush(360, 1750, .22); break;
      case 'cards':
        rush(750, 2800, .26, 1.3); sparks(10, 2600, .28); hum(310, 920, .15, 'triangle'); shimmer(523, .14); break;
      case 'fist':
        rush(180, 1350, .36, .85); hum(78, 250, .25, 'sawtooth', 800); hum(55, 130, .18, 'sine'); break;
      case 'eagle':
        rush(580, 3800, .32, 1.2); hum(420, 1280, .16, 'triangle'); bell({ bus, at: dur * .25, f: 1180 * pitch, vol: .12, dur: .35 }); break;
      case 'meteors':
        rush(280, 2300, .36, .9); hum(85, 380, .20, 'sawtooth', 1100); sparks(10, 2700, .30); break;
      case 'comet':
        rush(440, 3600, .34, 1.1); hum(175, 980, .17, 'triangle'); shimmer(587, .14); break;
      default: // card seal when the recorded summon isn't ready
        hum(196, 392, .16, 'sine'); shimmer(392, .18);
    }
    return () => {
      const now = bus.context.currentTime, level = bus.gain.value;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(level, now);
      bus.gain.linearRampToValueAtTime(0, now + .015);
    };
  }

  // Step 6: crisp, full-bodied element-matched cast/release whoosh right as the spell or weapon fires.
  function cast(style = 'dragon', tier = 1) {
    const pitch = 1 + (tier - 1) * .09, boost = 1 + (tier - 1) * .12;
    const bus = ctx.createGain(), t = ctx.currentTime, dur = .36, end = t + dur;
    bus.connect(sfxBus);
    bus.gain.setValueAtTime(0.001, t);
    bus.gain.linearRampToValueAtTime(.92 * boost, t + .03);
    bus.gain.linearRampToValueAtTime(.68 * boost, t + dur * .58);
    bus.gain.linearRampToValueAtTime(0.0001, end);
    const sweepNoise = (f0, f1, vol, q = 1, type = 'bandpass', d = dur) => {
      const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf; src.loop = true;
      fl.type = type; fl.Q.value = q;
      fl.frequency.setValueAtTime(Math.max(40, f0), t);
      fl.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + d);
      g.gain.value = vol;
      src.connect(fl); fl.connect(g); g.connect(bus);
      src.start(t, Math.random()); src.stop(t + d + .03);
    };
    const sweepTone = (f0, f1, vol, type = 'triangle', d = dur * .9, lp = 0) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(25, f0), t);
      o.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + d);
      g.gain.value = vol;
      if (lp) {
        const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp;
        o.connect(fl); fl.connect(g);
      } else o.connect(g);
      g.connect(bus); o.start(t); o.stop(t + d + .03);
    };
    switch (style) {
      case 'dragon': case 'meteors': case 'comet':
        sweepNoise(360, 3100 * pitch, .46, .8);
        sweepTone(210 * pitch, 64, .32, 'sawtooth', dur * .85, 1100);
        sweepNoise(2800, 1100, .24, .7, 'highpass', .18);
        break;
      case 'cannon':
        sweepNoise(2100, 140, .50, .7, 'lowpass', .34);
        sweepTone(155 * pitch, 40, .42, 'sine', .34);
        break;
      case 'ice':
        sweepNoise(1200, 5600 * pitch, .38, 1.6);
        sweepTone(1180 * pitch, 2480 * pitch, .22, 'sine', .28);
        bell({ bus, f: 1760 * pitch, at: .02, dur: .3, vol: .24 });
        break;
      case 'katana': case 'ninja': case 'swords':
        sweepNoise(1400, 6200 * pitch, .44, 1.4);
        sweepTone(1180 * pitch, 440, .26, 'triangle', .24);
        sweepTone(2240 * pitch, 1520, .14, 'sine', .22);
        break;
      case 'thunder':
        sweepNoise(3200, 750, .48, .7, 'highpass', .26);
        sweepTone(880 * pitch, 125, .32, 'sawtooth', .28, 2600);
        break;
      case 'ufo':
        sweepTone(980 * pitch, 210, .30, 'sawtooth', .32, 3000);
        sweepTone(1480 * pitch, 340, .20, 'sine', .30);
        sweepNoise(2600, 720, .30, 1.6);
        break;
      case 'blackhole':
        sweepNoise(2600, 160, .48, .9);
        sweepTone(320, 44, .38, 'sawtooth', .36, 800);
        break;
      case 'shark': case 'kraken':
        sweepNoise(240, 2300, .50, .7);
        sweepTone(150, 58, .32, 'triangle', .32);
        break;
      case 'kitsune':
        sweepNoise(850, 3800, .36, 1.3);
        sweepTone(580 * pitch, 1180 * pitch, .20, 'sine', .28);
        bell({ bus, f: 880 * pitch, dur: .34, vol: .24 });
        bell({ bus, f: 1320 * pitch, at: .04, dur: .30, vol: .18 });
        break;
      case 'cards':
        sweepNoise(1600, 5200, .42, 1.2);
        for (let i = 0; i < 3; i++) noise({ bus, at: i * .04, dur: .10, vol: .36, type: 'bandpass', f: 1800 + i * 600, f2: 4600, q: 1.4 });
        sweepTone(680 * pitch, 1480 * pitch, .22, 'triangle', .24);
        break;
      case 'fist':
        sweepNoise(1900, 220, .50, .7, 'lowpass', .34);
        sweepTone(190, 54, .38, 'triangle', .34);
        break;
      default: // eagle, wolf
        sweepNoise(420, 3600 * pitch, .46, .9);
        sweepTone(540 * pitch, 175, .26, 'triangle', .28);
    }
  }

  // Each creature has its own call, and the storm and the black hole their own weather. Friendly rather than
  // frightening: vowels and little melodies instead of a shared recorded roar.
  const VOICED = ['dragon', 'wolf', 'kitsune', 'eagle', 'shark', 'kraken', 'ninja', 'thunder', 'blackhole'];
  function voice(style = 'dragon', tier = 1) {
    const low = 1 - (tier - 1) * .10, big = 1 + (tier - 1) * .10;   // stronger tiers sound larger
    // pts: [time, pitch] pairs the call glides through; a and b: the mouth's two resonances
    const call = ({ pts, a, b, vol, at = 0, type = 'sawtooth', wobble = 0, rate = 6, rasp = 0, q = 5 }) => {
      const t = ctx.currentTime + at, dur = pts[pts.length - 1][0], o = ctx.createOscillator(), g = ctx.createGain(), mouth = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(pts[0][1] * low, t);
      for (const [when, f] of pts.slice(1)) o.frequency.exponentialRampToValueAtTime(f * low, t + when);
      const sway = (hz, depth, param) => { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = hz; d.gain.value = depth; l.connect(d); d.connect(param); l.start(t); l.stop(t + dur + .05); };
      if (wobble) sway(rate, wobble, o.frequency);
      if (rasp) sway(27, rasp, mouth.gain);
      [[a, 1], [b, .55]].forEach(([f, level]) => { const fl = ctx.createBiquadFilter(), lg = ctx.createGain(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; lg.gain.value = level; o.connect(fl); fl.connect(lg); lg.connect(mouth); });
      const loud = vol * big, rise = Math.min(.09, dur * .22);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + rise);
      g.gain.setValueAtTime(loud, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      mouth.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + .05);
    };
    const bubble = (at, f, vol = .2) => tone({ at, f: f * low, f2: f * 2.3 * low, dur: .085, vol, type: 'sine', attack: .008 });
    switch (style) {
      case 'dragon':   // a warm rolling growl with a temple-bell shine on top
        call({ pts: [[0, 92], [.28, 158], [.62, 132], [1.05, 78]], a: 430, b: 1050, vol: .95, rasp: .5, wobble: 5, rate: 9 });
        call({ pts: [[0, 184], [.28, 318], [1.0, 158]], a: 620, b: 1500, vol: .34, rasp: .35 });
        noise({ dur: .95, vol: .13, type: 'bandpass', f: 500, f2: 1500, q: .8, attack: .2 });
        [523, 784, 1047].forEach((f, i) => bell({ at: .18 + i * .11, f, vol: .09, dur: .7 }));
        break;
      case 'wolf':   // awoo
        call({ pts: [[0, 250], [.24, 505], [.72, 480], [1.15, 330]], a: 500, b: 980, vol: .34, wobble: 9, rate: 5.5, type: 'triangle', q: 2.4 });
        call({ pts: [[0, 250], [.24, 505], [.72, 480], [1.15, 330]], a: 560, b: 1250, vol: .16, wobble: 9, rate: 5.5 });
        noise({ dur: .9, vol: .05, type: 'bandpass', f: 900, f2: 1500, q: 1.2, attack: .2 });
        break;
      case 'kitsune':   // two quick yips, then foxfire fluttering away
        [[0, 1], [.17, 1.16]].forEach(([at, k]) => call({ at, pts: [[0, 560 * k], [.05, 1080 * k], [.14, 690 * k]], a: 1050, b: 2300, vol: .85, q: 3 }));
        for (let i = 0; i < 7; i++) noise({ at: .30 + i * .075, dur: .10, vol: .17 - i * .016, type: 'bandpass', f: 1100 + (i % 2) * 500, f2: 2600, q: 1.1, attack: .03 });
        bell({ at: .30, f: 1319, vol: .10, dur: .6 });
        break;
      case 'eagle':   // a clear falling cry
        call({ pts: [[0, 1500], [.07, 2350], [.32, 2050], [.62, 1320]], a: 2100, b: 3300, vol: .60, rasp: .4, q: 2 });
        call({ pts: [[0, 750], [.07, 1175], [.32, 1025], [.62, 660]], a: 1250, b: 2300, vol: .32, rasp: .3, q: 2 });
        break;
      case 'shark':   // chomp, chomp, gulp
        [0, .19].forEach((at, i) => {
          noise({ at, dur: .06, vol: .80, type: 'bandpass', f: 1500 - i * 250, q: 1.6 });
          tone({ at, f: 330 * low, f2: 120, dur: .13, vol: .58, type: 'triangle' });
        });
        call({ at: .38, pts: [[0, 130], [.09, 230], [.2, 105]], a: 420, b: 850, vol: 1.3, q: 3 });
        bubble(.60, 420); bubble(.70, 560, .15);
        break;
      case 'kraken':   // a run of bubbles, then a little underwater giggle
        for (let i = 0; i < 8; i++) bubble(i * .055 + rnd(0, .02), 250 + i * 48 + rnd(-20, 20), .24);
        [0, .13, .26, .40].forEach((at, i) => call({ at: .42 + at, pts: [[0, 350 - i * 14], [.04, 450 - i * 18], [.11, 300 - i * 12]], a: 640, b: 1150, vol: .62, type: 'triangle', q: 2 }));
        bubble(.98, 480, .16); bubble(1.06, 640, .12);
        break;
      case 'ninja':   // "hup!" and a puff of smoke
        call({ pts: [[0, 270], [.05, 390], [.15, 230]], a: 720, b: 1250, vol: 1.7, q: 3 });
        noise({ at: .12, dur: .40, vol: .50, type: 'lowpass', f: 2200, f2: 260, q: .6, attack: .02 });
        noise({ at: .02, dur: .22, vol: .28, type: 'bandpass', f: 2400, f2: 6000, q: 1.6 });
        break;
      case 'thunder':   // the vortex: a deep roll that comes round and round
        [0, .27, .56, .88].forEach((at, i) => noise({ at, dur: .60, vol: (.42 - i * .07) * big, type: 'lowpass', f: 520 - i * 70, f2: 90, q: .8, attack: .10 }));
        call({ pts: [[0, 62], [.4, 88], [1.4, 44]], a: 170, b: 340, vol: .58, wobble: 7, rate: 3.6, q: 1.4 });
        noise({ dur: 1.25, vol: .09, type: 'bandpass', f: 420, f2: 1100, q: 2.5, attack: .35 });
        break;
      case 'blackhole':   // space folding in on itself
        call({ pts: [[0, 210], [.5, 96], [1.25, 46]], a: 260, b: 620, vol: .75, wobble: 8, rate: 4.4, q: 1.6 });
        noise({ dur: 1.15, vol: .20, type: 'bandpass', f: 1900, f2: 150, q: 1.6, attack: .25 });
        bell({ at: .12, f: 392, vol: .09, dur: 1.0 });
    }
  }

  // Step 7: dying-down elemental aftermath tail that trails off on the struck cards.
  function aftermath(style = 'dragon', tier = 1) {
    const pitch = 1 + (tier - 1) * .08;
    switch (style) {
      case 'dragon': case 'cannon': case 'meteors': case 'comet': case 'fist':
        R.embers();
        break;
      case 'ice':
        for (let i = 0; i < 5; i++) bell({ at: .12 + i * .13 + rnd(0, .03), f: (1180 + i * 240) * pitch, vol: .19 - i * .024, dur: .46 });
        noise({ at: .10, dur: .85, vol: .18, type: 'bandpass', f: 3800, f2: 1600, q: 1.4 });
        break;
      case 'thunder': case 'ufo':
        for (let i = 0; i < 8; i++) noise({ at: .10 + i * .09 + rnd(0, .04), dur: .065, vol: .26 - i * .024, type: 'highpass', f: rnd(2400, 5400) });
        tone({ at: .10, f: (style === 'ufo' ? 540 : 190) * pitch, f2: 75, dur: .65, vol: .18, type: 'sawtooth', lp: 1050 });
        break;
      case 'katana': case 'ninja': case 'swords':
        bell({ at: .08, f: 1320 * pitch, vol: .22, dur: .85 });
        bell({ at: .16, f: 1980 * pitch, vol: .14, dur: .70 });
        noise({ at: .08, dur: .55, vol: .14, type: 'bandpass', f: 3400, f2: 1400, q: 1.8 });
        break;
      case 'shark': case 'kraken':
        noise({ at: .10, dur: .90, vol: .24, type: 'bandpass', f: 1500, f2: 320, q: .75 });
        for (let i = 0; i < 5; i++) tone({ at: .16 + i * .12, f: rnd(240, 420), f2: rnd(620, 960), vol: .15, dur: .14 });
        break;
      case 'kitsune': case 'blackhole':
        tone({ at: .10, f: style === 'blackhole' ? 145 : 440 * pitch, f2: style === 'blackhole' ? 42 : 220, dur: .90, vol: .22, type: 'sine' });
        bell({ at: .18, f: (style === 'blackhole' ? 660 : 880) * pitch, vol: .18, dur: .78 });
        break;
      default: // eagle, wolf, cards
        noise({ at: .10, dur: .72, vol: .20, type: 'bandpass', f: 1900, f2: 450, q: 1.0 });
        bell({ at: .16, f: 988 * pitch, vol: .15, dur: .55 });
    }
  }

  // sound effects
  const R = {
    charge, cast, aftermath, voice,
    tap: () => tone({ f: 1500, f2: 1100, dur: 0.035, vol: 0.045, type: 'triangle' }),
    place: () => { noise({ dur: 0.07, vol: 0.24, type: 'lowpass', f: 1400, q: 0.7 }); tone({ f: 190, f2: 80, dur: 0.1, vol: 0.32 }); },
    lift: () => { noise({ dur: 0.06, vol: 0.1, type: 'highpass', f: 3000, f2: 5000 }); tone({ f: 520, f2: 900, dur: 0.07, vol: 0.06, type: 'triangle' }); },
    return: () => { noise({ dur: 0.08, vol: 0.13, type: 'bandpass', f: 2600, f2: 1200, q: 1.2 }); tone({ f: 700, f2: 380, dur: 0.09, vol: 0.08, type: 'triangle' }); },
    flip: () => { noise({ dur: 0.14, vol: 0.22, type: 'bandpass', f: 1000, f2: 4200, q: 1.1 }); tone({ f: 2400, f2: 1800, at: 0.12, dur: 0.03, vol: 0.06, type: 'square', lp: 4000 }); },
    shuffle: () => {
      for (let i = 0; i < 16; i++) noise({ at: i * 0.038 + rnd(0, 0.01), dur: 0.05, vol: rnd(0.09, 0.16), type: 'bandpass', f: rnd(2200, 4700), q: 1.5 });
      tone({ f: 170, f2: 90, at: 0.66, dur: 0.1, vol: 0.22 }); noise({ at: 0.66, dur: 0.06, vol: 0.18, type: 'lowpass', f: 1300 });
    },
    ready: () => { tone({ f: 659, dur: 0.12, vol: 0.16, type: 'triangle' }); tone({ f: 988, at: 0.09, dur: 0.22, vol: 0.16, type: 'triangle' }); tone({ f: 1976, at: 0.09, dur: 0.3, vol: 0.04 }); },
    unready: () => tone({ f: 620, f2: 380, dur: 0.16, vol: 0.14, type: 'triangle' }),
    allready: () => {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone({ f, at: i * 0.07, dur: 0.5, vol: 0.13, type: 'triangle' }));
      tone({ f: 130.8, dur: 0.9, vol: 0.18 }); tone({ f: 196, dur: 0.9, vol: 0.1 }); noise({ at: 0.3, dur: 0.5, vol: 0.05, type: 'highpass', f: 6000 });
    },
    join: () => { tone({ f: 520, f2: 820, dur: 0.1, vol: 0.13 }); tone({ f: 1040, f2: 1640, at: 0.04, dur: 0.08, vol: 0.04 }); },
    leave: () => tone({ f: 520, f2: 300, dur: 0.14, vol: 0.12 }),
    kick: () => { tone({ f: 200, f2: 70, dur: 0.25, vol: 0.3, type: 'sawtooth', lp: 700 }); noise({ dur: 0.15, vol: 0.15, type: 'lowpass', f: 900 }); },
    error: () => { tone({ f: 190, dur: 0.11, vol: 0.14, type: 'square', lp: 900 }); tone({ f: 150, at: 0.13, dur: 0.16, vol: 0.14, type: 'square', lp: 800 }); },
    tear: () => {
      noise({ dur: 0.55, vol: 0.34, type: 'highpass', f: 4200, f2: 900, q: 0.6 });
      for (let i = 0; i < 9; i++) noise({ at: 0.03 + i * 0.055 + rnd(0, 0.02), dur: 0.03, vol: 0.14, type: 'bandpass', f: rnd(1500, 5000), q: 3 });
      tone({ f: 90, f2: 55, at: 0.05, dur: 0.35, vol: 0.18, type: 'sawtooth', lp: 400 });
    },
    // one little sound for every reaction
    emo_laugh: () => {   // ha-ha-ha-ha-ha: breathy bursts on an 'a' vowel that sag in pitch and fade
      [0, 0.12, 0.24, 0.36, 0.48].forEach((at, i) => {
        noise({ at, dur: 0.035, vol: 0.1, type: 'bandpass', f: 2600, q: 1.5 });
        vowel({ f: 330 - i * 14, f2: 290 - i * 16, at: at + 0.012, dur: 0.1, vol: 1.1 - i * 0.14, a: 780, b: 1250 });
      });
      vowel({ f: 250, f2: 200, at: 0.62, dur: 0.22, vol: 0.3, a: 700, b: 1100, attack: 0.05 });
    },
    emo_wow: () => { tone({ f: 260, f2: 980, dur: 0.38, vol: 0.2, type: 'sine' }); tone({ f: 520, f2: 1960, at: 0.02, dur: 0.34, vol: 0.08, type: 'triangle' }); },
    emo_cry: () => [[620, 480], [540, 360]].forEach(([a, b], i) => { tone({ f: a, f2: b, at: i * 0.32, dur: 0.3, vol: 0.09, type: 'sine' }); tone({ f: a * 1.01, f2: b * 1.01, at: i * 0.32 + 0.02, dur: 0.3, vol: 0.05, type: 'sine' }); }),
    emo_cool: () => { tone({ f: 330, f2: 392, dur: 0.18, vol: 0.1, type: 'triangle', lp: 1500 }); tone({ f: 494, at: 0.18, dur: 0.38, vol: 0.1, type: 'triangle', lp: 1500 }); },
    emo_fire: () => { noise({ dur: 0.6, vol: 0.14, type: 'bandpass', f: 600, f2: 3500, q: 0.7 }); for (let i = 0; i < 8; i++) noise({ at: 0.05 + i * 0.06 + rnd(0, 0.02), dur: 0.03, vol: 0.12, type: 'highpass', f: 4500 }); tone({ f: 110, f2: 70, dur: 0.4, vol: 0.12, type: 'sawtooth', lp: 400 }); },
    emo_gg: () => [523, 784, 1047].forEach((f, i) => tone({ f, at: i * 0.1, dur: 0.3, vol: 0.09, type: 'triangle' })),
    emo_ez: () => [392, 523, 659, 784].forEach((f, i) => tone({ f, at: i * 0.07, dur: 0.16, vol: 0.09, type: 'sawtooth', lp: 1800 })),
    emo_gl: () => [784, 988, 1175, 1568].forEach((f, i) => { tone({ f, at: i * 0.08, dur: 0.28, vol: 0.07, type: 'sine' }); tone({ f: f * 2, at: i * 0.08, dur: 0.2, vol: 0.025, type: 'sine' }); }),
    emo_wp: () => { for (let i = 0; i < 11; i++) noise({ at: i * 0.045 + rnd(0, 0.02), dur: 0.05, vol: 0.22, type: 'bandpass', f: rnd(1200, 3200), q: 1.2 }); },
    emo_rip: () => { [196, 185, 175, 147].forEach((f, i) => tone({ f, f2: f * (i === 3 ? 0.9 : 1), at: i * 0.2, dur: i === 3 ? 0.5 : 0.18, vol: 0.1, type: 'sawtooth', lp: 700 })); },
    emo_angry: () => { tone({ f: 95, f2: 70, dur: 0.5, vol: 0.22, type: 'sawtooth', lp: 500 }); noise({ dur: 0.45, vol: 0.16, type: 'lowpass', f: 700 }); for (let i = 0; i < 6; i++) tone({ f: 190, at: i * 0.07, dur: 0.05, vol: 0.09, type: 'square', lp: 500 }); },
    emo_think: () => { tone({ f: 220, f2: 232, dur: 0.5, vol: 0.14, type: 'sine' }); tone({ f: 330, f2: 392, at: 0.5, dur: 0.22, vol: 0.13, type: 'triangle' }); },
    emo_heart: () => {   // lub-dub, then a warm little music-box phrase
      [0, 0.15].forEach((at) => { tone({ f: 110, f2: 55, at, dur: 0.16, vol: 0.22, type: 'sine' }); });
      [659, 784, 988, 1319].forEach((f, i) => bell({ f, at: 0.38 + i * 0.11, dur: i === 3 ? 0.9 : 0.5, vol: 0.075 }));
      tone({ f: 330, at: 0.38, dur: 0.9, vol: 0.05, type: 'triangle', lp: 900 });
    },
    emo_trophy: () => [523, 659, 784, 1047].forEach((f, i) => tone({ f, at: i * 0.11, dur: i === 3 ? 0.5 : 0.14, vol: 0.09, type: 'square', lp: 2200 })),
    emo_oof: () => { tone({ f: 220, f2: 70, dur: 0.22, vol: 0.32, type: 'triangle' }); noise({ dur: 0.1, vol: 0.22, type: 'lowpass', f: 600 }); },
    emo_faster: () => [0, 0.16, 0.3, 0.41, 0.5, 0.58, 0.65].forEach((at) => tone({ f: 1500, at, dur: 0.04, vol: 0.07, type: 'square', lp: 2600 })),
    emo_aiyo: () => { tone({ f: 720, f2: 520, dur: 0.2, vol: 0.1, type: 'sine' }); tone({ f: 460, f2: 330, at: 0.22, dur: 0.32, vol: 0.1, type: 'sine' }); },
    emo_steady: () => [0, 0.2].forEach((at, i) => tone({ f: i ? 330 : 247, at, dur: 0.2, vol: 0.11, type: 'triangle', lp: 1400 })),
    tick: () => tone({ f: 1250, dur: 0.05, vol: 0.07, type: 'square', lp: 2500 }),
    whistle: () => { tone({ f: 500, f2: 2600, dur: 0.7, vol: 0.07, type: 'triangle' }); },
    embers: () => {
      // Leave the initial transient to the impact and trail off as the cards cool.
      noise({ at: .17, dur: .98, vol: .13, f: 1850, f2: 360, attack: .14 });
      for (let i = 0; i < 10; i++) noise({ at: .22 + i * .08 + rnd(0, .05), dur: .07,
        vol: .19 - i * .014, type: 'highpass', f: rnd(1700, 4200) });
    },
    crackle: () => { for (let i = 0; i < 9; i++) noise({ at: i * 0.045 + Math.random() * 0.03, dur: 0.04, vol: 0.12, type: 'highpass', f: 3000 + Math.random() * 3000 }); },
    sizzle: () => { noise({ dur: 0.9, vol: 0.1, type: 'highpass', f: 5000, f2: 9000 }); tone({ f: 2200, f2: 3400, dur: 0.9, vol: 0.025, type: 'sawtooth' }); },
    beep: () => tone({ f: 880, dur: 0.1, vol: 0.12, type: 'square', lp: 2200 }),
    throw: () => noise({ dur: 0.3, vol: 0.12, type: 'bandpass', f: 500, f2: 2600, q: 1.2 }),
    splat: () => { noise({ dur: 0.2, vol: 0.22, type: 'lowpass', f: 1800, f2: 300 }); tone({ f: 170, f2: 60, dur: 0.2, vol: 0.2 }); },
    boom: () => { noise({ dur: 0.85, vol: 0.34, type: 'lowpass', f: 1050, f2: 65 }); tone({ f: 112, f2: 30, dur: 0.72, vol: 0.38 }); tone({ f: 58, f2: 26, dur: 0.55, vol: 0.24 }); },
    pop: () => { tone({ f: 520, f2: 1150, dur: 0.1, vol: 0.12, type: 'triangle' }); noise({ dur: 0.12, vol: 0.12, type: 'highpass', f: 4000 }); tone({ f: 880, at: 0.1, dur: 0.22, vol: 0.08, type: 'triangle' }); },
    chime: () => [784, 1046, 1318].forEach((f, i) => tone({ f, at: i * 0.09, dur: 0.45, vol: 0.1, type: 'triangle' })),
    // a row's best card or pattern has been placed: a different little flourish for each tier
    prime_top: () => { [1046, 1318, 1568, 2093].forEach((f, i) => tone({ f, at: i * 0.07, dur: 0.3, vol: 0.09, type: 'triangle' })); tone({ f: 3136, at: 0.28, dur: 0.25, vol: 0.04, type: 'sine' }); },
    prime_pair: () => { tone({ f: 880, dur: 0.18, vol: 0.09, type: 'sine' }); tone({ f: 1175, at: 0.1, dur: 0.26, vol: 0.09, type: 'sine' }); },
    prime_straight: () => [659, 784, 988].forEach((f, i) => tone({ f, at: i * 0.1, dur: 0.22, vol: 0.09, type: 'triangle' })),
    prime_flush: () => { noise({ dur: 0.5, vol: 0.05, type: 'bandpass', f: 1500, f2: 5200, q: 1.2 }); [880, 1319, 1760].forEach((f, i) => tone({ f, at: 0.06 + i * 0.08, dur: 0.3, vol: 0.07, type: 'sine' })); },
    prime_triple: () => { [523, 659, 784].forEach((f) => tone({ f, dur: 0.5, vol: 0.08, type: 'triangle', lp: 2600 })); tone({ f: 1046, at: 0.12, dur: 0.4, vol: 0.08, type: 'triangle' }); tone({ f: 131, dur: 0.3, vol: 0.14 }); },
    prime_sflush: () => { [523, 659, 784, 1046, 1319].forEach((f, i) => tone({ f, at: i * 0.07, dur: 0.4, vol: 0.08, type: 'triangle' })); [2349, 2794, 3136].forEach((f, i) => tone({ f, at: 0.35 + i * 0.07, dur: 0.2, vol: 0.04, type: 'sine' })); noise({ at: 0.25, dur: 0.5, vol: 0.04, type: 'highpass', f: 6000 }); },
    prime_royal: () => { tone({ f: 98, dur: 0.5, vol: 0.18 }); [523, 659, 784, 1046, 1319, 1568].forEach((f, i) => tone({ f, at: i * 0.075, dur: 0.55, vol: 0.085, type: 'triangle' })); [1046, 1319, 1568].forEach((f) => tone({ f, at: 0.5, dur: 0.7, vol: 0.07, type: 'triangle', lp: 3000 })); [2093, 2637, 3136, 3951].forEach((f, i) => tone({ f, at: 0.55 + i * 0.07, dur: 0.22, vol: 0.04, type: 'sine' })); noise({ at: 0.45, dur: 0.7, vol: 0.05, type: 'highpass', f: 6500 }); },
    // the showdown: a roar, a swooping dive, thunder and the hit
    roar: () => { noise({ dur: 0.9, vol: 0.14, type: 'lowpass', f: 700, f2: 120 }); tone({ f: 110, f2: 55, dur: 0.85, vol: 0.2, type: 'sawtooth', lp: 500 }); tone({ f: 190, f2: 90, at: 0.05, dur: 0.6, vol: 0.08, type: 'sawtooth', lp: 700 }); },
    swoop: () => { noise({ dur: 0.7, vol: 0.12, type: 'bandpass', f: 500, f2: 3200, q: 1.1 }); tone({ f: 900, f2: 400, at: 0.45, dur: 0.25, vol: 0.06, type: 'triangle' }); },
    thunder: () => { noise({ dur: 1.1, vol: 0.2, type: 'lowpass', f: 1500, f2: 60 }); noise({ at: 0.02, dur: 0.12, vol: 0.2, type: 'highpass', f: 4000 }); tone({ f: 70, f2: 38, dur: 0.9, vol: 0.2 }); },
    clash: () => { noise({ dur: 0.22, vol: 0.22, type: 'highpass', f: 2500 }); [880, 1320, 1760].forEach((f, i) => tone({ f, at: i * 0.01, dur: 0.5, vol: 0.09, type: 'sawtooth', lp: 3600 })); tone({ f: 120, f2: 50, dur: 0.35, vol: 0.25 }); },
    impact: () => { noise({ dur: 0.35, vol: 0.2, type: 'lowpass', f: 1600, f2: 150 }); tone({ f: 130, f2: 50, dur: 0.3, vol: 0.28 }); },
    // balloons rising: a soft airy lift, rubbery squeaks and a sparkle of glitter
    balloons: () => { noise({ dur: 1.6, vol: 0.07, type: 'bandpass', f: 350, f2: 1600, q: 0.9 }); [0, 0.18, 0.37, 0.55, 0.8, 1.05].forEach((at, i) => tone({ f: 640 + (i * 137) % 420, f2: 980 + (i * 91) % 380, at, dur: 0.12, vol: 0.05, type: 'sine' })); [0.5, 0.7, 0.95, 1.2, 1.45].forEach((at, i) => tone({ f: 2100 + i * 260, at, dur: 0.16, vol: 0.035, type: 'triangle' })); },
    gulp: () => {   // three swallows as the glass tips back, then the empty glass set down with a clink
      for (const [at, k] of [[0.18, 1], [0.46, 0.92], [0.74, 0.85]]) {
        tone({ f: 230 * k, f2: 85 * k, at, dur: 0.13, vol: 0.24, lp: 700 });   // the swallow
        tone({ f: 110 * k, f2: 260 * k, at: at + 0.09, dur: 0.06, vol: 0.12, lp: 900 });   // the little 'glk'
        noise({ at: at + 0.02, dur: 0.1, vol: 0.07, type: 'lowpass', f: 900, f2: 250 });   // liquid going down
      }
      tone({ f: 2500, at: 1.02, dur: 0.22, vol: 0.045, type: 'triangle' }); tone({ f: 3700, at: 1.03, dur: 0.16, vol: 0.025, type: 'sine' });
    },
    boing: () => { tone({ f: 300, f2: 700, dur: 0.14, vol: 0.09, type: 'triangle' }); tone({ f: 700, f2: 420, at: 0.12, dur: 0.12, vol: 0.06, type: 'triangle' }); },
    morph: () => {   // a rising sparkle as the joker turns into its card
      [660, 830, 988, 1244, 1568, 1976].forEach((f, i) => tone({ f, at: i * 0.07, dur: 0.22, vol: 0.07, type: 'triangle' }));
      noise({ at: 0.05, dur: 0.5, vol: 0.05, type: 'bandpass', f: 3000, f2: 9000, q: 2 }); tone({ f: 2637, at: 0.45, dur: 0.4, vol: 0.06 });
    },
    safe: () => { tone({ f: 880, dur: 0.18, vol: 0.1 }); tone({ f: 1320, at: 0.06, dur: 0.22, vol: 0.08 }); },
    tie: () => { tone({ f: 392, dur: 0.18, vol: 0.11, type: 'triangle' }); tone({ f: 392, at: 0.2, dur: 0.25, vol: 0.11, type: 'triangle' }); },
    names: () => { tone({ f: 330, f2: 300, dur: 0.5, vol: 0.16 }); tone({ f: 660, dur: 0.4, vol: 0.05 }); noise({ dur: 0.08, vol: 0.1, type: 'lowpass', f: 800 }); },
    youlose: () => {
      tone({ f: 220, f2: 38, dur: 1.1, vol: 0.5 }); tone({ f: 164, f2: 82, dur: 1, vol: 0.16, type: 'sawtooth', lp: 500 });
      tone({ f: 233, f2: 116, at: 0.05, dur: 0.9, vol: 0.1, type: 'sawtooth', lp: 600 }); noise({ dur: 0.6, vol: 0.22, type: 'lowpass', f: 1800, f2: 200 });
    },
    whoosh: () => { noise({ dur: 0.35, vol: 0.15, type: 'bandpass', f: 300, f2: 2600, q: 0.9 }); noise({ at: 0.3, dur: 0.4, vol: 0.12, type: 'bandpass', f: 2600, f2: 400, q: 0.9 }); },
    round: () => {
      [[392, 0.16], [784.8, 0.065], [1184, 0.03]].forEach(([f, v], i) => tone({ f, dur: 1.6 - i * 0.4, vol: v }));
      tone({ f: 98, dur: 1.4, vol: 0.18 });
    },
    final: () => {
      [392, 523, 659, 784].forEach((f, i) => { tone({ f, at: i * 0.13, dur: 0.7, vol: 0.12, type: 'triangle' }); tone({ f: f / 2, at: i * 0.13, dur: 0.7, vol: 0.07 }); });
      tone({ f: 1046, at: 0.55, dur: 1.2, vol: 0.1 }); tone({ f: 1318, at: 0.62, dur: 1.1, vol: 0.08 }); noise({ at: 0.5, dur: 0.9, vol: 0.06, type: 'highpass', f: 7000 });
    },
  };

  // background music: a slow, jazzy lounge loop (Am7 Dm7 G7 Cmaj7 Fmaj7 Bm7b5 E7 Am7), 8 bars
  const EIGHTH = 60 / 88 / 2;
  const PROG = [[45, [60, 64, 67]], [50, [60, 65, 69]], [43, [59, 65, 67]], [48, [59, 64, 67]], [41, [57, 60, 64]], [47, [57, 62, 65]], [40, [56, 59, 62]], [45, [60, 64, 67]]];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function musicStep(i, t) {
    const rel = Math.max(0, t - ctx.currentTime), bar = Math.floor(i / 8) % 8, s = i % 8, [bass, chord] = PROG[bar], bus = musBus;
    if (s === 0 || s === 4) tone({ f: 120, f2: 46, at: rel, dur: 0.22, vol: 0.34, bus });                                  // soft kick
    if (s === 0) tone({ f: mtof(bass), at: rel, dur: EIGHTH * 3.4, vol: 0.34, bus, lp: 500, attack: 0.012 });              // bass
    if (s === 4) tone({ f: mtof(bass + 7), at: rel, dur: EIGHTH * 2.6, vol: 0.26, bus, lp: 500, attack: 0.012 });
    if (s === 0) chord.forEach((n) => tone({ f: mtof(n), at: rel, dur: EIGHTH * 7.5, vol: 0.05, bus, attack: 0.25 }));      // slow pad
    if (s === 2 || s === 5) chord.forEach((n) => tone({ f: mtof(n + 12), type: 'triangle', at: rel, dur: 0.5, vol: 0.06, bus, lp: 1800 }));   // comping stabs
    noise({ at: rel, dur: 0.035, vol: s % 2 ? 0.035 : 0.055, type: 'highpass', f: 7000, bus });                          // shaker
    if ((s === 3 || s === 6) && Math.random() < 0.5) tone({ f: mtof(chord[Math.floor(Math.random() * 3)] + 24), at: rel, dur: 0.9, vol: 0.05, bus });   // little bell
  }
  function schedule() { if (!ctx) return; while (nextT < ctx.currentTime + 0.4) { musicStep(stepI, nextT); nextT += EIGHTH; stepI = (stepI + 1) % 64; } }
  function startMusic() {
    if (musicTimer || !ensure()) return;
    nextT = ctx.currentTime + 0.15; stepI = 0;
    const g = musBus.gain, now = ctx.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0.4, now + 1.2);
    musicTimer = setInterval(schedule, 120);
  }
  function stopMusic() {
    if (!musicTimer) return;
    clearInterval(musicTimer); musicTimer = null;
    if (ctx) { const g = musBus.gain, now = ctx.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + 0.5); }
  }
  function applyMode() {
    sfxBus.gain.setTargetAtTime(mode === 0 ? 0 : 1, ctx.currentTime, .008);
    if (mode >= 2) startMusic(); else stopMusic();
  }
  // leaving the browser (home screen, another app, lock screen) must silence everything, including the silent clip that keeps iOS audio alive
  let stale = false;   // set when the page was backgrounded: iOS can then report 'running' while the output is dead
  const quiet = () => {
    stale = true;
    try { ctx && ctx.suspend().catch(() => {}); } catch {}
    try { keepAlive && keepAlive.pause(); } catch {}
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch {}
    try { navigator.audioSession && (navigator.audioSession.type = 'auto'); } catch {}
  };
  // iOS/Android can leave a context stuck in 'suspended'/'interrupted' after another app had the speaker: if resume() doesn't take, build a fresh one
  // the first tap after coming back builds a brand-new engine (created inside the tap, which is the only time iOS allows it)
  function rebuild() {
    const old = ctx, wasMusic = !!musicTimer;
    try { clearInterval(musicTimer); } catch {} musicTimer = null;
    ctx = null;
    try { old && old.close().catch(() => {}); } catch {}
    if (ensure()) { try { navigator.audioSession && (navigator.audioSession.type = 'playback'); } catch {} try { keepAlive && keepAlive.play().catch(() => {}); } catch {} if (wasMusic) applyMode(); }
  }
  let reviveT = null;
  function revive() {
    if (mode === 0 || !ctx) return;
    clearTimeout(reviveT);
    try { ctx.resume().catch(() => {}); } catch {}
    reviveT = setTimeout(() => {
      if (!ctx || ctx.state === 'running' || document.hidden) return;
      const old = ctx, wasMusic = !!musicTimer;
      try { clearInterval(musicTimer); } catch {} musicTimer = null;
      ctx = null;
      try { old.close().catch(() => {}); } catch {}
      if (ensure() && wasMusic) applyMode();
    }, 350);
  }
  const wake = () => {
    if (mode === 0) return;
    revive();
    try { navigator.audioSession && (navigator.audioSession.type = 'playback'); } catch {}
    try { ctx && ctx.resume().catch(() => {}); } catch {}
    try { keepAlive && keepAlive.play().catch(() => {}); } catch {}
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); else wake(); });
  window.addEventListener('pagehide', quiet);
  window.addEventListener('pageshow', wake);
  // every tap is a chance to wake the engine again if the browser put it to sleep
  ['touchend', 'click', 'pointerup'].forEach((ev) => window.addEventListener(ev, () => { if (mode === 0 || !ctx || document.hidden) return; if (stale) { stale = false; rebuild(); } else if (ctx.state !== 'running') revive(); }, true));

  return {
    windUp(style, tier, ms) {
      if (mode === 0) return;
      try {
        if (ensure()?.state === 'running') return charge(style, tier, ms);
      } catch {} // a missing or interrupted audio device must never stop play
    },
    cast(style, tier) {
      if (mode === 0) return;
      const now = performance.now();
      if (now - (lastPlayed['cast:' + style] || 0) < 70) return;
      lastPlayed['cast:' + style] = now;
      setTimeout(() => {
        try { if (ensure()?.state === 'running') cast(style, tier); } catch {}
      }, 0);
    },
    voice(style, tier) {
      if (mode === 0 || !VOICED.includes(style)) return false;
      const now = performance.now();
      if (now - (lastPlayed['voice:' + style] || -9999) > 900) {   // one call at a time, never a chorus of itself
        lastPlayed['voice:' + style] = now;
        setTimeout(() => { try { if (ensure()?.state === 'running') voice(style, tier); } catch {} }, 0);
      }
      return true;
    },
    aftermath(style, tier) {
      if (mode === 0) return;
      const now = performance.now();
      if (now - (lastPlayed['after:' + style] || 0) < 120) return;
      lastPlayed['after:' + style] = now;
      setTimeout(() => {
        try { if (ensure()?.state === 'running') aftermath(style, tier); } catch {}
      }, 0);
    },
    play(name) {
      if (mode === 0 || !R[name]) return;
      const now = performance.now();
      if (now - (lastPlayed[name] || 0) < (name === 'tap' ? 40 : 60)) return;
      lastPlayed[name] = now;
      setTimeout(() => {   // never run audio work inside a touch/drag handler
        try { const c = ensure(); if (c && c.state === 'running') R[name](); } catch {}   // a sleeping engine is woken for next time; stale sounds are dropped, not queued
      }, 0);
    },
    // recorded-style voice clips (generated once, shipped as small mp3 files): resolves true if played, false if they can't be
    clips: {},
    async clip(name) {
      if (mode === 0) return true;
      try {
        const c = ensure(); if (!c) return false;
        if (!this.clips[name]) this.clips[name] = fetch('/audio/' + name + '.mp3').then((r) => { if (!r.ok) throw new Error('clip'); return r.arrayBuffer(); }).then((b) => new Promise((res, rej) => c.decodeAudioData(b, res, rej)));
        const buf = await this.clips[name];
        if (c.state !== 'running') return false;
        const src = c.createBufferSource(), g = c.createGain();
        src.buffer = buf; g.gain.value = 1.1; src.connect(g); g.connect(sfxBus); src.start();
        return true;
      } catch { delete this.clips[name]; return false; }
    },
    // designed attack sounds (pre-rendered, small mp3 files): loaded when a battle starts; until one has arrived,
    // or if it can't load, the live synthesised sound named as the fallback plays instead
    samples: {},
    loadSamples(names) {
      if (mode === 0) return;
      const c = ensure(); if (!c) return;
      for (const n of names) {
        if (n in this.samples) continue;
        this.samples[n] = fetch('/sfx/atk/' + n + '.mp3').then((r) => { if (!r.ok) throw new Error('sfx'); return r.arrayBuffer(); })
          .then((b) => new Promise((res, rej) => c.decodeAudioData(b, res, rej)))
          .then((buf) => { this.samples[n] = buf; }, () => { this.samples[n] = null; });
      }
    },
    sample(name, fallback, vol = 1) {
      if (mode === 0) return;
      const buf = this.samples[name];
      if (!buf || typeof buf.then === 'function' || !ctx || ctx.state !== 'running') { if (fallback) this.play(fallback); return; }
      const now = performance.now(); if (now - (lastPlayed['s:' + name] || 0) < 60) return; lastPlayed['s:' + name] = now;
      setTimeout(() => { try { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; g.gain.value = SAMPLE_GAIN * vol; src.connect(g); g.connect(sfxBus); src.start(); } catch {} }, 0);
    },
    unlock() { ensure(); silentClip(); applyMode(); },
    get mode() { return mode; },
    setMode(m) { mode = m; try { localStorage.setItem('sct-snd', String(m)); } catch {} if (ensure()) applyMode(); },
    cycle() { this.setMode((mode + 1) % 3); return mode; },
    state() { return ctx ? ctx.state : 'none'; },
    names: Object.keys(R),
    async render(name, sec = 2.5, ...args) {   // for testing: renders a sound offline and reports its loudness
      const saved = { ctx, master, sfxBus, musBus, noiseBuf };
      const off = new OfflineAudioContext(1, Math.ceil(44100 * sec), 44100);
      ctx = off; build(off);
      try {
        if (name === 'music') { musBus.gain.value = 0.4; for (let i = 0; i < Math.ceil(sec / EIGHTH); i++) musicStep(i, i * EIGHTH); }
        else R[name](...args);
        const d = (await off.startRendering()).getChannelData(0);
        let peak = 0, sum = 0;
        for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; }
        return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4) };
      } finally { ({ ctx, master, sfxBus, musBus, noiseBuf } = saved); }
    },
  };
})();
window.SND = SND;
// browsers only allow audio after a tap: wake the sound engine on the first one
// audio is only woken on touchend/click/keydown (iOS requires that anyway) and never inside a pointerdown, so it can't interfere with a card being picked up
['click', 'keydown', 'touchend'].forEach((ev) => window.addEventListener(ev, () => SND.unlock(), { once: true, capture: true }));
// a soft tick on every button
