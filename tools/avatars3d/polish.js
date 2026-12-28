// Richer finishes for existing characters: same shapes, but blended colour, strands, painted eyes and noses.
'use strict';
module.exports = (T, base, kit) => {
  const V = T.Vector3, tau = Math.PI * 2, { tint, mix, hex, ease, tress, eyePaint } = kit, { mesh, group } = base;
  const { paintTexture } = require('./textures');
  const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const cell = (u, v, nu, nv, k) => { const x = u * nu, y = v * nv, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, w = (a, n) => ((a % n) + n) % n, s = (t) => t * t * (3 - 2 * t);
    const a = h2(w(i, nu) + k, w(j, nv)), b = h2(w(i + 1, nu) + k, w(j, nv)), c = h2(w(i, nu) + k, w(j + 1, nv)), d = h2(w(i + 1, nu) + k, w(j + 1, nv)); return (a + (b - a) * s(f)) * (1 - s(g)) + (c + (d - c) * s(f)) * s(g); };
  // Short soft fur: overlapping strokes that run down the body.
  const pile = (u, v) => { const w = u + .012 * Math.sin(v * tau * 3); return .30 * cell(w, v, 90, 10, 3) + .70 * cell(w, v, 150, 22, 9); };
  const furMap = () => paintTexture(256, 256, (u, v) => { const c = 255 * (.945 + .06 * ease(.25, .75, pile(u, v))); return [c, c, c, 255]; });
  const furBump = () => paintTexture(256, 256, (u, v) => { const d = (pile(u + 1 / 256, v) - pile(u - 1 / 256, v)) * .75, e = (pile(u, v + 1 / 256) - pile(u, v - 1 / 256)) * .12, k = 1 / Math.hypot(d, e, 1); return [127.5 - 127.5 * d * k, 127.5 - 127.5 * e * k, 127.5 + 127.5 * k, 255]; });
  const fur = base.material(0xffffff, 0, .78); fur.userData.texture = furMap; fur.userData.bump = furBump;
  const whites = new Map(), tags = new Map();
  const tag = (kind, ...colours) => colours.forEach((c) => tags.set(c.isMaterial ? c.uuid : c, kind));
  const look = (m) => {
    const mat = m.isMaterial ? m : base.material(m), kind = tags.get(m.isMaterial ? m.uuid : m) ?? (m.isMaterial ? tags.get(m.color.getHex()) : null);
    if (mat.isMeshBasicMaterial || mat.opacity < 1 || mat.userData.texture || [0xff8e89, 0xff7295].includes(mat.color.getHex())) return null;
    const key = [mat.metalness, mat.roughness, mat.emissive.getHex()].join();
    if (!whites.has(key)) { const w = mat.clone(); w.color.set(0xffffff); whites.set(key, w); }
    return { kind, c: mat.color, finish: kind === 'hair' ? tress : kind === 'fur' ? fur : whites.get(key), metal: mat.metalness > .5 };
  };
  const lit = (c, t, metal, k = metal ? .05 : .13) => { const q = c.clone(), hsl = {}; q.getHSL(hsl); if (hsl.l < .30) { k = Math.min(.62, k + (.30 - hsl.l) * 1.9); q.setHSL(hsl.h, hsl.s, hsl.l * (1 + (.30 - hsl.l) * 1.6)); q.getHSL(hsl); } return q.setHSL((hsl.h + (t - .5) * (metal ? 0 : .022) + 1) % 1, hsl.s, Math.min(.97, hsl.l * (1 - k + 2 * k * t))); };
  function ball(p, m, ...a) {
    const l = look(m); if (!l) return base.ball(p, m, ...a);
    const o = base.ball(p, l.finish, ...a), P = o.geometry.attributes.position, col = new Float32Array(P.count * 3);
    o.geometry = o.geometry.clone();
    for (let i = 0; i < P.count; i++) { const c = lit(l.c, .5 + .5 * P.getY(i), l.metal); col.set([c.r, c.g, c.b], i * 3); }
    o.geometry.setAttribute('color', new T.BufferAttribute(col, 3)); return o;
  }
  // As sweep(), with a texture seam, a root-to-tip blend and optional strand grooves.
  function sweep(p, m, pts, segments = pts.length * 4, n = 12) {
    const l = look(m); if (!l) return base.sweep(p, m, pts, segments, n);
    const hair = l.kind === 'hair', seed = pts[0][0] * 7 + pts[1][2] * 5; if (hair) { n = 14; segments = Math.max(segments, 12); }
    const curve = new T.CatmullRomCurve3(pts.map((a) => new V(a[0], a[1], a[2]))), radius = new T.CatmullRomCurve3(pts.map((a) => new V(a[3], a[4] ?? a[3], 0)));
    const pos = [], uv = [], col = [], idx = []; let side = new V(0, 0, 1);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, o = curve.getPoint(t), axis = curve.getTangent(t), r = radius.getPoint(t);
      if (Math.abs(side.dot(axis)) > .999) side.set(1, 0, 0);
      const nor = side.clone().cross(axis).normalize(); side = axis.clone().cross(nor).normalize();
      for (let j = 0; j <= n; j++) {
        const a = j / n * tau, groove = hair ? .5 + .5 * Math.cos(a * 5 + seed + Math.sin(t * 4)) : 0, g = 1 - .10 * groove * Math.sin(Math.min(1, t * 1.2) * Math.PI);
        const q = o.clone().addScaledVector(nor, Math.max(1e-4, r.x) * Math.cos(a) * g).addScaledVector(side, Math.max(1e-4, r.y) * Math.sin(a) * g);
        const c = lit(l.c, hair ? .20 + .9 * t : l.kind === 'fur' ? .28 + .5 * t : .10 + .95 * t, l.metal, l.metal ? .05 : hair || l.kind ? .13 : .24), pale = Math.min(l.c.r, l.c.g, l.c.b); c.multiply(new T.Color(1 - (.16 + .10 * pale) * groove, 1 - (.16 - .04 * pale) * groove, 1 - (.16 - .15 * pale) * groove)); if (hair && pale > .4) c.lerp(new T.Color(1, 1, 1), .35 * (1 - groove));
        pos.push(q.x, q.y, q.z); uv.push(j / n, t * (l.kind === 'fur' ? .8 : 1.6)); col.push(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b));
        if (i && j) { const b = i * (n + 1) + j, d = b - n - 1; idx.push(d - 1, d, b - 1, d, b, b - 1); }
      }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const G = geo.attributes.normal; for (let i = 0; i <= segments; i++) { const a = i * (n + 1), b = a + n, v = new V(G.getX(a) + G.getX(b), G.getY(a) + G.getY(b), G.getZ(a) + G.getZ(b)).normalize(); G.setXYZ(a, v.x, v.y, v.z); G.setXYZ(b, v.x, v.y, v.z); }
    return mesh(p, geo, l.finish);
  }
  // A domed, painted eye in the eye joint's own space. `s` keeps both catchlights on the same side.
  const eyes = new Map();
  function eye(e, s, iris, w, h, { z = .02, depth = .062, fill = .97, mirrored = true } = {}) {
    const key = iris.join() + fill; if (!eyes.has(key)) { const m = base.material(0xffffff, 0, .18); m.userData.flat = true; m.userData.texture = eyePaint(iris, fill); m.emissive.set(0x242024); eyes.set(key, m); }
    const pos = [], uv = [], idx = [], n = 32, R = 7;
    for (let i = 0; i <= R; i++) for (let j = 0; j <= n; j++) { const a = j / n * tau, k = i / R, x = Math.cos(a) * k, y = Math.sin(a) * k; pos.push(x * w, y * h, z + depth * Math.sqrt(Math.max(0, 1 - k * k * .98))); uv.push(.5 + (mirrored ? s : 1) * x * .485, .5 - y * .485); if (i && j) { const b = i * (n + 1) + j, d = b - n - 1; idx.push(d - 1, b - 1, b, d - 1, b, d); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return mesh(e, geo, eyes.get(key));
  }
  // A head ellipsoid whose grid gathers round a small sculpted nose, with painted cheeks.
  function face(p, colour, [cx, cy, cz], [rx, ry, rz], { nose: ny, tip = .040, w = .032, up = .036, down = .023, bridge = .008, blush = 0xff8fa0, cheek = [.38, -.17, .13, .075], rosy = .6, warm = blush } = {}) {
    const nu = 60, nv = 40, geo = new T.SphereGeometry(1, nu, nv), P = geo.attributes.position, W = nu + 1, v0 = .5 - Math.asin((ny - cy) / ry) / Math.PI, bell = (d, r) => Math.exp(-((d / r) ** 2)), l = look(colour), col = new Float32Array(P.count * 3);
    const skin = l.finish.clone(); skin.roughness = Math.max(.6, skin.roughness);
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
      let a = j / nu - .25; if (a > .5) a -= 1; const phi = tau * (.25 + a * .30 + .70 * 4 * a ** 3), d = i / nv - v0, sd = d < 0 ? v0 : 1 - v0, th = Math.PI * (v0 + d * .38 + .62 * d ** 3 / sd ** 2);
      const x = -Math.cos(phi) * Math.sin(th) * rx, y = Math.cos(th) * ry, z = Math.sin(phi) * Math.sin(th) * rz, dy = y + cy - ny, front = ease(.2, .5, z / rz), k = i * W + j;
      const rise = front * (tip * bell(x, w) * bell(dy, dy > 0 ? up : down) + bridge * bell(x, .03) * ease(-.01, .03, dy) * ease(.16, .02, dy) + tip * .14 * bell(Math.abs(x) - w * 1.1, .018) * bell(dy + .012, .018));
      P.setXYZ(k, x, y, z + rise);
      const c = lit(l.c, .5 + .45 * y / ry, false), spot = front * bell(Math.abs(x) - cheek[0], cheek[2]) * bell(y - cheek[1], cheek[3]);
      c.lerp(hex(blush), rosy * spot).lerp(hex(warm), .30 * front * bell(x, w * 1.4) * bell(dy, .034)).lerp(hex(warm).multiplyScalar(.62), .34 * front * bell(x, w) * bell(dy + down * 1.15, .015)).lerp(hex(0xffffff), .45 * front * bell(x, .014) * bell(dy - .014, .014));
      col.set([c.r, c.g, c.b], k * 3);
    }
    geo.computeVertexNormals(); geo.setAttribute('color', new T.BufferAttribute(col, 3)); const G = geo.attributes.normal; for (let v = 0; v <= nv; v++) { const a = v * W, b = a + nu, m = new V(G.getX(a) + G.getX(b), G.getY(a) + G.getY(b), G.getZ(a) + G.getZ(b)).normalize(); G.setXYZ(a, m.x, m.y, m.z); G.setXYZ(b, m.x, m.y, m.z); }
    return mesh(p, geo, skin, cx, cy, cz);
  }
  // Finishing pass for characters made with GlbBuilder: painted eyes, soft blush, fur and strand grain, baked shadows.
  const { makeHairTexture } = require('./textures');
  // Twill: fine diagonal ribs crossed by a soft uneven thread.
  const weave = () => paintTexture(256, 256, (u, v) => { const f = (a, b) => Math.sin((a * 44 + b * 44) * tau) * .5 + .5 * cell(a, b, 48, 48, 5) + .25 * Math.sin((a * 88 - b * 44) * tau), e = 1 / 256, d = (f(u + e, v) - f(u - e, v)) * .30, g = (f(u, v + e) - f(u, v - e)) * .30, k = 1 / Math.hypot(d, g, 1); return [127.5 - 127.5 * d * k, 127.5 - 127.5 * g * k, 127.5 + 127.5 * k, 255]; });
  // Pieces cut from flat shapes get the same top-to-bottom light as the round ones.
  function drape(root) {
    root.updateMatrixWorld(true); const nm = new T.Matrix3(), n = new V();
    root.traverse((o) => {
      if (!o.isMesh || o.geometry.attributes.color) return; const l = look(o.material); if (!l) return;
      const g = o.geometry = o.geometry.clone(), N = g.attributes.normal, col = new Float32Array(N.count * 3); nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < N.count; i++) { n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); const c = lit(l.c, .55 + .45 * n.y, l.metal); col.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute('color', new T.BufferAttribute(col, 3)); o.material = l.finish === tress || l.finish === fur ? o.material : l.finish;
    });
  }
  function finish(b, id) {
    const pos = [], maps = {}, items = [], extra = [];
    const walk = (i, o) => { const n = b.nodes[i], p = new V(...(n.translation || [0, 0, 0])).add(o); pos[i] = { p, s: n.scale || [1, 1, 1], r: n.rotation }; (n.children || []).forEach((c) => walk(c, p)); };
    b.rootNodes.forEach((i) => walk(i, new V()));
    const grain = (kind) => maps[kind] ??= b.addTexture(kind === 'fur' ? furBump() : kind === 'cloth' ? weave() : makeHairTexture(true), kind + '_grain');
    const retouched = new Set();
    b.nodes.forEach((n, i) => {
      if (n.mesh == null) return;
      const { p, r } = pos[i], q = r && new T.Quaternion(...r);
      for (const prim of b.raw.get(n.mesh)) {
        const g = prim.mesh, m = b.materials[prim.material]; if (!g || !g.positions.length) continue;
        const name = m.name || '', pbr = m.pbrMetallicRoughness || {}, N = g.positions.length / 3;
        if (/Blush(?!LED)|Finish_ff8e89|Finish_ff7295/.test(name)) { softBlush(g); if (!retouched.has(prim.material)) { retouched.add(prim.material); m.alphaMode = 'BLEND'; pbr.roughnessFactor = .9; pbr.baseColorFactor = [...hex(0xff6f86).toArray(), 1]; delete m.emissiveFactor; } continue; }
        if (!retouched.has(prim.material)) {
          retouched.add(prim.material);
          if (g.uvs && !m.normalTexture) {
            if (/Fur$|WolfWhite|TigerWhite|FurTrim|Cream|TTigerTail/.test(name)) m.normalTexture = { index: grain('fur') };
            else if (/Mane|Plume$|Flame$|Beard/.test(name) && !/Soul/.test(name)) m.normalTexture = { index: grain('hair') };
          }
          if (/Gold/.test(name) && pbr.metallicFactor > .3) pbr.roughnessFactor = Math.min(pbr.roughnessFactor ?? .3, .27);
        }
        if (m.sheen === undefined && !m.emissiveFactor && !pbr.baseColorTexture) { const c = pbr.baseColorFactor, L = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; Object.defineProperty(m, 'sheen', { value: L < .06 && !/Void|Nose|Lid|Mouth|Nostril/.test(name), configurable: true }); if (m.sheen) pbr.baseColorFactor = [c[0] * 2.3 + .006, c[1] * 2.3 + .008, c[2] * 2.3 + .016, c[3]]; }
        const glow = m.emissiveFactor && Math.max(...m.emissiveFactor) > .3 || /Eye|Glow|LED|Visor/.test(name);
        if (glow || m.alphaMode === 'BLEND') continue;
        const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), v = new V();
        for (let k = 0; k < N; k++) { v.fromArray(g.positions, k * 3); if (q) v.applyQuaternion(q); v.add(p); P.set([v.x * 2, v.y * 2, v.z * 2], k * 3); v.fromArray(g.normals, k * 3); if (q) v.applyQuaternion(q); Q.set([v.x, v.y, v.z], k * 3); }
        items.push({ g, N, P, Q, dark: m.sheen, blinks: name === 'Lid', metal: (pbr.metallicFactor || 0) > .5, idx: g.indices, sum: new Float32Array(N), all: new Float32Array(N) });
      }
    });
    lids(b);
    kit.occlude(items);
    for (const { g, N, Q, sum, all, metal, dark } of items) {
      const c = g.colors ||= new Array(N * 3).fill(1);
      for (let k = 0; k < N; k++) { const o = all[k] ? sum[k] / all[k] : .4, s = (1 - ease(.02, .80, o)) * (metal ? .7 : 1), dim = (1 - .54 * s) * (dark ? .26 + .74 * ease(-.75, 1, Q[k * 3 + 1]) : metal ? 1 : .945 + .055 * Q[k * 3 + 1]);
        // Shadows stay warm and rich rather than grey.
        [1, .90, .95].forEach((t, j) => { c[k * 3 + j] = Math.max(0, Math.min(1, c[k * 3 + j] * dim * (1 - (1 - t) * s))); }); }
    }
    b.compact = true; b.flush();
  }
  // Find a flattened dome's centre, facing and size from its vertices.
  function dome(g, s) {
    const ks = [], c = new V(); for (let k = 0; k < g.positions.length / 3; k++) if (g.positions[k * 3] * s > 0) { ks.push(k); c.add(new V().fromArray(g.positions, k * 3)); }
    if (!ks.length) return null; c.divideScalar(ks.length);
    const d = ks.map((k) => new V().fromArray(g.positions, k * 3).sub(c)); let best = 9, n;
    for (let i = 0; i < 900; i++) { const z = (i + .5) / 900, r = Math.sqrt(1 - z * z), a = i * 2.39996, w = new V(Math.cos(a) * r, Math.sin(a) * r, z); let e = 0; for (const q of d) e = Math.max(e, Math.abs(q.dot(w))); if (e < best) { best = e; n = w; } }
    const out = new V(s, 0, 0).addScaledVector(n, -s * n.x).normalize(), up = n.clone().cross(out).multiplyScalar(s).normalize(), size = (w) => Math.max(...d.map((q) => Math.abs(q.dot(w))));
    return { ks, d, c, n, out, up, w: size(out), h: size(up), t: best };
  }
  // Slightly larger eyes under a tapered upper lid, in the same mesh so they blink together.
  function lids(b) {
    let dark; const seen = new Set();
    b.nodes.forEach((node) => {
      if (node.mesh == null || seen.has(node.mesh)) return; seen.add(node.mesh);
      const prims = b.raw.get(node.mesh), eyes = prims.find((q) => q.mesh && /(Jewel|Alien|Ghost|Wizard)Eye$/.test(b.materials[q.material].name || '')); if (!eyes) return;
      const g = eyes.mesh, out = { positions: [], normals: [], indices: [], colors: [] };
      for (const s of [1, -1]) {
        const e = dome(g, s); if (!e) continue; const K = 1.10;
        e.ks.forEach((k, i) => e.d[i].multiplyScalar(K).add(e.c).toArray(g.positions, k * 3));
        const W = e.w * K, H = e.h * K, D = e.t * K, at = (a, k, lift) => e.c.clone().addScaledVector(e.out, Math.cos(a) * W * k).addScaledVector(e.up, Math.sin(a) * H * k).addScaledVector(e.n, D * Math.sqrt(Math.max(0, 1 - Math.min(1, k * k))) + lift);
        const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = Math.PI * (.93 - .83 * t); pts.push([...at(a, .97, D * .12), W * (.018 + .135 * Math.sin(Math.min(1, t * 1.15) * Math.PI * .70) ** 1.2), W * .07]); }
        pts.push([...at(.16, 1.24, -D * .25), W * .012, W * .012]);
        const o = base.sweep(new T.Group(), 0x000000, pts, 26, 8), P = o.geometry.attributes.position, G = o.geometry.attributes.normal, off = out.positions.length / 3;
        for (let k = 0; k < P.count; k++) { out.positions.push(P.getX(k), P.getY(k), P.getZ(k)); out.normals.push(G.getX(k), G.getY(k), G.getZ(k)); out.colors.push(1, 1, 1); }
        const I = o.geometry.index.array; for (let k = 0; k < I.length; k++) out.indices.push(I[k] + off);
      }
      dark ??= b.addMaterial({ name: 'Lid', color: '#1d1226', roughness: .5 }); prims.push({ mesh: out, material: dark });
    });
  }
  // Fade each cheek disc out towards its rim.
  function softBlush(g) {
    const o = { positions: [], normals: [], colors: [], alphas: [], indices: [] }, map = {}, near = (k) => Math.abs(g.positions[k * 3]) < .034;
    const put = (p, n, a) => { o.positions.push(...p); o.normals.push(...n); o.colors.push(1, 1, 1); o.alphas.push(a); return o.alphas.length - 1; };
    // Anything on the centre line is a tongue or lip, so it stays solid.
    for (let i = 0; i < g.indices.length; i += 3) { const t = [0, 1, 2].map((k) => g.indices[i + k]); if (t.every(near)) o.indices.push(...t.map((k) => map[k] ??= put(g.positions.slice(k * 3, k * 3 + 3), g.normals.slice(k * 3, k * 3 + 3), 1))); }
    const sides = { positions: [] }; for (let k = 0; k < g.positions.length / 3; k++) if (!near(k)) sides.positions.push(...g.positions.slice(k * 3, k * 3 + 3));
    for (const s of [1, -1]) {
      const e = dome(sides, s); if (!e) continue; const R = 7, M = 28, W = e.w * 1.5, H = e.h * 1.5, at = [];
      for (let r = 0; r <= R; r++) for (let m = 0; m < M; m++) { const q = r / R, a = m / M * tau, x = Math.cos(a) * q * W, y = Math.sin(a) * q * H; at.push(put(e.c.clone().addScaledVector(e.out, x).addScaledVector(e.up, y).addScaledVector(e.n, e.t * .75 - (x * x + y * y) / .56).toArray(), e.n.clone().addScaledVector(e.out, x / .28).addScaledVector(e.up, y / .28).normalize().toArray(), .66 * (1 - q * q) ** 1.5)); }
      const flip = e.out.clone().cross(e.up).dot(e.n) < 0;
      for (let r = 0; r < R; r++) for (let m = 0; m < M; m++) { const a = at[r * M + m], b = at[r * M + (m + 1) % M], c = at[(r + 1) * M + m], d = at[(r + 1) * M + (m + 1) % M]; o.indices.push(...(flip ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); }
    }
    delete g.uvs; delete g.tangents; Object.assign(g, o);
  }
  return { ball, sweep, eye, face, tag, fur, finish, drape };
};
