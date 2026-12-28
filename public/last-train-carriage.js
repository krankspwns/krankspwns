// The sleeper car at night. Recycle five corridor bays around the camera, regardless of
// party size, and share one cabin model between the player's room and the ones they visit.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { resolution, limited } from './last-train-resolution.js';
import { character, standAt } from './avatars3d/studio.js';
import { loadSet, polish } from './last-train-sets.js';
import { cabin as buildCabin } from './last-train-cabin.js';

const bay = 4.4,
  clamp = T.MathUtils.clamp;
const smooth = (t) => T.MathUtils.smoothstep(t, 0, 1);
function texture(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function dispose(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
  });
}
export function carriage(canvas, reduced, signs, { onSpot, onStep } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !limited, alpha: false });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 2, 0.08, 28);
  scene.background = new T.Color(0x0c101e);
  // The rooms carry baked light. These three only shape the travellers, and follow the leader.
  renderer.shadowMap.enabled = !limited;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene.add(new T.HemisphereLight(0xffd9a8, 0x4a2338, 1.35));
  const key = new T.DirectionalLight(0xffd2a0, 1.9),
    moon = new T.DirectionalLight(0x8fb4ff, 1.1);
  key.castShadow = !limited;
  key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 0.5, far: 8 });
  key.shadow.radius = 6;
  key.shadow.bias = -0.002;
  scene.add(key, key.target, moon, moon.target);
  const ground = new T.Mesh(new T.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.42 }));
  ground.receiveShadow = true;
  ground.visible = !limited;
  scene.add(ground);
  const cube = new T.BoxGeometry(),
    quad = new T.PlaneGeometry(),
    mats = new Map();
  function material(color) {
    if (color.isMaterial) return color;
    if (!mats.has(color))
      mats.set(
        color,
        color.isTexture
          ? new T.MeshBasicMaterial({ map: color })
          : new T.MeshStandardMaterial({ color, roughness: 0.65 }),
      );
    return mats.get(color);
  }
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function box(parent, color, x, y, z, w, h, d) {
    const mesh = new T.Mesh(d ? cube : quad, material(color));
    mesh.scale.set(w, h, d || 1);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function halo(color, opacity) {
    return new T.MeshBasicMaterial({
      map: texture(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 1, 64, 64, 64);
        g.addColorStop(0, '#fff');
        g.addColorStop(0.42, '#ffffff66');
        g.addColorStop(1, '#ffffff00');
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
      color,
      opacity,
      transparent: true,
      depthWrite: false,
    });
  }
  const glow = halo(0xffa53c, 0.46),
    shade = halo(0x080311, 0.92);
  glow.blending = T.AdditiveBlending;
  const brass = 0xd39a49,
    wood = 0x462128,
    ebony = 0x191421;
  const hall = group(scene),
    room = group(scene);
  const bays = Array.from({ length: 5 }, () => {
    const g = group(hall),
      door = group(g, 0, 0, -0.1);
    const sign = group(door, 0, 1.77, 0.06);
    const plate = document.createElement('span');
    plate.className = 'cabin-plate';
    const number = document.createElement('span'), name = document.createElement('span');
    plate.append(number, name);
    signs?.append(plate);
    return { g, door, sign, plate, number, name };
  });

  // Project each plaque after the camera and sliding door matrices update.
  // Text stays at device resolution even when the 3D renderer drops to 60%.
  const left = new T.Vector3(), right = new T.Vector3(), top = new T.Vector3(), bottom = new T.Vector3();
  function placeSigns(w, h) {
    const hidden = !hall.visible;
    if (signs.hidden !== hidden) signs.hidden = hidden;
    if (hidden) return;
    for (const bay of bays) {
      const { sign, plate } = bay;
      left.set(-.74, 0, 0).applyMatrix4(sign.matrixWorld).project(camera);
      right.set(.74, 0, 0).applyMatrix4(sign.matrixWorld).project(camera);
      const offscreen = left.x > 1 || right.x < -1 || right.x <= left.x || left.z > 1 || right.z > 1;
      if (plate.hidden !== offscreen) plate.hidden = offscreen;
      if (offscreen) continue;
      top.set(0, .31, 0).applyMatrix4(sign.matrixWorld).project(camera);
      bottom.set(0, -.31, 0).applyMatrix4(sign.matrixWorld).project(camera);
      const x = Math.round((1 + left.x) * w / 2), y = Math.round((1 - top.y) * h / 2);
      const width = Math.round((right.x - left.x) * w / 2);
      const height = Math.round((top.y - bottom.y) * h / 2);
      if (bay.x !== x || bay.y !== y) {
        plate.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        bay.x = x;
        bay.y = y;
      }
      if (bay.width !== width || bay.height !== height) {
        plate.style.width = width + 'px';
        plate.style.height = height + 'px';
        plate.style.fontSize = clamp(Math.round(height * .29), 11, 20) + 'px';
        bay.width = width;
        bay.height = height;
      }
    }
  }
  let own,
    loaded = false;
  Promise.all([loadSet('cabin'), loadSet('hall')])
    .then(([cabinSet, hallSet]) => {
      if (dead) return;
      hall.visible = false;
      for (const g of actors) g.visible = false;
      own = buildCabin({ scene, camera, renderer, set: cabinSet, limited, reduced, onSpot });
      polish(hallSet.materials, own.reflection);
      const leaf = hallSet.scene.getObjectByName('part Door') || hallSet.scene.getObjectByName('part_Door');
      leaf.removeFromParent();
      leaf.position.set(0, 0, 0);
      for (const { g, door } of bays) {
        g.add(hallSet.scene.clone());
        door.add(leaf.clone());
      }
      loaded = true;
    })
    .catch(() => {
      if (dead) return;
      canvas.dispatchEvent(new Event('modelerror'));
    });
  const aim = new T.Vector3(), wrist = new T.Quaternion();
  const actors = [group(scene), group(scene)];
  let dead = false;
  const shadows = actors.map(g=>{
    const patch=box(g, shade, 0, 0.036, 0, 1.25, 1.05);
    patch.rotation.x=-Math.PI/2;
    return patch;
  });
  async function dress(g, cos) {
    const key = cos.av + ':' + (cos.acc || '');
    if (g.key === key) return;
    g.key = key;
    if (g.model) {
      g.remove(g.model.scene);
      dispose(g.model.scene);
      g.model = null;
    }
    const m = await character(cos.av, cos.acc).catch(() => character('cat'));
    if (dead || g.key !== key) {
      dispose(m.scene);
      return;
    }
    m.head = m.scene.getObjectByName('Head');
    m.arm = m.scene.getObjectByName('Arm_L');
    m.hand = m.scene.getObjectByName('HandSocket_L');
    if (g === actors[0]) {
      m.paws = ['L','R'].map(side => {
        const arm = m.scene.getObjectByName('Arm_' + side);
        const hand = m.scene.getObjectByName('HandSocket_' + side);
        if (!arm || !hand) return null;
        return {arm, hand, axis:hand.position.clone().normalize(), pose:new T.Quaternion()};
      });
    }
    standAt(m, 1.45);
    g.model = m;
    g.add(m.scene);
    if (!limited) m.scene.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    for (const name of ['Idle', 'Walk'])
      g[name] = m.mixer.clipAction(m.animations.find((a) => a.name === name)).play();
  }
  // Props follow the avatar's actual hand socket even on oversized legendary rigs.
  const tools = group(scene),
    knife = group(tools),
    glass = group(tools),
    aid = group(tools);
  const steel = new T.MeshStandardMaterial({ color: 0xe6fbff, metalness: 0.35, roughness: 0.22 });
  box(knife, wood, 0, 0, 0, 0.068, 0.28, 0.064);
  box(knife, brass, 0, 0.12, 0, 0.32, 0.058, 0.09);
  box(knife, steel, 0, 0.39, 0, 0.126, 0.49, 0.042);
  const tip = new T.Mesh(new T.ConeGeometry(0.09, 0.19, 4), steel);
  tip.position.y = 0.72;
  knife.add(tip);
  box(glass, brass, 0, 0.11, 0, 0.073, 0.42, 0.065);
  const rim = new T.Mesh(new T.TorusGeometry(0.215, 0.032, 8, 32), material(brass));
  rim.position.y = 0.51;
  glass.add(rim);
  const lens = new T.Mesh(
    new T.CircleGeometry(0.21, 32),
    new T.MeshBasicMaterial({ color: 0x8de4ff, transparent: true, opacity: 0.48 }),
  );
  lens.position.y = 0.51;
  glass.add(lens);
  box(aid, brass, 0, 0.11, 0, 0.06, 0.37, 0.06);
  const mint = new T.MeshBasicMaterial({ color: 0x92ffe2 });
  box(aid, mint, 0, 0.37, 0, 0.38, 0.13, 0.11);
  box(aid, mint, 0, 0.37, 0, 0.13, 0.38, 0.11);
  const fx = group(scene);
  const flash = box(fx, halo(0xff5937, 1), 0, 0, 0, 3, 3);
  flash.material.blending = T.AdditiveBlending;
  const streaks = Array.from({ length: 16 }, () => box(fx, new T.MeshBasicMaterial(), 0, 0, 0, 0.35, 0.036));
  const ring = new T.Mesh(new T.TorusGeometry(0.65, 0.035, 6, 48), new T.MeshBasicMaterial());
  fx.add(ring);
  // Strangers are built from identical primitives. Their real GLBs are never loaded here.
  const visitors = new Map(),
    ink = new T.MeshBasicMaterial({ color: 0x060713 });
  function stranger(g) {
    const body = group(g);
    const parts = [];
    for (const [x, y, r, h] of [
      [0, 1.04, 0.51, 0.49],
      [0, 0.54, 0.34, 0.36],
      [-0.16, 0.21, 0.135, 0.24],
      [0.16, 0.21, 0.135, 0.24],
      [-0.34, 0.56, 0.117, 0.25],
      [0.34, 0.56, 0.117, 0.25],
    ]) {
      const p = new T.Mesh(new T.SphereGeometry(1, 12, 10), ink);
      p.position.set(x, y, 0);
      p.scale.set(r, h, r);
      body.add(p);
      parts.push(p);
    }
    g.parts = parts;
  }
  const fuse = group(room);
  const orb = new T.Mesh(new T.SphereGeometry(0.23, 20, 14), material(0x182336));
  fuse.add(orb);
  box(fuse, brass, 0, 0.235, 0, 0.14, 0.11, 0.13);
  box(fuse, brass, 0.04, 0.32, 0, 0.035, 0.14, 0.035).rotation.z = -0.69;
  const spark = box(fuse, halo(0xff5522, 1), 0.09, 0.4, 0.04, 0.52, 0.52);
  spark.material.blending = T.AdditiveBlending;
  const powder = group(room),
    dustMaterial = new T.MeshBasicMaterial({ color: 0xb7fdff, transparent: true, depthWrite: false });
  const grains = new T.InstancedMesh(new T.OctahedronGeometry(0.019), dustMaterial, 84);
  powder.add(grains);
  const dustPose = new T.Object3D();
  const sample = box(powder, halo(0x42dfff, 0.9), 0.63, 0.035, 2.18, 1.6, 1.12);
  sample.rotation.x = -Math.PI / 2;
  function sprinkle(t) {
    dustMaterial.opacity = smooth(t * 7) * smooth((1 - t) * 5);
    sample.material.opacity = 0.95 * smooth((t - 0.36) * 4);
    for (let i = 0; i < grains.count; i++) {
      const age = clamp((t - (i % 14) * 0.023) * 1.7, 0, 1),
        angle = i * 2.4;
      const x = -0.52 + age * (1.18 + 0.52 * Math.cos(angle)),
        y = 0.75 + age * 0.86 - 1.57 * age * age;
      dustPose.position.set(x, y, 2.18 + 0.45 * Math.sin(angle) * age);
      dustPose.scale.setScalar(age === 0 ? 0 : 1.05 + 0.45 * Math.sin(i + age * 9));
      dustPose.updateMatrix();
      grains.setMatrixAt(i, dustPose.matrix);
    }
    grains.instanceMatrix.needsUpdate = true;
  }
  function crowd(live, pos, people, dt) {
    const keep = new Set();
    let count = 0;
    for (const o of hall.visible ? live?.nearby || [] : []) {
      const key = o.ally || 'shadow' + count++;
      keep.add(key);
      let g = visitors.get(key);
      let d = o.seat - 1 - pos;
      d -= Math.round(d / people.length) * people.length;
      const x = d * bay + (Math.abs(d) < 0.22 ? 1.25 : 0);
      if (!g) {
        g = group(hall, x - (o.dir || 0) * 0.64, 0, 1);
        visitors.set(key, g);
        if (o.ally) {
          const p = people.find((p) => p.id === o.ally);
          dress(g, p.cos).catch(() => stranger(g));
          const band = box(g, halo(0xff2d34, 0.95), 0, 0.035, 0, 2.2, 1.2);
          band.rotation.x = -Math.PI / 2;
          const label = texture(320, 76, (c) => {
            c.fillStyle = '#8e2034';
            c.beginPath();
            c.roundRect(0, 0, 320, 76, 30);
            c.fill();
            c.textAlign = 'center';
            c.fillStyle = '#fff7e0';
            c.font = 'bold 47px sans-serif';
            c.fillText(p.name, 160, 55, 290);
          });
          g.tag = box(g, label, 0, 1.69, 0, 1.19, 0.29);
          g.tag.material.transparent = true;
        } else stranger(g);
      }
      const stride = Math.abs(x - g.position.x) > 0.08;
      g.position.x = T.MathUtils.damp(g.position.x, x, 7, dt);
      g.position.z = 1.55;
      const yaw = (o.dir || 0) * 1.2;
      if (g.model) {
        g.model.scene.rotation.y = yaw;
        g.Walk.weight = stride ? 1 : 0;
        g.Idle.weight = 1 - g.Walk.weight;
        g.model.mixer.update(dt);
      }
      if (g.parts) {
        g.parts[0].parent.rotation.y = yaw;
        for (let k = 2; k < 6; k++)
          g.parts[k].rotation.x = stride ? Math.sin(performance.now() * 0.018 + (k % 2) * Math.PI) * 0.7 : 0;
      }
    }
    for (const [key, g] of visitors)
      if (!keep.has(key)) {
        g.key = null;
        hall.remove(g);
        dispose(g);
        visitors.delete(key);
      }
  }
  const quality=resolution();
  let clock=0, lead=0, scale=1, zoomed=0, steps=null, paces=0, pace=0;
  let width,
    height,
    stride = 0,
    yaw = 0;
  function draw({
    active=false,
    live,
    approach,
    free = false,
    leaving = 0,
    searching = -1,
    searchProgress = 0,
    tried = [],
    heard,
    heading,
    pos,
    people,
    me,
    inside,
    home,
    turn,
    walking,
    opening,
    crossing = 0,
    progress,
    power,
    dt,
  }) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !loaded) return false;
    const nextScale=quality(active && !reduced);
    if (width !== w || height !== h || scale!==nextScale) {
      scale=nextScale;
      width = w;
      height = h;
      const factor = Math.min(devicePixelRatio, 1.65, Math.sqrt(1250000 / (w * h)));
      renderer.setSize(w * factor * scale, h * factor * scale, false);
      camera.aspect = w / h;
      zoomed = 0;
    }
    const index = Math.round(pos),
      at = (i) => people[((i % people.length) + people.length) % people.length],
      target = at(index);
    if (!reduced) clock+=dt;
    hall.visible = !inside;
    crowd(live, pos, people, dt);
    powder.visible = power === 'dust';
    if (powder.visible) sprinkle(progress);
    fuse.visible = power === 'bomb';
    if (fuse.visible) {
      fuse.position.set(
        -0.5 + smooth(progress * 1.55) * 1.34,
        0.24 + 0.76 * Math.sin(Math.PI * clamp(progress * 1.55, 0, 1)),
        2.16,
      );
      spark.scale.setScalar(0.45 + 0.24 * Math.sin(progress * 44));
    }
    room.visible = own.root.visible = inside;
    own.ambient(dt);
    const wide = free ? (w > h ? 58 : 72) : 39;
    if (zoomed !== wide) {
      camera.fov = zoomed = wide;
      camera.updateProjectionMatrix();
    }
    // The receiver is walked to the door as soon as both halves are together.
    const attaching = approach != null && approach < 1;
    if (free) {
      own.show(tried, searching);
      own.toDoor(leaving ? 4.6 : attaching ? 2.6 : 0);
      own.receiver(approach >= 1);
      if (heard != null && heard !== steps) {
        if (steps != null && heard > steps) own.pass(heading);
        steps = heard;
      }
      walking = own.step(dt, actors[0]);
      if (walking > 0.4) {
        const beat = Math.floor((paces += dt * 2.05 * walking) / 0.5);
        if (beat !== pace) onStep?.();
        pace = beat;
      }
    } else if (inside) {
      own.show([], -1);
      own.quiet();
    }
    const t = searchProgress;
    const scan = Math.sin(t * Math.PI * 6);
    const study = !free || searching < 0 || reduced ? 0 : smooth((t-.08)/.16) * smooth((.98-t)/.13);
    const low = searching >= 0 && own.height(searching) < 0.8;
    if (!inside)
      bays.forEach(({ g, door, plate, number, name }, i) => {
        const n = index + i - 2,
          p = at(n);
        // Join the panels at their edges. The camera follows the tangent between
        // two doors, turning at either end of the same loop as the cabin map.
        const bend = (k) => [Math.ceil(people.length / 2), people.length].includes(at(k).seat);
        const joint = (k) => (bend(k) || bend(k + 1) ? 0.53 : 0);
        const base = Math.floor(pos),
          fraction = pos - base;
        let yaw = joint(base) * fraction;
        let x = (-fraction * bay * (Math.cos(yaw) + Math.cos(yaw - joint(base)))) / 2;
        let z = (fraction * bay * (Math.sin(yaw) + Math.sin(yaw - joint(base)))) / 2;
        const dir = Math.sign(n - base);
        for (let k = base; k !== n; k += dir) {
          const next = yaw - dir * joint(dir > 0 ? k : k - 1);
          x += (dir * bay * (Math.cos(yaw) + Math.cos(next))) / 2;
          z -= (dir * bay * (Math.sin(yaw) + Math.sin(next))) / 2;
          yaw = next;
        }
        g.position.set(x, p.seat * 0.0002, z);
        g.rotation.y = yaw;
        door.position.x = n === index ? -1.82 * opening : 0;
        const closed = !p.alive || !!p.departed;
        const seat = String(p.seat).padStart(2, '0');
        if (number.textContent !== seat) number.textContent = seat;
        if (name.textContent !== p.name) name.textContent = p.name;
        plate.classList.toggle('closed', closed);
      });
    const visit = inside && !home,
      attack = power === 'attack' || power === 'poison';
    const impact = progress < 0 ? 0 : Math.sin(Math.PI * clamp((progress - 0.32) / 0.68, 0, 1));
    const lunge = progress < 0 ? 0 : Math.sin(Math.PI * smooth(progress * 1.32));
    if (!free) {
      actors[0].visible = true;
      actors[0].position.set(
        (visit ? -0.93 : 0) + lunge * (attack ? 0.89 : 0.31),
        0,
        inside ? 2.1 : 1.55 - opening * 1.15,
      );
    }
    stride = T.MathUtils.damp(stride, walking, 19, dt);
    yaw = T.MathUtils.damp(yaw, inside ? (visit ? 0.82 : 0) : turn, 17, dt);
    if (!free) actors[0].rotation.y = yaw;
    if (!free) actors[0].rotation.z = -lunge * 0.23;
    actors[0].rotation.x = study * (low ? .3 : -.08) + study * scan * .04;
    actors[0].scale.setScalar(live?.hidden && !inside ? 0.71 : 1);
    actors[1].visible = visit && !live?.empty && !fuse.visible && !powder.visible;
    actors[1].position.set(0.93 + impact * (attack ? 0.24 : 0), 0, 2);
    actors[1].rotation.set(0, -0.62, attack ? -impact * 0.29 : 0);
    tools.visible = false;
    const wary = !inside && live?.nearby?.some(o=>!o.ally);
    actors.forEach((g, i) => {
      if (!g.visible) return;
      const look = (i ? target : me).cos;
      if (g.key !== look.av + ':' + (look.acc || ''))
        dress(g, look).catch(() => canvas.dispatchEvent(new Event('modelerror')));
      if (!g.model) return;
      const weight = i ? 0 : stride;
      g.Walk.weight = weight;
      g.Idle.weight = 1 - weight;
      const m = g.model;
      if (m.searching) {
        m.searching.arm.quaternion.copy(m.searching.pose);
        m.searching = null;
      }
      if (m.headPose) m.head.quaternion.copy(m.headPose);
      if (m.rest) m.arm.quaternion.copy(m.rest);
      m.mixer.update(reduced && weight < 0.01 ? 0 : dt * (1 + 0.35 * weight));
      if (!reduced && m.head) {
        m.headPose ??= new T.Quaternion();
        m.headPose.copy(m.head.quaternion);
        if (i && attack) {
          const fear=smooth(progress*5)*(1-smooth((progress-.72)*4));
          m.head.rotateX(-.28*fear+.45*impact);
          m.head.rotateZ(.10*fear*Math.sin(40*progress));
          g.scale.y=1-.11*impact;
        } else if (!i && !inside) {
          const crouch=live?.hidden ? 1 : .48*stride;
          m.head.rotateY((wary ? .57:.16)*Math.sin(clock*3));
          m.head.rotateZ(wary ? .13:0);
          m.head.rotateX(.21*crouch);
          g.scale.y*=1-.11*crouch;
        } else if (i) g.scale.y=1;
      }
      if (!i && study) {
        m.head?.rotateX(study * ((low ? .33 : -.29) + .14 * scan));
        m.head?.rotateY(study * .23 * Math.cos(t * Math.PI * 6));
        const paw = m.paws[0];
        if (paw) {
          m.searching = paw;
          paw.pose.copy(paw.arm.quaternion);
          aim.set(.23, (low ? -.33 : .65) + .31 * scan, 1).normalize();
          paw.arm.quaternion.slerp(wrist.setFromUnitVectors(paw.axis, aim), study);
        }
      }
      if (!i && progress >= 0 && !fuse.visible && m.arm && m.hand) {
        m.rest = m.arm.quaternion.clone();
        m.arm.rotateX(-1.35 * lunge);
        m.arm.rotateZ(0.58 * lunge);
        m.hand.getWorldPosition(tools.position);
        tools.position.z += 0.22;
        tools.visible = true;
        tools.scale.setScalar(Math.min(1, progress * 6, (1 - progress) * 6));
        tools.rotation.z = attack ? 0.42 - 2.28 * smooth((progress - 0.18) * 3.5) : -0.48;
        knife.visible = attack;
        glass.visible = ['check', 'manifest', 'post', 'dust'].includes(power);
        aid.visible = !attack && !glass.visible;
      } else m.rest = null;
    });
    fx.visible = impact > 0 && !fuse.visible && !powder.visible;
    if (fx.visible) {
      const color = attack ? 0xff4924 : power === 'check' || power === 'manifest' ? 0x62daff : 0x54ffd3;
      fx.position.set(0.87, 0.82, 2.68);
      flash.material.color.setHex(color);
      flash.material.opacity = 0.95 * impact;
      ring.visible = !attack;
      ring.material.color.setHex(color);
      ring.rotation.x = 1.26;
      ring.position.y = 1.03 - 1.98 * progress;
      streaks.forEach((s, i) => {
        const angle = i * 2.4,
          r = 0.12 + (progress - 0.32) * ((i % 3) * 0.4 + 1.3);
        s.material.color.setHex(i % 2 ? color : 0xffedaf);
        s.position.set(r * Math.cos(angle), r * Math.sin(angle), 0.03);
        s.rotation.z = angle;
        s.scale.x = 0.37 * impact;
      });
      if (attack)
        for (let i = 0; i < 2; i++) {
          streaks[i].position.set(0, 0, 0.09);
          streaks[i].scale.set(2.35 * impact, 0.085, 1);
          streaks[i].rotation.z = i ? 0.8 : -0.8;
        }
    }
    if (!free) {
      const zoom = reduced ? 0 : impact * 0.49 + opening * 0.58;
      lead = T.MathUtils.damp(lead, inside || reduced ? 0 : Math.sin(turn) * stride * .48, 7, dt);
      camera.position.set(
        inside ? 0 : -0.94 + lead * .5,
        inside ? 2.05 : 2.21,
        (inside ? 6.54 : 6.85 + Math.max(0, 1.55 - w / h) * 1.55) - zoom,
      );
      camera.lookAt(inside ? 0 : lead, 1.14, inside ? 1.65 : 1.23);
    }
    const lit = actors[0].position;
    key.position.set(lit.x - 0.7, 4.7, lit.z + (inside ? -0.4 : 1.7));
    key.target.position.copy(lit);
    moon.position.set(lit.x + 1.6, 3.2, lit.z - 4);
    moon.target.position.copy(lit);
    ground.position.set(lit.x, 0.03, lit.z);
    renderer.render(scene, camera);
    if (signs) placeSigns(w, h);
    return actors.every((g) => !g.visible || g.model);
  }
  return {
    draw,
    get cabin() { return own; },
    get ready() { return loaded; },
    dispose() {
      dead = true;
      signs?.replaceChildren();
      own?.dispose();
      dispose(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
