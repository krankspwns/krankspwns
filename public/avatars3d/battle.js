// One small WebGL surface for the whole table. Copy finished poses to the
// seats so CSS camera movement and card reveals don't require layout reads.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { studio, character } from './studio.js';

const size = 160;
let table, surface, view, timer, cursor = 0;
const actors = new Map();

function dispose(actor) {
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
    actor.joints = ['Head', 'Arm_L', 'Arm_R'].map(name => model.scene.getObjectByName(name));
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
  if (mood === 'charge') {
    const lift = Math.min(1, age * 3);
    left.rotation.set(-.64, 0, (.48 + 1.66 * lift) + .1 * wave);
    right.rotation.set(-.64, 0, -(.48 + 1.66 * lift) - .1 * wave);
    head.rotation.x = -.23 * lift;
  } else if (mood === 'cast') {
    const push = Math.max(0, 1 - age * 1.8);
    left.rotation.set(-1.5 * push, 0, .65 * push);
    right.rotation.set(-1.5 * push, 0, -.65 * push);
    actor.root.rotation.x = .23 * push;
  } else if (mood === 'fear' || mood === 'hurt') {
    const hit = mood === 'hurt';
    left.rotation.set(-1.96, .28, -.18);
    right.rotation.set(-1.96, -.28, .18);
    head.rotation.set(hit ? .28 : -.13, .16 * wave, .09 * wave);
    actor.root.scale.y = hit ? .84 : .92 + .025 * wave;
    actor.root.rotation.z = Math.sin(age * 24) * (hit ? .055 : .032);
  }
}

function paint(actor, now, still, role) {
  const { slot, model, root, center, span } = actor;
  const seat = actor.seat;
  const mood = role || (seat.matches('.pd1,.hrow.top') ? 'winner' :
    seat.matches('.lose') ? 'lost' : seat.matches('.safe') ? 'safe' : 'idle');
  const changed = mood !== actor.mood;
  if (!changed && !actor.dirty && still) return false;
  if (changed) {
    actor.mood = slot.dataset.pose = mood;
    actor.since = now;
  }
  const age = (now - actor.since) / 1000;
  const cheering = mood === 'winner' ? age % 5 < 1.4 : mood === 'safe' && age < 1.1;
  const name = !still && cheering ? 'Celebrate' : 'Idle';
  if (actor.clip !== name) {
    model.mixer.stopAllAction();
    model.mixer.clipAction(model.animations.find(c => c.name === name)).play();
    actor.clip = name;
  }
  model.mixer.setTime(still ? 0 : name === 'Idle' ? now / 1000 + actor.phase : age % 5);
  root.rotation.y = +slot.dataset.yaw + (still ? 0 : .09 * Math.sin(now * .0016 + actor.phase));
  root.rotation.x = mood === 'lost' ? .22 : 0;
  root.rotation.z = 0;
  root.scale.y = 1;
  if (role) gesture(actor, role, age);
  const extra = mood === 'winner' || name === 'Celebrate' ? .2 : 0;
  view.frame(center.x, center.y + extra * .5, span + extra, .13);
  view.scene.add(root);
  try { view.draw(); } finally { view.scene.remove(root); }
  actor.ctx.clearRect(0, 0, size, size);
  actor.ctx.drawImage(surface, 0, 0);
  actor.dirty = false;
  slot.classList.add('standing');
  return true;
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
  const list = [...actors.values()];
  let painted = false;
  // Only participants animate while the attack canvas is busy.
  for (let i = 0; i < list.length; i++) {
    const actor = list[cursor++ % list.length];
    const role = !still && fx?.battleRoles?.get(actor.seat.dataset.pid);
    const hold = still || (!!fx && !role);
    if (!actor.root || (!actor.dirty && !hold && now - actor.last < (role ? 45 : 80))) continue;
    try { painted = paint(actor, now, hold, role); }
    catch { actor.slot.classList.remove('standing'); actor.root = null; }
    if (painted) { actor.last = now; break; }
  }
  timer = setTimeout(tick, still && !painted ? 180 : Math.max(16, (performance.now() - now) * 2));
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
