// Trial: a sleeper cabin you walk around, seen from behind your character.
// Lighting is baked by ../cabin.py; only the passenger, the view outside and small effects are live.
import * as T from './three.module.min.js';
import { loadGLB } from './glb-loader.js';
const W = 2.9, D = 2.3, TAU = Math.PI * 2, R = 0.27;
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
const DOOR = [0, 1.1, 2.25];

function weak() {
  try {
    const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
    g.getExtension('WEBGL_lose_context')?.loseContext(); return /swiftshader|llvmpipe|software/i.test(n) || (navigator.deviceMemory || 4) <= 2;
  } catch { return true; }
}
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
function outside(scene) {
  const G = new T.Group(); scene.add(G); const moving = [];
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

export async function cabin(canvas, { base = './', avatar = 'fox.glb', reduced = false, onSpot = () => {}, onProgress = () => {} } = {}) {
  // Phones without a real graphics chip skip edge smoothing, fine texture filtering and the live shadow.
  const limited = weak();
  const renderer = new T.WebGLRenderer({ canvas, antialias: !limited, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = !limited; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color('#0a1236');
  const camera = new T.PerspectiveCamera(60, 2, 0.05, 80);
  // Room model and its baked textures.
  let loaded = 0; const tick = (x) => { onProgress(++loaded / 7); return x; };
  const tl = new T.TextureLoader();
  const names = ['room', 'pattern', 'furn', 'move'];
  const [room, parts, hero, ...tex] = await Promise.all([
    loadGLB(T, base + 'cabin.glb').then(tick), fetch(base + 'cabin.json').then((r) => r.json()).then(tick), loadGLB(T, base + avatar).then(tick),
    ...names.map((n) => tl.loadAsync(`${base}cabin-${n}.webp`).then(tick)),
  ]);
  const maps = {}; names.forEach((n, i) => { const t = tex[i]; t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = limited ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy()); maps[n] = t; });
  const mats = {}, probe = new T.WebGLCubeRenderTarget(32, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  room.scene.traverse((o) => {
    if (!o.isMesh) return; const key = o.material.name, [atlas, kind] = key.split('-');
    o.material = mats[key] ||= new T.MeshBasicMaterial({ map: maps[atlas], name: key }); mats[key].kind = kind; o.castShadow = o.receiveShadow = false;
  });
  scene.add(room.scene);
  const view = outside(scene);
  // Polished surfaces pick up the room itself.
  const eye = new T.CubeCamera(0.1, 60, probe); eye.position.set(0, 1.35, 0.1); eye.update(renderer, scene);
  for (const m of Object.values(mats)) {
    if (m.kind !== 'gloss' && m.kind !== 'brass') continue;
    m.envMap = probe.texture; m.combine = T.AddOperation; m.reflectivity = m.kind === 'brass' ? 0.4 : 0.05;
    // Grazing angles shine more, as varnish does.
    if (m.kind === 'gloss') m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <envmap_fragment>', `#include <envmap_fragment>
      #ifdef ENV_WORLDPOS
      outgoingLight += envColor.rgb * .26 * pow(1. - clamp(abs(dot(normalize(vWorldPosition - cameraPosition), normalize(vWorldNormal))), 0., 1.), 3.);
      #endif`); };
    m.needsUpdate = true;
  }
  // Moving parts.
  const part = {};
  for (const [name, info] of Object.entries(parts)) {
    const o = room.scene.getObjectByName('part ' + name) || room.scene.getObjectByName('part_' + name.replace(/ /g, '_'));
    if (o) part[name] = { ...info, o, from: o.position.clone(), q: o.quaternion.clone(), open: 0, want: 0 };
  }
  const axis = new T.Vector3(), turn = new T.Quaternion();
  function setPart(p) {
    const k = p.open, e = k * k * (3 - 2 * k); p.o.position.set(p.from.x + p.slide[0] * e, p.from.y + p.slide[1] * e, p.from.z + p.slide[2] * e);
    if (p.turn === 'squash') p.o.scale.x = 1 - 0.58 * e; else if (p.turn) { axis.fromArray(p.turn[0]); p.o.quaternion.copy(p.q).premultiply(turn.setFromAxisAngle(axis, p.turn[1] * e)); }
  }
  // Passenger, live lights and a soft shadow on the floor.
  const me = new T.Group(); scene.add(me); const body = hero.scene; me.add(body);
  const bb = new T.Box3().setFromObject(body, true), sc = 0.98 / (bb.max.y - bb.min.y); body.scale.setScalar(sc); body.position.y = -bb.min.y * sc + 0.014;
  body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  const mixer = new T.AnimationMixer(body), act = {};
  for (const n of ['Idle', 'Walk', 'Celebrate']) { const c = hero.animations.find((a) => a.name === n); act[n] = mixer.clipAction(c).play(); act[n].setEffectiveWeight(n === 'Idle' ? 1 : 0); }
  const hemi = new T.HemisphereLight('#ffd9a8', '#4a2338', 1.15), key = new T.DirectionalLight('#ffd2a0', 1.7), moon = new T.DirectionalLight('#8fb4ff', 1.0);
  key.castShadow = !limited; key.shadow.mapSize.set(512, 512); Object.assign(key.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.5, far: 5 }); key.shadow.radius = 6; key.shadow.bias = -0.002;
  scene.add(hemi, key, key.target, moon, moon.target);
  const ground = new T.Mesh(new T.PlaneGeometry(2 * W, 2 * D).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.42 })); ground.position.y = 0.017; ground.receiveShadow = true; ground.visible = !limited; scene.add(ground);
  const dot = glowTexture();
  const blob = new T.Mesh(new T.PlaneGeometry(0.85, 0.85).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: dot, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false })); blob.position.y = 0.019; me.add(blob);
  // Halos round the lamps, dust in the moonlight, glints on places worth a look.
  const halo = (x, y, z, s, o, color = '#ffb45e') => { const p = new T.Sprite(new T.SpriteMaterial({ map: dot, color, blending: T.AdditiveBlending, transparent: true, opacity: o, depthWrite: false })); p.position.set(x, y, z); p.scale.setScalar(s); scene.add(p); return p; };
  for (const [x, y, z, s, o] of [[-2.75, 1.97, -1.3, 1.1, 0.34], [2.75, 1.97, -1.45, 1.1, 0.34], [0.86, 1.97, 2.15, 1.1, 0.34], [-0.86, 1.97, 2.15, 1.1, 0.34], [-2.28, 1.18, -1.9, 1.5, 0.36], [0, 3.0, 0, 1.6, 0.28]]) halo(x, y, z, s, o);
  const N = 70, dust = new T.BufferGeometry(), dp = new Float32Array(N * 3); for (let i = 0; i < N; i++) dp.set([Math.random() * 3 - 1.2, Math.random() * 2.2 + 0.1, Math.random() * 3 - 2], i * 3);
  dust.setAttribute('position', new T.BufferAttribute(dp, 3)); const motes = new T.Points(dust, new T.PointsMaterial({ map: dot, color: '#cfe0ff', size: 0.022, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending })); scene.add(motes);
  const glint = {}; for (const [n, p] of Object.entries(SPOTS)) { const s = halo(p[0], p[1], p[2], 0.2, 0, '#fff0c4'); s.material.depthTest = false; s.renderOrder = 5; glint[n] = s; }
  const doorGlint = halo(DOOR[0], DOOR[1], DOOR[2] - 0.12, 0.5, 0, '#ffd98a');

  const pos = new T.Vector3(0.1, 0, 0.3), vel = new T.Vector2(); let yaw = 0, pitch = 0.3, face = Math.PI, near = '', locked = null, walk = 0, joy = 0, t = 0, dist = 2.2, stepPhase = 0;
  const input = { x: 0, y: 0 }, look = new T.Vector3(), cam = new T.Vector3(0, 1.6, 2), aim = new T.Vector3(), done = new Set(); let doorOpen = false, onStep = () => {};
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
    const test = (n, p, reach) => { const d = Math.hypot(p[0] - pos.x, p[2] - pos.z); if (d > reach) return; axis.fromArray(p).applyMatrix4(camera.matrixWorldInverse); const off = Math.acos(Math.max(-1, Math.min(1, -axis.z / axis.length()))); const s = d * 0.4 + off * 1.8; if (s < score) { score = s; best = n; } };
    for (const [n, p] of Object.entries(SPOTS)) if (!done.has(n)) test(n, p, 1.12); if (doorOpen) test('door', DOOR, 1.0); return best;
  }
  let frames = 0, spent = 0, ratio = Math.min(devicePixelRatio || 1, 2), size = [0, 0];
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; size = [w, h]; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w > h ? 58 : 72; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(canvas); resize();
  function step(dt) {
    t += dt; view.step(dt);
    const L = Math.min(1, Math.hypot(input.x, input.y)), go = locked ? 0 : L, a = Math.atan2(input.x, -input.y), dirx = Math.sin(a) * Math.cos(yaw) - Math.cos(a) * Math.sin(yaw), dirz = -Math.sin(a) * Math.sin(yaw) - Math.cos(a) * Math.cos(yaw);
    const k = 1 - Math.exp(-dt * 11); vel.x += (dirx * go * 2.05 - vel.x) * k; vel.y += (dirz * go * 2.05 - vel.y) * k;
    const old = [pos.x, pos.z];[pos.x, pos.z] = inside(pos.x + vel.x * dt, pos.z + vel.y * dt); const sp = Math.hypot(pos.x - old[0], pos.z - old[1]) / Math.max(dt, 1e-4);
    let want = face; if (locked) want = Math.atan2(locked[0] - pos.x, locked[2] - pos.z); else if (go > 0.08) want = Math.atan2(vel.x, vel.y);
    face += Math.atan2(Math.sin(want - face), Math.cos(want - face)) * (1 - Math.exp(-dt * 12)); me.position.set(pos.x, 0, pos.z); me.rotation.y = face;
    if (go > 0.3 && Math.abs(input.x) > 0.25 && !step.looking) yaw -= input.x * dt * 0.75;
    walk += ((locked ? 0 : Math.min(1, sp / 1.4)) - walk) * (1 - Math.exp(-dt * 12)); joy = Math.max(0, joy - dt); const c = Math.min(1, joy * 3);
    act.Walk.setEffectiveWeight(walk * (1 - c)); act.Celebrate.setEffectiveWeight(c); act.Idle.setEffectiveWeight(Math.max(0, 1 - walk) * (1 - c)); act.Walk.timeScale = 1.25; mixer.update(dt);
    const ph = Math.floor((stepPhase += sp * dt) / 0.5); if (ph !== step.ph) { step.ph = ph; if (walk > 0.4) onStep(); }
    if (locked && !reduced) body.rotation.z = Math.sin(t * 15) * 0.03; else body.rotation.z *= 0.8;
    for (const p of Object.values(part)) { const d = p.want - p.open; if (Math.abs(d) > 1e-3) { p.open += Math.sign(d) * Math.min(Math.abs(d), dt * 2.2); setPart(p); } }
    // Camera
    look.set(pos.x, 0.98, pos.z); const cp = Math.cos(pitch), sideX = Math.cos(yaw) * 0.26, sideZ = -Math.sin(yaw) * 0.26; look.x += sideX; look.z += sideZ;
    const dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp, room_ = clear(look, dx, dy, dz, locked ? 1.6 : 2.25); dist += (room_ - dist) * (room_ < dist ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 4));
    cam.set(look.x + dx * dist, look.y + dy * dist, look.z + dz * dist); camera.position.copy(cam); aim.copy(look).addScaledVector(axis.set(dx, 0, dz), -0.7); aim.y = 1.02 + (dist < 1 ? (1 - dist) * 0.35 : 0) - Math.sin(pitch) * 0.4; camera.lookAt(aim);
    if (!reduced) { camera.rotateZ(Math.sin(t * 0.9) * 0.0065 + Math.sin(t * 2.3) * 0.002); camera.position.y += Math.sin(t * 7.1) * 0.0022; }
    body.visible = camera.position.distanceTo(look) > 0.5; blob.visible = body.visible;
    // Lights follow the passenger so shadows stay sharp and cheap.
    key.position.set(pos.x * 0.55, 3.1, pos.z * 0.55 - 0.15); key.target.position.set(pos.x, 0, pos.z); moon.position.set(-1, 2.4, -3.5); moon.target.position.set(pos.x, 0.6, pos.z);
    const moonlit = Math.max(0, 1 - Math.hypot(pos.x - 0.6, pos.z + 0.2) / 2); moon.intensity = 0.5 + moonlit * 1.6;
    const p = motes.geometry.attributes.position; for (let i = 0; i < N; i++) { let y = p.getY(i) - dt * 0.03; if (y < 0.05) y = 2.3; p.setXYZ(i, p.getX(i) + Math.sin(t * 0.4 + i) * dt * 0.03, y, p.getZ(i)); } p.needsUpdate = true;
    const n = locked ? near : nearest(); if (n !== near) { near = n; onSpot(near); }
    for (const [name, s] of Object.entries(glint)) { const q = SPOTS[name], d = Math.hypot(q[0] - pos.x, q[2] - pos.z), on = !done.has(name) && !locked ? Math.max(0, Math.min(1, (2.2 - d) / 1.0)) : 0, tw = 0.5 + 0.5 * Math.sin(t * 2.6 + q[0] * 5 + q[2] * 3); s.material.opacity += ((name === near ? 0.95 : 0.42 * tw) * on - s.material.opacity) * Math.min(1, dt * 7); s.scale.setScalar(name === near ? 0.27 + 0.05 * Math.sin(t * 6) : 0.13 + 0.05 * tw); }
    doorGlint.material.opacity = doorOpen ? 0.4 + 0.3 * Math.sin(t * 4) : 0;
  }
  let last = 0, raf = 0, stopped = false;
  function loop(now) {
    raf = requestAnimationFrame(loop); const ms = Math.min(100, now - (last || now)); last = now; step(ms / 1000); renderer.render(scene, camera);
    if (ms > 0) { frames++; spent += ms; } if (spent > 1200) { const avg = spent / frames, top = Math.min(devicePixelRatio || 1, 2); api.fps = Math.round(1000 / avg); let r = ratio; if (avg > 21) r = Math.max(0.75, ratio * 0.86); else if (avg < 17.5 && ratio < top) r = Math.min(top, ratio * 1.06); if (Math.abs(r - ratio) > 0.02) { ratio = r; resize(); } frames = spent = 0; }
  }
  const api = {
    fps: 0, input, parts: Object.keys(part), info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio, near, pos: [pos.x, pos.z], yaw }),
    turn(dx, dy) { yaw -= dx; pitch = Math.max(-0.38, Math.min(0.75, pitch + dy)); }, set looking(v) { step.looking = v; }, set onStep(f) { onStep = f; },
    open(n, v = 1) { if (part[n]) part[n].want = v; }, tried(n) { done.add(n); }, lock(n) { locked = n ? (n === 'door' ? DOOR : SPOTS[n]) : null; }, cheer() { joy = 1.7; }, door(v) { doorOpen = v; },
    reset() { done.clear(); doorOpen = false; locked = null; for (const p of Object.values(part)) p.want = 0; pos.set(0.1, 0, 0.3); yaw = 0; pitch = 0.3; face = Math.PI; },
    place(x, z, y, p = pitch, f = face) { [pos.x, pos.z] = inside(x, z); yaw = y; pitch = p; face = f; dist = 2.2; vel.set(0, 0); }, step, render: () => renderer.render(scene, camera), renderer, scene, camera,
    start() { if (!raf) raf = requestAnimationFrame(loop); }, stop() { cancelAnimationFrame(raf); raf = 0; last = 0; },
  };
  document.addEventListener('visibilitychange', () => document.hidden ? api.stop() : api.start());
  return api;
}
