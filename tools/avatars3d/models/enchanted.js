// The Enchanted set. Same half-metre art units and joints as immortals.js, with colour blended per vertex.
'use strict';
module.exports = ({ T, group, mesh, ball, sweep, line, mirror, tor, star,
  bind, limb, material, ink, gold, honey, spark, sides, pi }) => {
  const V = T.Vector3, tau = 2 * pi;
  const hex = (c) => new T.Color(c), mix = (a, b, t) => hex(a).lerp(hex(b), Math.max(0, Math.min(1, t)));
  const ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // Finishes for painted surfaces; the colour comes from the vertices.
  const satin = material(0xffffff, .02, .42), silk = material(0xffffff, .04, .34), skin = material(0xffffff, 0, .62), wet = material(0xffffff, .12, .2);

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
  // A springy ringlet hanging from a to b.
  function ringlet(p, a, b, r, turns, fn, phase = 0) {
    const pts = [], N = Math.round(turns * 7);
    for (let i = 0; i <= N; i++) {
      const t = i / N, w = phase + t * turns * tau, k = r * .62 * ease(0, .16, t) * (1 - .35 * t);
      pts.push([a[0] + (b[0] - a[0]) * t + Math.cos(w) * k, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + Math.sin(w) * k,
        Math.max(.004, r * (.72 + .42 * Math.sin(pi * Math.min(1, t * 1.25))) * (1 - .93 * ease(.84, 1, t)))]);
    }
    return lock(p, pts, fn, Math.round(N * 1.7), 7);
  }
  // Long hair falling from the crown over the back of the head, one overlapping lock at a time.
  function mane(head, { y1 = .7, spread = 1.75, n = 13, w = .19, wave = .05, tone, len = () => 0, z = -.05, flare = 0 }) {
    for (const layer of [0, 1]) for (let j = 0; j < n - layer; j++) {
      const f = (j + layer * .5) / (n - 1) * 2 - 1, q = group(head, 0, 1.68, z);
      q.rotation.y = f * spread;
      const pts = [], k = .965 + layer * .060 + (j % 2) * .018, end = y1 + len(f, j + layer * 5) + layer * .07 - 1.68;
      for (const e of [-.16, .12, .5, .95, 1.4]) pts.push([0, Math.cos(e) * .66 * k - (e < 0 ? .05 : 0), -Math.sin(e) * .69 * k, e < 0 ? .004 : w * (e < .3 ? .35 : e < .7 ? .75 : 1), .06]);
      for (let i = 1; i <= 6; i++) {
        const t = i / 6, y = .05 + (end - .05) * t;
        pts.push([Math.sin(t * 5.2 + j * 1.7) * wave * t, y, -.69 * k - flare * t * t - .03 * Math.sin(t * pi) + Math.cos(t * 5.2 + j) * wave * .5 * t,
          Math.max(.004, w * (1 - .12 * t) * (1 - .97 * ease(.72, 1, t))), .062 * (1 - .8 * ease(.7, 1, t))]);
      }
      lock(q, pts, (v) => tone(v.y + 1.68, j + layer), layer ? 20 : 15, 8);
    }
  }
  // Wisps that soften the hairline.
  function bangs(head, tone) {
    for (const [s, tip, y, w] of [[-1, .36, 1.885, .088], [1, .40, 1.87, .10], [1, .17, 1.925, .062]])
      lock(mirror(head, s), [[-.02, 2.20, .36, .03, .02], [.035, 2.10, .50, w, .035], [.05 + tip * .42, 2.01, .565, w * .9, .034], [tip * .82, 1.93, .585, w * .5, .026], [tip, y, .575, .004]], (v) => tone(v.y + .1, 1), 16, 8);
  }
  // Large, soft eyes: a thin lash line, a little white, and an iris that brightens toward the bottom.
  function face(head, { fair, blush, lash, iris, lips, brow }) {
    const plain = (c) => () => hex(c);
    tint(ball(head, skin, 0, 1.62, .131, .617, .516, .526), (v) => mix(fair, blush, .34 * Math.exp(-(((Math.abs(v.x) - .39) / .13) ** 2 + ((v.y - 1.44) / .085) ** 2)) * ease(.2, .4, v.z)));
    for (const s of sides) {
      const h = mirror(head, s), e = bind(group(h, .25, 1.585, .607), s > 0 ? 'eyeL' : 'eyeR');
      e.rotation.y = .37;
      bead(e, lash, 0, .006, 0, .131, .170, .052);
      bead(e, 0xfffaf6, 0, -.010, .014, .114, .146, .052);
      tint(bead(e, wet, -.006, -.006, .030, .101, .136, .048), (v) => mix(iris[0], iris[1], (v.y + .02) / -.11 + .45));
      bead(e, iris[2], -.006, .010, .058, .056, .080, .027);
      ball(e, spark, .036 * s, .058, .078, .032, .036, .012);
      ball(e, spark, -.030 * s, -.062, .074, .016, .018, .008);
      // Upper lash with two short flicks at the outer corner.
      sweep(e, lash, [[-.118, .066, .022, .008], [-.062, .137, .026, .021], [.03, .163, .024, .026], [.112, .104, .014, .022], [.172, .088, -.004, .002]], 20, 8);
      sweep(e, lash, [[.09, .124, .012, .014], [.158, .150, -.004, .002]], 6, 6);
      sweep(h, brow, [[.150, 1.823, .628, .008], [.225, 1.829, .612, .0145], [.315, 1.797, .582, .004]], 12, 6);
    }
    tint(ball(head, skin, 0, 1.487, .648, .026, .019, .02), plain(mix(fair, blush, .5)));
    line(head, lips, .0145, [-.073, 1.402, .617], [-.036, 1.381, .629], [0, 1.375, .632], [.036, 1.381, .629], [.073, 1.402, .617]);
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
    const tone = (y, j = 0) => mix(mix(0xa65424, 0xc9742f, .5 + .5 * Math.sin(j * 2.1)), 0xf4b45c, ease(1.95, .75, y));
    face(head, { fair, blush: 0xff8d9c, lash: 0x4a2119, iris: [0x3f6d2e, 0xa8dd62, 0x1d2a17], lips: 0xc93a59, brow: 0x9a5427 });
    // Hair: a smooth crown, a middle parting and ringlets on both sides and down the back.
    tint(ball(head, silk, 0, 1.69, -.07, .70, .635, .655), (v) => tone(v.y));
    tint(ball(head, silk, 0, 2.285, .03, .15, .062, .24), (v) => tone(v.y, 1));
    bangs(head, tone);
    mane(head, { y1: 1.02, spread: 1.98, n: 12, w: .225, wave: .02, tone, z: -.055 });
    for (let j = 0; j < 7; j++) {
      const a = (j / 6 * 2 - 1) * 1.12, s = Math.sin(a), c = Math.cos(a);
      ringlet(head, [s * .60, 1.30, -.06 - c * .60], [s * .66, .50 + .10 * Math.abs(s), -.10 - c * .66], .098, 3, (v) => tone(v.y - .1, j), j * 1.3);
    }
    for (const s of sides) {
      const h = mirror(head, s);
      lock(h, [[-.035, 2.29, .06, .004], [.012, 2.285, .17, .065, .04], [.115, 2.13, .43, .155, .075], [.345, 1.975, .53, .175, .08], [.55, 1.74, .43, .13, .075], [.615, 1.46, .33, .075, .06], [.60, 1.27, .33, .012]], (v) => tone(v.y + .12, 1), 30, 12);
      lock(h, [[-.09, 2.31, -.08, .004], [.02, 2.325, .02, .07, .04], [.27, 2.21, .27, .16, .07], [.53, 1.97, .24, .17, .075], [.665, 1.66, .14, .14, .07], [.67, 1.33, .12, .07, .06]], (v) => tone(v.y, 2), 28, 12);
      ringlet(h, [.63, 1.42, .23], [.61, .86, .27], .092, 2.6, (v) => tone(v.y - .12, 3), 0);
      ringlet(h, [.68, 1.42, .03], [.71, .74, .05], .096, 3, (v) => tone(v.y - .06, 4), 2);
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
    const tone = (y, j = 0) => y > 1.2 ? mix(mix(0x0c8f9c, 0x1bb5b0, .5 + .5 * Math.sin(j * 2.1)), aqua, ease(2.2, 1.2, y) * .55) : mix(mix(0x1bb5b0, aqua, .5), mix(violet, pink, .35), ease(1.2, .5, y));
    face(head, { fair, blush: 0xff93a8, lash: 0x26304f, iris: [0x3b39a8, 0x74d8ff, 0x15183f], lips: 0xd9506f, brow: 0x137f8a });
    tint(ball(head, silk, 0, 1.69, -.07, .70, .635, .655), (v) => tone(v.y));
    tint(ball(head, silk, 0, 2.285, .03, .15, .062, .24), (v) => tone(v.y, 1));
    bangs(head, tone);
    mane(head, { y1: .46, spread: 2.0, n: 12, w: .215, wave: .13, tone, z: -.055, len: (f, j) => .36 * f * f + .13 * Math.sin(j * 2.4), flare: .13 });
    for (const s of sides) {
      const h = mirror(head, s), off = s > 0 ? 0 : .02;
      // A deep side-swept fringe.
      lock(h, [[-.06, 2.295, .03, .004], [-.01, 2.29, .14, .065, .04], [.13, 2.125, .43, .16, .08], [.36, 1.965, .535, .18, .085], [.555, 1.73, .43, .14, .08], [.635, 1.42, .33, .10, .07], [.60, 1.13, .36, .085, .055], [.655, .90, .37, .06, .045], [.61, .74, .40, .004]], (v) => tone(v.y, 1), 40, 12);
      lock(h, [[-.10, 2.32, -.10, .004], [.01, 2.33, .0, .07, .04], [.27, 2.21, .25, .17, .075], [.54, 1.96, .22, .18, .08], [.68, 1.64, .12, .15, .08], [.71, 1.30, .11, .12, .07], [.68, .98, .16, .10, .06], [.74, .70, .15, .07, .05], [.70, .53, .19, .004]], (v) => tone(v.y, 2), 40, 12);
      // Fin ears.
      const fin = group(h, .735, 1.60, .22); fin.rotation.set(0, .30, -.1); fin.scale.setScalar(1.25);
      for (const [a, l] of [[.62, .27], [.1, .30], [-.42, .22]]) {
        const q = group(fin); q.rotation.z = a - pi / 2;
        lock(q, [[0, 0, 0, .035, .02], [0, l * .5, .01, .062, .018], [0, l, -.02, .004]], (v) => mix(teal, pink, v.y / .27), 10, 8, wet);
      }
      ball(h, pearl, .60, 1.345, .42, .034);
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
  const wetGem = material(0xff2d6b, .15, .12); wetGem.emissive.set(0x5a0520);
  const wetTear = material(0x59e8ff, .15, .1); wetTear.emissive.set(0x0a4a5c);
  const bubble = material(0xa8f0ff, .1, .08); bubble.emissive.set(0x1c6a86);
  return { princess, mermaid };
};
