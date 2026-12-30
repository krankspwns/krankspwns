// Walk, jog and run, worked out from each avatar's own legs instead of drawn by hand.
// The legs are one piece, so the whole leg slides up into the body where a knee would bend.
//
// Lengths are in leg lengths, angles in radians, times in parts of one full stride (two steps).
//   duty    part of the stride each foot spends on the ground: about 60% walking, under half running
//   strike  leg angle as the heel lands          push   leg angle as the toe leaves
//   beat    seconds per stride for a leg of 0.275; shorter legs step quicker, as a pendulum does
//   dip     how far the hips sit below standing  rise   how far they travel up and down
//   lift    how high the swinging foot clears the floor
//   turn    pelvis twist towards the leading leg; the chest turns the other way
import * as T from '/vendor/three-0.170.0.module.min.js';

export const GAITS = {
  Walk: { duty: 0.6, strike: 0.5, push: 0.56, beat: 0.84, dip: 0.08, rise: 0.08, lift: 0.17, turn: 0.13, roll: 0.05, lean: 0.045, arms: 0.8, reach: 0 },
  Jog: { duty: 0.42, strike: 0.58, push: 0.72, beat: 0.62, dip: 0.1, rise: 0.2, lift: 0.3, turn: 0.15, roll: 0.045, lean: 0.13, arms: 1.1, reach: 0.18 },
  Run: { duty: 0.3, strike: 0.62, push: 0.9, beat: 0.5, dip: 0.12, rise: 0.3, lift: 0.42, turn: 0.17, roll: 0.035, lean: 0.23, arms: 1.35, reach: 0.34 },
};
// The arms trail the pelvis, and the tail and ears trail the arms.
const ARM_LAG = 0.035, LOOSE_LAG = 0.09;
// Furthest any joint may turn from rest.
export const LIMITS = { leg: 1.2, arm: 1.4, torso: 0.4, head: 0.4 };
const KEYS = 48, FASTEST = 3.4;
const TAU = Math.PI * 2, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const turn = (axis, a) => new T.Quaternion().setFromAxisAngle(axis, a);
const wrap = (v) => v - Math.floor(v);

// The outline of one leg from the side, seen from its hip joint.
function outline(scene, hips, leg) {
  const v = new T.Vector3(), toHips = new T.Matrix4().copy(hips.matrixWorld).invert(), m = new T.Matrix4();
  // The lowest point in each thin slice, front to back, is all that can reach the floor.
  const slices = new Map();
  const add = () => {
    const y = v.y - leg.position.y, z = v.z - leg.position.z, k = Math.round(z * 500), old = slices.get(k);
    if (!old || y < old[0]) slices.set(k, [y, z]);
  };
  scene.traverse((o) => {
    const at = o.geometry?.attributes.position;
    if (!at || !o.visible) return;
    let own = false;
    for (let p = o; p; p = p.parent) own ||= p === leg;
    const bone = o.isSkinnedMesh ? o.skeleton.bones.indexOf(leg) : -1;
    if (!own && bone < 0) return;
    m.multiplyMatrices(toHips, o.matrixWorld);
    const { skinIndex: index, skinWeight: weight } = o.geometry.attributes;
    for (let i = 0; i < at.count; i++) {
      if (!own) {
        let held = 0;
        for (let k = 0; k < 4; k++) if (index.getComponent(i, k) === bone) held += weight.getComponent(i, k);
        if (held < 0.9) continue;
      }
      if (own) v.fromBufferAttribute(at, i).applyMatrix4(m);
      else o.getVertexPosition(i, v).applyMatrix4(m);
      add();
    }
  });
  const points = [...slices.values()];
  if (!points.length) return null;
  // Only the lowest point at each tilt can ever touch the floor.
  const sole = new Set();
  for (let a = -1.2; a <= 1.2; a += 0.04) {
    let best = 0, low = Infinity;
    points.forEach(([y, z], i) => { const h = y * Math.cos(a) + z * Math.sin(a); if (h < low) { low = h; best = i; } });
    sole.add(best);
  }
  return [...sole].map((i) => points[i]);
}

// How a stiff leg rolls over its sole without slipping: hip height and distance covered at each angle.
function rolling(sole) {
  const STEP = 0.004, FROM = -1.1, n = Math.round(2.2 / STEP) + 1, height = new Float64Array(n), way = new Float64Array(n);
  const touch = (a) => { let best = sole[0], low = Infinity; for (const p of sole) { const h = p[0] * Math.cos(a) + p[1] * Math.sin(a); if (h < low) { low = h; best = p; } } return [best, -low]; };
  const ahead = ([y, z], a) => z * Math.cos(a) - y * Math.sin(a);
  for (let i = 0; i < n; i++) {
    const a = FROM + i * STEP;
    height[i] = touch(a)[1];
    if (i) { const [p] = touch(a - STEP / 2); way[i] = way[i - 1] + ahead(p, a) - ahead(p, a - STEP); }
  }
  const read = (list, a) => { const f = Math.min(n - 1.001, Math.max(0, (a - FROM) / STEP)), i = Math.floor(f); return list[i] + (list[i + 1] - list[i]) * (f - i); };
  return {
    height: (a) => read(height, a),
    way: (a) => read(way, a),
    angle(d) { let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (way[mid] < d) lo = mid; else hi = mid; } return FROM + (lo + (d - way[lo]) / Math.max(1e-9, way[hi] - way[lo])) * STEP; },
  };
}

function build(name, rig) {
  const g = GAITS[name], { rolls, size, side, high } = rig;
  const reach = rolls.way(g.strike) - rolls.way(-g.push);
  const yaw = (p) => -g.turn * Math.cos(TAU * p);
  // Walking carries the body highest over a planted foot; running carries it highest between steps.
  const peak = g.duty > 0.5 ? g.duty / 2 : (g.duty + 0.5) / 2;
  const hip = (p) => high - size * (g.dip - g.rise * (0.5 + 0.5 * Math.cos(2 * TAU * (p - peak))));
  const stance = (p, s) => rolls.angle(rolls.way(g.strike) - (reach * p) / g.duty - (hipAhead(p, s) - hipAhead(0, s)));
  const hipAhead = (p, s) => -s * side * Math.sin(yaw(s > 0 ? p : p + 0.5));
  // One leg, with p counted from its own heel landing.
  function leg(p, s) {
    p = wrap(p);
    let angle, clear = 0;
    if (p <= g.duty) angle = stance(p, s);
    else {
      const e = 1e-3, u = (p - g.duty) / (1 - g.duty), a = stance(g.duty, s), b = g.strike;
      const va = ((a - stance(g.duty - e, s)) / e) * (1 - g.duty), vb = ((stance(e, s) - b) / e) * (1 - g.duty);
      const u2 = u * u, u3 = u2 * u;
      angle = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * va + (3 * u2 - 2 * u3) * b + (u3 - u2) * vb;
      clear = g.lift * size * Math.sin(Math.PI * u) ** 2;
    }
    return { angle, hipY: clear + rolls.height(angle) };
  }
  const times = [], keys = new Map(), put = (node, path, q) => { const k = node.name + '.' + path; if (!keys.has(k)) keys.set(k, []); keys.get(k).push(...q.toArray()); };
  const beat = g.beat * Math.sqrt(size / 0.275), v = new T.Vector3();
  for (let i = 0; i <= KEYS; i++) {
    const p = i / KEYS, y = hip(p);
    times.push(p * beat);
    const swing = -Math.cos(TAU * (p - 0.02));
    const pelvis = turn(Y, yaw(p)).multiply(turn(Z, -g.roll * Math.sin(TAU * (p - g.duty / 2 + 0.25)))), back = pelvis.clone().invert();
    put(rig.hips, 'position', v.set(0, y, 0));
    put(rig.hips, 'quaternion', pelvis);
    for (const [node, s] of [[rig.legL, 1], [rig.legR, -1]]) {
      const { angle, hipY } = leg(s > 0 ? p : p + 0.5, s);
      put(node, 'position', v.set(node.position.x, hipY - y, hipAhead(s > 0 ? p : wrap(p + 0.5), s)).applyQuaternion(back));
      put(node, 'quaternion', back.clone().multiply(turn(X, -angle)));
    }
    // The chest turns against the pelvis, and the head stays level and looks where they are going.
    const chest = turn(Y, -g.turn * 0.75 * swing).multiply(turn(X, g.lean)).multiply(turn(Z, 0.03 * Math.sin(TAU * (p - 0.05))));
    put(rig.torso, 'quaternion', back.clone().multiply(chest));
    const gaze = turn(Y, 0.03 * swing).multiply(turn(X, g.lean * 0.25 + 0.02 * Math.cos(2 * TAU * (p - 0.1)))).multiply(turn(Z, 0.025 * Math.sin(TAU * (p - 0.12)))).multiply(rig.tilt);
    put(rig.head, 'quaternion', chest.invert().multiply(gaze));
    for (const { node, at, loose, mid, wide } of rig.others) {
      // The hand drawn swing begins a quarter stride before the left heel lands.
      const q = at(wrap(p + 0.25 - (loose ? LOOSE_LAG : ARM_LAG)));
      if (loose) put(node, 'quaternion', q);
      else {
        const o = mid.clone().slerp(q, wide > 0.3 ? g.arms : 1);
        put(node, 'quaternion', wide > 0.3 ? turn(X, -g.reach).multiply(o) : o);
      }
    }
  }
  const tracks = [...keys].map(([k, values]) => new (k.endsWith('position') ? T.VectorKeyframeTrack : T.QuaternionKeyframeTrack)(k, times, values));
  const clip = new T.AnimationClip(name, beat, tracks);
  clip.stride = reach / g.duty;
  return clip;
}

const made = new Map();
// Replace the packed Walk, and add a Jog and a Run. Floating avatars keep their own glide.
export function gaits(id, scene, clips) {
  if (!made.has(id)) made.set(id, measure(scene, clips));
  const own = made.get(id);
  return own ? [...clips.filter((c) => c.name !== 'Walk'), ...own] : clips;
}
function measure(scene, clips) {
  const get = (n) => scene.getObjectByName(n), walk = clips.find((c) => c.name === 'Walk');
  const [hips, torso, head, legL, legR] = ['Hips', 'Torso', 'Head', 'Leg_L', 'Leg_R'].map(get);
  if (!walk || !hips || !legL) return null;
  const packed = (name, path) => walk.tracks.find((t) => t.name === name + '.' + path);
  const height = packed('Hips', 'position')?.values;
  if (height && Math.min(...height.filter((_, i) => i % 3 === 1)) > hips.position.y + 0.01) return null;
  scene.updateMatrixWorld(true);
  const sole = outline(scene, hips, legL);
  if (!sole) return null;
  const rolls = rolling(sole), others = [];
  for (const track of walk.tracks) {
    const [name, path] = track.name.split('.');
    if (path !== 'quaternion' || ['Hips', 'Torso', 'Head', 'Leg_L', 'Leg_R'].includes(name)) continue;
    const sample = track.createInterpolant(), end = track.times.at(-1), arm = name.startsWith('Arm_');
    const at = (p) => new T.Quaternion().fromArray(sample.evaluate(p * end)), mid = at(0);
    others.push({ node: get(name), at, loose: !arm, mid, wide: mid.angleTo(at(0.25)) });
  }
  const size = rolls.height(0);
  const rig = { hips, torso, head, legL, legR, rolls, size, high: size, side: Math.abs(legL.position.x), tilt: head.quaternion.clone(), others: others.filter((o) => o.node) };
  return Object.keys(GAITS).map((name) => build(name, rig));
}

// Plays the right gait for how fast the avatar really moves over the floor, so planted feet stay put.
// Call it once per frame before mixer.update. Returns how much of the pose is walking.
export function walker(scene, mixer, clips) {
  const hips = scene.getObjectByName('Hips'), action = (n) => { const c = clips.find((x) => x.name === n); return c && mixer.clipAction(c); };
  let moves, phase = 0, weight = 0, speed = 0, x = null, z = 0;
  return (dt, want, snap = false) => {
    if (!moves) {
      moves = Object.keys(GAITS).map(action).filter(Boolean);
      for (const m of moves) { m.play(); m.timeScale = 0; m.weight = 0; }
    }
    weight = snap ? want : weight + (want - weight) * (1 - Math.exp(-dt * 14));
    if (Math.abs(want - weight) < 0.004) weight = want;
    const e = hips.parent.matrixWorld.elements, scale = Math.hypot(e[4], e[5], e[6]) || 1;
    if (x !== null && dt > 0) {
      const dx = (e[12] - x) / dt, dz = (e[14] - z) / dt, fast = Math.hypot(dx, dz);
      // Stepping backwards plays the stride in reverse.
      const way = dx * e[8] + dz * e[10] < -0.5 * fast * Math.hypot(e[8], e[10]) ? -1 : 1;
      speed += ((fast > 14 ? 0 : fast * way) / scale - speed) * (1 - Math.exp(-dt * 16));
    }
    x = e[12];
    z = e[14];
    const v = Math.abs(speed);
    if (moves.length < 3) {
      const [glide] = moves;
      phase = wrap(phase + (dt / glide.getClip().duration) * (0.75 + Math.min(1, v * 0.2)));
      glide.weight = weight;
      glide.time = phase * glide.getClip().duration;
      return weight;
    }
    // Between two gaits, both keep the same foot forward and share the ground covered.
    const pace = moves.map((m) => m.getClip().stride / m.getClip().duration);
    const up = T.MathUtils.smoothstep(v, pace[0] * 1.05, pace[1]), top = T.MathUtils.smoothstep(v, pace[1] * 1.05, pace[2]);
    const share = [1 - up, up * (1 - top), up * top];
    const stride = share.reduce((s, k, i) => s + k * moves[i].getClip().stride, 0);
    phase = wrap(phase + Math.sign(speed) * Math.min(FASTEST, v / stride) * dt);
    moves.forEach((m, i) => { m.weight = weight * share[i]; m.time = phase * m.getClip().duration; });
    return weight;
  };
}
