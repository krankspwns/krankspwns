import * as T from '/vendor/three-0.170.0.module.min.js';
import { resolution, limited } from './last-train-resolution.js';
import { face } from './last-train-face.js';
import { character } from './avatars3d/studio.js';

// Timeline is relative to the room clock, including for a late join or reload.
export function procession(canvas, state, out, elapsed, riders) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !limited });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.05, 65);
  scene.background = new T.Color(0x35577b);
  scene.fog = new T.FogExp2(0x354760, out ? 0.022 : 0.018);
  scene.add(new T.HemisphereLight(0xfff7ed, 0xffdacb, 1.65));
  const sun = new T.DirectionalLight(0xffe1ad, 2.1);
  sun.position.set(-4, 6, 5);
  scene.add(sun);
  const cyan = new T.DirectionalLight(0x8fdfff, 1.4);
  cyan.position.set(2, 4, -4);
  scene.add(cyan);
  const gold = 0xd5a65e,
    teal = 0x143e48,
    wood = 0x49252a,
    ink = 0x101c2d,
    cream = 0xffdf91;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const boxGeometry = new T.BoxGeometry(),
    materials = new Map();
  function mat(color) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: 0.55,
          metalness: color === gold ? 0.45 : 0.08,
          emissive: color === cream ? 0xffb73a : 0,
        }),
      );
    return materials.get(color);
  }
  function box(x, y, z, w, h, d, color, parent = scene) {
    const m = new T.Mesh(boxGeometry, mat(color));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function group(x, y, z) {
    const g = new T.Group();
    g.position.set(x, y, z);
    scene.add(g);
    return g;
  }
  const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
  const shutters = [],
    cabins = [],
    trees = [],
    walkers = [];
  let dead = false,
    frame,
    last = 0;
  box(0, -0.14, out ? 7 : 0, 40, 0.22, out ? 16 : 30, wood);
  box(0, 0, out ? 7 : 0, out ? 16 : 3, 0.03, out ? 16 : 29, 0x77243a);
  let backlight;
  if (out) {
    backlight = new T.PointLight(0xffc882, 2, 7);
    backlight.position.set(0, 1.52, 1);
    scene.add(backlight);
    // A vestibule with two brass-framed sliding doors and a moving mountain pass beyond.
    for (const side of [-1, 1]) {
      box(side * 6, 2, -1, 9, 5, 0.3, teal);
      for (let j = 0; j < 5; j++) {
        const x = side * (2.9 + j * 2.65);
        box(x, 2, -0.8, 2.35, 2.4, 0.15, gold);
        box(x, 2, -0.69, 2.2, 2.25, 0.16, 0x214764);
        box(x, 1.93, -0.57, 2.23, 0.065, 0.08, gold);
        box(x, 0.43, -0.68, 2.38, 0.7, 0.22, wood);
      }
      box(side * 1.57, 1.8, -0.8, 0.17, 3.8, 0.45, gold);
      box(side * 1.91, 2, -0.45, 0.12, 1.45, 0.18, cream);
      const door = group(side * 0.75, 0, -1);
      const panel = box(0, 1.75, 0, 1.5, 3.5, 0.15, 0x254758, door);
      box(0, 2.3, 0.1, 1.07, 1.32, 0.1, gold, door);
      box(0, 2.3, 0.17, 0.96, 1.2, 0.08, ink, door);
      box(-side * 0.68, 1.75, 0.12, 0.055, 3.5, 0.06, gold, door);
      box(-side * 0.43, 1.18, 0.2, 0.07, 0.48, 0.14, cream, door);
      for (const x of [-0.61, 0.61]) {
        box(x, 1.73, 0.084, 0.024, 3.3, 0.035, gold, door);
        for (const y of [0.17, 3.28]) box(x, y, 0.105, 0.09, 0.09, 0.04, gold, door).rotation.z = Math.PI / 4;
      }
      for (const y of [0.18, 1, 3.26]) box(0, y, 0.09, 1.22, 0.035, 0.035, gold, door);
      for (const r of [0.24, 0.16])
        box(0, 0.59, 0.1, r, r, 0.04, r === 0.24 ? gold : ink, door).rotation.z = Math.PI / 4;
      const light = box(-side * 0.72, 1.76, 0.18, 0.044, 3.41, 0.046, cream, door);
      shutters.push({ door, panel, side, light });
    }
    box(0, 3.98, -1, 4, 1, 0.4, wood);
    box(0, 3.51, -0.72, 3.33, 0.09, 0.1, gold);
    box(0, 0, -0.48, 3, 0.06, 0.65, gold);
    box(0, -2, -8, 21, 0.6, 14, 0x1a374b);
    for (let i = 0; i < 18; i++) {
      const m = new T.Mesh(new T.ConeGeometry(1.4, 4.6, 8), mat(i % 2 ? 0x244d55 : 0x112c40));
      m.position.set(i, 1, -6 - (i % 4));
      scene.add(m);
      trees.push(m);
    }
  } else {
    box(0, 3.85, -9, 5, 0.2, 9, ink);
    box(0, 2, -13, 8, 5, 0.2, teal);
    for (const side of [-1, 1]) {
      box(side * 1.45, 0.03, -5.8, 0.06, 0.02, 16.4, gold);
      box(side * 2.55, 1.9, -7, 0.2, 4, 17, teal);
      for (let j = 0; j < 6; j++) {
        const z = 0.2 - j * 2.1;
        box(side * 2.4, 1.5, z, 0.14, 3, 1.62, gold);
        box(side * 2.3, 1.45, z, 0.13, 2.9, 1.5, ink);
        const door = group(side * 2.18, 0, z);
        box(0, 1.45, 0, 0.11, 2.9, 1.48, wood, door);
        box(-side * 0.08, 1.9, 0, 0.06, 1.18, 1.1, gold, door);
        box(-side * 0.13, 1.9, 0, 0.05, 1.08, 1, teal, door);
        box(-side * 0.17, 1, -0.5, 0.12, 0.1, 0.28, cream, door);
        box(side * 2.16, 2.3, z + 0.9, 0.16, 0.68, 0.16, cream);
        cabins.push({ door, z });
      }
      for (let j = 0; j < 5; j++) {
        const x = side * (3.65 + j * 2.7);
        box(x, 1.9, 1.35, 2.75, 4, 0.2, teal);
        box(x, 2.25, 1.54, 2.4, 2, 0.12, gold);
        box(x, 2.25, 1.63, 2.24, 1.85, 0.1, 0x385675);
        box(x, 2.25, 1.73, 0.07, 1.85, 0.1, gold);
        box(x, 0.55, 1.8, 2.7, 1.1, 0.5, wood);
        box(x, 0.4, 2.2, 2.7, 0.3, 0.9, 0x93334a);
      }
    }
    // Leave the centre of the car clear for walking.
    const weave = document.createElement('canvas');
    weave.width = 1024;
    weave.height = 448;
    const ctx = weave.getContext('2d');
    const velvet = ctx.createRadialGradient(512, 224, 20, 512, 224, 530);
    velvet.addColorStop(0, '#80233c');
    velvet.addColorStop(1, '#370d26');
    ctx.fillStyle = velvet;
    ctx.fillRect(0, 0, 1024, 448);
    for (let row = 0; row <= 14; row++) {
      for (let x = (row % 2) * 32; x <= 1024; x += 64) {
        ctx.save();
        ctx.translate(x, row * 32);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = '#ec93502e';
        ctx.strokeRect(-22, -22, 44, 44);
        ctx.fillStyle = '#f9ae6759';
        ctx.fillRect(-1.7, -1.7, 3.4, 3.4);
        ctx.restore();
      }
    }
    ctx.translate(512, 190);
    ctx.strokeStyle = '#efb26097';
    for (const r of [80, 85, 98]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, 2 * Math.PI);
      ctx.stroke();
    }
    for (let n = 0; n < 16; n++) {
      ctx.rotate(Math.PI / 8);
      ctx.beginPath();
      ctx.moveTo(0, -(n % 2 ? 54 : 92));
      ctx.lineTo(10, -21);
      ctx.lineTo(0, -9);
      ctx.lineTo(-10, -21);
      ctx.closePath();
      ctx.stroke();
    }
    const tex = new T.CanvasTexture(weave);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const rug = new T.Mesh(new T.PlaneGeometry(19, 8), new T.MeshStandardMaterial({ map: tex }));
    rug.position.set(0, 0.026, 6.4);
    rug.rotation.x = -Math.PI / 2;
    scene.add(rug);
    for (const side of [-1, 1]) {
      for (const offset of [0, 0.13]) {
        box(0, 0.029, 6.4 + side * (3.9 - offset), 18.7, 0.008, 0.035, gold);
        box(side * (9.35 - offset), 0.029, 6.4, 0.035, 0.008, 7.8, gold);
      }
      for (let i = 0; i < 3; i++) {
        const x = side * (2.32 + i * 2.7);
        box(x, 1.9, 1.85, 0.09, 2.7, 0.12, gold);
        box(x, 2.35, 1.96, 0.16, 0.75, 0.14, cream);
      }
      if (state.phase === "morning") continue; // Keep both outer voting lanes clear.
      const table = group(side * 9.5, 0.42, 5.3);
      table.scale.set(0.48, 1, 0.8);
      for (const [h, r, c] of [
        [0, 1.65, wood],
        [0.11, 1.68, gold],
        [0.14, 1.58, teal],
      ]) {
        const top = new T.Mesh(new T.CylinderGeometry(r, r, 0.18, 48), mat(c));
        top.position.y = h;
        top.scale.x = 1.65;
        table.add(top);
      }
    }
  }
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
    : state.players.filter((p) => (out ? p.id === out : p.alive && !p.departed));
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
    const rig = group(0, out ? 0.9 : 0, 0);
    actor.add(rig);
    const w = { rider: riders?.[i], actor, rig, shadow, i, seat, own: p.id === state.meId };
    walkers.push(w);
    character(p.look?.av || 'fox', p.look?.acc)
      .catch(() => character('cat'))
      .then((model) => {
        if (dead) {
          dispose(model.scene);
          return;
        }
        const bounds = new T.Box3().setFromObject(model.scene, true),
          scale = (out ? 1.8 : 1.35) / (bounds.max.y - bounds.min.y);
        model.scene.scale.setScalar(scale);
        model.scene.position.y = -bounds.min.y * scale + 0.04 - (out ? 0.9 : 0);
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
        for (const clip of model.animations)
          if (['Walk', 'Idle'].includes(clip.name)) w[clip.name] = model.mixer.clipAction(clip).play();
      })
      .catch(() => {});
  }
  const quality=resolution();
  let dirty = true;
  const ray = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const point = new T.Vector3();
  function draw(now, still, stageWidth, stageHeight) {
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
    if (out) {
      const open = ease(t, 2, 3.2) - ease(t, 5.6, 6.94);
      const team = canvas.closest('dialog')?.dataset.team;
      const push = reduced ? 0 : ease(t, 1.5, 4.6);
      const glow = team ? (reduced ? 1 : ease(t, 6.96, 7.9)) : 0;
      if (team) {
        backlight.color.setHex(team === 'bad' ? 0xff233d : 0x22ffad);
        backlight.intensity = glow * (10 + (reduced ? 0 : Math.sin(t * 4) * 1.1));
      }
      sun.intensity = 2.1 - glow * 0.85;
      for (const { door, panel, side, light } of shutters) {
        door.position.x = side * (0.75 + open * 1.45);
        if (team) {
          panel.material.emissive.copy(backlight.color).multiplyScalar(0.19 * glow);
          light.material = mat(team === 'bad' ? 0xff6262 : 0x72ffd7);
          light.material.emissive.copy(backlight.color).multiplyScalar(2);
        }
      }
      for (const [i, m] of trees.entries()) m.position.x = ((i * 2.5 + (reduced ? 0 : t * 12)) % 24) - 12;
      camera.position.set(0, 1.95, Math.max(5.8 - push * 0.8, 4 / aspect));
      camera.lookAt(0, 1.65, -0.6);
    } else {
      for (const { door, z } of cabins) door.position.z = z + 1.46 * (ease(t, 0.25, 1.25) - ease(t, 2.9, 4));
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
      let walking = false;
      if (w.rider) {
        const r = w.rider;
        actor.visible = !r.button.hidden;
        ray.setFromCamera({ x: (2 * r.left) / width - 1, y: 1 - (2 * r.top) / height }, camera);
        ray.ray.intersectPlane(floor, actor.position);
        // Project a unit of height at the traveller's feet to match the hit target.
        point.copy(actor.position);
        point.y = 1.35;
        point.project(camera);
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
              : (r.facing ?? Math.atan2(-actor.position.x, camera.position.z - actor.position.z)),
          16,
          dt,
        );
      } else if (out) {
        const walk = ease(t, 0.75, 3.9),
          fly = T.MathUtils.clamp((t - 4.16) / 1.5, 0, 1);
        walking = !reduced && walk < 1 && walk > 0;
        actor.position.set(
          reduced ? 0 : -Math.min(3.5, aspect * 1.45) * (1 - walk),
          0,
          0.76 - 0.9 * walk - fly * 5,
        );
        rig.rotation.y = reduced ? 0 : 1.56 * (1 - ease(t, 3, 4)) + Math.PI * ease(t, 4, 4.5);
        rig.position.y = 0.9 + (reduced ? 0 : fly * (5.4 - 6.6 * fly));
        rig.rotation.z = reduced ? 0 : -fly * 3.4;
        shadow.visible = !fly;
        actor.visible = t < 5.56 && (!reduced || !fly);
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
        w.Walk.weight = walking ? 1 : 0;
        w.Idle.weight = 1 - w.Walk.weight;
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
        w.mixer.update(dt * (walking ? 1.4 : 1));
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
    renderer.render(scene, camera);
  }
  if (!riders) frame = requestAnimationFrame(draw);
  const disposeScene = () => {
    dead = true;
    cancelAnimationFrame(frame);
    dispose(scene);
    renderer.dispose();
    renderer.forceContextLoss();
  };
  return riders ? { draw, dispose: disposeScene } : disposeScene;
}
