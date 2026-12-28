// Parametric sculpts in local art units. Bake by joint and material for the existing glTF rig.
'use strict';
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
module.exports = function sculpts(T) {
  function bind(o, joint) {
    o.userData.joint = joint;
    return o;
  }
  function limb(p, side, part) {
    return bind(mirror(p, side), part + (side > 0 ? 'L' : 'R'));
  }
  const V = T.Vector3,
    pi = Math.PI,
    sides = [-1, 1],
    tau = 2 * pi;
  function add(p, o, x = 0, y = 0, z = 0) {
    o.position.set(x, y, z);
    p.add(o);
    return o;
  }
  const group = (p, ...a) => add(p, new T.Group(), ...a);
  const material = (color, metalness = 0, roughness = 0.7) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const ink = (color) => new T.MeshBasicMaterial({ color });
  const cache = {};
  function mesh(p, geo, m, ...a) {
    let o = new T.Mesh(geo, m.isMaterial ? m : (cache[m] ??= material(m)));
    return add(p, o, ...a);
  }
  const spheres = [8, 13, 22, 40].map((u) => new T.SphereGeometry(1, u, Math.round(u * 0.67)));
  let ball = ballPlain, sweep = sweepPlain;
  function ballPlain(p, m, x, y, z, w, h = w, d = w, r = 0) {
    const size = Math.max(w, h, d);
    let o = mesh(p, spheres[size < 0.056 ? 0 : size < 0.16 ? 1 : size < 0.37 ? 2 : 3], m, x, y, z);
    o.scale.set(w, h, d);
    o.rotation.z = r;
    return o;
  }
  function shape(p, m, pts, d = 0.04, b = 0.01, z = 0, warp = 0) {
    const s = new T.Shape();
    s.moveTo(...pts[0]);
    for (const a of pts.slice(1))
      if (a.length === 2) s.lineTo(...a);
      else if (a.length === 4) s.quadraticCurveTo(...a);
      else s.bezierCurveTo(...a);
    s.closePath();
    let geo = new T.ExtrudeGeometry(s, {
      depth: d,
      bevelSize: b,
      bevelThickness: b,
      bevelSegments: 2,
      curveSegments: 8,
    });
    if (warp) {
      const v = geo.attributes.position;
      for (let i = 0; i < v.count; i++) v.setZ(i, v.getZ(i) - warp * v.getX(i) ** 2);
      geo.computeVertexNormals();
    }
    return mesh(p, geo, m, 0, 0, z - d / 2);
  }
  function sweepPlain(p, m, pts, segments = pts.length * 4, n = 12) {
    const curve = new T.CatmullRomCurve3(
      pts.map((a) => new V(...a.slice(0, 3))),
      false,
      'catmullrom',
    );
    const radius = new T.CatmullRomCurve3(
      pts.map((a) => new V(a[3], a[4] ?? a[3], 0)),
      false,
      'catmullrom',
    );
    const geo = new T.BufferGeometry(),
      index = [],
      pos = [];
    let side = new V(0, 0, 1);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments,
        center = curve.getPoint(t),
        axis = curve.getTangent(t),
        r = radius.getPoint(t);
      if (Math.abs(side.dot(axis)) > 0.999) side.set(1, 0, 0);
      const normal = side.clone().cross(axis).normalize();
      side = axis.clone().cross(normal).normalize();
      for (let j = 0; j < n; j++) {
        const a = (j / n) * tau,
          q = center
            .clone()
            .addScaledVector(normal, Math.max(0.0001, r.x) * Math.cos(a))
            .addScaledVector(side, Math.max(0.0001, r.y) * Math.sin(a));
        pos.push(q.x, q.y, q.z);
        if (i) {
          const k = i * n + j,
            l = i * n + ((j + 1) % n);
          index.push(k - n, l - n, k, l - n, l, k);
        }
      }
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return mesh(p, geo, m);
  }
  function line(p, m, r, ...a) {
    return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(a.map((t) => new V(...t))), a.length * 3, r, 6, false), m);
  }
  function mirror(p, s) {
    let q = group(p);
    q.scale.x = s;
    return q;
  }
  function tor(p, m, x, y, z, r, w, flat = false) {
    let o = mesh(p, new T.TorusGeometry(r, w, r < 0.06 ? 5 : 8, r < 0.06 ? 14 : 40), m, x, y, z);
    if (flat) o.rotation.x = pi / 2;
    return o;
  }
  const trim = (color, glow, metal) => {
      const m = material(color, metal, 0.29);
      m.emissive.set(glow);
      return m;
    },
    gold = trim(0xffb437, 0x3a2200, 0.4),
    honey = trim(0xffda6b, 0x3d2b06, 0.28),
    spark = ink(0xfffdf0);
  function star(p, m, x, y, z, r, n = 4) {
    const pos = [], rim = [], k = r * 0.3, back = -r * 0.1;
    for (let i = 0; i < n * 2; i++) {
      const t = (i * pi) / n, l = i % 2 ? r * 0.41 : r;
      rim.push([Math.sin(t) * l, Math.cos(t) * l, 0]);
    }
    rim.forEach((a, i) => {
      const b = rim[(i + 1) % rim.length], a1 = [a[0], a[1], back], b1 = [b[0], b[1], back];
      pos.push(...[0, 0, k], ...b, ...a, ...a, ...b, ...b1, ...a, ...b1, ...a1, ...[0, 0, back], ...a1, ...b1);
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return mesh(group(p, x, y, z), geo, m);
  }
  // Overlapping locks that follow the back of a head. Built on a unit sphere, then fitted to the skull.
  function locks(p, cols, [x, y, z], R, { rows = [[.62, 3, .75], [1.05, 5, 1.12], [1.5, 6, 1.22], [1.95, 5, 1.08]], w = .30, len = .62, flick = .16, thick = .085 } = {}) {
    const g = group(p, x, y, z);
    g.scale.set(...R);
    rows.forEach(([el, n, spread], i) => {
      for (let j = 0; j < n; j++) {
        const q = group(g), at = (e, k, wide, deep) => [0, Math.cos(e) * k, -Math.sin(e) * k, wide, deep];
        q.rotation.y = n > 1 ? -spread + (2 * spread * j) / (n - 1) : 0;
        const l = len * (1 + .10 * Math.cos(j * 2.4 + i));
        sweep(q, cols[(i + j) % cols.length], [at(el - .12, .93, .02, .02), at(el + l * .30, 1.0, w, thick), at(el + l * .68, 1.03, w * .74, thick), at(el + l, 1.03 + flick, .002, .002)], 11, 10);
      }
    });
    return g;
  }
  // A draped cloak: folds run down the cloth and a trim follows the free edges.
  function cape(p, cloth, edge, { y1, y0, r1, r0, spread = 1.0, folds = 5, k = 1, z = 0 }) {
    const nu = 44, nv = 16, rows = [], pos = [], idx = [], t0 = .014 * k;
    const at = (u, v) => {
      const a = (u - .5) * 2 * (spread + .16 * v), r = r1 + (r0 - r1) * v ** .8 + Math.cos(u * folds * tau) * .022 * k * v;
      return new V(Math.sin(a) * r, y1 + (y0 - y1) * v + Math.cos(u * folds * tau) * .01 * k * v, z - Math.cos(a) * r);
    };
    for (const side of [1, -1]) for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
      const q = at(j / nu, i / nv), n = new V(q.x, 0, q.z - z).normalize();
      pos.push(...q.addScaledVector(n, side * t0 * .5));
    }
    const w = nu + 1, m = w * (nv + 1);
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
      const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
      idx.push(a, b, c, b, d, c, a + m, c + m, b + m, b + m, c + m, d + m);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    mesh(p, geo, cloth);
    const path = [];
    for (let i = 0; i <= 5; i++) path.push(at(0, i / 5));
    for (let j = 1; j <= 24; j++) path.push(at(j / 24, 1));
    for (let i = 4; i >= 0; i--) path.push(at(1, i / 5));
    mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(path), 90, .0125 * k, 6, false), edge);
  }
  function fox(solar) {
    const p = new T.Group(),
      orange = solar ? 0xa51638 : 0xf06618,
      light = solar ? 0xffbf32 : 0xff8921,
      cream = 0xffefc8,
      coffee = 0x50212a,
      brown = 0x321720,
      teal = solar ? 0x392046 : 0x00988e,
      aqua = solar ? 0xffbd35 : 0x1fd9b2,
      rose = 0xff8a72;
    polish.tag('fur', orange, light, cream, coffee);
    // brush
    const tail = bind(group(p), 'tail'),
      left = bind(group(p), 'armL'),
      right = bind(group(p), 'armR');
    sweep(tail, orange, [
      [0, 0.44, -0.21, 0.04],
      [0.38, 0.34, -0.37, 0.18],
      [0.77, 0.42, -0.35, 0.29],
      [1, 0.68, -0.32, 0.315],
      [1.06, 0.98, -0.31, 0.245],
      [1.06, 1.09, -0.32, 0],
    ]);
    sweep(tail, cream, [
      [0.97, 0.67, -0.32, 0],
      [1.04, 0.87, -0.31, 0.283],
      [1.02, 1.13, -0.3, 0.225],
      [1.02, 1.37, -0.3, 0.098],
      [1.1, 1.52, -0.28, 0],
    ]);
    sweep(tail, cream, [
      [1.12, 0.84, -0.25, 0.038],
      [1.207, 1.04, -0.28, 0.084],
      [1.302, 1.21, -0.32, 0],
    ]);
    sweep(tail, cream, [
      [0.97, 0.99, -0.09, 0.08],
      [1.12, 0.88, -0.072, 0.07],
      [1.2, 0.73, -0.062, 0],
    ]);
    ball(p, orange, 0, 0.585, 0, 0.402, 0.465, 0.341);
    ball(p, cream, 0, 0.562, 0.171, 0.313, 0.38, 0.203);
    for (let s of sides) {
      const q = limb(p, s, 'leg');
      ball(q, orange, 0.21, 0.265, 0, 0.173, 0.224, 0.17, 0.2);
      ball(q, coffee, 0.239, 0.151, 0.043, 0.171, 0.157, 0.221);
      ball(q, coffee, 0.25, 0.129, 0.144, 0.174, 0.13, 0.173);
      for (let k of [-1, 0, 1])
        ball(q, 0x733431, 0.25 + 0.077 * k, 0.117, 0.258 - 0.021 * Math.abs(k), 0.075, 0.073, 0.062);
    }
    ball(left, orange, 0.385, 0.642, 0, 0.156, 0.263, 0.15, 0.48);
    ball(left, coffee, 0.46, 0.505, 0.114, 0.151, 0.178, 0.155, 0.4);
    ball(right, orange, -.385, .642, 0, .156, .263, .15, -.48);
    ball(right, coffee, -.46, .505, .114, .151, .178, .155, -.4);
    // scarf
    sweep(p, teal, [
      [0.18, 0.855, 0, 0.05],
      [0.423, 0.82, -0.06, 0.113, 0.066],
      [0.59, 0.718, -0.081, 0.116, 0.043],
      [0.796, 0.748, -0.142, 0.014, 0.006],
    ]);
    tor(p, teal, 0, 0.882, 0, 0.362, 0.109, true).scale.y = 0.95;
    tor(p, aqua, 0, 0.84, 0, 0.367, 0.09, true).scale.z = 0.55;
    shape(
      p,
      teal,
      [
        [-0.235, 0.835],
        [0.235, 0.835],
        [0.094, 0.589],
        [0.058, 0.53, 0.006, 0.577],
        [-0.235, 0.835],
      ],
      0.058,
      0.023,
      0.409,
      0.88,
    );
    ball(p, gold, 0.05, 0.74, 0.474, 0.105, 0.105, 0.046);
    ball(p, 0x156355, 0.05, 0.74, 0.511, 0.081, 0.081, 0.024);
    star(p, honey, 0.05, 0.74, 0.541, 0.068);
    const h = group(p, 0, 1.413, 0.03);
    h.rotation.z = -0.099;
    bind(h, 'head');
    if (solar) {
      // Sunburst collar with lacquered rays following the shoulders.
      for (const side of sides) {
        const sleeve=side>0?left:right;
        const q=mirror(sleeve,side);
        for(let j=0;j<3;j++){
          forge(q,gold,j===1?light:orange,'plume',.433,.66+j*.084,.16-j*.009,.222,.102,.117,-.42+j*.26);
        }
        tor(q,gold,.453,.501,.111,.157,.023,true).rotation.z=.32;
        const bib=mirror(p,side);
        for(let j=0;j<3;j++) forge(bib,gold,teal,'kite',.077+j*.088,.542+j*.067,.41-j*.025,.065,.172-j*.013,.083,.14+j*.28);
      }
      ball(p,teal,0,.701,.522,.171,.171,.041);
      star(p,honey,0,.7,.562,.182,8);
      ball(p,orange,0,.7,.605,.079,.079,.03);
      ball(p,light,0,.7,.634,.055,.055,.013);
      // A solar disc and layered rays behind the ears, with a ruby diadem.
      tor(h, gold, 0, 0.18, -0.39, 0.69, 0.028);
      tor(h, honey, 0, 0.18, -0.39, 0.63, 0.012);
      for (let j = -5; j <= 5; j++) {
        const ray = group(h, 0, 0.18, -0.39);
        ray.rotation.z = j * pi / 10;
        star(ray, j % 2 ? honey : gold, 0, 0.69, 0, j % 2 ? 0.078 : 0.135).scale.x = 0.55;
      }
      for (const side of sides) {
        const q = mirror(h, side);
        line(q, gold, 0.024, [0, 0.24, 0.502], [0.25, 0.35, 0.416], [0.47, 0.37, 0.14]);
        star(q, honey, 0.49, -0.105, 0.48, 0.063);
        for (let j = 0; j < 2; j++) sweep(mirror(tail, side), j ? light : orange, [
          [0, 0.37, -0.33, 0.08], [0.55, 0.47 + j * 0.2, -0.46, 0.17],
          [0.88, 0.85 + j * 0.26, -0.54, 0.18], [1.01, 1.22 + j * 0.24, -0.55, 0],
        ], 12, 8);
      }
      star(h, honey, 0, 0.278, 0.52, 0.16);
      star(h, ink(0xff3056), 0, 0.278, 0.545, 0.093);
    }
    for (let s of sides) {
      let q = mirror(h, s);
      let ear = group(q, 0.422, 0.279, -0.07);
      ear.rotation.z = -0.27;
      ear.rotation.y = 0.36;
      ear.rotation.x = -0.22;
      bind(ear, s > 0 ? 'earL' : 'earR');
      shape(
        ear,
        orange,
        [
          [-0.252, 0.023],
          [-0.25, 0.254, -0.108, 0.498, 0.031, 0.65],
          [0.076, 0.71, 0.109, 0.65],
          [0.269, 0.23, 0.215, 0.07, 0.154, -0.059],
          [-0.14, -0.086],
        ],
        0.197,
        0.047,
      );
      shape(
        ear,
        coffee,
        [
          [-0.219, 0.085],
          [-0.2, 0.248, -0.062, 0.46, 0.051, 0.596],
          [0.086, 0.64, 0.101, 0.57],
          [0.188, 0.23, 0.16, 0.098, 0.121, 0.03],
        ],
        0.04,
        0.021,
        0.131,
      );
      shape(
        ear,
        rose,
        [
          [-0.16, 0.09],
          [-0.1, 0.25, 0.049, 0.46],
          [0.073, 0.49, 0.08, 0.44],
          [0.136, 0.26, 0.103, 0.1, 0.081, 0.065],
        ],
        0.028,
        0.016,
        0.167,
      );
      ball(ear, cream, -0.05, 0.145, 0.199, 0.09, 0.166, 0.042, -0.65);
      for (let piece of ear.children.slice(0, 3)) {
        let v = piece.geometry.attributes.position;
        for (let a = 0; a < v.count; a++) {
          let y = v.getY(a),
            x = v.getX(a),
            z = v.getZ(a) + piece.position.z;
          v.setZ(a, z * (1.09 - 0.51 * y) + 0.85 * x * x - 0.17 * y * y - piece.position.z);
        }
        piece.geometry.computeVertexNormals();
      }
    }
    ball(h, orange, 0, 0, 0, 0.703, 0.579, 0.532);
    enchanted.kit.tint(ball(h, cream, 0, -0.206, 0.078, 0.635, 0.357, 0.481), (v) => enchanted.kit.mix(cream, 0xff9a86, .75 * Math.exp(-(((Math.abs(v.x) - .43) / .11) ** 2 + ((v.y + .19) / .062) ** 2)) * (v.z > 0 ? 1 : 0)));
    for (let s of sides) {
      let q = mirror(h, s);
      sweep(q, cream, [
        [0.23, -0.241, 0.268, 0.11, 0.15],
        [0.455, -0.236, 0.226, 0.197, 0.226],
        [0.68, -0.182, 0.142, 0.112, 0.11],
        [0.855, -0.085, 0.074, 0],
      ]);
      sweep(q, cream, [
        [0.411, -0.28, 0.16, 0.16],
        [0.579, -0.342, 0.102, 0.098],
        [0.75, -0.346, 0.019, 0],
      ]);
      sweep(q, orange, [
        [0.498, -0.014, 0.041, 0.201],
        [0.67, -0.025, 0.021, 0.115],
        [0.812, 0.032, -0.016, 0],
      ]);
      { const b = ball(q, 0xffa183, 0.448, -0.199, 0.462, 0.085, 0.048, 0.027, 0.19); b.rotation.y = 0.36; if (solar) b.removeFromParent(); }
      const e = group(q, 0.281, -0.022, 0.486);
      e.rotation.y = 0.32;
      bind(e, s > 0 ? 'eyeL' : 'eyeR');
      ball(e, brown, 0, .006, -.004, 0.138, 0.172, 0.056);
      polish.eye(e, s, [0x8a2c0c, 0xf28a1e, 0xffe27a, 0x2a0d10], .127, .158, { z: .0, depth: .078, fill: .985 });
      sweep(e, brown, [[-.126, .065, .028, .006], [-.03, .158, .038, .017], [.085, .148, .036, .019], [.165, .134, .006, .002]], 18, 8);
      sweep(q, cream, [
        [0.159, 0.194, 0.493, 0],
        [0.236, 0.24 + (s > 0 ? 0.025 : 0), 0.46, 0.039, 0.021],
        [0.338, 0.218, 0.407, 0],
      ]);
    }
    ball(h, cream, 0, -0.198, 0.48, 0.211, 0.145, 0.111);
    { const n = mesh(h, new T.SphereGeometry(1, 26, 18), material(0x2a141c, 0, .28), 0, -0.140, 0.588), q = n.geometry.attributes.position;
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = Math.exp(-(((Math.abs(x) - .42) / .16) ** 2 + ((y + .28) / .20) ** 2)) * (z > 0 ? 1 : 0); q.setXYZ(i, x * (.088 + .012 * y), y * .058 - .008 * Math.exp(-((x / .25) ** 2)) * (y < 0 ? 1 : 0), z * .044 * (1 - .55 * k)); } n.geometry.computeVertexNormals();
      ball(h, 0xffd9d0, -.020, -.106, .619, .026, .009, .006); }
    if (solar) {
      ball(h, 0x682130, 0, -0.254, 0.574, 0.08, 0.078, 0.016);
      ball(h, 0xff8282, 0, -0.279, 0.584, 0.054, 0.044, 0.01);
      for (let s of sides)
        line(h, brown, 0.012, [0, -0.187, 0.594], [0.057 * s, -0.225, 0.592], [0.113 * s, -0.2, 0.581]);
    } else {
      shape(h, 0x591628, [
        [-.102, -.215], [0, -.25, .102, -.215], [.076, -.399, -.076, -.399, -.102, -.215],
      ], .11, .008, .538, .69);
      ball(h, 0xff8282, 0, -.305, .599, .059, .029, .012);
    }
    sweep(h, orange, [
      [-0.2, 0.47, 0.096, 0.066],
      [-0.068, 0.531, 0.104, 0.118],
      [0.175, 0.654, 0.115, 0],
    ]);
    sweep(h, light, [
      [-0.087, 0.485, 0.182, 0.05],
      [0.082, 0.534, 0.183, 0.072],
      [0.26, 0.586, 0.152, 0],
    ]);
    return p;
  }
  const forge = require('./forge').smith(T,mesh);
  function samurai() {
    let p = new T.Group();
    const navy = material(0x1f2854, 0.31, 0.32),
      black = material(0x101329, 0.25, 0.42),
      blue = material(0x384b83, 0.33, 0.34),
      red = material(0xc41630, 0.15, 0.35),
      silk = 0xff3541;
    const plates = (par, m, x, y, z, w, h, slope = 0, warp = 0.6) => {
      const q = group(par, x, y, z);
      q.rotation.z = slope;
      shape(
        q,
        m,
        [
          [-w * 0.89, h],
          [w * 0.89, h],
          [w, 0],
          [0, -h * 0.28, -w, 0],
        ],
        0.052,
        0.014,
        0,
        warp,
      );
      return q;
    };
    for (let s of sides) {
      const q = limb(p, s, 'leg');
      ball(q, black, 0.244, 0.328, 0, 0.164, 0.23, 0.17, 0.49);
      ball(q, navy, 0.281, 0.174, 0.062, 0.164, 0.158, 0.208);
      ball(q, black, 0.304, 0.098, 0.125, 0.185, 0.097, 0.24);
      ball(q, blue, 0.318, 0.135, 0.235, 0.163, 0.095, 0.14);
      forge(q,gold,blue,'shield',.29,.197,.388,.138,.152,.145);
    }
    ball(p, black, 0, 0.68, 0, 0.421, 0.434, 0.328);
    const back = group(p, 0, 0, 0);
    back.rotation.y = pi;
    for (let i = 0; i < 3; i++) plates(back, navy, 0, 0.592 + i * 0.108, 0.321, 0.303 + i * 0.021, 0.12, 0, 1.13);
    star(back, gold, 0, 0.735, 0.373, 0.097);
    for (let s of sides) plates(back, navy, s * 0.18, 0.266, 0.26, 0.185, 0.209, s * 0.18, 0.37);
    ball(back, gold, 0, 0.56, 0.351, 0.079, 0.061, 0.036);
    for (let i = 0; i < 3; i++) {
      let a = plates(p, i === 2 ? blue : navy, 0, 0.582 + i * 0.109, 0.325, 0.298 + i * 0.031, 0.12, 0, 1.26);
      line(a, i === 2 ? honey : gold, 0.012, [-0.284, 0.036, -0.06], [0, 0.008, 0.046], [0.284, 0.036, -0.06]);
    }
    tor(p, red, 0, 0.553, 0, 0.36, 0.065, true).scale.y = 0.91;
    plates(p, black, 0, 0.508, 0.363, 0.16, 0.097, 0, 1);
    ball(p, gold, 0, 0.551, 0.403, 0.099, 0.099, 0.032);
    ball(p, red, 0, 0.551, 0.435, 0.067, 0.067, 0.021);
    forge(p,gold,red,'disc',0,.77,.425,.145,.145,.082);
    star(p,gold,0,.772,.44,.098);
    for (let s of sides) {
      let q = mirror(p, s);
      for (let i = 0; i < 3; i++) {
        let a = plates(
          q,
          i === 0 ? blue : navy,
          0.227 - i * 0.013,
          0.274 + 0.076 * i,
          0.303,
          0.191 - 0.012 * i,
          0.074,
          0.227,
          0.6,
        );
        for (let k of [-1, 1]) ball(a, i === 0 ? gold : red, k * 0.115, 0.03, 0.028, 0.016);
      }
      q = limb(p, s, 'arm');
      ball(q, black, 0.446, 0.715, 0, 0.16, 0.222, 0.172, 0.54);
      for (let i = 0; i < 3; i++) {
        let a = plates(q, i === 2 ? red : navy, 0.516 - i * 0.037, 0.669 + i * 0.086, 0.149, 0.19, 0.112, 0.125, 0.61);
        line(a, gold, 0.011, [-0.18, 0.01, 0.018], [0, -0.008, 0.038], [0.18, 0.01, 0.018]);
        for (let k of [-1, 1]) ball(a, honey, k * 0.119, 0.061, 0.027, 0.019);
      }
      // Overlapping sode with paired silk cords and a lacquered cap.
      for (let j=0; j<3; j++) {
        const x=.551-j*.025, y=.692+j*.093, z=.231+j*.036;
        forge(q,gold,j===2?red:navy,'lame',x,y,z,.225,.088,.085,.055);
        for (const side of sides) {
          ball(q,honey,x+.13*side,y,z-.004,.018);
          if (j<2) line(q,red,.012,[x+.13*side,y,z],[x+.13*side-.012,y+.05,z+.027],[x+.13*side-.025,y+.093,z+.04]);
        }
      }
      ball(q, navy, 0.548, 0.543, 0.173, 0.148, 0.16, 0.147);
      ball(q, black, 0.558, 0.524, 0.298, 0.132, 0.122, 0.125);
      for (let i = 0; i < 3; i++) ball(q, blue, 0.497 + i * 0.057, 0.517, 0.395, 0.034, 0.059, 0.029);
    }
    const sash = bind(group(p), 'tail'),
      right = bind(group(p), 'armR');
    sweep(sash, red, [
      [0.02, 0.95, -0.31, 0.047],
      [0.433, 1, -0.398, 0.108, 0.049],
      [0.86, 0.764, -0.372, 0.134, 0.04],
      [1.119, 0.737, -0.25, 0.097, 0.033],
      [1.33, 0.866, -0.213, 0],
    ]);
    sweep(sash, silk, [
      [0.24, 0.943, -0.32, 0.059],
      [0.645, 0.783, -0.361, 0.078, 0.041],
      [0.967, 0.523, -0.338, 0.064, 0.03],
      [1.201, 0.505, -0.308, 0],
    ]);
    tor(p, red, 0, 0.954, 0, 0.391, 0.112, true);
    tor(p, silk, 0, 0.928, 0, 0.433, 0.068, true).scale.z = 0.64;
    const h = group(p, 0, 1.456, 0.039);
    bind(h, 'head');
    ball(h, black, 0, 0.023, 0, 0.651, 0.588, 0.514);
    // helmet lamellae
    for (let i = 0; i < 3; i++) {
      let y = -0.464 + 0.147 * i,
        w = 0.787 - i * 0.056;
      ball(h, navy, 0, y, -0.224, w, 0.134, 0.483);
      let band = tor(h, i ? red : gold, 0, y - 0.02, -0.224, w, 0.016, true);
      band.scale.y = 0.483 / w;
      for (let a of [-0.59, -0.24, 0.24, 0.59])
        ball(h, gold, Math.sin(a) * w, y + 0.032, -0.224 - Math.cos(a) * 0.475, 0.022);
      for (let s of sides) {
        let q = mirror(h, s);
        let a = plates(q, i == 2 ? blue : navy, w - 0.154, y, 0.197, 0.172, 0.174, 0.174, 0.5);
        line(a, i === 0 ? gold : 0xab1534, 0.016, [-0.155, 0.007, 0.029], [0, -0.008, 0.042], [0.164, 0.009, 0.024]);
        for (let j of [-1, 1]) ball(a, gold, j * 0.079, 0.065, 0.03, 0.018);
      }
    }
    ball(h, 0x0d0b20, 0, -0.068, 0.239, 0.542, 0.435, 0.323);
    for (let s of sides) {
      const q = mirror(h, s);
      // Soft amber visor with a level brow and rounded ends.
      const lens = group(q, 0.226, -0.105, 0.54);
      lens.rotation.y = 0.36;
      ball(lens, 0xe87a16, 0, 0, 0, 0.139, 0.079, 0.037, 0.065);
      ball(lens, ink(0xffec8f), 0, 0, 0.022, 0.119, 0.067, 0.031, 0.065);
      line(q, navy, 0.021, [0.08, 0.008, 0.575], [0.224, 0.03, 0.538], [0.404, 0.025, 0.433]);
      shape(
        q,
        blue,
        [
          [0, -0.489],
          [0, -0.211],
          [0.155, -0.263],
          [0.48, -0.158],
          [0.429, -0.381],
          [0.231, -0.494],
        ],
        0.057,
        0.018,
        0.54,
        0.89,
      );
      for (let i = 0; i < 3; i++)
        line(
          q,
          black,
          0.016,
          [0.073, -0.303 - i * 0.06, 0.578],
          [0.284 - i * 0.029, -0.252 - i * 0.063, 0.515 + i * 0.01],
        );
      line(q, gold, 0.015, [0, -0.211, 0.588], [0.139, -0.249, 0.57], [0.442, -0.161, 0.405]);
    }
    ball(h, navy, 0, 0.158, -0.013, 0.727, 0.565, 0.601);
    for (let i = -7; i <= 7; i++) {
      let a = (i * tau) / 15;
      const path = Array.from({ length: 13 }, (_, k) => {
        let t = (k / 12) * 1.575;
        return [0.727 * Math.sin(a) * Math.sin(t), 0.16 + 0.56 * Math.cos(t), -0.013 + 0.6 * Math.cos(a) * Math.sin(t)];
      });
      line(h, i === 0 ? gold : blue, 0.019, ...path);
    }
    ball(h, black, 0, 0.129, 0.081, 0.799, 0.093, 0.63);
    tor(h, gold, 0, 0.129, 0.081, 0.779, 0.025, true).scale.y = 0.804;
    ball(h, red, 0, 0.135, 0.076, 0.76, 0.059, 0.624);
    ball(h, navy, 0, 0.164, 0.068, 0.781, 0.053, 0.645);
    ball(h, gold, 0, 0.707, 0, 0.173, 0.052, 0.158);
    ball(h, black, 0, 0.765, 0, 0.102, 0.054, 0.1);
    // crescent crest
    for (let s of sides) {
      const q = mirror(h, s);
      shape(
        q,
        gold,
        [
          [-0.019, 0.159],
          [0.308, 0.147, 0.656, 0.337, 0.819, 0.843],
          [0.622, 0.605, 0.367, 0.403, 0, 0.397],
        ],
        0.093,
        0.018,
        0.656,
        0.35,
      );
      shape(
        q,
        honey,
        [
          [0, 0.161],
          [0.333, 0.165, 0.657, 0.377, 0.803, 0.803],
          [0.568, 0.417, 0.338, 0.293, 0, 0.278],
        ],
        0.009,
        0.002,
        0.724,
        0.35,
      );
    }
    ball(h, gold, 0, 0.316, 0.708, 0.205, 0.205, 0.07);
    ball(h, red, 0, 0.316, 0.758, 0.16, 0.16, 0.049);
    star(h, honey, 0, 0.316, 0.815, 0.108);
    // katana
    let k = group(right, -0.59, 0.541, 0.354);
    k.rotation.z = 0.405;
    bind(k, 'handSocketR');
    line(k, black, 0.05, [0, -0.359, 0], [0, 0.19, 0]);
    for (let j = -4; j <= 1; j++) ball(k, gold, 0, j * 0.065, 0.046, 0.021, 0.029, 0.01);
    ball(k, gold, 0, -0.353, 0, 0.061, 0.049, 0.061);
    ball(k, gold, 0, 0.187, 0, 0.151, 0.035, 0.136);
    ball(k, red, 0, 0.214, 0, 0.096, 0.036, 0.081);
    shape(
      k,
      material(0x9ce8ff, 0.39, 0.26),
      [
        [-0.052, 0.22],
        [-0.047, 1.042, 0.069, 1.523],
        [0.144, 1.649],
        [0.064, 1.012, 0.056, 0.22],
      ],
      0.028,
      0.009,
    );
    shape(
      k,
      ink(0xf0ffff),
      [
        [-0.053, 0.23],
        [-0.051, 1.043, 0.068, 1.525],
        [0.144, 1.649],
        [0.003, 1.078, -0.01, 0.23],
      ],
      0.006,
      0.002,
      0.026,
    );
    ball(right, black, -0.56, 0.527, 0.388, 0.127, 0.114, 0.101);
    for (let i = 0; i < 3; i++)
      ball(right, blue, -0.621 + 0.023 * i, 0.57 - 0.047 * i, 0.466, 0.072, 0.027, 0.026, 0.41);
    // Longer greaves and spaced cuirass plates. Keep the helmet, hands
    // and blade rigid, lifting them to the new neck and shoulder pivots.
    for (const child of p.children) {
      const joint = child.userData.joint;
      if (joint === 'head' || joint === 'tail') child.position.y += .27;
      else if (joint === 'armL' || joint === 'armR') child.position.y += .22;
      else {
        child.scale.y *= 1.3;
        child.position.y *= 1.3;
      }
    }
    // Gold binding at the greaves and the red enamel belt seal.
    for (const child of p.children.filter(o => o.userData.joint?.startsWith('leg'))) {
      line(child, gold, .012, [.14,.16,.265], [.28,.17,.36], [.43,.16,.285]);
      ball(child, red, .276,.228,.289,.044,.036,.014);
    }
    star(p, honey, 0, .716, .46, .045);
    return p;
  }

  // Flatten each rigid part in its bone's coordinate system. Mirrored faces need
  // reversed winding. Weld shared bevel vertices while preserving hard normals.
  function bake(builder, rig, root, scale, local = false) {
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);
    const objects = new Map(),
      materials = new Map();
    const pivots = [];
    // A joint's global home position is the sum of rest translations along its chain.
    function locate(i, origin) {
      const node = builder.nodes[i];
      const pos = origin.clone().add(new V(...(node.translation || [])));
      pivots[i] = pos;
      for (const child of node.children || []) locate(child, pos);
    }
    if (!local) locate(rig.root, new V());
    root.traverse((o) => {
      const joint = o.userData.joint;
      if (!local && joint && rig[joint] === undefined) {
        const pos = o.getWorldPosition(new V());
        rig[joint] = builder.addNode({
          parent: rig.head,
          name: joint,
          translation: pos.clone().sub(pivots[rig.head]).toArray(),
        });
        pivots[rig[joint]] = pos;
      }
      if (!o.isMesh) return;
      let parent = o;
      while (parent && !parent.userData.joint) parent = parent.parent;
      const node = rig[parent?.userData.joint || 'torso'];
      if (node === undefined) throw Error('Unknown joint');
      if (local) pivots[node] ??= new V();
      const m = o.material,
        color = '#' + m.color.getHexString();
      const paint = o.geometry.attributes.color;
      const key = [color, m.metalness, m.roughness, ...(m.opacity < 1 ? [m.opacity] : []), ...(paint ? ['paint'] : []), ...(m.userData.texture ? [m.uuid] : [])].join(':');
      if (!materials.has(key))
        materials.set(
          key,
          builder.addMaterial({
            name: 'Finish_' + m.color.getHexString(),
            color: m.isMeshBasicMaterial ? '#000000' : color,
            emissive: m.isMeshBasicMaterial ? color : m.emissive.getHex() ? '#' + m.emissive.getHexString() : null,
            metallic: m.metalness,
            roughness: m.roughness,
            ...(m.opacity < 1 && { alpha: m.opacity }),
            ...(m.userData.texture && { baseColorTexture: builder.addTexture(m.userData.texture(), 'pattern') }),
            ...(m.userData.bump && { normalTexture: builder.addTexture(m.userData.bump(), 'grain') }),
          }),
        );
      if (!objects.has(node)) objects.set(node, new Map());
      const batches = objects.get(node);
      if (!batches.has(key))
        batches.set(key, { material: materials.get(key), mesh: { positions: [], normals: [], indices: [], ...(paint && { colors: [] }), ...(m.userData.texture && { uvs: [] }) } });
      const mesh = batches.get(key).mesh;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      const { position, normal } = geo.attributes,
        flip = o.matrixWorld.determinant() < 0;
      const remap = [],
        seen = new Map();
      for (let j = 0; j < position.count; j++) {
        const pos = new V().fromBufferAttribute(position, j).sub(pivots[node]);
        const n = new V().fromBufferAttribute(normal, j).normalize();
        const tone = paint ? [paint.getX(j), paint.getY(j), paint.getZ(j)] : [];
        const spot = mesh.uvs ? [geo.attributes.uv.getX(j), geo.attributes.uv.getY(j)] : [];
        const hash = [...pos, ...n, ...tone, ...spot].map((v) => Math.round(v * 1e6)).join();
        if (!seen.has(hash)) {
          seen.set(hash, mesh.positions.length / 3);
          mesh.positions.push(...pos);
          mesh.normals.push(...n);
          if (paint) mesh.colors.push(...tone);
          mesh.uvs?.push(...spot);
        }
        remap.push(seen.get(hash));
      }
      const idx = geo.index ? Array.from(geo.index.array, (j) => remap[j]) : remap;
      for (let j = 0; j < idx.length; j += 3) {
        const a = idx[j],
          b = idx[j + 1],
          c = idx[j + 2];
        if (a !== b && b !== c && c !== a) mesh.indices.push(a, flip ? c : b, flip ? b : c);
      }
    });
    for (const [i, batches] of objects)
      builder.nodes[i].mesh = builder.addMesh(builder.nodes[i].name + 'Art', [...batches.values()]);
  }
  function build(id) {
    const warrior = id === 'samurai';
    const name = warrior ? 'Samurai' : 'Fox';
    const builder = new GlbBuilder('Avatar_' + name);
    const rig = createChibiRig(builder, {
      hipsY: warrior ? .26 : 0.2,
      torsoY: 0,
      headY: warrior ? .35 : 0.275,
      armPosL: [0.17, warrior ? .23 : 0.18, 0],
      armPosR: [-0.17, warrior ? .23 : 0.18, 0],
      legPosL: [0.103, 0, 0],
      legPosR: [-0.103, 0, 0],
      tailPos: warrior ? [0, .35, -0.155] : [0, 0.02, -0.105],
      accessoryY: warrior ? 0.391 : 0.29,
      handSocketOffset: warrior ? [0.125, -0.1095, 0.177] : [0.06, -0.128, 0.057],
    });
    rig.friend = !warrior;
    bake(builder, rig, warrior ? samurai() : using(() => fox(id === 'sunfox')), 0.5);
    addStandardAnimations(builder, rig, { hasTail: true, tailWagAmp: warrior ? 0.1 : 0.2 });
    return { builder, meta: { id, name, tier: warrior ? 'legendary' : 'free', height: warrior ? 1.30 : 1.21 } };
  }
  const friend = require('./friends')({T, group, ball, shape, sweep, line, mirror, tor, star, bind, limb, gold, honey, spark, sides, material});
  function buildFriend(id) {
    const name = id[0].toUpperCase() + id.slice(1);
    const builder = new GlbBuilder('Avatar_' + name);
    const rig = createChibiRig(builder, {
      hipsY:.20, torsoY:0, headY:.305, accessoryY:.327,
      armPosL:[.17,.199,0], armPosR:[-.17,.199,0],
      legPosL:[.108,0,0], legPosR:[-.108,0,0],
      tailPos:[0,.02,-.11], handSocketOffset:[.066,-.174,.0365],
    });
    rig.customFit = rig.friend = true;
    bake(builder, rig, friend(id), .5);
    addStandardAnimations(builder, rig, {hasTail:true, tailWagAmp:.18});
    return {builder, meta:{id, name, tier:'free', height:1.16}};
  }
  const enchanted = require('./enchanted')({ T, forge, group, mesh, ball, sweep, line, mirror, tor, star,
    bind, limb, material, ink, gold, honey, spark, sides, pi });
  const plain = { ball, sweep };
  const polish = require('../polish')(T, { mesh, group, ball, sweep, material }, enchanted.kit), { shade } = enchanted.kit;
  const T2 = require('../textures');
  T2.paintedIris = (iris, light) => { const c = enchanted.kit.hex, m = (a, b, t) => enchanted.kit.mix(a, b, t).getHex(), L = c(light).getHex(), D = c(iris).getHex(); return enchanted.kit.eyePaint([m(D, L, .06), m(D, L, .78), m(L, 0xffffff, .42), m(D, 0x08040f, .72)], .985, true, [.68, .50]); };
  const using = (fn) => { ball = polish.ball; sweep = polish.sweep; const p = fn(); ({ ball, sweep } = plain); polish.drape(p); shade(p, 1, true); return p; };
  const originals = require('./immortals')({ T, forge, group, mesh, ball: (...a) => ball(...a), shape, sweep: (...a) => sweep(...a), line, mirror, tor, star,
    bind, limb, material, ink, gold, honey, spark, sides, pi, locks, cape, polish });
  function buildImmortal(id, name) {
    const builder = new GlbBuilder('Avatar_' + id);
    const rig = createChibiRig(builder, {
      hipsY: .235, torsoY: 0, headY: .335, accessoryY: .363,
      armPosL: [.184,.211,0], armPosR: [-.184,.211,0],
      tailPos: [0,.59,-.225], handSocketOffset: [.057,-.193,.039],
    });
    rig.customFit = true;
    bake(builder, rig, id === 'lotus' || id === 'oni' ? using(originals[id]) : originals[id](), .5);
    addStandardAnimations(builder, rig, { hasTail:id === 'chronarch', hasWings:id === 'lotus' || id === 'spadeking',
      wingFlapAmp:.22, hover:id === 'chronarch' });
    return { builder, meta: { id, name, tier:'immortal', height:1.32 } };
  }
  function buildEnchanted(id, name, tier) {
    const sea = id === 'mermaid', hover = sea || id === 'fairy', builder = new GlbBuilder('Avatar_' + id);
    builder.compact = true;
    const rig = createChibiRig(builder, {
      hipsY: .31, torsoY: 0, headY: .37, accessoryY: .363,
      armPosL: [.1075,.285,0], armPosR: [-.1075,.285,0], legPosL: [.0425,0,0], legPosR: [-.0425,0,0],
      tailPos: [0,.04,0], wingPosL: [.03,.23,-.13], wingPosR: [-.03,.23,-.13], handSocketOffset: [.085,-.265,.035], hover,
    });
    rig.customFit = rig.longHair = true;
    // Petals, waves and notes turn about the feet; the witch's stars follow her hat.
    if (id !== 'fairy') rig.swirl = builder.addNode({ name: 'Swirl', parent: id === 'witch' ? rig.head : rig.root });
    rig.burst = id === 'popstar';
    bake(builder, rig, enchanted[id](), .5);
    if (id !== 'fairy' && id !== 'popstar') rig.grin = rig.MouthOpen;
    addStandardAnimations(builder, rig, { hasTail: sea, tailWagAmp: .16, hover, hasWings: id === 'fairy' || id === 'moongoddess', wingFlapAmp: id === 'moongoddess' ? .09 : .26 });
    if (rig.burst) builder.nodes[rig.swirl].scale = [.001, .001, .001];
    // Closed smiles fold the open mouth away; open smiles rest partly open so speech still shows.
    builder.nodes[rig.MouthOpen].scale = rig.grin != null ? [.001, .001, .001] : [.94, .76, 1];
    return { builder, meta: { id, name, tier, height: 1.32 } };
  }
  function decorate(builder, id) {
    if (Object.hasOwn(originals, id) || Object.hasOwn(enchanted, id)) return;
    if (id === 'fox' || id === 'sunfox' || id === 'samurai') return;
    const root = new T.Group();
    const rig = Object.fromEntries(builder.nodes.map((n, i) => [n.name, i]));
    // Find the sculpted surface in front of, or behind, a point in a joint's own space.
    const solids = {};
    function skin(joint) {
      if (solids[joint]) return solids[joint];
      const holder = new T.Group();
      for (const i of builder.nodes[rig[joint]].children || []) {
        const n = builder.nodes[i];
        if (n.mesh == null || !/Mesh$/.test(n.name)) continue;
        for (const q of builder.raw.get(n.mesh)) {
          if (/Eye|Gold|Beard|Star/.test(builder.materials[q.material].name)) continue;
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.Float32BufferAttribute(q.mesh.positions, 3));
          geo.setIndex(Array.from(q.mesh.indices));
          const o = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide }));
          o.position.set(...(n.translation || [0, 0, 0]));
          holder.add(o);
        }
      }
      holder.updateMatrixWorld(true);
      return solids[joint] = holder;
    }
    const caster = new T.Raycaster();
    function hit(joint, x, y, dir = 1) {
      const from = new V(x, y, dir * 2);
      caster.set(from, new V(0, 0, -dir));
      const h = caster.intersectObject(skin(joint), true)[0];
      if (!h) return null;
      const n = h.face.normal.clone();
      if (n.z * dir < 0) n.negate();
      return { p: h.point, n };
    }
    const joint = q => { while (!q.userData.joint) q = q.parent; return q; };
    // x and y are measured in the space of q; the ornament is seated on the sculpt below it.
    function seat(q, x, y, lift = .004, dir = 1) {
      const j = joint(q), o = new V();
      for (let a = q; a !== j; a = a.parent) { o.multiply(a.scale).add(a.position); x *= a.scale.x; }
      const h = hit(j.userData.joint, x + o.x * 0, y + o.y, dir);
      if (!h) return null;
      const g = new T.Group();
      j.add(g);
      g.position.copy(h.p).addScaledVector(h.n, lift);
      g.quaternion.setFromUnitVectors(new V(0, 0, 1), h.n);
      return g;
    }
    const pin = (q, m, x, y, r, n) => { const g = seat(q, x, y); if (g) star(g, m, 0, 0, 0, r, n); return g; };
    function trace(q, m, r, pts, dir = 1, lift = r * .5) {
      const j = joint(q), path = [], curve = new T.CatmullRomCurve3(pts.map(a => new V(a[0], a[1], 0)));
      for (let i = 0; i <= pts.length * 5; i++) {
        const a = curve.getPoint(i / (pts.length * 5)), g = seat(q, a.x, a.y, lift, dir);
        if (g) path.push(g.position.clone());
      }
      if (path.length > 2) return mesh(j, new T.TubeGeometry(new T.CatmullRomCurve3(path), path.length * 2, r, 7, false), m);
    }
    // Straight, crisp segments for lightning.
    function zig(q, m, r, ...pts) {
      for (let i = 1; i < pts.length; i++) {
        const a = new V(...pts[i - 1]), b = new V(...pts[i]), k = i / (pts.length - 1);
        const o = mesh(q, new T.CylinderGeometry(r * (1.12 - k), r * (1.12 - k + 1 / (pts.length - 1)), a.distanceTo(b), 6), m);
        o.position.copy(a).add(b).multiplyScalar(.5);
        o.quaternion.setFromUnitVectors(new V(0, 1, 0), b.clone().sub(a).normalize());
        ball(q, m, ...pts[i - 1], r * (1.12 - k + 1 / (pts.length - 1)));
      }
    }
    const glow = (color, e) => { const m = material(color, .05, .34); m.emissive.set(e); return m; };
    require('./details')({ forge, group, mirror, ball, star, line, tor, sweep, ink, bind, gold, honey, pin, trace, zig, locks, cape, material, glow, seat }, id, root);
    bake(builder, rig, root, 1, true);
  }
  const dress = (b, id) => { ball = polish.ball; sweep = polish.sweep; polish.tag('hair', 0xf4f8ff, 0xcfe0f6, 0xe49219, 0xe48a16, 0xf6a62a, 0xa8180e, 0xd93a10, 0xf4f6fc, 0xe3e8f6, 0xff6b0e, 0xc61e23); decorate(b, id); ({ ball, sweep } = plain); };
  return { dress, finish: polish.finish, decorate, buildEnchanted, buildFriend, buildImmortal, buildSunFox: () => build('sunfox'), buildFox: () => build('fox'), buildSamurai: () => build('samurai') };
};
