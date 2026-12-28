// The Enchanted set. Same half-metre art units and joints as immortals.js, with colour blended per vertex.
'use strict';
module.exports = ({ T, group, mesh, ball, sweep, line, mirror, tor, star,
  bind, limb, material, ink, gold, honey, spark, sides, pi }) => {
  const V = T.Vector3, tau = 2 * pi;
  const hex = (c) => new T.Color(c), mix = (a, b, t) => hex(a).lerp(hex(b), Math.max(0, Math.min(1, t)));
  const ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // Finishes for painted surfaces; the colour comes from the vertices.
  const satin = material(0xffffff, .02, .42), silk = material(0xffffff, .04, .34), skin = (() => { const m = material(0xffffff, 0, .72); m.emissive.set(0x4a2c26); return m; })(), wet = material(0xffffff, .12, .2);

  const round = [new T.SphereGeometry(1, 11, 7), new T.SphereGeometry(1, 24, 15)];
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
    const pos = [], col = [], idx = [], w = nu + 1, pts = [], nor = [];
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
      const u = j / nu, v = i / nv, e = 1e-3, c = at(u, v);
      const du = at(u + e, v).sub(at(u - e, v)), dv = at(u, Math.min(1, v + e)).sub(at(u, Math.max(0, v - e)));
      const n = du.cross(dv);
      pts.push(c); nor.push(n.lengthSq() > 1e-14 ? n.normalize() : new V(0, 1, 0));
    }
    const count = pts.length;
    for (const side of [1, -1]) pts.forEach((c, k) => {
      const q = c.clone().addScaledVector(nor[k], side * thick / 2), h = colour((k % w) / nu, Math.floor(k / w) / nv, side);
      pos.push(q.x, q.y, q.z); col.push(h.r, h.g, h.b);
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
    geo.setIndex(idx);
    geo.computeVertexNormals();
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
  // Height of the head's surface toward the viewer at x, y.
  const front = (x, y) => {
    const f = (cz, a, b, c, cy) => cz + c * Math.sqrt(Math.max(.02, 1 - (x / a) ** 2 - ((y - cy) / b) ** 2));
    return Math.max(f(CX, ...[SK[0], SK[1], SK[2]], 1.69), f(.131, .617, .516, .526, 1.62));
  };
  // A springy ringlet hanging from a to b.
  function ringlet(p, a, b, r, turns, tone, phase = 0) {
    const pts = [], N = Math.round(turns * 7);
    for (let i = 0; i <= N; i++) {
      const t = i / N, w = phase + t * turns * tau, k = r * .74 * ease(0, .16, t) * (1 - .45 * t);
      const q = Math.max(.003, r * (.62 + .36 * Math.sin(pi * Math.min(1, t * 1.2))) * (1 - .95 * ease(.80, 1, t)));
      pts.push([a[0] + (b[0] - a[0]) * t + Math.cos(w) * k, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + Math.sin(w) * k, q, q * .82]);
    }
    return strand(p, pts, tone, { seg: Math.round(N * 1.7), n: 7, repeat: 1.2 });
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
        strand(head, pts, (y, o) => tone(y, j * 1.7 + L * 3, o), { seg: 24, n: 7, repeat: 1.3 });
      }
    });
  }
  // The skull itself carries strands too, so no bare patch shows between locks.
  function scalp(head, tone) {
    const o = tint(mesh(head, new T.SphereGeometry(1, 34, 20), tress, 0, 1.69, CX), (v) => hex(0));
    o.scale.set(...SK);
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
        const px = part + dx * t ** (y < 1.5 ? .50 : y < 1.75 ? .66 : .82), py = 2.27 - (2.27 - y) * u ** 1.25;
        pts.push([px, py, front(px, py) + .030 + lift + .012 * (i % 2) - .014 * (t === 1), Math.max(.003, w * q), .036 * (t === 1 ? .1 : 1)]);
      }
      strand(head, pts, (yy, o) => tone(yy, i * 2.3 + 1, o), { seg: 18, n: 8, repeat: 1.4 });
    });
  }
  // Roots to ends, a different shade per lock, and a soft band of shine round the crown.
  const dye = (root, root2, body, tip, from, to, shine) => (y, j = 0, o) => {
    const c = mix(mix(mix(root, root2, .5 + .5 * Math.sin(j)), body, ease(2.25, 1.35, y)), tip, ease(from, to, y));
    return c.lerp(hex(shine), .42 * Math.exp(-(((y - 2.04 - .03 * Math.sin(j * 1.9)) / .075) ** 2)) * (.6 + .4 * Math.sin(j * 2.7)));
  };
  // Gentle eyes: no outline, a wide bright iris tucked under one soft lash line, and a warm blush.
  function face(head, { fair, blush, lash, iris, lips, brow }) {
    const plain = (c) => () => hex(c);
    tint(ball(head, skin, 0, 1.62, .131, .617, .516, .526), (v) => mix(fair, blush, .62 * Math.exp(-(((Math.abs(v.x) - .40) / .12) ** 2 + ((v.y - 1.435) / .072) ** 2)) * ease(.2, .4, v.z)));
    for (const s of sides) {
      const h = mirror(head, s), e = bind(group(h, .245, 1.572, .606), s > 0 ? 'eyeL' : 'eyeR');
      e.rotation.y = .36;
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
      sweep(h, brow, [[.150, 1.806, .632, .004], [.235, 1.822, .610, .0115], [.325, 1.797, .575, .003]], 12, 6);
    }
    tint(ball(head, skin, 0, 1.478, .650, .019, .014, .014), plain(mix(fair, blush, .55)));
    line(head, lips, .0125, [-.056, 1.404, .624], [-.029, 1.386, .633], [0, 1.381, .636], [.029, 1.386, .633], [.056, 1.404, .624]);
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
    const p = new T.Group(), head = bind(group(p), 'head');
    const deep = 0xd81e5b, coral = 0xff5f8f, pale = 0xffc4d6, cream = 0xfff3ec, fair = 0xffe3d3;
    const tone = dye(0xd68a3c, 0xeda94f, 0xffc56a, 0xffe3a0, 1.35, .60, 0xfff0c4);
    face(head, { fair, blush: 0xff8d9c, lash: 0x6b3a2a, iris: [0x3f8a4c, 0xb9ec86, 0x24402b], lips: 0xd4566f, brow: 0xb07838 });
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
      sheet(p, satin, folds * 6, 6, (u, v) => {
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
    const p = new T.Group(), head = bind(group(p), 'head');
    const fair = 0xffe6d8, teal = 0x0fa7a4, aqua = 0x54e3d2, violet = 0x8f6be8, pink = 0xffa6d2, pearl = 0xfff4ee, shell = 0xffb3a7;
    const tone = dye(0x12a3ae, 0x1fc0ba, 0x45e2d4, 0xc3a4ff, 1.20, .62, 0xb8fff0);
    face(head, { fair, blush: 0xff93a8, lash: 0x35416e, iris: [0x4a62d6, 0x93ecff, 0x26306e], lips: 0xdc6680, brow: 0x1f939a });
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
      const cap = group(a, .325, .94, 0); cap.rotation.z = .55;
      sheet(cap, wet, 48, 5, (u, v) => { const t = u * tau, r = .06 + .135 * Math.sin(v * pi * .62) + Math.cos(t * 9) * .010 * v; return new V(Math.sin(t) * r, .075 - .17 * v ** 1.4 + Math.cos(t * 9) * .012 * v, Math.cos(t) * r); }, (u, v) => mix(teal, 0xb9f6e6, v ** 1.6), { wrap: true });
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
  return { princess, mermaid };
};
