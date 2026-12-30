import { fit } from './outfits.js';
// Shared by the lazy preview and the offline portrait baker.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { dressSculpt } from './fabric.js';
import { loadGLB } from './glb-loader.js';
import { gaits, walker } from './gait.js';
import { moves } from './moves.js';

// Measure once in the rest pose. Hats and wings must never shrink a player.
export function standAt(model, height, floor = 0) {
  const {scene, standingBounds:box} = model;
  const scale = height / (box.max.y - box.min.y);
  scene.scale.setScalar(scale);
  scene.position.y = floor - box.min.y * scale;
}

export function seatFrame(model) {
  const box = model.standingBounds;
  const center = box.getCenter(new T.Vector3());
  const base = (box.max.y - box.min.y) * 1.12;
  // Extend the drawing surface around the same center for tall headgear.
  const gear = model.gearBounds;
  const span = gear ? Math.max(base, 2.08 * Math.max(
    gear.max.y-center.y, center.y-gear.min.y, gear.max.x-center.x, center.x-gear.min.x
  )) : base;
  return {center, span, scale:span/base};
}

// Soft boxes in a dim room, so metal and polished leather have something to reflect.
function reflections(renderer) {
  const room = new T.Scene(), made = [];
  const panel = (color, power, w, h, x, y, z) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); made.push(m);
  };
  room.background = new T.Color(0x4a4668);
  panel(0xfff0dc, 9, 5, 3, -4, 5, 4); panel(0xbcd8ff, 5, 2, 6, 6, 1, 3);
  panel(0xffd9a0, 6, 5, 2, 2, 4, -6); panel(0x3a2c40, 1, 14, 14, 0, -4, 0);
  const pmrem = new T.PMREMGenerator(renderer), target = pmrem.fromScene(room, .03);
  pmrem.dispose();
  for (const m of made) { m.geometry.dispose(); m.material.dispose(); }
  return target;
}

export function studio(canvas, size, fill = 1.03) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(size, size, false);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  scene.add(new T.HemisphereLight(0xfff4ff, 0xffd1e5, 1.16));
  function light(color, strength, x, y, z) {
    const l = new T.DirectionalLight(color, strength);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(0xffe6ce, 2.04, -4, 7, 4);
  light(0x96cbff, fill, 3, 1, 3);
  light(0xffe4ab, 3.4, 2, 4, -3);
  light(0x94bcff, 2.6, -4, 2, -3);
  const mirror = reflections(renderer);
  scene.environment = mirror.texture;
  scene.environmentIntensity = .42;
  function frame(x, y, span, pitch = 0.08) {
    const r = span / 2;
    Object.assign(camera, { left: -r, right: r, top: r, bottom: -r });
    camera.position.set(x, y + pitch * 8, 8);
    camera.lookAt(x, y, 0);
    camera.updateProjectionMatrix();
  }
  function dispose() {
    mirror.dispose();
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { scene, camera, frame, dispose, resize: (w,h) => renderer.setSize(w,h,false), draw: () => renderer.render(scene, camera) };
}

let catalog;
async function equipment(acc) {
  catalog ??= fetch('/models/avatars/manifest.json').then(r => r.json()).then(m => m.accessories)
    .catch(error => { catalog = null; throw error; });
  const info = (await catalog).find(a => a.id === acc);
  if (info) return { info, extra: await loadGLB(T, info.file) };
}

export async function character(id, acc = '') {
  const [g, gear] = await Promise.all([
    loadGLB(T, '/models/avatars/' + id + '.glb'),
    acc ? equipment(acc) : null,
  ]);
  g.animations = moves(id, g.scene, gaits(id, g.scene, g.animations));
  dressSculpt(id, g.primitives);
  const toggleOutfit = fit(g.scene,id,g.primitives);
  // Measure Ghost from hem to dome, excluding the orbiting stars. Scale the
  // rig under the scene so standAt and the animation clips retain their pivots.
  const dome = id==='ghost' && g.scene.getObjectByName('GhostBody');
  if(dome){
    g.scene.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(dome,true);
    const rig=new T.Group();
    rig.add(...g.scene.children);
    rig.scale.setScalar(1.215/(bounds.max.y-bounds.min.y));
    rig.position.y=-bounds.min.y*rig.scale.y;
    g.scene.add(rig);
    g.scene.updateMatrixWorld(true);
  }
  // A character's own tall hat counts as gear, so it never shrinks them beside other players.
  const own = g.scene.getObjectByName('Headpiece');
  let gearBounds = (own || dome) && new T.Box3().setFromObject(g.scene, true);
  const hatPeg = own?.parent;
  own?.removeFromParent();
  const standingBounds = new T.Box3().setFromObject(dome || g.scene, true);
  if (own) hatPeg.add(own);
  if (gear) {
    const { info, extra } = gear;
    fitAccessory(g, id, info, extra);
    extra.scene.updateWorldMatrix(true, false);
    const worn = new T.Box3().setFromObject(extra.scene, true);
    gearBounds = (own?.visible || dome) ? gearBounds.union(worn) : worn;
  }
  const mixer = new T.AnimationMixer(g.scene);
  return { ...g, mixer, standingBounds, gearBounds, toggleOutfit, walk: walker(g.scene, mixer, g.animations) };
}

// Remade in Blender with tools/avatars3d/blender/sculpt.py; they share one head shape.
const SCULPTED = new Set(['panda','cat','fox','dog','rabbit','bear','frog','lion','pig','koala','owl','tiger','penguin','monkey','elephant','mouse','chicken','cow','dino','unicorn']);

const ROYAL = new Set(['suncrest','aureole','tidehorns','firewing','icecrown','laurel']);

// The Enchanted set shares a smaller head under a full head of hair.
const ENCHANTED = new Set(['princess','fairy','witch','popstar','mermaid','moongoddess']);
const HAIR = { top: [0, -.115, .0, .95], halo: [0, -.105, 0], horns: [0, -.085, .02], flower: [.035, -.125, .06, .95],
  shades: [0, -.100, -.022, 1.06], mustache: [0, -.046, .040, .85], headphones: [0, -.115, .01, .98, 1.12] };

// Characters whose heads differ from the shared shape: [x, y, z, scale, scaleY].
// `top` covers everything worn on the crown of the head except the royal pieces above.
const FITS = {
  ghost: { top: [0, -.278, .02], halo: [0, -.262, .02], headphones: [0, -.225, 0, .92] },
  oni: { top: [0, .055, .06, 1.1], horns: [0, .03, .13, 1.1], flower: [.03, .0, .15, 1.15],
    shades: [0, -.074, .035, 1.3], mustache: [0, -.070, .062, 1.12], headphones: [0, -.045, 0, 1.2, 1.32] },
  lotus: { top: [0, .10, .16, 1.05], horns: [0, .03, .22, 1.1], flower: [-.02, -.06, .23, 1.1],
    shades: [0, -.074, .040, 1.3], mustache: [0, -.070, .040, 1.12], headphones: [0, -.045, .06, 1.2, 1.32] },
  chronarch: { shades: [0, -.074, .050, 1.3], mustache: [0, -.062, .072, 1.12], headphones: [0, -.045, .02, 1.24, 1.32] },
  spadeking: { top: [0, .125, 0], horns: [0, .09, .06], flower: [0, .02, .16, 1.1],
    shades: [0, -.074, .045, 1.3], mustache: [0, -.075, .070, 1.12], headphones: [0, -.045, .02, 1.24, 1.45] },
  robot: { shades: [0, 0, .022, 1.02], mustache: [0, 0, .018] },
  goldlion: { headphones: [0, -.01, .15, .98] },
  ...Object.fromEntries([...ENCHANTED].map(id => [id, HAIR])),
  witch: { ...HAIR, flower: [.09, -.235, .13, .95] },
};

export function fitAccessory(g, id, info, extra) {
  const anchor = g.scene.getObjectByName(info.socket);
  anchor.add(extra.scene);
  // A tiara or witch's hat comes off when another headpiece goes on.
  const own = info.socket === 'AccessorySocket' && info.id !== 'flower' && (info.id !== 'halo' || id === 'witch') && g.scene.getObjectByName('Headpiece');
  if (own) own.visible = false;
  if (ROYAL.has(info.id)) {
    const height = { spadeking:.117, lotus:.085, chronarch:-.036, samurai:-.044, sunfox:-.037, cat:-.043,
      ghost:-.247, frog:.012, ninja:-.082, wizard:.057 };
    extra.scene.position.set(0, height[id] ?? (ENCHANTED.has(id) ? -.120 : -.033), id === 'lotus' ? .159 : ENCHANTED.has(id) ? .03 : .056);
    extra.scene.scale.setScalar(1.12);
    extra.scene.rotation.x = .11;
  }
  if (id === 'cat' && info.id === 'flower') extra.scene.position.set(.045, -.02, .085);
  if (['rabbit','mouse','unicorn'].includes(id) && info.id === 'flower') extra.scene.position.set(-.30, -.03, .06);
  const fit = FITS[id]?.[info.id] ?? (info.socket === 'Head' || ROYAL.has(info.id) ? null : FITS[id]?.top);
  if (fit) {
    const [x, y, z, size = 1, tall = size] = fit;
    extra.scene.position.set(x, y, z);
    extra.scene.scale.set(size, tall, size);
    return;
  }
  if (info.socket === 'Head') {
    if (id === 'samurai') {
      extra.scene.scale.setScalar(1.24);
      extra.scene.position.set(0, -0.1, 0.04);
    }
    if (id === 'sunfox') {
      extra.scene.rotation.z = -0.099;
      extra.scene.scale.setScalar(1.18);
      extra.scene.position.set(-0.029, -0.069, 0.013);
    }
    if (id === 'ghost') extra.scene.position.y = -0.206;
    // The new animal rig has wider cheeks and both eyes on separate pivots.
    if (id !== 'sunfox' && anchor.getObjectByName('earL')) {
      if (info.id === 'shades') {
        if (id === 'frog') {
          extra.scene.scale.set(1.45, 1.44, 1.14);
          extra.scene.position.y = .062;
          return;
        }
        extra.scene.scale.setScalar(1.34);
        extra.scene.position.y = SCULPTED.has(id) ? -.072 : -.102;
      } else if (info.id === 'headphones') {
        extra.scene.scale.set(id === 'dog' ? 1.5 : 1.24,id === 'cat' ? 1.16 : 1.08,1.12);
        extra.scene.position.y = -.035;
      } else if (info.id === 'mustache') {
        extra.scene.position.set(0,id === 'frog' ? -.002 : -.028,id === 'elephant' ? .165 : .044);
      }
    }
  }
}

// One small canvas for the selected piece. Keep the equipped WebP until the first frame.
export async function inspectGear(dialog, key) {
  const { scene } = await loadGLB(T, '/models/accessories/' + key + '.glb');
  if (!dialog.open || !dialog.isConnected) return;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const view = studio(canvas, 320, 1.35);
  view.scene.add(scene);
  const bounds = new T.Box3().setFromObject(scene, true);
  const center = bounds.getCenter(new T.Vector3());
  const span = bounds.getSize(new T.Vector3()).x * 1.09;
  view.frame(0, center.y, span, .34);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.matches('.calm,.autocalm');
  let handle, last = 0;
  const start = performance.now();
  function frame(now) {
    if (!dialog.open || !dialog.isConnected) return;
    if (!last || now - last >= 1000 / 30) {
      scene.rotation.y = -.33 + (now - start) * .00085;
      view.draw();
      last = now;
    }
    if (!still) handle = requestAnimationFrame(frame);
  }
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(handle);
    view.dispose();
  }, {once:true});
  frame(start);
  dialog.querySelector('.pf-buy-art').replaceChildren(canvas);
}

// Both standalone viewers orbit the origin. Leave space for high ears, hats and jumps.
export function orbitRadius(scene, camera, target, animation) {
  const box = new T.Box3().setFromObject(scene, true);
  const extra = animation === 'Jump' ? 0.42 : animation === 'Celebrate' ? 0.21 : 0;
  const height = box.max.y - box.min.y + extra;
  const width = 2 * Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
  target.y = (box.max.y + box.min.y + extra) / 2;
  return 0.26 + (0.56 * Math.max(height, width / camera.aspect)) / Math.tan(T.MathUtils.degToRad(camera.fov / 2));
}

// Create just one context while the modal is open. Idle is capped at 30 fps,
// reduced-motion stays still until an explicit interaction.
export async function preview(dialog, id, acc, signal) {
  // Embedded previews have their own lifetime, independent of the parent dialog.
  const visible = () => signal ? !signal.aborted : dialog.open;
  const canvas = dialog.querySelector('canvas');
  const model = await character(id, acc);
  if (!visible()) return;
  const pixels = Math.ceil(canvas.clientWidth * devicePixelRatio);
  const resolution = signal ? Math.min(384, Math.max(192, pixels)) : Math.min(850, pixels);
  const view = studio(canvas, resolution, 1.32);
  const aspect = signal ? canvas.clientWidth / canvas.clientHeight || 1 : 1;
  if (signal) view.resize(resolution, resolution / aspect);
  const { scene, mixer, animations } = model;
  view.scene.add(scene);
  const box = new T.Box3().setFromObject(scene, true);
  const center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.matches('.calm,.autocalm');
  let handle,
    prev = 0,
    active,
    drag,
    dirty = true;
  // The rotation guide has room beside the body for shoulder gear and a wave.
  const arm = signal && scene.getObjectByName('Arm_L');
  const head = signal && scene.getObjectByName('Head');
  function greet(seconds) {
    const phase = seconds % 5.6;
    const lift = T.MathUtils.smoothstep(phase, .25, .7) * (1 - T.MathUtils.smoothstep(phase, 1.9, 2.4));
    const beat = Math.sin((phase - .7) * 10);
    scene.rotation.y = .26 * Math.sin(seconds * Math.PI / 2.8);
    if (arm) arm.rotation.set(-.72 * lift, 0, T.MathUtils.lerp(.18, 2.1 + .33 * beat, lift));
    if (head) head.rotation.z = lift * (.08 + .035 * beat);
  }
  const controls = dialog.querySelectorAll('[data-motion]');
  function play(name) {
    const clip = animations.find((c) => c.name === name);
    mixer.stopAllAction();
    active = mixer.clipAction(clip).reset();
    if (still || name === 'Jump' || name === 'Celebrate') active.setLoop(T.LoopOnce, 1);
    active.play();
    if (still && name === 'Idle') active.paused = true;
    for (const b of controls) b.setAttribute('aria-pressed', String(b.dataset.motion === name));
    const room = name === 'Jump' ? 0.42 : 0;
    const span = Math.max(size.x, size.y) * 1.12;
    if (signal) {
      view.frame(center.x, center.y, Math.max(size.y * 1.09, size.x * 1.1 / aspect));
      view.camera.left *= aspect;
      view.camera.right *= aspect;
      view.camera.updateProjectionMatrix();
    } else view.frame(center.x, center.y + room * 0.5, Math.max(span, size.y + room) * 1.05);
    dirty = true;
    prev = 0;
    wake();
  }
  function wake() {
    if (!handle) handle = requestAnimationFrame(tick);
  }
  function tick(t) {
    handle = 0;
    if (!visible()) return;
    const moving = !active.paused;
    if (dirty || !prev || t - prev >= (active.getClip().name === 'Idle' ? 32 : 15)) {
      if (moving) mixer.update(prev ? Math.min(0.06, (t - prev) / 1000) : 0);
      if (signal && moving) greet(mixer.time);
      if (!active.isRunning() && !active.paused) play('Idle');
      prev = t;
      view.draw();
      dirty = false;
    }
    if (moving) wake();
  }
  for (const button of controls) button.onclick = () => play(button.dataset.motion);
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, angle: scene.rotation.y };
  };
  canvas.onpointermove = (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
    scene.rotation.y = drag.angle + ((e.clientX - drag.x) * Math.PI * 1.6) / canvas.clientWidth;
    scene.position.x = center.x * (1 - Math.cos(scene.rotation.y));
    dirty = true;
    wake();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  (signal || dialog).addEventListener(
    signal ? 'abort' : 'close',
    () => {
      cancelAnimationFrame(handle);
      mixer.stopAllAction();
      view.dispose();
    },
    { once: true },
  );
  play('Idle');
  mixer.update(0);
  view.draw();
  dialog.classList.add('ready');
}
