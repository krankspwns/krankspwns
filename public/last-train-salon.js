// One transparent stage over the observation car. The same carpet coordinates work on every device.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { character } from './avatars3d/studio.js';

export function salon(canvas, riders) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: devicePixelRatio < 1.5 });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 4000);
  camera.position.z = 2000;
  scene.add(new T.HemisphereLight(0xfff7ee, 0xffd2ba, 1.4));
  for (const [x, y, z, color, power] of [
    [-4, 6, 5, 0xffdda6, 2.1],
    [3, 4, -3, 0x97cfff, 2],
  ]) {
    const sun = new T.DirectionalLight(color, power);
    sun.position.set(x, y, z);
    scene.add(sun);
  }
  let dead = false,
    dirty = true;
  const dispose = (root) =>
    root.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
  for (const r of riders) {
    character(r.person.look?.av || 'fox', r.person.look?.acc)
      .then((model) => {
        if (dead) {
          dispose(model.scene);
          return;
        }
        const pivot = new T.Group();
        const bounds = new T.Box3().setFromObject(model.scene, true);
        const height = bounds.max.y - bounds.min.y;
        model.scene.position.y -= bounds.min.y;
        pivot.add(model.scene);
        scene.add(pivot);
        const idle = model.mixer.clipAction(model.animations.find((a) => a.name === 'Idle')).play();
        const walk = model.mixer.clipAction(model.animations.find((a) => a.name === 'Walk')).play();
        idle.time = Math.random() * idle.getClip().duration;
        r.draw = (h, dt) => {
          pivot.visible = !r.button.hidden;
          const stride = T.MathUtils.damp(walk.weight, r.moving ? 1 : 0, 18, dt);
          idle.weight = 1 - stride;
          walk.weight = stride;
          pivot.rotation.y = T.MathUtils.damp(pivot.rotation.y, r.moving ? r.direction : 0, 14, dt);
          pivot.scale.setScalar(r.size / height);
          pivot.position.set(r.left, h - r.top, r.top);
          model.mixer.update(dt * (1 + 0.45 * stride));
        };
        walk.weight = 0;
        dirty = true;
        r.button.classList.add('model-ready');
      })
      .catch(() => {});
  }
  return {
    draw(w, h, dt, still) {
      if (still && !dirty && w === camera.right && h === camera.top) return;
      dirty = false;
      if (w !== camera.right || h !== camera.top) {
        camera.right = w;
        camera.top = h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(1.35, devicePixelRatio, 1200 / w));
        renderer.setSize(w, h, false);
      }
      for (const r of riders) r.draw?.(h, dt);
      renderer.render(scene, camera);
    },
    dispose() {
      dead = true;
      dispose(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
