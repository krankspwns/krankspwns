import * as T from '/vendor/three-0.170.0.module.min.js';
import { resolution, limited } from './last-train-resolution.js';
import { face } from './last-train-face.js';
import { character, standAt } from './avatars3d/studio.js';
import { loadSet, polish, reflect } from './last-train-sets.js';
import { look, canLook } from './last-train-look.js';

// The dawn vote's floor in steps, around the rug's medallion. The server uses the same size.
const WIDE = 16,
  DEEP = 7.4,
  MIDDLE = 6.4;

// Timeline is relative to the room clock, including for a late join or reload.
// With `vote`, the lounge floor is the dawn ballot: riders walk its four quarters and the camera sits close.
export function procession(canvas, state, elapsed, riders, vote) {
  const fine = canLook(limited);
  const renderer = new T.WebGLRenderer({ canvas, antialias: !limited && !fine });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.05, 65);
  // Riders are placed through the lounge's own lens, even while the camera is still travelling to it.
  const lens = riders ? new T.PerspectiveCamera(40, 1, 0.05, 65) : camera;
  scene.background = new T.Color(0x120a14);
  const ambient = new T.HemisphereLight(0xfff7ed, 0xffdacb, 1.65);
  scene.add(ambient);
  const sun = new T.DirectionalLight(0xffe1ad, 2.1);
  sun.position.set(-4, 6, 5);
  scene.add(sun);
  const cyan = new T.DirectionalLight(0x8fdfff, 1.4);
  cyan.position.set(2, 4, -4);
  scene.add(cyan);
  if (fine) {
    // Shadows cover the lounge floor, not the corridor behind it.
    sun.target.position.z = 6.4;
    sun.position.set(-3, 8, 8.4);
    scene.add(sun.target);
  }
  const fx = fine && look(renderer, scene, camera, { sun, wet: 0.8, haze: 0.012, shadow: 0.5, reach: 10, edge: 0.34, lights: [[ambient, 0.85], [sun, 2.5], [cyan, 1.7]] });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function group(x, y, z) {
    const g = new T.Group();
    g.position.set(x, y, z);
    scene.add(g);
    return g;
  }
  const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
  const cabins = [],
    walkers = [];
  let dead = false,
    frame,
    last = 0;
  let reflected, dirty = true;
  // The lounge and its corridor use the same sculpted rooms as the night walk.
  Promise.all([loadSet('lounge'), loadSet('hall')])
    .then(([lounge, hall]) => {
      if (dead) return;
      scene.add(lounge.scene);
      const leaf = hall.scene.getObjectByName('part Door') || hall.scene.getObjectByName('part_Door');
      hall.scene.traverse((o) => {
        if (o.isMesh && o.material.map === hall.maps.deck) o.visible = false;
      });
      leaf.removeFromParent();
      for (const side of [-1, 1])
        for (let j = 0; j < 6; j++) {
          const bay = group(side * 2.3, 0, 0.2 - j * 2.1);
          bay.rotation.y = -side * 1.5708;
          bay.scale.x = 0.477;
          const door = leaf.clone();
          bay.add(hall.scene.clone(), door);
          cabins.push({ door, from: door.position.x });
        }
      const end = group(0, 0, -11.4);
      end.add(hall.scene.clone(), leaf.clone());
      const reflection = reflect(renderer, scene, 0, 1.6, 6);
      polish([...lounge.materials, ...hall.materials], reflection.texture);
      reflected = reflection;
      fx?.room?.([...lounge.materials, ...hall.materials], lounge.materials.filter((m) => m.map === lounge.maps.floor), [], [0, 1.3, 6], 1.4, walkers.map((w) => w.actor));
      dirty = true;
    })
    .catch(() => {});
  function dispose(root) {
    root.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
  }
  // A single shared texture on the floor so shoes and other travellers occlude the light.
  function spotlight() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const ctx = tile.getContext('2d');
    ctx.translate(128, 128);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 128);
    for (const [stop, value] of [
      [0, '#ffb03144'],
      [0.48, '#ffae3088'],
      [0.62, '#ffd466d9'],
      [0.65, '#fff6ba'],
      [0.68, '#ffd475aa'],
      [1, '#ff9a1600'],
    ])
      light.addColorStop(stop, value);
    ctx.fillStyle = light;
    ctx.fillRect(-128, -128, 256, 256);
    ctx.fillStyle = '#fffbd4';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 69);
      ctx.lineTo(5, 83);
      ctx.lineTo(0, 97);
      ctx.lineTo(-5, 83);
      ctx.fill();
    }
    const map = new T.CanvasTexture(tile);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  const lightMap = riders ? spotlight() : null;
  const people = riders
    ? riders.map((r) => r.person)
    : state.players.filter((p) => p.alive && !p.departed);
  const order = [...people].sort((a, b) => Number(b.id === state.meId) - Number(a.id === state.meId));
  for (const p of order) {
    const i = people.indexOf(p),
      seat = (p.id === state.meId ? state.fromSeat : p.seat) || p.seat;
    const actor = group(0, 0, 0);
    const shadow = new T.Mesh(
      new T.CircleGeometry(0.45, 20),
      new T.MeshBasicMaterial(
        riders
          ? { map: lightMap, transparent: true, depthWrite: false }
          : { color: 0x080910, transparent: true, opacity: 0.45 },
      ),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.045;
    actor.add(shadow);
    const rig = group(0, 0, 0);
    actor.add(rig);
    const w = { id: p.id, rider: riders?.[i], actor, rig, shadow, i, seat, own: p.id === state.meId };
    walkers.push(w);
    character(p.look?.av || 'fox', p.look?.acc)
      .catch(() => character('cat'))
      .then((model) => {
        if (dead) {
          dispose(model.scene);
          return;
        }
        standAt(model, 1.35, 0.04);
        if (fine) model.scene.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        rig.add(model.scene);
        w.mixer = model.mixer;
        if (w.rider) {
          w.head = model.scene.getObjectByName('Head');
          w.speak = face(w.head, p.look?.av || 'fox');
          w.arms = ['L', 'R'].map((side) => {
            const arm = model.scene.getObjectByName('Arm_' + side);
            const hand = model.scene.getObjectByName('HandSocket_' + side);
            if (!arm || !hand) return null;
            // Aim the actual paw, including the raised hands on the special rigs.
            const axis = hand.position.clone().normalize();
            const aim = new T.Vector3(side === 'L' ? -0.19 : 0.19, 0.24, 1).normalize();
            return {
              arm,
              scale: arm.scale.clone(),
              pose: new T.Quaternion(),
              jab: new T.Quaternion().setFromUnitVectors(axis, aim),
            };
          });
          w.headPose = new T.Quaternion();
        }
        w.rider?.button.classList.add('model-ready');
        dirty = true;
        w.walk = model.walk;
        w.Idle = model.mixer.clipAction(model.animations.find((clip) => clip.name === 'Idle')).play();
      })
      .catch(() => {});
  }
  const quality = resolution();
  const ray = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const point = new T.Vector3();
  const toFloor = (x, y) => point.set((x - 0.5) * WIDE, 0, MIDDLE + (y - 0.5) * DEEP);
  const quarters = vote ? ballotFloor(scene) : null;
  const aim = new T.Vector3(),
    aimHome = new T.Vector3(0, 0.62, 5.6),
    aimVote = new T.Vector3(0, 0.5, 6.25),
    home = new T.Vector3(0, 11.384, 18.02),
    near = new T.Vector3();
  const nearest = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
  function onScreen(r, at, scale, width, height) {
    point.copy(at).project(camera);
    r.left = (width * (point.x + 1)) / 2;
    r.top = (height * (1 - point.y)) / 2;
    point.copy(at);
    point.y = 1.35 * scale;
    point.project(camera);
    r.size = Math.max(1, r.top - (height * (1 - point.y)) / 2) / 0.89;
  }
  function draw(now, still, stageWidth, stageHeight, shot) {
    if (!riders) frame = requestAnimationFrame(draw);
    if (document.hidden || (!riders && now - last < (reduced ? 100 : 15))) return;
    const dt = Math.min(0.12, (now - last) / 1000);
    last = now;
    const width = stageWidth ?? canvas.clientWidth,
      height = stageHeight ?? canvas.clientHeight;
    if (!width || !height) return;
    const factor = Math.min(1.5, devicePixelRatio, 1250 / width) * quality(!reduced && !still && (!riders || riders.some(r=>r.moving || r.hit || r.volume)));
    if (
      still &&
      !dirty &&
      canvas.width === Math.floor(width * factor) &&
      canvas.height === Math.floor(height * factor)
    )
      return;
    dirty = false;
    if (canvas.width !== Math.floor(width * factor) || canvas.height !== Math.floor(height * factor))
      renderer.setSize(width * factor, height * factor, false);
    const t = riders ? 9 : elapsed(),
      aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    if (riders) {
      const mix = shot?.mix || 0;
      lens.aspect = aspect;
      lens.zoom = 1.8 * Math.max(1, aspect / 2.85);
      lens.position.copy(home);
      lens.lookAt(aimHome);
      lens.updateProjectionMatrix();
      lens.updateMatrixWorld();
      // The voting view stays close, but always wide enough for all four quarters.
      const back = Math.max(9.8, (WIDE / 2 + 0.4) / (0.364 * aspect) + 2.5);
      near.set(0, 0.5 + back * 0.74, 6.25 + back * 0.67);
      camera.position.copy(home).lerp(near, mix);
      camera.zoom = Math.exp(Math.log(lens.zoom) * (1 - mix));
      camera.lookAt(aim.copy(aimHome).lerp(aimVote, mix));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      quarters?.update(mix, shot, reduced ? 0 : now / 1000);
    } else {
      for (const { door, from } of cabins) door.position.x = from - 1.82 * (ease(t, 0.25, 1.25) - ease(t, 2.9, 4));
      const pan = reduced ? 1 : ease(t, 0.6, 6);
      // Pull back with a longer lens so the travellers near the edges stay upright.
      camera.position.set(0, 2.15 + pan * 9.234, 5.6 + pan * 12.42);
      camera.zoom = 1 + pan * (1.8 * Math.max(1, aspect / 2.85) - 1);
      camera.updateProjectionMatrix();
      camera.lookAt(0, 0.8 - pan * 0.18, -3 + pan * 8.6);
      camera.updateMatrixWorld();
    }
    for (const w of walkers) {
      const { actor, rig, shadow, i, seat, own } = w;
      if (w.gone) continue;
      let walking = false;
      if (w.rider) {
        const r = w.rider;
        actor.visible = !r.button.hidden;
        if (r.px != null) {
          actor.position.copy(toFloor(r.px, r.py));
          rig.scale.setScalar(1.12);
          rig.rotation.set(-0.12, T.MathUtils.damp(rig.rotation.y, nearest(rig.rotation.y, r.moving ? r.direction : 0), 14, dt), 0, 'YXZ');
          rig.position.y = 0;
          shadow.visible = false;
          walking = r.moving;
          onScreen(r, actor.position, rig.scale.x, width, height);
        } else {
        ray.setFromCamera({ x: (2 * r.left) / width - 1, y: 1 - (2 * r.top) / height }, lens);
        ray.ray.intersectPlane(floor, actor.position);
        // Project a unit of height at the traveller's feet to match the hit target.
        point.copy(actor.position);
        point.y = 1.35;
        point.project(lens);
        rig.scale.setScalar((0.89 * r.size) / Math.max(1, r.top - (height * (1 - point.y)) / 2));
        rig.rotation.order = 'YXZ';
        const hit = reduced ? null : r.hit;
        const weight = hit?.weight || 0;
        rig.rotation.x = -0.18 + (hit?.attack ? 0.32 : -0.52) * weight;
        rig.rotation.z = hit && !hit.attack ? -0.48 * hit.dx * weight : 0;
        rig.position.y = hit && !hit.attack ? 0.36 * weight : 0;
        shadow.visible = !!r.volume;
        if (shadow.visible) {
          const power = reduced ? 0.6 : r.volume;
          shadow.scale.setScalar(rig.scale.x * (2.9 + power * 0.42));
          shadow.material.opacity = 0.85 + 0.15 * power;
        }
        walking = r.moving;
        rig.rotation.y = T.MathUtils.damp(
          rig.rotation.y,
          hit?.attack
            ? hit.direction
            : walking
              ? r.direction
              : (r.facing ?? Math.atan2(-actor.position.x, lens.position.z - actor.position.z)),
          16,
          dt,
        );
        if (shot && w.from) {
          // Walked from the vote to a place in the circle.
          const k = shot.walk, goal = point.copy(actor.position), size = rig.scale.x;
          if (walking) w.heading = Math.atan2(goal.x - w.from.x, goal.z - w.from.z);
          actor.position.copy(w.from).lerp(goal, k);
          rig.scale.setScalar(T.MathUtils.lerp(1.12, size, k));
          const turn = walking ? w.heading ?? 0 : (r.facing ?? 0);
          w.turn = T.MathUtils.damp(w.turn ?? 0, nearest(w.turn ?? 0, turn), 9, dt);
          rig.rotation.y = w.turn;
          onScreen(r, actor.position, rig.scale.x, width, height);
        }
        }
      } else {
        const side = seat % 2 ? -1 : 1,
          z = 0.2 - Math.floor((seat - 1) / 2) * 2.1;
        const u = reduced || (own && state.inAisle) ? 1 : ease(t, own ? 0.65 : 0.85 + i * 0.06, 2.3 + i * 0.06);
        const v = reduced ? 1 : ease(t, 1.7 + i * 0.06, 5.1 + Math.floor(seat / 2) * 0.41);
        const a = state.spots?.[people[i].id]?.angle ?? 0;
        const x = side * (2.95 - 2.33 * u),
          endX = 3.38 * Math.sin(a),
          endZ = 5.3 - 2.46 * Math.cos(a);
        const spread = ease(v, 0.59, 1);
        actor.position.set(T.MathUtils.lerp(x, endX, spread), 0, T.MathUtils.lerp(z, endZ, v));
        rig.rotation.y = -side * 1.57 * (1 - u) - a * 0.67 * spread;
        walking = !reduced && u > 0 && v < 1;
      }
      if (w.mixer) {
        w.Idle.weight = 1 - w.walk(dt, walking ? 1 : 0, reduced);
        // Restore the unmodified clip pose before applying this frame's gestures.
        if (w.posed) {
          if (w.head) w.head.quaternion.copy(w.headPose);
          if (w.activeArm) {
            const { arm, pose, scale } = w.activeArm;
            arm.quaternion.copy(pose);
            arm.scale.copy(scale);
            w.activeArm = null;
          }
        }
        w.mixer.update(dt);
        w.posed = false;
        const r = w.rider;
        if (!reduced && r) w.speak?.(r.mouth);
        if (!reduced && r && (r.volume || r.hit)) {
          w.posed = true;
          const beat = (0.4 + r.volume * 0.6) * Math.sin(now * 0.022);
          if (w.head) {
            w.headPose.copy(w.head.quaternion);
            if (r.volume) {
              w.head.rotateX(0.15 * beat);
              w.head.rotateZ(0.085 * Math.sin(now * 0.009));
            }
            if (r.hit && !r.hit.attack) w.head.rotateX(-0.32 * r.hit.weight);
          }
          const limb = w.arms[r.hit?.attack && r.hit.dx > 0 ? 1 : 0];
          if (limb) {
            w.activeArm = limb;
            limb.pose.copy(limb.arm.quaternion);
            if (r.hit?.attack) {
              const reach = Math.max(0, r.hit.weight);
              limb.arm.quaternion.slerp(limb.jab, reach);
              limb.arm.scale.copy(limb.scale).multiplyScalar(1 + reach * 0.85);
              if (r.hit.weight < 0) limb.arm.rotateX(-r.hit.weight * 2);
            } else if (r.volume) limb.arm.rotateZ(0.45 + 0.26 * beat);
          }
        }
      }
    }
    if (fx) fx.render();
    else renderer.render(scene, camera);
  }
  if (!riders) frame = requestAnimationFrame(draw);
  const disposeScene = () => {
    dead = true;
    cancelAnimationFrame(frame);
    dispose(scene);
    reflected?.dispose();
    if (fx) fx.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  if (!riders) return disposeScene;
  return {
    draw,
    dispose: disposeScene,
    // Screen point to floor point, for walking to a tap.
    pick(left, top) {
      ray.setFromCamera({ x: (2 * left) / canvas.clientWidth - 1, y: 1 - (2 * top) / canvas.clientHeight }, camera);
      const hit = ray.ray.intersectPlane(floor, new T.Vector3());
      if (!hit || hit.z < 2.4) return null;
      return { x: T.MathUtils.clamp(hit.x / WIDE + 0.5, 0, 1), y: T.MathUtils.clamp((hit.z - MIDDLE) / DEEP + 0.5, 0, 1) };
    },
    place(x, y, width, height) {
      toFloor(x, y).project(camera);
      return { left: (width * (point.x + 1)) / 2, top: (height * (1 - point.y)) / 2 };
    },
    // The same travellers, now standing in the talk.
    adopt(next) {
      riders = next;
      dirty = true;
      for (const w of walkers) {
        const r = next.find((q) => q.person.id === w.id);
        w.actor.visible = !!r;
        w.gone = !r;
        if (!r) continue;
        w.rider = r;
        w.from = w.actor.position.clone();
        w.turn = w.rig.rotation.y;
        if (w.mixer) r.button.classList.add('model-ready');
      }
    },
  };
}

// The four quarters colour the whole lounge floor, from the benches to the camera.
function ballotFloor(scene) {
  const SCALE = 80, HALF = 12.8, BACK = 2.5, FRONT = 13;
  const W = HALF * 2 * SCALE, H = (FRONT - BACK) * SCALE, mx = W / 2, my = (MIDDLE - BACK) * SCALE;
  const tints = ['255,190,84', '64,226,190', '92,170,255', '226,132,255'];
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? mx : 0, y = i > 1 ? my : 0, w = mx, h = i > 1 ? H - my : my;
    const right = i % 2 ? 1 : -1, down = i > 1 ? 1 : -1;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.arc(mx, my, 126, 0, Math.PI * 2, true);
    g.clip('evenodd');
    const light = g.createRadialGradient(mx, my, 120, mx, my, 980);
    light.addColorStop(0, `rgba(${tints[i]},.6)`);
    light.addColorStop(1, `rgba(${tints[i]},.34)`);
    g.fillStyle = light;
    g.fillRect(x, y, w, h);
    // A bright seam along both inner edges and around the medallion.
    g.strokeStyle = `rgb(${tints[i]})`;
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(mx + right * 7, down > 0 ? H : 0);
    g.lineTo(mx + right * 7, my + down * 7);
    g.lineTo(right > 0 ? W : 0, my + down * 7);
    g.stroke();
    g.lineWidth = 12;
    g.beginPath();
    g.arc(mx, my, 129, 0, Math.PI * 2);
    g.stroke();
    // The number lies flat on the floor, reading toward the camera.
    const cx = mx + right * WIDE * 0.29 * SCALE, cy = my + down * DEEP * 0.25 * SCALE;
    g.fillStyle = '#fff6dc';
    g.shadowColor = '#0009';
    g.shadowBlur = 14;
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    g.font = '900 210px Georgia,serif';
    g.fillText(i + 2, cx + 6, cy + 8);
    g.textAlign = 'left';
    g.font = '700 62px Georgia,serif';
    g.fillText('MIN', cx + 20, cy + 44);
    g.restore();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const split = 1 - my / H;
  const panels = [0, 1, 2, 3].map((i) => {
    const deep = i > 1 ? FRONT - MIDDLE : MIDDLE - BACK;
    const geometry = new T.PlaneGeometry(HALF, deep), uv = geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) + (i % 2)) / 2, i > 1 ? uv.getY(k) * split : split + uv.getY(k) * (1 - split));
    const m = new T.Mesh(geometry, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((i % 2 ? 0.5 : -0.5) * HALF, 0.045, MIDDLE + (i > 1 ? 0.5 : -0.5) * deep);
    m.renderOrder = 1;
    scene.add(m);
    return m;
  });
  return {
    update(mix, shot, time) {
      panels.forEach((m, i) => {
        const mine = shot?.zone === i + 2;
        m.visible = mix > 0.02;
        m.material.opacity = mix * mix * (mine ? 1 : shot?.zone ? 0.66 : 0.86);
        m.material.color.setScalar(mine ? 1.35 + 0.12 * Math.sin(time * 4) : 1);
      });
    },
  };
}
