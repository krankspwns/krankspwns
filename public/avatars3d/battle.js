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
    actor.dirty = true;
  } catch {
    // Keep the equipped portrait if the model or its accessory is unavailable.
    dispose(actor);
    actor.root = null;
  }
}

function paint(actor, now, still) {
  const { slot, model, root, center, span } = actor;
  const tile = slot.closest('.tile');
  const mood = tile.classList.contains('lose') ? 'lost' : tile.classList.contains('safe') ? 'safe' : 'idle';
  const changed = mood !== actor.mood;
  if (!changed && !actor.dirty && still) return false;
  if (changed) {
    actor.mood = mood;
    actor.since = now;
  }
  const age = (now - actor.since) / 1000;
  const name = !still && mood === 'safe' && age < 1.1 ? 'Celebrate' : 'Idle';
  if (actor.clip !== name) {
    model.mixer.stopAllAction();
    model.mixer.clipAction(model.animations.find(c => c.name === name)).play();
    actor.clip = name;
  }
  model.mixer.setTime(still ? 0 : name === 'Idle' ? now / 1000 + actor.phase : age);
  root.rotation.y = +slot.dataset.yaw + (still ? 0 : .09 * Math.sin(now * .0016 + actor.phase));
  root.rotation.x = mood === 'lost' ? .22 : 0;
  const extra = name === 'Celebrate' ? .2 : 0;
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
  const still = document.body.matches('.calm,.autocalm') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches || !!document.querySelector('.atkfx');
  const list = [...actors.values()];
  let painted = false;
  // Stagger model draws. Hold the last pose while the attack canvas is busy.
  for (let i = 0; i < list.length; i++) {
    const actor = list[cursor++ % list.length];
    if (!actor.root || (!actor.dirty && !still && now - actor.last < 80)) continue;
    try { painted = paint(actor, now, still); }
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
    const key = JSON.stringify([slot.closest('.tile').dataset.pid, id, acc]);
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
    actor.slot = slot;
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
