import * as T from '/vendor/three-0.170.0.module.min.js';

// Upper lip height and front of the muzzle in Head space (thousandths of a model unit).
// A zero depth means the model already has a filled mouth, bill, trunk or face covering.
const lips = {
  alien: [133, 250],
  bear: [133, 0],
  cat: [133, 0],
  chicken: [155, 0],
  chronarch: [139, 0],
  cow: [133, 0],
  dino: [133, 0],
  dog: [133, 0],
  dragon: [152, 322],
  elephant: [155, 0],
  fairy: [133, 0],
  fox: [133, 0],
  frog: [159, 0],
  ghost: [-13, 0],
  goldlion: [149, 287],
  koala: [133, 0],
  leviathan: [152, 322],
  lion: [133, 0],
  lotus: [125, 313],
  mermaid: [133, 0],
  monkey: [133, 0],
  moongoddess: [133, 0],
  moonwolf: [133, 308],
  mouse: [133, 0],
  ninja: [138, 0],
  oni: [111, 337],
  owl: [155, 0],
  panda: [133, 0],
  penguin: [155, 0],
  phoenix: [180, 0],
  pig: [133, 0],
  popstar: [133, 0],
  princess: [133, 0],
  rabbit: [133, 0],
  reaper: [134, 0],
  robot: [117, 0],
  samurai: [133, 0],
  seraph: [133, 308],
  shadowphoenix: [180, 0],
  spadeking: [135, 0],
  sunfox: [133, 0],
  thundertiger: [140, 288],
  tiger: [133, 0],
  unicorn: [133, 0],
  witch: [133, 0],
  wizard: [138, 0],
};

export function face(head, id) {
  if (!head || !lips[id]) return;
  // Newer sculpts carry their own grin, folded away until they speak.
  const grin = head.getObjectByName('MouthOpen');
  if (grin) {
    const rest = grin.scale.clone();
    let last = 0;
    return (open) => {
      if (open === last) return;
      last = open;
      if (open > 0.03) grin.scale.set(0.8 + open * 0.2, open, 1);
      else grin.scale.copy(rest);
    };
  }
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
  // Sculpted bodies are one skinned mesh beside the rig, so follow the head's share of it.
  let root = head;
  while (root.parent) root = root.parent;
  root.traverse((mesh) => {
    const bone = mesh.isSkinnedMesh ? mesh.skeleton.bones.indexOf(head) : -1;
    if (bone < 0) return;
    const { position: pos, skinIndex, skinWeight } = mesh.geometry.attributes,
      toHead = mesh.skeleton.boneInverses[bone],
      v = new T.Vector3(),
      indices = [],
      base = [],
      delta = [];
    for (let i = 0; i < pos.count; i++) {
      let share = 0;
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === bone) share += skinWeight.getComponent(i, k);
      if (!share) continue;
      v.fromBufferAttribute(pos, i).applyMatrix4(toHead);
      const x = Math.abs(v.x);
      if (v.z < 0.095 || x > 0.205 || v.y > lip + 0.035) continue;
      const weight = share * (1 - T.MathUtils.smoothstep(x, 0.045, 0.205)) * T.MathUtils.smoothstep(v.z, 0.095, 0.215);
      const shift = -0.046 * weight * T.MathUtils.smoothstep(lip - v.y, -0.006, 0.058);
      if (!shift) continue;
      indices.push(i);
      base.push(pos.getY(i));
      delta.push(shift);
    }
    if (indices.length) parts.push({ pos, indices, base, delta });
  });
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
