// The sleeper corridor, walked freely from behind the traveller. Cabins line the outer
// wall and the lounge sits inside the loop, so neighbouring doors stay neighbours and the
// server can keep counting every door passed.
import * as T from '/vendor/three-0.170.0.module.min.js';

export const BAY = 4.4, WIDE = 3.8;
const HALF = BAY / 2, NEAR = 0.62, FAR = WIDE - 0.5, SPEED = 5.4;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function corridor({ camera, reduced }) {
  let people = [], frames = new Map(), key = '';
  // Two bends join the straight sides, at the same doors as on the cabin map.
  const at = (n) => people[((n % people.length) + people.length) % people.length];
  const bend = (n) => [Math.ceil(people.length / 2), people.length].includes(at(n).seat);
  const joint = (n) => (bend(n) || bend(n + 1) ? 0.53 : 0);
  function frame(n) {
    if (frames.has(n)) return frames.get(n);
    let f;
    const mitre = (o, k) => Object.assign(o, { l: Math.tan(joint(k - 1) / 2), r: Math.tan(joint(k) / 2) });
    if (!frames.size) frames.set(n, (f = mitre({ x: 0, z: 0, a: 0 }, n)));
    else {
      const known = [...frames.keys()], from = n > Math.max(...known) ? Math.max(...known) : Math.min(...known);
      const dir = Math.sign(n - from);
      let k = from;
      while (k !== n) {
        const o = frames.get(k), a = o.a - dir * joint(dir > 0 ? k : k - 1);
        f = { x: o.x + dir * HALF * (Math.cos(o.a) + Math.cos(a)), z: o.z - dir * HALF * (Math.sin(o.a) + Math.sin(a)), a };
        k += dir;
        frames.set(k, mitre(f, k));
      }
    }
    return f;
  }
  function route(list) {
    const next = list.map((p) => p.id).join();
    people = list;
    if (next === key) return;
    key = next;
    frames = new Map();
  }
  const world = (n, x, z, out = {}) => {
    const f = frame(n), c = Math.cos(f.a), s = Math.sin(f.a);
    out.x = f.x + x * c + z * s;
    out.z = f.z - x * s + z * c;
    return out;
  };
  // Which bay holds a point, searching outward from a nearby one.
  function locate(px, pz, n) {
    for (let i = 0; i < 6; i++) {
      const f = frame(n), dx = px - f.x, dz = pz - f.z, c = Math.cos(f.a), s = Math.sin(f.a);
      const x = dx * c - dz * s, z = dx * s + dz * c;
      if (x > HALF - z * f.r + 1e-6) n++;
      else if (x < -HALF + z * f.l - 1e-6) n--;
      else return { n, x, z };
    }
    return null;
  }
  const open = (px, py, pz, n) => {
    const q = locate(px, pz, n);
    return q && q.z > 0.3 && q.z < WIDE - 0.3 && py < 3.15 && py > 0.15 ? q.n : null;
  };
  const input = { x: 0, y: 0 }, vel = new T.Vector2(), look = new T.Vector3(), aim = new T.Vector3();
  let n = 0, x = 0, z = 1.2, yaw = -1.2, pitch = 0.2, face = 0, dist = 2, walk = 0, t = 0, looking = false, pilot = null, cell = 0;
  // The alcove opposite each door, squeezed with its wall at the bends.
  const alcove = (k) => {
    const f = frame(k);
    return (WIDE * (f.l - f.r)) / 2 - 1.28 * inner(k).scale;
  };
  const inner = (k) => {
    const f = frame(k);
    return { x: (WIDE * (f.l - f.r)) / 2, scale: (BAY - WIDE * (f.l + f.r)) / BAY };
  };
  function place(door, turned) {
    n = cell = door;
    x = 0;
    z = 0.35;
    vel.set(0, 0);
    walk = 0;
    pilot = null;
    // Look along the corridor with the doors still in view.
    if (turned == null) yaw = frame(n).a - Math.PI / 2 + 0.36;
    pitch = 0.2;
    face = frame(n).a;
    dist = 1.6;
  }
  function step(dt, actor, { limit, opening = 0, entering, leaving, hidden, locked }) {
    t += dt;
    const f0 = frame(n), before = f0.a, ox = x, oz = z, from = n;
    const strength = Math.min(1, Math.hypot(input.x, input.y)), held = Math.atan2(input.x, -input.y);
    // Bay axes: `along` follows the doors, `off` leads away from them.
    let dx = Math.sin(held) * Math.cos(yaw) - Math.cos(held) * Math.sin(yaw), dz = -Math.sin(held) * Math.sin(yaw) - Math.cos(held) * Math.cos(yaw), go = strength, goal = null, want = null;
    if (entering) goal = [0, opening > 0.35 ? -0.55 : 0.85, Math.PI];
    else if (leaving) goal = [0, 1.35, 0];
    else if (hidden) goal = [alcove(n), WIDE + 0.32, Math.PI];
    else if (locked) go = 0;
    const c = Math.cos(f0.a), s = Math.sin(f0.a);
    if (goal) {
      const k = 1 - Math.exp(-dt * (leaving ? 5 : 8));
      x += (goal[0] - x) * k;
      z += (goal[1] - z) * k;
      go = Math.min(1, Math.hypot(goal[0] - x, goal[1] - z) * 2);
      vel.set(0, 0);
      want = go > 0.25 && !hidden ? Math.atan2(goal[0] - x, goal[1] - z) + f0.a : goal[2] + f0.a;
      if (hidden) want = f0.a + Math.PI;
    } else {
      let along = dx * c - dz * s, off = dx * s + dz * c;
      if (strength > 0.15) pilot = null;
      if (pilot != null && !locked) {
        const gap = (pilot - n) * BAY - x;
        if (Math.abs(gap) < 0.12) pilot = null;
        else {
          along = Math.sign(gap);
          off = (1.5 - z) * 0.8;
          go = Math.min(1, Math.abs(gap) * 1.5 + 0.2);
        }
      }
      const k = 1 - Math.exp(-dt * 10);
      vel.x += (along * go * SPEED - vel.x) * k;
      vel.y += (off * go * SPEED - vel.y) * k;
      x += vel.x * dt;
      z += vel.y * dt;
      if (go > 0.08) want = Math.atan2(vel.x, vel.y) + f0.a;
      z = z > FAR ? Math.max(FAR, z - dt * 5) : z < NEAR ? Math.min(NEAR, z + dt * 5) : z;
      // Step through a bay's edge, but never past a door the server has not counted yet.
      const f = frame(n), right = HALF - z * f.r, left = -HALF + z * f.l;
      if (x > right) {
        if (n >= limit + 1) x = right;
        else {
          const p = world(n, x, z), g = frame(n + 1);
          n++;
          x = (p.x - g.x) * Math.cos(g.a) - (p.z - g.z) * Math.sin(g.a);
          z = (p.x - g.x) * Math.sin(g.a) + (p.z - g.z) * Math.cos(g.a);
        }
      } else if (x < left) {
        if (n <= limit - 1) x = left;
        else {
          const p = world(n, x, z), g = frame(n - 1);
          n--;
          x = (p.x - g.x) * Math.cos(g.a) - (p.z - g.z) * Math.sin(g.a);
          z = (p.x - g.x) * Math.sin(g.a) + (p.z - g.z) * Math.cos(g.a);
        }
      }
    }
    // A door only counts once you are clearly past the last one, so lingering on an edge makes no extra footsteps.
    const f = frame(n);
    if (n !== cell && (Math.abs(n - cell) > 1 || (n > cell ? x - (-HALF + z * f.l) : HALF - z * f.r - x) > 0.4)) cell = n;
    const moved = from === n ? Math.hypot(x - ox, z - oz) / Math.max(dt, 1e-4) : SPEED * walk;
    walk += (Math.min(1, moved / 3) - walk) * (1 - Math.exp(-dt * 12));
    if (want != null) face += wrap(want - face) * (1 - Math.exp(-dt * 12));
    // The view swings round the bends with you.
    yaw += f.a - before;
    if (go > 0.3 && !goal && pilot == null && Math.abs(input.x) > 0.25 && !looking) yaw -= input.x * dt * 0.9;
    // Heading down the corridor straightens the view, so nobody scrapes along a wall.
    if (go > 0.3 && !goal && pilot == null && !looking && Math.abs(input.x) < 0.3 && input.y < 0) {
      const along = Math.sign(-Math.sin(yaw - f.a)) || 1, off = wrap(f.a - (along * Math.PI) / 2 + 0.1 * along - yaw);
      if (Math.abs(off) < 0.75) {
        yaw += off * (1 - Math.exp(-dt * 2.6));
        if (z < 1.35) z += Math.min(1.35 - z, dt * 1.3);
      }
    }
    if (pilot != null) yaw += wrap(f.a - (Math.sign(pilot - n || x * -1 || 1) * Math.PI) / 2 + 0.3 * Math.sign(pilot - n || -x || 1) - yaw) * (1 - Math.exp(-dt * 4));
    const p = world(n, x, z);
    actor.position.set(p.x, 0.02, p.z);
    actor.rotation.set(0, face, 0);
    const cp = Math.cos(pitch), side = 0.34, body = world(n, x, Math.min(FAR, Math.max(NEAR, z)));
    look.set(body.x + Math.cos(yaw) * side, 1.5, body.z - Math.sin(yaw) * side);
    if (open(look.x, 1, look.z, n) == null) look.set(body.x, 1.5, body.z);
    const vx = Math.sin(yaw) * cp, vy = Math.sin(pitch), vz = Math.cos(yaw) * cp;
    let room = 0.5, bay = n;
    for (let d = 0.5; d <= 3.3; d += 0.14) {
      const next = open(look.x + vx * d, look.y + vy * d, look.z + vz * d, bay);
      if (next == null) break;
      bay = next;
      room = d;
    }
    dist += (room - dist) * (1 - Math.exp(-dt * (room < dist ? 18 : 4)));
    camera.position.set(look.x + vx * dist, look.y + vy * dist, look.z + vz * dist);
    aim.copy(look).addScaledVector(new T.Vector3(vx, 0, vz), -1);
    aim.y = 1.42 - Math.sin(pitch) * 0.5;
    camera.lookAt(aim);
    if (!reduced) {
      camera.rotateZ(Math.sin(t * 0.9) * 0.006 + Math.sin(t * 2.3) * 0.002);
      camera.position.y += Math.sin(t * 7.1) * 0.004;
    }
    actor.visible = dist > 0.75;
    return walk;
  }
  return {
    input, route, frame, world, at, inner, place, step,
    // A stranger's spot, `p` counted in doors.
    spot(p, lane, out) {
      const k = Math.round(p), f = frame(k);
      return world(k, Math.max(-HALF + lane * f.l, Math.min(HALF - lane * f.r, (p - k) * BAY)), lane, out);
    },
    set looking(v) { looking = v; },
    get cell() { return cell; },
    get bay() { return n; },
    get travelled() { return n + x / BAY; },
    get piloting() { return pilot != null; },
    get moving() { return walk > 0.03 || !!input.x || !!input.y || looking || pilot != null; },
    turn(a, b) { yaw -= a; pitch = Math.max(-0.35, Math.min(0.7, pitch + b)); },
    pilot(dir) { pilot = cell + dir; },
    // Which ear a sound along the corridor belongs to.
    pan: (doors) => doors * Math.cos(yaw - frame(n).a),
    info: () => ({ n, x, z, yaw, cell, dist }),
  };
}
