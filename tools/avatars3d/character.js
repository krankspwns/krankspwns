// Home poses in radians. Head roll, left paw reach, right paw reach, idle arm spread.
// Keep rotations on the existing rig so clips still blend at the same pivots.
'use strict';
const { quatFromEuler } = require('./math');
const poses = {
  spadeking: [-.038, .39, .51, .19],
  chronarch: [0, .49, .49, .31],
  oni: [-.035, .18, .18, .16],
  lotus: [.09, .68, .25, .36],
  princess: [.05, .34, .22, .12],
  fairy: [.08, .45, .30, .34],
  witch: [-.05, .30, .62, .26],
  popstar: [.07, .40, .30, .30],
  moongoddess: [-.04, .30, .85, .28],
  mermaid: [-.06, .42, .30, .40],
  cat: [-0.11, 0.23, 0.77, 0.09],
  dog: [0.14, 0.71, 0.39, 0.16],
  bear: [0.044, 0.42, 0.4, 0.08],
  panda: [-0.09, 0.92, 0.79, -0.1],
  rabbit: [0.12, 0.31, 0.47, 0.16],
  frog: [-0.04, 0.44, 0.6, 0.48],
  lion: [0.055, 0.12, 0.17, 0.21],
  pig: [-0.08, 0.33, 0.74, 0.11],
  koala: [0.16, 0.6, 0.74, -0.2],
  owl: [-0.16, 0.09, 0.15, 0.2],
  tiger: [-0.085, 0.89, 0.22, 0.16],
  penguin: [0.063, 0.3, 0.15, 0.47],
  monkey: [0.128, 0.33, 1.12, 0.27],
  elephant: [0, 0.2, 0.23, 0.13],
  mouse: [-0.12, 0.6, 0.52, 0.02],
  chicken: [0.084, 0.06, 0.25, 0.18],
  cow: [0.102, 0.31, 0.54, 0.12],
  dino: [-0.091, 0.84, 0.91, 0.05],
  unicorn: [-0.073, 0.68, 0.27, 0.15],
  dragon: [0.045, 0.15, 0.15, 0.12],
  robot: [-0.092, 0.21, 0.21, 0.15],
  alien: [0.14, 0.18, 0.18, 0.21],
  ghost: [-0.13, 0.15, 0.4, 0.34],
  wizard: [0.038, 0.06, 0.06, 0.08],
  ninja: [-0.09, 0.23, 0.23, 0.12],
  moonwolf: [0.072, 0.17, 0.4, 0.19],
  thundertiger: [-0.055, 0.21, 0.21, 0.25],
  goldlion: [0.01, 0.18, 0.18, 0.23],
  phoenix: [0.045, 0.25, 0.25, 0.31],
  shadowphoenix: [-0.077, 0.51, 0.15, 0.34],
  reaper: [-0.08, 0.11, 0, 0.05],
};

function styleRig(b, r) {
  const id = b.name.slice('Avatar_'.length).toLowerCase();
  const [tilt, left, right, spread] = poses[id] || [0, 0, 0, 0];
  const hero = id === 'fox' || id === 'samurai';
  const regal = ['phoenix', 'shadowphoenix', 'reaper', 'goldlion', 'thundertiger', 'moonwolf'].includes(id);
  const standing = !r.customFit && !hero && !['reaper', 'ghost', 'wizard'].includes(id);
  if (standing) {
    const leg = regal ? 0.86 : 0.765;
    b.nodes[r.hips].translation[1] = r.meta.hipsY *= leg;
    for (const node of [r.legL, r.legR]) {
      b.nodes[node].translation[0] *= 1.1;
      b.nodes[node].scale = [1.16, leg, 1.13];
    }
    for (const node of [r.armL, r.armR]) b.nodes[node].scale = [1.12, 1, 1.1];
  }
  if (!r.customFit && !hero && id !== 'ghost') {
    const width = regal ? 1.17 : id === 'rabbit' ? 1.14 : 1.19;
    b.nodes[r.head].scale = [width, 1.14, width];
  }
  // Move each eye pair onto its own lash line so the lids can close
  // without scaling the nose, muzzle, or the eyewear socket.
  const blink = [r.eyeL, r.eyeR].filter((i) => i != null);
  if (!hero) {
    for (const node of b.nodes.slice()) {
      if (node.mesh == null) continue;
      const mesh = b.meshes[node.mesh];
      // Meshes still waiting for the finishing pass keep their pieces in raw form.
      const waiting = b.waiting?.includes(node.mesh), prims = waiting ? b.raw.get(node.mesh) : mesh.primitives;
      const index = prims.findIndex((p) => b.materials[p.material].name.endsWith('Eye'));
      if (index < 0 || prims.length === 1) continue;
      const [eyes] = prims.splice(index, 1);
      let top = -Infinity, low = Infinity;
      if (waiting) for (let i = 1; i < eyes.mesh.positions.length; i += 3) { top = Math.max(top, eyes.mesh.positions[i]); low = Math.min(low, eyes.mesh.positions[i]); }
      else { const pos = b.accessors[eyes.attributes.POSITION]; top = pos.max[1]; low = pos.min[1]; }
      const y = (top + low) / 2;
      const joint = b.addNode({ name: 'Blink', parent: b.nodes.indexOf(node), translation: [0, y, 0] });
      const mi = waiting ? b.addMesh('Eyes', [eyes]) : b.meshes.push({ name: 'Eyes', primitives: [eyes] }) - 1;
      b.addNode({ name: 'Iris', parent: joint, translation: [0, -y, 0], mesh: mi });
      blink.push(joint);
    }
  }
  function arm(side, phase, action, lift = 0) {
    if (r.friend) {
      const swing = side * phase;
      if (action === 'Idle') return quatFromEuler(-.04 + swing * .042, 0, side * (.025 + phase * .025));
      if (action === 'Walk') return quatFromEuler(swing * .68, 0, side * .075);
      return quatFromEuler(-lift * .38, 0, side * (.025 + lift * 1.42));
    }
    const reach = side > 0 ? left : right;
    // Keep the blade outside the helmet's arc.
    if (hero) {
      const wave = id === 'fox' && side < 0;
      const amount = action === 'Celebrate' ? 0.23 : action === 'Jump' ? 0.12 : 0.045;
      return quatFromEuler(
        phase * (action === 'Walk' ? 0.24 : 0.045),
        0,
        side * (wave ? -0.09 : 0) + amount * (wave ? phase : lift),
      );
    }
    const armed = side < 0 && ['wizard', 'reaper'].includes(id);
    if (armed) return quatFromEuler(-0.06 + phase * 0.07, 0, -0.07 - lift * 0.15);
    if (action === 'Idle') return quatFromEuler(-reach + side * phase * 0.06, 0, side * (spread + 0.054 * phase));
    if (action === 'Walk') return quatFromEuler(side * phase * 0.58, 0, side * 0.16);
    if (action === 'Jump') return quatFromEuler(-lift * 0.4, 0, side * (0.14 + lift * 1.45));
    const rise = regal || r.customFit ? 1.16 : 1.89;
    return quatFromEuler(-0.36 - reach * 0.29, 0, side * (rise + phase * 0.27 + reach * 0.17));
  }
  b.nodes[r.head].rotation = quatFromEuler(0, 0, tilt);
  b.nodes[r.armL].rotation = arm(1, 0, 'Idle');
  b.nodes[r.armR].rotation = arm(-1, 0, 'Idle');
  return { id, arm, blink, tilt };
}
module.exports = { styleRig };
