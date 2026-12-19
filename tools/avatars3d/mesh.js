// Procedural 3D mesh sculpting primitives, smooth transforms, and geometry helpers.
'use strict';

const { add, sub, scale, dot, cross, norm, lerp, clamp, quatFromEuler, rotateVecByQuat, evalCatmullRom } = require('./math');

function createMesh() {
  return { positions: [], normals: [], uvs: [], indices: [] };
}

function pushVert(m, p, n, uv) {
  const idx = m.positions.length / 3;
  m.positions.push(p[0], p[1], p[2]);
  m.normals.push(n[0], n[1], n[2]);
  m.uvs.push(uv[0], uv[1]);
  return idx;
}

function recomputeNormals(m) {
  const nVerts = m.positions.length / 3;
  const acc = new Float64Array(nVerts * 3);
  for (let i = 0; i < m.indices.length; i += 3) {
    const a = m.indices[i] * 3, b = m.indices[i + 1] * 3, c = m.indices[i + 2] * 3;
    const ax = m.positions[a], ay = m.positions[a + 1], az = m.positions[a + 2];
    const bx = m.positions[b], by = m.positions[b + 1], bz = m.positions[b + 2];
    const cx = m.positions[c], cy = m.positions[c + 1], cz = m.positions[c + 2];
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    acc[a] += nx; acc[a + 1] += ny; acc[a + 2] += nz;
    acc[b] += nx; acc[b + 1] += ny; acc[b + 2] += nz;
    acc[c] += nx; acc[c + 1] += ny; acc[c + 2] += nz;
  }
  // Weld normals across UV seams (identical positions) so spherical/lathe seams have zero crease!
  const seamMap = new Map();
  for (let i = 0; i < nVerts; i++) {
    const px = Math.round(m.positions[i * 3] * 10000);
    const py = Math.round(m.positions[i * 3 + 1] * 10000);
    const pz = Math.round(m.positions[i * 3 + 2] * 10000);
    const key = `${px},${py},${pz}`;
    let entry = seamMap.get(key);
    if (!entry) { entry = [0, 0, 0]; seamMap.set(key, entry); }
    entry[0] += acc[i * 3];
    entry[1] += acc[i * 3 + 1];
    entry[2] += acc[i * 3 + 2];
  }
  m.normals = new Array(nVerts * 3);
  for (let i = 0; i < nVerts; i++) {
    const px = Math.round(m.positions[i * 3] * 10000);
    const py = Math.round(m.positions[i * 3 + 1] * 10000);
    const pz = Math.round(m.positions[i * 3 + 2] * 10000);
    const s = seamMap.get(`${px},${py},${pz}`);
    const n = norm(s);
    m.normals[i * 3] = n[0];
    m.normals[i * 3 + 1] = n[1];
    m.normals[i * 3 + 2] = n[2];
  }
  return m;
}

function transformMesh(m, { pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1] } = {}) {
  const q = quatFromEuler(rot[0], rot[1], rot[2]);
  const nVerts = m.positions.length / 3;
  const invS = [scl[0] ? 1 / scl[0] : 1, scl[1] ? 1 / scl[1] : 1, scl[2] ? 1 / scl[2] : 1];
  const flipWinding = (scl[0] * scl[1] * scl[2]) < 0;
  for (let i = 0; i < nVerts; i++) {
    const p = [m.positions[i * 3] * scl[0], m.positions[i * 3 + 1] * scl[1], m.positions[i * 3 + 2] * scl[2]];
    const rp = rotateVecByQuat(p, q);
    m.positions[i * 3] = rp[0] + pos[0];
    m.positions[i * 3 + 1] = rp[1] + pos[1];
    m.positions[i * 3 + 2] = rp[2] + pos[2];
    const n = [m.normals[i * 3] * invS[0], m.normals[i * 3 + 1] * invS[1], m.normals[i * 3 + 2] * invS[2]];
    const rn = norm(rotateVecByQuat(n, q));
    m.normals[i * 3] = rn[0];
    m.normals[i * 3 + 1] = rn[1];
    m.normals[i * 3 + 2] = rn[2];
  }
  if (flipWinding) {
    for (let i = 0; i < m.indices.length; i += 3) {
      const tmp = m.indices[i + 1];
      m.indices[i + 1] = m.indices[i + 2];
      m.indices[i + 2] = tmp;
    }
  }
  return m;
}

function mergeMeshes(meshes) {
  const out = createMesh();
  for (const m of meshes) {
    if (!m || !m.positions.length) continue;
    const base = out.positions.length / 3;
    for (let i = 0; i < m.positions.length; i++) out.positions.push(m.positions[i]);
    for (let i = 0; i < m.normals.length; i++) out.normals.push(m.normals[i]);
    for (let i = 0; i < m.uvs.length; i++) out.uvs.push(m.uvs[i]);
    for (let i = 0; i < m.indices.length; i++) out.indices.push(m.indices[i] + base);
  }
  return out;
}

function mirrorX(m) {
  const copy = {
    positions: m.positions.slice(),
    normals: m.normals.slice(),
    uvs: m.uvs.slice(),
    indices: m.indices.slice(),
  };
  return transformMesh(copy, { scl: [-1, 1, 1] });
}

// Sculpted sphere with arbitrary deformation callback deform(x, y, z, u, v) -> [x, y, z].
// UV convention: u=0.5 faces +Z (front center of face!), u=0 & u=1 meet at -Z (back of head).
// v=0 is top pole (+Y), v=1 is bottom pole (-Y). That makes painting faces onto a 2D texture effortless!
function makeSculptSphere({ rx = 1, ry = 1, rz = 1, segU = 36, segV = 24, deform = null } = {}) {
  const m = createMesh();
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const phi = v * Math.PI; // 0 (top) -> PI (bottom)
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      // theta=0 at u=0.5 => faces +Z; u=0 and u=1 at -Z.
      // As u goes 0.25 -> 0.5 -> 0.75, x goes -1 -> 0 -> +1 (left-to-right when viewed from front!).
      const theta = (u - 0.5) * Math.PI * 2;
      const sx = sinP * Math.sin(theta);
      const sy = cosP;
      const sz = sinP * Math.cos(theta);
      let p = [sx * rx, sy * ry, sz * rz];
      if (deform) p = deform(p, sx, sy, sz, u, v);
      pushVert(m, p, [sx, sy, sz], [u, v]);
    }
  }
  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Outward CCW winding when viewed from outside (+Z)
      m.indices.push(a, c, b);
      m.indices.push(b, c, d);
    }
  }
  return recomputeNormals(m);
}

// Smooth superellipsoid / rounded squircle box (ideal for cute chibi robot heads, armor plates, boots, packs).
function makeSuperEllipsoid({ rx = 1, ry = 1, rz = 1, n1 = 0.45, n2 = 0.45, segU = 32, segV = 22, deform = null } = {}) {
  const spow = (val, exp) => Math.sign(val) * Math.pow(Math.abs(val), exp);
  return makeSculptSphere({
    rx: 1, ry: 1, rz: 1, segU, segV,
    deform: (_p, sx, sy, sz, u, v) => {
      const phi = v * Math.PI - Math.PI * 0.5; // -PI/2 top? Wait: v=0 => +Y => lat=+PI/2
      const lat = (0.5 - v) * Math.PI;
      const lon = (u - 0.5) * Math.PI * 2;
      const cl = Math.cos(lat), sl = Math.sin(lat);
      const x = rx * spow(cl, n1) * spow(Math.sin(lon), n2);
      const y = ry * spow(sl, n1);
      const z = rz * spow(cl, n1) * spow(Math.cos(lon), n2);
      let p = [x, y, z];
      if (deform) p = deform(p, sx, sy, sz, u, v);
      return p;
    },
  });
}

// Smooth revolved Lathe mesh from profile points [[r, y], ...] (from bottom to top or top to bottom).
// Optional cross-section modulator ringFn(theta, t, r, y) -> [x, y, z].
function makeLathe({ profile, segU = 32, ringFn = null, flip = false } = {}) {
  const m = createMesh();
  const nV = profile.length;
  for (let iv = 0; iv < nV; iv++) {
    const t = iv / Math.max(1, nV - 1);
    const [r, y] = profile[iv];
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = (u - 0.5) * Math.PI * 2;
      let p = ringFn ? ringFn(theta, t, r, y, u) : [r * Math.sin(theta), y, r * Math.cos(theta)];
      pushVert(m, p, [Math.sin(theta), 0, Math.cos(theta)], [u, 1 - t]);
    }
  }
  const stride = segU + 1;
  for (let iv = 0; iv < nV - 1; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (flip) {
        m.indices.push(a, c, b);
        m.indices.push(b, c, d);
      } else {
        m.indices.push(a, b, c);
        m.indices.push(b, d, c);
      }
    }
  }
  return recomputeNormals(m);
}

// Smooth tapered tube along a 3D Catmull-Rom curve (for tails, horns, limbs, flame tongues, armor ribbons, whiskers, robes).
// radiusFn(t, theta) returns scalar radius OR [rx, ry] elliptical cross-section!
function makeTube({ points, segL = 24, segR = 16, radiusFn, capStart = true, capEnd = true, twist = 0 } = {}) {
  const m = createMesh();
  const centers = [];
  const tangents = [];
  for (let i = 0; i <= segL; i++) {
    const t = i / segL;
    centers.push(evalCatmullRom(points, t));
  }
  for (let i = 0; i <= segL; i++) {
    const prev = centers[Math.max(0, i - 1)];
    const next = centers[Math.min(segL, i + 1)];
    tangents.push(norm(sub(next, prev)));
  }

  // Parallel transport frames (Bishop frames) so tubes never pinch or flip!
  const normals = [];
  const binormals = [];
  const t0 = tangents[0];
  let ref = Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let n0 = norm(cross(ref, t0));
  let b0 = norm(cross(t0, n0));
  normals.push(n0);
  binormals.push(b0);
  for (let i = 1; i <= segL; i++) {
    const prevT = tangents[i - 1], curT = tangents[i];
    const axis = cross(prevT, curT);
    const al = Math.hypot(axis[0], axis[1], axis[2]);
    let ni = normals[i - 1];
    if (al > 1e-6) {
      const angle = Math.acos(clamp(dot(prevT, curT), -1, 1));
      const ax = scale(axis, 1 / al);
      const c = Math.cos(angle), s = Math.sin(angle);
      // Rodrigues rotation
      const kdn = dot(ax, ni);
      const kxn = cross(ax, ni);
      ni = norm([
        ni[0] * c + kxn[0] * s + ax[0] * kdn * (1 - c),
        ni[1] * c + kxn[1] * s + ax[1] * kdn * (1 - c),
        ni[2] * c + kxn[2] * s + ax[2] * kdn * (1 - c),
      ]);
    }
    const bi = norm(cross(curT, ni));
    normals.push(ni);
    binormals.push(bi);
  }

  for (let i = 0; i <= segL; i++) {
    const t = i / segL;
    const c = centers[i], N = normals[i], B = binormals[i];
    for (let j = 0; j <= segR; j++) {
      const u = j / segR;
      const theta = u * Math.PI * 2 + twist * t;
      const rad = radiusFn(t, theta);
      const rx = Array.isArray(rad) ? rad[0] : rad;
      const ry = Array.isArray(rad) ? rad[1] : rad;
      const ox = Math.cos(theta) * rx;
      const oy = Math.sin(theta) * ry;
      const p = add(c, add(scale(N, ox), scale(B, oy)));
      const vn = norm(add(scale(N, Math.cos(theta)), scale(B, Math.sin(theta))));
      pushVert(m, p, vn, [u, t]);
    }
  }
  const stride = segR + 1;
  for (let i = 0; i < segL; i++) {
    for (let j = 0; j < segR; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      m.indices.push(a, b, c);
      m.indices.push(b, d, c);
    }
  }
  if (capStart) {
    const ci = pushVert(m, centers[0], scale(tangents[0], -1), [0.5, 0]);
    for (let j = 0; j < segR; j++) m.indices.push(ci, j + 1, j);
  }
  if (capEnd) {
    const base = segL * stride;
    const ci = pushVert(m, centers[segL], tangents[segL], [0.5, 1]);
    for (let j = 0; j < segR; j++) m.indices.push(ci, base + j, base + j + 1);
  }
  return recomputeNormals(m);
}

// Smooth capsule oriented along Y from y=0 to y=length (rounded hemispheres at both ends).
function makeCapsule({ rTop = 0.08, rBot = 0.08, length = 0.25, segU = 18, segV = 14 } = {}) {
  const prof = [];
  const capSteps = Math.max(4, Math.floor(segV / 3));
  // Bottom hemisphere
  for (let i = 0; i <= capSteps; i++) {
    const a = -Math.PI * 0.5 + (i / capSteps) * Math.PI * 0.5;
    prof.push([rBot * Math.cos(a), rBot + rBot * Math.sin(a)]);
  }
  // Mid shaft
  const bodyLen = Math.max(0.002, length - rTop - rBot);
  const midSteps = Math.max(2, Math.floor(segV / 3));
  for (let i = 1; i < midSteps; i++) {
    const t = i / midSteps;
    prof.push([lerp(rBot, rTop, t), rBot + bodyLen * t]);
  }
  // Top hemisphere
  for (let i = 0; i <= capSteps; i++) {
    const a = (i / capSteps) * Math.PI * 0.5;
    prof.push([rTop * Math.cos(a), rBot + bodyLen + rTop * Math.sin(a)]);
  }
  return makeLathe({ profile: prof, segU, flip: false });
}

// Sculpted organic torus / ring (for collars, scarves, robot core rings, halo, cuffs).
function makeTorus({ R = 0.2, r = 0.04, segU = 32, segV = 16, arc = Math.PI * 2, deform = null } = {}) {
  const m = createMesh();
  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    const theta = (u - 0.5) * arc;
    const st = Math.sin(theta), ct = Math.cos(theta);
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const phi = v * Math.PI * 2;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      let p = [(R + r * cp) * st, r * sp, (R + r * cp) * ct];
      if (deform) p = deform(p, theta, phi, u, v);
      const n = norm([cp * st, sp, cp * ct]);
      pushVert(m, p, n, [u, v]);
    }
  }
  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      m.indices.push(a, c, b);
      m.indices.push(b, c, d);
    }
  }
  return recomputeNormals(m);
}

// Sculpted 3D Ear (triangular or almond ear with REAL concave front inner-pocket!).
// Oriented upright along +Y, front facing +Z.
function makeSculptEar({ width = 0.14, height = 0.20, depth = 0.08, tipRound = 0.22, scoop = 0.45, curveBack = 0.03, segU = 18, segV = 14 } = {}) {
  return makeSculptSphere({
    rx: 1, ry: 1, rz: 1, segU, segV,
    deform: (_p, sx, sy, sz, u, v) => {
      // Remap sphere [-1..1] y -> [0..1] height
      const h = (sy + 1) * 0.5;
      // Width tapers nicely toward tip with slight fullness at lower third
      const wFactor = Math.pow(1 - Math.pow(h, 1.35) * (1 - tipRound), 0.72) * (0.82 + 0.28 * Math.sin(h * Math.PI));
      const dFactor = (1 - h * 0.65);
      let x = sx * width * 0.5 * wFactor;
      let y = h * height;
      let z = sz * depth * 0.5 * dFactor;
      // Scoop out front pocket (sz > 0) smoothly so inner ear sits cleanly inside!
      if (sz > 0) {
        const pocket = Math.pow(Math.sin(clamp(h * 1.15 - 0.08, 0, 1) * Math.PI), 0.9) * Math.max(0, 1 - sx * sx * 1.5);
        z -= pocket * depth * scoop * sz;
      }
      // Subtle organic backward sweep toward the tip
      z -= h * h * curveBack;
      return [x, y, z];
    },
  });
}

// Sculpted 3D Feather / Flame / Wing-blade petal (double-sided volumetric curved blade with ridge).
function makeBlade({ length = 0.25, width = 0.08, thickness = 0.02, bendZ = 0.05, bendX = 0, curl = 0, segL = 14, segW = 8 } = {}) {
  const m = createMesh();
  // Cross section around a lens/diamond profile at each length station
  const ringPts = segW;
  for (let i = 0; i <= segL; i++) {
    const t = i / segL;
    // Taper smoothly at base and sharply at tip
    const w = width * Math.sin(Math.pow(t, 0.65) * Math.PI) * (1 - 0.15 * t);
    const th = thickness * Math.sin(Math.pow(t, 0.55) * Math.PI) * (1 - 0.45 * t);
    const cy = t * length;
    const cz = bendZ * t * t + curl * Math.sin(t * Math.PI * 1.3) * t;
    const cx = bendX * t * t;
    for (let j = 0; j <= ringPts; j++) {
      const u = j / ringPts;
      const a = u * Math.PI * 2;
      const lx = Math.cos(a) * w * 0.5;
      // Crisp central spine ridge
      const lz = Math.sin(a) * th * 0.5 * (1 + 0.35 * (1 - Math.abs(Math.cos(a))));
      pushVert(m, [cx + lx, cy, cz + lz], [Math.cos(a), 0, Math.sin(a)], [u, t]);
    }
  }
  const stride = ringPts + 1;
  for (let i = 0; i < segL; i++) {
    for (let j = 0; j < ringPts; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      m.indices.push(a, c, b);
      m.indices.push(b, c, d);
    }
  }
  return recomputeNormals(m);
}

// Sculpted faceted gem (diamond/octahedron/emerald cut).
function makeGem({ rx = 0.04, ry = 0.06, rz = 0.025, sides = 6 } = {}) {
  const m = createMesh();
  const top = [0, ry, 0], bot = [0, -ry, 0];
  const ring = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    ring.push([Math.sin(a) * rx, 0, Math.cos(a) * rz]);
  }
  const addTri = (p0, p1, p2) => {
    const n = norm(cross(sub(p1, p0), sub(p2, p0)));
    const i0 = pushVert(m, p0, n, [0.5, 0.5]);
    const i1 = pushVert(m, p1, n, [0.5, 0.5]);
    const i2 = pushVert(m, p2, n, [0.5, 0.5]);
    m.indices.push(i0, i1, i2);
  };
  for (let i = 0; i < sides; i++) {
    const a = ring[i], b = ring[(i + 1) % sides];
    addTri(top, a, b);
    addTri(bot, b, a);
  }
  return m;
}

module.exports = {
  createMesh, pushVert, recomputeNormals, transformMesh, mergeMeshes, mirrorX,
  makeSculptSphere, makeSuperEllipsoid, makeLathe, makeTube, makeCapsule, makeTorus,
  makeSculptEar, makeBlade, makeGem,
};
