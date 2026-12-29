// The end of the carriage and the mountain pass rushing by outside, for the scene where a voted-out traveller leaves.
// The room is baked by tools/last-train/carriage.py exit; the painted layers come from pass.py.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { loadSet, polish, reflect } from './last-train-sets.js';

const BASE = '/models/last-train/pass-';
let painted;
// Decoded once per page. Every scene makes its own textures from the same pictures.
function pictures() {
  painted ||= Promise.all(
    ['sky', 'far', 'wood', 'trees', 'snow'].map((n) => new T.ImageLoader().loadAsync(BASE + n + '.webp?v=1')),
  ).catch((error) => {
    painted = null;
    throw error;
  });
  return painted;
}
export const preloadPass = () => Promise.all([pictures(), loadSet('exit')]).catch(() => {});

const HALF = 1.08; // half of the doorway
export const LAND = 5.32; // seconds: the traveller meets the snow
const clamp = (x) => Math.max(0, Math.min(1, x));

function glowMap(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of stops) r.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}

export function carriageEnd(scene, renderer, { reduced, limited, ready }) {
  const layers = [],
    textures = [],
    leaves = [],
    tinted = [];
  let dead = false,
    reflection;
  scene.background = new T.Color(0x140c16);
  scene.fog = new T.Fog(0x7084bc, 9, 52);
  const soft = glowMap([[0, 1], [0.35, 0.45], [1, 0]]),
    round = glowMap([[0, 1], [0.6, 0.85], [1, 0]]);
  textures.push(soft, round);
  const quad = new T.PlaneGeometry();
  function sheet(material, w, h, x, y, z, order) {
    const m = new T.Mesh(quad, material);
    m.scale.set(w, h, 1);
    m.position.set(x, y, z);
    m.renderOrder = order;
    scene.add(m);
    return m;
  }
  const glow = (color, opacity = 0) =>
    new T.MeshBasicMaterial({ map: soft, color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false });

  // Light that comes through the open door, and falls out of it onto the snow.
  const moonlight = sheet(glow(0x8fb4ff), 3.1, 4.6, 0.25, 0.03, 0.9, 5);
  moonlight.rotation.x = -Math.PI / 2;
  const spill = sheet(glow(0xffb765), 6.5, 9, 0, -1.12, -4.2, 5);
  spill.rotation.x = -Math.PI / 2;
  // The ceiling, in shadow behind the tally.
  sheet(new T.MeshBasicMaterial({ color: 0x160c12, fog: false }), 40, 6, 0, 6.3, 0.02, 0);
  // The signal lamp above the door, amber until the verdict.
  const lamp = new T.Mesh(new T.SphereGeometry(0.13, 20, 14), new T.MeshBasicMaterial({ color: 0xffc36a, fog: false }));
  lamp.position.set(0, 2.96, 0.27);
  lamp.scale.z = 0.6;
  const halo = sheet(glow(0xffb95c, 0.5), 1.1, 1.1, 0, 2.96, 0.42, 6);
  scene.add(lamp);
  const calm = new T.Color(0xffc36a),
    verdict = new T.Color(),
    tint = new T.Color();

  pictures()
    .then(([sky, far, wood, trees, snow]) => {
      if (dead) return;
      const layer = (image, tile, width, height, x, y, z, speed, order, clear = true) => {
        const map = new T.Texture(image);
        map.wrapS = T.RepeatWrapping;
        map.repeat.x = width / tile;
        map.colorSpace = T.SRGBColorSpace;
        map.needsUpdate = true;
        textures.push(map);
        const m = sheet(new T.MeshBasicMaterial({ map, transparent: clear, depthWrite: !clear, fog: false }), width, height, x, y, z, order);
        layers.push({ map, tile, speed });
        return m;
      };
      layer(sky, 84, 168, 42, -6, 1.2, -46, 0, 0, false);
      layer(far, 66, 132, 14.5, 0, 4.4, -40, 0.5, 1);
      layer(wood, 22, 88, 5.2, 0, 1.2, -21, 3.4, 2);
      layer(trees, 42, 84, 5.4, 0, 1.3, -11.5, 8.5, 3);
      const map = new T.Texture(snow);
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.repeat.set(16, 12);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      map.needsUpdate = true;
      textures.push(map);
      const ground = sheet(new T.MeshBasicMaterial({ map }), 96, 44, 0, -1.15, -22.6, 0);
      ground.rotation.x = -Math.PI / 2;
      layers.push({ map, tile: 6, speed: 8.5 });
      ready();
    })
    .catch(() => {});

  // Snow streaming past, and a few flakes that blow in while the doors stand open.
  const count = limited ? 60 : 110,
    flakes = new T.InstancedMesh(
      quad,
      new T.MeshBasicMaterial({ map: round, color: 0xe4edff, transparent: true, opacity: 0.8, depthWrite: false, fog: false }),
      count,
    );
  flakes.frustumCulled = false;
  flakes.renderOrder = 7;
  scene.add(flakes);
  const seeds = Array.from({ length: count }, (_, i) => {
    const f = (n) => {
      const v = Math.sin((i + 1) * n) * 43758.5453;
      return v - Math.floor(v);
    };
    return { x: f(12.98), y: f(78.23), z: f(39.42), s: f(21.7), inside: i % 4 === 0 };
  });
  const matrix = new T.Matrix4();
  // Where the traveller lands, a burst of powder that slides away with the ground.
  const powder = new T.InstancedMesh(quad, new T.MeshBasicMaterial({ map: round, color: 0xeaf1ff, transparent: true, depthWrite: false, fog: false }), 22);
  powder.frustumCulled = false;
  powder.renderOrder = 8;
  powder.visible = false;
  scene.add(powder);

  loadSet('exit')
    .then((set) => {
      if (dead) return;
      const glass = new T.MeshBasicMaterial({ map: streaks(), color: 0xbcd3ff, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false, fog: false });
      const pane = (parent, w, h, x, y, z) => {
        const m = new T.Mesh(quad, glass);
        m.scale.set(w, h, 1);
        m.position.set(x, y, z);
        m.renderOrder = 9;
        parent.add(m);
      };
      for (const m of set.materials) {
        m.fog = false;
        tinted.push(m);
      }
      for (const [name, side] of [['Left', -1], ['Right', 1]]) {
        const { o, from } = set.parts[name];
        leaves.push({ o, from: from.x, side });
        pane(o, 0.78, 1.42, 0, 1.87, 0.02);
      }
      for (const x of [-6.52, -3.72, 3.72, 6.52]) pane(set.scene, 1.8, 1.5, x, 1.96, -0.08);
      scene.add(set.scene);
      reflection = reflect(renderer, scene, 0, 1.6, 3);
      polish(set.materials, reflection.texture);
      ready();
    })
    .catch(() => {});
  function streaks() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.rotate(-0.5);
    for (const [x, w, a] of [[0, 26, 0.5], [34, 7, 0.35], [70, 14, 0.25]]) {
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.fillRect(x, -20, w, 260);
    }
    const map = new T.CanvasTexture(c);
    textures.push(map);
    return map;
  }

  return {
    // t: seconds into the scene. open: 0 to 1. verdict: null, 'good' or 'bad', arriving with `team` 0 to 1.
    update(t, open, result, team) {
      const run = reduced ? 0 : t;
      for (const l of layers) l.map.offset.x = -((run * l.speed) / l.tile) % 1;
      for (const { o, from, side } of leaves) o.position.x = from + side * (HALF - 0.04) * open;
      moonlight.material.opacity = 0.5 * open;
      spill.material.opacity = 0.75 * open;
      if (result) verdict.setHex(result === 'bad' ? 0xff3348 : 0x3dffb0);
      const lit = result ? team : 0;
      lamp.material.color.copy(calm).lerp(verdict, lit);
      halo.material.color.copy(lamp.material.color);
      halo.material.opacity = 0.45 + lit * 0.5;
      halo.scale.setScalar(1.1 + lit * 2.4);
      tint.setRGB(1, 1, 1);
      if (result) tint.lerp(result === 'bad' ? tint.clone().setRGB(1, 0.42, 0.46) : tint.clone().setRGB(0.45, 1, 0.78), lit * 0.75);
      for (const m of tinted) m.color.copy(tint);
      seeds.forEach((f, i) => {
        const near = f.inside ? open : 1,
          span = f.inside ? 5 : 15,
          u = (f.x + (run * (f.inside ? 0.35 : 0.62) * (0.8 + f.s * 0.5)) % 1) % 1;
        const size = near * (0.022 + 0.034 * f.s);
        // Outside they streak sideways; inside they curl and settle.
        if (f.inside) matrix.makeScale(size, size, 1).setPosition((f.z - 0.5) * 2 + Math.sin(u * 6 + i) * 0.5, 2.5 * f.y * (1 - u * 0.8) + 0.1, u * 2.6 - 0.3);
        else matrix.makeScale(size * (reduced ? 1 : 7), size, 1).setPosition((u - 0.5) * span, f.y * 5 - 1, -0.7 - f.z * 5);
        flakes.setMatrixAt(i, matrix);
      });
      flakes.instanceMatrix.needsUpdate = true;
      const age = t - LAND;
      powder.visible = !reduced && age > 0 && age < 1.3;
      if (powder.visible) {
        const grow = 1 - (1 - clamp(age / 0.9)) ** 3;
        for (let i = 0; i < 22; i++) {
          const f = seeds[i],
            a = f.x * Math.PI,
            r = grow * (0.7 + f.y * 1.3);
          matrix.makeScale(0.35 + grow * 0.7, 0.35 + grow * 0.7, 1).setPosition(0.75 + Math.cos(a) * r + age * 2.4, -0.95 + Math.sin(a) * r * 0.9 - age * age * 0.5, -5.1 + f.z);
          powder.setMatrixAt(i, matrix);
        }
        powder.instanceMatrix.needsUpdate = true;
        powder.material.opacity = 0.85 * (1 - age / 1.3);
      }
    },
    dispose() {
      dead = true;
      for (const map of textures) map.dispose();
      reflection?.dispose();
    },
  };
}
