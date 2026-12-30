// Celebrations and the jump, worked out for each avatar's own joints.
// Every clip starts and ends in the resting pose, so it can loop or be cut in cleanly.
//
// Pushes start at the hips; the chest, head and arms follow a moment later.
// Heights and sideways shifts are in leg lengths, angles in radians, u runs 0 to 1 over the clip.
import * as T from '/vendor/three-0.170.0.module.min.js';

const TAU = Math.PI * 2, KEYS = 64, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const turn = (axis, a) => new T.Quaternion().setFromAxisAngle(axis, a);
const euler = (x, y, z) => turn(Y, y).multiply(turn(X, x)).multiply(turn(Z, z));
const ramp = (a, b, u) => T.MathUtils.smoothstep(u, a, b);
const hold = (a, b, c, d, u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const arc = (a, b, u) => (u > a && u < b ? 4 * ((u - a) / (b - a)) * (1 - (u - a) / (b - a)) : 0);

// A squash before each take-off and after each landing.
const spring = (a, b, deep, u) => deep * (hold(Math.max(0, a - 0.13), a - 0.04, a - 0.04, a + 0.03, u) + 0.8 * hold(b - 0.01, b + 0.045, b + 0.045, b + 0.15, u));
const still = { y: 0, shift: 0, yaw: 0, roll: 0, chest: [0, 0, 0], head: [0, 0, 0], left: 0, right: 0, swing: 0, footL: 0, footR: 0, tuck: 0 };

export const STYLES = {
  // Two hops, punching the air on each.
  pump(u) {
    const a = arc(0.15, 0.45, u), b = arc(0.57, 0.8, u), low = spring(0.15, 0.45, 1, u) + spring(0.57, 0.8, 0.6, u);
    const up = hold(0.13, 0.27, 0.8, 0.98, u), punch = 0.17 * (1 - a - b) * hold(0.27, 0.4, 0.75, 0.85, u);
    return { y: 0.62 * a + 0.38 * b - 0.17 * low, yaw: -0.16 * up, chest: [0.2 * low - 0.13 * (a + b), -0.16 * up, 0], head: [0.1 * low - 0.16 * up, 0.24 * up, 0], left: up - punch, right: 0.16 * up, swing: 0.5 * low - 0.45 * up, tuck: a + 0.6 * b };
  },
  // Both arms up, bouncing from foot to foot.
  cheer(u) {
    const on = hold(0.04, 0.2, 0.82, 0.99, u), side = Math.sin(TAU * 2 * u), late = Math.sin(TAU * (2 * u - 0.07)), bounce = Math.abs(side) ** 1.4;
    return { y: on * (0.2 * bounce - 0.07 * (1 - bounce)), shift: 0.13 * on * side, roll: -0.07 * on * side, chest: [-0.05 * on, 0.05 * on * late, 0.09 * on * late], head: [-0.13 * on, 0, -0.12 * on * late], left: on * (0.93 + 0.1 * late), right: on * (0.93 - 0.1 * late), footL: 0.34 * on * Math.max(0, -side) ** 1.5, footR: 0.34 * on * Math.max(0, side) ** 1.5 };
  },
  // A turning leap that lands with one arm high.
  twirl(u) {
    const a = arc(0.15, 0.47, u), low = spring(0.15, 0.47, 1, u), spin = ramp(0.12, 0.49, u), out = hold(0.1, 0.24, 0.36, 0.52, u), pose = hold(0.34, 0.48, 0.8, 0.99, u);
    return { y: 0.6 * a - 0.17 * low, yaw: TAU * spin - 0.22 * hold(0, 0.1, 0.1, 0.22, u), chest: [0.16 * low - 0.06 * pose, 0.15 * pose, 0.05 * pose], head: [0.06 * low - 0.12 * pose, -0.1 * pose, -0.11 * pose], left: Math.max(0.52 * out, pose), right: 0.5 * out + 0.12 * pose, tuck: 0.8 * a, roll: 0.04 * pose };
  },
  // A two-step: hips one way, shoulders the other, arms trading places.
  groove(u) {
    const on = hold(0.03, 0.16, 0.84, 0.99, u), side = Math.sin(TAU * 2 * u), late = Math.sin(TAU * (2 * u - 0.06)), arms = Math.cos(TAU * (2 * u - 0.03)), beat = Math.cos(TAU * 4 * u);
    return { y: on * (0.04 * beat - 0.09), shift: 0.2 * on * side, yaw: 0.26 * on * side, roll: 0.1 * on * side, chest: [0.05 * on, -0.42 * on * late, -0.13 * on * late], head: [0.07 * on * beat, 0.16 * on * late, 0.1 * on * late], left: on * (0.56 + 0.44 * arms), right: on * (0.5 - 0.44 * arms), swing: -0.16 * on, footL: 0.26 * on * Math.max(0, -side) ** 2, footR: 0.26 * on * Math.max(0, side) ** 2 };
  },
};
// Matched to each character. Anyone new gets one by name.
const OWN = {
  pump: ['bear', 'lion', 'tiger', 'dog', 'dino', 'elephant', 'oni', 'dragon', 'goldlion', 'robot', 'samurai'],
  cheer: ['panda', 'rabbit', 'mouse', 'chicken', 'penguin', 'koala', 'pig', 'cow', 'ghost', 'popstar'],
  twirl: ['cat', 'fox', 'unicorn', 'ninja', 'princess', 'fairy', 'mermaid', 'witch', 'wizard', 'moongoddess', 'phoenix'],
  groove: ['monkey', 'frog', 'owl', 'alien', 'spadeking', 'lotus', 'chronarch', 'reaper'],
};
const names = Object.keys(STYLES);
export const styleOf = (id) => names.find((n) => OWN[n]?.includes(id)) || names[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % names.length];
// Their right hand carries something long, which has to stay clear of the face.
const ARMED = new Set(['samurai', 'wizard', 'reaper']);
// Loose hair or a beard hangs where a high hand would go.
const HAIR = new Set(['princess', 'fairy', 'witch', 'popstar', 'mermaid', 'moongoddess', 'wizard']);
// A baton or a lens held in the left hand would turn into the face if lifted higher.
const PROP = new Set(['cat', 'elephant', 'robot', 'princess']);

// Arms swing up to help the take-off, knees come up at the top, and the feet reach for the floor before landing.
const JUMP = 0.34;
function leap(u) {
  const low = hold(0, 0.12, 0.12, 0.2, u) + 0.85 * hold(0.79, 0.87, 0.87, 1, u), air = arc(0.18, 0.8, u);
  const up = hold(0.13, 0.32, 0.42, 0.74, u), down = hold(0.5, 0.7, 0.8, 0.98, u);
  return { y: 0, air, chest: [0.22 * low + 0.1 * down - 0.08 * up, 0, 0], head: [0.08 * low - 0.14 * up + 0.14 * down, 0, 0], left: 0.72 * up + 0.4 * down, right: 0.72 * up + 0.4 * down, swing: 0.62 * hold(0, 0.12, 0.13, 0.24, u) - 0.3 * up, low, tuck: hold(0.24, 0.45, 0.52, 0.7, u), trail: hold(0.17, 0.24, 0.26, 0.42, u), reach: hold(0.55, 0.72, 0.77, 0.81, u) };
}

const made = new Map();
export function moves(id, scene, clips) {
  if (!made.has(id)) made.set(id, build(id, scene, clips));
  const own = made.get(id);
  return own ? [...clips.filter((c) => !['Jump', 'Celebrate'].includes(c.name)), ...own] : clips;
}

function build(id, scene, clips) {
  const get = (n) => scene.getObjectByName(n), [hips, torso, head, armL, armR, legL, legR] = ['Hips', 'Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'].map(get);
  const salute = clips.find((c) => c.name === 'Celebrate'), hop = clips.find((c) => c.name === 'Jump');
  if (!hips || !torso || !head || !armL || !armR || !salute || !hop) return null;
  const packed = (clip, node, path = 'quaternion') => clip.tracks.find((t) => t.name === node.name + '.' + path);
  const arm = packed(salute, armL), armRest = packed(salute, armR);
  if (!arm || !armRest) return null;
  const read = (track, t) => new T.Quaternion().fromArray(track.createInterpolant().evaluate(t));
  // These heads are wide and the arms short, so a raised hand goes out and forward to stay in sight.
  const homeL = read(arm, 0), homeR = read(armRest, 0), palm = get('HandSocket_L')?.position || new T.Vector3(0.12, -0.11, 0.1);
  const aim = PROP.has(id) ? new T.Vector3(0.78, 0.5, 0.42) : HAIR.has(id) ? new T.Vector3(0.8, 0.42, 0.42) : new T.Vector3(0.68, 0.66, 0.34);
  const highL = new T.Quaternion().setFromUnitVectors(palm.clone().normalize().applyQuaternion(homeL), aim.normalize()).multiply(homeL);
  const highR = ARMED.has(id) ? null : new T.Quaternion(highL.x, -highL.y, -highL.z, highL.w);
  const tilt = packed(salute, head) ? read(packed(salute, head), 0) : head.quaternion.clone();
  const float = packed(clips.find((c) => c.name === 'Idle'), hips, 'position'), rest = float ? new T.Vector3().fromArray(float.values) : hips.position.clone();
  const size = legL ? Math.max(0.12, hips.position.y) : 0.26, v = new T.Vector3(), ground = !!legL && !!legR && clips.some((c) => c.name === 'Jog');

  function clip(name, seconds, pose, from) {
    const times = [], keys = new Map(), put = (node, path, q) => { const k = node.name + '.' + path; if (!keys.has(k)) keys.set(k, []); keys.get(k).push(...q.toArray()); };
    for (let i = 0; i <= KEYS; i++) {
      const u = i / KEYS, p = { ...still, ...pose(u) }, low = p.low || 0;
      let rise = p.air === undefined ? p.y * size : p.air * JUMP - low * 0.17 * size;
      // Those who float only dip a little, so a hem or a tail stays off the floor.
      if (!ground && rise < 0) rise *= 0.3;
      const over = p.shift * size;
      times.push(u * seconds);
      const pelvis = turn(Y, p.yaw).multiply(turn(Z, p.roll)), back = pelvis.clone().invert();
      put(hips, 'position', v.set(rest.x + over, rest.y + rise, rest.z));
      put(hips, 'quaternion', pelvis);
      put(torso, 'quaternion', euler(...p.chest));
      put(head, 'quaternion', euler(...p.head).multiply(tilt));
      const squeeze = 1 - 0.35 * Math.max(0, -Math.min(0, rise) / size);
      put(torso, 'scale', v.set(1 / Math.sqrt(squeeze), squeeze, 1 / Math.sqrt(squeeze)));
      put(armL, 'quaternion', turn(X, p.swing).multiply(homeL.clone().slerp(highL, p.left)));
      put(armR, 'quaternion', highR ? turn(X, p.swing).multiply(homeR.clone().slerp(highR, p.right)) : homeR);
      if (ground) for (const [node, s, lift] of [[legL, 1, p.footL], [legR, -1, p.footR]]) {
        // On the floor the feet stay where they are while the hips move over them.
        const up = Math.max(0, rise), bend = 0.24 * p.tuck + lift, angle = 0.42 * p.tuck + 0.35 * lift - 0.34 * (p.trail || 0) + 0.3 * (p.reach || 0);
        const foot = v.set(node.position.x - over, up - rise + bend * size, node.position.z);
        // The feet turn with the body only once they are off the floor.
        put(node, 'position', foot.applyQuaternion(p.yaw && up < 1e-4 && Math.abs(p.yaw) < 1 ? back : turn(Z, -p.roll)));
        put(node, 'quaternion', (up < 1e-4 && Math.abs(p.yaw) < 1 ? back.clone() : turn(Z, -p.roll)).multiply(turn(X, -angle)).multiply(turn(Z, s * 0.07 * p.tuck)));
      }
    }
    const tracks = [...keys].map(([k, values]) => new (k.endsWith('quaternion') ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack)(k, times, values));
    // Tails, wings and floating charms keep the motion they were drawn with.
    for (const t of from.tracks) if (!keys.has(t.name)) tracks.push(t);
    return new T.AnimationClip(name, seconds, tracks);
  }
  const calm = salute.clone();
  calm.name = 'Salute';
  const style = styleOf(id), party = clip('Celebrate', salute.duration, STYLES[style], salute);
  party.style = style;
  return [clip('Jump', hop.duration, leap, hop), party, calm];
}
