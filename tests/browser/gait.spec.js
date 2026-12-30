const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.route('**/gait-check', r => r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }));
  await page.goto('/gait-check');
});

// Measured on the real feet: no sliding, no floating, no snapping joints, no jump where the loop restarts.
test('every avatar plants its feet and keeps its joints smooth and within reach at every pace', async ({ page }) => {
  test.setTimeout(120000);
  const report = await page.evaluate(async () => {
    const T = await import('/vendor/three-0.170.0.module.min.js');
    const { character } = await import('/avatars3d/studio.js'), { GAITS, LIMITS } = await import('/avatars3d/gait.js');
    const { avatars } = await (await fetch('/models/avatars/manifest.json')).json(), out = [], floating = [];
    const v = new T.Vector3();
    await Promise.all(avatars.map(async ({ id }) => {
      const model = await character(id), { scene, mixer, animations } = model, joint = n => scene.getObjectByName(n);
      if (animations.length < 6) return floating.push(id);
      const legs = ['Leg_L', 'Leg_R'].map(joint), parts = ['Hips', 'Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'].map(joint), rest = parts.map(p => p.quaternion.clone());
      // The points of each foot that could touch the ground.
      scene.updateMatrixWorld(true);
      const feet = legs.map(leg => {
        const list = [];
        scene.traverse(o => {
          const at = o.geometry?.attributes.position; if (!at || !o.visible) return;
          let own = false; for (let p = o; p; p = p.parent) own ||= p === leg;
          const bone = o.isSkinnedMesh ? o.skeleton.bones.indexOf(leg) : -1; if (!own && bone < 0) return;
          for (let i = 0; i < at.count; i++) {
            if (!own) { let held = 0; for (let k = 0; k < 4; k++) if (o.geometry.attributes.skinIndex.getComponent(i, k) === bone) held += o.geometry.attributes.skinWeight.getComponent(i, k); if (held < .9) continue; }
            o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
            list.push(leg.worldToLocal(v.clone()));
          }
        });
        const low = Math.min(...list.map(p => p.y));
        return list.filter(p => p.y < low + .12);
      });
      const size = legs[0].getWorldPosition(v).y;
      for (const name of Object.keys(GAITS)) {
        const clip = animations.find(c => c.name === name), action = mixer.stopAllAction().clipAction(clip).play(), N = 96;
        const pose = k => { action.time = k / N * clip.duration * .999999; mixer.update(0); scene.updateMatrixWorld(true); };
        const world = f => feet[f].map(p => legs[f].localToWorld(p.clone()));
        let slide = 0, sink = 0, float = 0, snap = 0, reach = '', before, turns, first, down = [0, 0];
        for (let k = 0; k <= N; k++) {
          pose(k);
          const now = [0, 1].map(world), angles = parts.map(p => p.quaternion.clone());
          parts.forEach((p, i) => { const limit = LIMITS[p.name.split('_')[0].toLowerCase()]; if (limit && angles[i].angleTo(rest[i]) > limit) reach = p.name; });
          for (const f of [0, 1]) {
            const p = (k / N + f / 2) % 1, planted = p > .02 && p < GAITS[name].duty - .02;
            let low = 0; now[f].forEach((q, i) => { if (q.y < now[f][low].y) low = i; });
            sink = Math.max(sink, -now[f][low].y);
            if (!planted) continue;
            down[f]++;
            float = Math.max(float, now[f][low].y);
            // On the floor the same point of the foot moves back exactly as fast as the body goes forward.
            if (before) slide = Math.max(slide, Math.abs(now[f][low].z - before[f][low].z + clip.stride / N) / (clip.stride / N));
          }
          if (turns) angles.forEach((q, i) => { snap = Math.max(snap, q.angleTo(turns[i])); });
          first ??= angles; before = now; turns = angles;
        }
        const seam = Math.max(...turns.map((q, i) => q.angleTo(first[i])));
        out.push({ id, name, slide: +slide.toFixed(3), sink: +(sink / size).toFixed(3), float: +(float / size).toFixed(3), snap: +snap.toFixed(3), seam: +seam.toFixed(4), reach, down: Math.min(...down), stride: +(clip.stride / size).toFixed(2) });
      }
    }));
    return { out, floating: floating.sort() };
  });
  if (process.env.GAIT) for (const r of report.out) console.log(JSON.stringify(r));
  expect(report.floating).toEqual(['chronarch', 'fairy', 'ghost', 'mermaid', 'reaper']);
  expect(report.out.length).toBeGreaterThan(120);
  expect(report.out.filter(r => r.slide > .12 || r.sink > .02 || r.float > .03 || r.snap > .17 || r.seam > .002 || r.reach || r.down < 10)).toEqual([]);
});

test('the steps keep up with the ground, whatever the speed', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const T = await import('/vendor/three-0.170.0.module.min.js'), { character, standAt } = await import('/avatars3d/studio.js');
    const model = await character('cat'), root = new T.Group(); standAt(model, 1.4); root.add(model.scene);
    const foot = model.scene.getObjectByName('Leg_L'), v = new T.Vector3(), sum = {};
    for (const speed of [0, 1, 2.2, 5]) {
      let steps = 0, last = null, up = false;
      for (let i = 0; i < 240; i++) {
        root.position.z += speed / 60; root.updateMatrixWorld(true);
        model.walk(1 / 60, speed ? 1 : 0); model.mixer.update(1 / 60); root.updateMatrixWorld(true);
        if (i < 60) continue;
        const ahead = foot.localToWorld(v.set(0, -.27, 0)).z - root.position.z;
        if (last !== null) { const rising = ahead > last; if (rising && !up) steps++; up = rising; } last = ahead;
      }
      sum[speed] = steps / 3;
    }
    return sum;
  });
  expect(result[0]).toBeLessThan(.5);
  expect(result[1]).toBeGreaterThan(.8); // strides per second
  expect(result[5]).toBeGreaterThan(result[1]);
  expect(result[5]).toBeLessThan(3.5);
});
