// The ballot at the end of the carriage. Everyone lines up by the exit door, a tap picks a traveller,
// and whoever is voted out is fired from the brass cannon outside into space.
// One scene covers the vote, a tie and the result, so nobody is reloaded between them.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { resolution, limited } from './last-train-resolution.js';
import { character, standAt } from './avatars3d/studio.js';
import { carriageEnd } from './last-train-pass.js';
import { look as finish, canLook } from './last-train-look.js';
import { wail } from './last-train-wail.js';
import { TEAM, noise, truthMoon } from './last-train-moon.js';

export const FIRE = 4.7; // seconds into the result: the cannon goes off
const SPACE = FIRE + 1.05, // the smoke clears among the stars
  REVEAL = 7, // the server gives the alignment
  LINE = 2.5,
  SKY = 400;
const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
const mix = T.MathUtils.lerp;
// How far the cannon has thrown them: off with a bang, then hanging long enough to scream.
const climb = (s) => (s > 0 ? 4.4 * (1 - Math.exp(-s * 2.3)) : 0);
const nearest = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
// A soft edge of light around a ball: the bubble and the planet's air.
const rim = (color, power, strength, floor = 0) =>
  new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color) }, power: { value: power }, strength: { value: strength }, floor: { value: floor } },
    vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 tint;uniform float power,strength,floor;varying vec3 n,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(tint,floor+strength*pow(f,power));}',
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });

function cannon() {
  const root = new T.Group(),
    metals = [];
  const metal = (color, roughness, metalness = 0.75) => {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness, fog: false, side: T.DoubleSide });
    metals.push(m);
    return m;
  };
  const brass = metal(0xe2a64a, 0.3),
    iron = metal(0x2f4a5e, 0.38, 0.6),
    dark = new T.MeshBasicMaterial({ color: 0x0b0a10, side: T.BackSide, fog: false }),
    red = metal(0x9c2436, 0.5, 0.15);
  const grain = paint(256, 128, (g, w, h) => {
    g.fillStyle = '#7a4726';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = i % 2 ? '#4f2a1550' : '#a9693a45';
      g.beginPath();
      const y = noise(i, 7.1) * h;
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + 5 * noise(i, 3.3), w * 0.6, y - 5 * noise(i, 9.7), w, y);
      g.stroke();
    }
    g.fillStyle = '#2b140a';
    for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 2);
  });
  const wood = new T.MeshStandardMaterial({ map: grain, roughness: 0.75, fog: false });
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  // The open flat car it stands on.
  add(root, box(4.4, 0.16, 3.1), wood, 0, -0.1, 0.05);
  add(root, box(4.5, 0.1, 0.1), brass, 0, -0.03, 1.6);
  for (const x of [-2.05, 2.05]) for (const z of [-1.3, 0, 1.3]) add(root, new T.CylinderGeometry(0.035, 0.035, 0.8, 10), brass, x, 0.35, z);
  for (const x of [-2.05, 2.05]) add(root, box(0.06, 0.06, 2.7), brass, x, 0.75, 0);
  // Cheeks and spoked wheels.
  const cheek = new T.Shape([[-0.85, 0], [0.62, 0], [0.5, 0.34], [0.2, 0.78], [-0.2, 0.78], [-0.42, 0.42], [-0.85, 0.24]].map(([x, y]) => new T.Vector2(x, y)));
  const side = new T.ExtrudeGeometry(cheek, { depth: 0.12, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  for (const x of [-0.66, 0.54]) {
    const c = add(root, side, wood, x, 0, 0);
    c.rotation.y = -Math.PI / 2;
    c.position.x = x + 0.12;
  }
  const hub = new T.CylinderGeometry(0.1, 0.12, 0.2, 20).rotateZ(Math.PI / 2),
    tyre = new T.TorusGeometry(0.42, 0.055, 12, 36).rotateY(Math.PI / 2),
    spoke = new T.CylinderGeometry(0.026, 0.034, 0.8, 8);
  for (const x of [-0.86, 0.86]) {
    const wheel = new T.Group();
    wheel.position.set(x, 0.47, 0.08);
    root.add(wheel);
    add(wheel, tyre, brass);
    add(wheel, hub, brass);
    for (let i = 0; i < 5; i++) add(wheel, spoke, red).rotation.x = (i * Math.PI) / 5;
  }
  // The barrel turns on its trunnions. Its own up is the way it points.
  const barrel = new T.Group();
  barrel.position.set(0, 0.66, 0);
  root.add(barrel);
  const lathe = (points, material) => add(barrel, new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), 44), material);
  lathe([[0.001, -0.62], [0.2, -0.6], [0.38, -0.5], [0.5, -0.3], [0.54, 0], [0.5, 0.4], [0.45, 0.8], [0.45, 1.02]], iron);
  lathe([[0.44, 1.0], [0.56, 1.04], [0.62, 1.12], [0.62, 1.2], [0.55, 1.26], [0.46, 1.24], [0.41, 1.16]], brass);
  lathe([[0.41, 1.2], [0.4, 0.2], [0.001, 0.18]], dark);
  for (const [r, y] of [[0.545, -0.12], [0.535, 0.2], [0.485, 0.62]]) {
    add(barrel, new T.TorusGeometry(r, 0.045, 12, 44).rotateX(Math.PI / 2), brass, 0, y, 0);
    for (let i = 0; i < 12; i++) add(barrel, new T.SphereGeometry(0.03, 8, 6), brass, Math.sin(i * 0.5236) * (r + 0.035), y, Math.cos(i * 0.5236) * (r + 0.035));
  }
  add(barrel, new T.SphereGeometry(0.13, 20, 14), brass, 0, -0.7, 0);
  add(barrel, new T.CylinderGeometry(0.1, 0.1, 1.32, 20).rotateZ(Math.PI / 2), brass);
  // A star on the front of the barrel.
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) star[i ? 'lineTo' : 'moveTo'](Math.sin(i * 0.6283) * (i % 2 ? 0.075 : 0.17), Math.cos(i * 0.6283) * (i % 2 ? 0.075 : 0.17));
  add(barrel, new T.ExtrudeGeometry(star, { depth: 0.03, bevelSize: 0.012, bevelThickness: 0.012 }), brass, 0, 0.41, 0.485);
  const fuse = new T.Object3D();
  fuse.position.set(0.4, -0.5, 0.34);
  barrel.add(fuse);
  add(barrel, new T.CylinderGeometry(0.022, 0.022, 0.2, 8), new T.MeshBasicMaterial({ color: 0xe9d9b0, fog: false }), 0.36, -0.44, 0.3).rotation.z = -0.6;
  return { root, barrel, fuse, metals, textures: [grain] };
}

function space(scene, soft) {
  const root = new T.Group();
  root.position.y = SKY;
  root.visible = false;
  scene.add(root);
  const textures = [];
  const count = limited ? 500 : 900,
    spots = new Float32Array(count * 3),
    shade = new Float32Array(count * 3),
    v = new T.Vector3(),
    c = new T.Color();
  for (let i = 0; i < count; i++) {
    v.set(noise(i, 12.98) - 0.5, noise(i, 78.23) - 0.5, -0.08 - noise(i, 39.42) * 0.5).normalize().multiplyScalar(52).toArray(spots, i * 3);
    c.setHSL(noise(i, 5.5) < 0.6 ? 0.6 : 0.1, 0.7, 0.62 + 0.38 * noise(i, 21.7)).multiplyScalar(0.35 + 0.65 * noise(i, 91.3)).toArray(shade, i * 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(spots, 3));
  geometry.setAttribute('color', new T.BufferAttribute(shade, 3));
  const stars = new T.Points(geometry, new T.PointsMaterial({ map: soft, size: 1.15, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  root.add(stars);
  const quad = new T.PlaneGeometry();
  const cloud = (color, opacity, w, h, x, y, z, turn = 0) => {
    const m = new T.Mesh(quad, new T.MeshBasicMaterial({ map: soft, color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    m.scale.set(w, h, 1);
    m.position.set(x, y, z);
    m.rotation.z = turn;
    root.add(m);
    return m;
  };
  cloud(0x3b2a8f, 0.75, 70, 26, -12, 8, -45, 0.4);
  cloud(0x1c5f8a, 0.6, 60, 18, 16, -2, -46, 0.5);
  cloud(0x8a2f7c, 0.4, 36, 12, 4, 6, -44, 0.35);
  // The world they left: snowfields, dark seas and cloud bands.
  const worldMap = paint(1024, 512, (g, w, h) => {
    const sea = g.createLinearGradient(0, 0, 0, h);
    sea.addColorStop(0, '#dcebff'); sea.addColorStop(0.3, '#2c6fae'); sea.addColorStop(0.7, '#1c4f90'); sea.addColorStop(1, '#dcebff');
    g.fillStyle = sea;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) {
      const k = Math.floor(noise(i, 2.3) * 11);
      g.fillStyle = ['#e9f3ff', '#7fa58f', '#c9dcec', '#5d8a78'][i % 4] + 'cc';
      g.beginPath();
      g.ellipse((noise(k, 14.1) + 0.12 * (noise(i, 9.4) - 0.5)) * w, h * (0.2 + 0.6 * noise(k, 5.7) + 0.12 * (noise(i, 3.9) - 0.5)), 8 + 30 * noise(i, 6.6), 5 + 15 * noise(i, 8.8), noise(i, 4.4) * 3, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,255,${0.12 + 0.25 * noise(i, 7.7)})`;
      g.beginPath();
      g.ellipse(noise(i, 19.9) * w, noise(i, 27.7) * h, 30 + 90 * noise(i, 3.1), 2 + 7 * noise(i, 5.3), -0.12, 0, 7);
      g.fill();
    }
  });
  textures.push(worldMap);
  const ball = new T.SphereGeometry(1, 56, 40);
  const globe = (map, shade, r, x, y, z, haze, power) => {
    const m = new T.Mesh(ball, new T.MeshStandardMaterial({ map, color: shade, roughness: 1, fog: false }));
    m.scale.setScalar(r);
    m.position.set(x, y, z);
    root.add(m);
    const air = new T.Mesh(ball, rim(haze, power, 0.9));
    air.scale.setScalar(r * 1.015);
    air.position.copy(m.position);
    root.add(air);
    return m;
  };
  const world = globe(worldMap, 0x55647c, 24, -9, -33.2, -28, 0x4fa8ff, 4.5);
  const moon = truthMoon(soft);
  root.add(moon.root);
  textures.push(...moon.textures);
  return { root, stars, moon, world, textures };
}

// people: [{ id, look, own, tag }]. Each tag is the button or name plate this scene keeps over its traveller.
// view is read every frame: { mode, picked, candidates, out, team, elapsed }.
export function ballot(canvas, people, view) {
  const fine = canLook(limited);
  const renderer = new T.WebGLRenderer({ canvas, antialias: !limited && !fine });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.05, 65);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ambient = new T.HemisphereLight(0xfff7ed, 0xffdacb, 1.65),
    sun = new T.DirectionalLight(0xffe1ad, 2.1),
    cool = new T.DirectionalLight(0x8fdfff, 1.4);
  sun.position.set(-4, 6, 5);
  cool.position.set(2, 4, -4);
  scene.add(ambient, sun, cool);
  if (fine) {
    sun.target.position.z = LINE;
    sun.position.set(-3, 7, 7);
    scene.add(sun.target);
  }
  const fx = fine && finish(renderer, scene, camera, { sun, wet: 0.9, shadow: 0.52, edge: 0.4, lights: [[sun, 2.1]] });
  let dead = false,
    frame,
    last = 0,
    since = performance.now(),
    tellAt,
    mode;
  const soft = paint(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of [[0, 1], [0.3, 0.55], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  const ring = paint(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [at, a] of [[0, 0.3], [0.56, 0.5], [0.66, 1], [0.7, 0.55], [1, 0]]) r.addColorStop(at, `rgba(255,214,120,${a})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  });
  const gun = cannon();
  gun.root.position.set(0, 0, -1.85);
  scene.add(gun.root);
  const end = carriageEnd(scene, renderer, {
    reduced,
    limited,
    ready(set) {
      if (set && fx) fx.room(set.materials, set.materials.filter((m) => m.map === set.maps.floor), [], [0, 1.3, 3.2], 1.5, walkers.map((w) => w.actor));
      for (const m of gun.metals) {
        m.envMap = end.reflection();
        m.envMapIntensity = 1.5;
        m.needsUpdate = true;
      }
    },
  });
  const beyond = space(scene, soft);
  const quad = new T.PlaneGeometry();
  const light = new T.Mesh(quad, new T.MeshBasicMaterial({ map: ring, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
  light.rotation.x = -Math.PI / 2;
  light.position.y = 0.05;
  light.scale.setScalar(1.7);
  light.visible = false;
  scene.add(light);
  const blast = new T.PointLight(0xffb45c, 0, 9);
  blast.position.set(0, 2.2, -1.2);
  scene.add(blast);
  // Sparks from the fuse, then smoke and embers from the muzzle.
  const puffs = [],
    PUFFS = limited ? 26 : 40;
  for (let i = 0; i < PUFFS; i++) {
    const smoke = i % 4 !== 0;
    const m = new T.Sprite(new T.SpriteMaterial({ map: soft, color: smoke ? 0xd9dcec : 0xffb347, transparent: true, depthWrite: false, fog: false, blending: smoke ? T.NormalBlending : T.AdditiveBlending }));
    m.visible = false;
    m.renderOrder = 12;
    m.smoke = smoke;
    scene.add(m);
    puffs.push(m);
  }
  const flash = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xfff3d0, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  flash.renderOrder = 30;
  flash.visible = false;
  scene.add(flash);
  const bubble = new T.Mesh(new T.SphereGeometry(1.02, 40, 28), rim(0xa9dcff, 2.4, 0.85, 0.03));
  bubble.visible = false;
  scene.add(bubble);

  const dispose = (root) =>
    root.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
  const n = people.length,
    middle = (n - 1) / 2;
  const walkers = people.map((p, i) => {
    const actor = new T.Group(),
      rig = new T.Group();
    const shadow = new T.Mesh(new T.CircleGeometry(0.42, 20), new T.MeshBasicMaterial({ color: 0x080910, transparent: true, opacity: 0.42, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    rig.rotation.order = 'YXZ';
    actor.add(shadow, rig);
    scene.add(actor);
    const w = { ...p, i, actor, rig, shadow, turn: 0, lift: 0 };
    character(p.look?.av || 'fox', p.look?.acc)
      .catch(() => character('cat'))
      .then((model) => {
        if (dead) return dispose(model.scene);
        if (fine) model.scene.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        standAt(model, 1.42, 0.04);
        rig.add(model.scene);
        w.mixer = model.mixer;
        w.model = model.scene;
        w.walk = model.walk;
        for (const clip of model.animations)
          if (['Idle', 'Celebrate'].includes(clip.name)) w[clip.name] = model.mixer.clipAction(clip).play();
        // Nobody breathes in step.
        w.Idle.time = (i * 0.37) % 1;
        p.tag.classList.add('model-ready');
      })
      .catch(() => {});
    return w;
  });
  const point = new T.Vector3(),
    goal = new T.Vector3(),
    look = new T.Vector3(),
    seat = new T.Vector3(),
    gaze = new T.Vector3(0, 0.6, LINE),
    muzzle = new T.Vector3(),
    aim = new T.Vector3(),
    tint = new T.Color(),
    moonlight = new T.Color(0xa9c2ff);
  const quality = resolution();
  let placed = false;

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (document.hidden || now - last < (reduced ? 60 : 15)) return;
    const dt = Math.min(0.12, (now - last) / 1000);
    last = now;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    if (mode !== view.mode) {
      mode = view.mode;
      since = now;
    }
    const factor = Math.min(1.5, devicePixelRatio, 1250 / width) * quality(!reduced);
    if (canvas.width !== Math.floor(width * factor) || canvas.height !== Math.floor(height * factor)) renderer.setSize(width * factor, height * factor, false);
    const aspect = width / height,
      clock = reduced ? 0 : now / 1000,
      out = mode === 'result' ? view.out : null,
      t = out ? view.elapsed() : -1,
      // Settled poses at once when a page opens in the middle, or with less motion.
      snap = !placed || reduced;
    placed = true;
    camera.aspect = aspect;
    // Close enough to read faces, wide enough for the whole line.
    const half = Math.max(1.3, (n * 0.455 + 0.42) / aspect),
      back = half / 0.364;
    const open = out ? ease(t, 0.9, 1.9) : 0;
    // It rests low behind the closed door, tips up to be boarded, then takes aim.
    const angle = T.MathUtils.degToRad(out ? mix(mix(14, 56, ease(t, 1.1, 2.1)), 92, ease(t, 3.25, 4.3)) : 14);
    const kick = t > FIRE ? Math.exp(-(t - FIRE) * 5) : 0;
    aim.set(0, Math.sin(angle), Math.cos(angle));
    gun.barrel.rotation.x = Math.PI / 2 - angle;
    gun.barrel.scale.set(1 + kick * 0.16, 1 - kick * 0.24, 1 + kick * 0.16);
    gun.root.position.y = reduced ? 0 : -kick * 0.12;
    gun.barrel.getWorldPosition(muzzle).addScaledVector(aim, 1.2);
    const inSpace = !!out && t >= SPACE;
    beyond.root.visible = inSpace;
    const team = inSpace ? view.team : null,
      // The colour starts to spread the moment the server tells us. Someone who joins later finds it already told.
      told = team ? (tellAt ??= t < REVEAL + 1.5 ? t : -9) : t,
      glow = team ? (reduced ? 1 : ease(t, told, told + 0.95)) : 0;
    // The written verdict waits for the moon, however slow the phone is.
    canvas.toggleAttribute('data-waiting', !!team && glow < 0.6);

    // ---- camera: the line, then the door, then up and out after them ----
    const shake = reduced ? 0 : kick * 0.09;
    if (inSpace) {
      camera.position.set(0, SKY, 7);
      camera.lookAt(0, SKY, 0);
      camera.rotation.z = reduced ? 0 : Math.sin(t * 0.35) * 0.03;
    } else {
      const sway = reduced ? 0 : 1;
      seat.set(sway * Math.sin(clock * 0.8) * 0.03, 1.1 + half * 0.32, LINE + back);
      goal.set(0, half * 0.38, LINE);
      if (out) {
        const watch = ease(t, 0.2, 2),
          near = reduced ? 0.6 : ease(t, 2.5, 4.5),
          chase = reduced ? 0 : ease(t, FIRE - 0.25, FIRE + 0.2);
        const wide = Math.max(6.4, 3.4 + 5.6 / aspect);
        seat.lerp(point.set(0, 1.75, wide), watch).lerp(point.set(0, 1.35, 3.1), near).lerp(point.set(0, 1.25, -0.5), chase);
        goal.lerp(point.set(0, 1.35, 0), watch).lerp(point.set(0, 1.5, -1.85), near).lerp(point.copy(muzzle).addScaledVector(aim, 0.3 + climb(t - FIRE)), chase);
      }
      if (snap || out) {
        camera.position.copy(seat);
        gaze.copy(goal);
      } else {
        camera.position.x = seat.x;
        camera.position.y = T.MathUtils.damp(camera.position.y, seat.y, 5, dt);
        camera.position.z = T.MathUtils.damp(camera.position.z, seat.z, 5, dt);
        gaze.lerp(goal, 1 - Math.exp(-5 * dt));
      }
      camera.position.x += shake * Math.sin(now * 0.09);
      camera.position.y += shake * Math.cos(now * 0.11);
      camera.lookAt(gaze);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    end.update(out ? t : clock % 240, open, null, 0);
    end.show(t < FIRE + 0.42);

    // ---- the travellers ----
    light.visible = false;
    const chosenAt = walkers.findIndex((w) => w.id === out);
    for (const w of walkers) {
      const { actor, rig, shadow, i } = w;
      const chosen = out === w.id,
        barred = !!view.candidates && !view.candidates.includes(w.id),
        picked = mode === 'vote' && view.picked === w.id;
      const x = (i - middle) * 0.88,
        curve = middle ? ((i - middle) / Math.max(middle, 3)) ** 2 : 0;
      let walking = 0,
        cheer = 0,
        face = 0;
      goal.set(x, 0, LINE + curve * 0.35 - (barred ? 0.75 : 0) + (picked ? 0.42 : 0));
      if (chosen) {
        // Down the line to the door, a hop into the barrel, and away.
        const step = ease(t, 0.5, 2.25),
          hop = T.MathUtils.clamp((t - 2.35) / 0.75, 0, 1),
          flight = Math.max(0, t - FIRE);
        point.set(0, 0, 0.35);
        look.copy(goal).lerp(point, step);
        walking = !reduced && t > 0.5 && step < 0.985 ? 1 : 0;
        face = walking ? Math.atan2(point.x - goal.x, point.z - goal.z) : hop ? 0 : Math.PI;
        let lean = 0,
          size = 1;
        if (hop > 0) {
          const sink = 0.62 * ease(hop, 0.55, 1);
          seat.copy(muzzle).addScaledVector(aim, 0.15 - sink);
          look.lerp(seat, hop);
          look.y += Math.sin(hop * Math.PI) * 0.75;
          lean = (Math.PI / 2 - angle) * hop;
          size = mix(1, 0.8, hop);
          cheer = ease(t, 3.2, 3.6) * (1 - ease(t, FIRE - 0.1, FIRE + 0.1));
          if (flight) look.addScaledVector(aim, climb(flight)).setX(look.x + flight * 0.4);
        }
        if (inSpace) {
          const drift = t - SPACE,
            slow = 1 - Math.exp(-drift * 1.5);
          look.set(mix(0.2, -Math.min(2.5, aspect * 1.05), ease(t, SPACE, REVEAL + 0.3)), SKY + mix(-2.6, 0.05, slow) + (reduced ? 0 : Math.sin(t * 0.9) * 0.12), mix(4.5, 0, slow) - drift * 0.05);
          size = 1.25;
        }
        actor.position.copy(look);
        rig.scale.setScalar(size);
        shadow.visible = !hop;
        if (inSpace) {
          const spin = reduced ? 0 : (1 - Math.exp(-(t - SPACE) * 1.6)) * 2.2; // the crying face stays turned to the window
          rig.rotation.set(reduced ? 0.1 : 0.1 + 0.18 * Math.sin(t * 0.8), reduced ? 0.35 : 0.35 * Math.sin(t * 0.5), reduced ? -0.25 : -2.2 + spin + Math.sin(t * 0.6) * 0.3);
          // Turn about the middle, not the feet.
          rig.position.set(0, -0.7 * size, 0).applyEuler(rig.rotation);
          bubble.position.copy(actor.position);
          bubble.scale.setScalar(1 + (reduced ? 0 : 0.02 * Math.sin(t * 3)));
        } else {
          w.turn = snap ? face : T.MathUtils.damp(w.turn, nearest(w.turn, face), 12, dt);
          rig.rotation.set(flight && !reduced ? lean + flight * 2.2 : lean, hop ? w.turn * (1 - hop) : w.turn, 0);
          rig.position.set(0, 0, 0);
        }
        actor.visible = true;
        const lit = 1 - ease(t, 2.1, 2.5);
        if (lit > 0) {
          light.visible = true;
          light.position.set(actor.position.x, 0.05, actor.position.z);
          light.material.opacity = lit;
        }
      } else {
        if (out) {
          // Everyone else makes way and turns to watch.
          // Each half of the line steps to its own side, so nobody crosses.
          const k = i > chosenAt ? i - 1 : i,
            half = Math.ceil((n - 1) / 2),
            side = k < half ? -1 : 1,
            row = side < 0 ? half - 1 - k : k - half;
          const step = ease(t, 0.15 + (row % 3) * 0.08, 1.5);
          point.set(side * (1.62 + Math.floor(row / 2) * 0.88 + (row % 2) * 0.42), 0, 1.5 + (row % 2) * 0.95);
          face = mix(0, Math.atan2(-point.x, -1.6 - point.z), ease(t, 1, 1.6));
          walking = !reduced && step > 0.01 && step < 0.98 ? 1 : 0;
          if (walking) face = Math.atan2(point.x - goal.x, point.z - goal.z);
          goal.lerp(point, step);
          actor.position.copy(goal);
          // A little jump at the bang.
          const jump = reduced ? 0 : T.MathUtils.clamp((t - FIRE - (k % 4) * 0.03) / 0.35, 0, 1);
          rig.position.y = Math.sin(jump * Math.PI) * 0.2;
        } else {
          const from = point.copy(actor.position);
          if (snap) actor.position.copy(goal);
          else actor.position.lerp(goal, 1 - Math.exp(-7 * dt));
          walking = !reduced && from.distanceTo(goal) > 0.12 ? 1 : 0;
          rig.position.y = 0;
          if (picked) {
            light.visible = true;
            light.position.set(actor.position.x, 0.05, actor.position.z);
            light.material.opacity = 0.9 + 0.1 * Math.sin(clock * 5);
            cheer = reduced ? 0 : 0.55 * Math.exp(-(w.asked = (w.asked || 0) + dt) * 1.1);
          } else w.asked = 0;
        }
        w.turn = snap ? face : T.MathUtils.damp(w.turn, nearest(w.turn, face), 9, dt);
        rig.rotation.set(0, w.turn, 0);
        rig.scale.setScalar(1);
        actor.visible = !inSpace;
        shadow.visible = true;
      }
      if (w.mixer && actor.visible) {
        cheer = w.Celebrate ? cheer : 0;
        w.lift = snap ? cheer : T.MathUtils.damp(w.lift, cheer, 12, dt);
        const stride = w.walk(dt, walking * (1 - w.lift), snap);
        if (w.Celebrate) w.Celebrate.weight = w.lift;
        w.Idle.weight = Math.max(0, 1 - stride - w.lift);
        w.mixer.update(reduced ? 0.001 : dt * (1 + w.lift * 0.6));
        // Screaming from the bang, and still sobbing under the moon.
        if (chosen && t > FIRE - 0.15) {
          w.wail ??= wail(w.model, w.look?.av || 'fox');
          w.wail(ease(t, FIRE - 0.15, FIRE + 0.1) * mix(1, 0.72, ease(t, REVEAL, REVEAL + 2)), t, reduced);
        }
      }
      // The tag spans the whole traveller, so a tap anywhere on them counts.
      const tag = w.tag;
      const gone = !!out && t > 2.2;
      tag.classList.toggle('quiet', !!out && t > 0.3);
      tag.hidden = gone || inSpace;
      if (!tag.hidden) {
        point.copy(actor.position).project(camera);
        const left = Math.round((width * (point.x + 1)) / 2),
          foot = Math.round((height * (1 - point.y)) / 2);
        point.copy(actor.position).setY(1.5).project(camera);
        const tall = Math.round(foot - (height * (1 - point.y)) / 2);
        point.copy(actor.position).setX(actor.position.x + 0.88).project(camera);
        const wide = Math.round((width * (point.x + 1)) / 2 - left);
        const at = left + '/' + foot + '/' + tall + '/' + wide;
        if (w.at !== at) {
          w.at = at;
          tag.style.cssText = `left:${left}px;top:${foot}px;--tall:${tall}px;--wide:${wide}px;z-index:${picked ? 5 : 2}`;
        }
      }
    }

    // ---- sparks, bang, smoke ----
    const burning = !!out && !reduced && t > 3.5 && t < FIRE,
      age = t - FIRE;
    puffs.forEach((m, i) => {
      m.visible = false;
      if (burning && i < 14) {
        const life = (t * 3 + noise(i, 7.3)) % 1;
        gun.fuse.getWorldPosition(m.position);
        m.position.x += (noise(i, 3.1) - 0.3) * life * 0.5;
        m.position.y += (noise(i, 5.9) - 0.2) * life * 0.5;
        m.position.z += noise(i, 8.3) * life * 0.3;
        m.material.color.setHex(0xffc65c);
        m.material.blending = T.AdditiveBlending;
        m.material.opacity = 1 - life;
        m.scale.setScalar(0.05 + 0.13 * noise(i, 2.7));
        m.visible = true;
      } else if (out && !reduced && age > 0 && !inSpace) {
        const grow = 1 - Math.exp(-age * 6),
          a = noise(i, 12.98) * 6.283,
          r = grow * (m.smoke ? 0.4 + noise(i, 4.7) * 1.7 : 1 + noise(i, 6.1) * 2.8);
        m.position.copy(muzzle).addScaledVector(aim, grow * (0.3 + noise(i, 9.1) * 2.6));
        m.position.x += Math.cos(a) * r;
        // Mostly behind them, so the flight stays in view.
        m.position.z += Math.sin(a) * r * 0.5 - 0.7;
        m.position.y += Math.sin(a * 2) * 0.3;
        m.material.color.setHex(m.smoke ? 0xcfd4e8 : 0xffa63d);
        m.material.blending = m.smoke ? T.NormalBlending : T.AdditiveBlending;
        m.material.opacity = m.smoke ? 0.6 * (1 - age * 0.9) : 1 - age;
        m.scale.setScalar(m.smoke ? 0.5 + grow * (1 + noise(i, 1.9) * 1.3) : 0.1 + 0.14 * noise(i, 2.2));
        m.visible = true;
      }
    });
    blast.intensity = burning ? 0.35 + 0.2 * Math.sin(now * 0.05) : age > 0 && !inSpace ? 60 * Math.exp(-age * 7) : 0;
    // White at the bang, and again as the picture leaves the train for the stars.
    const white = !out || reduced ? 0 : Math.max(age > 0 ? 0.75 * Math.exp(-age * 9) : 0, 1 - Math.abs(t - SPACE) / 0.3);
    flash.visible = white > 0.01;
    if (flash.visible) {
      flash.material.opacity = Math.min(1, white);
      camera.getWorldDirection(point);
      flash.position.copy(camera.position).addScaledVector(point, 1);
      flash.scale.set(5.5 * Math.max(1, aspect / 1.8), 5.5, 1);
    }

    // ---- space ----
    bubble.visible = inSpace;
    scene.background.setHex(inSpace ? 0x070616 : t > FIRE - 0.25 ? 0x15163c : 0x140c16);
    if (inSpace) {
      tint.setHex(TEAM[team] || 0xffffff);
      beyond.stars.rotation.z = reduced ? 0 : t * 0.012;
      // Big enough to fill the sky behind them, whatever the shape of the screen.
      const wide = Math.min(1, aspect / 1.9);
      beyond.moon.root.position.set(5.2 * Math.max(0, aspect - 1) / 1.1, 1.7, -26);
      beyond.moon.root.scale.setScalar(8.6 * wide);
      beyond.moon.update({ shade: reduced ? 1 : ease(t, SPACE + 0.1, REVEAL - 0.1), turn: glow, team, time: t, calm: reduced });
      beyond.world.rotation.y = 0.4 + t * 0.02;
      bubble.material.uniforms.tint.value.setHex(0xa9dcff).lerp(tint, glow);
      ambient.color.copy(moonlight).lerp(tint, glow * 0.35);
      ambient.intensity = 1.1;
      scene.environmentIntensity = 0.12; // the carriage is far below
      cool.color.setHex(0x8fdfff).lerp(tint, glow);
      cool.intensity = 1.6 + glow * 2.4;
    } else {
      ambient.color.setHex(0xfff7ed);
      ambient.intensity = fx && fx.on ? 0.95 : 1.65;
      scene.environmentIntensity = 1.5;
      cool.color.setHex(0x8fdfff);
      cool.intensity = 1.4;
    }
    if (fx) fx.render([flash, light, ...puffs], !inSpace);
    else renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(draw);
  return {
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      dispose(scene);
      end.dispose();
      if (fx) fx.dispose();
      for (const map of [soft, ring, ...gun.textures, ...beyond.textures]) map.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
