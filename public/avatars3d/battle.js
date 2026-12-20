// One small WebGL surface for the whole table. Copy finished poses to the
// seats so CSS camera movement and card reveals don't require layout reads.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { studio, character } from './studio.js';

const size = 160;
const danceMs = 1200, columns = 6, frames = columns * columns;
const ease = t => {
  t = Math.min(1, t);
  return t * t * (3 - 2 * t);
};
let table, surface, view, timer;
const actors = new Map();

function dispose(actor) {
  actor.dance?.cancel();
  actor.model?.mixer.stopAllAction();
  actor.model?.scene.traverse(node => {
    node.geometry?.dispose();
    node.material?.map?.dispose();
    node.material?.dispose();
  });
}

async function load(actor) {
  try {
    const model = await character(actor.id, actor.acc);
    actor.model = model;
    if (actors.get(actor.key) !== actor) return dispose(actor);
    const box = new T.Box3().setFromObject(model.scene, true);
    const extent = box.getSize(new T.Vector3());
    actor.center = box.getCenter(new T.Vector3());
    actor.span = Math.max(extent.x, extent.y) * 1.12;
    actor.root = new T.Group();
    actor.root.add(model.scene);
    actor.joints = ['Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'].map(name => model.scene.getObjectByName(name));
    actor.dirty = true;
  } catch {
    // Keep the equipped portrait if the model or its accessory is unavailable.
    dispose(actor);
    actor.root = null;
  }
}

// Layer the battle gestures over the rig's idle breathing and tail animation.
// The mixer restores the keyed local rotations before each pose.
function gesture(actor, mood, age) {
  const [head, left, right] = actor.joints;
  if (!head || !left || !right) return;
  const wave = Math.sin(age * 11);
  if (mood === 'winner') {
    // Alternate a high wave and an opposite-foot kick on each hop.
    const beat = age * Math.PI * 2000 / danceMs;
    const side = Math.sin(beat), swing = Math.sin(beat - .32);
    left.rotation.set(-.55, 0, 1.54 + .96 * side);
    right.rotation.set(-.55, 0, -1.54 + .96 * side);
    head.rotation.set(-.1 + .07 * Math.cos(2 * beat), .22 * swing, -.12 * swing);
    actor.root.rotation.y += .29 * side;
    const [, , , legL, legR] = actor.joints;
    if (legL && legR) {
      legL.rotation.x = -.8 * Math.max(0, -side);
      legR.rotation.x = -.8 * Math.max(0, side);
    }
  } else if (mood === 'charge' || mood === 'cast') {
    // Carry the raised pose through release, then ease out of the thrust.
    const casting = mood === 'cast';
    const lift = casting ? 1 - ease(age / .12) : ease(age / .38);
    const push = casting ? (1 - lift) * (1 - ease(age / .68)) : 0;
    const spread = .26 + 1.88 * lift + .38 * push + .09 * wave * lift;
    left.rotation.set(-.64 * lift - 1.62 * push, 0, spread);
    right.rotation.set(left.rotation.x, 0, -spread);
    head.rotation.x = -.23 * lift + .12 * push;
    actor.root.rotation.x = .19 * push;
  } else if (mood === 'fear' || mood === 'hurt') {
    const hit = mood === 'hurt';
    const brace = hit ? 1 : ease(age / .21);
    const recoil = hit ? Math.exp(-5 * age) : 0;
    left.rotation.set(-1.96 * brace, .28, -.18);
    right.rotation.set(-1.96 * brace, -.28, .18);
    head.rotation.set(hit ? .32 - .58 * recoil : -.13 * brace, .12 * wave, .07 * wave);
    actor.root.scale.y = 1 - (hit ? .12 : .07) * brace;
  }
}

function paint(actor, now, still, mood) {
  const { slot, model, root, center, span } = actor;
  const changed = mood !== actor.mood;
  const dancing = !still && mood === 'winner';
  if (dancing && !actor.dance) {
    // Keep the footwork on the compositor even between expensive rig updates.
    actor.dance = actor.canvas.animate([
      'scale(1.045,.94)', 'translate(4%,-8%) rotate(5deg)', 'scale(1.045,.94)',
      'translate(-4%,-8%) rotate(-5deg)', 'scale(1.045,.94)',
    ].map(transform => ({ transform, easing: 'ease-in-out' })), { duration: danceMs, iterations: Infinity });
  } else if (!dancing && actor.dance) {
    actor.dance.cancel();
    actor.dance = null;
    actor.sheet = null;
    for (const leg of actor.joints.slice(3)) if (leg) leg.rotation.x = 0;
  }
  if (changed) {
    actor.mood = slot.dataset.pose = mood;
    actor.since = now;
  }
  const age = (now - actor.since) / 1000;
  // Build a bounded loop lazily, with the actual model and equipment. One
  // texture per winner, no WebGL readbacks once the cycle has played through.
  let frame, x, y;
  if (dancing) {
    if (!actor.sheet) {
      const sheet = document.createElement('canvas');
      sheet.width = sheet.height = columns * size;
      actor.sheet = sheet.getContext('2d');
      actor.cached = new Set();
    }
    frame = Math.floor(actor.dance.currentTime * frames / danceMs) % frames;
    x = frame % columns * size;
    y = Math.floor(frame / columns) * size;
    if (actor.cached.has(frame) && !actor.dirty) {
      actor.ctx.clearRect(0, 0, size, size);
      actor.ctx.drawImage(actor.sheet.canvas, x, y, size, size, 0, 0, size, size);
      return;
    }
  }
  const cheering = mood === 'safe' && age < 1.1;
  const name = !still && cheering ? 'Celebrate' : 'Idle';
  if (actor.clip !== name) {
    model.mixer.stopAllAction();
    model.mixer.clipAction(model.animations.find(c => c.name === name)).play();
    actor.clip = name;
  }
  const danceTime = (frame || 0) * danceMs / frames / 1000;
  model.mixer.setTime(still ? 0 : dancing ? danceTime * 2 : name === 'Idle' ? now / 1000 + actor.phase : age % 5);
  root.rotation.y = +slot.dataset.yaw + (still || dancing ? 0 : .09 * Math.sin(now * .0016 + actor.phase));
  root.rotation.x = mood === 'lost' ? .22 : 0;
  root.rotation.z = 0;
  root.scale.y = 1;
  if (!still) gesture(actor, mood, dancing ? danceTime : age);
  const extra = mood === 'winner' || name === 'Celebrate' ? .2 : 0;
  view.frame(center.x, center.y + extra * .5, span + extra, .13);
  view.scene.add(root);
  try { view.draw(); } finally { view.scene.remove(root); }
  actor.ctx.clearRect(0, 0, size, size);
  actor.ctx.drawImage(surface, 0, 0);
  if (dancing) {
    actor.sheet.clearRect(x, y, size, size);
    actor.sheet.drawImage(actor.canvas, x, y);
    actor.cached.add(frame);
  }
  actor.dirty = false;
  slot.classList.add('standing');
}

function tick() {
  timer = 0;
  if (!table.isConnected) {
    for (const actor of actors.values()) dispose(actor);
    actors.clear();
    view.dispose();
    table = surface = view = null;
    return;
  }
  if (document.hidden || view.lost) { timer = setTimeout(tick, 200); return; }
  const now = performance.now();
  const still = document.body.matches('.calm,.autocalm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fx = document.querySelector('.atkfx');
  const due = [];
  const hall = table.classList.contains('hallwrap');
  for (const actor of actors.values()) {
    if (!actor.root) continue;
    const seat = actor.seat;
    const role = !still && fx?.battleRoles?.get(seat.dataset.pid);
    const mood = role || (seat.matches('.pd1,.hrow.top') ? 'winner' :
      seat.matches('.lose') ? 'lost' : seat.matches('.safe') ? 'safe' : 'idle');
    const changed = actor.dirty || actor.mood !== mood || actor.still !== still;
    if (!changed && (still || (fx && !role))) continue;
    if (!changed && hall && !role && mood !== 'winner') continue;
    if (!changed && actor.dance && !actor.dance.pending &&
        Math.floor(actor.dance.currentTime * frames / danceMs) === actor.lastFrame) continue;
    // Once the pose settles, the attack layer handles breathing and tremors.
    if (!changed && role && now - actor.since > 780 && actor.last - actor.since > 650) continue;
    // Schedule by missed frames so a large table can't starve the dancers.
    const active = role || mood === 'winner' || (mood === 'safe' && now - actor.since < 1200);
    const priority = changed ? Infinity : (now - actor.last) / (active ? 15 : 160);
    if (priority >= 1) due.push({ actor, mood, priority });
  }
  due.sort((a, b) => b.priority - a.priority);
  for (const { actor, mood } of due) {
    try {
      paint(actor, now, still, mood);
      if (actor.dance) actor.lastFrame = Math.floor(actor.dance.currentTime * frames / danceMs);
      actor.last = now;
      actor.still = still;
    } catch { actor.slot.classList.remove('standing'); actor.root = null; }
    // Leave headroom for the attack canvas and touch input.
    if (performance.now() - now >= 5) break;
  }
  timer = still && !due.length ? setTimeout(tick, 180) : requestAnimationFrame(tick);
}

export function mount(arena) {
  if (!arena.isConnected) return;
  if (!view) {
    surface = document.createElement('canvas');
    view = studio(surface, size);
    surface.addEventListener('webglcontextlost', event => {
      if (surface !== event.target) return;
      for (const actor of actors.values()) actor.slot.classList.remove('standing');
      view.lost = true;
    });
    surface.addEventListener('webglcontextrestored', event => {
      if (surface !== event.target) return;
      view.lost = false;
      for (const actor of actors.values()) actor.dirty = true;
    });
  }
  table = arena;
  const used = new Set();
  for (const slot of arena.querySelectorAll('.arfigure')) {
    const id = slot.dataset.model, acc = slot.dataset.acc;
    const seat = slot.closest('[data-pid]');
    const key = JSON.stringify([seat.dataset.pid, id, acc]);
    used.add(key);
    let actor = actors.get(key);
    if (!actor) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      actor = { id, acc, key, canvas, ctx: canvas.getContext('2d'), phase: used.size * 1.7 };
      actors.set(key, actor);
      load(actor);
    }
    if (actor.slot?.dataset.yaw !== slot.dataset.yaw) actor.dirty = true;
    actor.seat = seat;
    actor.slot = slot;
    if (actor.mood) slot.dataset.pose = actor.mood;
    slot.append(actor.canvas);
    if (actor.root && actor.last && !view.lost) slot.classList.add('standing');
  }
  for (const [key, actor] of actors) {
    if (!used.has(key)) { dispose(actor); actors.delete(key); }
  }
  // The local hand grows from one to three cards. Fit its figure between
  // the fan and the control dock without moving either hit target.
  const local = arena.querySelector('.arhfoot .arfigure');
  if (local) {
    const right = local.getBoundingClientRect().right;
    const fan = arena.querySelector('.arhand .tcards').getBoundingClientRect();
    const dock = arena.querySelector('.ardock');
    const limit = dock ? dock.getBoundingClientRect().right + 2 : arena.getBoundingClientRect().left + 12;
    const shift = Math.max(0, right - fan.left + 5);
    const width = Math.min(82, Math.max(arena.classList.contains('land') ? 34 : 56, right - shift - limit));
    local.style.setProperty('--figure-size', width + 'px');
    local.style.setProperty('--figure-shift', Math.min(shift, right - width - limit) + 'px');
  }
  for (const badge of arena.querySelectorAll('.arfigure > .bd')) {
    badge.parentElement.style.setProperty('--base-ring', getComputedStyle(badge).getPropertyValue('--bdg'));
  }
  if (!timer) tick();
}
