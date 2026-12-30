// The ending. The train races through the night with the winners dancing on its roof, in front of the moon that
// told the truth, while the other team drifts past in their bubbles.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { resolution, limited } from './last-train-resolution.js';
import { character, standAt } from './avatars3d/studio.js';
import { loadSet, polish, reflect } from './last-train-sets.js';
import { look, canLook } from './last-train-look.js';
import { pictures } from './last-train-pass.js';
import { TEAM, noise, truthMoon } from './last-train-moon.js';

const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
const mix = T.MathUtils.lerp;
const BAY = 15.4,
  STAND = -0.42; // how far back on the roof they dance
const PAPER = { good: [0xffd25e, 0x4dffb0, 0xfff6dc, 0x37b8ff], bad: [0xff3650, 0xffb347, 0x7a1f4a, 0xfff0e0] };

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 1], [0.3, 0.52], [0.62, 0.14], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

// people: [{ av, acc, won, tag }]. Each tag is the name plate this scene keeps beside its traveller.
// clock() gives { calm, elapsed, side }: side is the width in pixels kept clear for the buttons on the right.
export function mount(canvas, team, people, clock) {
  const fine = canLook(limited);
  const renderer = new T.WebGLRenderer({ canvas, antialias: !limited && !fine });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.1, 120);
  const stage = canvas.parentElement;
  for (const p of people) p.tag.hidden = true;
  const bad = team === 'bad',
    tint = new T.Color(TEAM[team]);
  scene.background = new T.Color(bad ? 0x14061a : 0x07182c);
  const sun = new T.DirectionalLight(0xffdcae, 2.2),
    rimLight = new T.DirectionalLight(tint, 2.6);
  sun.position.set(-3, 5, 7);
  rimLight.position.set(1, 6, -5);
  const fill = new T.HemisphereLight(0xf6f0ff, 0xffd2a8, 1.45);
  scene.add(fill, sun, rimLight);
  let fx;
  const soft = softDot(),
    quad = new T.PlaneGeometry(),
    quality = resolution(),
    textures = [soft],
    moon = truthMoon(soft);
  textures.push(...moon.textures);
  scene.add(moon.root);
  let dead = false,
    frame,
    last = 0,
    reflection,
    roof = 0;
  const layers = [];

  const train = new T.Group();
  scene.add(train);
  loadSet('station')
    .then((set) => {
      if (dead) return;
      // The baked carriage takes on a little of the moonlight.
      const wash = new T.Color(bad ? 0xe09aa6 : 0xb4e6da);
      for (const m of set.materials) {
        m.fog = false;
        m.color.copy(wash);
      }
      const home = set.scene.children.filter((o) => !o.name.startsWith('deck'));
      for (const bay of [-1, 0, 1]) {
        const g = new T.Group();
        g.position.x = bay * BAY;
        for (const o of home) g.add(bay ? o.clone() : o);
        train.add(g);
      }
      train.updateMatrixWorld(true);
      roof = new T.Raycaster(new T.Vector3(0.4, 9, STAND), new T.Vector3(0, -1, 0)).intersectObject(train, true)[0]?.point.y || 3.8;
      reflection = reflect(renderer, scene, 0, 1.6, 2.4);
      polish(set.materials, reflection.texture);
      if (!fine) return;
      // The moon is behind them, so their shadows fall forward over the roof.
      rimLight.target.position.set(0, roof, STAND);
      rimLight.position.set(1.5, roof + 6, STAND - 4.2);
      scene.add(rimLight.target);
      fx = look(renderer, scene, camera, { sun: rimLight, floor: roof, wet: 0, shadow: 0.5, area: [44, 2.2], edge: 0.36, lights: [[fill, 0.8], [sun, 2], [rimLight, 3.4]] });
      fx.room(set.materials, [], [], [0, roof + 1.4, STAND + 0.6], 0.9, actors.map((a) => a.root));
    })
    .catch(() => {});
  pictures()
    .then(([sky, far, wood]) => {
      if (dead) return;
      const layer = (image, repeat, w, h, y, z, order, clear, color, speed) => {
        const map = new T.Texture(image);
        map.wrapS = T.RepeatWrapping;
        map.repeat.x = repeat;
        map.colorSpace = T.SRGBColorSpace;
        map.needsUpdate = true;
        textures.push(map);
        const m = new T.Mesh(quad, new T.MeshBasicMaterial({ map, color, transparent: clear, depthWrite: false, fog: false }));
        m.scale.set(w, h, 1);
        m.position.set(0, y, z);
        m.renderOrder = order;
        scene.add(m);
        layers.push({ map, rate: (speed * repeat) / w });
      };
      layer(sky, 2, 230, 62, 15, -70, -2, false, bad ? 0xb06a86 : 0x78bcb8, 0);
      layer(far, 2, 130, 15, 3.6, -30, 6, true, bad ? 0x9c5a78 : 0x7cc0bd, 1.1);
      layer(wood, 5, 100, 6.4, 3.1, -13, 6, true, bad ? 0x8a4c66 : 0x6aa9a6, 9);
    })
    .catch(() => {});

  // Smoke from the roof vents, and snow whipping past.
  const steam = Array.from({ length: limited ? 14 : 22 }, () => {
    const m = new T.Sprite(new T.SpriteMaterial({ map: soft, color: bad ? 0xd8a2b2 : 0xbfe6de, transparent: true, depthWrite: false }));
    m.renderOrder = 7;
    scene.add(m);
    return m;
  });
  const snow = new T.InstancedMesh(quad, new T.MeshBasicMaterial({ map: soft, color: 0xeaf4ff, transparent: true, opacity: 0.75, depthWrite: false }), limited ? 40 : 80);
  snow.frustumCulled = false;
  snow.renderOrder = 8;
  scene.add(snow);

  // Paper that keeps falling, and rockets over the roof.
  const matrix = new T.Matrix4(),
    spin = new T.Quaternion(),
    euler = new T.Euler(),
    at = new T.Vector3(),
    size = new T.Vector3(),
    color = new T.Color();
  const paper = new T.InstancedMesh(quad, new T.MeshBasicMaterial({ side: T.DoubleSide }), limited ? 90 : 170);
  paper.frustumCulled = false;
  paper.renderOrder = 9;
  for (let i = 0; i < paper.count; i++) paper.setColorAt(i, color.setHex(PAPER[team][i % 4]));
  scene.add(paper);
  const SPARKS = 42,
    SHELLS = 3,
    points = new Float32Array(SPARKS * SHELLS * 3),
    shades = new Float32Array(SPARKS * SHELLS * 3);
  const burst = new T.BufferGeometry();
  burst.setAttribute('position', new T.BufferAttribute(points, 3));
  burst.setAttribute('color', new T.BufferAttribute(shades, 3));
  const sparks = new T.Points(burst, new T.PointsMaterial({ map: soft, size: 0.62, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  sparks.frustumCulled = false;
  sparks.renderOrder = 5;
  scene.add(sparks);

  const release = (root) =>
    root.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
  const patch = new T.CircleGeometry(0.42, 20),
    dark = new T.MeshBasicMaterial({ color: 0x070914, transparent: true, opacity: 0.45, depthWrite: false });
  const shell = new T.SphereGeometry(1, 32, 22);
  const winners = people.filter((p) => p.won),
    losers = people.filter((p) => !p.won),
    actors = [];
  const enter = (list) =>
    list.forEach((p, i) => {
      character(p.av, p.acc)
        .catch(() => character('cat'))
        .then((model) => {
          if (dead) return release(model.scene);
          standAt(model, 1.42, 0.02);
          if (fine) model.scene.traverse((o) => { if (o.isMesh) o.castShadow = true; });
          const root = new T.Group(),
            rig = new T.Group();
          rig.add(model.scene);
          root.add(rig);
          if (p.won) {
            const shadow = new T.Mesh(patch, dark);
            shadow.rotation.x = -Math.PI / 2;
            shadow.position.y = 0.03;
            root.add(shadow);
          } else {
            model.scene.position.y -= 0.72;
            const bubble = new T.Mesh(shell, new T.MeshPhongMaterial({ color: 0xbfe2ff, transparent: true, opacity: 0.17, shininess: 130, specular: 0xffffff, depthWrite: false }));
            const edge = new T.Mesh(quad, new T.MeshBasicMaterial({ map: ringMap(), color: 0xcfe9ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }));
            edge.scale.setScalar(2.16);
            bubble.renderOrder = 10;
            edge.renderOrder = 11;
            root.add(bubble, edge);
            root.edge = edge;
          }
          root.visible = false;
          scene.add(root);
          const clip = (name) => {
            const a = model.animations.find((x) => x.name === name);
            return a ? model.mixer.clipAction(a).play() : null;
          };
          const idle = clip('Idle'),
            party = p.won ? clip('Celebrate') : null;
          model.mixer.setTime(i * 0.31);
          actors.push({ p, i, root, rig, mixer: model.mixer, idle, party });
        })
        .catch(() => {});
    });
  let rings;
  function ringMap() {
    if (rings) return rings;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d'),
      r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [k, a] of [[0, 0], [0.74, 0.03], [0.9, 0.5], [0.925, 0.85], [0.95, 0]]) r.addColorStop(k, `rgba(255,255,255,${a})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    textures.push((rings = new T.CanvasTexture(c)));
    return rings;
  }
  enter(winners);
  enter(losers);

  const stop = () => {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(frame);
    stage.classList.replace('ready', 'plain');
    reflection?.dispose();
    for (const map of textures) map.dispose();
    release(scene);
    fx?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  canvas.addEventListener('webglcontextlost', stop, { once: true });

  // One line along the roof. The first winner takes the middle, the next ones fill out to both sides.
  const slotOf = (i) => (winners.length % 2 ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 0.5));
  // Where each bubble floats, in half-widths and half-heights of the open picture: clear of the title and the dancers.
  // Past 1 is the sky above the buttons.
  const OVER = [[0.92, 0.72], [1.24, 0.76], [0.6, 0.76], [1.54, 0.72]],
    ROUND = [[-0.8, 0.3], [0.8, 0.1], [-0.56, 0.04], [0.56, 0.2], [-0.82, -0.2], [0.8, -0.4], [0.5, -0.3], [-0.54, -0.44]],
    TALL = [[-0.74, 0.46], [0.74, 0.52], [-0.28, 0.56], [0.3, 0.6]];
  let hung = '';
  const point = new T.Vector3();

  function draw(now) {
    if (dead) return;
    frame = requestAnimationFrame(draw);
    if (!canvas.isConnected || document.hidden || now - last < 15) return;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const box = canvas.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return; // scrolled away to the cast
    const { calm, elapsed, side } = clock();
    const factor = Math.min(devicePixelRatio, 1.6, 1250 / width) * quality(!calm);
    const pw = Math.floor(width * factor),
      ph = Math.floor(height * factor);
    if (canvas.width !== pw || canvas.height !== ph) renderer.setSize(pw, ph, false);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const time = calm ? 3 : now / 1000,
      t = calm ? 20 : elapsed;

    if (!roof) return;
    // ---- camera: the moon first, then down to the roof ----
    const open = (width - side) / height, // the part of the picture nothing covers
      n = winners.length,
      down = ease(t, 1.5, 3);
    const gap = n > 7 ? 0.98 : n > 4 ? 1.12 : 1.35;
    const tall = Math.max(4.7, (n * gap + 0.5) / open),
      reach = tall / 2 / Math.tan(T.MathUtils.degToRad(15));
    const middle = roof + tall * 0.15,
      rumble = calm ? 0 : Math.sin(time * 23) * 0.008;
    camera.aspect = width / height;
    camera.position.set(calm ? 0 : Math.sin(time * 0.3) * 0.16, middle + 0.5, STAND + reach);
    camera.lookAt(0, middle + mix(2.3, 0, down), STAND);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] += side / width;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    train.position.y = rumble;
    for (const l of layers) l.map.offset.x = calm ? 0 : (time * l.rate) % 1;

    // The moon hangs right behind the dancers.
    const depth = 48 + reach,
      half = Math.tan(T.MathUtils.degToRad(15)) * depth,
      drop = (0.5 / reach) * 48; // the camera looks down a little, so far things sit lower
    moon.root.position.set(0, middle - drop + half * 0.13, STAND - 48);
    moon.root.scale.setScalar(half * Math.min(0.62, open * 0.6));
    const turn = ease(t, 0.75, 1.7);
    moon.update({ shade: ease(t, 0, 0.7), turn, team, time, calm });

    // ---- the travellers ----
    const signature = [width, height, side, calm].join();
    const settle = signature !== hung || t < 9;
    for (const a of actors) {
      const { p, i, root, rig, mixer, idle, party } = a;
      if (p.won) {
        const x = slotOf(i),
          start = 1.7 + Math.abs(x) * 0.17,
          u = T.MathUtils.clamp((t - start) / 0.6, 0, 1);
        root.visible = u > 0;
        // They drop in with a bounce, then each celebrates in their own way.
        root.position.set(x * gap, roof + rumble, STAND);
        rig.position.y = (1 - ease(u, 0, 0.75)) * 2.8 + Math.sin(Math.PI * T.MathUtils.clamp(u * 2.6 - 1.6, 0, 1)) * 0.22;
        root.rotation.y = -x * 0.06;
        if (party) {
          // Two rounds of joy, then a breather. The clip begins and ends at rest, so the change never shows.
          const span = party.getClip().duration,
            beat = Math.max(0, t - start - 0.8) / span + (i % 3),
            joy = calm ? 1 : t < start + 0.8 || Math.floor(beat) % 3 === 2 ? 0 : 1;
          party.timeScale = 0;
          party.time = calm ? span / 2 : (beat % 1) * span;
          party.weight = joy;
          idle.weight = 1 - joy;
        }
      } else {
        // Drifting past on both sides of the moon, tumbling a little.
        const [fx, fy] = (side ? [...OVER, ...ROUND] : [...TALL, ...ROUND])[i % 12],
          z = STAND + 1.6,
          d = reach - 1.6,
          h = Math.tan(T.MathUtils.degToRad(15)) * d,
          sideways = Math.sign(fx),
          u = ease(t, 2.2 + i * 0.18, 3.8);
        root.visible = u > 0;
        root.position.set(
          fx * open * h + sideways * (1 - u) * h + (calm ? 0 : Math.sin(time * 0.23 + i * 2) * 0.12),
          middle + (0.5 / reach) * 1.6 + h * fy + (1 - u) * 1.4 + (calm ? 0 : Math.sin(time * 0.7 + i * 1.7) * 0.09),
          z,
        );
        root.scale.setScalar(h * (losers.length > 4 ? 0.155 : 0.19));
        rig.rotation.set(0.15, calm ? 0.2 : Math.sin(time * 0.4 + i) * 0.6, sideways * -0.28 + (calm ? 0 : Math.sin(time * 0.5 + i * 2) * 0.25));
        root.edge.quaternion.copy(camera.quaternion);
      }
      if (root.visible) mixer.update(calm ? 0.001 : dt);
      // Name plates: along the carriage under the dancers' feet, and under each bubble.
      const tag = p.tag;
      tag.hidden = !root.visible || (p.won ? t < 2.8 : t < 3.6);
      if (tag.hidden) continue;
      if (settle || !p.won) {
        point.copy(root.position);
        if (p.won) point.setY(roof - 0.1).setZ(0);
        else point.y -= root.scale.x * 0.98;
        point.project(camera);
        // A crowded roof hangs every other plate one line lower.
        const step = p.won && n > 5 && Math.abs(Math.round(slotOf(i) - 0.25)) % 2 ? 1 : 0;
        const where = `translate(-50%,${step ? 'calc(100% + 4px)' : '0'}) translate(${((width * (point.x + 1)) / 2).toFixed(1)}px,${((height * (1 - point.y)) / 2 + 2).toFixed(1)}px)`;
        if (a.where !== where) tag.style.transform = a.where = where;
        const room = Math.round((gap * (n > 5 ? 1.85 : 0.97) * height) / tall);
        if (p.won && a.room !== room) tag.style.setProperty('--room', (a.room = room) + 'px');
      }
    }
    hung = signature;

    // ---- paper ----
    const party = ease(t, 2, 3.2);
    paper.visible = party > 0;
    for (let i = 0; i < paper.count; i++) {
      const fall = (noise(i, 78.23) + time * (0.07 + 0.05 * noise(i, 21.7))) % 1;
      at.set((((noise(i, 12.98) + time * 0.05) % 1) - 0.5) * tall * 2.7 + Math.sin(time * 1.3 + i) * 0.25, middle + tall * (0.56 - 1.12 * fall), mix(-1.6, 3, noise(i, 5.5)));
      euler.set(time * (1 + noise(i, 3.3) * 2) + i, time * (0.7 + noise(i, 6.1)) + i * 2, i);
      const s = 0.055 + 0.045 * noise(i, 39.4);
      paper.setMatrixAt(i, matrix.compose(at, spin.setFromEuler(euler), size.set(s, s * 1.7, 1).multiplyScalar(party)));
    }
    paper.instanceMatrix.needsUpdate = true;

    // ---- smoke and snow, streaming back along the train ----
    steam.forEach((m, i) => {
      const life = (time * 0.33 + noise(i, 9.1)) % 1,
        grow = 0.35 + life * 1.5;
      m.visible = !calm;
      m.position.set([-5.2, -1.7, 1.7, 5.2][i % 4] + life * 4.6, roof + 0.55 + life * 0.75, -0.95 - 0.5 * noise(i, 4.4));
      m.scale.set(grow * 1.7, grow, 1);
      m.material.opacity = 0.2 * Math.sin(Math.PI * Math.min(1, life * 1.05));
    });
    for (let i = 0; i < snow.count; i++) {
      const run = (noise(i, 17.1) + (calm ? 0 : time * (0.32 + 0.3 * noise(i, 8.3)))) % 1,
        s = 0.022 + 0.03 * noise(i, 39.4);
      matrix.makeScale(s * 5, s, 1).setPosition((run - 0.5) * tall * 3, middle + (noise(i, 78.2) - 0.5) * tall * 1.1 - run * 0.5, mix(-2, 3, noise(i, 5.5)));
      snow.setMatrixAt(i, matrix);
    }
    snow.instanceMatrix.needsUpdate = true;

    // ---- rockets ----
    sparks.visible = !calm && t > 2.4;
    if (sparks.visible) {
      for (let k = 0; k < SHELLS; k++) {
        const beat = time * 0.42 + k / SHELLS,
          turnNo = Math.floor(beat),
          age = beat - turnNo,
          id = turnNo * 3 + k;
        const cx = (noise(id, 7.7) - 0.5) * half * open * 1.5,
          cy = middle - drop + half * (0.45 + 0.5 * noise(id, 3.1)),
          grow = (1 - Math.exp(-age * 7)) * half * 0.27;
        color.setHex(PAPER[team][id % 4]).multiplyScalar(Math.max(0, 1 - age * 1.5) ** 1.4 * 1.5);
        for (let i = 0; i < SPARKS; i++) {
          const o = (k * SPARKS + i) * 3,
            y = 1 - (2 * (i + 0.5)) / SPARKS,
            ring = Math.sqrt(1 - y * y),
            a = i * 2.39996;
          points[o] = cx + Math.cos(a) * ring * grow;
          points[o + 1] = cy + y * grow - age * age * half * 0.13;
          points[o + 2] = -40 + Math.sin(a) * ring * grow;
          color.toArray(shades, o);
        }
      }
      burst.attributes.position.needsUpdate = burst.attributes.color.needsUpdate = true;
      sparks.material.size = half * 0.055;
    }
    if (fx) fx.render();
    else renderer.render(scene, camera);
    if (+canvas.dataset.loaded !== actors.length) canvas.dataset.loaded = actors.length;
    if (!actors.length) return;
    stage.classList.add('ready');
    stage.classList.toggle('told', t > 1.3);
  }
  frame = requestAnimationFrame(draw);
  return stop;
}
