// One small WebGL surface for the whole table. Copy finished poses to the
// seats so CSS camera movement and card reveals don't require layout reads.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { studio, character, seatFrame } from './studio.js';

const size = 160;
// Both clips loop exactly. Sample at 30 fps, two refreshes on a 60 Hz display.
const danceMs = 1600, idleMs = 2400, columns = 8, poseMs = 1000 / 30;
const ease = t => {
  t = Math.min(1, t);
  return t * t * (3 - 2 * t);
};
let table, surface, view, timer;
const actors = new Map();
const calmMode = () => document.body.matches('.calm,.autocalm') ||
  document.documentElement.classList.contains('lt-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

function dispose(actor) {
  actor.dance?.cancel();
  actor.model?.mixer.stopAllAction();
  actor.model?.scene.traverse(node => {
    node.geometry?.dispose();
    node.material?.map?.dispose();
    node.material?.dispose();
  });
}

// Resolve the lower lids once in mesh space. Most rigs share an iris mesh,
// the fox blinks each eye separately and masked heroes use luminous inlays.
function lowerLids(head, id) {
  if (!head) return [];
  const lid = {spadeking:-.025, chronarch:-.046, oni:-.029, lotus:-.058}[id];
  if (lid || head.getObjectByName('eyeL') && head.getObjectByName('eyeR')) return ['eyeR', 'eyeL'].map(name => ({
    node: head.getObjectByName(name), point: new T.Vector3(0, lid ?? -.061, .033),
  }));
  const material = {
    robot: 'RobotCyanLED', samurai: 'Finish_ffec8f', thundertiger: 'TTigerEyeRim',
    shadowphoenix: 'SPxCrimsonEye', reaper: 'ReaperEyeCore',
    phoenix: 'PhoenixEyeGlow', goldlion: 'GLionEyeGlow', moonwolf: 'MoonWolfEyeGlow', seraph: 'MoonWolfEyeGlow',
  }[id];
  let eyes;
  head.traverse(node => {
    if (node.isMesh && (material ? node.material.name === material : node.material.name.endsWith('Eye'))) eyes = node;
  });
  if (!eyes) return [];
  const vertices = eyes.geometry.attributes.position;
  const boxes = [new T.Box3(), new T.Box3()], v = new T.Vector3();
  for (let i = 0; i < vertices.count; i++) {
    v.fromBufferAttribute(vertices, i);
    if (id === 'robot' && v.z < .22) continue; // LEDs also wrap around the ears
    boxes[+(v.x > 0)].expandByPoint(v);
  }
  return boxes.map(box => {
    const point = box.getCenter(new T.Vector3());
    point.y = T.MathUtils.lerp(box.min.y, box.max.y, .23);
    point.z = T.MathUtils.lerp(point.z, box.max.z, .65);
    return { node: eyes, point };
  });
}

async function load(actor) {
  try {
    const model = await character(actor.id, actor.acc);
    actor.model = model;
    if (actors.get(actor.key) !== actor) return dispose(actor);
    const frame = seatFrame(model);
    actor.center = frame.center;
    actor.span = frame.span;
    if (frame.scale > 1) {
      actor.canvas.style.scale = String(frame.scale);
      actor.canvas.style.transformOrigin = 'center';
    }
    actor.root = new T.Group();
    actor.root.add(model.scene);
    actor.joints = ['Head', 'Arm_L', 'Arm_R'].map(name => model.scene.getObjectByName(name));
    actor.lids = lowerLids(actor.joints[0], actor.id);
    actor.canvas.tearOrigins = actor.lids.map(() => new T.Vector3());
    if (actor.arriving && !calmMode()) {
      actor.entry = performance.now();
      actor.slot.animate([{transform:'translateX(110%)',opacity:0},{opacity:1,offset:.26},{transform:'translateX(0)',opacity:1}],
        {duration:850,easing:'ease-out'});
    }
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
  const armed = ['samurai', 'reaper', 'wizard'].includes(actor.id);
  if (mood === 'charge' || mood === 'cast') {
    // Carry the raised pose through release, then ease out of the thrust.
    const casting = mood === 'cast';
    const lift = casting ? 1 - ease(age / .12) : ease(age / .38);
    const push = casting ? (1 - lift) * (1 - ease(age / .68)) : 0;
    const spread = .26 + 1.88 * lift + .38 * push + .09 * wave * lift;
    left.rotation.set(-.64 * lift - 1.62 * push, 0, spread);
    if (!armed) right.rotation.set(left.rotation.x, 0, -spread);
    head.rotation.x = -.23 * lift + .12 * push;
    actor.root.rotation.x = .19 * push;
  } else if (mood === 'fear' || mood === 'hurt') {
    const hit = mood === 'hurt';
    const brace = hit ? 1 : ease(age / .21);
    const recoil = hit ? Math.exp(-5 * age) : 0;
    left.rotation.set(-1.96 * brace, .28, -.18);
    if (!armed) right.rotation.set(-1.96 * brace, -.28, .18);
    head.rotation.set(hit ? .32 - .58 * recoil : -.13 * brace, .12 * wave, .07 * wave);
    actor.root.scale.y = 1 - (hit ? .12 : .07) * brace;
  }
}

// Keep the cached frames tied to the same camera, tilt and equipment.
// One sheet per seat. Cap a full table at 12 × 2.53 MiB for idle poses.
function loopFrame(actor, mood, now) {
  const dancing = mood === 'winner';
  const duration = dancing ? danceMs : idleMs;
  const frames = Math.round(duration / poseMs);
  const type = dancing ? 'winner' : mood === 'lost' ? 'lost' : 'idle';
  if (!actor.loop || actor.loop.type !== type) {
    const sheet = document.createElement('canvas');
    const cell = dancing ? size : 96;
    sheet.width = columns * cell;
    sheet.height = frames / columns * cell;
    actor.loop = { type, cell, ctx: sheet.getContext('2d'), poses: [] };
  }
  const { cell, ctx, poses } = actor.loop;
  const elapsed = dancing ? now - actor.since : now + actor.phase * 1000;
  const index = Math.floor((elapsed % duration) * frames / duration);
  return { index, time: index * duration / frames / 1000, ctx, poses, cell,
    x: index % columns * cell, y: Math.floor(index / columns) * cell };
}

function showPose(actor, { ctx, x, y, cell, poses, index }) {
  actor.ctx.clearRect(0, 0, size, size);
  actor.ctx.drawImage(ctx.canvas, x, y, cell, cell, 0, 0, size, size);
  actor.canvas.tearOrigins.forEach((origin, i) => origin.copy(poses[index][i]));
}

function paint(actor, now, still, mood, frame) {
  const { slot, model, root, center, span } = actor;
  const changed = mood !== actor.mood;
  const dancing = !still && mood === 'winner';
  if (dancing && !actor.dance) {
    // The embedded salute keeps both feet planted. Pulse the podium light
    // on the same clock, including when a frame comes from the cache.
    actor.dance = actor.canvas.animate([
      { filter: 'drop-shadow(0 0 4px #ffd75544)' },
      { filter: 'drop-shadow(0 0 11px #ffcf59aa)', offset: .38 },
      { filter: 'drop-shadow(0 0 4px #ffd75544)' },
    ], { duration: danceMs, easing: 'ease-in-out', iterations: Infinity });
  } else if (!dancing && actor.dance) {
    actor.dance.cancel();
    actor.dance = null;
    actor.loop = null;
  }
  if (changed) {
    actor.mood = slot.dataset.pose = mood;
    actor.since = now;
  }
  const age = (now - actor.since) / 1000;
  if (frame?.poses[frame.index]) return showPose(actor, frame);
  const cheering = dancing || (mood === 'safe' && age < danceMs / 1000);
  const name = mood === 'arrive' ? 'Walk' : !still && cheering ? 'Celebrate' : 'Idle';
  if (actor.clip !== name) {
    model.mixer.stopAllAction();
    model.mixer.clipAction(model.animations.find(c => c.name === name)).play();
    actor.clip = name;
  }
  const time = frame ? frame.time : name === 'Idle' ? now / 1000 + actor.phase : age;
  if (actor.gesturing) {
    actor.neutral.forEach((q,i)=>actor.joints[i].quaternion.copy(q));
    actor.gesturing=false;
  }
  model.mixer.setTime(still ? 0 : time);
  const turn = (frame ? time : now / 1000 + actor.phase) * 2 * Math.PI / (idleMs / 1000);
  root.rotation.y = +slot.dataset.yaw + (still || dancing ? 0 : .065 * Math.sin(turn));
  root.rotation.x = mood === 'lost' ? .22 : 0;
  root.rotation.z = 0;
  root.scale.y = 1;
  if (!still && !cheering) gesture(actor, mood, age);
  if (mood==='arrive') root.rotation.y = -1.25*(1-ease(age/.8));
  if (mood==='greet' && actor.joints.every(Boolean)) {
    const [head,left,right]=actor.joints;
    actor.neutral ??= actor.joints.map(()=>new T.Quaternion());
    actor.neutral.forEach((q,i)=>q.copy(actor.joints[i].quaternion));
    actor.gesturing=true;
    const lift=Math.sin(Math.PI*Math.min(1,actor.greeting/1.6))**2;
    const stretch=actor.phase%3>1.7;
    head.rotateY(lift*(stretch?-.44:.46));
    head.rotateX(-.19*lift);
    left.rotateZ(lift*(1.97+.32*Math.sin(age*15)));
    if (stretch) right.rotateZ(-1.96*lift);
  }
  view.frame(center.x, center.y, span, .13);
  view.scene.add(root);
  try { view.draw(); } finally { view.scene.remove(root); }

  // Use the exact pose copied to the seat, including blinks and camera yaw.
  if (!dancing) actor.lids.forEach(({ node, point }, i) => {
    const origin = actor.canvas.tearOrigins[i];
    origin.copy(point).applyMatrix4(node.matrixWorld).project(view.camera);
    origin.set(origin.x / 2, -(1 + origin.y) / 2, 0);
  });
  if (frame) {
    const { ctx, x, y, cell, poses, index } = frame;
    ctx.drawImage(surface, x, y, cell, cell);
    poses[index] = actor.canvas.tearOrigins.map(origin => origin.clone());
    showPose(actor, frame);
  } else {
    actor.ctx.clearRect(0, 0, size, size);
    actor.ctx.drawImage(surface, 0, 0);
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
  const still = calmMode();
  const fx = document.querySelector('.atkfx');
  const due = [], ready = [];
  const hall = table.classList.contains('hallwrap');
  for (const actor of actors.values()) {
    if (!actor.root) continue;
    const seat = actor.seat;
    const role = !still && fx?.battleRoles?.get(seat.dataset.pid);
    let lobbyPose;
    if (actor.lobby && !still) {
      actor.greeting=(now/1000+actor.phase)%20;
      if (now-actor.entry<850) lobbyPose='arrive';
      else if (actor.greeting<1.6) lobbyPose='greet';
    }
    const mood = lobbyPose || role || (seat.matches('.pd1,.hrow.top,[data-pose-winner]') ? 'winner' :
      seat.matches('.lose') ? 'lost' : seat.matches('.safe') ? 'safe' : 'idle');
    const changed = actor.dirty || actor.mood !== mood || actor.still !== still;
    if (!changed && (still || (fx && !role))) continue;
    if (!changed && hall && !role && mood !== 'winner') continue;
    // Once the pose settles, the attack layer handles breathing and tremors.
    if (!changed && role && now - actor.since > 780 && actor.last - actor.since > 650) continue;
    const cheering = mood === 'safe' && (changed || now - actor.since < danceMs);
    // A changed pose needs a live first frame. A yaw change invalidates
    // every cached view, not just the frame currently on screen.
    if (actor.dirty) actor.loop = null;
    const frame = !changed && !lobbyPose && !role && !cheering ? loopFrame(actor, mood, now) : null;
    if (frame && frame.index === actor.lastFrame) continue;
    if (!frame && !changed && now - actor.last < 15) continue;
    const job = { actor, mood, frame, priority: changed ? Infinity : (now - actor.last) * (role ? 4 : cheering ? 2 : 1) };
    if (frame?.poses[frame.index]) ready.push(job);
    else due.push(job);
  }
  // Never hold a ready frame behind a costly GPU readback. Live reactions
  // get first use of the remaining drawing budget.
  due.sort((a, b) => b.priority - a.priority);
  const jobs = ready.concat(due);
  for (let i = 0; i < jobs.length; i++) {
    if (i > ready.length && performance.now() - now >= 5) break;
    const { actor, mood, frame } = jobs[i];
    try {
      paint(actor, now, still, mood, frame);
      actor.lastFrame = frame?.index;
      actor.last = now;
      actor.still = still;
    } catch { actor.slot.classList.remove('standing'); actor.root = null; }
  }
  timer = still && !due.length ? setTimeout(tick, 180) : requestAnimationFrame(tick);
}

export function mount(arena) {
  if (!arena.isConnected) return;
  if (!view) {
    surface = document.createElement('canvas');
    view = studio(surface, size, 1.32);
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
  const lobby=arena.matches('.compact-room .roster-panel');
  const joining=lobby && actors.size>0;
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
      actor = { id, acc, key, lobby, arriving:joining, canvas, ctx: canvas.getContext('2d'), phase: used.size * 1.7 };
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
