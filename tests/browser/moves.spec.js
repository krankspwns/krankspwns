const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.route('**/moves-check', r => r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }));
  await page.goto('/moves-check');
});

// Measured on the real joints: clean loops, no snapping, feet that stay put on the floor, a hand in the air.
test('every avatar celebrates and jumps smoothly, with its feet planted whenever they are down', async ({ page }) => {
  const report = await page.evaluate(async () => {
    const T = await import('/vendor/three-0.170.0.module.min.js');
    const { character } = await import('/avatars3d/studio.js'), { STYLES } = await import('/avatars3d/moves.js');
    const { avatars } = await (await fetch('/models/avatars/manifest.json')).json(), out = [], v = new T.Vector3(), w = new T.Vector3();
    await Promise.all(avatars.map(async ({ id }) => {
      const { scene, mixer, animations } = await character(id), joint = n => scene.getObjectByName(n);
      const parts = ['Hips', 'Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'].map(joint).filter(Boolean), walks = animations.some(c => c.name === 'Jog'), legs = parts.filter(p => walks && p.name.startsWith('Leg'));
      scene.updateMatrixWorld(true);
      const size = Math.max(.12, joint('Hips').position.y), rest = legs.map(l => l.getWorldPosition(new T.Vector3()));
      const idle = mixer.clipAction(animations.find(c => c.name === 'Idle')).play(); mixer.update(0);
      const home = parts.map(p => p.quaternion.clone()); idle.stop();
      for (const name of ['Celebrate', 'Jump']) {
        const clip = animations.find(c => c.name === name), action = mixer.stopAllAction().clipAction(clip).play(), N = 128;
        let snap = 0, seam = 0, slide = 0, sink = 0, high = -9, raised = false, before;
        for (let k = 0; k <= N; k++) {
          action.time = k / N * clip.duration * .999999; mixer.update(0); scene.updateMatrixWorld(true);
          const now = parts.map(p => p.quaternion.clone());
          if (before) now.forEach((q, i) => { snap = Math.max(snap, q.angleTo(before[i])); });
          if (k === 0 || k === N) now.forEach((q, i) => { seam = Math.max(seam, q.angleTo(home[i])); });
          before = now;
          // The sole hangs one leg below the joint.
          legs.forEach((l, i) => {
            l.localToWorld(v.set(0, -size, 0)); sink = Math.max(sink, -v.y / size); high = Math.max(high, v.y / size);
            if (v.y < .004) slide = Math.max(slide, Math.hypot(v.x - rest[i].x, v.z - rest[i].z) / size);
          });
          const hand = joint('HandSocket_L'); if (hand) raised ||= hand.getWorldPosition(v).y > joint('Arm_L').getWorldPosition(w).y;
        }
        out.push({ id, name, style: clip.style, seconds: clip.duration, snap: +snap.toFixed(3), seam: +seam.toFixed(3), slide: +slide.toFixed(3), sink: +sink.toFixed(3), high: +high.toFixed(2), raised });
      }
    }));
    return { out, styles: Object.keys(STYLES) };
  });
  if (process.env.MOVES) for (const r of report.out) console.log(JSON.stringify(r));
  const party = report.out.filter(r => r.name === 'Celebrate');
  expect(party.length).toBeGreaterThan(40);
  // A mixed group never moves as one.
  for (const style of report.styles) expect(party.filter(r => r.style === style).length).toBeGreaterThan(4);
  expect(party.filter(r => !r.raised || Math.abs(r.seconds - 1.6) > .001)).toEqual([]);
  expect(report.out.filter(r => r.snap > .3 || r.seam > .06 || r.slide > .12 || r.sink > .03)).toEqual([]);
});

test('a blow starts at the hips, lands on the server tick and settles without a jolt', async ({ page }) => {
  await page.addScriptTag({ url: '/vault/map.js' });
  await page.addScriptTag({ url: '/vault/simulation.js' });
  const result = await page.evaluate(async () => {
    const { strikeMotion, tossMotion, CONTACT, DONE } = await import('/vault/strike-pose.js');
    const check = (move, order) => {
      const at = (key, level) => { for (let ms = 0; ms < DONE; ms++) if (move(ms)[key] >= level) return ms; }, gone = key => { for (let ms = DONE - 1; ms > 0; ms--) if (move(ms)[key] > .5) return ms; };
      let jolt = 0;
      for (let ms = 1; ms < DONE; ms++) for (const key in move(ms)) jolt = Math.max(jolt, Math.abs(move(ms)[key] - move(ms - 1)[key]));
      return { start: order.map(k => at(k, .5)), settle: order.map(gone), jolt, rest: Math.max(...Object.values(move(DONE - 1))), before: move(-1), after: move(DONE) };
    };
    return { contact: CONTACT, light: strikeMotion(CONTACT, false).arm, heavy: strikeMotion(CONTACT, true).arm, early: strikeMotion(CONTACT - 30, false).arm,
      blow: check(ms => strikeMotion(ms, false), ['hips', 'chest', 'arm']), slam: check(ms => strikeMotion(ms, true), ['hips', 'chest', 'arm']), toss: check(tossMotion, ['chest', 'send', 'flick']) };
  });
  expect(result.contact).toBe(80);
  expect([result.light, result.heavy]).toEqual([1, 1]);
  expect(result.early).toBeLessThan(.6);
  for (const move of [result.blow, result.slam, result.toss]) {
    expect(move.start).toEqual([...move.start].sort((a, b) => a - b));
    expect(move.jolt).toBeLessThan(.09);
    expect(move.rest).toBeLessThan(.001);
    expect([move.before, move.after]).toEqual([null, null]);
  }
  // Weight goes on through the blow, so the hips are last to come back.
  expect(result.slam.settle[0]).toBeGreaterThan(result.blow.settle[0]);
});

test('the wolf and the fox gallop with planted paws, sound joints and a tail that follows late', async ({ page }) => {
  await page.goto('/reckoning.html');
  const report = await page.evaluate(async () => {
    const { prepare } = await import('/models/crown/beasts.js?v=11'), { GAIT, LIMITS } = await import('/models/crown/hounds.js?v=1');
    const out = {}, TAU = Math.PI * 2, N = 480, names = ['forel', 'forer', 'hindl', 'hindr'];
    for (const [style, key] of [['wolf', 'wolf'], ['kitsune', 'fox']]) {
      const rig = await prepare(style, 3), move = rig.move, r = { slip: 0, sink: 0, miss: 0, snap: 0, seam: 0, bent: 0, air: 0, most: 0 }, G = GAIT[key], roll = G.step / G.duty;
      const read = state => { move(state); return names.map(n => { const p = move.paws[n]; return { ...p, angles: [...p.angles] }; }); };
      let before = read({ stride: 0 }); const first = before, nose = [], tip = [];
      for (let i = 1; i <= N; i++) {
        const now = read({ stride: i / N * TAU });
        now.forEach((p, k) => {
          // While a paw is down it slides back exactly as fast as the ground passes.
          if (p.planted && before[k].planted) r.slip = Math.max(r.slip, Math.abs(before[k].x - p.x - roll / N));
          if (p.planted) r.sink = Math.max(r.sink, Math.abs(p.y - G.ground));
          r.miss = Math.max(r.miss, p.miss);
          p.angles.forEach((a, j) => { r.snap = Math.max(r.snap, Math.abs(a - before[k].angles[j])); const [lo, hi] = LIMITS[names[k].slice(0, 4)][j]; r.bent = Math.max(r.bent, lo - a, a - hi); });
          if (i === N) p.angles.forEach((a, j) => { r.seam = Math.max(r.seam, Math.abs(a - first[k].angles[j])); });
        });
        const down = now.filter(p => p.planted).length; if (!down) r.air += 1 / N; r.most = Math.max(r.most, down);
        nose.push(rig.root.getObjectByName('root').rotation.z); tip.push(-rig.root.getObjectByName('tail0_3').rotation.z); before = now;
      }
      // Run, leap and land as the attack does, looking for any jolt between frames.
      let last = null; r.jolt = 0;
      for (let i = 0; i <= 400; i++) {
        const k = i / 400, now = read({ stride: 8 + k, leap: Math.min(1, k * 2.5), stand: Math.max(0, k * 2 - 1), t: k * 900 });
        if (last) now.forEach((p, n) => p.angles.forEach((a, j) => { r.jolt = Math.max(r.jolt, Math.abs(a - last[n].angles[j])); }));
        now.forEach(p => { r.miss = Math.max(r.miss, p.miss); }); last = now;
      }
      const peak = list => list.indexOf(Math.max(...list)) / N; r.late = ((peak(tip) - peak(nose)) % 1 + 1) % 1;
      out[style] = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, +v.toFixed(4)]));
    }
    return out;
  });
  if (process.env.MOVES) console.log(JSON.stringify(report));
  for (const r of Object.values(report)) {
    expect(r.slip).toBeLessThan(.15); expect(r.sink).toBeLessThan(.5); expect(r.miss).toBeLessThan(4);
    expect(r.snap).toBeLessThan(.09); expect(r.jolt).toBeLessThan(.12); expect(r.seam).toBeLessThan(.001); expect(r.bent).toBeLessThanOrEqual(0);
    // Two moments with every paw off the ground, and never all four down together.
    expect(r.air).toBeGreaterThan(.15); expect(r.most).toBeLessThan(4);
    expect(r.late).toBeGreaterThan(.03); expect(r.late).toBeLessThan(.6);
  }
});

test('the other five creatures move from the body outwards, without jolts', async ({ page }) => {
  await page.goto('/reckoning.html');
  const report = await page.evaluate(async () => {
    const { prepare } = await import('/models/crown/beasts.js?v=11'), { wingbeat, DOWN, THROW } = await import('/models/crown/moves.js?v=9');
    const smooth = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); }, out = {};
    // Plays an attack at 120 frames a second and finds the largest turn any joint makes in one frame.
    const play = (rig, ms, state, seen = () => {}) => {
      let last = null, jolt = 0, worst = ''; const joints = []; rig.root.traverse(o => { if (o.userData.rest && o.scale.x > .01) joints.push(o); });
      for (let t = 0; t <= ms; t += 1000 / 120) {
        rig.move(state(t)); rig.root.updateMatrixWorld(true); seen(t);
        const now = joints.map(j => j.quaternion.clone());
        if (last) now.forEach((q, i) => { const a = q.angleTo(last[i]); if (a > jolt) { jolt = a; worst = joints[i].name; } });
        if (now.some(q => ![q.x, q.y, q.z, q.w].every(Number.isFinite))) throw new Error('broken joint');
        last = now;
      }
      return { jolt: +jolt.toFixed(3), worst };
    };
    const spot = (rig, name) => { const o = rig.root.getObjectByName(name), e = o.matrixWorld.elements; return [e[12], e[13], e[14]]; };

    const dragon = await prepare('dragon', 3);
    out.dragon = play(dragon, 2600, t => ({ t, rush: smooth(t / 300) * (1 - smooth((t - 900) / 400)), trail: ms => .8 * (smooth((t - ms - 500) / 600) - smooth((t - 500) / 600)), charge: smooth((t - 1400) / 300) * (1 - smooth((t - 2000) / 400)), shot: smooth((t - 1760) / 140) * (1 - smooth((t - 1900) / 500)), bite: smooth((t - 1400) / 500) }));
    // After a turn the tail is still on the old line when the neck has already come round.
    const heading = (n, ms) => { dragon.move({ t: 0, trail: () => 0 }); const a = dragon.root.getObjectByName(n).rotation.z; dragon.move({ t: 0, trail: m => (m > ms ? .5 : 0) }); return Math.abs(dragon.root.getObjectByName(n).rotation.z - a); };
    out.dragon.neck = heading('s1', 200); out.dragon.tail = heading('s13', 200);

    const eagle = await prepare('eagle', 1), span = [];
    out.eagle = play(eagle, 1100, t => ({ t, flap: t / 1100 * Math.PI * 3.5, dive: smooth((t / 1100 - .58) / .36) }));
    for (let i = 0; i < 200; i++) { eagle.move({ flap: i / 200 * Math.PI * 2 }); eagle.root.updateMatrixWorld(true); const a = spot(eagle, 'wingl3'), b = spot(eagle, 'wingl'), q = eagle.root.getObjectByName('wingl3'), s = q.rotation.y; span.push([i / 200, Math.abs(s), Math.hypot(a[0] - b[0], a[2] - b[2])]); }
    out.eagle.down = DOWN; out.eagle.flat = Math.max(...span.filter(v => v[0] < DOWN).map(v => v[1])); out.eagle.folded = Math.max(...span.filter(v => v[0] > DOWN).map(v => v[1])); out.eagle.seam = Math.abs(wingbeat(0) - wingbeat(Math.PI * 2 - 1e-6));
    eagle.move({ dive: .3 }); const hung = eagle.root.getObjectByName('legl').rotation.z; eagle.move({ dive: 1 }); out.eagle.reach = eagle.root.getObjectByName('legl').rotation.z - hung;

    const shark = await prepare('shark', 1); let swim = 0, was = 0;
    out.shark = play(shark, 2200, t => { const power = 1 - .55 * Math.sin(Math.PI * Math.min(1, t / 850)); swim += (t - was) * (.0105 + .0135 * power); was = t; const k = Math.min(1, Math.max(0, (t - 1300) / 260)); return { t, swim, power, bite: smooth(t / 370), lean: .42 * Math.sin(Math.PI * Math.min(1, t / 740)) ** 2, shake: Math.sin(k * Math.PI * 4) * Math.sin(Math.PI * k) * 1.2 }; });
    const crest = n => { let best = [0, -9]; for (let i = 0; i < 400; i++) { shark.move({ swim: i / 400 * Math.PI * 2 }); const v = shark.root.getObjectByName(n).rotation.y; if (v > best[1]) best = [i / 400, v]; } return best; };
    out.shark.wave = ['mid', 'back', 'tail'].map(n => crest(n)[0]); out.shark.grows = ['mid', 'back', 'tail'].map(n => crest(n)[1]);

    const kraken = await prepare('kraken', 3), ready = {}, ends = {};
    for (let n = 0; n < 8; n++) for (const j of [3, 8]) { kraken.move({ reach: 1, x: 90, y: 40 }); kraken.root.updateMatrixWorld(true); ends[n + '_' + j] = kraken.root.getObjectByName(`a${n}_${j}`).position.clone(); kraken.move({ reach: 0, x: 90, y: 40 }); ends[n + '_' + j + 'o'] = kraken.root.getObjectByName(`a${n}_${j}`).position.clone(); }
    for (let i = 0; i <= 200; i++) { kraken.move({ reach: i / 200, x: 90, y: 40 }); for (let n = 0; n < 8; n++) for (const j of [3, 8]) { const k = n + '_' + j, p = kraken.root.getObjectByName(`a${n}_${j}`).position; if (!(k in ready) && p.distanceTo(ends[k]) < .5 * ends[k + 'o'].distanceTo(ends[k])) ready[k] = i / 200; } }
    out.kraken = play(kraken, 1900, t => ({ t, rise: smooth(t / 580), reach: smooth((t - 126) / 684), squeeze: smooth((t - 900) / 410), x: 90, y: 40 }));
    out.kraken.arms = [0, 1, 2, 3, 4, 5, 6, 7].map(n => ready[n + '_8']); out.kraken.settled = Math.max(...Array.from({ length: 8 }, (_, n) => { kraken.move({ reach: 1, x: 90, y: 40 }); return kraken.root.getObjectByName(`a${n}_8`).position.distanceTo(ends[n + '_8']); }));

    const ninja = await prepare('ninja', 1);
    out.ninja = play(ninja, 1300, t => ({ t, cast: Math.min(1, Math.max(0, (t - 470) / 210)), wind: Math.min(1, Math.max(0, (t - 230) / 340)), rest: Math.max(0, (t - 720) / 360) }));
    out.ninja.order = Object.values(THROW).map(v => v[0]);
    // The hand must be well in front of the head when the star leaves it.
    ninja.move({ cast: .5 }); ninja.root.updateMatrixWorld(true); const back = spot(ninja, 'handl')[0]; ninja.move({ cast: .86 }); ninja.root.updateMatrixWorld(true); out.ninja.release = spot(ninja, 'handl')[0] - back;
    return out;
  });
  if (process.env.MOVES) console.log(JSON.stringify(report));
  for (const [name, r] of Object.entries(report)) expect(r.jolt, `${name} ${r.worst}`).toBeLessThan(name === 'ninja' || name === 'kraken' ? .4 : .3);      // a throw is a whip, and so is the end of an arm
  expect(report.dragon.neck).toBeLessThan(.01); expect(report.dragon.tail).toBeGreaterThan(.2);
  const { eagle, shark, kraken, ninja } = report;
  expect(eagle.down).toBeLessThan(.45); expect(eagle.flat).toBeLessThan(.02); expect(eagle.folded).toBeGreaterThan(.5); expect(eagle.seam).toBeLessThan(.001); expect(eagle.reach).toBeGreaterThan(1.2);
  expect(shark.wave).toEqual([...shark.wave].sort((a, b) => a - b)); expect(shark.grows).toEqual([...shark.grows].sort((a, b) => a - b));
  expect(new Set(kraken.arms).size).toBeGreaterThanOrEqual(6); expect(kraken.settled).toBeLessThan(.01);
  expect(ninja.order).toEqual([...ninja.order].sort((a, b) => a - b)); expect(ninja.release).toBeGreaterThan(90);
});

test('the creature shader is ready before the first attack and shared by all seven', async ({ page }) => {
  await page.goto('/reckoning.html');
  const built = await page.evaluate(async () => {
    // Avatars elsewhere on the page build shaders too: count only the creatures' own canvas.
    const link = WebGL2RenderingContext.prototype.linkProgram, all = [];
    WebGL2RenderingContext.prototype.linkProgram = function (p) { all.push(this.canvas); return link.call(this, p); };
    const { ready, prepare } = await import('/models/crown/beasts.js?v=11'), g = document.createElement('canvas').getContext('2d');
    await ready(); const atTable = [...all];
    for (const style of ['wolf', 'kitsune', 'dragon', 'eagle', 'shark', 'kraken', 'ninja']) (await prepare(style, 1)).draw(g, { t: 100 });
    const mine = (list) => list.filter((c) => c.dataset?.beast).length;
    return [mine(atTable), mine(all)];
  });
  expect(built).toEqual([1, 1]);
});
