import * as T from '/vendor/three-0.170.0.module.min.js';

// Upper lip height and front of the muzzle in Head space (thousandths of a model unit).
// A zero depth means the model already has a filled mouth, bill, trunk or face covering.
const lips = {
  alien: [133, 250],
  bear: [140, 324],
  cat: [159, 287],
  chicken: [192, 0],
  chronarch: [139, 0],
  cow: [104, 302],
  dino: [151, 324],
  dog: [146, 0],
  dragon: [152, 322],
  elephant: [155, 0],
  fox: [133, 0],
  frog: [142, 287],
  ghost: [-13, 0],
  goldlion: [149, 287],
  koala: [132, 264],
  leviathan: [152, 322],
  lion: [169, 282],
  lotus: [125, 313],
  monkey: [146, 282],
  moonwolf: [133, 308],
  mouse: [145, 304],
  ninja: [138, 0],
  oni: [106, 0],
  owl: [173, 0],
  panda: [140, 293],
  penguin: [188, 0],
  phoenix: [180, 0],
  pig: [125, 247],
  rabbit: [163, 284],
  reaper: [134, 0],
  robot: [117, 0],
  samurai: [133, 0],
  seraph: [133, 308],
  shadowphoenix: [180, 0],
  spadeking: [135, 0],
  sunfox: [133, 0],
  thundertiger: [140, 288],
  tiger: [160, 286],
  unicorn: [135, 301],
  wizard: [138, 0],
};

export function face(head, id) {
  if (!head || !lips[id]) return;
  const [height, depth] = lips[id],
    lip = height / 1000;
  const parts = [];
  // Precompute a small set of weighted vertices. Leave eyes, headgear and sockets alone.
  for (const group of head.children) {
    if (group.name === 'AccessorySocket' || group.name.startsWith('eye') || group.name.startsWith('ear')) continue;
    for (const mesh of group.children.flatMap((child) => (child.isMesh ? [child] : child.children))) {
      if (!mesh.isMesh) continue;
      const led = mesh.material.name === 'RobotMintLED';
      if (id === 'robot' && !led) continue;
      const pos = mesh.geometry.attributes.position,
        indices = [],
        base = [],
        delta = [];
      for (let i = 0; i < pos.count; i++) {
        const x = Math.abs(pos.getX(i)),
          y = pos.getY(i) + group.position.y,
          z = pos.getZ(i);
        if (z < 0.095 || x > 0.205 || y > lip + 0.035) continue;
        const weight = (1 - T.MathUtils.smoothstep(x, 0.045, 0.205)) * T.MathUtils.smoothstep(z, 0.095, 0.215);
        const shift = led ? (y - lip) * 1.35 : -0.046 * weight * T.MathUtils.smoothstep(lip - y, -0.006, 0.058);
        if (!shift) continue;
        indices.push(i);
        base.push(pos.getY(i));
        delta.push(shift);
      }
      if (indices.length) parts.push({ pos, indices, base, delta });
    }
  }
  let inside;
  if (depth) {
    inside = new T.Group();
    inside.visible = false;
    inside.position.set(0, lip, depth / 1000);
    head.add(inside);
    for (const [color, y, z, w, h] of [
      [0x391129, -0.036, 0, 0.057, 0.041],
      [0xff7887, -0.054, 0.012, 0.035, 0.016],
    ]) {
      const part = new T.Mesh(new T.SphereGeometry(1, 14, 8), new T.MeshBasicMaterial({ color }));
      part.scale.set(w, h, 0.013);
      part.position.set(0, y, z);
      inside.add(part);
    }
  }
  let last = 0;
  return (open) => {
    if (open === last) return;
    last = open;
    if (inside) {
      inside.visible = open > 0.03;
      inside.scale.set(0.82 + open * 0.18, open, 1);
    }
    for (const { pos, indices, base, delta } of parts) {
      for (let i = 0; i < indices.length; i++) pos.setY(indices[i], base[i] + delta[i] * open);
      pos.needsUpdate = true;
    }
  };
}
