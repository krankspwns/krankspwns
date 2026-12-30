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
