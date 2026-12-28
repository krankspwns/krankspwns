// A sleeper cabin the traveller walks around. The model is authored for a .98 tall
// traveller; `K` brings it to the 1.45 used by the corridor, so one model serves the
// player's own cabin, visited cabins and the strike replay.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { polish, reflect } from './last-train-sets.js';

const W = 2.9, D = 2.3, TAU = Math.PI * 2, R = 0.27;
export const K = 1.45 / 0.98, DEPTH = 3.4;
// Blockers on the floor: [x0, x1, z0, z1, height]. The window is at -z, the corridor door at +z.
const SOLID = [
  [-1.72, 1.72, -2.3, -1.52, 1.0], [-2.9, -1.8, -2.3, -1.52, 0.9], [1.8, 2.9, -2.3, -1.52, 1.1],
  [-2.9, -2.12, -0.52, 1.24, 0.95], [-2.0, -1.57, 0.2, 0.64, 0.5],
  [1.86, 2.9, -1.12, 1.44, 1.1], [-2.72, -0.98, 1.56, 2.3, 2.5], [1.22, 2.28, 1.58, 2.3, 1.0],
];
// Where to stand and what to look at for each hiding place.
export const SPOTS = {
  'Hat box': [-2.05, 2.15, 1.86], Coat: [-1.9, 1.15, 1.8], Boots: [-2.3, 0.4, 1.9],
  Books: [-2.68, 1.62, 0.55], Clock: [-2.82, 1.72, -0.62], Letters: [-2.2, 0.72, 0.35],
  Lamp: [-2.28, 1.1, -1.9], Curtain: [-1.36, 1.6, -2.1], Seat: [0, 0.5, -1.7],
  Tin: [1.4, 1.0, 1.8], Teapot: [1.88, 1.0, 1.85], Tray: [1.64, 0.4, 1.9],
  Shelf: [2.76, 1.62, -0.8], Bag: [2.3, 0.85, 0.98], Blanket: [2.3, 0.72, 0.35],
};
// The server numbers hiding places by area, three to each.
export const ORDER = ['Hat box', 'Coat', 'Boots', 'Books', 'Clock', 'Letters', 'Lamp', 'Curtain', 'Seat', 'Tin', 'Teapot', 'Tray', 'Shelf', 'Bag', 'Blanket'];
const DOOR = [0, 1.1, 2.25];

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
}
// Passing countryside, painted once and scrolled in layers.
function layer(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
}
function ridge(g, w, h, base, amp, color, seed, trees) {
  const y = (x) => { const a = (x / w) * TAU; return base - amp * (0.5 * Math.sin(a * 2 + seed) + 0.3 * Math.sin(a * 5 + seed * 2.1) + 0.2 * Math.sin(a * 11 + seed * 3.7)); };
  g.fillStyle = color; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 2) g.lineTo(x, y(x)); g.lineTo(w, h); g.fill();
  for (let i = 0; i < trees; i++) {
    const x = ((i * 0.618 + 0.13 * Math.sin(i * 9.1)) % 1) * w, s = 16 + 26 * Math.abs(Math.sin(i * 4.7)), b = y(x) + 5;
    for (const ox of [0, w, -w]) for (let k = 0; k < 4; k++) {
      const q = 1 - k * 0.2; g.beginPath(); g.moveTo(x + ox - s * 0.30 * q, b - s * k * 0.36); g.lineTo(x + ox, b - s * (k * 0.36 + 0.75)); g.lineTo(x + ox + s * 0.30 * q, b - s * k * 0.36); g.fill();
    }
  }
}
function outside(parent) {
  const G = new T.Group(); parent.add(G); const moving = [];
  const add = (z, w, h, y, tex, speed) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: speed > 0, toneMapped: false, fog: false }));
    m.position.set(0, y, z); m.renderOrder = -10 + moving.length; G.add(m); if (speed) moving.push([tex, speed / w]); return m;
  };
  add(-30, 90, 42, 6, layer(1024, 512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0a1236'); s.addColorStop(0.5, '#1f3a78'); s.addColorStop(0.78, '#5d78b4'); s.addColorStop(1, '#8a93bd'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = (i * 0.754877) % 1 * w, y = (i * 0.569840) % 1 * h * 0.62; g.fillStyle = `rgba(255,248,225,${0.25 + 0.7 * ((i * 7) % 10) / 10})`; g.beginPath(); g.arc(x, y, i % 17 ? 0.8 : 1.7, 0, TAU); g.fill(); }
    const mx = w * 0.515, my = h * 0.445, m = g.createRadialGradient(mx, my, 10, mx, my, 95); m.addColorStop(0, 'rgba(255,244,214,.55)'); m.addColorStop(1, 'rgba(255,244,214,0)'); g.fillStyle = m; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3d2'; g.beginPath(); g.arc(mx, my, 21, 0, TAU); g.fill(); g.fillStyle = 'rgba(206,186,150,.45)'; for (const [a, b, r] of [[-7, -5, 5], [6, 4, 4], [-2, 9, 3], [9, -8, 2.5]]) { g.beginPath(); g.arc(mx + a, my + b, r, 0, TAU); g.fill(); }
  }), 0);
  add(-24, 74, 14, 0.4, layer(1024, 256, (g, w, h) => ridge(g, w, h, 110, 70, '#3a5590', 1.2, 0)), 0.25);
  add(-17, 54, 11, -0.6, layer(1024, 256, (g, w, h) => ridge(g, w, h, 120, 50, '#243d6d', 3.1, 0)), 0.8);
  add(-10, 34, 8, -0.9, layer(1024, 256, (g, w, h) => ridge(g, w, h, 150, 26, '#142646', 0.4, 90)), 2.2);
  add(-5.4, 22, 5.6, -1.25, layer(1024, 256, (g, w, h) => ridge(g, w, h, 190, 14, '#0a142b', 2.2, 34)), 5.5);
  return { group: G, step(dt) { for (const [t, v] of moving) t.offset.x = (t.offset.x + v * dt) % 1; } };
}

export function cabin({ scene, camera, renderer, set, limited, reduced, onSpot }) {
  const root = new T.Group();
  root.scale.setScalar(K);
  root.position.z = DEPTH;
  scene.add(root);
  root.add(set.scene);
  const view = outside(root), part = set.parts;
  const dot = glowTexture();
  const halo = (x, y, z, s, o, color = '#ffb45e') => {
    const p = new T.Sprite(new T.SpriteMaterial({ map: dot, color, blending: T.AdditiveBlending, transparent: true, opacity: o, depthWrite: false }));
    p.position.set(x, y, z);
    p.scale.setScalar(s);
    root.add(p);
    return p;
  };
  root.updateMatrixWorld(true);
  const reflection = reflect(renderer, scene, 0, 1.35 * K, DEPTH + 0.15);
  polish(set.materials, reflection.texture);
  for (const [x, y, z, s, o] of [[-2.75, 1.97, -1.3, 1.1, 0.34], [2.75, 1.97, -1.45, 1.1, 0.34], [0.86, 1.97, 2.15, 1.1, 0.34], [-0.86, 1.97, 2.15, 1.1, 0.34], [-2.28, 1.18, -1.9, 1.5, 0.36], [0, 3.0, 0, 1.6, 0.28]]) halo(x, y, z, s, o);
  const N = 70, dust = new T.BufferGeometry(), dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) dp.set([Math.random() * 3 - 1.2, Math.random() * 2.2 + 0.1, Math.random() * 3 - 2], i * 3);
  dust.setAttribute('position', new T.BufferAttribute(dp, 3));
  const motes = new T.Points(dust, new T.PointsMaterial({ map: dot, color: '#cfe0ff', size: 0.022 * K, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
  motes.visible = !reduced;
  root.add(motes);
  const glint = {};
  for (const [n, p] of Object.entries(SPOTS)) {
    const s = halo(p[0], p[1], p[2], 0.2, 0, '#fff0c4');
    s.material.depthTest = false;
    s.renderOrder = 5;
    glint[n] = s;
  }
  const doorGlint = halo(DOOR[0], DOOR[1], DOOR[2] - 0.12, 0.5, 0, '#ffd98a');
  // Corridor light under the door. Only a passing the server already reported ever crosses it.
  const gap = new T.Mesh(new T.PlaneGeometry(1.1, 0.34).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: dot, color: '#ffbe6a', transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending }));
  gap.position.set(0, 0.03, 2.1);
  root.add(gap);
  const feet = new T.Mesh(new T.PlaneGeometry(0.5, 0.5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: dot, color: '#05030a', transparent: true, opacity: 0, depthWrite: false }));
  feet.position.set(0, 0.034, 2.08);
  root.add(feet);
  let passing = null;
  // The finished receiver stays pressed to the door panel.
  const receiver = new T.Group();
  const ring = (color, r, depth, z, basic) => {
    const m = new T.Mesh(new T.CylinderGeometry(r, r, depth, 24).rotateX(Math.PI / 2), basic ? new T.MeshBasicMaterial({ color }) : new T.MeshStandardMaterial({ color, roughness: 0.4 }));
    m.position.z = z;
    receiver.add(m);
    return m;
  };
  ring(0x191421, 0.115, 0.05, 0);
  ring(0xd39a49, 0.108, 0.05, -0.03);
  ring(0x153e46, 0.09, 0.04, -0.05);
  const lamp = ring(0xffb846, 0.036, 0.03, -0.075, true);
  receiver.position.set(0.12, 1.05, 2.16);
  receiver.visible = false;
  root.add(receiver);

  const axis = new T.Vector3(), turned = new T.Quaternion();
  function setPart(p) {
    const k = p.open, e = k * k * (3 - 2 * k);
    p.o.position.set(p.from.x + p.slide[0] * e, p.from.y + p.slide[1] * e, p.from.z + p.slide[2] * e);
    if (p.turn === 'squash') p.o.scale.x = 1 - 0.58 * e;
    else if (p.turn) p.o.quaternion.copy(p.q).premultiply(turned.setFromAxisAngle(axis.fromArray(p.turn[0]), p.turn[1] * e));
  }
  const pos = new T.Vector3(0.1, 0, 0.3), vel = new T.Vector2(), look = new T.Vector3(), aim = new T.Vector3();
  let yaw = 0, pitch = 0.3, face = Math.PI, near = '', locked = null, goal = null, walk = 0, t = 0, dist = 2.2, looking = false, exits = false;
  const input = { x: 0, y: 0 }, done = new Set();
  const inside = (x, z) => { for (let i = 0; i < 3; i++) { x = Math.max(-W + 0.1 + R, Math.min(W - 0.1 - R, x)); z = Math.max(-D + 0.1 + R, Math.min(D - 0.12 - R, z)); for (const [a, b, c, d] of SOLID) { const nx = Math.max(a, Math.min(b, x)), nz = Math.max(c, Math.min(d, z)), dx = x - nx, dz = z - nz, q = Math.hypot(dx, dz); if (q >= R) continue; if (q > 1e-5) { x = nx + dx / q * R; z = nz + dz / q * R; } else { const e = [[x - a + R, -1, 0], [b - x + R, 1, 0], [z - c + R, 0, -1], [d - z + R, 0, 1]].sort((m, n) => m[0] - n[0])[0]; x += e[1] * e[0]; z += e[2] * e[0]; } } } return [x, z]; };
  // Pull the camera in when a wall or tall furniture is behind you.
  function clear(from, dx, dy, dz, max) {
    let best = max; const lim = (o, d, a, b) => { if (d > 1e-5) best = Math.min(best, (b - o) / d); else if (d < -1e-5) best = Math.min(best, (a - o) / d); };
    lim(from.x, dx, -W + 0.16, W - 0.16); lim(from.z, dz, -D + 0.2, D - 0.2); lim(from.y, dy, 0.2, 2.8);
    for (const [a, b, c, d, h] of [...SOLID, [2.2, 2.9, -1.05, 1.35, 2.5, 1.95]]) { let lo = 0, hi = best; for (const [o, v, m, n] of [[from.x, dx, a - 0.14, b + 0.14], [from.z, dz, c - 0.14, d + 0.14], [from.y, dy, h === 2.5 && a === 2.2 ? 1.9 : 0, h + 0.12]]) { if (Math.abs(v) < 1e-6) { if (o < m || o > n) hi = -1; continue; } const p = (m - o) / v, q = (n - o) / v; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } if (hi > lo && lo > 0) best = Math.min(best, lo); }
    return Math.max(0.35, best);
  }
  function nearest() {
    // Closest to you and nearest the middle of your view, so looking down picks the boots, not the hat box.
    let best = '', score = 9; camera.updateMatrixWorld();
    // Hold the current pick while the camera settles.
    const test = (n, p, reach) => { const d = Math.hypot(p[0] - pos.x, p[2] - pos.z); if (d > reach) return; axis.fromArray(p).applyMatrix4(camera.matrixWorldInverse); const off = Math.acos(Math.max(-1, Math.min(1, -axis.z / axis.length()))); const s = d * 0.4 + off * 1.8 - (n === near ? 0.3 : 0); if (s < score) { score = s; best = n; } };
    for (const [n, p] of Object.entries(SPOTS)) if (!done.has(n)) test(n, p, 1.12); if (exits) test('door', DOOR, 1.15); return best;
  }
  // Runs only while the traveller is free inside their own cabin. Returns the walking weight.
  function step(dt, actor) {
    t += dt;
    const L = Math.min(1, Math.hypot(input.x, input.y)), a = Math.atan2(input.x, -input.y);
    let dirx = Math.sin(a) * Math.cos(yaw) - Math.cos(a) * Math.sin(yaw), dirz = -Math.sin(a) * Math.sin(yaw) - Math.cos(a) * Math.cos(yaw), go = locked || goal ? 0 : L, speed = 2.05;
    if (goal) {
      const dx = goal[0] - pos.x, dz = goal[1] - pos.z, d = Math.hypot(dx, dz);
      if (d > 0.09) { dirx = dx / d; dirz = dz / d; go = Math.min(1, d * 3); speed = goal[2]; }
    }
    const k = 1 - Math.exp(-dt * 11);
    vel.x += (dirx * go * speed - vel.x) * k;
    vel.y += (dirz * go * speed - vel.y) * k;
    const ox = pos.x, oz = pos.z;
    [pos.x, pos.z] = inside(pos.x + vel.x * dt, pos.z + vel.y * dt);
    const sp = Math.hypot(pos.x - ox, pos.z - oz) / Math.max(dt, 1e-4);
    let want = face;
    if (locked) want = Math.atan2(locked[0] - pos.x, locked[2] - pos.z);
    else if (go > 0.08) want = Math.atan2(vel.x, vel.y);
    else if (goal) want = 0;
    face += Math.atan2(Math.sin(want - face), Math.cos(want - face)) * (1 - Math.exp(-dt * 12));
    if (go > 0.3 && !goal && Math.abs(input.x) > 0.25 && !looking) yaw -= input.x * dt * 0.75;
    walk += ((locked ? 0 : Math.min(1, sp / 1.4)) - walk) * (1 - Math.exp(-dt * 12));
    actor.position.set(pos.x * K, 0.02, pos.z * K + DEPTH);
    actor.rotation.set(0, face, locked && !reduced ? Math.sin(t * 15) * 0.03 : 0);
    // Camera behind the shoulder, pulled in by walls and tall furniture.
    const cp = Math.cos(pitch);
    look.set(pos.x + Math.cos(yaw) * 0.26, 0.98, pos.z - Math.sin(yaw) * 0.26);
    const dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp, room = clear(look, dx, dy, dz, locked ? 1.6 : 2.25);
    dist += (room - dist) * (room < dist ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 4));
    camera.position.set((look.x + dx * dist) * K, (look.y + dy * dist) * K, (look.z + dz * dist) * K + DEPTH);
    aim.copy(look).addScaledVector(axis.set(dx, 0, dz), -0.7);
    aim.y = 1.02 + (dist < 1 ? (1 - dist) * 0.35 : 0) - Math.sin(pitch) * 0.4;
    camera.lookAt(aim.x * K, aim.y * K, aim.z * K + DEPTH);
    if (!reduced) {
      camera.rotateZ(Math.sin(t * 0.9) * 0.0065 + Math.sin(t * 2.3) * 0.002);
      camera.position.y += Math.sin(t * 7.1) * 0.0032;
    }
    actor.visible = dist > 0.5;
    const n = locked || goal ? '' : nearest();
    if (n !== near) onSpot?.((near = n));
    for (const [name, s] of Object.entries(glint)) {
      const q = SPOTS[name], d = Math.hypot(q[0] - pos.x, q[2] - pos.z), on = !done.has(name) && !locked && !goal ? Math.max(0, Math.min(1, 2.2 - d)) : 0, tw = 0.5 + 0.5 * Math.sin(t * 2.6 + q[0] * 5 + q[2] * 3);
      s.material.opacity += ((name === near ? 0.95 : 0.42 * tw) * on - s.material.opacity) * Math.min(1, dt * 7);
      s.scale.setScalar(name === near ? 0.27 + 0.05 * Math.sin(t * 6) : 0.13 + 0.05 * tw);
    }
    doorGlint.material.opacity = near === 'door' ? 0.55 + 0.25 * Math.sin(t * 5) : 0;
    return walk;
  }
  // Scenery, moving parts and effects, in every view of the room.
  function ambient(dt) {
    if (!reduced) {
      view.step(dt);
      const p = dust.attributes.position;
      for (let i = 0; i < N; i++) {
        let y = p.getY(i) - dt * 0.03;
        if (y < 0.05) y = 2.3;
        p.setXYZ(i, p.getX(i) + Math.sin(t * 0.4 + i) * dt * 0.03, y, p.getZ(i));
      }
      p.needsUpdate = true;
    }
    for (const p of Object.values(part)) {
      const d = p.want - p.open;
      if (Math.abs(d) < 1e-3) continue;
      p.open = reduced ? p.want : p.open + Math.sign(d) * Math.min(Math.abs(d), dt * 2.2);
      setPart(p);
    }
    if (passing) {
      passing.t += dt / 1.5;
      feet.position.x = -passing.dir * (passing.t * 1.6 - 0.8); // left and right as heard facing the door
      feet.material.opacity = Math.max(0, Math.sin(Math.PI * Math.min(1, passing.t)));
      if (passing.t >= 1) passing = null;
    }
    lamp.material.color.setHex(passing ? 0xffffff : 0x63ffbf);
  }
  function quiet() {
    // A visited cabin shows no glints, receiver or searched furniture.
    for (const s of Object.values(glint)) s.material.opacity = 0;
    doorGlint.material.opacity = 0;
    receiver.visible = false;
  }
  return {
    height: (spot) => SPOTS[ORDER[spot]][1],
    reflection: reflection.texture, root, input, step, ambient, quiet, scale: K,
    set looking(v) { looking = v; },
    get near() { return near; },
    get spot() { return ORDER.indexOf(near); },
    info: () => ({ near, x: pos.x, z: pos.z, yaw, dist, done: [...done] }),
    turn(dx, dy) { yaw -= dx; pitch = Math.max(-0.38, Math.min(0.75, pitch + dy)); },
    exits(v) { exits = v; },
    // Hiding places are given by the server's number.
    show(tried, pending) {
      for (const [i, name] of ORDER.entries()) {
        if (tried.includes(i)) done.add(name);
        else if (i !== pending) done.delete(name);
        if (part[name]) part[name].want = tried.includes(i) || i === pending ? 1 : 0;
      }
      locked = pending == null || pending < 0 ? null : SPOTS[ORDER[pending]];
    },
    // Walk to the door before leaving, or to fix the receiver to it.
    toDoor(speed) { goal = speed ? [0, 1.86, speed] : null; },
    receiver(v) { receiver.visible = v; },
    pass(dir) { passing = { dir, t: 0 }; },
    place(x, z, y = yaw, p = pitch) {
      [pos.x, pos.z] = inside(x, z);
      yaw = y;
      pitch = p;
      face = y + Math.PI;
      vel.set(0, 0);
      dist = 1.4;
      near = '';
      goal = null;
    },
    dispose() { reflection.dispose(); dot.dispose(); },
  };
}
