// A cutaway sleeper car. Recycle five bays around the camera, regardless of party size.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { resolution, limited } from './last-train-resolution.js';
import { character } from './avatars3d/studio.js';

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
function gradient(c, h, ...colors) {
  const g = c.createLinearGradient(0, 0, 0, h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function frame(c, x, y, w, h, r = 8) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.stroke();
}
function wallpaper(c, w, h) {
  c.fillStyle = gradient(c, h, '#081522', '#236165', '#173743', '#29161d', '#170e18');
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#efbf692e';
  c.lineWidth = 2;
  for (let y = 0; y < 460; y += 48)
    for (let x = -32; x < w + 40; x += 64) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 32, y - 24);
      c.lineTo(x + 64, y);
      c.stroke();
      c.fillStyle = '#ffdb8f55';
      c.fillRect(x - 2, y - 2, 4, 4);
    }
  c.fillStyle = gradient(c, h, '#27131d', '#a05836', '#271320');
  c.fillRect(0, 450, w, h);
  for (let x = 0; x < w; x += 128) {
    c.strokeStyle = '#160e18';
    c.lineWidth = 10;
    frame(c, x + 10, 469, 108, 250);
    c.strokeStyle = '#c0814a';
    c.lineWidth = 2;
    frame(c, x + 15, 474, 98, 240);
  }
  c.fillStyle = '#e1a95d';
  for (const y of [36, 45, 442, 451, 735]) c.fillRect(0, y, w, 4);
}
function night(c, w, h) {
  c.fillStyle = gradient(c, h, '#06102d', '#334981', '#81b7db', '#272845');
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#fffae3';
  for (let i = 0; i < 160; i++) c.fillRect((i * 127) % w, (i * i * 17) % 300, 2, 2);
  c.shadowColor = '#b8faff';
  c.shadowBlur = 50;
  c.beginPath();
  c.arc(840, 138, 58, 0, 7);
  c.fill();
  c.shadowBlur = 0;
  for (let j = 0; j < 3; j++) {
    c.fillStyle = ['#425889', '#203252', '#0a1b37'][j];
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 4)
      c.lineTo(
        x,
        285 + j * 68 + 46 * Math.sin(0.013 * x + j * 2) + 16 * Math.sin(0.035 * x) + 6 * Math.sin(0.4 * x),
      );
    c.lineTo(w, h);
    c.fill();
  }
  c.fillStyle = '#ffcf72';
  for (let i = 0; i < 52; i++) c.fillRect(15 * i + ((i * i) % 33), 365 + ((i * i) % 32), 5, 3);
}
function dispose(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
  });
}
export function carriage(canvas, reduced, signs) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !limited, alpha: false });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 2, 0.08, 28);
  scene.background = new T.Color(0x0c101e);
  scene.add(new T.HemisphereLight(0xfff5ee, 0xffcad0, 1.28));
  let rimLight;
  for (const [color, power, x, y, z] of [
    [0xffdebb, 2.1, -4, 5, 4],
    [0x86d9ff, 3, 2, 3, -3],
  ]) {
    const sun = new T.DirectionalLight(color, power);
    sun.position.set(x, y, z);
    scene.add(sun);
    if (z<0) rimLight=sun;
  }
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
  const wall = texture(1024, 768, wallpaper),
    sky = texture(1024, 512, night);
  const runner = texture(512, 512, (c, w, h) => {
    c.fillStyle = gradient(c, h, '#21121f', '#821939', '#a62b42', '#6a1933', '#170f1b');
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64)
      for (let y = 64; y < 450; y += 64) {
        c.save();
        c.translate(x, y);
        c.rotate(0.785);
        c.strokeStyle = '#f7b56a35';
        frame(c, -17, -17, 34, 34);
        c.restore();
      }
    c.fillStyle = '#e3ab60';
    for (const y of [61, 68, 442, 449]) c.fillRect(0, y, w, 3);
  });
  const doorArt = texture(384, 640, (c, w, h) => {
    c.fillStyle = gradient(c, h, '#28131a', '#9c5031', '#70321f', '#301525');
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i++) {
      c.fillStyle = 'rgba(42,12,5,' + (0.08 + 0.06 * Math.sin(i * 0.61)) + ')';
      c.fillRect(i, 0, 1, h);
    }
    c.strokeStyle = '#df9f50';
    c.lineWidth = 5;
    frame(c, 14, 13, 356, 615, 20);
    for (const [y, height] of [
      [38, 326],
      [396, 200],
    ]) {
      c.fillStyle = '#361c22';
      c.fillRect(38, y, 308, height);
      frame(c, 39, y, 306, height);
      c.strokeStyle = '#956235';
      frame(c, 50, y + 12, 284, height - 24);
    }
    c.save();
    c.translate(192, 196);
    c.rotate(0.785);
    c.strokeStyle = '#efb55d';
    frame(c, -83, -83, 166, 166);
    frame(c, -70, -70, 140, 140);
    c.restore();
  });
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
  function lamp(g, x, y, z) {
    box(g, brass, x, y, z, 0.23, 0.59, 0.14);
    box(g, new T.MeshBasicMaterial({ color: 0xffedab }), x, y, z + 0.08, 0.16, 0.41, 0.1);
    box(g, glow, x, y, z + 0.16, 1.8, 2.1);
  }
  function shell(g, w) {
    box(g, wall, 0, 1.65, 0, w, 3.3);
    box(g, runner, 0, 0, 2, w, 4).rotation.x = -Math.PI / 2;
    for (const y of [0.07, 3.2]) box(g, wood, 0, y, 0.055, w, 0.14, 0.14);
    box(g, brass, 0, 1.33, 0.05, w, 0.043, 0.09);
    box(g, ebony, 0, 3.5, 1.8, w, 0.38, 4);
  }
  const hall = group(scene),
    room = group(scene);
  const bays = Array.from({ length: 5 }, () => {
    const g = group(hall);
    shell(g, bay);
    box(g, ebony, 0, 1.36, 0.15, 1.93, 2.72, 0.1);
    for (const s of [-1, 1]) {
      box(g, brass, s * 0.93, 1.37, 0.24, 0.074, 2.74, 0.12);
      box(g, wood, s * 2.13, 1.65, 0.1, 0.14, 3.3, 0.23);
    }
    box(g, brass, 0, 2.73, 0.21, 2.03, 0.085, 0.19);
    lamp(g, -1.58, 2.05, 0.24);
    const door = group(g, 0, 0, 0.27);
    box(door, doorArt, 0, 1.34, 0, 1.79, 2.68);
    box(door, brass, 0.67, 1.24, 0.06, 0.085, 0.39, 0.1);
    const sign = group(door, 0, 1.77, 0.03);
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
  shell(room, 10);
  box(room, brass, 0, 1.93, 0.15, 3.68, 1.98, 0.19);
  box(room, sky, 0, 1.93, 0.26, 3.56, 1.86);
  for (const s of [-1, 1]) {
    box(room, wood, s * 0.72, 1.94, 0.29, 0.055, 1.89, 0.06);
    for (let i = 0; i < 6; i++)
      box(
        room,
        i % 2 ? 0x78223b : 0x48152e,
        s * (1.63 + 0.11 * i),
        1.9,
        0.36 + (i % 2) * 0.06,
        0.15,
        2.26,
        0.18,
      ).rotation.z = s * 0.095;
    box(room, brass, s * 2, 1.48, 0.54, 0.77, 0.09, 0.07);
    lamp(room, 2.63 * s, 2.09, 0.3);
    box(room, wood, s * 3.29, 1.7, 0.14, 0.19, 3.4, 0.31);
    box(room, ebony, s * 3.58, 0.7, 0.85, 0.94, 1.4, 1.6);
    box(room, brass, s * 3.58, 1.4, 0.85, 1, 0.05, 1.66);
  }
  box(room, wood, 0, 0.22, 0.68, 4.4, 0.44, 1);
  box(room, 0x1a4754, 0, 0.69, 0.41, 4.3, 0.69, 0.26);
  for (let i = -3; i <= 3; i++) box(room, 0x27606a, i * 0.595, 0.49, 0.85, 0.583, 0.17, 0.68);
  box(room, brass, 0, 0.31, 1.19, 4.3, 0.035, 0.05);
  const cushion = group(room, 1.46, 0.85, 0.8);
  cushion.rotation.z = -0.2;
  box(cushion, brass, 0, 0, 0, 0.86, 0.67, 0.28);
  box(cushion, 0x933251, 0, 0, 0, 0.81, 0.62, 0.31);
  box(cushion, brass, 0, 0, 0.16, 0.14, 0.14, 0.018).rotation.z = Math.PI / 4;
  for (const y of [0.4, 1.04]) {
    box(room, wood, 3.58, y, 1.66, 0.86, 0.55, 0.04);
    box(room, brass, 3.58, y, 1.71, 0.31, 0.05, 0.06);
  }
  // A sliding compartment door on the right of the window seat.
  const jamb = group(room, 2.5, 0, 1.03);
  jamb.rotation.y = -0.46;
  box(jamb, ebony, 0, 1.5, 0, 1.94, 3, .12);
  box(jamb, 0x214653, 0, 1.57, .07, 1.7, 2.62);
  box(jamb, brass, 0, 1.09, .08, 1.7, .05);
  for (const side of [-1,1]) box(jamb, brass, .92*side, 1.49, .16, .08, 2.98, .1);
  box(jamb, brass, 0, 2.96, .16, 1.92, .08, .1);
  const leaf = group(jamb,0,0,.14);
  box(leaf,doorArt,0,1.46,0,1.8,2.92);
  box(leaf,brass,-.65,1.18,.09,.09,.43,.09);
  box(leaf,brass,-.52,1.24,.16,.32,.06,.08);
  // Four connected sections flank the original window seat. Build them only
  // for passengers who actually open their cabin search.
  let wings,
    walkX = 0;
  function furnish() {
    wings = group(room);
    const teal = 0x245760,
      wine = 0x842941,
      ivory = 0xffe1af;
    for (const i of [-2, -1, 1, 2]) {
      const g = group(wings, 10 * i);
      shell(g, 10);
      const panel = (x, y, w, h, color, z = 0.68, d = 0.4) => box(g, color, x, y, z, w, h, d);
      const round = (x, y, r, h, color, z = 0.95) => {
        const mesh = new T.Mesh(new T.CylinderGeometry(r, r, h, 20), material(color));
        mesh.position.set(x, y, z);
        g.add(mesh);
        return mesh;
      };
      function luggage(x, y, w, color) {
        panel(x, y, w, 0.68, color, 0.93, 0.64);
        for (const side of [-1, 1]) panel(x + side * w * 0.32, y, 0.085, 0.7, brass, 1.26, 0.05);
        panel(x, y + 0.38, 0.32, 0.08, ebony, 1.06, 0.12);
        panel(x, y, 0.13, 0.15, brass, 1.27, 0.04);
      }
      for (const side of [-1, 1]) {
        panel(side * 3.57, 1.65, 0.19, 3.3, wood, 0.16, 0.25);
        lamp(g, side * 3.12, 2.16, 0.23);
      }
      panel(0, 2.72, 1.16, 0.43, brass, 0.14, 0.1);
      panel(0, 2.72, 1.08, 0.36, ebony, 0.21, 0.05);
      for (let n = -1; n <= 1; n++) panel(n * 0.27, 2.72, 0.11, 0.11, brass, 0.25, 0.03).rotation.z = 0.785;
      if (i === -2) {
        for (const x of [-2.65, -0.76, 0.76, 2.65]) panel(x, 1.35, 0.12, 2.7, wood);
        for (const x of [-1.7, 1.7]) {
          panel(x, 2.68, 2, 0.13, wood);
          panel(x, 1.13, 1.85, 0.09, brass);
        }
        round(-1.7, 1.56, 0.54, 0.7, wine);
        round(-1.7, 1.93, 0.57, 0.085, brass);
        panel(1.7, 2.4, 0.14, 0.37, brass);
        panel(1.7, 1.78, 0.84, 1.14, teal);
        for (const side of [-1, 1]) {
          panel(1.7 + side * 0.49, 1.88, 0.23, 0.88, teal).rotation.z = side * 0.21;
          panel(-1.7 + side * 0.24, 0.44, 0.36, 0.84, ebony);
          panel(-1.7 + side * 0.24, 0.16, 0.4, 0.32, wood, 1.02, 0.58);
        }
        luggage(1.7, 0.36, 1.57, wine);
      } else if (i === -1) {
        panel(0, 0.49, 5.25, 0.98, wood);
        panel(0, 1.02, 5.55, 0.09, brass, 0.86, 1.15);
        panel(-1.77, 1.61, 1.75, 0.12, wood);
        for (let k = 0; k < 7; k++) {
          const h = 0.52 + 0.12 * (k % 3),
            x = -2.4 + k * 0.2;
          panel(x, 1.68 + h / 2, 0.17, h, [wine, teal, ivory][k % 3]);
          panel(x, 1.82, 0.17, 0.03, brass, 0.9, 0.03);
        }
        round(1.78, 2.02, 0.52, 0.15, brass).rotation.x = Math.PI / 2;
        round(1.78, 2.02, 0.45, 0.16, ivory, 1).rotation.x = Math.PI / 2;
        panel(1.78, 2.16, 0.04, 0.32, ebony, 1.1, 0.03);
        panel(1.91, 2.03, 0.28, 0.04, ebony, 1.1, 0.03);
        for (let j = 0; j < 4; j++)
          panel(-1.66, 1.1 + 0.047 * j, 0.94, 0.04, ivory, 1, 0.54).rotation.y = j * 0.16;
        panel(-1.7, 1.21, 0.14, 0.21, wine, 1.3, 0.05);
        panel(1.7, 0.55, 1.5, 0.56, ebony, 0.92, 0.11);
        panel(1.7, 0.55, 0.42, 0.08, brass, 1, 0.1);
      } else if (i === 1) {
        for (const side of [-1, 1]) {
          const x = side * 1.68;
          for (const dx of [-0.95, 0.95]) panel(x + dx, 0.86, 0.07, 1.62, brass);
          for (const y of [0.22, 1.45]) panel(x, y, 2.07, 0.11, wood, 0.82, 0.83);
        }
        round(-1.68, 1.85, 0.34, 0.66, teal);
        round(-1.68, 2.2, 0.37, 0.08, brass);
        round(1.68, 1.8, 0.44, 0.56, ivory);
        round(1.68, 2.1, 0.32, 0.09, brass);
        round(1.68, 2.19, 0.08, 0.1, ebony);
        panel(1.15, 1.94, 0.15, 0.52, ivory).rotation.z = 0.8;
        round(-1.68, 0.39, 0.72, 0.13, brass);
        for (const x of [-2, -1.4]) round(x, 0.63, 0.18, 0.35, ivory);
        for (let j = 0; j < 6; j++)
          panel(1.68, 0.35 + 0.1 * j, 1.24 + j * 0.05, 0.085, j % 2 ? brass : wood, 0.87, 0.72);
      } else {
        panel(-1.8, 1.77, 1.74, 0.12, wood);
        for (let j = 0; j < 3; j++) panel(-1.87, 1.92 + j * 0.16, 1.2, 0.14, j % 2 ? teal : ivory);
        panel(1.75, 1.54, 1.84, 0.09, brass);
        luggage(1.75, 1.95, 1.12, teal);
        panel(0, 0.38, 5.4, 0.69, wood);
        panel(0, 0.8, 5.4, 0.23, ivory);
        panel(-1.42, 0.95, 2.29, 0.21, wine, 0.94, 0.86);
        panel(-1.42, 0.72, 2.29, 0.57, wine, 1.35, 0.08);
        panel(-1.42, 0.52, 2.29, 0.05, brass, 1.41, 0.05);
        luggage(1.75, 0.38, 1.53, wood);
      }
    }
  }
  // Private cutaway facing the inside of the door. The contact microphone
  // follows the hand, then seats flush against the angled wood panel.
  let listeningSet, pickup, socket, indicator, earpiece, wire;
  function buildListeningSet() {
    listeningSet = group(scene);
    shell(listeningSet, 10);
    box(listeningSet, brass, -1.65, 1.86, 0.16, 3.04, 1.96, 0.14);
    box(listeningSet, sky, -1.65, 1.86, 0.25, 2.91, 1.83);
    for (const x of [-3.02, -0.28]) {
      for (let i = 0; i < 4; i++)
        box(listeningSet, i % 2 ? 0x7d2039 : 0x48152e, x + i * 0.07, 1.93, 0.34 + i * 0.03, 0.16, 2.26, 0.16);
    }
    box(listeningSet, wood, -1.65, 0.4, 0.65, 3.23, 0.8, 0.95);
    box(listeningSet, 0x245760, -1.65, 0.83, 0.65, 3.25, 0.15, 0.99);
    lamp(listeningSet, 0.54, 2.1, 0.32);
    const door = group(listeningSet, 1.85, 0, 1.54);
    door.rotation.y = -0.95;
    box(door, ebony, 0, 1.52, -0.12, 2.6, 3.04, 0.22);
    box(door, doorArt, 0, 1.44, 0.015, 2.21, 2.88);
    for (const side of [-1, 1]) box(door, brass, side * 1.15, 1.47, 0.02, 0.085, 2.94, 0.12);
    box(door, brass, 0, 2.92, 0.02, 2.38, 0.085, 0.12);
    box(door, brass, 0.77, 1.18, 0.085, 0.1, 0.47, 0.13);
    box(door, brass, 0.64, 1.24, 0.18, 0.34, 0.065, 0.09);
    socket = group(door, 0, 0.93, 0.19);
    pickup = group(listeningSet);
    function disc(parent, color, radius, depth, z) {
      const part = new T.Mesh(new T.CylinderGeometry(radius, radius, depth, 32), material(color));
      part.rotation.x = Math.PI / 2;
      part.position.z = z;
      parent.add(part);
      return part;
    }
    disc(pickup, ebony, 0.25, 0.08, -0.12);
    disc(pickup, brass, 0.244, 0.145, -0.025);
    disc(pickup, 0x153e46, 0.208, 0.05, 0.061);
    disc(pickup, brass, 0.151, 0.028, 0.092);
    disc(pickup, ebony, 0.127, 0.04, 0.116);
    indicator = disc(pickup, new T.MeshBasicMaterial({ color: 0x89fbd1 }), 0.081, 0.025, 0.146);
    earpiece = group(listeningSet);
    disc(earpiece, brass, 0.126, 0.075, 0);
    disc(earpiece, ebony, 0.092, 0.05, 0.05);
    const cable = new T.BufferGeometry();
    cable.setAttribute('position', new T.BufferAttribute(new Float32Array(25 * 3), 3));
    wire = new T.Line(cable, new T.LineBasicMaterial({ color: 0xffc976 }));
    wire.frustumCulled = false;
    listeningSet.add(wire);
  }
  const contact = new T.Vector3();
  function holdReceiver(actor, model, t) {
    const press = smooth((t - 0.69) / 0.31);
    if (model.arm) {
      model.rest = model.arm.quaternion.clone();
      model.arm.rotateX(-1.22 * press);
      model.arm.rotateZ(0.36 * press);
    }
    if (model.hand) model.hand.getWorldPosition(pickup.position);
    else pickup.position.copy(actor.position).add(contact.set(0.35, 0.56, 0.25));
    socket.getWorldPosition(contact);
    pickup.position.lerp(contact, press);
    pickup.rotation.y = -0.95 * press;
    pickup.scale.setScalar(0.72 + 0.28 * press);
    indicator.material.color.setHex(t >= 1 ? 0x63ffbf : 0xffb846);
    earpiece.position.copy(actor.position);
    earpiece.position.y = 1.02;
    earpiece.position.z += 0.48;
    earpiece.position.x += 0.04;
    const points = wire.geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const u = i / (points.count - 1);
      contact.lerpVectors(earpiece.position, pickup.position, u);
      points.setXYZ(
        i,
        contact.x,
        contact.y - 0.54 * Math.sin(Math.PI * u),
        contact.z + 0.19 * Math.sin(Math.PI * u),
      );
    }
    points.needsUpdate = true;
  }
  // Keep the lens in world space so every avatar carries the same size tool.
  let searchGlass;
  const aim = new T.Vector3(), wrist = new T.Quaternion();
  const actors = [group(scene), group(scene)];
  let dead = false;
  const shadows = actors.map(g=>{
    const patch=box(g, shade, 0, 0.012, 0, 1.7, 0.87);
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
    const bounds = new T.Box3().setFromObject(m.scene, true);
    const scale = 1.45 / (bounds.max.y - bounds.min.y);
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
    m.scene.scale.setScalar(scale);
    m.scene.position.y = -bounds.min.y * scale;
    g.model = m;
    g.add(m.scene);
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
  let clock=0, lead=0, scale=1;
  let width,
    height,
    stride = 0,
    yaw = 0;
  function draw({
    active=false,
    live,
    approach,
    cabin,
    searchProgress = 0,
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
    if (!w || !h) return;
    const nextScale=quality(active && !reduced);
    if (width !== w || height !== h || scale!==nextScale) {
      scale=nextScale;
      width = w;
      height = h;
      const factor = Math.min(devicePixelRatio, 1.65, Math.sqrt(1250000 / (w * h)));
      renderer.setSize(w * factor * scale, h * factor * scale, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const index = Math.round(pos),
      at = (i) => people[((i % people.length) + people.length) % people.length],
      target = at(index);
    if (!reduced) clock+=dt;
    const sweep = Math.sin(clock*1.65);
    rimLight.position.x=2+3*sweep;
    rimLight.intensity=2.55+.45*Math.cos(clock*3.3);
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
    const atDoor = approach != null;
    const tDoor = reduced ? (approach >= 1 ? 1 : 0.98) : approach;
    if (atDoor && !listeningSet) buildListeningSet();
    if (listeningSet) listeningSet.visible = atDoor;
    room.visible = inside && !atDoor;
    leaf.position.x = 1.74 * opening;
    if (cabin && !wings) furnish();
    if (wings) wings.visible = !!cabin;
    const destination = cabin ? (cabin.zone - 2) * 10 : 0;
    const direction = Math.sign(destination - walkX);
    if (!cabin || reduced) walkX = destination;
    else walkX += direction * Math.min(Math.abs(destination - walkX), dt * 18.5);
    room.position.x = -walkX;
    const pin = cabin?.pending?.spot;
    // Follow the server's two-second search even if polling replaces the cabin.
    const slot = pin == null ? -1 : pin % (cabin.legacy ? 4 : 3);
    const side = slot % 2 ? 1 : -1;
    const low = slot >= 2;
    const t = searchProgress;
    const scan = Math.sin(t * Math.PI * 6);
    const study = slot < 0 || reduced ? 0 : smooth((t-.16)/.16) * smooth((.94-t)/.13);
    const travel = slot < 0 || reduced ? 0 : smooth(t/.24) * smooth((1-t)/.21);
    const reach = side * travel * 1.38;
    if (searchGlass) searchGlass.visible = false;
    if (cabin && !reduced && (direction || travel)) {
      walking = direction ? 1 : 1 - smooth(travel);
      turn = direction ? direction * 1.44 : side * (t > .9 ? -1.3 : 1.63 + .15*scan);
    }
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
    const walkToDoor = atDoor ? smooth(tDoor / 0.71) : 0;
    if (atDoor) {
      walking = tDoor < 0.7 ? 1 : 0;
      turn = 1.49 + 0.46 * walkToDoor;
    }
    const x = crossing ? 2.38 * crossing : atDoor ? -1.86 + 2.68 * walkToDoor : visit ? -0.93 : reach;
    actors[0].position.set(
      x + lunge * (attack ? 0.89 : 0.31),
      0,
      crossing ? 2.1 - .62 * crossing ** 4 : atDoor ? 2.45 - 0.54 * walkToDoor : inside ? 2.1 - .42*travel : 1.55 - opening * 1.15,
    );
    stride = T.MathUtils.damp(stride, walking, 19, dt);
    yaw = T.MathUtils.damp(yaw, inside && !cabin && !atDoor && !crossing ? (visit ? 0.82 : 0) : turn, 17, dt);
    actors[0].rotation.y = yaw;
    actors[0].rotation.z =
      -lunge * 0.23 - side * study * (low ? .17 : .05);
    actors[0].rotation.x = study * (low ? .43 : -.1) + study * scan * .055;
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
      const shadeX = -.19*sweep;
      shadows[i].position.set(shadeX*Math.cos(g.rotation.y),.012,shadeX*Math.sin(g.rotation.y));
      shadows[i].scale.x=1.7+Math.abs(shadeX);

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
        const paw = m.paws[side > 0 ? 1 : 0];
        if (paw) {
          m.searching = paw;
          paw.pose.copy(paw.arm.quaternion);
          aim.set(-side * .23, (low ? -.33 : .65) + .31 * scan, 1).normalize();
          paw.arm.quaternion.slerp(wrist.setFromUnitVectors(paw.axis, aim), study);
          if (!searchGlass) {
            searchGlass = glass.clone();
            box(searchGlass, 0x892739, 0, .07, 0, .08, .19, .072);
            box(searchGlass, 0xfffbd7, -.09, .61, .01, .12, .036).rotation.z = .68;
            scene.add(searchGlass);
          }
          searchGlass.visible = true;
          paw.hand.getWorldPosition(searchGlass.position);
          searchGlass.rotation.z = -side * ((low ? 1.17 : .62) + .24 * scan);
          searchGlass.scale.setScalar(study);
        }
      }
      if (!i && atDoor) holdReceiver(g, m, tDoor);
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
    const zoom = reduced ? 0 : impact * 0.49 + opening * 0.58;
    lead=T.MathUtils.damp(lead,inside||reduced ? 0 : Math.sin(turn)*stride*.48,7,dt);
    camera.position.set(
      inside ? 0 : -0.94+lead*.5,
      inside ? 2.05 : 2.21,
      (inside ? 6.54 : 6.85) + Math.max(0, 1.55 - w / h) * 1.55 - zoom,
    );
    if (atDoor) {
      const close = reduced ? 0 : smooth((tDoor - 0.47) / 0.53);
      camera.position.set(-0.35, 1.65, 6.65 - 0.71 * close + Math.max(0, 1.58 - w / h) * 2);
      camera.lookAt(0.35 + 0.18 * close, 1.1, 1.72);
    } else camera.lookAt(inside ? 0 : lead, 1.14, inside ? 1.65 : 1.23);
    renderer.render(scene, camera);
    if (signs) placeSigns(w, h);
    return actors.every((g) => !g.visible || g.model);
  }
  return {
    draw,
    dispose() {
      dead = true;
      signs?.replaceChildren();
      dispose(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
