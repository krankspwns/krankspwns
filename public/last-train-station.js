// The night station. One scene runs from "Meet the two teams" to the train pulling away:
// everyone waits on the platform, climbs aboard, the doors close and the carriages slide off.
// It only ever receives each traveller's public look. The set is baked by tools/last-train/carriage.py station.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { resolution, limited } from './last-train-resolution.js';
import { character, standAt } from './avatars3d/studio.js';
import { loadSet, polish, reflect } from './last-train-sets.js';
import { pictures } from './last-train-pass.js';

const BAY = 15.4, // one carriage, and the platform beside it
  DOOR = 3.2, // the two doorways are this far either side of the middle
  STEP_IN = 0.34, // floor height inside
  EDGE = 0.32; // the carriage side stands this far behind the platform edge
const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
const mix = T.MathUtils.lerp;
const seed = (i, n) => {
  const v = Math.sin((i + 1) * n) * 43758.5453;
  return v - Math.floor(v);
};
export const preloadStation = () => Promise.all([loadSet('station'), pictures()]).catch(() => {});

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of [[0, 1], [0.35, 0.5], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}

// timeline() gives { waiting, calm, paused, elapsed, duration }.
export function mount(canvas, cast, timeline) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !limited });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.1, 90);
  scene.background = new T.Color(0x16213f);
  const sun = new T.DirectionalLight(0xffdcae, 2.2),
    cool = new T.DirectionalLight(0x86b6ff, 1.9);
  sun.position.set(-3, 5, 6);
  cool.position.set(3, 5, -4);
  scene.add(new T.HemisphereLight(0xf4efff, 0xffd2a8, 1.5), sun, cool);
  const textures = [],
    quad = new T.PlaneGeometry(),
    soft = softDot(),
    quality = resolution();
  textures.push(soft);
  let dead = false,
    frame,
    last = 0,
    reflection,
    leaves = [],
    dirty = true,
    settled = false,
    rest = null,
    left = 0; // when the page moved on and the train kept going
  const train = new T.Group();
  scene.add(train);

  loadSet('station')
    .then((set) => {
      if (dead) return;
      for (const m of set.materials) m.fog = false;
      const pieces = { train: [], deck: [] };
      for (const o of [...set.scene.children]) pieces[o.name.startsWith('deck') ? 'deck' : 'train'].push(o);
      // The train is a loop of three carriages, so its end never comes into view.
      for (const bay of [-1, 0, 1]) {
        const coach = new T.Group(),
          floor = new T.Group();
        coach.position.x = floor.position.x = bay * BAY;
        for (const [name, group] of [['train', coach], ['deck', floor]]) for (const o of pieces[name]) group.add(bay ? o.clone() : o);
        train.add(coach);
        scene.add(floor);
      }
      leaves = Object.entries(set.parts).map(([name, part]) => ({ ...part, side: Math.sign(part.slide[0]), east: name.startsWith('East') }));
      reflection = reflect(renderer, scene, 0, 1.6, 2.4);
      polish(set.materials, reflection.texture);
      dirty = true;
    })
    .catch(() => {});

  pictures()
    .then(([sky, far, wood]) => {
      if (dead) return;
      const layer = (image, repeat, w, h, y, z, order, clear) => {
        const map = new T.Texture(image);
        map.wrapS = T.RepeatWrapping;
        map.repeat.x = repeat;
        map.colorSpace = T.SRGBColorSpace;
        map.needsUpdate = true;
        textures.push(map);
        const m = new T.Mesh(quad, new T.MeshBasicMaterial({ map, transparent: clear, depthWrite: !clear, fog: false }));
        m.scale.set(w, h, 1);
        m.position.set(0, y, z);
        m.renderOrder = order;
        scene.add(m);
      };
      layer(sky, 2, 150, 40, 8, -42, 0, false);
      layer(far, 2, 118, 14, 7, -36, 1, true);
      layer(wood, 5, 100, 6.4, 3.4, -20, 2, true);
      dirty = true;
    })
    .catch(() => {});

  const glow = (color, opacity) => new T.MeshBasicMaterial({ map: soft, color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  // Warm light that falls out of the open doors.
  const spills = [-1, 1].map((side) => {
    const m = new T.Mesh(quad, glow(0xffa94f, 0));
    m.rotation.x = -Math.PI / 2;
    m.scale.set(2.9, 4.6, 1);
    m.position.set(side * DOOR, 0.03, 0.9);
    m.renderOrder = 3;
    scene.add(m);
    return m;
  });
  const flakes = new T.InstancedMesh(quad, new T.MeshBasicMaterial({ map: soft, color: 0xeef4ff, transparent: true, opacity: 0.85, depthWrite: false }), limited ? 70 : 130);
  flakes.frustumCulled = false;
  flakes.renderOrder = 9;
  scene.add(flakes);
  const matrix = new T.Matrix4();
  const steam = Array.from({ length: limited ? 14 : 24 }, (_, i) => {
    const m = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xdfe6f7, transparent: true, depthWrite: false }));
    m.visible = false;
    m.renderOrder = 8;
    scene.add(m);
    return { m, i };
  });

  const release = (root) =>
    root.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
  const patch = new T.CircleGeometry(0.42, 20),
    dark = new T.MeshBasicMaterial({ color: 0x070914, transparent: true, opacity: 0.45, depthWrite: false });
  const n = cast.length,
    actors = [];
  cast.forEach(({ av, acc }, i) => {
    character(av, acc)
      .catch(() => character('cat'))
      .then((model) => {
        if (dead) return release(model.scene);
        standAt(model, 1.42, 0.02);
        const root = new T.Group(),
          shadow = new T.Mesh(patch, dark);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.025;
        root.add(model.scene, shadow);
        scene.add(root);
        const clip = (name) => model.mixer.clipAction(model.animations.find((a) => a.name === name)).play();
        actors.push({ i, root, shadow, mixer: model.mixer, idle: clip('Idle'), walk: clip('Walk') });
        dirty = true;
      })
      .catch(() => {});
  });

  const stop = () => {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(frame);
    canvas.classList.remove('ready');
    reflection?.dispose();
    for (const map of textures) map.dispose();
    for (const { root } of actors) release(root);
    renderer.dispose();
    renderer.forceContextLoss();
  };
  canvas.addEventListener('webglcontextlost', stop, { once: true });

  // Two rows on the platform once there are more than seven.
  const rows = n > 7 ? 2 : 1,
    perRow = Math.ceil(n / rows);
  function spot(i, wide) {
    const back = rows > 1 && i % 2 ? 1 : 0,
      count = rows > 1 ? (back ? Math.floor(n / 2) : perRow) : n,
      place = rows > 1 ? Math.floor(i / 2) : i;
    return [(place - (count - 1) / 2 + (rows > 1 && count === perRow && n % 2 === 0 ? (back ? 0.25 : -0.25) : 0)) * wide, back ? 1.55 : 2.6];
  }

  function draw(now) {
    if (dead || !canvas.isConnected) return stop();
    frame = requestAnimationFrame(draw);
    if (document.hidden || !actors.length || now - last < 15) return;
    const clock = timeline(),
      { calm, waiting, paused, duration } = clock;
    const parted = !!canvas.closest('.boarding-departure');
    // The next page is loading by now. The train simply keeps rolling out of the picture.
    if (parted && !left) left = now;
    if (!parted) rest = clock.elapsed;
    const elapsed = parted ? Math.max(rest ?? duration, duration - 0.35) + (now - left) / 1000 : clock.elapsed;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const factor = Math.min(devicePixelRatio, 1.6, 1250 / width) * quality(!calm && !paused);
    const pw = Math.floor(width * factor),
      ph = Math.floor(height * factor);
    if (canvas.width !== pw || canvas.height !== ph) {
      renderer.setSize(pw, ph, false);
      dirty = true;
    }
    const moving = !calm && (waiting || !paused);
    // A ticket turns gold as its traveller steps in. The page may have redrawn them since.
    if (!waiting && !calm) {
      const tickets = canvas.closest('.platform-scene')?.querySelectorAll('.boarding-person');
      if (tickets) for (const { i, root } of actors) tickets[i]?.classList.toggle('aboard', !root.visible);
    }
    if (!dirty && !moving && settled === elapsed) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    settled = elapsed;
    dirty = false;

    const time = calm ? 0 : now / 1000,
      t = waiting ? 0 : calm ? 0.3 : elapsed,
      aspect = width / height;
    // Everything below is written for a six-second boarding.
    const s = (t * 6) / (duration || 6);
    const closing = ease(s, 4.35, 4.85),
      open = waiting ? 0 : calm ? 1 : ease(s, 0.15, 0.7) * (1 - closing);
    const pull = Math.max(0, s - 5.0),
      travel = calm ? 0 : 0.9 * pull * pull + 0.55 * pull ** 3;
    train.position.x = -(travel % BAY);
    train.position.y = travel ? Math.sin(time * 21) * 0.006 : 0;
    for (const { o, from, side } of leaves) o.position.x = from.x + side * 0.7 * open;
    for (const m of spills) m.material.opacity = 0.62 * open;

    // ---- camera: a wide platform under the team board, then in towards the doors ----
    const near = waiting ? 0 : calm ? 1 : ease(s, 0, 1.3),
      room = (rows > 1 ? perRow * 1.3 : n * 1.12) + 0.8;
    const tan = Math.tan(T.MathUtils.degToRad(15));
    const wideH = Math.max(6.3, room / aspect),
      nearH = Math.max(4.3, 9.4 / aspect);
    const tall = mix(wideH, nearH, near),
      focus = mix(2.4, 0.9, near);
    const middle = mix(tall * 0.5 - 0.16, tall * 0.5 - (n > 6 ? 1.35 : 0.95), near),
      sway = calm ? 0 : Math.sin(time * 0.35) * 0.12;
    camera.aspect = aspect;
    camera.position.set(sway, middle + mix(0.35, 1.15, near), focus + tall / 2 / tan);
    camera.lookAt(sway * 0.4, middle, focus);
    camera.updateProjectionMatrix();

    // ---- the travellers ----
    const wide = Math.min(rows > 1 ? 1.6 : 2, (tall * aspect - 1.1) / Math.max(perRow, 1));
    const lanes = Math.ceil(n / 2);
    for (const { root, shadow, i, mixer, idle, walk } of actors) {
      const [hx, hz] = spot(i, waiting || calm ? wide : Math.min(rows > 1 ? 1.6 : 2, (wideH * aspect - 1.1) / perRow));
      let x = hx,
        z = hz,
        y = 0,
        stride = 0,
        face = -hx * 0.05;
      root.visible = true;
      if (!waiting && !calm) {
        // The nearest to each doorway go first, one after another.
        const side = hx < 0 || (hx === 0 && i % 2) ? -1 : 1;
        const mates = actors.filter((a) => {
          const [ax] = spot(a.i, 1);
          return (ax < 0 || (ax === 0 && a.i % 2) ? -1 : 1) === side;
        });
        const turn = mates.sort((a, b) => Math.abs(Math.abs(spot(a.i, 1.3)[0]) - DOOR) + spot(a.i, 1)[1] - (Math.abs(Math.abs(spot(b.i, 1.3)[0]) - DOOR) + spot(b.i, 1)[1]) || a.i - b.i).findIndex((a) => a.i === i);
        const start = 0.55 + turn * Math.min(0.85, 2.2 / Math.max(1, Math.max(mates.length, lanes) - 1)),
          u = (s - start) / 1.45;
        const dx = side * DOOR;
        if (u >= 1) {
          root.visible = false;
          continue;
        }
        const over = ease(u, 0, 0.62),
          into = ease(u, 0.45, 1);
        const mid = [mix(hx, dx, over), mix(hz, 0.75, over)];
        x = mid[0];
        z = mix(mid[1], -1.5, into);
        y = STEP_IN * ease(-z, -0.28, EDGE);
        stride = u > 0 ? 1 : 0;
        const way = u < 0.5 ? Math.atan2(dx - hx, 0.75 - hz) : Math.PI;
        const look = u < 0.5 ? way : mix(Math.atan2(dx - hx, 0.75 - hz), Math.PI * Math.sign(Math.atan2(dx - hx, 0.75 - hz) || 1), ease(u, 0.5, 0.75));
        face = mix(face, look, ease(u, -0.12, 0.12));
        root.scale.setScalar(1 - 0.1 * into);
      } else root.scale.setScalar(1);
      root.position.set(x, y, z);
      root.rotation.y = face;
      shadow.visible = z > 0.2;
      walk.weight = stride;
      idle.weight = 1 - stride;
      if (calm) mixer.setTime(i * 0.27);
      else if (!paused || waiting) mixer.update(dt * (stride ? 1.55 : 1));
    }

    // ---- snow and steam ----
    for (let i = 0; i < flakes.count; i++) {
      const u = (seed(i, 78.23) + time * (0.045 + 0.04 * seed(i, 21.7))) % 1,
        size = 0.03 + 0.045 * seed(i, 39.4);
      matrix.makeScale(size, size, 1).setPosition((seed(i, 12.98) - 0.5) * 17 + Math.sin(time * 0.6 + i) * 0.3 - travel * 0.02, 7 * (1 - u), seed(i, 5.5) * 6.5 - 0.1);
      flakes.setMatrixAt(i, matrix);
    }
    flakes.instanceMatrix.needsUpdate = true;
    const puff = waiting ? 0.35 : calm ? 0 : 0.35 + 0.65 * ease(s, 4.3, 5);
    for (const { m, i } of steam) {
      const life = (time * (waiting ? 0.16 : 0.42) + seed(i, 9.1)) % 1;
      m.visible = !calm;
      const size = 0.5 + life * 2.1;
      m.scale.set(size * 1.3, size, 1);
      m.position.set((seed(i, 33.3) - 0.5) * 15 + life * 0.7, 0.05 + life * 1.1, 0.25 + seed(i, 7.7) * 0.5);
      m.material.opacity = puff * 0.42 * Math.sin(Math.PI * life);
    }
    renderer.render(scene, camera);
    if (+canvas.dataset.loaded !== actors.length) canvas.dataset.loaded = actors.length;
    if (leaves.length) canvas.classList.add('ready');
  }
  frame = requestAnimationFrame(draw);
  return stop;
}
