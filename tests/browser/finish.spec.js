const { test, expect } = require('@playwright/test');

// Shader mistakes only show up once a real picture is drawn, so draw one and look at it.
test('every avatar outfit draws its fabric, leather or metal without a shader error', async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && /shader|program|WebGL/i.test(m.text()) && errors.push(m.text()));
  await page.route('**/fabric-check', r => r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }));
  await page.goto('/fabric-check');
  const plain = await page.evaluate(async () => {
    const { studio, character } = await import('/avatars3d/studio.js');
    const { avatars } = await (await fetch('/models/avatars/manifest.json')).json();
    const view = studio(document.querySelector('canvas'), 96), missing = [];
    for (const { id } of avatars) {
      const model = await character(id);
      let dressed = 0;
      model.scene.traverse(o => { if (o.geometry?.attributes.cloth) dressed += o.geometry.attributes.cloth.array.some((v, i) => i % 3 === 2 && v >= 0); });
      if (!dressed) missing.push(id);
      view.scene.add(model.scene);
      view.frame(0, .7, 1.5);
      view.draw();
      view.scene.remove(model.scene);
    }
    view.dispose();
    return missing;
  });
  expect(plain).toEqual([]);
  expect(errors).toEqual([]);
});

test('the Vault Rush finish keeps the picture, adds shade and bows out on a slow device', async ({ page }) => {
  const errors = [];
  page.on('console', m => m.type() === 'error' && /shader|program|WebGL/i.test(m.text()) && errors.push(m.text()));
  await page.route('**/finish-check', r => r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }));
  await page.goto('/finish-check');
  const result = await page.evaluate(async () => {
    const T = await import('/vendor/three-0.170.0.module.min.js'), { finisher } = await import('/vault/finish.js');
    const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), preserveDrawingBuffer: true });
    renderer.setSize(320, 160, false);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 2, .1, 100);
    scene.background = new T.Color(0x6688aa);
    camera.position.set(0, 2, 6); camera.lookAt(0, .5, 0); camera.updateMatrixWorld();
    const paint = new T.MeshStandardMaterial({ color: 0x999999 }), floor = new T.Mesh(new T.PlaneGeometry(30, 30), paint);
    floor.rotation.x = -Math.PI / 2;
    const box = new T.Mesh(new T.BoxGeometry(2, 2, 2), paint); box.position.y = 1;
    scene.add(floor, box, new T.HemisphereLight(0xffffff, 0xffffff, 2));
    const gl = renderer.getContext(), at = (x, y) => { const p = new Uint8Array(4); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0] + p[1] + p[2]; };
    const point = (x, y, z) => { const v = new T.Vector3(x, y, z).project(camera); return [(v.x + 1) * 160 | 0, (v.y + 1) * 80 | 0]; };
    const corner = point(0, 0, 1.08), open = point(3, 0, 2.5);
    renderer.render(scene, camera);
    const before = [at(...corner), at(...open)];
    const finish = finisher(renderer, 4);
    finish.render(scene, camera);
    const after = [at(...corner), at(...open)], calls = renderer.info.render.calls;
    finish.judge(true); finish.judge(false); finish.judge(true);
    const steady = finish.on;
    finish.judge(true);
    return { before, after, calls, steady, on: finish.on, again: finisher(renderer, 4) };
  });
  expect(result.after[1]).toBeGreaterThan(result.before[1] * .7);
  expect(result.after[1]).toBeLessThan(result.before[1] * 1.35);
  expect(result.after[0] / result.before[0]).toBeLessThan(result.after[1] / result.before[1] - .03);
  expect(result.calls).toBe(2);
  expect(result.steady).toBe(true);
  expect(result.on).toBe(false);
  expect(result.again).toBeNull();
  expect(errors).toEqual([]);
});
