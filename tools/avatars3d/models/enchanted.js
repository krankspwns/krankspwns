// The Enchanted set. Same half-metre art units and joints as immortals.js, with colour blended per vertex.
'use strict';
module.exports = ({ T, group, mesh, ball, sweep, line, mirror, tor, star,
  bind, limb, material, ink, gold, honey, spark, sides, pi }) => {
  const V = T.Vector3, tau = 2 * pi;
  const hex = (c) => new T.Color(c), mix = (a, b, t) => hex(a).lerp(hex(b), Math.max(0, Math.min(1, t)));
  const ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // Finishes for painted surfaces; the colour comes from the vertices.
  const satin = material(0xffffff, .02, .42), silk = material(0xffffff, .04, .34), skin = (() => { const m = material(0xffffff, 0, .72); m.emissive.set(0x4a2c26); return m; })(), wet = material(0xffffff, .12, .2);

  const round = [new T.SphereGeometry(1, 11, 7), new T.SphereGeometry(1, 20, 12)];
  const bead = (p, m, x, y, z, w, h = w, d = w, fine = 1) => { const o = mesh(p, round[fine], m, x, y, z); o.scale.set(w, h, d); return o; };

  // Colour every vertex from its place in the parent's space.
  function tint(o, fn) {
    o.updateMatrix();
    const pos = o.geometry.attributes.position, v = new V(), out = new Float32Array(pos.count * 3);
    o.geometry = o.geometry.clone();
    for (let i = 0; i < pos.count; i++) {
      const c = fn(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrix));
      out.set([c.r, c.g, c.b], i * 3);
    }
    o.geometry.setAttribute('color', new T.BufferAttribute(out, 3));
    return o;
  }
  // A surface from at(u, v) with its own colours. Closed in u when wrap is set, and always two-sided.
  function sheet(p, m, nu, nv, at, colour, { wrap = false, thick = .012 } = {}) {
    const pos = [], col = [], uv = [], idx = [], w = nu + 1, pts = [], nor = [];
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
      const u = j / nu, v = i / nv, e = 1e-3, c = at(u, v);
      const du = at(u + e, v).sub(at(u - e, v)), dv = at(u, Math.min(1, v + e)).sub(at(u, Math.max(0, v - e)));
      const n = du.cross(dv);
      pts.push(c); nor.push(n.lengthSq() > 1e-14 ? n.normalize() : new V(0, 1, 0));
    }
    const count = pts.length;
    for (const side of [1, -1]) pts.forEach((c, k) => {
      const q = c.clone().addScaledVector(nor[k], side * thick / 2), h = colour((k % w) / nu, Math.floor(k / w) / nv, side);
      pos.push(q.x, q.y, q.z); col.push(h.r, h.g, h.b); uv.push((k % w) / nu * 5, Math.floor(k / w) / nv * 2);
    });
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
      const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
      idx.push(a, b, c, b, d, c, a + count, c + count, b + count, b + count, c + count, d + count);
    }
    // Close the rim so the edge has a visible thickness.
    const rim = [];
    for (let j = 0; j <= nu; j++) rim.push(nv * w + j);
    if (!wrap) { for (let i = nv - 1; i >= 0; i--) rim.push(i * w + nu); for (let i = 1; i < nv; i++) rim.unshift((nv - i) * w); }
    for (let i = 1; i < rim.length; i++) { const a = rim[i - 1], b = rim[i]; idx.push(a, b, a + count, b, b + count, a + count); }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    if (wrap) { // one smooth normal along the closing seam
      const g = geo.attributes.normal;
      for (let k = 0; k < pts.length * 2; k += w) { const a = k, b = k + nu, m = new V(g.getX(a) + g.getX(b), g.getY(a) + g.getY(b), g.getZ(a) + g.getZ(b)).normalize(); g.setXYZ(a, m.x, m.y, m.z); g.setXYZ(b, m.x, m.y, m.z); }
    }
    return mesh(p, geo, m);
  }
  const lock = (p, pts, fn, seg, n = 10, m = silk) => tint(sweep(p, m, pts, seg ?? pts.length * 4, n), fn);
  // One lock of hair lying on the skull. Points are [x, y, z, half width, thickness]; it always faces outwards.
  const CX = -.07, SK = [.70, .635, .655];
  function strand(p, pts, tone, { seg = pts.length * 3, n = 8, repeat = 1.5 } = {}) {
    const c = new T.CatmullRomCurve3(pts.map((a) => new V(a[0], a[1], a[2]))), r = new T.CatmullRomCurve3(pts.map((a) => new V(a[3], a[4], 0)));
    const pos = [], col = [], uv = [], nor = [], idx = [], len = c.getLength();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, o = c.getPoint(t), axis = c.getTangent(t), q = r.getPoint(t);
      const out = new V(o.x, Math.max(0, o.y - 1.69), o.z - CX).normalize(), wide = axis.clone().cross(out).normalize(), up = wide.clone().cross(axis).normalize(), h = tone(o.y, o);
      const W = Math.max(.0008, q.x), H = Math.max(.0008, q.y);
      for (let k = 0; k <= n; k++) {
        const a = k / n * tau, x = Math.cos(a), y = Math.sin(a), d = o.clone().addScaledVector(wide, x * W).addScaledVector(up, y * H);
        const m = wide.clone().multiplyScalar(x / W).addScaledVector(up, y / H).normalize();
        pos.push(d.x, d.y, d.z); nor.push(m.x, m.y, m.z); uv.push(k / n, t * len * repeat);
        // The edges and the underside fall into soft shadow, which separates the locks.
        const e = .80 + .20 * Math.max(0, y); col.push(h.r * e, h.g * e, h.b * e);
        if (i && k) { const b = i * (n + 1) + k, l = b - n - 1; idx.push(b - 1, l - 1, b, l - 1, l, b); }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const a = new V(...pos.slice(0, 3)), check = new V(pos[3 * (n + 1)] - a.x, pos[3 * (n + 1) + 1] - a.y, pos[3 * (n + 1) + 2] - a.z).cross(new V(pos[3] - a.x, pos[4] - a.y, pos[5] - a.z));
    if (check.dot(new V(...nor.slice(0, 3))) < 0 === false) for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
    geo.setIndex(idx);
    return mesh(p, geo, tress);
  }
  // Face shape: width, height, how far the jaw tapers, cheek fullness and chin. Set by face() for each character.
  let F = { w: .610, h: .545, jaw: .20, cheek: .035, chin: .03 };
  const FY = 1.625, FZ = .131, FD = .520;
  // Below the eyes the outline is fuller than an ellipse, so cheeks stay round until they turn in to the chin.
  const jawWidth = (sy) => {
    const q = Math.min(.985, Math.max(0, -sy)), full = (1 - q ** 2.5) ** .4 / Math.sqrt(1 - q * q);
    return (F.w * (1 - F.jaw * ease(-.25, -.95, sy) - .03 * ease(.35, 1, sy)) + F.cheek * Math.exp(-(((sy + .30) / .30) ** 2))) * full;
  };
  const faceDepth = (sx, sy, z0) => {
    const rim = Math.sqrt(Math.max(1e-6, 1 - sy * sy)), sz = z0 <= 0 ? 0 : rim * (1 - Math.min(1, Math.abs(sx) / rim) ** 2.7) ** (1 / 2.7);
    return FZ + sz * (FD - .055 * ease(-.45, -1, sy)) + sz * F.chin * Math.exp(-(((sy + .80) / .20) ** 2 + (sx / .30) ** 2))
    + sz * F.cheek * .55 * Math.exp(-(((sy + .36) / .24) ** 2 + ((Math.abs(sx) - .58) / .24) ** 2)) - sz * .012 * Math.exp(-(((sy - .02) / .22) ** 2 + ((Math.abs(sx) - .40) / .20) ** 2));
  };
  // Height of the head's surface toward the viewer at x, y.
  const front = (x, y) => {
    const skull = CX + SK[2] * Math.sqrt(Math.max(.02, 1 - (x / SK[0]) ** 2 - ((y - 1.69) / SK[1]) ** 2));
    return Math.max(skull, cheekZ(x, y));
  };
  const cheekZ = (x, y) => { const sy = Math.max(-.99, Math.min(.99, (y - FY) / F.h)); return faceDepth(x / jawWidth(sy), sy, 1); };
  // A springy ringlet hanging from a to b.
  function ringlet(p, a, b, r, turns, tone, phase = 0) {
    const pts = [], N = Math.round(turns * 7);
    for (let i = 0; i <= N; i++) {
      const t = i / N, w = phase + t * turns * tau, k = r * .74 * ease(0, .16, t) * (1 - .45 * t);
      const q = Math.max(.003, r * (.62 + .36 * Math.sin(pi * Math.min(1, t * 1.2))) * (1 - .95 * ease(.80, 1, t)));
      pts.push([a[0] + (b[0] - a[0]) * t + Math.cos(w) * k, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + Math.sin(w) * k, q, q * .82]);
    }
    return strand(p, pts, tone, { seg: Math.round(N * 1.4), n: 6, repeat: 1.2 });
  }
  // Fine locks from the crown over the back and sides. az is 0 at the back and grows toward the face.
  function mane(head, { layers, wave = .03, flare = 0, tone }) {
    layers.forEach(({ n, spread, w, y1, k, vary = .06, side = 0 }, L) => {
      for (let j = 0; j < n; j++) {
        const f = n > 1 ? j / (n - 1) * 2 - 1 : 0, az = f * spread + .03 * Math.sin(j * 5.1 + L), jit = Math.sin(j * 2.4 + L * 1.7), K = k + .012 * (j % 2);
        const end = y1 + side * f * f + vary * jit, pts = [];
        const at = (e, a = az) => [Math.sin(a) * SK[0] * K * Math.sin(e), 1.69 + SK[1] * K * Math.cos(e), CX - Math.cos(a) * SK[2] * K * Math.sin(e)];
        pts.push([...at(.02), .012, .01]);
        for (const [e, q] of [[.22, .34], [.55, .70], [.95, .95], [1.35, 1]]) pts.push([...at(e), w * q, .042]);
        const base = at(1.571);
        for (let i = 1; i <= 7; i++) {
          const t = i / 7, sway = Math.sin(t * 5.6 + j * 1.3 + L) * wave * t, a = az + sway / .68, g = 1 + (flare * t * t + .02 * Math.sin(t * pi) + Math.cos(t * 5.6 + j) * wave * .35 * t);
          pts.push([Math.sin(a) * SK[0] * K * g, base[1] - .04 - (base[1] - .04 - end) * t, CX - Math.cos(a) * SK[2] * K * g, Math.max(.003, w * (1 - .15 * t) * (1 - .97 * ease(.62, 1, t))), .044 * (1 - .8 * ease(.6, 1, t))]);
        }
        strand(head, pts, (y, o) => tone(y, j * 1.7 + L * 3, o), { seg: 18, n: 6, repeat: 1.3 });
      }
    });
  }
  // The skull itself carries strands too, so no bare patch shows between locks.
  function scalp(head, tone) {
    const o = tint(mesh(head, new T.SphereGeometry(1, 28, 16), tress, 0, 1.69, CX), (v) => hex(0));
    o.scale.set(...SK);
    const P = o.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) { const y = 1.69 + P.getY(i) * SK[1], z = CX + P.getZ(i) * SK[2], lim = .10 + .60 * ease(1.86, 2.10, y); if (z > lim) P.setZ(i, (lim - CX) / SK[2]); }
    tint(o, (v) => tone(v.y, 2).multiplyScalar(.86));
    const uv = o.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 2);
    for (const [x, w] of [[-.40, .13], [-.21, .13], [0, .13], [.21, .13], [.40, .13]]) {
      const pts = [[x * .1, 2.31, .02, .01, .01]];
      for (const [t, q] of [[.25, .7], [.6, 1], [.88, .8], [1, .03]]) { const px = x * (.3 + .7 * t), py = 2.27 - (.33 + .12 * Math.abs(x)) * t; pts.push([px, py, front(px, py) + .010, w * q, .026 * (t === 1 ? .1 : 1)]); }
      strand(head, pts, (y, o) => tone(y, x * 9, o).multiplyScalar(.93), { seg: 12, n: 6 });
    }
  }
  // Bangs fan out from a parting and lie on the forehead. Each tip is [x, y, half width].
  function bangs(head, part, tips, tone) {
    tips.forEach(([x, y, w, lift = 0], i) => {
      const s = Math.sign(x - part), dx = x - part, pts = [[part - s * .03, 2.265, .10, .01, .01]];
      for (const [t, u, q] of [[.10, .10, .55], [.34, .34, .9], [.62, .60, 1], [.86, .84, .66], [1, 1, .02]]) {
        const px = part + dx * t ** (y < 1.5 ? .36 : y < 1.75 ? .50 : .80), py = 2.27 - (2.27 - y) * u ** 1.25;
        pts.push([px, py, front(px, py) + .030 + lift + .012 * (i % 2) - .014 * (t === 1), Math.max(.003, w * q), .036 * (t === 1 ? .1 : 1)]);
      }
      strand(head, pts, (yy, o) => tone(yy, i * 2.3 + 1, o), { seg: 13, n: 7, repeat: 1.4 });
    });
  }
  // Roots to ends, a different shade per lock, and a soft band of shine round the crown.
  const dye = (root, root2, body, tip, from, to, shine) => (y, j = 0, o) => {
    const c = mix(mix(mix(root, root2, .5 + .5 * Math.sin(j)), body, ease(2.25, 1.35, y)), tip, ease(from, to, y));
    return c.lerp(hex(shine), .42 * Math.exp(-(((y - 2.04 - .03 * Math.sin(j * 1.9)) / .075) ** 2)) * (.6 + .4 * Math.sin(j * 2.7)));
  };
  // Gentle eyes: no outline, a wide bright iris tucked under one soft lash line, and a warm blush.
  function face(head, { fair, blush, lash, iris, lips, brow, grin, smirk, open, calm, shape }) {
    F = shape;
    const front = cheekZ;
    const plain = (c) => () => hex(c);
    const geo = new T.SphereGeometry(1, 44, 30), P = geo.attributes.position;
    for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k); P.setXYZ(k, x * jawWidth(y), FY + y * F.h, z > 0 ? faceDepth(x, y, z) : FZ + z * FD); }
    // Smooth normals, shared across the sphere's seam and poles.
    geo.computeVertexNormals();
    const G = geo.attributes.normal; for (let v = 0; v <= 30; v++) { const a = v * 45, b = a + 44, m = new V(G.getX(a) + G.getX(b), G.getY(a) + G.getY(b), G.getZ(a) + G.getZ(b)).normalize(); G.setXYZ(a, m.x, m.y, m.z); G.setXYZ(b, m.x, m.y, m.z); }
    tint(mesh(head, geo, skin), (v) => mix(fair, blush, .78 * Math.exp(-(((Math.abs(v.x) - .330) / .100) ** 2 + ((v.y - 1.375) / .060) ** 2)) * ease(.2, .4, v.z)));
    for (const s of sides) {
      const h = mirror(head, s), e = bind(group(h, .226, 1.540, front(.226, 1.540) - .004), s > 0 ? 'eyeL' : 'eyeR');
      e.rotation.y = .24; e.scale.setScalar(1.07);
      if (calm) e.scale.set(1.10, .92, 1);
      if (grin) e.scale.set(1.11, 1.08, 1);
      bead(e, 0xfff8f3, 0, 0, 0, .111, .134, .050);
      tint(bead(e, wet, -.002, .002, .015, .103, .130, .047), () => mix(iris[0], iris[2], .35));
      tint(bead(e, wet, -.002, -.004, .022, .094, .120, .046), (v) => mix(iris[0], iris[1], ease(.055, -.085, v.y)));
      tint(bead(e, wet, -.004, .014, .038, .050, .066, .036), () => hex(iris[2]));
      bead(e, spark, .034 * s, .052, .066, .034, .037, .012);
      bead(e, spark, -.034 * s, -.050, .058, .017, .018, .010, 0);
      bead(e, spark, .040 * s, -.030, .060, .009, .010, .008, 0);
      // One upper lash that thickens outwards and ends in a small flick.
      sweep(e, lash, [[-.112, .070, .018, .003], [-.070, .121, .024, .012], [.0, .143, .028, .0165], [.070, .123, .020, .018], [.118, .078, .004, .0135], [.160, .072, -.014, .002]], 22, 8);
      sweep(e, lash, [[.092, .108, .012, .010], [.142, .122, -.006, .002]], 5, 6);
      sweep(h, brow, [[.145, 1.800, front(.145, 1.800) + .004, .004], [.228, 1.818, front(.228, 1.818) + .004, .0115], [.315, 1.792, front(.315, 1.792) + .004, .003]], 12, 6);
    }
    tint(ball(head, skin, 0, 1.440, front(0, 1.440) + .002, .018, .013, .013), plain(mix(fair, blush, .55)));
if (open || grin) {
      const w = open ? .068 : .058, d = open ? .078 : .050;
      const m = sheet(head, satin, 12, 5, (u, v) => { const x = (u * 2 - 1) * w, y = 1.368 - v * d * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)); return new V(x, y, front(x, y) + .005); }, (u, v) => mix(0x8c2440, 0xff8a94, ease(.45, .75, v)), { thick: .006 });
      m.renderOrder = 0;
      line(head, lips, .0095, ...[-1, -.5, 0, .5, 1].map((t) => [t * w * 1.08, 1.368 + .006 * t * t, front(t * w, 1.368) + .008]));
    } else {
      const m = smirk ? [[-.050, 1.392], [-.020, 1.384], [.018, 1.385], [.050, 1.400], [.072, 1.422]] : calm ? [[-.048, 1.405], [-.024, 1.391], [0, 1.387], [.024, 1.391], [.048, 1.405]] : [[-.056, 1.404], [-.029, 1.386], [0, 1.381], [.029, 1.386], [.056, 1.404]];
      line(head, lips, .0125, ...m.map(([x, y]) => [x * .92, y - .044, front(x * .92, y - .044) + .003]));
    }
  }
  // A five-petal rose seen from the front.
  function rose(p, x, y, z, r, a, b, ry = 0, rx = 0) {
    const g = group(p, x, y, z);
    g.rotation.set(rx, ry, 0);
    for (const [k, n, tilt, size] of [[0, 5, .25, 1], [1, 4, .7, .74], [2, 3, 1.05, .48]]) for (let i = 0; i < n; i++) {
      const q = group(g, 0, 0, k * r * .14);
      q.rotation.z = i / n * tau + k * .5;
      const petal = group(q, 0, r * .42 * size, 0);
      petal.rotation.x = tilt;
      tint(bead(petal, satin, 0, 0, 0, r * .56 * size, r * .5 * size, r * .15, 0), (v) => mix(a, b, .5 + v.y / r));
    }
    tint(ball(g, satin, 0, 0, r * .32, r * .2), () => hex(a));
    return g;
  }

  function princess() {
    const p = new T.Group(), head = bind(group(p), 'head'); head.scale.x = .95;
    const deep = 0xd81e5b, coral = 0xff5f8f, pale = 0xffc4d6, cream = 0xfff3ec, fair = 0xffe3d3;
    const tone = dye(0xd68a3c, 0xeda94f, 0xffc56a, 0xffe3a0, 1.35, .60, 0xfff0c4);
    face(head, { fair, blush: 0xff8d9c, lash: 0x6b3a2a, iris: [0x3f8a4c, 0xb9ec86, 0x24402b], lips: 0xd4566f, brow: 0xb07838, shape: { w: .492, h: .562, jaw: .16, cheek: .012, chin: .022 } });
    // Hair: a smooth crown, a middle parting and ringlets on both sides and down the back.
    scalp(head, tone);
    mane(head, { tone, wave: .02, layers: [{ n: 13, spread: 2.05, w: .175, y1: 1.10, k: .985 }, { n: 12, spread: 1.92, w: .150, y1: 1.22, k: 1.03 }] });
    for (let j = 0; j < 9; j++) {
      const a = (j / 8 * 2 - 1) * 1.28, s = Math.sin(a), c = Math.cos(a), odd = j % 2;
      ringlet(head, [s * .62, 1.40, CX - c * .58], [s * .69, (odd ? .60 : .50) + .10 * Math.abs(s), CX - .03 - c * (odd ? .60 : .68)], .088, 3.4, (y, o) => tone(y, j, o), j * 1.3);
    }
    bangs(head, 0, [[-.615, 1.30, .125, .012], [.615, 1.30, .125, .012], [-.50, 1.70, .110], [.50, 1.70, .110], [-.33, 1.845, .090, .008], [.35, 1.835, .090, .008], [-.15, 1.905, .062], [.13, 1.885, .066]], tone);
    for (const s of sides) {
      const h = mirror(head, s);
      ringlet(h, [.625, 1.50, .22], [.61, .86, .28], .082, 3, (y, o) => tone(y, 3, o), 0);
      ringlet(h, [.675, 1.50, .04], [.72, .72, .07], .088, 3.4, (y, o) => tone(y, 4, o), 2);
      rose(h, .585, 1.93, .335, .125, deep, coral, .95, -.35);
      ball(h, 0x3f9a54, .69, 1.83, .30, .075, .035, .03, -.7);
      ball(h, honey, .605, 1.345, .42, .026); ball(h, coral, .608, 1.285, .425, .034, .044, .03);
    }
    // Tiara.
    const at = (a, y, r = .645) => [Math.sin(a) * r * .99, y, Math.cos(a) * r * .70 + .06];
    line(head, gold, .022, ...[-.95, -.6, -.3, 0, .3, .6, .95].map((a) => at(a, 2.085 + .045 * Math.cos(a * 1.6))));
    for (const [a, h] of [[0, .27], [-.36, .185], [.36, .185], [-.7, .12], [.7, .12]]) {
      const [x, y, z] = at(a, 2.10 + .045 * Math.cos(a * 1.6)), q = group(head, x, y, z);
      q.rotation.set(-.22, a * .9, 0);
      sweep(q, gold, [[-.10, 0, 0, .012], [-.075, h * .45, 0, .016], [0, h, 0, .011]], 10, 7);
      sweep(q, gold, [[.10, 0, 0, .012], [.075, h * .45, 0, .016], [0, h, 0, .011]], 10, 7);
      ball(q, honey, 0, h + .012, 0, a ? .021 : .029);
      const gem = mesh(q, new T.OctahedronGeometry(1), wetGem, 0, h * .40, .012);
      gem.scale.set(h * .19, h * .29, .035);
    }
    // Gown: a ruffled underskirt, then two rings of rose petals, like an upturned bloom.
    const bell = (y) => .235 + .43 * ease(.86, .02, y) ** .8;
    for (const [y1, y0, amp, folds, a, b] of [[.62, .055, .03, 15, pale, cream], [.60, .20, .024, 13, 0xffa9c4, 0xffdfe8]])
      sheet(p, satin, folds * 5, 5, (u, v) => {
        const y = y1 + (y0 - y1) * v, t = u * tau, r = bell(y) + (y0 > .1 ? .035 : 0) * v + Math.cos(t * folds) * amp * v * v;
        return new V(Math.sin(t) * r, y + Math.cos(t * folds) * .012 * v, Math.cos(t) * r * .95);
      }, (u, v) => mix(a, b, v ** 1.5 + .12 * Math.cos(u * tau * folds)), { wrap: true, thick: .014 });
    for (const [n, y1, len, w, lift, turn] of [[7, .70, .44, .56, .045, pi / 7], [6, .80, .31, .58, .075, 0]]) for (let i = 0; i < n; i++) {
      const a0 = i / n * tau + turn;
      sheet(p, satin, 12, 9, (u, v) => {
        const k = u * 2 - 1, y = y1 - len * v * (1 - .30 * Math.abs(k) ** 2.6);
        const a = a0 + k * w * (.72 + .55 * Math.sin(Math.min(1, v * 1.15) * pi * .62)) * (1 - .10 * ease(.8, 1, v));
        const r = bell(y) + lift * (.35 + .65 * v) + .05 * ease(.72, 1, v) + .030 * k * (.3 + .7 * v);
        return new V(Math.sin(a) * r, y + .018 * ease(.8, 1, v), Math.cos(a) * r * .95);
      }, (u, v, side) => side < 0 && 0 ? hex(deep) : mix(n === 7 ? 0xc81552 : deep, n === 7 ? coral : 0xff86a9, v ** 2.2 * .95 + .1 * Math.abs(u * 2 - 1)), { thick: .02 });
    }
    // Bodice.
    tint(ball(p, satin, 0, .90, 0, .255, .275, .215), (v) => mix(deep, coral, ease(.75, 1.1, v.y)));
    tor(p, gold, 0, .775, 0, .247, .024, true).scale.y = .88;
    for (const s of sides) {
      const h = mirror(p, s), a = limb(p, s, 'arm'), l = limb(p, s, 'leg');
      line(h, honey, .011, [.012, .80, .228], [.09, .93, .225], [.15, 1.06, .16]);
      // Puff sleeve, frill, forearm and glove.
      tint(ball(a, satin, .345, .925, 0, .142, .128, .135), (v) => mix(coral, pale, ease(.98, .83, v.y)));
      const cuff = group(a, .385, .815, .005); cuff.rotation.z = .24;
      sheet(cuff, satin, 40, 3, (u, v) => { const t = u * tau, r = .088 + .045 * v + Math.cos(t * 8) * .012 * v; return new V(Math.sin(t) * r, .015 - .055 * v, Math.cos(t) * r); }, (u, v) => mix(pale, cream, v), { wrap: true });
      tint(sweep(a, skin, [[.36, .85, 0, .068], [.405, .70, .01, .066], [.432, .62, .015, .064]]), () => hex(fair));
      sweep(a, cream, [[.418, .665, .012, .071], [.443, .575, .02, .074], [.452, .54, .022, .06]]);
      tor(a, gold, .419, .665, .012, .070, .011, true).rotation.y = .2;
      ball(a, cream, .462, .492, .03, .092, .10, .092);
      ball(a, cream, .395, .515, .082, .036, .052, .036, -.5);
      // Slippers peep out from under the hem.
      sweep(l, fair, [[.15, .34, 0, .07], [.15, .14, 0, .062]]);
      ball(l, deep, .155, .085, .085, .092, .085, .165);
      ball(l, honey, .155, .135, .225, .026);
    }
    rose(p, 0, .955, .205, .082, deep, pale);
    line(p, honey, .0105, [-.16, 1.09, .13], [-.08, 1.045, .205], [0, 1.035, .225], [.08, 1.045, .205], [.16, 1.09, .13]);
    // A bow at the back of the waist.
    const bow = group(p, 0, .80, -.235);
    for (const s of sides) {
      const b = mirror(bow, s);
      tint(sweep(b, satin, [[.01, 0, -.02, .03], [.12, .07, -.055, .085, .045], [.215, .045, -.05, .075, .04], [.245, .0, -.04, .004]], 14, 12), (v) => mix(deep, coral, v.x * 4));
      tint(sweep(b, satin, [[.01, -.01, -.03, .03, .02], [.07, -.16, -.11, .055, .02], [.12, -.33, -.235, .066, .018], [.135, -.40, -.27, .004]], 14, 10), (v) => mix(deep, coral, -v.y * 2.2));
    }
    ball(bow, honey, 0, 0, -.05, .045);
    // Petals circle the skirt. Three identical thirds keep the turn seamless.
    const drift = bind(group(p), 'swirl');
    for (let k = 0; k < 3; k++) for (const [a, r, y, size, roll] of [[0, .83, .34, .078, .5], [.72, .92, .60, .06, -.8], [1.38, .80, .24, .066, 1.5]]) {
      const q = group(drift); q.rotation.y = k * tau / 3 + a;
      const leaf = group(q, 0, y, r); leaf.rotation.set(roll, .4, roll * .7);
      sheet(leaf, satin, 8, 6, (u, v) => { const x = (u * 2 - 1) * size * Math.sin(pi * (.12 + .80 * v)) ** .8; return new V(x, (v - .5) * size * 2.2, x * x * 7 + .02 * Math.sin(v * pi)); }, (u, v) => mix(deep, 0xff9ab8, v), { thick: .012 });
    }
    return p;
  }

  function mermaid() {
    const p = new T.Group(), head = bind(group(p), 'head'); head.scale.x = .95;
    const fair = 0xffe6d8, teal = 0x0fa7a4, aqua = 0x54e3d2, violet = 0x8f6be8, pink = 0xffa6d2, pearl = 0xfff4ee, shell = 0xffb3a7;
    const tone = dye(0x12a3ae, 0x1fc0ba, 0x45e2d4, 0xc3a4ff, 1.20, .62, 0xb8fff0);
    face(head, { fair, blush: 0xff93a8, lash: 0x35416e, iris: [0x4a62d6, 0x93ecff, 0x26306e], lips: 0xdc6680, brow: 0x1f939a, shape: { w: .492, h: .562, jaw: .20, cheek: .014, chin: .026 } });
    scalp(head, tone);
    mane(head, { tone, wave: .11, flare: .16, layers: [{ n: 14, spread: 2.05, w: .165, y1: .46, k: .985, side: .26, vary: .08 }, { n: 12, spread: 1.95, w: .145, y1: .74, k: 1.03, side: .16, vary: .13 }, { n: 7, spread: 1.6, w: .075, y1: 1.0, k: 1.075, vary: .16 }] });
    // A side parting with one long sweep across the forehead.
    bangs(head, .17, [[-.62, 1.28, .130, .012], [.62, 1.30, .120, .012], [-.53, 1.66, .118], [.52, 1.72, .100], [-.40, 1.81, .100, .010], [.38, 1.86, .075, .008], [-.22, 1.885, .080], [-.05, 1.925, .062, .008]], tone);
    for (const s of sides) {
      const h = mirror(head, s);
      // Loose waves fall in front of the shoulders.
      for (const [x, z, y1, w, ph] of [[.62, .24, .74, .082, 0], [.69, .10, .60, .092, 1.6]]) {
        const pts = [[x * .93, 1.72, z * .9, .03, .02]];
        for (let i = 1; i <= 9; i++) { const t = i / 9; pts.push([x + Math.sin(t * 7.2 + ph) * .045, 1.62 - (1.62 - y1) * t, z + .03 * Math.sin(t * 7.2 + ph + 1.4) + .06 * t, Math.max(.003, w * (1 - .97 * ease(.62, 1, t))), .05 * (1 - .85 * ease(.6, 1, t))]); }
        strand(h, pts, (y, o) => tone(y, ph * 3 + s, o), { seg: 26, n: 8, repeat: 1.3 });
      }
      // Fin ears.
      const fin = group(h, .735, 1.60, .22); fin.rotation.set(0, .30, -.1); fin.scale.setScalar(1.25);
      for (const [a, l] of [[.62, .27], [.1, .30], [-.42, .22]]) {
        const q = group(fin); q.rotation.z = a - pi / 2;
        lock(q, [[0, 0, 0, .035, .02], [0, l * .5, .01, .062, .018], [0, l, -.02, .004]], (v) => mix(teal, pink, v.y / .27), 10, 8, wet);
      }
    }
    // Shell crown strung with pearls.
    const pearlM = material(0xfff1ea, .12, .2);
    for (let i = -4; i <= 4; i++) if (i) { const a = i * .23; ball(head, pearlM, Math.sin(a) * .64, 2.045 + .06 * Math.cos(a * 1.5), Math.cos(a) * .455 + .075, .036 - Math.abs(i) * .002); }
    function scallop(g, r, a, b) {
      for (let i = 0; i < 7; i++) {
        const q = group(g); q.rotation.z = (i - 3) * .36; const l = r * (1 - .055 * Math.abs(i - 3) ** 1.4);
        lock(q, [[0, 0, 0, r * .05], [0, l * .5, r * .13, r * .135, r * .09], [0, l * .88, r * .08, r * .19, r * .09], [0, l * 1.04, .0, r * .05]], (v) => mix(a, b, v.y / r), 9, 7, wet);
      }
      ball(g, honey, 0, r * .04, r * .14, r * .16, r * .12, r * .1);
    }
    const crest = group(head, 0, 2.09, .52); crest.rotation.x = -.28; scallop(crest, .265, 0xff7f9d, 0xffe0d4);
    ball(head, pearlM, 0, 2.125, .585, .042);
    for (const s of sides) { const g = group(mirror(head, s), .255, 2.10, .45); g.rotation.set(-.25, .45, -.42); scallop(g, .165, 0xb088f2, 0xf3dcff); }

    // The body and tail are one sculpted form with raised, overlapping scales.
    const hue = (t) => mix(mix(0x2fd6c8, 0x6bf5dd, ease(0, .35, t)), mix(0xa583ff, 0xeaa2ff, .35), ease(.40, .95, t));
    function scaled(parent, pts, seg, n, rows, cols, t0 = 0, t1 = 1) {
      const c = new T.CatmullRomCurve3(pts.map((a) => new V(a[0], a[1], a[2]))), r = new T.CatmullRomCurve3(pts.map((a) => new V(a[3], a[4] ?? a[3], 0)));
      let side = new V(0, 0, 1);
      const pos = [], col = [], uv = [], idx = [];
      for (let i = 0; i <= seg; i++) {
        const t = i / seg, o = c.getPoint(t), axis = c.getTangent(t), a = side.clone().cross(axis).normalize(), q = r.getPoint(t), h = hue(t0 + (t1 - t0) * t);
        side = axis.clone().cross(a).normalize();
        for (let j = 0; j <= n; j++) {
          const w = j / n * tau, d = o.clone().addScaledVector(a, Math.cos(w) * q.x).addScaledVector(side, Math.sin(w) * q.y);
          pos.push(d.x, d.y, d.z); col.push(h.r, h.g, h.b); uv.push(j / n * cols, t * rows);
          if (i && j) { const k = i * (n + 1) + j, l = k - n - 1; idx.push(k - 1, l - 1, k, l - 1, l, k); }
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      // Weld the seam so no line runs down the tail.
      const nor = geo.attributes.normal;
      for (let i = 0; i <= seg; i++) { const a = i * (n + 1), b = a + n, m = new V(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize(); nor.setXYZ(a, m.x, m.y, m.z); nor.setXYZ(b, m.x, m.y, m.z); }
      return mesh(parent, geo, scales);
    }
    scaled(p, [[0, 1.13, 0, .10, .10], [0, 1.03, 0, .205, .18], [0, .90, 0, .235, .205], [0, .78, 0, .224, .198], [0, .69, 0, .215, .19], [0, .60, 0, .15, .13]], 22, 32, 4, 7, 0, .12);
    const tail = bind(group(p), 'tail');
    scaled(tail, [[0, .745, 0, .226, .20], [0, .66, 0, .258, .228], [0, .54, .0, .275, .25], [.02, .40, .035, .245, .235], [.12, .275, .03, .20, .20], [.30, .225, -.03, .155, .16], [.49, .29, -.09, .115, .125], [.61, .44, -.12, .08, .09], [.665, .58, -.13, .06, .07]], 56, 30, 7, 7, .1, 1);
    // Fluke: two broad lobes with ribs that fade to pink.
    const fluke = group(tail, .672, .575, -.13); fluke.rotation.set(-.12, .12, -.28);
    for (const s of sides) {
      const f = mirror(fluke, s);
      sheet(f, wet, 26, 16, (u, v) => {
        const a = .02 + u * 1.32, l = (.40 + .17 * Math.sin(u * pi * .92)) * (1 + .035 * Math.cos(u * 34)), r = v * l;
        return new V(Math.sin(a) * r, Math.cos(a) * r * 1.02 - .02, .085 * v * v + .018 * Math.cos(u * 34) * v - .06 * u * v);
      }, (u, v) => mix(mix(violet, 0xc47df0, .3), 0xffbfe2, v * .95 + .12 * Math.cos(u * 34)), { thick: .022 });
    }
    ball(tail, honey, .668, .575, -.13, .068, .038, .072, -.28);
    // Side fins at the hips, a pearl belt and a shell clasp.
    for (const s of sides) {
      const h = mirror(p, s), a = limb(p, s, 'arm');
      const hip = group(tail, s * .245, .545, -.05); hip.scale.x = s; hip.rotation.set(0, .5, 0);
      for (const [z, l] of [[-1.25, .25], [-1.68, .29], [-2.1, .22]]) { const q = group(hip); q.rotation.z = z; lock(q, [[0, 0, 0, .035, .02], [0, l * .55, 0, .062, .018], [0, l, -.03, .004]], (v) => mix(violet, pink, v.y / .26), 10, 8, wet); }
      // Sleeves of layered fins over bare arms, with pearl bracelets.
      tint(sweep(a, skin, [[.27, .955, 0, .07], [.355, .875, 0, .078], [.415, .70, .01, .068], [.448, .56, .02, .062]]), () => hex(fair));
      tint(ball(a, skin, .465, .49, .03, .088, .098, .088), () => hex(fair));
      tint(ball(a, skin, .398, .51, .08, .034, .05, .034, -.5), () => hex(fair));
const cap = group(a, .335, .945, 0); cap.rotation.z = .34;
      for (const [d, y] of [[.045, -.17], [0, -.10]]) sheet(cap, wet, 48, 5, (u, v) => { const t = u * tau, r = .062 + (.085 + d) * Math.sin(v * pi * .58) ** .8 + Math.cos(t * 8) * .010 * v; return new V(Math.sin(t) * r, .082 + (y - .06) * v ** 1.3 + Math.cos(t * 8) * .010 * v, Math.cos(t) * r); }, (u, v) => mix(d ? violet : teal, d ? 0xf3d2ff : 0xb9f6e6, v ** 1.5), { wrap: true });
      for (let i = 0; i < 10; i++) { const t = i / 10 * tau; ball(a, pearlM, .443 + Math.sin(t) * .072, .575 + Math.sin(t) * .017, .02 + Math.cos(t) * .072, .021); }
    }
    for (let i = 0; i < 26; i++) { const t = i / 26 * tau; ball(p, pearlM, Math.sin(t) * .245, .735 - .035 * Math.cos(t), Math.cos(t) * .22, .024); }
    const clasp = group(p, 0, .665, .225); clasp.rotation.x = -.1; scallop(clasp, .105, 0xff7f9d, 0xffe0d4);
    for (let i = -4; i <= 4; i++) ball(p, pearlM, i * .036, 1.055 - .062 * Math.cos(i * .36) , .135 + .085 * Math.cos(i * .33), .0195);
    ball(p, wetTear, 0, .945, .228, .03, .042, .022);

    // She rides three curling waves. The three-fold turn repeats seamlessly.
    const sea = bind(group(p), 'swirl');
    tint(ball(sea, wet, 0, .018, 0, .60, .030, .60), (v) => mix(0x63e6f4, 0x1a86dc, Math.hypot(v.x, v.z) / .6));
    for (let k = 0; k < 3; k++) {
      const q = group(sea); q.rotation.y = k * tau / 3;
      // Three nested tongues of water, each climbing round her and curling over into foam.
      for (const [a0, turn, r0, h, w] of [[0, 2.3, .58, .25, .105], [.75, 1.8, .46, .15, .09], [1.5, 1.4, .69, .12, .062]]) {
        const pts = [];
        for (let i = 0; i <= 9; i++) {
          const t = i / 9, a = a0 + turn * t, rise = h * ease(.15, 1, t) ** 1.3;
          pts.push([Math.sin(a) * (r0 + .06 * t), .045 + rise, Math.cos(a) * (r0 + .06 * t), w * (.25 + .85 * Math.sin(Math.min(1, t * 1.25 + .12) * pi * .62)) * (1 - .45 * t), w * .62 * (.4 + .6 * t)]);
        }
        const a = a0 + turn, R = r0 + .06, y = .045 + h, k = w * 1.1;
        pts.push([Math.sin(a + .13) * (R - .02), y + k * .12, Math.cos(a + .13) * (R - .02), w * .50, w * .5], [Math.sin(a + .20) * (R - .06), y - k * .55, Math.cos(a + .20) * (R - .06), w * .30, w * .3], [Math.sin(a + .10) * (R - .09), y - k * .95, Math.cos(a + .10) * (R - .09), .006]);
        lock(q, pts, (v) => { let d = Math.atan2(v.x, v.z) - a0; while (d < -.4) d += tau; const t = d / turn; return mix(mix(0x1a86dc, 0x4fdcf0, ease(0, .8, t)), 0xf6ffff, ease(.80, 1.02, t)); }, 26, 8, wet);
        for (const [da, dr, dy, s] of [[.02, .05, .10, .045], [.12, .07, .02, .034], [-.09, .05, .085, .03]]) ball(q, 0xf6ffff, Math.sin(a + da) * (R + dr), y + dy * w * 9, Math.cos(a + da) * (R + dr), s * w * 9);
      }
      for (const [a, rr, y, s] of [[.55, .74, .34, .042], [1.25, .80, .62, .03], [1.75, .72, .47, .024]]) { ball(q, bubble, Math.sin(a) * rr, y, Math.cos(a) * rr, s); ball(q, spark, Math.sin(a) * rr - s * .3, y + s * .45, Math.cos(a) * rr + s * .75, s * .24); }
    }
    return p;
  }
  const scales = material(0xffffff, .16, .3); scales.userData.texture = require('../textures').makeScaleTexture;
  const tress = material(0xffffff, 0, .50);
  tress.userData.texture = () => require('../textures').makeHairTexture();
  tress.userData.bump = () => require('../textures').makeHairTexture(true);
  const wetGem = material(0xff2d6b, .15, .12); wetGem.emissive.set(0x5a0520);
  const wetTear = material(0x59e8ff, .15, .1); wetTear.emissive.set(0x0a4a5c);
  const bubble = material(0xa8f0ff, .1, .08); bubble.emissive.set(0x1c6a86);
  // ---- shared pieces for the other four ----
  const paint = (c) => { const h = hex(c); return () => h; };
  const torso = (p, a, b) => { tint(ball(p, satin, 0, .90, 0, .250, .275, .212), (v) => mix(a, b, ease(.72, 1.1, v.y))); };
  // A ruffle or skirt around the body; wave() shapes the folds.
  function skirt(p, { y1, y0, r1, r0, folds, amp, colour, m = satin, detail = 6, rows = 5, z = .95, cut = 0, thick = .014, bow = .75 }) {
    return sheet(p, m, folds * detail, rows, (u, v) => {
      const t = u * tau, k = Math.cos(t * folds), r = r1 + (r0 - r1) * v ** bow + k * amp * v;
      return new V(Math.sin(t) * r, y1 + (y0 - y1) * v + k * .010 * v + cut * v * Math.abs(Math.sin(t * folds / 2)), Math.cos(t) * r * z);
    }, (u, v) => colour(v, Math.cos(u * tau * folds)), { wrap: true, thick });
  }
  function barearm(a, fair, { from = .945, wrist = 0 } = {}) {
    tint(sweep(a, skin, [[.27, from, 0, .066], [.345, .87, 0, .076], [.405, .71, .01, .067], [.446, .56, .02, .060]], 12, 10), paint(fair));
    tint(bead(a, skin, .462, .49, .03, .088, .097, .088, 0), paint(fair));
    tint(bead(a, skin, .396, .512, .082, .034, .05, .034, 0), paint(fair));
    if (wrist) tor(a, wrist, .441, .575, .018, .064, .012, true).rotation.y = .25;
  }
  function boot(l, m, sole, top, legTint) {
    tint(sweep(l, skin, [[.13, .60, 0, .098], [.148, .42, 0, .086], [.152, .28, 0, .074], [.152, .14, 0, .068]], 16, 12), legTint);
    sweep(l, m, [[.152, top, 0, .092], [.152, top - .05, 0, .088], [.153, .13, .0, .083], [.153, .07, .0, .078]], 8, 12);
    ball(l, m, .155, .088, .062, .092, .078, .150);
    const s = ball(l, sole, .155, .030, .055, .098, .030, .162); s.scale.y = .03;
  }
  const lockDown = (p, pts, tone, j) => strand(p, pts, (y, o) => tone(y, j, o), { seg: 18, n: 6, repeat: 1.3 });

  function fairy() {
    const p = new T.Group(), head = bind(group(p), 'head'); head.scale.x = .95;
    const fair = 0xffe4d4, leaf = 0x4fb553, lime = 0xc5ef7d, moss = 0x2f8d55, blossom = 0xffa9d6, lilac = 0xc9a2ff;
    const tone = dye(0xd98ad6, 0xeaa0dd, 0xf9b8e2, 0xcdb4ff, 1.65, 1.10, 0xffe9f8);
    face(head, { fair, blush: 0xff8fa8, lash: 0x7a3f66, iris: [0x2a8fa6, 0xa6f7dc, 0x1c4a5c], lips: 0xe06a8c, brow: 0xc979ba, grin: true, shape: { w: .504, h: .545, jaw: .17, cheek: .022, chin: .026 } });
    for (const [x, y] of [[-.235, 1.475], [-.29, 1.455], [-.262, 1.425], [.235, 1.475], [.29, 1.455], [.262, 1.425]]) tint(bead(head, skin, x, y, front(x, y) - .001, .0085, .0085, .006, 0), paint(0xd98a72));
    scalp(head, tone);
    mane(head, { tone, wave: .03, flare: .05, layers: [{ n: 14, spread: 2.05, w: .165, y1: 1.12, k: .985, vary: .05 }, { n: 11, spread: 1.9, w: .14, y1: 1.24, k: 1.03 }] });
    bangs(head, 0, [[-.615, 1.24, .115, .012], [.615, 1.24, .115, .012], [-.52, 1.66, .10], [.52, 1.66, .10], [-.37, 1.83, .085, .008], [.37, 1.83, .085, .008], [-.22, 1.86, .075], [.22, 1.86, .075], [-.07, 1.845, .07, .01], [.09, 1.86, .066, .004]], tone);
    for (const s of sides) {
      const h = mirror(head, s);
      // Plump buns with strands wound round them.
      const bun = group(h, .47, 2.215, -.10); bun.rotation.z = -.55;
      const core = tint(mesh(bun, new T.SphereGeometry(1, 20, 14), tress, 0, .06, 0), paint(0)); core.scale.set(.205, .19, .205); tint(core, (v) => mix(0xe79fdd, 0xffc6ea, .5 + v.y * 2.4));
      for (let i = 0; i < 6; i++) { const a = i / 6 * tau, pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6, e = .25 + t * 2.1, w = a + t * 1.5; pts.push([Math.sin(w) * Math.sin(e) * .205, .06 + Math.cos(e) * .19, Math.cos(w) * Math.sin(e) * .205, .052 * Math.sin(pi * (.08 + .84 * t)), .026]); } const o = lock(bun, pts, (v) => mix(0xf0aee2, 0xcdb4ff, .5 + .5 * Math.sin(i * 2)), 12, 6, silk); o.renderOrder = 0; }
      // Pointed ears.
      lock(h, [[.58, 1.52, .16, .05, .03], [.70, 1.56, .15, .078, .035], [.84, 1.65, .11, .045, .022], [.95, 1.74, .07, .003]], (v) => mix(fair, 0xff9fa8, ease(.66, .9, v.x) * .55), 12, 9, skin);
      ball(h, honey, .665, 1.455, .185, .022); ball(h, 0x8be0c0, .665, 1.40, .19, .026, .036, .026);
    }
    // A crown of blossoms and leaves.
    for (let i = -4; i <= 4; i++) {
      const a = i * .30, x = Math.sin(a) * .665, y = 2.03 + .055 * Math.cos(a * 1.3), z = Math.cos(a) * .50 + .065, q = group(head, x, y, z); q.rotation.set(-.3, a * .95, 0);
      const big = i % 2 === 0, r = big ? .092 : .06, c = [0xffd9ec, 0xfff0a6, 0xff9ccc, 0xd9c2ff, 0xffffff][(i + 4) % 5];
      for (const s of sides) lock(q, [[s * .02, 0, -.03, .012, .006], [s * r * 1.05, .03, -.03, .036, .010], [s * r * 1.9, .02, -.05, .003]], () => hex(i % 3 ? leaf : 0x7ccf5e), 6, 6, satin);
      for (let k = 0; k < 5; k++) { const f = group(q); f.rotation.z = k * tau / 5; tint(bead(f, satin, 0, r * .62, .01, r * .46, r * .56, r * .20, 0), (v) => mix(0xffffff, c, .35 + v.y / r * .7)); }
      ball(q, honey, 0, 0, r * .28, r * .30);
    }
    // Leaf dress over blossom petals.
    torso(p, moss, leaf); ball(p, moss, 0, .66, 0, .235, .15, .20);
    const petals = (n, y1, len, w, r1, r0, turn, a, b, lift) => { for (let i = 0; i < n; i++) { const a0 = i / n * tau + turn;
      sheet(p, satin, 8, 8, (u, v) => { const k = u * 2 - 1, half = w * (.012 + .988 * Math.sin(pi * (.28 + .70 * v)) ** .9) * (1 - .55 * ease(.86, 1, v)), t = a0 + k * half, r = r1 + (r0 - r1) * v ** .8 + lift * v * v + .030 * (1 - k * k) * v; return new V(Math.sin(t) * r, y1 - len * v , Math.cos(t) * r * .95); }, (u, v) => mix(mix(a, b, v), 0xffffff, .22 * Math.exp(-(((u - .5) / .07) ** 2))), { thick: .014 }); } };
    petals(8, .74, .40, .46, .22, .47, 0, 0xff8cc4, 0xffdcef, .02);
    petals(8, .76, .33, .40, .235, .45, pi / 8, moss, lime, .05);
    petals(7, .78, .20, .40, .245, .39, 0, leaf, 0xe2f8a0, .04);
    tor(p, honey, 0, .785, 0, .243, .019, true).scale.y = .88;
    rose(p, 0, .80, .235, .062, 0xff7fbd, 0xffdcef);
    for (const s of sides) {
      const a = limb(p, s, 'arm'), l = limb(p, s, 'leg'), h = mirror(p, s), w = limb(p, s, 'wing');
      lock(h, [[.0, .99, .20, .02, .01], [.09, 1.06, .185, .06, .014], [.19, 1.13, .11, .004]], () => hex(lime), 8, 6, satin);
      barearm(a, fair, { wrist: honey });
      for (const [r, y, z] of [[.5, .955, .03], [.1, .975, .06], [-.4, .96, .03]]) lock(a, [[.27, y, z, .02, .01], [.345 + r * .02, y - .035, z * 1.6 + .035, .058, .013], [.41, y - .12, z * 1.9 + .03, .003]], (v) => mix(leaf, lime, ease(.95, .83, v.y)), 8, 6, satin);
      tint(sweep(l, skin, [[.12, .60, 0, .092], [.143, .40, 0, .080], [.150, .20, 0, .066], [.150, .11, 0, .062]], 12, 10), paint(fair));
      ball(l, 0xff8cc4, .152, .080, .055, .076, .064, .135); for (const y of [.17, .25]) tor(l, 0xff9fd0, .150, y, 0, .070 + (y - .17) * .06, .011, true);
      ball(l, honey, .152, .125, .165, .022);
      // Butterfly wings: clear panes held in a darker frame with pale spots.
      const wing = (a0, a1, len, bump, c0, c1, c2, zz) => {
        const rim = (u) => { const t = a0 + (a1 - a0) * u; return [t, len * (.60 + .40 * Math.sin(pi * (.10 + .72 * u)) + bump * Math.cos(u * 15) * .5)]; };
        const at = (u, v) => { const [t, l] = rim(u); return new V(.09 + Math.cos(t) * l * v, .93 + Math.sin(t) * l * v, -.27 - zz * v - .10 * v * v * Math.cos((u - .5) * 2)); };
        sheet(w, glass, 18, 8, at, (u, v) => mix(mix(c0, c1, v * 1.3), c2, ease(.72, 1, v)), { thick: .012 });
        const edge = [], N = 22; for (let i = 0; i <= N; i++) { const q = at(i / N, 1); edge.push([q.x, q.y, q.z]); }
        line(w, frame, .015, [.09, .93, -.27], ...edge, [.09, .93, -.27]);
        for (const u of [.25, .5, .75]) { const m = [0, .35, .7, 1].map((v) => at(u, v).toArray()); line(w, frame, .0075, ...m); }
        for (const u of [.13, .38, .63, .87]) { const q = at(u, .86); ball(w, spark, q.x, q.y, q.z + .012, .026, .030, .008); }
      };
      wing(1.28, .10, 1.12, .035, 0xffe6fb, 0xff9fdc, 0xa57bff, .05);
      wing(-.08, -1.12, .80, .03, 0xfff3c9, 0xffb3e2, 0x86c8ff, .09);
    }
    return p;
  }

  function witch() {
    const p = new T.Group(), head = bind(group(p), 'head'); head.scale.x = .95;
    const fair = 0xc98a62, night = 0x2b1a63, plum = 0x5a31b8, violet = 0x8b5cf0, mist = 0xd9c9ff;
    const tone = dye(0xaeb3da, 0xc3c6ea, 0xdfe0fb, 0xc9b2ff, 1.45, 1.0, 0xffffff);
    face(head, { fair, blush: 0xe0605f, lash: 0x3a2030, iris: [0x7a3fd0, 0xe5a6ff, 0x35175f], lips: 0xb8455a, brow: 0xaeb0d6, smirk: true, shape: { w: .502, h: .552, jaw: .14, cheek: .014, chin: .018 } });
    scalp(head, tone);
    mane(head, { tone, wave: .015, flare: -.06, layers: [{ n: 14, spread: 2.08, w: .165, y1: 1.02, k: .985, vary: .025, side: -.05 }, { n: 12, spread: 1.95, w: .145, y1: 1.10, k: 1.03, vary: .03 }] });
    bangs(head, -.15, [[-.62, 1.16, .12, .012], [.62, 1.16, .125, .012], [.55, 1.62, .115], [-.52, 1.68, .10], [-.38, 1.82, .085, .008], [.40, 1.76, .10, .01], [.24, 1.81, .09], [.08, 1.85, .08, .008], [-.24, 1.86, .06]], tone);
    // The great bent hat.
    const hat = group(head, 0, 2.06, -.02); hat.rotation.x = -.15;
    sheet(hat, satin, 60, 6, (u, v) => { const t = u * tau, r = .60 + .43 * v; return new V(Math.sin(t) * r, .03 - .055 * v * v + .050 * Math.sin(t * 2 + .6) * v * v + .025 * Math.sin(t * 5) * v ** 3, Math.cos(t) * r - .04); }, (u, v) => mix(night, plum, v * 1.1), { wrap: true, thick: .035 });
    tint(sweep(hat, satin, [[0, -.03, -.05, .66, .68], [0, .13, -.05, .61, .62], [.01, .34, -.05, .44, .44], [.06, .56, -.09, .275, .26], [.17, .74, -.14, .175, .165], [.34, .82, -.15, .105, .10], [.50, .76, -.12, .055, .052], [.57, .66, -.10, .012]], 34, 22), (v) => mix(plum, night, ease(.0, .8, v.y) * .8 + .12 * Math.sin(v.y * 26)));
    tint(sweep(hat, satin, [[0, .045, -.05, .668, .688], [0, .115, -.05, .640, .652], [0, .185, -.05, .604, .612]], 6, 34), paint(0xf0b44a));
    const buckle = group(hat, 0, .125, .605); buckle.rotation.x = -.2; star(buckle, honey, 0, 0, .01, .135, 5); ball(buckle, violet, 0, 0, .05, .035);
    star(hat, honey, .585, .575, -.10, .095, 5);
    for (const [x, y, r] of [[-.28, .30, .05], [.24, .38, .04], [-.10, .50, .045], [.36, .24, .032], [-.42, .22, .034]]) { const w = .625 - (y - .1) * .74, q = group(hat, x + .02, y, Math.sqrt(Math.max(.01, w * w - x * x)) - .04); q.rotation.y = x * 1.7; star(q, honey, 0, 0, .012, r, 5); }
    for (let i = 0; i < 6; i++) { const a = pi + (i - 2.5) * .5, y = .26 + (i % 3) * .10, w = .625 - (y - .1) * .74, q = group(hat, Math.sin(a) * w, y, Math.cos(a) * w - .05); q.rotation.y = a; star(q, honey, 0, 0, .012, .042, 5); }
    for (const s of sides) { const h = mirror(head, s); line(h, honey, .008, [.615, 1.33, .37], [.617, 1.27, .375]); star(h, honey, .617, 1.215, .385, .06, 5); }
    // Stars wheel around the hat.
    const orbit = bind(group(p), 'swirl');
    for (let k = 0; k < 3; k++) for (const [a, r, y, s, c] of [[0, 1.02, 2.33, .085, honey], [.65, 1.10, 2.52, .05, spark], [1.35, .98, 2.20, .055, lilacGlow]]) { const q = group(orbit); q.rotation.y = k * tau / 3 + a; star(group(q, 0, y, r), c, 0, 0, 0, s, 5).rotation.z = a; }
    // Dress, belt and starry cape.
    torso(p, night, plum); ball(p, night, 0, .64, 0, .235, .14, .20);
    skirt(p, { y1: .74, y0: .29, r1: .22, r0: .50, folds: 11, amp: .030, colour: (v, k) => mix(0x3b2286, 0xb79bff, ease(.55, 1, v) + .08 * k) });
    skirt(p, { y1: .77, y0: .40, r1: .235, r0: .47, folds: 9, amp: .026, colour: (v, k) => v > .86 ? hex(0xf0b44a) : mix(night, plum, v + .12 * k), detail: 8, rows: 7 });
    tor(p, gold, 0, .775, 0, .246, .026, true).scale.y = .88;
    const clasp = group(p, 0, .775, .232); tor(clasp, honey, 0, 0, 0, .058, .016); star(clasp, honey, 0, 0, .012, .045, 5);
    const cape = (u, v) => { const a = pi + (u - .5) * (2.7 + .55 * v), r = .27 + .33 * v ** .8 + Math.cos(u * 5 * tau) * .028 * v; return new V(Math.sin(a) * r, 1.10 - .95 * v + .02 * Math.cos(u * 5 * tau) * v, Math.cos(a) * r - .015); };
    sheet(p, satin, 50, 9, cape, (u, v, side) => mix(night, 0x7e4fe6, v ** 1.4 + .10 * Math.cos(u * 5 * tau) * v), { thick: .02 });
    { const e = []; for (let j = 0; j <= 30; j++) e.push(cape(j / 30, 1).toArray()); line(p, gold, .013, ...e); }
    for (const [u, v, r] of [[.5, .45, .075], [.32, .62, .055], [.68, .66, .06], [.42, .82, .045], [.6, .88, .05], [.24, .85, .045], [.78, .84, .05], [.38, .32, .035], [.63, .35, .04]]) { const o = cape(u, v), q = group(p, o.x, o.y, o.z); q.rotation.y = Math.atan2(o.x, o.z); star(q, honey, 0, 0, .016, r, 5); }
    ball(p, honey, 0, 1.075, .205, .042); star(p, violetGem, 0, 1.075, .245, .04);
    for (const s of sides) {
      const a = limb(p, s, 'arm'), l = limb(p, s, 'leg'), h = mirror(p, s);
      line(h, gold, .014, [.02, 1.075, .205], [.12, 1.10, .17], [.235, 1.085, .02]);
      barearm(a, fair);
      const sleeve = group(a, .33, .93, 0); sleeve.rotation.z = .36;
      sheet(sleeve, satin, 30, 7, (u, v) => { const t = u * tau, r = .075 + .035 * Math.sin(v * pi) + .10 * v ** 2.4; return new V(Math.sin(t) * r, .08 - .41 * v - .05 * v * Math.max(0, -Math.cos(t)), Math.cos(t) * r); }, (u, v) => v > .9 ? hex(0xf0b44a) : mix(plum, night, v), { wrap: true, thick: .016 });
      boot(l, bootM, 0x2a1648, .235, (v) => hex(Math.floor((v.y + .02) / .062) % 2 ? mist : 0x6a3fd6)); star(l, honey, .155, .125, .19, .038, 5);
    }
    // Star wand.
    const w = limb(p, -1, 'arm'), wand = group(w, .47, .50, .06); wand.rotation.set(1.0, 0, -.35);
    sweep(wand, 0x6a3c2a, [[0, -.13, 0, .018], [0, .1, 0, .017], [0, .34, 0, .012]]); star(wand, honey, 0, .42, 0, .115, 5); ball(wand, lilacGlow, 0, .42, .035, .03);
    return p;
  }

  function popstar() {
    const p = new T.Group(), head = bind(group(p), 'head'); head.scale.x = .95;
    const fair = 0xffd9bd, hot = 0xff3f9f, sky = 0x59d8ff, ink1 = 0x2a2140, white = 0xfff6fb;
    const tone = dye(0x2e2547, 0x3a2d5c, 0x4b3a78, 0xff5cb4, 1.35, .75, 0x9d8be0);
    face(head, { fair, blush: 0xff8297, lash: 0x2a1c33, iris: [0x2f7fd6, 0x8ff2ff, 0x1b2c5e], lips: 0xe8447c, brow: 0x3d2f58, open: true, shape: { w: .490, h: .562, jaw: .20, cheek: .014, chin: .026 } });
    // A tiny star sticker under one eye.
    { const x = .385, y = 1.455, q = group(head, x, y, front(x, y) - .004); q.rotation.y = .72; star(q, honey, 0, 0, 0, .034, 5); }
    scalp(head, tone);
    mane(head, { tone, wave: 0, layers: [{ n: 13, spread: 1.75, w: .165, y1: 1.24, k: .975, vary: .02, side: .22 }] });
    bangs(head, 0, [[-.60, 1.30, .070, .014], [.60, 1.30, .070, .014], [-.55, 1.60, .085], [.55, 1.60, .085], [-.44, 1.78, .085, .008], [.44, 1.78, .085, .008], [-.29, 1.80, .085], [.29, 1.80, .085], [-.145, 1.795, .08, .008], [.145, 1.795, .08, .008], [0, 1.80, .075]], tone);
    for (const s of sides) {
      const h = mirror(head, s), tie = group(h, .565, 2.115, -.12); tie.rotation.z = -.85;
      for (let i = 0; i < 9; i++) { const a = i / 9 * tau; tint(bead(tie, satin, Math.sin(a) * .092, .03, Math.cos(a) * .092, .056, .062, .056, 0), (v) => mix(hot, 0xffa6d6, .5 + v.y * 4)); }
      const st = group(h, .60, 2.13, .02); st.rotation.set(-.2, .35, 0); star(st, honey, 0, 0, .06, .085, 5);
      // High twin tails that arc out, then swing down.
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * tau, dx = Math.sin(a), dz = Math.cos(a), pts = [];
        const spine = [[.585, 2.125, -.12, .030], [.74, 2.22, -.13, .065], [.95, 2.12, -.14, .105], [1.03, 1.80, -.14, .125], [1.02, 1.42, -.13, .125], [1.05, 1.05, -.11, .115], [.99, .76, -.09, .09]];
        spine.forEach(([x, y, z, r], k) => pts.push([x + dx * r + .02 * Math.sin(k * 1.4 + i), y + (k ? dx * -.03 : 0), z + dz * r, [.055, .080, .092, .095, .09, .07, .04][k], [.03, .045, .05, .05, .045, .035, .02][k]]));
        const q = Math.sin(i * 2.4); pts.push([1.03 + dx * .05 + .05 * q, .53 + .09 * q, -.05 + dz * .06, .003, .003]);
        lockDown(h, pts, tone, i * 1.9);
      }
    }
    for (const s of sides) { const h = mirror(head, s); line(h, honey, .008, [.612, 1.36, .33], [.614, 1.29, .335]); star(h, hot, .614, 1.235, .345, .058, 5); }
    // Sequin jacket over a bright top.
    torso(p, white, 0xffc2e2); star(p, honey, 0, .93, .218, .085, 5); ball(p, ink1, 0, .64, 0, .235, .14, .20);
    sheet(p, sequin, 34, 8, (u, v) => { const a = .50 + u * (tau - 1.0), y = 1.115 - .36 * v, r = .13 + .145 * Math.sin(Math.min(1, v * 1.7 + .25) * pi / 2) + .015 * v; return new V(Math.sin(a) * r * 1.03, y, Math.cos(a) * r * .92); }, (u, v) => mix(mix(0xff9bdc, 0xbfa8ff, .5 + .5 * Math.sin(u * 9)), 0x8fe9ff, .5 + .5 * Math.sin(u * 7 + v * 5)), { thick: .03 });
    skirt(p, { y1: .73, y0: .36, r1: .225, r0: .47, folds: 14, amp: .030, detail: 4, colour: (v, k) => v > .84 ? hex(hot) : mix(ink1, 0x5a4590, .5 + .5 * k), rows: 7 });
    skirt(p, { y1: .70, y0: .31, r1: .20, r0: .43, folds: 13, amp: .028, detail: 4, colour: (v) => mix(hot, 0xffc2e6, v), rows: 4 });
    tor(p, chrome, 0, .735, 0, .246, .024, true).scale.y = .88; star(p, honey, 0, .735, .245, .072, 5);
    for (const s of sides) {
      const a = limb(p, s, 'arm'), l = limb(p, s, 'leg');
      barearm(a, fair);
      const sl = group(a, .33, .935, 0); sl.rotation.z = .33;
      sheet(sl, sequin, 24, 7, (u, v) => { const t = u * tau, r = .085 + .050 * Math.sin(v * pi) ** .7 * (1 + .05 * Math.cos(t * 6)) - .012 * v; return new V(Math.sin(t) * r, .075 - .33 * v, Math.cos(t) * r); }, (u, v) => mix(mix(0xff9bdc, 0xbfa8ff, .5 + .5 * Math.sin(u * 12)), 0x8fe9ff, v), { wrap: true, thick: .016 });
      tor(a, hot, .432, .635, .012, .076, .018, true).rotation.y = .28;
      boot(l, chromeB, hot, .315, (v) => hex(v.y > .40 ? fair : white)); star(l, hot, .155, .125, .19, .042, 5);
      tor(l, hot, .152, .325, 0, .088, .014, true);
    }
    // Notes that burst out only while she cheers.
    const notes = bind(group(p), 'swirl');
    const cols = [honey, pinkGlow, skyGlow];
    for (let k = 0; k < 3; k++) for (const [a, r, y, z] of [[0, 1.12, 1.55, 1], [.7, 1.02, .75, .8], [1.4, 1.22, 2.05, .85]]) {
      const q = group(notes); q.rotation.y = k * tau / 3 + a; const n = group(q, 0, y, r), m = cols[(a * 10 | 0) % 3]; n.scale.setScalar(z);
      ball(n, m, -.05, -.10, 0, .058, .042, .035, .35); line(n, m, .014, [0, -.09, 0], [0, .12, 0]); line(n, m, .018, [0, .12, 0], [.07, .075, 0], [.08, .01, 0]);
    }
    return p;
  }

  function moon() {
    const p = new T.Group(), head = bind(group(p), 'head'); head.scale.x = .95;
    const fair = 0xfff0e4, snow = 0xfffdf8, ice = 0xb9d4ff, sash = 0xc8354f, dusk = 0x6f8fe0;
    const tone = dye(0x1c2145, 0x252c5a, 0x323c78, 0x7f93e6, 1.0, .45, 0x7f95e8);
    face(head, { fair, blush: 0xff9aa0, lash: 0x2b2340, iris: [0x6b4a22, 0xf3c86a, 0x33220f], lips: 0xc93549, brow: 0x353a66, calm: true, shape: { w: .474, h: .575, jaw: .19, cheek: .006, chin: .020 } });
    // A red petal mark on the forehead.
    for (const r of [-.55, 0, .55]) { const q = group(head, 0, 1.775, front(0, 1.775) + .001); q.rotation.z = r; ball(q, 0xd8344a, 0, .026, 0, .0125, .030, .006); }
    scalp(head, tone);
    mane(head, { tone, wave: .035, flare: .10, layers: [{ n: 14, spread: 2.02, w: .165, y1: .42, k: .985, vary: .06, side: .34 }, { n: 12, spread: 1.9, w: .145, y1: .62, k: 1.03, vary: .09, side: .28 }] });
    bangs(head, 0, [[-.62, 1.10, .115, .012], [.62, 1.10, .115, .012], [-.54, 1.62, .10], [.54, 1.62, .10], [-.40, 1.84, .09, .008], [.40, 1.84, .09, .008], [-.22, 1.93, .08], [.22, 1.93, .08], [-.08, 1.965, .06, .008], [.08, 1.965, .06, .008]], tone);
    // Two looped knots of hair above a gold moon crown.
    for (const s of sides) {
      const h = mirror(head, s), loop = [];
      for (let i = 0; i <= 12; i++) { const a = -pi * .5 + i / 12 * tau; loop.push([.225 + Math.cos(a) * .165, 2.47 + Math.sin(a) * .225, -.12, .066 + .012 * Math.sin(i), .055]); }
      strand(h, loop, (y, o) => tone(2.0, 2, o), { seg: 30, n: 9, repeat: 1.3 });
      tor(h, gold, .20, 2.285, -.11, .072, .018, true); ball(h, pearlM2, .225, 2.47, -.12, .055);
      // Hairpins with swinging beads.
      const pin = group(h, .56, 2.06, .24); pin.rotation.y = .8; for (let k = 0; k < 5; k++) { const f = group(pin); f.rotation.z = k * tau / 5; ball(f, pearlM2, 0, .045, 0, .028, .042, .016); } ball(pin, honey, 0, 0, .02, .028);
      for (const [dx, n] of [[-.035, 3], [.035, 4]]) { line(pin, honey, .0055, [dx, -.03, .02], [dx, -.03 - n * .06, .03]); for (let k = 1; k <= n; k++) ball(pin, k === n ? jade : pearlM2, dx, -.03 - k * .06, .03, k === n ? .024 : .015); }
      line(h, honey, .007, [.61, 1.30, .37], [.612, 1.235, .375]); ball(h, jade, .612, 1.195, .378, .028, .044, .024);
    }
    const crown = group(head, 0, 2.105, .545); crown.rotation.x = -.35;
    line(crown, gold, .019, ...[-1, -.6, -.2, .2, .6, 1].map((t) => [t * .43, .035 - .05 * t * t, -.20 * t * t]));
    { const pts = []; for (let i = 0; i <= 12; i++) { const a = -pi * .5 + (i / 12 - .5) * 4.3; pts.push([Math.cos(a) * .125, .165 + Math.sin(a) * .125, .02, Math.max(.004, .036 * Math.sin(pi * i / 12)), Math.max(.004, .028 * Math.sin(pi * i / 12))]); } sweep(crown, moonGlow, pts, 26, 9); }
    ball(crown, jade, 0, .035, .02, .034); for (const s of sides) { ball(crown, honey, s * .20, .055, -.0, .024); ball(crown, honey, s * .33, .03, -.07, .019); }
    // The full moon at her back.
    const disc = group(p, 0, 1.64, -1.02);
    tint((() => { const o = mesh(disc, new T.CircleGeometry(.80, 48), moonFace, 0, 0, 0); return o; })(), paint(0xfff4cf));
    const lunar = (x, y) => { let k = 0; for (const [a, b, r] of [[-.35, .30, .24], [.10, .48, .15], [.38, .12, .20], [-.10, -.08, .17], [-.48, -.22, .16], [.22, -.42, .22], [-.18, -.56, .12], [.58, -.18, .10]]) k = Math.max(k, 1 - ease(r * .45, r * 1.1, Math.hypot(x - a, y - b))); return mix(mix(0xfffbe6, 0xffe9ad, Math.hypot(x, y) ** 2), 0xf0cf8e, k * .75); };
    for (const s of sides) sheet(disc, moonFace, 56, 14, (u, v) => { const t = u * tau * s, r = Math.max(.002, v * .80); return new V(Math.sin(t) * r, Math.cos(t) * r, s * (.012 + .055 * Math.sqrt(1 - v * v))); }, (u, v) => { const t = u * tau * s; return lunar(Math.sin(t) * v * .9, Math.cos(t) * v * .9); }, { wrap: true, thick: .004 });
    tor(disc, gold, 0, 0, 0, .825, .024);
    // Robes: a trailing white skirt, crossed collar and a crimson sash.
    torso(p, snow, 0xe6efff);
    skirt(p, { y1: .74, y0: .035, r1: .225, r0: .60, folds: 13, amp: .030, colour: (v, k) => v > .93 ? hex(0xf0b44a) : mix(snow, 0x9db8ff, ease(.45, 1, v) + .07 * k), rows: 14, bow: .95 });
    skirt(p, { y1: .75, y0: .33, r1: .235, r0: .50, folds: 9, amp: .022, colour: (v, k) => v > .91 ? hex(0xf0b44a) : mix(0xf4f7ff, ice, v + .08 * k), rows: 11, detail: 7, cut: .07 });
    tint(sweep(p, satin, [[0, .745, 0, .252, .222], [0, .80, 0, .262, .232], [0, .865, 0, .256, .226]], 5, 26), paint(sash));
    for (const y of [.745, .865]) tor(p, gold, 0, y, 0, .252, .013, true).scale.y = .885;
    const knot = group(p, 0, .805, .235); ball(knot, gold, 0, 0, 0, .046); ball(knot, jade, 0, 0, .035, .026);
    for (const s of sides) tint(sweep(knot, satin, [[s * .01, -.02, .02, .024, .012], [s * .045, -.17, .135, .036, .012], [s * .055, -.36, .235, .042, .012], [s * .06, -.45, .275, .040, .010]], 10, 7), (v) => mix(sash, 0xff7f8f, -v.y * 1.6));
    lock(p, [[.17, 1.12, .13, .034, .012], [.06, .99, .212, .036, .012], [-.05, .88, .235, .034, .012]], () => hex(0xf0b44a), 10, 7, satin); lock(p, [[-.17, 1.12, .13, .034, .012], [-.06, .99, .222, .036, .012], [.05, .88, .245, .034, .012]], () => hex(0xf0b44a), 10, 7, satin);
    for (const s of sides) {
      const a = limb(p, s, 'arm'), l = limb(p, s, 'leg'), r = limb(p, s, 'wing');
      barearm(a, fair, { wrist: jade });
      const sl = group(a, .33, .94, 0); sl.rotation.z = .36;
      sheet(sl, satin, 32, 9, (u, v) => { const t = u * tau, d = Math.max(0, -Math.cos(t)), w = .078 + .03 * Math.sin(v * pi * .6) + .085 * v ** 2; return new V(Math.sin(t) * w, .08 - .37 * v - .16 * d * v * v, Math.cos(t) * w - .12 * d * v * v); }, (u, v) => v > .90 ? hex(0xf0b44a) : mix(snow, dusk, v ** 1.8 * .8), { wrap: true, thick: .014 });
      ball(l, sash, .13, .075, .06, .075, .058, .120);
      // A silk ribbon arcs behind the shoulders and floats out at each side.
      lock(r, [[.02, .86, -.42, .075, .010], [.36, .96, -.44, .085, .010], [.70, .94, -.28, .080, .010], [.86, .74, -.10, .078, .010], [.76, .46, .0, .075, .010], [.86, .24, .05, .068, .010], [1.02, .15, -.02, .05, .009], [1.10, .22, -.10, .004]], (v) => mix(0xffe6b8, 0xff9fb4, ease(1.1, .2, v.y)), 34, 8, silk);
    }
    // A small jade rabbit rides on one hand.
    const pet = limb(p, -1, 'arm'), b = group(pet, .475, .565, .10); b.rotation.set(.10, -.25, -.08);
    ball(b, jade, 0, .055, -.01, .082, .080, .092); ball(b, jade, 0, .165, .035, .066, .060, .060); ball(b, pearlM2, 0, .06, -.105, .032);
    for (const s of sides) { lock(b, [[s * .022, .205, .02, .014, .010], [s * .035, .275, .005, .022, .012], [s * .045, .345, -.012, .003]], (v) => mix(0x74e0b4, 0xd2ffe8, ease(.2, .34, v.y)), 8, 7, wet); ball(b, 0x173f36, s * .030, .172, .088, .010, .013, .007); ball(b, jade, s * .038, .02, .065, .026, .022, .036); }
    ball(b, 0xff9fb4, 0, .153, .098, .008, .006, .005);
    return p;
  }
  const glowing = (c, e, metal = .1, rough = .2) => { const m = material(c, metal, rough); m.emissive.set(e); return m; };
  const lilacGlow = ink(0xe2c4ff), pinkGlow = ink(0xff7cc4), skyGlow = ink(0x8fecff);
  const violetGem = glowing(0xb27bff, 0x3b1470), bootM = material(0x3a2270, .1, .38), chrome = glowing(0xdfe6ff, 0x1c2030, .45, .22), chromeB = glowing(0xf0eaff, 0x241f33, .35, .25);
  const sequin = material(0xffffff, .45, .24); sequin.userData.bump = () => require('../textures').makeSequinTexture(); sequin.userData.texture = () => require('../textures').makeSequinTexture(true);
  const glass = material(0xffffff, .05, .18); glass.opacity = .74; glass.emissive.set(0x2a1830); const frame = material(0x8a4fd0, .1, .35);
  const jade = glowing(0x62d9a8, 0x0d3a2a, .05, .22), pearlM2 = material(0xfff4ea, .12, .2);
  const moonGlow = glowing(0xffe7a0, 0x8a6520, .1, .3), moonFace = material(0xffffff, 0, .8); moonFace.emissive.set(0x6a5a38);
  return { princess, mermaid, fairy, witch, popstar, moon };
};
