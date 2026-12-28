// The Enchanted set. Same half-metre art units and joints as immortals.js, with colour blended per vertex.
'use strict';
module.exports = ({ T, forge, group, mesh, ball, sweep, line, mirror, tor, star,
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
  function sheet(p, m, nu, nv, at, colour, { wrap = false, thick = .012, one = 0 } = {}) {
    const pos = [], col = [], uv = [], idx = [], w = nu + 1, pts = [], nor = [];
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
      const u = j / nu, v = i / nv, e = 1e-3, c = at(u, v);
      const du = at(u + e, v).sub(at(u - e, v)), dv = at(u, Math.min(1, v + e)).sub(at(u, Math.max(0, v - e)));
      const n = du.cross(dv);
      pts.push(c); nor.push(n.lengthSq() > 1e-14 ? n.normalize() : new V(0, 1, 0));
    }
    const count = one ? 0 : pts.length;
    for (const side of one ? [one] : [1, -1]) pts.forEach((c, k) => {
      const q = c.clone().addScaledVector(nor[k], side * thick / 2), h = colour((k % w) / nu, Math.floor(k / w) / nv, side);
      pos.push(q.x, q.y, q.z); col.push(h.r, h.g, h.b); uv.push((k % w) / nu * 5, Math.floor(k / w) / nv * 2);
    });
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
      const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
      if (one >= 0) idx.push(a, b, c, b, d, c);
      if (one <= 0) idx.push(a + count, c + count, b + count, b + count, c + count, d + count);
    }
    // Close the rim so the edge has a visible thickness.
    const rim = [];
    for (let j = 0; j <= nu; j++) rim.push(nv * w + j);
    if (!wrap) { for (let i = nv - 1; i >= 0; i--) rim.push(i * w + nu); for (let i = 1; i < nv; i++) rim.unshift((nv - i) * w); }
    if (!one) for (let i = 1; i < rim.length; i++) { const a = rim[i - 1], b = rim[i]; idx.push(a, b, a + count, b, b + count, a + count); }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    if (wrap) { // one smooth normal along the closing seam
      const g = geo.attributes.normal;
      for (let k = 0; k < pos.length / 3; k += w) { const a = k, b = k + nu, m = new V(g.getX(a) + g.getX(b), g.getY(a) + g.getY(b), g.getZ(a) + g.getZ(b)).normalize(); g.setXYZ(a, m.x, m.y, m.z); g.setXYZ(b, m.x, m.y, m.z); }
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
    o.scale.set(SK[0], SK[1] * 1.034, SK[2]);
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




  const glowing = (c, e, metal = .1, rough = .2) => { const m = material(c, metal, rough); m.emissive.set(e); return m; };
  const lilacGlow = ink(0xe2c4ff), pinkGlow = ink(0xff7cc4), skyGlow = ink(0x8fecff);
  const violetGem = glowing(0xb27bff, 0x3b1470), bootM = material(0x3a2270, .1, .38), chrome = glowing(0xdfe6ff, 0x1c2030, .45, .22), chromeB = glowing(0xf0eaff, 0x241f33, .35, .25);
  const sequin = material(0xffffff, .45, .24); sequin.userData.bump = () => require('../textures').makeSequinTexture(); sequin.userData.texture = () => require('../textures').makeSequinTexture(true);
  const glass = material(0xffffff, .05, .18); glass.opacity = .74; glass.emissive.set(0x2a1830); const frame = material(0x8a4fd0, .1, .35);
  const jade = glowing(0x62d9a8, 0x0d3a2a, .05, .22), pearlM2 = material(0xfff4ea, .12, .2);
  const moonGlow = glowing(0xffe7a0, 0x8a6520, .1, .3), moonFace = material(0xffffff, 0, .8); moonFace.emissive.set(0x6a5a38);
  // ---- second generation: painted eyes, flowing hair, longer figure, baked soft shadow ----
  // Darkens and enriches every vertex by how much of the sky it can see. Runs once at build time.
  function occlude(items) {
    const R = 360, S = 1.75, buf = new Float32Array(R * R), D = 56;
    for (let k = 0; k < D; k++) {
      const y = 1 - (k + .5) / D * 1.75, r = Math.sqrt(1 - y * y), t = k * 2.39996, d = new V(Math.cos(t) * r, y, Math.sin(t) * r);
      const u = new V(d.z, 0, -d.x).normalize(), v = d.clone().cross(u);
      buf.fill(-9);
      const px = (P, i, e, off = 0) => ((P[i] * e.x + (P[i + 1] - 1.3) * e.y + P[i + 2] * e.z) / S + 1) * R / 2;
      for (const { P, idx, blinks } of items) if (!blinks) for (let i = 0; i < idx.length; i += 3) {
        const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3;
        const x0 = px(P, A, u), y0 = px(P, A, v), x1 = px(P, B, u), y1 = px(P, B, v), x2 = px(P, C, u), y2 = px(P, C, v);
        const z = (j) => P[j] * d.x + (P[j + 1] - 1.3) * d.y + P[j + 2] * d.z, z0 = z(A), z1 = z(B), z2 = z(C), area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
        if (Math.abs(area) < 1e-9) continue;
        for (let yy = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)); yy < R && yy + .5 <= Math.max(y0, y1, y2); yy++)
          for (let xx = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - .5)); xx < R && xx + .5 <= Math.max(x0, x1, x2); xx++) {
            const w1 = ((xx + .5 - x0) * (y2 - y0) - (x2 - x0) * (yy + .5 - y0)) / area, w2 = ((x1 - x0) * (yy + .5 - y0) - (xx + .5 - x0) * (y1 - y0)) / area;
            if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
            const h = z0 + (z1 - z0) * w1 + (z2 - z0) * w2; if (h > buf[yy * R + xx]) buf[yy * R + xx] = h;
          }
      }
      for (const { N, P, Q, sum, all } of items) for (let i = 0; i < N; i++) {
        const j = i * 3, c = Q[j] * d.x + Q[j + 1] * d.y + Q[j + 2] * d.z; if (c <= .05) continue;
        const w = c * (.75 + .25 * d.y), e = .022, X = [P[j] + Q[j] * e, P[j + 1] + Q[j + 1] * e, P[j + 2] + Q[j + 2] * e];
        const fx = px(X, 0, u) - .5, fy = px(X, 0, v) - .5, h = X[0] * d.x + (X[1] - 1.3) * d.y + X[2] * d.z + .014, ix = Math.floor(fx), iy = Math.floor(fy);
        let vis = 0;
        for (const [ox, oy, q] of [[0, 0, (1 - fx + ix) * (1 - fy + iy)], [1, 0, (fx - ix) * (1 - fy + iy)], [0, 1, (1 - fx + ix) * (fy - iy)], [1, 1, (fx - ix) * (fy - iy)]]) { const b = buf[(iy + oy) * R + ix + ox]; vis += q * (b === undefined || b <= h ? 1 : 0); }
        all[i] += w; sum[i] += w * vis;
      }
    }
  }
  // With lidded set, eyes cast no shadow, so closing them leaves no dark patch.
  function shade(root, strength = 1, lidded = false) {
    root.updateMatrixWorld(true);
    const items = [], whites = new Map(), a = new V(), n = new V(), nm = new T.Matrix3();
    root.traverse((o) => {
      if (!o.isMesh || o.material.isMeshBasicMaterial || o.material.userData.flat || o.material.opacity < 1) return;
      for (let q = o; q; q = q.parent) if (q.userData.joint === 'swirl' || q.userData.joint === 'MouthOpen') return;
      let blinks = false; if (lidded) for (let q = o; q; q = q.parent) if (/^eye[LR]$/.test(q.userData.joint)) blinks = true;
      const g = o.geometry = o.geometry.clone(), m = o.material, N = g.attributes.position.count;
      if (!g.attributes.color) {
        const c = new Float32Array(N * 3); for (let i = 0; i < N; i++) c.set([m.color.r, m.color.g, m.color.b], i * 3);
        g.setAttribute('color', new T.BufferAttribute(c, 3));
        const key = [m.metalness, m.roughness, m.emissive.getHex()].join();
        if (!whites.has(key)) { const w = m.clone(); w.color.set(0xffffff); whites.set(key, w); }
        o.material = whites.get(key);
      }
      nm.getNormalMatrix(o.matrixWorld);
      const P = new Float32Array(N * 3), Q = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { a.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); P.set([a.x, a.y, a.z], i * 3); Q.set([n.x, n.y, n.z], i * 3); }
      items.push({ g, N, P, Q, blinks, idx: g.index ? g.index.array : Uint32Array.from({ length: N }, (_, i) => i), sum: new Float32Array(N), all: new Float32Array(N) });
    });
    occlude(items);
    for (const { g, N, sum, all } of items) {
      const c = g.attributes.color;
      for (let i = 0; i < N; i++) {
        const o = all[i] ? sum[i] / all[i] : .4, s = (1 - ease(.02, .80, o)) * strength, dim = 1 - .50 * s, p = 1 + .42 * s;
        c.setXYZ(i, ...[c.getX(i), c.getY(i), c.getZ(i)].map((q) => Math.min(1, Math.max(0, q)) ** p * dim));
      }
    }
  }
  // An iris painted at twice its final size: dark lid shadow, lit lower half, fine rays, soft pupil and catchlights.
  function eyePaint([dark, mid, light, deep], fill = .84, raw = false, pup = [.52, .30]) {
    const { paintTexture } = require('../textures'), px = (h) => [h >> 16, h >> 8 & 255, h & 255];
    const [D, M, L, K] = [dark, mid, light, deep].map(px), blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
    const at = (u, v) => {
      const x = u * 2 - 1, y = 1 - v * 2, X = x / fill, Y = (y + .02) / .97, r = Math.hypot(X, Y), a = Math.atan2(Y, X);
      let c = blend([255, 250, 247], [206, 190, 205], ease(.35, .95, y) * .85);
      let i = blend(D, M, ease(.55, -.25, Y)); i = blend(i, L, ease(-.05, -.80, Y) * ease(1.05, .30, Math.abs(X)));
      const ray = .5 + .5 * Math.sin(a * 46 + Math.sin(a * 17) * 2.2); i = blend(i, L, .20 * ray * ease(.35, .60, r) * ease(.95, .7, r) * ease(.5, -.4, Y));
      i = blend(i, K, ease(...pup, Math.hypot(X * 1.12, Y * .92 - .04)) * .96);
      i = blend(i, L, .55 * ease(.07, .0, Math.abs(Math.hypot(X, Y - .02) - .60)) * ease(.0, -.5, Y));
      i = blend(i, K, ease(.80, .98, r) * .92);
      i = blend(i, K, ease(.35, 1, Y) * .50);
      c = blend(c, i, ease(1.015, .985, r));
      const dot = (cx, cy, rx, ry, e = .06) => ease(1 + e, 1 - e, Math.hypot((x - cx) / rx, (y - cy) / ry));
      c = blend(c, [255, 255, 255], dot(-.30, .34, .235, .235)); c = blend(c, [255, 255, 255], dot(.27, -.40, .115, .12, .10) * .95); c = blend(c, [255, 255, 255], dot(.36, -.12, .052, .055, .2) * .85);
      return blend(c, [255, 255, 255], .30 * dot(-.05, -.62, .36, .16, .8));
    };
    if (raw) return at;
    return () => paintTexture(224, 224, (u, v) => { const s = [0, 0, 0], e = .25 / 224; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) at(u + i * e, v + j * e).forEach((q, k) => { s[k] += q / 4; }); return [...s, 255]; });
  }
  function eyes(head, { iris, lash, brow, fair, w: W = .128, h: H = .150, tilt = .014, half = 0, wing = 1, browUp = 0, browTilt = 0, fill = .91 }) {
    const m = material(0xffffff, 0, .22); m.userData.flat = true; m.userData.texture = eyePaint(iris, fill); m.emissive.set(0x2a2628);
    const EX = .220, EY = 1.530, lid = (t) => { // outline: broad above, narrower and rounder below, outer corner raised
      const c = Math.cos(t), s = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** (s > 0 ? .78 : .92) * (s > 0 ? 1 : 1 - .10 * s * s), y = s > 0 ? s ** .86 * (1 - half) : -(Math.abs(s) ** .95); return [x * W, y * H + x * tilt]; };
    for (const s of sides) {
      const h = mirror(head, s), z0 = cheekZ(EX, EY), e = bind(group(h, EX, EY, z0), s > 0 ? 'eyeL' : 'eyeR');
      const on = (x, y, d = 0) => new V(x, y, cheekZ(EX + x, EY + y) - z0 + d);
      const pos = [], uv = [], idx = [], n = 40, rings = 7;
      for (let i = 0; i <= rings; i++) for (let j = 0; j <= n; j++) { const [x, y] = lid(j / n * tau), k = i / rings, q = on(x * k, y * k, .006 + .012 * (1 - k * k)); pos.push(q.x, q.y, q.z); uv.push(.5 + s * x * k / W / 2 * .97, .5 - y * k / H / 2 * .97); if (i && j) { const b = i * (n + 1) + j, a = b - n - 1; idx.push(a - 1, b - 1, a, a, b - 1, b); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); mesh(e, g, m);
      // Upper lash: one tapered ribbon that ends in a wing, with two short lashes.
      const up = []; for (let k = 0; k <= 9; k++) { const t = pi * (1.03 - k / 9 * .98), [x, y] = lid(t), q = on(x * 1.01, y * 1.02 + .004, .020), f = k / 9; up.push([q.x, q.y, q.z, .0045 + .0135 * Math.sin(Math.min(1, f * 1.1) * pi * .62) ** 1.2, .007]); }
      const w1 = on(W * (1 + .17 * wing), .062 * (1 - half) + tilt - .014, .016), w2 = on(W * (1 + .30 * wing), .094 * (1 - half) + (tilt - .014) * 1.4, .008); up.push([w1.x, w1.y, w1.z, .010, .006], [w2.x, w2.y, w2.z, .0012, .001]);
      sweep(e, lash, up, 34, 8);
      for (const [x, y, dx, dy] of [[.108, .112, .046, .040], [.128, .076, .052, .030]].map(([x, y, a, b]) => [x * W / .128, y * H / .150 * (1 - half) + (tilt - .014) * x / W, a, b])) { const a = on(x, y, .02), b = on(x + dx * .6, y + dy * .45, .02), c = on(x + dx, y + dy, .014); sweep(e, lash, [[a.x, a.y, a.z, .010, .006], [b.x, b.y, b.z, .007, .005], [c.x, c.y, c.z, .001, .001]], 7, 6); }
      // Lower lash on the outer third, and a crease above the lid.
      const low = []; for (let k = 0; k <= 4; k++) { const [x, y] = lid(-.10 - k * .24), q = on(x, y - .002, .012); low.push([q.x, q.y, q.z, k === 4 ? .001 : .0042, .004]); } sweep(e, mixHex(lash, fair, .25), low, 12, 6);
      const fold = []; for (let k = 0; k <= 5; k++) { const [x, y] = lid(pi * (.80 - k * .125)), q = on(x * 1.04, y * 1.0 + .040, .004); fold.push([q.x, q.y, q.z, k % 5 ? .0042 : .001, .003]); } sweep(h, mixHex(lash, fair, .55), fold.map(([x, y, z, ...r]) => [x + EX, y + EY, z + z0, ...r]), 16, 6);
      const b = [[.125, 1.782, .004], [.205, 1.806, .0125], [.290, 1.800, .0105], [.350, 1.772, .002]]; b.forEach((q) => { const [x, y, r] = q, Y = y + browUp + browTilt * (x - .23) / .11; q.splice(0, 3, x, Y, cheekZ(x, Y) + .004, r, .006); }); sweep(h, brow, b, 16, 6);
    }
  }
  const mixHex = (a, b, t) => mix(a, b, t).getHex();
  // Head surface, nose and a soft two-tone mouth.
  function visage(head, { fair, blush, lips, shape, nose = {}, mouth = 'smile' }) {
    F = shape;
    // Grid lines gather round the nose, so its small curves stay smooth without a denser head.
    const nu = 56, nv = 38, geo = new T.SphereGeometry(1, nu, nv), P = geo.attributes.position, w = nu + 1, v0 = .605;
    const N = { tip: .036, w: .025, up: .030, down: .019, bridge: .007, wing: .005, pink: .30, under: .30, shine: .55, y: 1.448, ...nose };
    const bell = (d, r) => Math.exp(-((d / r) ** 2));
    const rise = (x, y) => { const d = y - N.y; return N.tip * bell(x, N.w) * bell(d, d > 0 ? N.up : N.down) + N.bridge * bell(x, .024) * ease(-.01, .03, d) * ease(.14, .02, d) + N.wing * bell(Math.abs(x) - N.w * 1.1, .015) * bell(d + .010, .016); };
    const lip = (x, y) => .009 * Math.exp(-((x / .060) ** 2 + ((y - 1.325) / .020) ** 2)) - .010 * Math.exp(-((x / .055) ** 2 + ((y - 1.290) / .016) ** 2));
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
      let a = j / nu - .25; if (a > .5) a -= 1; const phi = tau * (.25 + a * .28 + .72 * 4 * a ** 3), d = i / nv - v0, side = d < 0 ? v0 : 1 - v0, th = pi * (v0 + d * .36 + .64 * d ** 3 / side ** 2);
      const x = -Math.cos(phi) * Math.sin(th), y = Math.cos(th), z = Math.sin(phi) * Math.sin(th), X = x * jawWidth(y), Y = FY + y * F.h;
      P.setXYZ(i * w + j, X, Y, z > 0 ? faceDepth(x, y, z) + ease(.2, .5, z) * (rise(X, Y) + lip(X, Y)) : FZ + z * FD);
    }
    geo.computeVertexNormals();
    const G = geo.attributes.normal; for (let v = 0; v <= nv; v++) { const a = v * w, b = a + nu, m = new V(G.getX(a) + G.getX(b), G.getY(a) + G.getY(b), G.getZ(a) + G.getZ(b)).normalize(); G.setXYZ(a, m.x, m.y, m.z); G.setXYZ(b, m.x, m.y, m.z); }
    const spot = (v, x, y, a, b) => Math.exp(-(((Math.abs(v.x) - x) / a) ** 2 + ((v.y - y) / b) ** 2)) * ease(.2, .45, v.z);
    tint(mesh(head, geo, skin), (v) => {
      const c = mix(fair, blush, .74 * spot(v, .315, 1.385, .105, .062) + .16 * spot(v, 0, 1.10, .12, .05)), d = v.y - N.y;
      if (v.z < .3) return c;
      c.lerp(hex(blush), N.pink * bell(v.x, N.w * 1.4) * bell(d, .030)); c.lerp(hex(N.dark ?? 0xc4606a), N.under * bell(v.x, N.w) * bell(d + N.down * 1.15, .013)); return c.lerp(hex(0xffffff), N.shine * bell(v.x, .012) * bell(d - .012, .013));
    });
    const at = (x, y, d) => [x, y, cheekZ(x, y) + d];
    // The open mouth is its own joint, so it can move when they speak. A closed smile keeps it folded away.
    const wide = mouth === 'open', hinge = bind(group(head, 0, 1.342, cheekZ(0, 1.342)), 'MouthOpen'), inner = group(hinge, 0, -1.342, -cheekZ(0, 1.342));
    {
      const W = wide ? .066 : .056, D = wide ? .070 : .062, lift = wide ? 0 : .010, top = (x) => 1.342 + .016 * (x / W) ** 2, m = material(0xffffff, 0, .45); m.userData.flat = true;
      sheet(inner, m, 18, 10, (u, v) => { const x = (u * 2 - 1) * W, y = top(x) - v * D * (1 - Math.abs(x / W) ** 2.2) ** .7; return new V(x, y, cheekZ(x, y) + .007 + lift); }, (u, v) => { const x = Math.abs(u * 2 - 1); return v < .17 && x < .9 ? hex(0xfffaf6) : mix(0x7c1c38, 0xff8492, ease(.45, .72, v) * (1 - ease(.4, .95, x))); }, { thick: .0004, one: -1 });
      sweep(inner, lips, [-1.08, -.7, -.35, 0, .35, .7, 1.08].map((t) => [...at(t * W, top(t * W), .009 + lift), Math.max(.0016, .0062 * (1 - (t / 1.1) ** 2) ** .5), .004]), 24, 7);
      tint(sweep(inner, satin, [-.8, -.4, 0, .4, .8].map((t) => { const x = t * W, y = top(x) - D * (1 - Math.abs(t) ** 2.2) ** .7; return [...at(x, y, .006 + lift), .0055 * (1 - .8 * t * t), .004]; }), 14, 7), () => mix(fair, lips, .55));
    }
    if (wide) return;
    const [MW, MB, MT] = { smile: [.064, .026, 0], smirk: [.062, .022, .012], calm: [.050, .020, 0] }[mouth];
    const smile = [-1, -.72, -.36, 0, .36, .72, 1].map((t) => { const y = 1.322 + MB * t * t + MT * t; return [...at(t * MW, y, .006),   .0016 + .0060 * (1 - t * t) ** .7, .004]; });
    sweep(head, lips, smile, 26, 8);
    tint(sweep(head, satin, [-1, -.5, 0, .5, 1].map((t) => [...at(t * .024, 1.303 + .005 * t * t, .000), .001 + .0055 * (1 - t * t), .003]), 12, 8), () => mix(fair, lips, .28));
  }
  // One flowing mass of hair from crown to tips, folded into clumps that twist as they fall.
  function fall(head, { spread, tone, end = .42, wave = 1, clumps = 9, body = 1, side = .30, tuck = .22 }) {
    const base = (f) => end + side * f ** 4;
    const at = (u, t) => {
      const f = u * 2 - 1, hug = 1 - .085 * ease(.80, 1, Math.abs(f)), id = u * clumps, twist = wave * .42 * Math.sin(t * 7.2 + Math.sin(id * 1.7) * .5) * ease(.38, .95, t);
      const c = Math.abs(Math.sin((id + twist) * pi)), small = Math.abs(Math.sin((id * 2.6 + twist * 1.6 + .3) * pi)), tip = base(f) - .24 * c ** 1.4 + .06 * Math.sin(id * 2.3);
      const e = Math.min(1, t / .34), over = 1 + (.030 * c + .014 * small) * ease(.02, .4, t) + .045 * c * ease(.4, .9, t);
      const az = f * spread * (1 - .07 * ease(.4, 1, t)) + wave * .055 * Math.sin(t * 7.2 + f * 2) * ease(.4, 1, t);
      const y = t < .34 ? 1.69 + SK[1] * (1.004 + .031 * ease(.02, .30, e)) * Math.cos(.05 + e * 1.52) * (1 - (1 - hug) * ease(.08, .40, e)) : 1.69 + (tip - 1.69) * ((t - .34) / .66) ** 1.05;
      const drop = Math.max(0, (t - .34) / .66), ring = (t < .34 ? Math.sin(.05 + e * 1.52) : 1 - .13 * ease(0, .38, drop) * (1 - ease(.42, .95, drop)) + .13 * body * ease(.35, .95, drop) - tuck * ease(.80, 1, drop)) + wave * .022 * Math.sin(t * 14.4 + id) * drop;
      return new V(Math.sin(az) * SK[0] * 1.03 * ring * over * hug, y, CX - Math.cos(az) * SK[2] * 1.05 * ring * over * hug);
    }, paint = (u, t) => { const id = u * clumps, tw = wave * .42 * Math.sin(t * 7.2 + Math.sin(id * 1.7) * .5) * ease(.38, .95, t), c = Math.abs(Math.sin((id + tw) * pi)), fine = Math.sin(u * 190 + Math.sin(u * 63) * 3); return tone(2.32 - 1.9 * t, Math.floor(id) * 1.7).multiplyScalar(.74 + .28 * c ** .7 + .045 * fine); };
    sheet(head, tress, 80, 23, at, paint, { thick: .035, one: 1 }); sheet(head, tress, 54, 9, at, (u, t) => paint(u, t).multiplyScalar(.8), { thick: .035, one: -1 });
  }
  // A single sculpted lock: broad, softly ridged on top, tapering to a point.
  function curl(p, pts, tone, { seg = 20, n = 11, seed = 0 } = {}) {
    const c = new T.CatmullRomCurve3(pts.map((a) => new V(a[0], a[1], a[2]))), r = new T.CatmullRomCurve3(pts.map((a) => new V(a[3], a[4], 0)));
    const pos = [], col = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, o = c.getPoint(t), axis = c.getTangent(t), q = r.getPoint(t), out = new V(o.x, Math.max(0, o.y - 1.69), o.z - CX).normalize(), wide = axis.clone().cross(out).normalize(), up = wide.clone().cross(axis).normalize(), h = tone(o.y, seed, o);
      for (let k = 0; k <= n; k++) {
        const a = k / n * tau, x = Math.cos(a), y = Math.sin(a), groove = y > 0 ? .5 + .5 * Math.cos(x * 8.5 + seed + Math.sin(t * 5) * .8) : 0;
        const d = o.clone().addScaledVector(wide, x * Math.max(.0006, q.x)).addScaledVector(up, y * Math.max(.0006, q.y) * (1 - .30 * groove));
        pos.push(d.x, d.y, d.z); uv.push(k / n, t * 2.2);
        const e = (.74 + .26 * Math.max(0, y)) * (1 - .15 * groove) * (1 + .05 * Math.sin(x * 23 + seed)); col.push(h.r * e, h.g * e, h.b * e);
        if (i && k) { const b = i * (n + 1) + k, l = b - n - 1; idx.push(b - 1, l - 1, b, l - 1, l, b); }
      }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const G = geo.attributes.normal, mid = Math.floor(seg / 2) * (n + 1) + Math.round(n / 4), P = geo.attributes.position, m = new V(P.getX(mid), 0, P.getZ(mid) - CX);
    if (new V(G.getX(mid), 0, G.getZ(mid)).dot(m) < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]; geo.setIndex(idx); geo.computeVertexNormals(); }
    for (let i = 0; i <= seg; i++) { const a = i * (n + 1), b = a + n, v = new V(G.getX(a) + G.getX(b), G.getY(a) + G.getY(b), G.getZ(a) + G.getZ(b)).normalize(); G.setXYZ(a, v.x, v.y, v.z); G.setXYZ(b, v.x, v.y, v.z); }
    return mesh(p, geo, tress);
  }
  // Slender arm with four fingers and a thumb, in the arm joint's mirrored space.
  function armHD(a, { flesh, glove, shoulder = [.215, 1.19] }) {
    const [x, y] = shoulder, c = () => hex(glove ?? flesh);
    tint(sweep(a, skin, [[x, y, 0, .060], [x + .065, y - .14, -.005, .052], [x + .110, y - .265, .005, .047], [x + .140, y - .39, .03, .040], [x + .158, y - .465, .045, .033]], 9, 10), (v) => mix(flesh, 0xff9c8c, .10 * ease(y - .2, y - .3, v.y)));
    if (glove != null) { tint(sweep(a, satin, [[x + .076, y - .165, -.004, .061], [x + .082, y - .185, -.003, .058], [x + .110, y - .265, .006, .053], [x + .140, y - .39, .03, .045], [x + .160, y - .47, .046, .038]], 12, 12), c); }
    const h = group(a, x + .170, y - .515, .055); h.rotation.set(-.25, -.30, .22); const m = glove != null ? satin : skin;
    tint(ball(h, m, 0, 0, 0, .030, .056, .047), c);
    for (let i = 0; i < 4; i++) { const z = .036 - i * .024, L = [.078, .088, .082, .064][i]; tint(sweep(h, m, [[.002, -.030, z, .0135], [.004, -.045 - L * .45, z * 1.10, .0135], [-.012, -.045 - L * .85, z * 1.12, .0115], [-.020, -.047 - L, z * 1.1, .004]], 7, 6), c); }
    tint(sweep(h, m, [[-.002, .012, .036, .014], [-.010, -.012, .066, .0145], [-.018, -.046, .078, .012], [-.021, -.060, .080, .004]], 7, 6), c);
  }
  const cup = new T.SphereGeometry(1, 7, 5);
  function bloom(p, x, y, z, r, a, b, ry = 0, rx = 0) {
    const g = group(p, x, y, z); g.rotation.set(rx, ry, 0);
    for (const [k, n, size, tilt] of [[0, 5, 1, .30], [1, 3, .66, .75]]) for (let i = 0; i < n; i++) {
      const q = group(g, 0, 0, k * r * .20); q.rotation.z = i / n * tau + k * .6; const f = group(q, 0, r * .46 * size, 0); f.rotation.set(tilt, .22, 0);
      const o = mesh(f, cup, satin); o.scale.set(r * .60 * size, r * .52 * size, r * .16); tint(o, (v) => mix(a, b, .55 + v.y / r * .9));
    }
    const o = mesh(g, cup, satin, 0, 0, r * .30); o.scale.set(r * .24, r * .24, r * .26); tint(o, () => mix(a, 0x5a0a2a, .25));
    return g;
  }
  function rosePrincess() {
    const p = new T.Group(), head = bind(group(p, 0, .405, 0), 'head'); head.scale.set(.80, .84, .84);
    const wine = 0xc2185b, deep = 0xe0386f, coral = 0xff7fa3, pale = 0xffcfdd, cream = 0xfff4ee, fair = 0xffe2d4;
    const tone = dye(0xc98238, 0xe09c49, 0xffc873, 0xffdf9c, 1.30, .45, 0xfff3cf);
    visage(head, { fair, blush: 0xff8296, lips: 0xd4486a, shape: { w: .488, h: .565, jaw: .12, cheek: .020, chin: .020 } });
    eyes(head, { fair, iris: [0x23805a, 0x5fd07c, 0xdcffb0, 0x143d33], lash: 0x4a2a22, brow: 0xb67b3c, fill: .84 });
    scalp(head, tone);
    fall(head, { spread: 1.98, tone, end: .30, clumps: 9 });
    // Curtain fringe from a centre parting, then long locks in front of the shoulders.
    const F2 = (x, y, d) => { const q = front(x, y); return [x, y, q + d]; };
    for (const s of sides) {
      const h = mirror(head, s), T1 = (y, j, o) => tone(y, j, o);
      curl(h, [[.01, 2.30, .06, .02, .012], [...F2(.10, 2.20, .035), .085, .040], [...F2(.27, 2.03, .045), .125, .050], [...F2(.43, 1.84, .055), .120, .050], [...F2(.525, 1.62, .06), .092, .044], [.575, 1.42, .385, .066, .036], [.560, 1.24, .375, .040, .024], [.520, 1.08, .385, .002, .002]], T1, { seed: 1 });
      curl(h, [[.0, 2.30, .08, .018, .012], [...F2(.055, 2.17, .050), .070, .034], [...F2(.16, 2.01, .062), .092, .040], [...F2(.285, 1.90, .066), .075, .034], [...F2(.385, 1.79, .062), .045, .024], [...F2(.44, 1.70, .055), .002, .002]], T1, { seed: 2.4 });
      curl(h, [[.0, 2.29, .10, .012, .010], [...F2(.030, 2.14, .056), .046, .026], [...F2(.080, 2.00, .066), .056, .030], [...F2(.155, 1.905, .066), .034, .020], [...F2(.205, 1.855, .056), .002, .002]], T1, { seed: 4 });
      curl(h, [[.30, 2.18, .10, .03, .02], [.52, 1.98, .16, .11, .045], [.640, 1.68, .17, .125, .055], [.640, 1.38, .19, .110, .058], [.555, 1.12, .27, .100, .058], [.545, .88, .33, .092, .054], [.615, .66, .33, .078, .046], [.585, .46, .30, .050, .034], [.53, .30, .29, .003, .003]], T1, { seed: 5.5, seg: 30 });
      curl(h, [[.10, 2.28, .04, .02, .012], [.34, 2.12, .22, .09, .04], [.505, 1.90, .275, .105, .05], [.590, 1.66, .235, .085, .05], [.600, 1.44, .22, .06, .04], [.585, 1.26, .22, .003, .003]], T1, { seed: 3.1 });
      curl(h, [[.34, 2.08, .24, .004, .01], [.48, 1.86, .30, .035, .02], [.560, 1.62, .27, .060, .034], [.560, 1.36, .30, .062, .036], [.480, 1.12, .355, .056, .034], [.455, .93, .40, .050, .032], [.500, .76, .41, .036, .026], [.480, .62, .39, .002, .002]], T1, { seed: 7, seg: 24 });
      // Braided band behind the tiara.
      for (let k = 0; k < 11; k++) { const a = .08 + k * .128, r = .705, side = k % 2 ? 1 : -1, q = group(h, Math.sin(a) * r * 1.0, 1.69 + Math.cos(a) * r * .945, .13 + side * .020 - .03 * Math.sin(a)); q.rotation.set(0, side * .62, -a); tint(ball(q, silk, 0, 0, 0, .074, .034, .040), (v) => tone(2.0 - .02 * k, k).multiplyScalar(.9 + 2.4 * Math.max(-.05, v.y))); }
      for (const [x, y, z, r, c1, c2] of [[.615, 1.80, .30, .088, wine, coral], [.665, 1.67, .245, .062, coral, pale]]) bloom(h, x, y, z, r, c1, c2, .95, -.15);
      for (const [x, y, t] of [[.70, 1.90, .7], [.715, 1.60, -.5]]) ball(h, 0x5aa564, x, y, .22, .058, .028, .018, t);
    }
    // Tiara: a fine band, five open arches and cut stones. It comes off when another hat goes on.
    const tiara = bind(group(head), 'Headpiece');
    const at = (a, y, r = .655) => [Math.sin(a) * r, y, Math.cos(a) * r * .66 + .08], rise = (a) => 2.075 + .055 * Math.cos(a * 1.5);
    for (const d of [0, .034]) line(tiara, gold, d ? .0075 : .0125, ...[-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map((a) => at(a, rise(a) + d)));
    for (let k = -5; k <= 5; k++) ball(tiara, 0xfff8f0, ...at(k * .185, rise(k * .185) + .017, .662), .0115);
    for (const [a, h] of [[0, .27], [-.37, .185], [.37, .185], [-.70, .12], [.70, .12]]) {
      const [x, y, z] = at(a, rise(a) + .035), q = group(tiara, x, y, z); q.rotation.set(-.20, a * .9, 0);
      for (const s of sides) { sweep(q, gold, [[s * .100, 0, 0, .0085], [s * .098, h * .40, 0, .0095], [s * .035, h * .72, 0, .009], [0, h, 0, .007]], 10, 5); sweep(q, honey, [[s * .010, 0, 0, .006], [s * .052, h * .20, .004, .006], [s * .028, h * .44, .004, .005], [0, h * .34, .004, .003]], 8, 4); }
      ball(q, honey, 0, h + .008, 0, .017); ball(q, 0xfff8f0, 0, h + .030, 0, .013);
      const gem = mesh(q, new T.OctahedronGeometry(1, 0), wetGem, 0, h * .58, .010); gem.scale.set(h * .115, h * .17, .022);
    }
    // Figure: neck, shoulders and a fitted bodice.
    tint(sweep(p, skin, [[0, 1.10, -.015, .095, .075], [0, 1.20, -.015, .125, .080], [0, 1.25, -.012, .088, .076], [0, 1.31, -.005, .070, .066], [0, 1.41, 0, .070, .066]], 16, 16), () => hex(fair));
    const lathe = (m, rows, colour, nu = 48) => { const c = new T.CatmullRomCurve3(rows.map(([y, w, d]) => new V(w, y, d))); return sheet(p, m, nu, rows.length * 2, (u, v) => { const q = c.getPoint(v), t = u * tau; return new V(Math.sin(t) * q.x, q.y, Math.cos(t) * q.z); }, colour, { wrap: true, thick: .010, one: -1 }); };
    lathe(satin, [[1.235, .148, .096], [1.19, .205, .122], [1.12, .208, .138], [1.03, .178, .128], [.95, .150, .118], [.90, .162, .128]], (u, v) => { const t = Math.abs(u < .5 ? u : 1 - u); return mix(mix(deep, wine, v), cream, ease(.105 - .035 * v, .095 - .035 * v, t)); }, 64);
    for (const s of sides) { const h = mirror(p, s); line(h, honey, .0065, [.128, 1.195, .108], [.118, 1.11, .124], [.085, 1.00, .122], [.055, .905, .128]); for (let k = 0; k < 3; k++) line(h, coral, .0045, [.0, 1.10 - k * .055, .144 - k * .004], [.045, 1.115 - k * .055, .140 - k * .004], [.092 - k * .012, 1.13 - k * .055, .126 - k * .002]); }
    lathe(satin, [[1.262, .078, .070], [1.250, .125, .092], [1.222, .170, .112]].map(([y, w, d]) => [y, w, d]), () => hex(cream), 40);
    for (let k = 0; k < 22; k++) { const t = k / 22 * tau; ball(p, 0xfff8f0, Math.sin(t) * .166, 1.222, Math.cos(t) * .110, .0115); }
    ball(p, honey, 0, 1.205, .128, .026, .030, .012); const heart = mesh(p, new T.OctahedronGeometry(1, 1), wetGem, 0, 1.205, .140); heart.scale.set(.017, .022, .010);
    // Skirt: ruffled cream underskirt, a draped overskirt that parts in front, and a scalloped top layer.
    const bell = (y) => .150 + .49 * ease(.945, -.30, y) ** .56 * 1.06, TOP = .925;
    sheet(p, satin, 112, 8, (u, v) => { const t = u * tau, y = TOP + (.030 - TOP) * v, w = Math.cos(t * 16) * .026 * v * v, r = bell(y) * .97 + w + .02 * ease(.85, 1, v); return new V(Math.sin(t) * r, y + Math.cos(t * 16) * .008 * v ** 4, Math.cos(t) * r * .94); }, (u, v) => mix(mix(0xffe3e6, cream, .5 + .5 * Math.cos(u * tau * 16)), pale, ease(.90, .93, v) * ease(.985, .955, v) * .9), { wrap: true, thick: .010, one: -1 });
    const gap = (v) => .16 + .50 * v ** .9, over = (u, v) => { const g = gap(v), t = g + (tau - 2 * g) * u, y = TOP + (.105 - TOP) * v + .05 * Math.exp(-((Math.min(u, 1 - u) / .06) ** 2)) * v, f = Math.cos(u * tau * 11) , f2 = Math.cos(u * tau * 23 + 1), r = bell(y) + .002 + .016 * ease(0, .2, v) + .032 * v + (f * .036 + f2 * .010) * ease(.05, .9, v) + .03 * ease(.80, 1, v); return new V(Math.sin(t) * r, y, Math.cos(t) * r * .94); };
    sheet(p, satin, 88, 8, over, (u, v, side) => side > 0 ? mix(coral, pale, .5) : mix(mix(wine, deep, ease(0, .35, v)), coral, ease(.25, 1, v) * .80 + .22 * Math.cos(u * tau * 11) * v), { thick: .014 });
    const edge = []; for (let k = 16; k >= 1; k--) edge.push(over(0, k / 16)); const right = []; for (let k = 1; k <= 16; k++) right.push(over(1, k / 16)); const hem = []; for (let k = 0; k <= 132; k++) hem.push(over(k / 132, 1));
    for (const [pts, r, seg] of [[edge.reverse().concat(hem.slice(1), right.reverse().slice(1)), .0105, 170]]) mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg, r, 4, false), honey);
    const N = 7, swag = (u, v) => { const t = u * tau, c = Math.abs(Math.sin(u * N * pi)), y = TOP + .004 - (.15 + .20 * c ** .8) * v, pleat = Math.sin(v * pi * 5 + c * 2) * .010 * ease(.1, .5, v) * (1 - .4 * c), r = bell(y) + .004 + .050 * ease(0, .35, v) + .035 * v + pleat + .028 * c * v; return new V(Math.sin(t) * r, y, Math.cos(t) * r * .94); };
    sheet(p, satin, 84, 8, swag, (u, v, side) => side > 0 ? hex(coral) : mix(mix(coral, 0xffa9c2, v), pale, ease(.72, 1, v) * .8), { wrap: true, thick: .012, one: -1 });
    const lace = []; for (let k = 0; k <= 84; k++) lace.push(swag(k / 84, 1)); mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(lace), 112, .0085, 4, false), material(cream, 0, .6));
    for (let k = 0; k < N; k++) { const q = swag(k / N, .92), t = k / N * tau; if (k === 0) continue; const g = group(p, q.x, q.y, q.z); g.rotation.y = t; bloom(g, 0, 0, .02, .058, wine, coral); for (const s of sides) ball(g, 0x5aa564, s * .055, -.012, .012, .036, .017, .010, s * -.4); }
    bloom(p, 0, .905, .165, .075, wine, coral); for (const s of sides) { bloom(p, s * .085, .905, .148, .045, coral, pale, s * .5); ball(p, 0x5aa564, s * .135, .915, .125, .040, .018, .012, s * .3); }
    lathe(satin, [[.955, .162, .130], [.925, .166, .136], [.895, .178, .144]], () => hex(wine), 40);
    // Bow with long tails.
    const bow = group(p, 0, .93, -.155);
    for (const s of sides) {
      const b = mirror(bow, s);
      sheet(b, satin, 14, 9, (u, v) => { const a = u * tau, L = Math.sin(v * pi) ** .6, x = .02 + .25 * v, w = .012 + .080 * L * (1 + .35 * v); return new V(x, .03 * v + Math.sin(a) * w + .025 * Math.sin(v * pi), -.03 - Math.cos(a) * .040 * L - .05 * v); }, (u, v) => mix(wine, coral, .25 + .75 * v), { wrap: true, thick: .008 });
      sheet(b, satin, 6, 11, (u, v) => { const k = u * 2 - 1, y = -.01 - .66 * v - .035 * (1 - Math.abs(k)) * -ease(.9, 1, v); return new V(.03 + .17 * v + k * (.028 + .050 * v), y, -.05 - .42 * ease(0, 1, v) - .02 * Math.sin(v * 9 + k)); }, (u, v) => mix(wine, coral, v), { thick: .010 });
    }
    ball(bow, deep, 0, 0, -.045, .042, .050, .036);
    for (const s of sides) {
      const a = limb(p, s, 'arm'), l = limb(p, s, 'leg');
      armHD(a, { flesh: fair, glove: cream });
      // Gathered puff sleeve with a gold band and lace cuff.
      const puff = group(a, .246, 1.165, 0); puff.rotation.z = .50;
      sheet(puff, satin, 48, 10, (u, v) => { const t = u * tau, k = Math.sin(v * pi), r = .048 + .078 * k ** .75 + Math.cos(t * 12) * .0075 * k ** .5; return new V(Math.sin(t) * r, .095 - .190 * v, Math.cos(t) * r); }, (u, v) => mix(mix(deep, coral, ease(.1, .8, v)), pale, .25 * (.5 + .5 * Math.cos(u * tau * 12))), { wrap: true, thick: .008, one: -1 });
      tor(puff, gold, 0, -.094, 0, .058, .0085, true);
      sheet(puff, satin, 48, 2, (u, v) => { const t = u * tau, r = .058 + .036 * v + Math.cos(t * 12) * .008 * v; return new V(Math.sin(t) * r, -.095 - .038 * v, Math.cos(t) * r); }, (u, v) => mix(cream, pale, .4 * (1 - v)), { wrap: true, thick: .006 });
      const top = group(a, .293, 1.020, -.004); top.rotation.z = .42; tor(top, gold, 0, 0, 0, .0600, .0065, true);
      const wrist = group(a, .362, .765, .038); wrist.rotation.set(-.2, 0, .25); tor(wrist, gold, 0, 0, 0, .046, .0065, true); for (let k = 0; k < 8; k++) ball(wrist, 0xfff8f0, Math.sin(k * tau / 8) * .047, 0, Math.cos(k * tau / 8) * .047, .0095);
      sweep(l, cream, [[.085, .60, 0, .070], [.085, .30, 0, .055], [.085, .10, 0, .045]], 10, 10);
      ball(l, deep, .085, .050, .050, .058, .050, .110); ball(l, honey, .085, .080, .140, .016);
    }
    const drift = bind(group(p), 'swirl');
    for (let k = 0; k < 3; k++) for (const [a, r, y, size, roll] of [[0, .86, .42, .062, .5], [.72, .95, .72, .048, -.8], [1.38, .84, .22, .054, 1.5]]) {
      const q = group(drift); q.rotation.y = k * tau / 3 + a; const leaf = group(q, 0, y, r); leaf.rotation.set(roll, .4, roll * .7);
      sheet(leaf, satin, 6, 4, (u, v) => { const x = u * 2 - 1, w = Math.sin(pi * (.06 + .90 * v)) ** .7; return new V(x * w * size * .8, (v - .5) * size * 1.9, (x * x * .5 + (v - .5) ** 2) * size * .9); }, (u, v) => mix(deep, pale, v), { thick: .004 });
    }
    // Sculpted rose corsage and a matching sceptre on the glove joint.
    for(const s of sides){
      const corset=mirror(p,s);
      forge(corset,gold,wine,'petal',.072,1.082,.163,.077,.152,.069,-.48);
      line(corset,honey,.01,[.016,.937,.148],[.109,1.034,.155],[.153,1.172,.116]);
      const shoulder=limb(p,s,'arm');
      bloom(shoulder,.275,1.17,.125,.087,deep,pale);
      forge(shoulder,gold,deep,'petal',.333,.906,.091,.059,.117,.057,.26);
    }
    bloom(p,0,1.111,.196,.091,wine,coral);
    const sceptre=group(limb(p,1,'arm'),.386,.646,.102);
    sceptre.rotation.set(.38,0,-.69);
    line(sceptre,gold,.018,[0,-.235,0],[0,.18,0],[0,.398,0]);
    tor(sceptre,honey,0,.44,0,.139,.014);
    bloom(sceptre,0,.44,.02,.117,wine,coral);
    for(const s of sides) forge(mirror(sceptre,s),gold,0x20966b,'petal',.055,.296,.012,.048,.106,.046,-.72);
    shade(p);
    return p;
  }
  // ---- shared pieces for the longer figures ----
  const on = (x, y, d) => [x, y, front(x, y) + d];
  const headOf = (p) => { const h = bind(group(p, 0, .405, 0), 'head'); h.scale.set(.80, .84, .84); return h; };
  const neck = (p, fair) => tint(sweep(p, skin, [[0, 1.10, -.015, .095, .075], [0, 1.20, -.015, .125, .080], [0, 1.25, -.012, .088, .076], [0, 1.31, -.005, .070, .066], [0, 1.41, 0, .070, .066]], 16, 16), () => hex(fair));
  const lathe = (p, m, rows, colour, nu = 48) => { const c = new T.CatmullRomCurve3(rows.map(([y, w, d]) => new V(w, y, d))); return sheet(p, m, nu, rows.length * 2, (u, v) => { const q = c.getPoint(v), t = u * tau; return new V(Math.sin(t) * q.x, q.y, Math.cos(t) * q.z); }, colour, { wrap: true, thick: .010, one: -1 }); };
  const BODICE = [[1.235, .148, .096], [1.19, .205, .122], [1.12, .208, .138], [1.03, .178, .128], [.95, .150, .118], [.90, .162, .128]];
  // Give a sheet picture coordinates, for painted wings and the moon.
  const picture = (o, nu, nv, fn) => { const a = o.geometry.attributes.uv, w = nu + 1; for (let k = 0; k < a.count; k++) a.setXY(k, ...fn((k % w) / nu, (Math.floor(k / w) % (nv + 1)) / nv)); return o; };
  const painted = (size, at, { rough = .4, glow = 0, opacity = 1 } = {}) => {
    const m = material(0xffffff, .02, rough); m.opacity = opacity; m.emissive.set(glow); m.userData.flat = true;
    m.userData.texture = () => require('../textures').paintTexture(size, size, (u, v) => { const c = at(u, v), s = c.clone().convertLinearToSRGB(); return [s.r * 255, s.g * 255, s.b * 255, 255]; });
    return m;
  };
  // A fringe of ridged locks fanning out from a parting; each tip is [x, y, half width, lift].
  const fringe = (head, part, tips, tone) => tips.forEach(([x, y, w, lift = 0], i) => {
    const dx = x - part, pts = [[part + dx * .02, 2.30, .07, .012, .010]];
    for (const [t, u, q] of [[.12, .10, .6], [.36, .34, .95], [.64, .62, 1], [.86, .85, .72], [1, 1, .02]]) pts.push([...on(part + dx * t ** (y < 1.75 ? .55 : .8), 2.29 - (2.29 - y) * u ** 1.2, .040 + lift + .010 * (i % 2)), Math.max(.002, w * q), t === 1 ? .003 : .040]);
    curl(head, pts, tone, { seed: i * 1.7 + .5, seg: 14, n: 9 });
  });
  // Hair that frames the face, the lock that joins it to the back, and a long lock before the shoulder.
  const curtain = (h, tone, y1 = 1.08, seed = 1) => { const k = (y) => 1.62 - (1.62 - y) * (1.62 - y1) / .54; curl(h, [[.01, 2.30, .06, .02, .012], [...on(.10, 2.20, .035), .085, .040], [...on(.27, 2.03, .045), .125, .050], [...on(.43, 1.84, .055), .120, .050], [...on(.525, 1.62, .06), .092, .044], [.575, k(1.42), .385, .066, .036], [.560, k(1.24), .375, .040, .024], [.520, y1, .385, .002, .002]], tone, { seed }); };
  const flank = (h, tone, y1 = 1.26) => curl(h, [[.10, 2.28, .04, .02, .012], [.34, 2.12, .22, .09, .04], [.505, 1.90, .275, .105, .05], [.590, 1.66, .235, .085, .05], [.600, 1.44, .22, .06, .04], [.585, y1, .22, .003, .003]], tone, { seed: 3.1 });
  const sidelock = (h, tone, { y1, w = .12, amp = .04, x = .62, z = .17, out = 0, seed = 5.5, ph = 0, turns = 6 }) => {
    const pts = [[.30, 2.18, .10, .03, .02], [.52, 1.98, z, .11, .045], [x + .02, 1.68, z + .01, w, .055]], n = Math.max(3, Math.round((1.68 - y1) / .20));
    for (let i = 1; i <= n; i++) { const t = i / n; pts.push([x + .02 + (Math.sin(t * turns + ph) - Math.sin(ph)) * amp + out * t * t, 1.68 - (1.68 - y1) * t, z + .01 + .15 * ease(0, .6, t) + Math.cos(t * turns + ph) * amp * .5, i === n ? .003 : w * (1 - .55 * t), i === n ? .003 : .056 * (1 - .4 * t)]); }
    curl(h, pts, tone, { seed, seg: 8 + n * 4 });
  };
  // Slim leg; paint(y) gives the colour, so stockings and skin share one smooth form.
  const legHD = (l, paint) => tint(sweep(l, skin, [[.085, .64, 0, .080], [.088, .48, .004, .070], [.090, .35, .010, .054], [.092, .25, -.004, .057], [.092, .12, 0, .040], [.092, .05, 0, .040]], 26, 12), (v) => paint(v.y));
  // A sleeve hung along the arm. r(v, t) is its radius; drop adds cloth hanging beneath.
  const sleeve = (a, m, { len, r, colour, drop = 0, nu = 30, nv = 8, thick = .012, z = .36, at = [.215, 1.19] }) => {
    const g = group(a, at[0], at[1], 0); g.rotation.z = z;
    return sheet(g, m, nu, nv, (u, v) => { const t = u * tau, k = r(v, t), d = Math.max(0, -Math.cos(t)) ** 1.5 * drop * v ** 1.6; return new V(Math.sin(t) * k, .05 - len * v - d * .75, Math.cos(t) * k - d * .45); }, colour, { wrap: true, thick });
  };
  const strip = (p, m, pts, colour) => tint(sweep(p, m, pts, pts.length * 5, 6), typeof colour === 'function' ? colour : () => hex(colour));
  const daisy = (q, r, c, heart = honey) => { for (let k = 0; k < 5; k++) { const f = group(q); f.rotation.z = k * tau / 5; const o = mesh(f, cup, satin, 0, r * .60, r * .08); o.scale.set(r * .46, r * .56, r * .18); o.rotation.x = .25; tint(o, (v) => mix(0xffffff, c, .15 + v.y / r * .75)); } ball(q, heart, 0, 0, r * .22, r * .26, r * .26, r * .18); };

  function butterflyFairy() {
    const p = new T.Group(), head = headOf(p);
    const fair = 0xffe4d4, leaf = 0x46b257, lime = 0xd3f58a, moss = 0x1f7a4a, petal = 0xff8cc4, blush = 0xffdcef;
    const tone = dye(0xd07fcb, 0xe596d8, 0xfab4e0, 0xc9aeff, 1.65, 1.0, 0xffeefa);
    visage(head, { fair, blush: 0xff8096, lips: 0xdd5f86, mouth: 'open', shape: { w: .502, h: .552, jaw: .10, cheek: .028, chin: .018 }, nose: { tip: .029, w: .021, up: .024, down: .016, bridge: .003, wing: .001, pink: .46, y: 1.456 } });
    eyes(head, { fair, iris: [0x1b7c98, 0x52d8cc, 0xe2ffe4, 0x123c50], lash: 0x6a3558, brow: 0xc677b6, h: .156, w: .130, tilt: .006, browUp: .012 });
    for (const [x, y] of [[-.185, 1.420], [-.235, 1.400], [-.207, 1.372], [.185, 1.420], [.235, 1.400], [.207, 1.372]]) tint(bead(head, skin, x, y, cheekZ(x, y) - .001, .0085, .0085, .005, 0), paint(0xe08a78));
    scalp(head, tone);
    fall(head, { spread: 1.98, tone, end: 1.02, side: .06, clumps: 8, body: 1.5, wave: .8 });
    fringe(head, .02, [[-.45, 1.66, .105, .012], [.46, 1.66, .105, .012], [-.33, 1.815, .092, .004], [.35, 1.80, .092, .004], [-.19, 1.835, .080, .012], [.20, 1.85, .080, .012], [-.05, 1.815, .068, .004], [.085, 1.86, .056, .018]], tone);
    for (const s of sides) {
      const h = mirror(head, s);
      curtain(h, tone, 1.20); flank(h, tone);
      sidelock(h, tone, { y1: .92, w: .092, amp: .050, out: .16, z: .16, turns: 5 });
      sidelock(h, tone, { y1: 1.10, w: .050, amp: .060, out: .06, z: .24, turns: 7, seed: 2, ph: 1 });
      // Buns wound from ridged locks, with a stray curl.
      const bun = group(h, .455, 2.235, -.10); bun.rotation.z = -.55;
      const core = tint(mesh(bun, new T.SphereGeometry(1, 18, 12), tress, 0, .06, 0), paint(0)); core.scale.set(.185, .172, .185); tint(core, (v) => mix(0xc774bf, 0xe89cd6, .5 + v.y * 2.4));
      for (let i = 0; i < 7; i++) { const a = i / 7 * tau, pts = []; for (let k = 0; k <= 7; k++) { const t = k / 7, e = .12 + t * 2.35, w = a + t * 2.1; pts.push([Math.sin(w) * Math.sin(e) * .205, .06 + Math.cos(e) * .195, Math.cos(w) * Math.sin(e) * .205, .066 * Math.sin(pi * (.10 + .80 * t)), .036]); } lock(bun, pts, (v) => mix(mix(0xe796d6, 0xffd0ee, .5 + 2.2 * v.y), 0xcdb4ff, .35 + .35 * Math.sin(i * 2)), 14, 7, silk); }
      const ring = group(bun, 0, -.10, 0); for (let i = 0; i < 9; i++) { const a = i / 9 * tau, q = group(ring, Math.sin(a) * .165, 0, Math.cos(a) * .165); q.rotation.y = a; if (i % 3) ball(q, i % 3 === 1 ? 0x57b860 : 0x7ccf5e, 0, 0, 0, .045, .022, .014, .4); else daisy(q, .050, blush); }
      lock(h, [[.56, 1.52, .16, .05, .03], [.68, 1.56, .15, .082, .035], [.82, 1.66, .11, .046, .022], [.93, 1.77, .07, .003]], (v) => mix(fair, 0xff8f98, ease(.60, .88, v.x) * .6), 14, 9, skin);
      line(h, 0xff9fa0, .010, [.67, 1.555, .185], [.76, 1.625, .158], [.84, 1.695, .120]);
      daisy((() => { const q = group(h, .655, 1.455, .20); q.rotation.y = .5; return q; })(), .034, 0xffb3dc); ball(h, 0x8be0c0, .660, 1.395, .20, .017, .028, .017);
    }
    // Crown of blossoms and leaves on a twisted vine.
    const vine = []; for (let i = -10; i <= 10; i++) { const a = i * .125; vine.push([Math.sin(a) * .655, 2.035 + .06 * Math.cos(a * 1.3) + .010 * Math.sin(i * 2.2), Math.cos(a) * .50 + .070, .012]); } sweep(head, moss, vine, 50, 6);
    for (let i = -6; i <= 6; i++) {
      const a = i * .205, q = group(head, Math.sin(a) * .665, 2.035 + .06 * Math.cos(a * 1.3), Math.cos(a) * .50 + .085); q.rotation.set(-.3, a * .95, 0);
      const r = [.098, .058, .080, .050, .070, .048, .058][Math.abs(i)];
      for (const s of sides) lock(q, [[s * .02, 0, -.03, .012, .006], [s * r * 1.0, .035 * (i % 2 ? 1 : -1), -.02, .034, .009], [s * r * 1.75, .055 * (i % 2 ? 1 : -1), -.04, .003]], (v) => mix(moss, lime, .35 + Math.abs(v.x) * 4), 6, 6, satin);
      if (i % 3 || !i) daisy(q, r, [0xffb9dd, 0xffe37a, 0xc7a8ff, 0xff8fc6][Math.abs(i * 5 + (i < 0)) % 4]); else bloom(q, 0, 0, .012, r * .95, petal, blush);
    }
    // Leaf bodice and a skirt of veined leaves over blossom petals.
    neck(p, fair);
    lathe(p, satin, BODICE, (u, v) => mix(mix(lime, leaf, ease(0, .35, v)), moss, ease(.4, 1, v) * .7 + .14 * Math.cos(u * tau * 14)), 56);
    const leaves = (n, y1, len, w, r1, r0, turn, a, b, lift, curlUp = .03) => { for (let i = 0; i < n; i++) { const a0 = i / n * tau + turn;
      sheet(p, satin, 10, 7, (u, v) => { const k = u * 2 - 1, half = w * (.10 + .90 * Math.sin(pi * (.22 + .74 * v)) ** .9) * (1 - .90 * ease(.80, 1, v)), t = a0 + k * half, r = r1 + (r0 - r1) * v ** .7 + lift * v * v + .045 * (1 - Math.abs(k) ** 1.4) * v + curlUp * ease(.7, 1, v); return new V(Math.sin(t) * r, y1 - len * v + .02 * Math.sin(i * 2.4) * v, Math.cos(t) * r * .95); }, (u, v) => { const k = Math.abs(u * 2 - 1); return mix(mix(a, b, ease(.1, 1, v)), 0xffffff, .34 * Math.exp(-((k / .10) ** 2)) + .10 * Math.max(0, Math.cos((v * 9 + k * 3) * pi)) * (1 - k)); }, { thick: .010 }); } };
    leaves(9, .905, .47, .42, .150, .42, .35, 0xff6fb4, 0xffe3f2, .03, .05);
    leaves(9, .915, .37, .38, .155, .40, 0, moss, lime, .05);
    leaves(8, .925, .24, .38, .160, .33, .2, leaf, 0xecffb0, .04);
    for (const [k, r, c] of [[-2, .036, 0xffe37a], [-1, .046, 0xffb9dd], [1, .046, 0xffb9dd], [2, .036, 0xffe37a]]) { const a = k * .42, q = group(p, Math.sin(a) * .178, .915, Math.cos(a) * .150); q.rotation.y = a; daisy(q, r, c); } bloom(p, 0, .915, .155, .066, petal, blush);
    for (const s of sides) {
      const a = limb(p, s, 'arm'), l = limb(p, s, 'leg'), h = mirror(p, s), w = limb(p, s, 'wing');
      lock(h, [[.0, 1.135, .135, .02, .01], [.075, 1.20, .125, .050, .012], [.165, 1.262, .055, .004]], (v) => mix(leaf, lime, ease(.0, .12, v.x)), 10, 6, satin);
      armHD(a, { flesh: fair });
      for (const [t, z, L] of [[.75, .035, .17], [.2, .062, .20], [-.4, .045, .17], [.45, -.05, .17]]) lock(a, [[.195, 1.215, z * .5, .020, .010], [.255 + t * .02, 1.175, z * 1.2, .056, .014], [.275 + t * .05, 1.21 - L, z * 1.6, .003]], (v) => mix(moss, lime, ease(1.21, 1.04, v.y)), 9, 6, satin);
      const twine = []; for (let i = 0; i <= 14; i++) { const t = i / 14, w = t * tau * 2.2, r = .049 - .006 * t; twine.push([.330 + .040 * t + Math.sin(w) * r, .895 - .15 * t, .008 + .035 * t + Math.cos(w) * r, .0065]); } sweep(a, leaf, twine, 40, 5);
      const cuff = group(a, .368, .765, .085); daisy(cuff, .030, 0xffb9dd);
      legHD(l, paint(fair));
      tint(ball(l, satin, .092, .040, .040, .050, .040, .098), (v) => mix(petal, blush, ease(.02, .075, v.y) * .5));
      for (const [y0, d] of [[.075, 1], [.075, -1]]) { const r = []; for (let i = 0; i <= 12; i++) { const t = i / 12, w = d * (t * tau * 1.25) + (d < 0 ? pi : 0) + pi / 2; r.push([.092 + Math.sin(w) * (.046 + .014 * t), y0 + .20 * t, Math.cos(w) * (.046 + .014 * t), .006]); } sweep(l, 0xff9fd0, r, 30, 5); }
      const pom = group(l, .092, .085, .115); pom.rotation.x = -.7; daisy(pom, .040, 0xfff0a6);
      // Painted wings with scalloped edges.
      const wing = (m, a0, a1, len, reach, z) => { const nu = 36, nv = 8, o = sheet(w, m, nu, nv, (u, v) => { const t = a0 + (a1 - a0) * u, l = len * reach(u) * (1 - .034 * Math.abs(Math.cos(u * 6 * pi)) ** 3) * (1 - .30 * ease(.88, 1, u) ** 1.5 - .16 * ease(.10, 0, u) ** 1.5) * v; return new V(.05 + Math.cos(t) * l, 1.08 + Math.sin(t) * l, -.20 - z * v - .16 * Math.sin(v * pi * .6) * Math.sin(u * pi) - .05 * v * v); }, () => hex(0xffffff), { thick: .010 }); picture(o, nu, nv, (u, v) => [.01 + u * .98, .01 + v * .98]); };
      wing(foreWing, 1.20, -.10, 1.36, (u) => .66 + .34 * Math.exp(-(((u - .30) / .25) ** 2)) - .05 * Math.exp(-(((u - .74) / .14) ** 2)), .06);
      wing(hindWing, .06, -1.22, .86, (u) => .78 + .16 * Math.sin(pi * u) + .22 * Math.exp(-(((u - .74) / .085) ** 2)), .13);
    }
    // The bodice repeats the two lobes of the butterfly wings.
    for(const s of sides){
      const leafArm=limb(p,s,'arm'), front=mirror(p,s);
      for(let j=0;j<2;j++){
        forge(leafArm,lime,moss,'plume',.266+j*.036,1.194-j*.066,.095,.14,.075,.078,.14-j*.42);
        forge(front,honey,j?petal:0xa962de,'petal',.086,1.061+j*.102,.176,.059,.109+j*.023,.055,j?-.78:.95);
        ball(front,blush,.111,1.047+j*.135,.198,.022);
      }
      sweep(front,honey,[[.012,1.142,.176,.009],[.037,1.218,.154,.008],[.076,1.254,.125,.002]]);
      ball(front,blush,.076,1.254,.125,.016);
      forge(leafArm,gold,leaf,'petal',.344,.861,.088,.049,.104,.06,.34);
    }
    ball(p,jade,0,1.113,.199,.033,.089,.034);
    shade(p);
    return p;
  }
  const wingPaint = (root, mid, far, rim, eye) => (u, v) => {
    const cells = 6, c = u * cells, f = c - Math.floor(c), mid2 = Math.abs(f - .5) * 2, band = .80 - .055 * (1 - mid2 ** 2) * -1;
    let k = mix(mix(root, mid, ease(.05, .55, v)), far, ease(.45, .92, v));
    k.lerp(hex(0xffffff), .35 * Math.exp(-(((v - .60) / .13) ** 2)) * (1 - mid2 ** 2));
    const vein = Math.exp(-(((1 - mid2) / (.05 + .03 / Math.max(.15, v))) ** 2)); k.lerp(hex(rim), .75 * vein * ease(.08, .3, v));
    k.lerp(hex(rim), ease(band - .02, band + .03, v)); if (eye) { const d = Math.hypot((u - .5) * 3.0, (v - .58) * 2.2); k.lerp(hex(rim), ease(.30, .26, d)); k.lerp(hex(0x8ff0ff), ease(.23, .19, d)); k.lerp(hex(0xffffff), ease(.09, .06, d)); }
    k.lerp(hex(rim), ease(.035, .0, Math.min(u, 1 - u)));
    return k.lerp(hex(0xfff4fc), ease(1.12, .88, Math.hypot((f - .5) / .20, (v - .925) / .030)));
  };
  const foreWing = painted(256, wingPaint(0xfff0c9, 0xff9ad6, 0xa77bff, 0x43217f, 0), { rough: .3, glow: 0x3a2440, opacity: .93 }), hindWing = painted(256, wingPaint(0xfff4d8, 0xffaadb, 0x7fb4ff, 0x43217f, 1), { rough: .3, glow: 0x3a2440, opacity: .93 });

  function starWitch() {
    const p = new T.Group(), head = headOf(p);
    const fair = 0xc68458, night = 0x24145a, plum = 0x5a31b8, violet = 0x9166f2, mist = 0xe2d6ff, brass = 0xf0b44a;
    const tone = dye(0x9ea4d2, 0xb9bde6, 0xe2e3fc, 0xc0a4ff, 1.45, .80, 0xffffff);
    visage(head, { fair, blush: 0xe0584f, lips: 0xa83a50, mouth: 'smirk', shape: { w: .494, h: .560, jaw: .13, cheek: .016, chin: .018 }, nose: { tip: .037, w: .028, up: .032, down: .019, bridge: .008, wing: .010, pink: .25, under: .40, shine: .28, dark: 0x7a3626 } });
    eyes(head, { fair, iris: [0x6b32c4, 0xb27bff, 0xf6d2ff, 0x2c1255], lash: 0x2c1626, brow: 0x9b9cc8, h: .142, w: .132, tilt: .034, wing: 1.25, browTilt: .016 });
    scalp(head, tone);
    fall(head, { spread: 1.98, tone, end: .98, side: -.10, clumps: 9, body: .5, wave: .35, tuck: .16 });
    fringe(head, -.20, [[.50, 1.60, .115, .012], [-.50, 1.66, .095, .010], [.42, 1.74, .110, .020], [-.40, 1.79, .085, .004], [.27, 1.80, .105, .012], [.10, 1.835, .095, .022], [-.28, 1.86, .062, .014], [-.06, 1.875, .070, .006]], tone);
    for (const s of sides) {
      const h = mirror(head, s);
      curtain(h, tone, 1.02); flank(h, tone, 1.14);
      sidelock(h, tone, { y1: s > 0 ? .80 : .92, w: .110, amp: .016, out: -.05, z: .17, turns: 4 });
      line(h, honey, .007, [.60, 1.40, .345], [.602, 1.33, .35]); star(h, honey, .602, 1.27, .36, .055, 5);
    }
    // A slim plait on one side, tied with a star.
    for (let i = 0; i < 9; i++) { const t = i / 8, q = group(head, .575 - .05 * t + (i % 2 ? .020 : -.020), 1.36 - .60 * t, .40 + .03 * t); q.rotation.z = i % 2 ? .6 : -.6; tint(ball(q, silk, 0, 0, 0, .030 * (1 - .3 * t), .054, .032), () => tone(1.4 - .6 * t, i)); } star(head, honey, .525, .72, .455, .055, 5);
    // Hat: a wide soft brim and a crumpled velvet cone that folds over at the tip.
    const hat = group(bind(group(head), 'Headpiece'), 0, 2.06, -.02); hat.rotation.x = -.15;
    sheet(hat, satin, 60, 6, (u, v) => { const t = u * tau, r = .60 + .44 * v; return new V(Math.sin(t) * r, .03 - .055 * v * v + .060 * Math.sin(t * 2 + .6) * v * v + .022 * Math.sin(t * 5) * v ** 3, Math.cos(t) * r - .04); }, (u, v, side) => side > 0 ? mix(night, plum, v * 1.1 + .06 * Math.sin(u * tau * 9)) : mix(violet, plum, v), { wrap: true, thick: .035 });
    { const e = []; for (let i = 0; i <= 60; i++) { const t = i / 60 * tau, r = 1.045; e.push(new V(Math.sin(t) * r, .03 - .055 + .060 * Math.sin(t * 2 + .6) + .022 * Math.sin(t * 5), Math.cos(t) * r - .04)); } mesh(hat, new T.TubeGeometry(new T.CatmullRomCurve3(e), 84, .013, 5, false), honey); }
    const spine = new T.CatmullRomCurve3([[0, -.03, -.05], [0, .13, -.05], [.01, .34, -.05], [.06, .56, -.09], [.17, .74, -.14], [.34, .82, -.15], [.50, .76, -.12], [.58, .64, -.10]].map((a) => new V(...a))), girth = new T.CatmullRomCurve3([.67, .612, .44, .275, .175, .105, .055, .006].map((r) => new V(r, 0, 0)));
    const cone = (u, v) => { const o = spine.getPoint(v), t = spine.getTangent(v), b = new V(0, 0, 1), a = b.clone().cross(t).normalize(), b2 = t.clone().cross(a), w = u * tau, r = girth.getPoint(v).x * (1 + .060 * Math.sin(v * 44 + 1.6 * Math.sin(w + 1) + Math.sin(w * 2)) * ease(.18, .42, v) * (1 - ease(.86, 1, v))); return o.addScaledVector(a, -Math.cos(w) * r).addScaledVector(b2, Math.sin(w) * r); };
    { const o = sheet(hat, satin, 44, 34, cone, (u, v) => mix(plum, night, ease(0, .9, v) * .7 - .20 * Math.sin(v * 44 + 1.6 * Math.sin(u * tau + 1) + Math.sin(u * tau * 2)) * ease(.18, .42, v)), { wrap: true, thick: .004, one: 1 }), P = o.geometry.attributes.position, G = o.geometry.attributes.normal, k = 45 * 6; if (P.getX(k) * G.getX(k) + (P.getZ(k) + .05) * G.getZ(k) < 0) { const I = o.geometry.index; for (let i = 0; i < I.count; i += 3) { const b = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, b); } for (let i = 0; i < G.count; i++) G.setXYZ(i, -G.getX(i), -G.getY(i), -G.getZ(i)); } }
    tint(sweep(hat, satin, [[0, .040, -.05, .676, .690], [0, .115, -.05, .648, .656], [0, .180, -.05, .612, .620]], 6, 34), (v) => mix(0xf7c763, 0xc97f2c, .5 + .5 * Math.sin(v.y * 70)));
    const buckle = group(hat, 0, .112, .612); buckle.rotation.x = -.2; star(buckle, honey, 0, 0, .01, .140, 5); ball(buckle, violetGem, 0, 0, .05, .040);
    for (const [u, v, r] of [[.79, .30, .055], [.70, .42, .040], [.64, .27, .036], [.84, .47, .032], [.90, .30, .042], [.75, .56, .034], [.25, .30, .050], [.15, .40, .036], [.36, .38, .040], [.25, .52, .032]]) { const c = cone(u, v), o = spine.getPoint(v), n = c.clone().sub(o), q = group(hat, c.x, c.y, c.z); q.rotation.set(-.55 * Math.sign(n.z), Math.atan2(n.x, n.z), 0); star(q, honey, 0, 0, .012, r, 5); }
    line(hat, honey, .006, [.58, .64, -.10], [.585, .55, -.095]); star(hat, honey, .585, .475, -.095, .085, 5);
    const orbit = bind(group(p), 'swirl');
    for (let k = 0; k < 3; k++) for (const [a, r, y, s, c] of [[0, .98, 2.36, .075, honey], [.65, 1.05, 2.54, .045, spark], [1.35, .94, 2.24, .050, lilacGlow]]) { const q = group(orbit); q.rotation.y = k * tau / 3 + a; star(group(q, 0, y, r), c, 0, 0, 0, s, 5).rotation.z = a; }
    // Laced bodice, tiered skirt, and a starry cape with a stand-up collar.
    neck(p, fair);
    lathe(p, satin, BODICE, (u, v) => { const t = Math.abs(u < .5 ? u : 1 - u); return mix(mix(plum, night, v), violet, ease(.095 - .03 * v, .085 - .03 * v, t) * .8); }, 64);
    for (const s of sides) { const h = mirror(p, s); line(h, honey, .0065, [.118, 1.205, .106], [.108, 1.11, .127], [.080, 1.00, .124], [.055, .905, .130]); for (let k = 0; k < 4; k++) line(h, mist, .0048, [-.070 + k * .008, 1.13 - k * .055, .134 - k * .004], [0, 1.105 - k * .055, .146 - k * .004], [.070 - k * .008, 1.08 - k * .055, .134 - k * .004]); }
    const tier = (y1, y0, r0, folds, amp, colour) => skirt(p, { y1, y0, r1: .152, r0, folds, amp, colour, bow: .62, detail: 6, rows: 6, thick: .010 });
    tier(.90, .40, .37, 12, .028, (v, k) => mix(mix(mist, violet, .35 - .25 * k), 0xffffff, ease(.86, .9, v) * .7));
    tier(.91, .50, .365, 12, .028, (v, k) => mix(violet, 0xc4a6ff, ease(.3, 1, v) + .14 * k));
    tier(.92, .60, .372, 12, .030, (v, k) => v > .88 ? hex(brass) : mix(night, plum, v + .20 * k));
    lathe(p, satin, [[.955, .160, .128], [.925, .166, .136], [.895, .176, .142]], () => hex(0x3b1f7a), 40);
    const clasp = group(p, 0, .925, .145); tor(clasp, honey, 0, 0, 0, .042, .011); star(clasp, honey, 0, 0, .010, .034, 5);
    const cape = (u, v) => { const a = pi + (u - .5) * (3.3 - .1 * v), k = Math.cos(u * 7 * tau), r = .155 + .10 * ease(0, .16, v) + .24 * v ** .9 + k * .036 * v; return new V(Math.sin(a) * r * 1.12, 1.235 - 1.06 * v + .02 * k * v, Math.cos(a) * r * .92 - .035); };
    sheet(p, satin, 70, 12, cape, (u, v, side) => side > 0 ? mix(violet, 0xcdb4ff, v * .8) : mix(night, 0x7446e0, v ** 1.3 + .20 * Math.cos(u * 7 * tau) * v), { thick: .014 });
    { const e = []; for (let j = 0; j <= 56; j++) e.push(cape(j / 56, 1)); mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(e), 84, .010, 4, false), honey); }
    sheet(p, satin, 26, 5, (u, v) => { const a = pi + (u - .5) * 4.1, r = .125 + .105 * v ** 1.3, up = .16 * Math.sin(pi * (.16 + .68 * u)); return new V(Math.sin(a) * r * 1.15, 1.225 + up * v, Math.cos(a) * r - .02); }, (u, v, side) => v > .85 ? hex(brass) : mix(night, plum, v), { thick: .012 });
    for (const [u, v, r] of [[.5, .36, .060], [.36, .52, .045], [.64, .56, .050], [.46, .70, .040], [.58, .82, .046], [.28, .78, .042], [.74, .80, .044], [.40, .90, .034], [.68, .36, .032], [.33, .34, .030]]) { const o = cape(u, v), q = group(p, o.x * 1.03, o.y, o.z - .012); q.rotation.y = Math.atan2(o.x, o.z); star(q, honey, 0, 0, .010, r, 5); }
    ball(p, honey, 0, 1.215, .118, .032); star(p, violetGem, 0, 1.215, .148, .030, 5);
    for (const s of sides) {
      const a = limb(p, s, 'arm'), l = limb(p, s, 'leg'), h = mirror(p, s);
      line(h, honey, .0085, [.02, 1.215, .118], [.09, 1.235, .098], [.165, 1.235, .035]);
      armHD(a, { flesh: fair });
      sleeve(a, satin, { len: .44, drop: .16, nu: 32, nv: 8, r: (v, t) => .070 + .012 * Math.sin(v * pi) + .085 * v ** 2.2 + .006 * Math.cos(t * 7) * v, colour: (u, v, side) => v > .92 ? hex(brass) : side > 0 ? mix(violet, mist, v) : mix(plum, night, .75 * v + .12 * Math.cos(u * tau * 7)) });
      const top = group(a, .215, 1.19, 0); top.rotation.z = .36; tint(ball(top, satin, .0, .0, 0, .082, .075, .080), (v) => mix(plum, violet, v.y * 5));
      legHD(l, (y) => hex(Math.floor((y + .02) / .046) % 2 ? mist : 0x6a3fd6));
      bootHD(l, bootM, 0x1c0f3a, .22); star(l, honey, .092, .110, .118, .030, 5);
    }
    const w = limb(p, -1, 'arm'), wand = group(w, .372, .640, .085); wand.rotation.set(.75, 0, -.30);
    sweep(wand, 0x6a3c2a, [[0, -.13, 0, .012], [0, -.02, 0, .013], [0, .12, 0, .011], [0, .30, 0, .008]], 16, 7); for (const y of [-.12, .07, .10]) tor(wand, honey, 0, y, 0, .014, .004, true); star(wand, honey, 0, .37, 0, .092, 5); ball(wand, lilacGlow, 0, .37, .028, .025);
    // A clasped grimoire, with raised bindings and a star chart.
    const book=group(limb(p,1,'arm'),.428,.694,.177);
    book.rotation.set(.06,-.27,-.27);
    forge(book,gold,night,'lame',0,0,.056,.169,.212,.114);
    line(book,brass,.016,[-.119,-.165,.006],[-.126,0,.03],[-.119,.165,.006]);
    tor(book,honey,.016,.01,.058,.09,.008);
    star(book,honey,.016,.01,.063,.084,5);
    ball(book,violet,.013,.011,.087,.026);
    for(const s of sides){
      const mantle=limb(p,s,'arm');
      forge(mantle,brass,night,'wing',.267,1.168,.102,.138,.1,.107,-.26);
      star(mantle,honey,.267,1.168,.105,.058);
      const skirtSide=mirror(p,s);
      for(let i=0;i<3;i++) star(skirtSide,honey,.09+i*.085,.245+i*.073,.414-i*.054,.032+i*.008);
    }
    tor(p,honey,0,1.181,.159,.068,.01);
    star(p,honey,0,1.18,.17,.055);
    shade(p);
    return p;
  }
  const bootHD = (l, m, sole, top) => {
    sweep(l, m, [[.092, top, 0, .072], [.092, top - .03, 0, .066], [.092, .14, -.002, .052], [.092, .08, .0, .056]], 14, 14); tor(l, honey, .092, top, 0, .070, .008, true);
    ball(l, m, .092, .070, .040, .058, .054, .098); ball(l, sole, .092, .022, .040, .062, .022, .106); sweep(l, sole, [[.092, .05, -.040, .040], [.092, .0, -.045, .032]], 4, 10);
    for (let k = 0; k < 4; k++) line(l, spark, .0038, [.064, .115 + k * .026, .046 - k * .003], [.092, .122 + k * .026, .058 - k * .003], [.120, .115 + k * .026, .046 - k * .003]);
  };

  function popIdol() {
    const p = new T.Group(), head = headOf(p);
    const fair = 0xffd8bc, hot = 0xff2f95, sky = 0x59d8ff, night = 0x2a2140, white = 0xfff6fb;
    const tone = dye(0x2a2142, 0x362a56, 0x4a3978, 0xff4fae, 1.30, .72, 0xa896ee);
    visage(head, { fair, blush: 0xff7a90, lips: 0xe23a78, mouth: 'open', shape: { w: .484, h: .566, jaw: .15, cheek: .016, chin: .024 }, nose: { tip: .033, w: .023, up: .034, down: .017, bridge: .010, wing: .003 } });
    eyes(head, { fair, iris: [0x1f68cc, 0x4fc4ff, 0xd6fbff, 0x14224e], lash: 0x22152c, brow: 0x3d2f58, h: .154, w: .130, tilt: .024, wing: 1.2 });
    { const x = .335, y = 1.395, q = group(head, x, y, front(x, y) - .002); q.rotation.y = .55; star(q, honey, 0, 0, 0, .036, 5); star(q, pinkGlow, .055, .035, -.012, .020, 5); }
    scalp(head, tone);
    fall(head, { spread: 1.80, tone: dye(0x2a2142, 0x362a56, 0x43346e, 0x6a4fa0, 1.30, .9, 0xa896ee), end: 1.18, side: .0, clumps: 11, body: -.5, wave: .1, tuck: .40 });
    fringe(head, 0, [[-.50, 1.62, .090, .012], [.50, 1.62, .090, .012], [-.42, 1.765, .098, .004], [.42, 1.765, .098, .004], [-.29, 1.785, .092, .014], [.29, 1.785, .092, .014], [-.155, 1.775, .088, .004], [.155, 1.775, .088, .004], [-.02, 1.785, .084, .016]], tone);
    for (const s of sides) {
      const h = mirror(head, s);
      curtain(h, tone, 1.14); flank(h, tone);
      sidelock(h, tone, { y1: 1.02, w: .072, amp: .022, z: .20, out: -.03, seed: 2 });
      const tie = group(h, .545, 2.115, -.12); tie.rotation.z = -.85;
      sheet(tie, sequin, 40, 5, (u, v) => { const t = u * tau, a = v * tau, r = .105 + .046 * Math.cos(a) + .012 * Math.cos(t * 10); return new V(Math.sin(t) * r, .03 + .052 * Math.sin(a), Math.cos(t) * r); }, (u) => mix(hot, 0xffa6d6, .5 + .5 * Math.cos(u * tau * 10)), { wrap: true, thick: .004 });
      const st = group(h, .575, 2.13, .03); st.rotation.set(-.2, .35, 0); star(st, honey, 0, 0, .06, .092, 5); star(st, pinkGlow, 0, 0, .085, .045, 5);
      // Twin tails: thick waves that spring up and out, then tumble down.
      for (const [dx, dz, w, ph, y1, seed] of [[-.055, .060, .115, 0, .50, 1], [.075, .040, .120, .5, .58, 2.6], [.010, -.075, .125, .9, .44, 4.2], [.0, .090, .070, 1.7, .74, 6], [.090, -.045, .070, 2.3, .70, 7.4]]) {
        const pts = [[.555 + dx * .5, 2.13, -.12 + dz * .5, .045, .04], [.72 + dx, 2.225, -.13 + dz, .080, .055], [.90 + dx, 2.09, -.13 + dz, w, .070]];
        for (let i = 1; i <= 8; i++) { const t = i / 8, a = t * 7 + ph; pts.push([.955 + dx * (1 + .3 * t) + Math.sin(a) * .062 * ease(0, .3, t) - .05 * t, 2.0 - (2.0 - y1) * t, -.12 + dz * (1 + .4 * t) + Math.cos(a) * .040 * ease(0, .3, t), i === 8 ? .003 : w * (1 - .45 * t), i === 8 ? .003 : .072 * (1 - .4 * t)]); }
        curl(h, pts, tone, { seed, seg: 34, n: 10 });
      }
      line(h, honey, .007, [.600, 1.40, .32], [.602, 1.335, .325]); star(h, hot, .602, 1.28, .335, .052, 5);
    }
    // Star top, cropped sequin jacket, pleated skirt and a layered petticoat.
    neck(p, fair);
    lathe(p, satin, BODICE, (u, v) => mix(white, 0xffb6dc, ease(.5, 1, v)), 48); star(p, honey, 0, 1.075, .142, .058, 5); star(p, pinkGlow, 0, 1.075, .158, .028, 5);
    lathe(p, satin, [[1.275, .082, .076], [1.250, .094, .082], [1.228, .100, .086]], () => hex(hot), 30); star(p, honey, 0, 1.225, .098, .028, 5);
    const jacket = (u, v) => { const a = .52 + .10 * v + u * (tau - 1.04 - .20 * v), y = 1.250 - .270 * v, c = Math.sin(Math.min(1, v * 1.6 + .30) * pi / 2); return new V(Math.sin(a) * (.110 + .125 * c - .025 * v), y, Math.cos(a) * (.072 + .092 * c - .012 * v)); };
    sheet(p, sequin, 36, 9, jacket, (u, v) => mix(mix(0xff8fd8, 0xb49bff, .5 + .5 * Math.sin(u * 9)), 0x86e6ff, .5 + .5 * Math.sin(u * 7 + v * 5)), { thick: .020 });
    { const e = []; for (let k = 9; k >= 1; k--) e.push(jacket(0, k / 9)); const r = []; for (let k = 1; k <= 9; k++) r.push(jacket(1, k / 9)); const b = []; for (let k = 0; k <= 30; k++) b.push(jacket(k / 30, 1)); for (const [pts, n] of [[e, 14], [r, 14], [b, 50]]) mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, .010, 5, false), chrome); }
    for (const s of sides) sheet(mirror(p, s), satin, 8, 5, (u, v) => new V(.050 + .105 * u + .020 * v, 1.262 - .13 * v * (1 - .4 * u) + .012 * u, .100 + .030 * Math.sin(v * pi * .6) + .020 * v - .070 * u * u), (u, v) => mix(hot, 0xff8fc8, u), { thick: .012 });
    skirt(p, { y1: .90, y0: .48, r1: .150, r0: .350, folds: 18, amp: .022, detail: 4, bow: .62, rows: 4, thick: .010, colour: (v, k) => mix(mix(0xff8fcb, 0xffd3ec, .5 + .5 * k), white, ease(.7, 1, v)) });
    skirt(p, { y1: .91, y0: .53, r1: .152, r0: .352, folds: 18, amp: .023, detail: 4, bow: .60, rows: 4, thick: .010, colour: (v, k) => mix(hot, 0xffa6d8, .4 + .4 * k) });
    skirt(p, { y1: .92, y0: .58, r1: .154, r0: .372, folds: 18, amp: .025, detail: 4, bow: .58, rows: 8, thick: .010, colour: (v, k) => v > .80 && v < .92 ? hex(0xffd45e) : mix(night, 0x6c54b0, .45 + .5 * k) });
    lathe(p, satin, [[.950, .160, .128], [.925, .166, .136], [.900, .174, .142]], () => hex(hot), 40); for (let k = 0; k < 14; k++) { const t = (k + .5) / 14 * tau; ball(p, honey, Math.sin(t) * .170, .925, Math.cos(t) * .140, .012); } star(p, honey, 0, .925, .150, .050, 5);
    for (const s of sides) {
      const a = limb(p, s, 'arm'), l = limb(p, s, 'leg');
      armHD(a, { flesh: fair });
      sleeve(a, sequin, { len: .33, nu: 28, nv: 9, r: (v, t) => .062 + .050 * Math.sin(Math.min(1, v * 1.05) * pi) ** .7 * (1 + .07 * Math.cos(t * 7)), colour: (u, v) => mix(mix(0xff8fd8, 0xb49bff, .5 + .5 * Math.sin(u * 12)), 0x86e6ff, v) });
      const cuff = group(a, .322, .910, .004); cuff.rotation.z = .28; tor(cuff, hot, 0, 0, 0, .060, .014, true);
      for (const [y, m] of [[.795, honey], [.770, hot], [.745, skyGlow]]) { const w = group(a, .358 + (.795 - y) * .25, y, .030 + (.795 - y) * .3); w.rotation.set(-.2, 0, .25); tor(w, m, 0, 0, 0, .047, .007, true); }
      legHD(l, (y) => hex(y > .40 ? fair : y > .375 ? hot : white));
      bootHD(l, chromeB, hot, .20); star(l, hot, .092, .105, .124, .032, 5); ball(l, hot, .092, .018, .040, .066, .030, .110);
    }
    const notes = bind(group(p), 'swirl'), cols = [honey, pinkGlow, skyGlow];
    for (let k = 0; k < 3; k++) for (const [a, r, y, z] of [[0, 1.12, 1.55, 1], [.7, 1.02, .75, .8], [1.4, 1.22, 2.05, .85]]) {
      const q = group(notes); q.rotation.y = k * tau / 3 + a; const n = group(q, 0, y, r), m = cols[(a * 10 | 0) % 3]; n.scale.setScalar(z);
      ball(n, m, -.05, -.10, 0, .058, .042, .035, .35); line(n, m, .014, [0, -.09, 0], [0, .12, 0]); line(n, m, .018, [0, .12, 0], [.07, .075, 0], [.08, .01, 0]);
    }
    // Concert jacket, lit equaliser and a handheld microphone.
    for(const s of sides){
      const jacket=limb(p,s,'arm');
      forge(jacket,chromeB,night,'lame',.253,1.16,.119,.111,.105,.109,-.22);
      for(let j=-1;j<=1;j++){
        const x=.253+j*.048;
        line(jacket,j===0?skyGlow:pinkGlow,.011,[x,1.117,.118],[x,1.204-.023*Math.abs(j),.118]);
      }
      forge(jacket,hot,night,'lame',.35,.838,.095,.06,.078,.064,.27);
      const lapel=mirror(p,s);
      forge(lapel,chromeB,hot,'kite',.115,1.09,.155,.047,.164,.051,-.43);
    }
    const mic=group(limb(p,1,'arm'),.392,.655,.101);
    mic.rotation.z=-.54;
    sweep(mic,night,[[0,-.155,0,.025],[0,.061,0,.038],[0,.223,0,.044]]);
    for(const y of [-.121,.102,.172]) tor(mic,pinkGlow,0,y,0,y<0?.029:.044,.009,true);
    ball(mic,chromeB,0,.263,0,.087,.1,.087);
    tor(mic,skyGlow,0,.267,0,.087,.009,true);
    star(mic,hot,0,.26,.09,.055,5);
    shade(p);
    return p;
  }

  function pearlMermaid() {
    const p = new T.Group(), head = headOf(p);
    const fair = 0xffe6d8, teal = 0x0fa7a4, violet = 0x8f6be8, pink = 0xffa6d2;
    const tone = dye(0x0e8f9e, 0x17b0b0, 0x44e0d2, 0xb796ff, 1.05, .40, 0xc8fff4);
    visage(head, { fair, blush: 0xff8aa2, lips: 0xdc5f7e, shape: { w: .486, h: .566, jaw: .14, cheek: .018, chin: .022 }, nose: { tip: .032, w: .022, up: .028, down: .017, bridge: .009, wing: .002, pink: .36 } });
    eyes(head, { fair, iris: [0x3b52c8, 0x5fc0ff, 0xdafff8, 0x1c2566], lash: 0x2f3560, brow: 0x1a8790, h: .152, w: .128, tilt: .002, wing: .9, browUp: .006, browTilt: -.010 });
    for (const s of sides) for (const [x, y, r] of [[.365, 1.415, .015], [.400, 1.450, .012], [.398, 1.385, .011]]) ball(mirror(head, s), pearlM2, x, y, cheekZ(x, y) + .002, r, r, r * .6);
    scalp(head, tone);
    fall(head, { spread: 2.0, tone, end: .06, clumps: 8, wave: 1.7, body: 1.6 });
    fringe(head, .20, [[-.48, 1.60, .115, .010], [.49, 1.62, .100, .010], [-.38, 1.77, .118, .020], [.40, 1.78, .080, .004], [-.21, 1.84, .108, .010], [.31, 1.87, .056, .014], [-.02, 1.885, .088, .022], [.13, 1.93, .054, .006]], tone);
    for (const s of sides) {
      const h = mirror(head, s);
      curtain(h, tone, 1.06); flank(h, tone);
      sidelock(h, tone, { y1: s > 0 ? .02 : .20, w: .125, amp: .075, z: .16, out: .05, turns: 9 });
      sidelock(h, tone, { y1: .42, w: .062, amp: .085, z: .22, turns: 10, ph: 1.6, seed: 2, x: .60 });
      const fin = group(h, .700, 1.60, .20); fin.rotation.set(0, .30, -.1); fin.scale.setScalar(1.2);
      sheet(fin, wet, 20, 6, (u, v) => { const a = -.95 + 1.95 * u, l = (.24 + .06 * Math.sin(u * pi)) * (1 + .10 * Math.cos(u * 3 * tau)) * v; return new V(Math.cos(a) * l, Math.sin(a) * l, .015 * Math.cos(u * 3 * tau) * v - .05 * v * v); }, (u, v) => mix(mix(teal, violet, ease(.1, .6, v)), pink, ease(.45, 1, v) + .15 * Math.cos(u * 3 * tau)), { thick: .012 });
      for (const [x, y, z, r] of [[.60, 1.34, .345, .026], [.602, 1.285, .352, .020], [.603, 1.24, .358, .015]]) ball(h, pearlM2, x, y, z, r);
    }
    const shells = bind(group(head), 'Headpiece');
    for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) { const a = i * .165; ball(shells, pearlM2, Math.sin(a) * .645, 2.045 + .06 * Math.cos(a * 1.5), Math.cos(a) * .455 + .090, .030 - Math.abs(i) * .0018); }
    const scallop = (g, r, a, b) => {
      sheet(g, wet, 40, 6, (u, v) => { const t = (u - .5) * 2.75, rib = Math.abs(Math.cos(u * 8 * pi)), l = r * (.96 + .10 * (1 - rib)) * (1 - .10 * Math.abs(u * 2 - 1) ** 3) * v; return new V(Math.sin(t) * l, Math.cos(t) * l, r * (.30 * Math.sin(v * pi * .78) - .035 * rib * v)); }, (u, v) => mix(mix(a, b, ease(.1, .95, v)), 0xffffff, .25 * Math.max(0, Math.sin(v * 15)) + .10 * Math.abs(Math.sin(u * 8 * pi))), { thick: r * .06 });
      ball(g, honey, 0, r * .02, r * .10, r * .15, r * .11, r * .1);
    };
    const crest = group(shells, 0, 2.085, .54); crest.rotation.x = -.28; scallop(crest, .270, 0xff6f92, 0xffe6dc); ball(shells, pearlM2, 0, 2.115, .625, .044);
    for (const s of sides) { const h = mirror(shells, s); for (const [x, y, z, ry, rz, r, a, b] of [[.225, 2.095, .47, .45, -.42, .175, 0xa577f0, 0xf6e4ff], [.40, 2.06, .37, .8, -.75, .115, 0x3fc7c0, 0xd9fff4]]) { const g = group(h, x, y, z); g.rotation.set(-.25, ry, rz); scallop(g, r, a, b); } star(h, 0xffb27a, .53, 1.98, .30, .060, 5).rotation.y = .8; }
    neck(p, fair);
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
    scaled(p, [[0, 1.238, 0, .135, .090], [0, 1.19, 0, .206, .123], [0, 1.12, 0, .209, .139], [0, 1.03, 0, .178, .129], [0, .95, 0, .152, .119], [0, .85, 0, .166, .134], [0, .78, 0, .15, .12]], 26, 36, 6, 8, 0, .12);
    const tail = bind(group(p), 'tail');
    scaled(tail, [[0, .875, 0, .158, .126], [0, .78, 0, .196, .160], [0, .66, .0, .216, .186], [0, .53, .02, .212, .190], [.03, .39, .05, .186, .176], [.13, .27, .04, .152, .150], [.30, .215, -.03, .116, .120], [.48, .275, -.09, .086, .092], [.60, .42, -.12, .060, .066], [.655, .56, -.13, .046, .052]], 60, 30, 10, 8, .1, 1);
    const fluke = group(tail, .660, .555, -.13); fluke.rotation.set(-.12, .12, -.28);
    for (const s of sides) {
      const f = mirror(fluke, s);
      for (const [L, wide, z, c0] of [[1, 1.42, 0, violet], [.66, 1.05, .035, 0x5fc8e0]]) sheet(f, wet, L === 1 ? 44 : 26, 9, (u, v) => {
        const a = -.02 + u * wide, l = L * (.40 + .26 * Math.exp(-(((u - .62) / .26) ** 2))) * (1 + .045 * Math.cos(u * 40)), r = v * l;
        return new V(Math.sin(a + .16 * v * v) * r, Math.cos(a + .16 * v * v) * r - .02, z + .10 * v * v + .016 * Math.cos(u * 40) * v - .09 * u * v);
      }, (u, v) => mix(mix(c0, 0xc47df0, .3 + .4 * v), 0xffd3ec, ease(.45, 1, v) * .9 + .16 * Math.cos(u * 40) * v), { thick: .014 });
    }
    for (let k = 0; k < 9; k++) { const t = k / 9 * tau; ball(tail, pearlM2, .655 + Math.sin(t) * .058, .555 - Math.sin(t) * .018, -.13 + Math.cos(t) * .064, .017); }
    // Pearl necklace and a draped pearl belt with a shell clasp.
    for (let i = -6; i <= 6; i++) ball(p, pearlM2, i * .021, 1.225 - .055 * Math.cos(i * .24), .085 + .050 * Math.cos(i * .22), .0125 + (i ? 0 : .004)); ball(p, wetTear, 0, 1.135, .150, .017, .026, .014);
    for (let i = 0; i < 30; i++) { const t = i / 30 * tau; ball(p, pearlM2, Math.sin(t) * .178, .845 - .020 * Math.cos(t), Math.cos(t) * .150, .0155); }
    for (const s of sides) for (let i = 1; i < 8; i++) { const t = i / 8, a = s * t * 1.25; ball(tail, pearlM2, Math.sin(a) * .205, .82 - .115 * Math.sin(t * pi), Math.cos(a) * .178, .012); }
    const clasp = group(p, 0, .800, .160); clasp.rotation.x = -.1; scallop(clasp, .080, 0xff6f92, 0xffe6dc);
    for (const s of sides) {
      const a = limb(p, s, 'arm'), hip = group(tail, s * .185, .685, -.03); hip.scale.x = s; hip.rotation.set(0, .5, 0);
      sheet(hip, wet, 22, 6, (u, v) => { const t = -.15 - 1.35 * u, l = (.27 + .05 * Math.sin(u * pi)) * (1 + .09 * Math.cos(u * 3.5 * tau)) * v; return new V(Math.cos(t) * l, Math.sin(t) * l, .012 * Math.cos(u * 3.5 * tau) * v - .06 * v); }, (u, v) => mix(mix(teal, violet, ease(.05, .6, v)), pink, ease(.5, 1, v) + .14 * Math.cos(u * 3.5 * tau)), { thick: .010 });
      armHD(a, { flesh: fair });
      for (const [len, k, c0, c1, z] of [[.24, .078, violet, 0xf6dcff, .55], [.15, .060, teal, 0xc6fbec, .62]]) sleeve(a, wet, { len, z, nu: 45, nv: 5, thick: .007, r: (v, t) => .062 + k * v ** .8 + Math.cos(t * 9) * .012 * v, colour: (u, v) => mix(mix(c0, c1, v ** 1.2), 0xffffff, .16 * Math.cos(u * tau * 9) * v) });
      const cord = group(a, .240, 1.215, 0); for (let i = 0; i < 9; i++) { const t = i / 9 * tau; ball(cord, pearlM2, Math.sin(t) * .062, .0 + Math.sin(t) * -.03, Math.cos(t) * .062, .0125); }
      for (let i = 0; i < 9; i++) { const t = i / 9 * tau; ball(a, pearlM2, .364 + Math.sin(t) * .044, .757 + Math.sin(t) * .012, .038 + Math.cos(t) * .044, .012); }
    }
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
    // Pearl set inside two scallop valves with trailing chains.
    for(const s of sides){
      const valve=group(mirror(p,s),.037,1.011,.173);
      valve.rotation.z=-.42;
      scallop(valve,.195,0x9954d4,0xffcede);
      const arm=limb(p,s,'arm');
      for(let i=0;i<3;i++) forge(arm,pearlM2,i===1?teal:violet,'petal',.267+i*.026,1.166-i*.06,.106,.066,.116,.08,-1.22+i*.32);
      for(let j=0;j<=7;j++) ball(mirror(p,s),pearlM2,.031*j,.979-.084*Math.sin(j*pi/7),.175-.0018*j*j,.014);
    }
    tor(p,honey,0,1.058,.21,.074,.01);
    ball(p,pearlM2,0,1.057,.215,.067);
    ball(p,spark,-.019,1.077,.277,.014);
    shade(p);
    return p;
  }

  const lunarAt = (() => {
    const pits = [[-.35, .30, .26], [.10, .50, .16], [.40, .12, .22], [-.10, -.08, .18], [-.50, -.22, .17], [.22, -.42, .24], [-.18, -.56, .13], [.60, -.20, .11], [-.62, .12, .08], [.32, .44, .07], [-.02, .22, .06], [.05, -.70, .08], [-.40, -.52, .07], [.48, -.50, .06], [-.20, .66, .07]];
    return (u, v) => { const x = (u * 2 - 1) * 1.02, y = (1 - v * 2) * 1.02, r = Math.hypot(x, y); let c = mix(0xfffdf0, 0xffe6a2, r * r);
      const n = .5 + .25 * Math.sin(x * 9 + Math.sin(y * 7) * 2) + .25 * Math.sin(y * 11 + Math.sin(x * 6) * 2); c.lerp(hex(0xf0cf8e), .22 * n);
      for (const [a, b, s] of pits) { const d = Math.hypot(x - a, y - b) / s, e = Math.hypot(x - a - s * .12, y - b + s * .12) / s; c.lerp(hex(0xe2b873), .55 * ease(1, .72, d)); c.lerp(hex(0xfffaf0), .55 * ease(1.12, 1, e) * ease(.86, 1, d)); }
      return c.lerp(hex(0xffd98a), ease(.86, 1, r) * .6); };
  })();
  const moonArt = painted(256, lunarAt, { rough: .9, glow: 0x6a5836 });

  function moonGoddess() {
    const p = new T.Group(), head = headOf(p);
    const fair = 0xfff0e4, snow = 0xfffdf8, ice = 0xb4ceff, sash = 0xc22a48, dusk = 0x5f80dc, brass = 0xf0b44a;
    const tone = dye(0x161a3a, 0x1f264f, 0x2c366e, 0x6f86e2, .75, .10, 0x8ea4f2);
    visage(head, { fair, blush: 0xff92a0, lips: 0xc4263f, mouth: 'calm', shape: { w: .470, h: .580, jaw: .15, cheek: .008, chin: .020 }, nose: { tip: .033, w: .021, up: .042, down: .016, bridge: .014, wing: .003, pink: .22, y: 1.442 } });
    eyes(head, { fair, iris: [0x7a4c18, 0xe0a63c, 0xfff0a8, 0x33200c], lash: 0x231a34, brow: 0x2c3158, h: .146, w: .132, tilt: .028, half: .12, wing: 1.15, browUp: -.006, browTilt: .008 });
    for (const r of [-.62, 0, .62]) { const q = group(head, 0, 1.830, front(0, 1.830) + .002); q.rotation.z = r; ball(q, 0xd8344a, 0, .026, 0, .0115, .030, .005); } ball(head, honey, 0, 1.826, front(0, 1.826) + .006, .009);
    scalp(head, tone);
    fall(head, { spread: 1.98, tone, end: -.14, side: .22, clumps: 9, wave: .35, body: .8 });
    for (const s of sides) {
      const h = mirror(head, s);
      curtain(h, tone, 1.02); flank(h, tone);
      curl(h, [[.0, 2.30, .08, .018, .012], [...on(.055, 2.17, .050), .070, .034], [...on(.17, 2.04, .062), .088, .038], [...on(.30, 1.94, .066), .066, .030], [...on(.40, 1.84, .060), .036, .020], [...on(.45, 1.74, .055), .002, .002]], tone, { seed: 2.4 });
      sidelock(h, tone, { y1: .06, w: .115, amp: .020, z: .16, turns: 5, x: .61 });
      sidelock(h, tone, { y1: .70, w: .050, amp: .014, z: .25, turns: 4, x: .585, seed: 2 });
      // Looped knots bound with gold, and blossoms with swinging beads.
      for (const [r, w, d, sd] of [[1, .072, 0, 2], [.78, .040, .045, 4]]) { const loop = []; for (let i = 0; i <= 14; i++) { const a = -pi * .5 + i / 14 * tau; loop.push([.215 + Math.cos(a) * .165 * r, 2.45 + (1 - r) * -.06 + Math.sin(a) * .225 * r, -.12 + d, w, .058 * r]); } lock(h, loop, (v) => tone(2.02 + .10 * Math.sin(v.y * 18 + sd), sd), 34, 10, silk); }
      tor(h, gold, .19, 2.275, -.11, .080, .018, true); tor(h, gold, .19, 2.305, -.11, .074, .010, true); star(h, honey, .215, 2.70, -.10, .042, 5);
      const pin = group(h, .545, 2.055, .270); pin.rotation.y = .8; daisy(pin, .078, 0xffd9e6); { const q = group(pin, -.085, .035, .0); daisy(q, .048, 0xdfe8ff); }
      for (const [dx, n] of [[-.035, 3], [0, 5], [.035, 4]]) { line(pin, honey, .0048, [dx, -.03, .02], [dx, -.03 - n * .052, .03]); for (let k = 1; k <= n; k++) ball(pin, k === n ? jade : pearlM2, dx, -.03 - k * .052, .03, k === n ? .020 : .012); }
      line(h, honey, .006, [.60, 1.36, .345], [.602, 1.30, .35]); ball(h, jade, .602, 1.255, .352, .022, .038, .020); line(h, 0xc22a48, .006, [.602, 1.215, .352], [.602, 1.13, .355]);
    }
    const crown = group(bind(group(head), 'Headpiece'), 0, 2.085, .575); crown.rotation.x = -.35;
    for (const d of [0, .034]) line(crown, gold, d ? .008 : .014, ...[-1, -.6, -.2, .2, .6, 1].map((t) => [t * .43, .030 - .05 * t * t + d, -.22 * t * t]));
    { const pts = []; for (let i = 0; i <= 14; i++) { const a = -pi * .5 + (i / 14 - .5) * 4.3, w = Math.max(.003, .038 * Math.sin(pi * i / 14)); pts.push([Math.cos(a) * .130, .185 + Math.sin(a) * .130, .02, w, w * .75]); } sweep(crown, moonGlow, pts, 28, 9); }
    star(crown, honey, 0, .205, .025, .040, 5); ball(crown, jade, 0, .045, .02, .032);
    for (const s of sides) for (const [x, y, z, k] of [[.17, .05, -.015, 1], [.30, .035, -.06, .75]]) { const q = group(crown, s * x, y, z); q.rotation.set(0, s * .4, s * -.15); q.scale.setScalar(k); for (const r of [-.7, 0, .7]) lock(q, [[0, 0, 0, .008, .006], [Math.sin(r) * .05, Math.cos(r) * .055, .01, .018, .010], [Math.sin(r) * .10, Math.cos(r) * .115, 0, .002]], () => hex(0xffd36a), 6, 6, wet); ball(q, pearlM2, 0, .005, .015, .018); }
    // A smaller moon, so her hair and robes still show from behind.
    const disc = group(p, 0, 1.93, -.80);
    { const s = 1, o = sheet(disc, moonArt, 48, 5, (u, v) => { const t = u * tau * s, r = Math.max(.002, v * .74); return new V(Math.sin(t) * r, Math.cos(t) * r, s * (.004 + .05 * Math.sqrt(1 - v * v))); }, () => hex(0xffffff), { wrap: true, thick: .001, one: 1 }), G = o.geometry.attributes.normal;
      if (G.getZ(49 * 2) * s < 0) { const I = o.geometry.index; for (let i = 0; i < I.count; i += 3) { const b = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, b); } for (let i = 0; i < G.count; i++) G.setXYZ(i, -G.getX(i), -G.getY(i), -G.getZ(i)); }
      picture(o, 48, 5, (u, v) => { const t = u * tau * s; return [.5 + Math.sin(t) * v * .49, .5 - Math.cos(t) * v * .49]; }); }
    tor(disc, gold, 0, 0, 0, .755, .018); tor(disc, honey, 0, 0, 0, .800, .007);
    // Robes: a long pleated skirt, a sheer blue overskirt parting in front, crossed collar and a crimson sash.
    neck(p, fair);
    lathe(p, satin, BODICE, (u, v) => mix(snow, 0xdfe9ff, v + .10 * Math.cos(u * tau * 9)), 48);
    skirt(p, { y1: .92, y0: .028, r1: .150, r0: .50, folds: 16, amp: .028, detail: 6, rows: 9, bow: .82, thick: .010, colour: (v, k) => v > .95 ? hex(brass) : mix(mix(snow, 0xffffff, k), 0x8facff, ease(.40, 1, v) * .85 - .12 * k) });
    const over = (u, v) => { const g = .20 + .55 * v, t = g + (tau - 2 * g) * u, k = Math.cos(u * tau * 11), r = .162 + .330 * v ** .80 + .024 * k * v + .02 * v; return new V(Math.sin(t) * r, .925 - (.74 + .06 * Math.sin(u * pi)) * v, Math.cos(t) * r * .95); };
    sheet(p, satin, 78, 8, over, (u, v, side) => side > 0 ? mix(ice, snow, .5) : mix(mix(0xeaf1ff, ice, ease(0, .6, v)), dusk, ease(.35, 1, v) * .85 + .12 * Math.cos(u * tau * 11) * v), { thick: .010 });
    { const e = []; for (let k = 14; k >= 1; k--) e.push(over(0, k / 14)); e.reverse(); for (let k = 1; k <= 90; k++) e.push(over(k / 90, 1)); for (let k = 13; k >= 1; k--) e.push(over(1, k / 14)); mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(e), 140, .0085, 4, false), honey); }
    // Little gold clouds embroidered along the hem.
    for (let i = 0; i < 10; i++) { const u = (i + .5) / 10, o = over(u, .84), q = group(p, o.x, o.y, o.z); q.rotation.y = Math.atan2(o.x, o.z); for (const [x, y, r] of [[-.030, 0, .014], [0, .012, .019], [.030, 0, .014]]) tor(q, honey, x, y, .020, r, .0042); }
    for (const [s, z] of [[1, .008], [-1, 0]]) { const c = [[s * .155, 1.232, .050], [s * .105, 1.17, .124 + z], [s * .030, 1.07, .142 + z], [s * -.060, .97, .124 + z]]; for (const [d, w, col] of [[0, .034, 0x6f8fe0], [.012, .010, brass]]) strip(p, satin, c.map(([x, y, q]) => [x + s * d * 1.6, y, q + d * .5, w, .010]), col); }
    lathe(p, satin, [[.995, .166, .130], [.955, .164, .133], [.915, .168, .138], [.880, .182, .148]], (u, v) => mix(sash, 0xe8556d, .5 + .5 * Math.sin(v * 16)), 44);
    for (const [y, w, d] of [[.995, .168, .132], [.880, .184, .150]]) { const e = []; for (let k = 0; k <= 30; k++) { const t = k / 30 * tau; e.push(new V(Math.sin(t) * w, y, Math.cos(t) * d)); } mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(e), 44, .0075, 4, false), honey); }
    const knot = group(p, 0, .935, .148); tor(knot, honey, 0, 0, 0, .034, .010); ball(knot, jade, 0, 0, .008, .026, .026, .016);
    for (const s of sides) { strip(knot, satin, [[s * .008, -.02, .010, .018, .009], [s * .030, -.16, .080, .028, .009], [s * .040, -.36, .160, .034, .009], [s * .052, -.54, .225, .034, .008]], (v) => mix(sash, 0xff8696, -v.y * 1.3)); ball(knot, honey, s * .052, -.555, .232, .016); line(knot, sash, .010, [s * .052, -.565, .232], [s * .054, -.62, .240]);
      const b = mirror(knot, s); sheet(b, satin, 12, 7, (u, v) => { const a = u * tau, L = Math.sin(v * pi) ** .6; return new V(.02 + .115 * v, .012 * Math.sin(v * pi) + Math.sin(a) * (.006 + .034 * L), .004 - Math.cos(a) * .016 * L - .03 * v); }, (u, v) => mix(sash, 0xff8696, .2 + .6 * v), { wrap: true, thick: .005 }); }
    for (const s of sides) {
      const a = limb(p, s, 'arm'), l = limb(p, s, 'leg'), r = limb(p, s, 'wing');
      armHD(a, { flesh: fair });
      const w = group(a, .362, .765, .038); w.rotation.set(-.2, 0, .25); tor(w, jade, 0, 0, 0, .048, .010, true);
      sleeve(a, satin, { len: .46, drop: .34, nu: 36, nv: 10, r: (v, t) => .070 + .020 * Math.sin(v * pi * .6) + .085 * v ** 2 + .006 * Math.cos(t * 8) * v, colour: (u, v, side) => v > .93 ? hex(brass) : side > 0 ? mix(0xffd9df, 0xf28a9c, v) : mix(snow, dusk, v ** 1.7 * .85) });
      { const q = group(a, .215, 1.19, 0); tint(ball(q, satin, 0, 0, 0, .080, .072, .078), () => hex(snow)); }
      legHD(l, paint(snow)); ball(l, snow, .092, .045, .020, .046, .040, .070);
      // Silk ribbon floating from behind the shoulders.
      lock(r, [[.02, 1.02, -.34, .060, .008], [.30, 1.16, -.38, .070, .008], [.62, 1.14, -.26, .068, .008], [.80, .92, -.10, .068, .008], [.72, .64, .0, .066, .008], [.82, .40, .05, .060, .008], [1.00, .30, -.02, .045, .008], [1.10, .38, -.10, .004]], (v) => mix(0xfff0c8, 0xff8fb0, ease(1.2, .3, v.y)), 38, 8, silk);
    }
    // A small jade rabbit rides on one hand.
    const pet = limb(p, -1, 'arm'), b = group(pet, .385, .665, .125); b.rotation.set(.10, .25, -.08); b.scale.setScalar(.95);
    ball(b, jade, 0, .055, -.01, .082, .080, .092); ball(b, jade, 0, .165, .035, .066, .060, .060); ball(b, pearlM2, 0, .06, -.105, .032);
    for (const s of sides) { lock(b, [[s * .022, .205, .02, .014, .010], [s * .035, .275, .005, .022, .012], [s * .045, .345, -.012, .003]], (v) => mix(0x74e0b4, 0xd2ffe8, ease(.2, .34, v.y)), 8, 7, wet); ball(b, 0x173f36, s * .030, .172, .088, .010, .013, .007); ball(b, jade, s * .038, .02, .065, .026, .022, .036); }
    ball(b, 0xff9fb4, 0, .153, .098, .008, .006, .005);
    // Moon staff opposite the jade rabbit. A pendant hangs between its tips.
    const staff=group(limb(p,1,'arm'),.391,.658,.123);
    staff.rotation.set(.48,0,-.69);
    line(staff,gold,.018,[0,-.503,0],[0,.046,0],[0,.351,0]);
    for(const y of [-.458,.19,.245]) tor(staff,jade,0,y,0,.025,.009,true);
    sweep(staff,honey,Array.from({length:17},(_,i)=>{
      const a=(i-8)*pi/11;
      return [.188*Math.sin(a),.505-.186*Math.cos(a),0,.003+.043*Math.sin(i*pi/16)];
    }),28,10);
    star(staff,jade,0,.509,0,.105);
    ball(staff,pearlM2,0,.511,.027,.027);
    for(const s of sides){
      const arm=limb(p,s,'arm');
      forge(arm,brass,dusk,'plume',.245,1.185,.105,.162,.106,.095,-.36);
      tor(arm,honey,.257,1.181,.113,.042,.009);
      ball(arm,jade,.257,1.181,.121,.029);
      const robe=mirror(p,s);
      for(let j=0;j<4;j++) star(robe,brass,.11+.056*j,.62-j*.116,.257-j*.008,.027+(j%2)*.017);
    }
    shade(p);
    return p;
  }
  return { princess: rosePrincess, mermaid: pearlMermaid, fairy: butterflyFairy, witch: starWitch, popstar: popIdol, moongoddess: moonGoddess, kit: { shade, occlude, eyePaint, tint, ease, mix, hex, tress } };
};
