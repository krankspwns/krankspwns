// Offline canvas artwork for Crown Clash. Run node tools/card-damage/build.js to regenerate.
const nzHash = (x, y, sd) => { let h = (x * 374761393 + y * 668265263 + sd * 1274126177) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const nzV = (x, y, sd) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return nzHash(xi, yi, sd) * (1 - u) * (1 - v) + nzHash(xi + 1, yi, sd) * u * (1 - v) + nzHash(xi, yi + 1, sd) * (1 - u) * v + nzHash(xi + 1, yi + 1, sd) * u * v; };
const nzF = (x, y, sd, o = 4) => { let a = 0.5, f = 1, t = 0; for (let i = 0; i < o; i++) { t += a * nzV(x * f, y * f, sd + i); f *= 2; a *= 0.5; } return t / 0.9375; };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function paintDamage(kind) {
  const big = kind === 'frozen', CW = big ? 300 : 200, CH = big ? 400 : 290, mk = () => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return c; };
  const extra = [], mask = mk(), ov = mk(), gl = mk(), rt = mk(), mg = mask.getContext('2d'), og = ov.getContext('2d'), gg = gl.getContext('2d'), rg = rt.getContext('2d');
  mg.fillStyle = '#000'; mg.fillRect(0, 0, CW, CH);
  const rnd = (() => { let sd = 7 + kind.length * 13; return () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; })();
  // per-pixel pass: fn(x, y, edgeDist) -> [maskAlpha 0-1, [r,g,b,a] shade, [r,g,b,a] glow]
  const pix = (fn) => {
    const mi = mg.getImageData(0, 0, CW, CH), oi = og.getImageData(0, 0, CW, CH), gi = gg.getImageData(0, 0, CW, CH);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const d = Math.min(x, CW - 1 - x, y, CH - 1 - y), r = fn(x, y, d), i = (y * CW + x) * 4;
      mi.data[i + 3] = Math.round(clamp01(r[0]) * 255);
      if (r[1]) { oi.data[i] = r[1][0]; oi.data[i + 1] = r[1][1]; oi.data[i + 2] = r[1][2]; oi.data[i + 3] = Math.round(clamp01(r[1][3]) * 255); }
      if (r[2]) { gi.data[i] = r[2][0]; gi.data[i + 1] = r[2][1]; gi.data[i + 2] = r[2][2]; gi.data[i + 3] = Math.round(clamp01(r[2][3]) * 255); }
    }
    mg.putImageData(mi, 0, 0); og.putImageData(oi, 0, 0); gg.putImageData(gi, 0, 0);
  };
  const burnAround = (cx, cy, R, wob, chr, sd, power = 1) => (x, y, d) => {   // a ragged burn: consumed inside, glowing rim, charred margin
    const rad = Math.hypot(x - cx, y - cy); if (rad > R * 1.9 + chr + 8) return [1, null, null];
    const ang = Math.atan2(y - cy, x - cx), n = nzF(Math.cos(ang) * 2.4 + 5, Math.sin(ang) * 2.4 + 5, sd) * 1.4 + nzF(x / 22, y / 22, sd + 9) * 0.9;
    const q = (R * (0.65 + 0.55 * n * wob) - rad) * power;   // > 0 inside the burn
    const consumed = q > 6, rim = Math.exp(-Math.pow((q - 3) / 3.2, 2)), char = clamp01((q + chr) / (chr + 4)), speck = nzF(x / 3, y / 3, sd + 20) > 0.66 ? 0.18 : 0;
    return [consumed ? 0 : 1, q > -chr ? [8 + 20 * (1 - char), 5 + 10 * (1 - char), 3, clamp01(char * 0.93 + speck * (q > -chr ? 1 : 0))] : null, rim > 0.04 ? [255, 120 + 110 * rim, 30 + 50 * rim, rim * 0.95] : null];
  };
  const crackTree = (g, cg, x, y, ang, len, w, depth) => {
    for (let i = 0; i < 6 && depth > 0; i++) {
      ang += (rnd() - 0.5) * 0.9; const step = len * (0.12 + rnd() * 0.1), nx = x + Math.cos(ang) * step, ny = y + Math.sin(ang) * step;
      if (g) { g.strokeStyle = 'rgba(8,4,2,.95)'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); }
      if (cg) { cg.strokeStyle = 'rgba(255,130,40,.9)'; cg.lineWidth = Math.max(0.8, w * 0.5); cg.lineCap = 'round'; cg.beginPath(); cg.moveTo(x, y); cg.lineTo(nx, ny); cg.stroke(); cg.strokeStyle = 'rgba(255,230,150,.9)'; cg.lineWidth = Math.max(0.5, w * 0.2); cg.beginPath(); cg.moveTo(x, y); cg.lineTo(nx, ny); cg.stroke(); }
      if (rnd() < 0.42) crackTree(g, cg, nx, ny, ang + (rnd() < 0.5 ? 0.8 : -0.8), len * 0.6, w * 0.65, depth - 1);
      x = nx; y = ny; w *= 0.86; if (x < -10 || x > CW + 10 || y < -10 || y > CH + 10) break;
    }
  };
  if (kind === 'burnt') {
    pix((x, y, d) => {
      const n = nzF(x / 34, y / 34, 3) * 1.1 + nzF(x / 11, y / 11, 8) * 0.35, safe = 1 - 0.9 * Math.max(Math.exp(-(Math.pow(x - 34, 2) + Math.pow(y - 40, 2)) / 3600), Math.exp(-(Math.pow(x - 166, 2) + Math.pow(y - 250, 2)) / 3600)), reach = (4 + 34 * n + 62 * Math.pow(y / CH, 2.6) * (0.4 + n)) * safe, q = reach - d;   // the rank corners are kept clear so the number can still be read
      const consumed = q > 24, rim = Math.exp(-Math.pow((q - 21) / 3.4, 2)), char = clamp01((q + 22) / 26), speck = nzF(x / 2.5, y / 2.5, 40) > 0.7 ? 0.2 : 0;
      return [consumed ? 0 : 1, q > -22 ? [10 + 22 * (1 - char), 6 + 10 * (1 - char), 4, clamp01(char * 0.94 + speck)] : null, rim > 0.04 ? [255, 110 + 120 * rim, 24 + 60 * rim, rim] : null];
    });
  } else if (kind === 'crater') {
    const cx = 122, cy = 118;
    og.save(); og.translate(cx, cy); og.rotate(Math.atan2(-40 - cy, 230 - cx)); const tl = 260, tr = og.createLinearGradient(0, 0, tl, 0); tr.addColorStop(0, 'rgba(14,8,4,.75)'); tr.addColorStop(0.6, 'rgba(14,8,4,.25)'); tr.addColorStop(1, 'rgba(14,8,4,0)'); og.fillStyle = tr; og.beginPath(); og.moveTo(0, -40); og.quadraticCurveTo(tl * 0.5, -22, tl, -6); og.lineTo(tl, 6); og.quadraticCurveTo(tl * 0.5, 22, 0, 40); og.closePath(); og.filter = 'blur(6px)'; og.fill(); og.filter = 'none'; og.restore();
    gg.save(); gg.translate(cx, cy); gg.rotate(Math.atan2(-40 - cy, 230 - cx)); const gt = gg.createLinearGradient(0, 0, 170, 0); gt.addColorStop(0, 'rgba(255,150,50,.55)'); gt.addColorStop(1, 'rgba(255,150,50,0)'); gg.fillStyle = gt; gg.filter = 'blur(5px)'; gg.fillRect(0, -9, 170, 18); gg.filter = 'none'; gg.restore();
    pix(burnAround(cx, cy, 40, 0.5, 26, 11));
    for (let i = 0; i < 7; i++) { const a = rnd() * 6.283; crackTree(og, gg, cx + Math.cos(a) * 46, cy + Math.sin(a) * 46, a, 70, 2.2, 2); }
  } else if (kind === 'hole') {
    pix(burnAround(104, 150, 66, 1, 36, 17));
    og.save(); og.globalCompositeOperation = 'source-over'; for (let i = 0; i < 14; i++) { const a = rnd() * 6.283, r0 = 70 + rnd() * 14, r1 = r0 + 20 + rnd() * 36; og.strokeStyle = 'rgba(15,8,4,.55)'; og.lineWidth = 1.2 + rnd() * 1.6; og.beginPath(); og.moveTo(104 + Math.cos(a) * r0, 150 + Math.sin(a) * r0); og.lineTo(104 + Math.cos(a + (rnd() - 0.5) * 0.3) * r1, 150 + Math.sin(a + (rnd() - 0.5) * 0.3) * r1); og.stroke(); } og.restore();
  } else if (kind === 'vapor') {
    pix((x, y) => {
      const cx = Math.floor(x / 3), cy = Math.floor(y / 3), r = Math.hypot(x - 100, y - 148), ang = Math.atan2(y - 148, x - 100), edgeN = nzF(Math.cos(ang) * 2.2 + 6, Math.sin(ang) * 2.2 + 6, 5), R = 50 + 30 * edgeN, f = R - r, jit = (nzHash(cx, cy, 8) - 0.5) * 22;
      const gone = f + jit > 12, band = Math.exp(-Math.pow((f + jit - 8) / 6, 2)), halo = clamp01(1 - r / 120), hex = (Math.abs(((x * 0.866 + y * 0.5) % 20) - 10) < 0.6 || Math.abs(((x * 0.866 - y * 0.5) % 20) - 10) < 0.6 || Math.abs((y % 20) - 10) < 0.6) && r < 110 ? 0.28 : 0;
      return [gone ? 0 : f + jit > 2 ? (nzHash(cx, cy, 3) > 0.5 ? 1 : 0.3) : 1, [10, 40 + 30 * halo, 30 + 20 * halo, clamp01(halo * halo * 0.5 + (f + jit > -10 ? 0.35 : 0) + hex * 0.5)], band > 0.05 ? [150 + 105 * band, 255, 200 + 55 * band, band * 0.95] : null];
    });
    for (let i = 0; i < 46; i++) { const x = 100 + (rnd() - 0.5) * 120, y = 148 - rnd() * 190, l = 5 + rnd() * 16; const gr = gg.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, 'rgba(190,255,225,0)'); gr.addColorStop(1, 'rgba(190,255,225,' + (0.4 + rnd() * 0.5) + ')'); gg.strokeStyle = gr; gg.lineWidth = 1 + rnd() * 1.6; gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x, y + l); gg.stroke(); }
  } else if (kind === 'cracked') {
    pix((x, y) => {
      const dx = x - 100, dy = y - 150, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), n = nzF(Math.cos(ang) * 2 + 4, Math.sin(ang) * 2 + 4, 21), rad = 24 + 12 * n, q = rad - r;
      const halo = clamp01(1 - r / 96), rim = Math.exp(-Math.pow((q - 1) / 3, 2)), ring = Math.abs(((r - 36) % 22) - 11) < 1.1 && r > 36 && r < 92 ? 0.16 : 0, pit = nzF(x / 4, y / 4, 31) > 0.76 && r < 110 ? 0.45 : 0;
      return [q > 5 ? 0 : 1, [40 + 60 * halo, 14 + 20 * halo, 6, clamp01(halo * halo * 0.62 + ring + pit * 0.6 + (q > -16 ? 0.5 * clamp01((q + 16) / 16) : 0))], rim > 0.04 ? [255, 120 + 120 * rim, 30 + 60 * rim, rim] : null];
    });
    for (let k = 0; k < 8; k++) { const a0 = k / 8 * 6.283 + rnd() * 0.4; crackTree(og, gg, 100 + Math.cos(a0) * 30, 150 + Math.sin(a0) * 30, a0, 150, 4.4, 3); }
  } else if (kind === 'claws') {
    const gashes = [[[52, 46], [72, 146], [86, 252]], [[98, 30], [116, 142], [130, 262]], [[144, 52], [156, 132], [164, 214]]];
    for (const [a0, a1, a2] of gashes) {
      const pts = []; for (let i = 0; i <= 28; i++) { const t = i / 28, u = 1 - t, x = u * u * a0[0] + 2 * u * t * a1[0] + t * t * a2[0], y = u * u * a0[1] + 2 * u * t * a1[1] + t * t * a2[1]; pts.push({ x, y, w: 0.8 + 3.4 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.02)), 0.7) }); }
      pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; q.nx = -dy / l; q.ny = dx / l; });
      const edge = (side, k) => pts.map((q) => [q.x + q.nx * side * (q.w * k), q.y + q.ny * side * (q.w * k)]);
      const poly = (g, L, R) => { g.beginPath(); L.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); };
      og.fillStyle = 'rgba(25,5,8,.3)'; poly(og, edge(1, 1.9), edge(-1, 1.9)); og.fill();   // the shadow the tear throws
      og.fillStyle = 'rgba(28,6,10,.6)'; poly(og, edge(1, 1.2), edge(-1, 1.2)); og.fill();
      mg.globalCompositeOperation = 'destination-out'; poly(mg, edge(1, 1), edge(-1, 1)); mg.fill(); mg.globalCompositeOperation = 'source-over';
      const lip = og.createLinearGradient(0, 0, CW, 0); lip.addColorStop(0, 'rgba(255,253,248,.95)'); lip.addColorStop(1, 'rgba(235,226,214,.95)');   // a curled lip of paper on one side
      og.fillStyle = lip; poly(og, edge(1, 1.05), pts.map((q) => [q.x + q.nx * (q.w * 1.05 + 2.6 + q.w * 0.3), q.y + q.ny * (q.w * 1.05 + 2.6 + q.w * 0.3)])); og.fill();
      og.strokeStyle = 'rgba(70,40,30,.5)'; og.lineWidth = 0.9; og.beginPath(); edge(1, 1.05).forEach((q, i) => (i ? og.lineTo(q[0], q[1]) : og.moveTo(q[0], q[1]))); og.stroke();
      og.fillStyle = 'rgba(30,8,10,.32)'; poly(og, edge(-1, 1), pts.map((q) => [q.x - q.nx * (q.w + 3), q.y - q.ny * (q.w + 3)])); og.fill();
      for (let i = 0; i < 46; i++) { const q = pts[Math.floor(rnd() * pts.length)], sd = rnd() < 0.5 ? -1 : 1, l = 2 + rnd() * 6; og.strokeStyle = 'rgba(255,250,242,.85)'; og.lineWidth = 0.8; og.beginPath(); og.moveTo(q.x + q.nx * sd * q.w, q.y + q.ny * sd * q.w); og.lineTo(q.x + q.nx * sd * (q.w + l) + (rnd() - 0.5) * 3, q.y + q.ny * sd * (q.w + l) + (rnd() - 0.5) * 5); og.stroke(); }
      for (let k = 0; k < 5; k++) { const off = (rnd() < 0.5 ? -1 : 1) * (14 + rnd() * 18), i0 = Math.floor(rnd() * 14), i1 = i0 + 4 + Math.floor(rnd() * 8); og.strokeStyle = 'rgba(255,255,255,.38)'; og.lineWidth = 1; og.beginPath(); for (let i = i0; i <= Math.min(i1, pts.length - 1); i++) { const q = pts[i]; og.lineTo(q.x + q.nx * off, q.y + q.ny * off); } og.stroke(); }
    }
    const feather = (x, y, ang, len) => {
      og.save(); og.translate(x, y); og.rotate(ang); og.shadowColor = 'rgba(0,0,0,.35)'; og.shadowBlur = 4; og.shadowOffsetY = 2;
      const gr = og.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, '#fbf7ee'); gr.addColorStop(0.55, '#d9c7a6'); gr.addColorStop(1, '#6b4a2a'); og.fillStyle = gr;
      og.beginPath(); og.moveTo(0, 0); og.bezierCurveTo(len * 0.25, -len * 0.2, len * 0.75, -len * 0.2, len, 0); og.bezierCurveTo(len * 0.75, len * 0.2, len * 0.25, len * 0.2, 0, 0); og.fill(); og.shadowBlur = 0; og.shadowOffsetY = 0;
      og.strokeStyle = 'rgba(70,45,25,.6)'; og.lineWidth = 0.8; for (let i = 1; i < 14; i++) { const t = i / 14, bx = len * t, hy = len * 0.18 * Math.sin(Math.PI * t); og.beginPath(); og.moveTo(bx, 0); og.lineTo(bx + len * 0.08, -hy); og.moveTo(bx, 0); og.lineTo(bx + len * 0.08, hy); og.stroke(); }
      og.strokeStyle = '#8a6a44'; og.lineWidth = 1.6; og.beginPath(); og.moveTo(-len * 0.12, 0); og.lineTo(len, 0); og.stroke(); og.restore();
    };
    feather(150, 236, -0.55, 74); feather(40, 66, 2.45, 60);
  } else if (kind === 'zap') {
    // what a strike really leaves on paper: a hole blown through with charred, ragged edges, a smoky soot bloom with
    // flecks of carbon, and a few soft scorched channels where the current crawled across the surface
    const ex = 110, ey = 134;
    const chan = [];
    const crawl = (x, y, ang, len, w, depth) => {
      const n = Math.max(3, Math.round(len / 6));
      for (let i = 0; i < n; i++) { ang += (rnd() - 0.5) * 0.8; const nx = x + Math.cos(ang) * len / n, ny = y + Math.sin(ang) * len / n; chan.push([x, y, nx, ny, w]); x = nx; y = ny; w *= 0.9; if (depth > 0 && rnd() < 0.28) crawl(x, y, ang + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.5), len * 0.4, w * 0.75, depth - 1); }
    };
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + rnd() * 0.9; crawl(ex + Math.cos(a) * 20, ey + Math.sin(a) * 20, a, 50 + rnd() * 45, 4.2, 2); }
    // the channels into their own soft layer first, so the soot can sit over them
    const ch = document.createElement('canvas'); ch.width = CW; ch.height = CH; const cg2 = ch.getContext('2d'); cg2.lineCap = 'round'; cg2.lineJoin = 'round';
    for (const [x0, y0, x1, y1, w] of chan) { cg2.strokeStyle = 'rgba(70,40,18,.35)'; cg2.lineWidth = w * 3.2; cg2.beginPath(); cg2.moveTo(x0, y0); cg2.lineTo(x1, y1); cg2.stroke(); }
    for (const [x0, y0, x1, y1, w] of chan) { cg2.strokeStyle = 'rgba(22,12,6,.8)'; cg2.lineWidth = Math.max(0.6, w * 0.9); cg2.beginPath(); cg2.moveTo(x0, y0); cg2.lineTo(x1, y1); cg2.stroke(); }
    // the hole and its soot, from noise so the char is uneven and grainy
    const hole = burnAround(ex, ey, 22, 1.2, 30, 31);
    pix((x, y, d) => {
      const r = hole(x, y, d), dist = Math.hypot(x - ex, y - ey), n = nzF(x / 9, y / 9, 61), grain = nzF(x / 2.2, y / 2.2, 63);
      const soot = clamp01(1 - dist / (62 + 34 * n)) ** 1.6 * 0.85, fleck = grain > 0.72 && dist < 90 ? (grain - 0.72) * 2.2 : 0;
      const sh = r[1] || [24, 16, 10, clamp01(soot + fleck)];
      return [r[0], [sh[0], sh[1], sh[2], clamp01(Math.max(sh[3], soot + fleck))], r[2] ? [140 + r[2][1] * 0.45, 210 + r[2][1] * 0.18, 255, r[2][3] * 0.78] : null];   // electric blue-white rim
    });
    og.save(); og.filter = 'blur(.7px)'; og.drawImage(ch, 0, 0); og.restore();
    // crackling electric blue-white Lichtenberg arcs along the scorch channels (painted on both og & gg so they read over bright card faces)
    og.save(); og.lineCap = 'round'; og.lineJoin = 'round';
    for (const [x0, y0, x1, y1, w] of chan) {
      og.strokeStyle = 'rgba(55,145,255,.55)'; og.lineWidth = Math.max(1.2, w * 0.72);
      og.beginPath(); og.moveTo(x0, y0); og.lineTo(x1, y1); og.stroke();
      og.strokeStyle = 'rgba(220,245,255,.92)'; og.lineWidth = Math.max(0.55, w * 0.25);
      og.beginPath(); og.moveTo(x0, y0); og.lineTo(x1, y1); og.stroke();
    }
    og.restore();
    gg.save(); gg.lineCap = 'round'; gg.lineJoin = 'round';
    gg.shadowColor = 'rgba(95,180,255,.95)'; gg.shadowBlur = 7;
    for (const [x0, y0, x1, y1, w] of chan) {
      gg.strokeStyle = 'rgba(130,205,255,.78)'; gg.lineWidth = Math.max(1.2, w * 0.7);
      gg.beginPath(); gg.moveTo(x0, y0); gg.lineTo(x1, y1); gg.stroke();
      gg.strokeStyle = 'rgba(240,250,255,.95)'; gg.lineWidth = Math.max(0.6, w * 0.28);
      gg.beginPath(); gg.moveTo(x0, y0); gg.lineTo(x1, y1); gg.stroke();
    }
    gg.restore();
    // keep both rank corners clean
    for (const g2 of [og, gg]) { g2.save(); g2.globalCompositeOperation = 'destination-out'; for (const [cx, cy] of [[22, 34], [CW - 22, CH - 34]]) { const cg = g2.createRadialGradient(cx, cy, 18, cx, cy, 50); cg.addColorStop(0, 'rgba(0,0,0,1)'); cg.addColorStop(1, 'rgba(0,0,0,0)'); g2.fillStyle = cg; g2.fillRect(0, 0, CW, CH); } g2.restore(); }
  } else if (kind === 'frozen') {
    // the card sealed in a block of clear ice: thicker (bluer) toward the edges, a bevelled glassy rim, milky patches, frost
    // feathering in from the sides, fractures from a knock, trapped air bubbles and icicles hanging off the bottom
    const X0 = 50, Y0 = 55, X1 = 250, Y1 = 345, CX = (X0 + X1) / 2, CY = (Y0 + Y1) / 2;
    const blockSd = (x, y) => {   // signed distance to the chunky block (negative inside)
      const pad = 9 + 7 * nzF(x / 26, y / 26, 41, 2), hx = (X1 - X0) / 2 + pad, hy = (Y1 - Y0) / 2 + pad, R = 18;
      const qx = Math.abs(x - CX) - hx + R, qy = Math.abs(y - CY) - hy + R;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R;
    };
    pix((x, y) => {
      const sd = blockSd(x, y); if (sd > 0) return [1, null, null];
      const dd = -sd, edge = clamp01(1 - dd / 46), n = nzF(x / 10, y / 10, 6), fine = nzF(x / 2.6, y / 2.6, 13, 3);
      // the ice body: cool and fairly clear in the middle, deeper blue where it is thick at the sides
      const depth = clamp01((y - Y0) / (Y1 - Y0)) * 0.25;   // a little deeper toward the bottom, for volume
      let r = 178 - 95 * edge - 40 * depth, g = 222 - 55 * edge - 20 * depth, b = 250 - 10 * edge, a = 0.07 + 0.46 * edge * edge + 0.06 * depth;
      const milk = clamp01((nzF(x / 34, y / 34, 23) - 0.56) * 3.2) * 0.12;   // cloudy patches frozen in
      // hoarfrost: feathery white creeping in from the edges, heaviest in the corners
      const corner = clamp01(1 - Math.min(Math.hypot(x - X0, y - Y0), Math.hypot(x - X1, y - Y0), Math.hypot(x - X0, y - Y1), Math.hypot(x - X1, y - Y1)) / 90);
      const frost = clamp01(1 - dd / (4 + 26 * n * n + 58 * corner * corner)) * clamp01(fine * 1.5 - 0.2) * (0.55 + 0.45 * corner);   // patchy along the sides, thick in the corners
      // the bevelled rim: light catches the top-left edge, the bottom-right sits in shade
      const rim = clamp01(1 - dd / 5), lit = clamp01(((CX - x) / 100 + (CY - y) / 145) * 0.8 + 0.4);
      const gloss = Math.exp(-Math.pow(((x - y * 0.55) - 30) / 22, 2)) * 0.2 + Math.exp(-Math.pow(((x - y * 0.55) - 72) / 7, 2)) * 0.14;   // a broad and a sharp streak of reflected light
      const w = clamp01(milk + frost * 0.85 + gloss + rim * lit * 0.9);
      r = r + (255 - r) * w; g = g + (255 - g) * w; b = b + (255 - b) * w;
      a = clamp01(a + milk + frost * 0.7 + gloss + rim * (0.35 + 0.5 * lit));
      if (rim > 0 && lit < 0.35) { r *= 0.7; g *= 0.8; a = Math.max(a, 0.55 * rim); }   // the shaded side of the rim
      return [1, [r, g, b, a], null];
    });
    // fractures from a knock near the top-right corner: a dark seam, a bright edge beside it, and a faint plane of broken ice
    const kx = X1 - 34, ky = Y0 + 48;
    const crack = (x, y, ang, len, dep) => {
      const pts = [[x, y]]; let cx = x, cy = y, a = ang;
      for (let i = 0; i < 6; i++) { a += (rnd() - 0.5) * 0.5; cx += Math.cos(a) * len / 6; cy += Math.sin(a) * len / 6; pts.push([cx, cy]); }
      const line = (col, w, ox = 0, oy = 0) => { og.strokeStyle = col; og.lineWidth = w; og.lineJoin = 'round'; og.lineCap = 'round'; og.beginPath(); pts.forEach((q, i) => (i ? og.lineTo(q[0] + ox, q[1] + oy) : og.moveTo(q[0] + ox, q[1] + oy))); og.stroke(); };
      og.fillStyle = 'rgba(255,255,255,.06)'; og.beginPath(); og.moveTo(x, y); pts.forEach((q) => og.lineTo(q[0], q[1])); og.lineTo(pts[pts.length - 1][0] + Math.cos(ang + 1.3) * len * 0.22, pts[pts.length - 1][1] + Math.sin(ang + 1.3) * len * 0.22); og.closePath(); og.fill();
      line('rgba(40,95,150,.32)', 2.4, 1, 1.2); line('rgba(255,255,255,.35)', 3.2); line('rgba(255,255,255,.92)', 1);
      if (dep > 0) for (let i = 2; i < 6; i += 2) if (rnd() < 0.75) crack(pts[i][0], pts[i][1], a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), len * 0.45, dep - 1);
    };
    for (let i = 0; i < 6; i++) crack(kx, ky, Math.PI * 0.55 + i * 0.32 + (rnd() - 0.5) * 0.2, 70 + rnd() * 90, 1);
    { const cg = og.createRadialGradient(kx, ky, 0, kx, ky, 11); cg.addColorStop(0, 'rgba(255,255,255,.85)'); cg.addColorStop(1, 'rgba(255,255,255,0)'); og.fillStyle = cg; og.beginPath(); og.arc(kx, ky, 11, 0, 6.283); og.fill(); }   // the small white chip where it was struck
    // air bubbles trapped in streams as the water froze
    for (let s = 0; s < 5; s++) {
      let bx = X0 + 20 + rnd() * 160, by = Y1 - 10 - rnd() * 60;
      const n = 5 + Math.floor(rnd() * 7);
      for (let i = 0; i < n; i++) {
        const rr = 0.8 + rnd() * (i < 2 ? 3.6 : 2.2); bx += (rnd() - 0.5) * 8; by -= 6 + rnd() * 14;
        if (blockSd(bx, by) > -6) continue;
        og.fillStyle = 'rgba(255,255,255,.1)'; og.beginPath(); og.arc(bx, by, rr, 0, 6.283); og.fill();
        og.strokeStyle = 'rgba(255,255,255,.6)'; og.lineWidth = 0.8; og.stroke();
        og.fillStyle = 'rgba(255,255,255,.95)'; og.beginPath(); og.arc(bx - rr * 0.35, by - rr * 0.35, Math.max(0.5, rr * 0.28), 0, 6.283); og.fill();
      }
    }
    // icicles hanging off the bottom of the block, each with a drop at the tip
    const yb = (x) => { let y = Y1; while (y < CH - 2 && blockSd(x, y) < 0) y++; return y - 2; };
    for (let i = 0; i < 9; i++) {
      const x = X0 + 6 + (i + 0.5) / 9 * (X1 - X0 - 12) + (rnd() - 0.5) * 10, top = yb(x), len = 12 + rnd() * (i % 3 === 1 ? 34 : 20), w = 5 + rnd() * 5;
      const gr = og.createLinearGradient(x - w, 0, x + w, 0); gr.addColorStop(0, 'rgba(120,180,230,.55)'); gr.addColorStop(0.35, 'rgba(240,250,255,.9)'); gr.addColorStop(0.6, 'rgba(170,215,248,.7)'); gr.addColorStop(1, 'rgba(110,165,220,.6)');
      og.fillStyle = gr; og.beginPath(); og.moveTo(x - w, top - 3); og.quadraticCurveTo(x - w * 0.5, top + len * 0.5, x + (rnd() - 0.5) * 2, top + len); og.quadraticCurveTo(x + w * 0.45, top + len * 0.45, x + w, top - 3); og.closePath(); og.fill();
      og.strokeStyle = 'rgba(255,255,255,.75)'; og.lineWidth = 1; og.beginPath(); og.moveTo(x - w * 0.35, top); og.quadraticCurveTo(x - w * 0.2, top + len * 0.45, x, top + len * 0.85); og.stroke();
      if (rnd() < 0.6) { og.fillStyle = 'rgba(220,240,255,.85)'; og.beginPath(); og.ellipse(x, top + len + 3, 1.8, 2.5, 0, 0, 6.283); og.fill(); }
    }
    // a few cold glints on the surface
    for (let i = 0; i < 6; i++) { const x = X0 + rnd() * (X1 - X0), y = Y0 + rnd() * (Y1 - Y0), r = 3 + rnd() * 6; gg.strokeStyle = 'rgba(255,255,255,.95)'; gg.lineWidth = 1.2; gg.beginPath(); gg.moveTo(x - r, y); gg.lineTo(x + r, y); gg.moveTo(x, y - r); gg.lineTo(x, y + r); gg.stroke(); const sg = gg.createRadialGradient(x, y, 0, x, y, r * 1.6); sg.addColorStop(0, 'rgba(255,255,255,.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = sg; gg.beginPath(); gg.arc(x, y, r * 1.6, 0, 6.283); gg.fill(); }
  } else if (kind === 'crushed') {
    const rectSd = (x, y) => { const qx = Math.abs(x - 100) - 72, qy = Math.abs(y - 150) - 40; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 9; };   // < 0 inside the imprint of the hammer head
    const hgt = (x, y) => {
      const sd = rectSd(x, y), dent = -1.7 * clamp01(-sd / 8) + 0.4 * Math.exp(-Math.pow((sd - 1) / 5, 2)), rivets = [[-56, -26], [56, -26], [-56, 26], [56, 26]].reduce((a, [rx, ry]) => a - 0.55 * Math.exp(-(Math.pow(x - 100 - rx, 2) + Math.pow(y - 150 - ry, 2)) / 14), 0);
      const ridged = 1 - Math.abs(2 * nzF(x / 46, y / 46, 4) - 1), crease = 0.6 * Math.pow(ridged, 6) * clamp01(Math.abs(sd) / 30);
      return dent + rivets + crease * 0.5;
    };
    pix((x, y, d) => {
      const l = (hgt(x + 1.6, y + 1.6) - hgt(x - 1.6, y - 1.6)) * 2.4, sd = rectSd(x, y), n = nzF(x / 7, y / 7, 3), tear = 1.5 + 6 * n, a = clamp01((d - tear) / 1.6), fib = d - tear > 0 && d - tear < 2.4;
      const shade = fib ? [252, 247, 236, 0.92] : l > 0 ? [255, 250, 240, clamp01(l * 0.85)] : [24, 16, 10, clamp01(-l * 0.9 + (sd < 0 ? 0.22 : 0))];
      return [a, shade, null];
    });
    for (const [x0, y0] of [[28, 110], [172, 110], [28, 190], [172, 190]]) { const dir = Math.atan2(y0 - 150, x0 - 100); crackTree(og, null, x0, y0, dir + (rnd() - 0.5) * 0.4, 90, 1.7, 2); }
  } else if (kind === 'smashed') {
    // a paper card that took a hammer blow: a shallow dent the shape of the hammer's face with soft walls and a raised lip,
    // creases running from it to the edges, fine wrinkles, steel scuffs in the dent and a tear where the paper split
    const IX = 100, IY = 138, HX = 60, HY = 36, R = 9;
    const rectSd = (x, y) => { const qx = Math.abs(x - IX) - HX + R, qy = Math.abs(y - IY) - HY + R; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R; };
    const smooth = (e0, e1, v) => { const t = clamp01((v - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
    const creases = [];   // from the corners and sides of the dent out to the card's edge: alternately a fold up (ridge) and a fold down (valley)
    for (const [sx, sy, ex, ey] of [[IX - HX, IY - HY, 4, 30], [IX + HX, IY - HY, 196, 22], [IX - HX, IY + HY, 6, 262], [IX + HX, IY + HY, 194, 270], [IX - 18, IY - HY, 70, 4], [IX + HX, IY + 6, 198, 150], [IX - HX, IY - 4, 2, 128], [IX + 22, IY + HY, 140, 288]]) {
      const mx = (sx + ex) / 2 + (rnd() - 0.5) * 26, my = (sy + ey) / 2 + (rnd() - 0.5) * 26; creases.push({ pts: [[sx, sy], [mx, my], [ex, ey]], s: creases.length % 2 ? 1 : -1, w: 0.8 + rnd() * 0.7 });
    }
    const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp01(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)); return [Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t), t]; };
    const hgt = (x, y) => {
      const sd = rectSd(x, y);
      let h = -2.2 * (1 - smooth(-10, 0, sd)) + 0.5 * Math.exp(-Math.pow((sd - 3) / 4.5, 2));   // the dent and the lip pushed up round it
      if (sd < 0) h -= 0.1 * nzF(x / 5, y / 5, 9, 2);   // the floor is compressed, faintly grainy
      for (const c of creases) { const [d1, t1] = segD(x, y, c.pts[0], c.pts[1]), [d2, t2] = segD(x, y, c.pts[1], c.pts[2]), dd = Math.min(d1, d2), along = d1 < d2 ? t1 * 0.5 : 0.5 + t2 * 0.5; if (dd < 6) h += c.s * c.w * Math.exp(-dd * dd / 3.2) * (1 - along * 0.75) * smooth(-2, 6, sd); }
      const rid = 1 - Math.abs(2 * nzF(x / 52, y / 52, 4) - 1); h += 0.13 * rid * rid * rid;   // a few soft wrinkles
      return h;
    };
    const tear = [[124, 290]]; { let tx = 124, ty = 290; while (ty > IY + HY + 2) { ty -= 7 + rnd() * 6; tx += (rnd() - 0.5) * 9; tear.push([tx, Math.max(ty, IY + HY + 2)]); } }
    const tearD = (x, y) => { let best = 1e9, at = 0; for (let i = 0; i < tear.length - 1; i++) { const [d, t] = segD(x, y, tear[i], tear[i + 1]); if (d < best) { best = d; at = (i + t) / (tear.length - 1); } } return [best, at]; };
    pix((x, y) => {
      const l = (hgt(x + 1.5, y + 1.5) - hgt(x - 1.5, y - 1.5)) * 1.15, sd = rectSd(x, y);   // lit from the top left: a slope rising toward the bottom right faces the light
      const [td, tat] = tearD(x, y), gap = 2.6 * (1 - tat) + 0.4;   // the split is widest at the edge and closes up toward the dent
      if (td < gap) return [0, null, null];
      if (td < gap + 1.4) return [1, [250, 246, 236, 0.95], null];   // torn fibres along the split
      const ao = sd < 0 ? 0.16 * (1 - smooth(-12, 0, -sd)) : 0;   // darker in the dent's corners and walls
      const scuff = sd < 0 ? clamp01((nzF(x / 9, y / 3, 17) - 0.55) * 2.2) * 0.22 : 0;   // steel scuffs, dragged sideways
      const shade = l > 0 ? [255, 251, 242, Math.min(0.7, l * 0.75)] : [26, 18, 12, Math.min(0.5, -l * 0.7 + ao + scuff)];   // a shallow dent in card: soft shadows, never a black bar
      if (l > 0 && (ao || scuff)) return [1, [70, 66, 64, clamp01(ao + scuff)], null];
      const tearSh = td < gap + 6 && x > tear[0][0] - 2 ? 0.25 * (1 - (td - gap) / 6) : 0;   // one side of the split curls up a little and throws a shadow
      if (tearSh > 0) return [1, [26, 18, 12, clamp01(shade[3] + tearSh)], null];
      return [1, shade, null];
    });
  } else if (kind === 'punched') {
    const rectSd = (x, y) => { const qx = Math.abs(x - 100) - 64, qy = Math.abs(y - 150) - 30; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0); };   // the hammer-head sized hole
    pix((x, y, d) => {
      const jag = (nzF(x / 5, y / 5, 7) - 0.5) * 7, sd = rectSd(x, y) + jag, topSide = y < 150, flap = sd > 0 && sd < 15 ? 1 - sd / 15 : 0, inner = Math.abs(x - 100) < 64 && Math.abs(y - 150) < 30;
      const lit = topSide ? 0.55 : -0.5, shade = flap > 0 ? (lit > 0 ? [255, 250, 240, flap * 0.7] : [20, 14, 10, flap * 0.75]) : (sd < 0 ? null : [20, 14, 10, clamp01(0.25 * (1 - sd / 50))]);
      return [sd < 0 ? 0 : 1, shade, null];
    });
    for (let i = 0; i < 40; i++) { const side = Math.floor(rnd() * 4), t = rnd(), x = side < 2 ? 36 + t * 128 : (side === 2 ? 36 : 164), y = side < 2 ? (side === 0 ? 120 : 180) : 120 + t * 60; og.strokeStyle = 'rgba(255,250,240,.9)'; og.lineWidth = 0.9; og.beginPath(); og.moveTo(x, y); og.lineTo(x + (rnd() - 0.5) * 9, y + (side === 0 ? -1 : side === 1 ? 1 : 0) * rnd() * 7); og.stroke(); }
    for (let k = 0; k < 6; k++) { const cx = k % 2 ? 164 : 36, cy = k < 3 ? 120 : 180; crackTree(og, null, cx, cy, Math.atan2(cy - 150, cx - 100) + (rnd() - 0.5) * 0.5, 80, 1.6, 2); }
  } else if (kind === 'crumple') {
    const cols = 6, rows = 8, pts = []; for (let j = 0; j <= rows; j++) { pts.push([]); for (let i = 0; i <= cols; i++) pts[j].push([i / cols * CW + (i > 0 && i < cols ? (rnd() - 0.5) * 30 : 0), j / rows * CH + (j > 0 && j < rows ? (rnd() - 0.5) * 30 : 0)]); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (const tri of [[pts[j][i], pts[j][i + 1], pts[j + 1][i]], [pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]]]) {
      const l = (rnd() - 0.5) * 1.25; og.fillStyle = l > 0 ? `rgba(255,252,245,${l * 0.7})` : `rgba(20,14,10,${-l * 0.75})`; og.beginPath(); tri.forEach((q, n) => (n ? og.lineTo(q[0], q[1]) : og.moveTo(q[0], q[1]))); og.closePath(); og.fill();
      og.strokeStyle = 'rgba(40,30,22,.22)'; og.lineWidth = 0.8; og.stroke();
    }
    const mi2 = mg.getImageData(0, 0, CW, CH); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const d = Math.min(x, CW - 1 - x, y, CH - 1 - y), n = nzF(x / 7, y / 7, 3); mi2.data[(y * CW + x) * 4 + 3] = Math.round(clamp01((d - (2 + 9 * n)) / 1.6) * 255); } mg.putImageData(mi2, 0, 0);
  } else if (kind === 'abduct') {
    pix((x, y) => {
      const cx = Math.floor(x / 3), cy = Math.floor(y / 3), f = y / CH + 0.3 * (nzF(x / 30, y / 30, 5) - 0.5) + 0.1 * (nzHash(cx, cy, 8) - 0.5), edge = Math.exp(-Math.pow((f - 0.72) / 0.05, 2));
      return [f > 0.8 ? 0 : f > 0.66 ? (nzHash(cx, cy, 3) > (f - 0.66) / 0.14 ? 1 : 0) : 1, f > 0.5 ? [120, 255, 200, clamp01((f - 0.5) * 0.9)] : null, edge > 0.05 ? [170 + 85 * edge, 255, 215 + 40 * edge, edge * 0.9] : null];
    });
    const bm = gg.createLinearGradient(0, CH * 0.45, 0, CH); bm.addColorStop(0, 'rgba(130,255,200,0)'); bm.addColorStop(1, 'rgba(130,255,200,.55)'); gg.fillStyle = bm; gg.fillRect(0, CH * 0.45, CW, CH * 0.55);
    for (let i = 0; i < 70; i++) { const x = rnd() * CW, y = CH * (0.4 + rnd() * 0.6), l = 6 + rnd() * 24, gr = gg.createLinearGradient(x, y, x, y - l); gr.addColorStop(0, 'rgba(210,255,235,.9)'); gr.addColorStop(1, 'rgba(210,255,235,0)'); gg.strokeStyle = gr; gg.lineWidth = 1 + rnd() * 1.8; gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x, y - l); gg.stroke(); }
    for (let i = 0; i < 18; i++) { const x = rnd() * CW, y = CH * (0.5 + rnd() * 0.5), r = 1.5 + rnd() * 2.6; gg.fillStyle = 'rgba(230,255,245,.95)'; gg.fillRect(x - r, y - r, r * 2, r * 2); }
  } else if (kind === 'glyph') {
    const cx0 = 100, cy0 = 150, R = 66;
    pix((x, y) => {
      const r = Math.hypot(x - cx0, y - cy0), cut = Math.abs(r - R) < 2.4 ? 0 : 1, halo = clamp01(1 - Math.abs(r - R) / 38), inside = r < R - 3;
      return [cut, [14, 30, 22, clamp01(halo * halo * 0.55 + (inside ? 0.18 : 0))], Math.abs(r - R) < 5.4 && cut ? [120, 255, 190, clamp01(1 - Math.abs(r - R - 0.6) / 4)] : null];
    });
    og.save(); og.translate(cx0, cy0); gg.save(); gg.translate(cx0, cy0);
    const glyph = (g, k, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); if (k === 0) { g.moveTo(-4, -8); g.lineTo(-4, 8); g.moveTo(-4, 0); g.lineTo(6, -6); } else if (k === 1) { g.arc(0, 0, 6, 0.3, 5.2); g.moveTo(-8, 8); g.lineTo(8, 8); } else if (k === 2) { g.moveTo(-7, 7); g.lineTo(0, -8); g.lineTo(7, 7); g.moveTo(-4, 1); g.lineTo(4, 1); } else if (k === 3) { g.moveTo(-6, -6); g.lineTo(6, 6); g.moveTo(6, -6); g.lineTo(-6, 6); g.moveTo(0, -9); g.lineTo(0, 9); } else { g.moveTo(-7, 0); g.quadraticCurveTo(0, -12, 7, 0); g.quadraticCurveTo(0, 12, -7, 0); g.moveTo(0, -2); g.lineTo(0, 2); } g.stroke(); };
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; for (const [g, w, col] of [[og, 3.6, 'rgba(10,22,16,.85)'], [gg, 2, 'rgba(140,255,200,.95)']]) { g.save(); g.rotate(a); g.translate(0, -(R + 22)); glyph(g, i % 5, w, col); g.restore(); } }
    for (const [g, w, col] of [[og, 3, 'rgba(10,22,16,.8)'], [gg, 1.6, 'rgba(140,255,200,.9)']]) { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 3; i++) { const a = -1.5708 + i * 2.0944, x = Math.cos(a) * (R - 16), y = Math.sin(a) * (R - 16); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke(); g.beginPath(); g.arc(0, 0, R - 34, 0, 6.283); g.stroke(); g.beginPath(); g.arc(0, 0, 6, 0, 6.283); g.stroke(); }
    og.restore(); gg.restore();
  } else if (kind === 'melt') {
    const cx0 = 100, cy0 = 120, drips = [[78, 40], [100, 64], [124, 34], [58, 22], [142, 26]];
    pix((x, y) => {
      const r = Math.hypot(x - cx0, y - cy0), ang = Math.atan2(y - cy0, x - cx0), rad = 44 + 8 * nzF(Math.cos(ang) * 2 + 3, Math.sin(ang) * 2 + 3, 9) * 2;
      let inHole = r < rad; for (const [dx, len] of drips) { const t = (y - (cy0 + 36)) / len; if (t > 0 && t < 1 && Math.abs(x - dx) < (7 - 4 * t) * (1 - t * 0.3) + (t > 0.85 ? 0 : 0)) inHole = inHole || true; }
      return [inHole ? 0 : 1, null, null];
    });
    const goo = (g, a1, a2) => { g.fillStyle = a1; g.strokeStyle = a2; };
    og.lineCap = 'round';
    for (const [dx, len] of drips) { const gr = og.createLinearGradient(dx - 8, 0, dx + 8, 0); gr.addColorStop(0, 'rgba(40,150,90,.95)'); gr.addColorStop(0.4, 'rgba(160,255,200,.98)'); gr.addColorStop(1, 'rgba(30,120,70,.95)'); og.fillStyle = gr; og.beginPath(); og.moveTo(dx - 9, cy0 + 38); og.quadraticCurveTo(dx - 5, cy0 + 38 + len * 0.7, dx, cy0 + 44 + len); og.quadraticCurveTo(dx + 5, cy0 + 38 + len * 0.7, dx + 9, cy0 + 38); og.closePath(); og.fill(); og.beginPath(); og.arc(dx, cy0 + 44 + len, 4.6, 0, 6.283); og.fill(); og.fillStyle = 'rgba(255,255,255,.8)'; og.beginPath(); og.ellipse(dx - 2, cy0 + 42 + len * 0.5, 1.4, len * 0.25, 0, 0, 6.283); og.fill(); }
    og.strokeStyle = 'rgba(30,140,85,.95)'; og.lineWidth = 11; og.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.283, rr = 46 + 8 * nzF(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3, 9) * 2; i ? og.lineTo(cx0 + Math.cos(a) * rr, cy0 + Math.sin(a) * rr) : og.moveTo(cx0 + Math.cos(a) * rr, cy0 + Math.sin(a) * rr); } og.closePath(); og.stroke();
    og.strokeStyle = 'rgba(170,255,210,.9)'; og.lineWidth = 4; og.stroke(); og.strokeStyle = 'rgba(255,255,255,.7)'; og.lineWidth = 1.4; og.stroke();
    gg.shadowColor = 'rgba(120,255,190,1)'; gg.shadowBlur = 22; gg.strokeStyle = 'rgba(150,255,200,.8)'; gg.lineWidth = 5; gg.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.283, rr = 46 + 8 * nzF(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3, 9) * 2; i ? gg.lineTo(cx0 + Math.cos(a) * rr, cy0 + Math.sin(a) * rr) : gg.moveTo(cx0 + Math.cos(a) * rr, cy0 + Math.sin(a) * rr); } gg.closePath(); gg.stroke();
  } else if (kind === 'glitch') {
    for (let y = 0; y < CH; y += 4) { og.fillStyle = 'rgba(40,255,170,.14)'; og.fillRect(0, y, CW, 1.4); }
    og.strokeStyle = 'rgba(80,255,190,.22)'; og.lineWidth = 1; for (let x = 0; x <= CW; x += 20) { og.beginPath(); og.moveTo(x, 0); og.lineTo(x, CH); og.stroke(); } for (let y = 0; y <= CH; y += 20) { og.beginPath(); og.moveTo(0, y); og.lineTo(CW, y); og.stroke(); }
    for (let i = 0; i < 7; i++) { const y = rnd() * CH, h = 3 + rnd() * 10; og.fillStyle = `rgba(${rnd() < 0.5 ? '255,60,140' : '60,255,220'},${0.25 + rnd() * 0.3})`; og.fillRect(0, y, CW, h); gg.fillStyle = 'rgba(160,255,220,.5)'; gg.fillRect(rnd() * 80, y, 40 + rnd() * 120, 1.6); }
    for (let i = 0; i < 40; i++) { gg.fillStyle = 'rgba(190,255,230,.9)'; const x = rnd() * CW, y = rnd() * CH, w = 3 + rnd() * 8; gg.fillRect(x, y, w, w * 0.6); }

  } else if (kind === 'glyph2') {
    const cx0 = 100, cy0 = 150, R = 62, tmp = document.createElement('canvas'); tmp.width = CW; tmp.height = CH; const tg = tmp.getContext('2d');
    pix((x, y) => {
      const dx = x - cx0, dy = y - cy0, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), bin = ((ang / 6.2832 + 1) * 16) % 1, dash = bin < 0.84;
      const outer = Math.abs(r - R) < 1.9 && dash ? 0 : 1, inner = Math.abs(r - 40) < 1.2 && ((ang / 6.2832 + 1) * 10) % 1 < 0.7 ? 0 : 1;
      const halo = clamp01(1 - Math.max(0, r - R) / 46), soot = nzF(x / 5, y / 5, 7) > 0.66 && r < R + 30 ? 0.18 : 0, edge = Math.exp(-Math.pow((r - R) / 4, 2));
      return [Math.min(outer, inner), [12, 26, 20, clamp01(halo * halo * 0.5 + (r < R ? 0.14 : 0) + soot)], edge > 0.05 && outer ? [110, 255, 185, edge * 0.5] : null];
    });
    og.save(); og.translate(cx0, cy0); tg.save(); tg.translate(cx0, cy0);
    const line = (a1, a2, wd) => { for (const [g, w, col] of [[og, wd + 2.4, 'rgba(8,20,14,.7)'], [tg, wd, 'rgba(150,255,205,.95)']]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); a1(g); g.stroke(); } };
    const ringArc = (r, w, from = 0, to = 6.2832) => line((g) => g.arc(0, 0, r, from, to), w);
    ringArc(R + 8, 1.4); ringArc(R - 12, 1.2); ringArc(R - 22, 1);
    for (let i = 0; i < 72; i++) { const a = i / 72 * 6.2832, l = i % 6 === 0 ? 8 : 3.6, r0 = R + 12; line((g) => { g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * (r0 + l), Math.sin(a) * (r0 + l)); }, i % 6 === 0 ? 1.6 : 1); }
    const glyph = (k, g, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); if (k === 0) { g.moveTo(-3, -7); g.lineTo(-3, 7); g.moveTo(-3, 0); g.lineTo(5, -5); g.moveTo(-3, 0); g.lineTo(5, 5); } else if (k === 1) { g.arc(0, -1, 5, 0.4, 5.9); g.moveTo(-6, 7); g.lineTo(6, 7); } else if (k === 2) { g.moveTo(-6, 6); g.lineTo(0, -7); g.lineTo(6, 6); g.moveTo(-3.4, 1); g.lineTo(3.4, 1); g.moveTo(0, -7); g.lineTo(0, -10); } else if (k === 3) { g.moveTo(-5, -5); g.lineTo(5, 5); g.moveTo(5, -5); g.lineTo(-5, 5); g.moveTo(0, -8); g.lineTo(0, 8); } else if (k === 4) { g.moveTo(-6, 0); g.quadraticCurveTo(0, -10, 6, 0); g.quadraticCurveTo(0, 10, -6, 0); g.moveTo(0, -2); g.lineTo(0, 2); } else { g.moveTo(-5, -6); g.lineTo(5, -6); g.lineTo(0, 6); g.closePath(); g.moveTo(0, -1); g.lineTo(0, -1.2); } g.stroke(); };
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; for (const [g, w, col] of [[og, 3.4, 'rgba(8,20,14,.75)'], [tg, 1.7, 'rgba(160,255,215,.98)']]) { g.save(); g.rotate(a); g.translate(0, -(R + 26)); glyph((i * 7 + 3) % 6, g, w, col); g.restore(); } }
    const hexTri = (rr, rot) => line((g) => { for (let i = 0; i < 3; i++) { const a = rot + i * 2.0944, x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }, 1.5);
    hexTri(R - 26, -1.5708); hexTri(R - 26, 1.5708);
    for (let i = 0; i < 6; i++) { const a = -1.5708 + i * 1.0472; line((g) => { g.moveTo(Math.cos(a) * (R - 26), Math.sin(a) * (R - 26)); g.lineTo(Math.cos(a) * (R - 3), Math.sin(a) * (R - 3)); }, 1); for (const [g, rr, col] of [[tg, 2.8, 'rgba(255,255,255,1)'], [og, 4, 'rgba(8,20,14,.8)']]) { g.fillStyle = col; g.beginPath(); g.arc(Math.cos(a) * (R - 26), Math.sin(a) * (R - 26), rr, 0, 6.2832); g.fill(); } }
    line((g) => { g.ellipse(0, 3, 15, 5, 0, 0, 6.2832); g.moveTo(-8, 1); g.quadraticCurveTo(0, -14, 8, 1); }, 1.6); line((g) => { g.moveTo(-6, 9); g.lineTo(-9, 15); g.moveTo(0, 9); g.lineTo(0, 16); g.moveTo(6, 9); g.lineTo(9, 15); }, 1.1);
    og.restore(); tg.restore();
    gg.shadowColor = 'rgba(90,255,190,1)'; gg.shadowBlur = 12; gg.drawImage(tmp, 0, 0); gg.shadowBlur = 0; gg.drawImage(tmp, 0, 0);
    // the rotating layer: a dashed ring with orbiting sparks
    rg.save(); rg.translate(cx0, cy0); rg.shadowColor = 'rgba(90,255,190,1)'; rg.shadowBlur = 10;
    rg.strokeStyle = 'rgba(170,255,220,.9)'; rg.lineWidth = 2; rg.lineCap = 'round'; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832; rg.beginPath(); rg.arc(0, 0, R + 44, a, a + 0.1); rg.stroke(); }
    for (let i = 0; i < 3; i++) { const a = i * 2.0944; rg.fillStyle = 'rgba(255,255,255,1)'; rg.beginPath(); rg.arc(Math.cos(a) * (R + 44), Math.sin(a) * (R + 44), 3.4, 0, 6.2832); rg.fill(); }
    rg.restore();
  } else if (kind === 'beam') {
    const cx = 100, cy = 136, R = 42, C = 5;
    pix((x, y) => {
      const gx = Math.floor(x / C), gy = Math.floor(y / C), mx = gx * C + C / 2, my = gy * C + C / 2, r = Math.hypot(mx - cx, my - cy), rr = Math.hypot(x - cx, y - cy);
      const band = (r - R) / 30, keep = r < R ? 0 : band > 1 ? 1 : (nzHash(gx, gy, 77) < band * band * 1.2 ? 1 : 0);   // a pixelated dissolve front
      const edgeGlow = keep && r < R + 30 ? clamp01(1 - (r - R) / 30) : 0, ring = Math.exp(-Math.pow((rr - (R + 46)) / 1.4, 2)) * 0.55, tint = clamp01(1 - rr / 140) * 0.16;
      return [keep, [20, 120, 130, clamp01(tint + edgeGlow * 0.3)], edgeGlow > 0.02 || ring > 0.02 ? [140, 255, 240, clamp01(Math.pow(edgeGlow, 1.5) * 1.1 + ring)] : null];
    });
    // cells of the card lifted into the beam, smaller and fainter the higher they go
    for (let i = 0; i < 46; i++) { const t = rnd(), x = cx + (rnd() - 0.5) * (R * 1.6) * (1 - t * 0.4), y = cy - R * 0.4 - t * (cy - 6), sz = (1 - t) * 4 + 1.5, al = (1 - t) * 0.9 + 0.1; gg.fillStyle = rnd() < 0.3 ? `rgba(255,255,255,${al})` : `rgba(120,255,235,${al})`; gg.fillRect(Math.round(x), Math.round(y), sz, sz); }
  } else if (kind === 'hud') {
    // a modern targeting HUD: a clean laser-cut disc, glass tint, gradient arcs on separate spinning layers, readouts, an anamorphic flare
    const cx0 = 100, cy0 = 150, R = 56, CY = [95, 251, 241], VI = [160, 130, 255], PK = [255, 120, 220];
    const grad = (g, a, b, c0, c1, al = 1) => { const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]); gr.addColorStop(0, `rgba(${c0[0]},${c0[1]},${c0[2]},${al})`); gr.addColorStop(1, `rgba(${c1[0]},${c1[1]},${c1[2]},${al})`); return gr; };
    pix((x, y) => {
      const r = Math.hypot(x - cx0, y - cy0), cut = Math.abs(r - R) < 1.7 ? 0 : 1, shadow = clamp01(1 - Math.abs(r - R) / 20), inside = r < R - 2, edgeN = Math.atan2(y - cy0, x - cx0), tint = inside ? clamp01(0.12 + 0.22 * (r / R)) : 0;
      const halo = clamp01(1 - Math.max(0, r - (R + 8)) / 62), dark = Math.max(0.9 * Math.pow(halo, 1.15), inside ? 0.58 : 0);   // a deep navy spotlight so the neon reads on the pale card
      return [cut, [6, 14, 32, clamp01(dark)], Math.abs(r - R) < 4.4 && cut ? [110, 255, 235, clamp01(1 - Math.abs(r - R - 0.4) / 3.6) * 0.95] : (inside ? [90, 220, 255, tint * 0.3] : null)];
    });
    const sheen = og.createLinearGradient(cx0 - R, cy0 - R, cx0 + R * 0.4, cy0 + R * 0.6); sheen.addColorStop(0, 'rgba(255,255,255,.34)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); og.save(); og.beginPath(); og.arc(cx0, cy0, R - 3, 0, 6.2832); og.clip(); og.fillStyle = sheen; og.fillRect(0, 0, CW, CH); const vg = og.createRadialGradient(cx0, cy0, 8, cx0, cy0, R); vg.addColorStop(0, 'rgba(120,255,240,.2)'); vg.addColorStop(1, 'rgba(90,120,255,.3)'); og.fillStyle = vg; og.fillRect(0, 0, CW, CH); og.restore();
    const tmp = document.createElement('canvas'); tmp.width = CW; tmp.height = CH; const tg = tmp.getContext('2d');
    // fixed HUD: corner brackets, ticks, readouts, the core and the lens flare
    tg.strokeStyle = grad(tg, [20, 60], [180, 240], CY, VI, 0.95); tg.lineWidth = 2; tg.lineCap = 'square';
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = cx0 + sx * 66, y = cy0 + sy * 66; tg.beginPath(); tg.moveTo(x, y - sy * 14); tg.lineTo(x, y); tg.lineTo(x - sx * 14, y); tg.stroke(); }
    tg.lineWidth = 1.2; for (let i = 0; i < 4; i++) { const a = i * 1.5708; tg.beginPath(); tg.moveTo(cx0 + Math.cos(a) * (R + 5), cy0 + Math.sin(a) * (R + 5)); tg.lineTo(cx0 + Math.cos(a) * (R + 17), cy0 + Math.sin(a) * (R + 17)); tg.stroke(); }
    tg.font = '700 8px ui-monospace, Menlo, monospace'; tg.textAlign = 'center'; tg.fillStyle = 'rgba(190,255,248,.98)'; tg.fillText('TARGET LOCKED', cx0, cy0 - R - 24); tg.font = '600 6.5px ui-monospace, Menlo, monospace'; tg.fillStyle = 'rgba(160,230,255,.9)'; tg.fillText('48.213° N   73.077° W', cx0, cy0 + R + 30); tg.fillStyle = 'rgba(255,170,235,.95)'; tg.fillText('SIGNAL LOST  ·  100%', cx0, cy0 + R + 40);
    tg.fillStyle = 'rgba(255,255,255,1)'; tg.beginPath(); tg.arc(cx0, cy0, 3.4, 0, 6.2832); tg.fill(); tg.strokeStyle = 'rgba(180,255,245,1)'; tg.lineWidth = 1.4; tg.beginPath(); tg.arc(cx0, cy0, 9, 0, 6.2832); tg.stroke(); tg.beginPath(); tg.moveTo(cx0 - 20, cy0); tg.lineTo(cx0 - 12, cy0); tg.moveTo(cx0 + 12, cy0); tg.lineTo(cx0 + 20, cy0); tg.moveTo(cx0, cy0 - 20); tg.lineTo(cx0, cy0 - 12); tg.moveTo(cx0, cy0 + 12); tg.lineTo(cx0, cy0 + 20); tg.stroke();
    const fl = tg.createLinearGradient(0, 0, CW, 0); fl.addColorStop(0, 'rgba(95,251,241,0)'); fl.addColorStop(0.5, 'rgba(235,255,252,1)'); fl.addColorStop(1, 'rgba(160,130,255,0)'); tg.fillStyle = fl; tg.fillRect(0, cy0 - 1, CW, 2);
    const fl2 = tg.createLinearGradient(0, cy0 - 40, 0, cy0 + 40); fl2.addColorStop(0, 'rgba(255,255,255,0)'); fl2.addColorStop(0.5, 'rgba(255,255,255,.8)'); fl2.addColorStop(1, 'rgba(255,255,255,0)'); tg.fillStyle = fl2; tg.fillRect(cx0 - 0.7, cy0 - 40, 1.4, 80);
    gg.shadowColor = 'rgba(95,251,241,1)'; gg.shadowBlur = 10; gg.drawImage(tmp, 0, 0); gg.shadowBlur = 0; gg.drawImage(tmp, 0, 0);
    // the spinning layers (each its own canvas)
    const layer = () => { const c = mk(); extra.push(c); const g = c.getContext('2d'); g.translate(cx0, cy0); g.shadowColor = 'rgba(95,251,241,.95)'; g.shadowBlur = 9; g.lineCap = 'round'; return g; };
    let g = layer(); g.strokeStyle = grad(g, [-80, -80], [80, 80], CY, VI); g.lineWidth = 3.2; for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.25; g.beginPath(); g.arc(0, 0, 82, a, a + 0.62 - (i % 2) * 0.16); g.stroke(); } g.lineWidth = 1.4; g.strokeStyle = 'rgba(210,235,255,.85)'; g.beginPath(); g.arc(0, 0, 82, 0, 6.2832); g.setLineDash([1, 7]); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 0.9; g.fillStyle = i === 0 ? 'rgba(255,140,230,1)' : 'rgba(255,255,255,1)'; g.beginPath(); g.arc(Math.cos(a) * 82, Math.sin(a) * 82, 3.2, 0, 6.2832); g.fill(); }
    g = layer(); g.lineWidth = 1.8; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, long = i % 5 === 0; g.strokeStyle = long ? 'rgba(255,255,255,.95)' : 'rgba(170,240,255,.7)'; g.beginPath(); g.moveTo(Math.cos(a) * (long ? 66 : 69), Math.sin(a) * (long ? 66 : 69)); g.lineTo(Math.cos(a) * 73, Math.sin(a) * 73); g.stroke(); }
    g = layer(); g.strokeStyle = grad(g, [-50, 50], [50, -50], PK, CY); g.lineWidth = 4.4; g.beginPath(); g.arc(0, 0, 45, -1.2, 3.6); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.cos(3.6) * 45, Math.sin(3.6) * 45, 4.2, 0, 6.2832); g.fill(); g.strokeStyle = 'rgba(200,225,255,.6)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 34, 0.5, 5.4); g.stroke();
  } else if (kind === 'glitch2') {
    pix((x, y) => {
      const f = y / CH, cx = Math.floor(x / 4), cy = Math.floor(y / 4), t = clamp01((f - 0.58) / 0.34 + 0.2 * (nzF(x / 14, y / 14, 5) - 0.5)), keep = nzHash(cx, cy, 9) > t * 1.05;
      return [keep ? 1 : 0, null, null];
    });
    for (let y = 0; y < CH; y += 3) { og.fillStyle = 'rgba(30,255,200,.13)'; og.fillRect(0, y, CW, 1); }
    og.strokeStyle = 'rgba(80,255,200,.14)'; og.lineWidth = 1; for (let x = 10; x < CW; x += 20) { og.beginPath(); og.moveTo(x, 0); og.lineTo(x, CH); og.stroke(); }
    for (let i = 0; i < 6; i++) { const w = 26 + rnd() * 70, h = 6 + rnd() * 16, x = rnd() * (CW - w), y = 40 + rnd() * (CH - 110); og.fillStyle = rnd() < 0.5 ? 'rgba(255,50,140,.32)' : 'rgba(50,255,220,.3)'; og.fillRect(x, y, w, h); og.fillStyle = 'rgba(255,255,255,.18)'; og.fillRect(x + 6, y + 2, w * 0.5, 1.4); }
    const bg = og.createLinearGradient(0, CH * 0.45, 0, CH * 0.45 + 16); bg.addColorStop(0, 'rgba(60,255,220,0)'); bg.addColorStop(0.5, 'rgba(210,255,248,.85)'); bg.addColorStop(1, 'rgba(60,255,220,0)'); og.fillStyle = bg; og.fillRect(0, CH * 0.45, CW, 16);
    gg.shadowColor = 'rgba(80,255,210,1)'; gg.shadowBlur = 14; gg.fillStyle = 'rgba(210,255,248,.95)'; gg.fillRect(0, CH * 0.45 + 7, CW, 2); gg.shadowBlur = 0;
    og.font = 'bold 13px monospace'; gg.font = 'bold 13px monospace'; const chars = '01ABCDEF2389<>/\\+=';
    for (const cx2 of [8, 22, 172, 186]) for (let y = 14; y < CH; y += 14) { const a = clamp01(1 - Math.abs(y - CH * 0.6) / (CH * 0.5)) * (0.25 + 0.7 * nzHash(cx2, Math.floor(y / 14), 2)); const ch = chars[Math.floor(nzHash(cx2, Math.floor(y / 14), 6) * chars.length)]; gg.fillStyle = `rgba(150,255,215,${a})`; gg.fillText(ch, cx2, y); }
    for (let i = 0; i < 46; i++) { const x = rnd() * CW, y = CH * (0.62 + rnd() * 0.38), w = 2 + rnd() * 4; gg.fillStyle = `rgba(190,255,235,${0.4 + rnd() * 0.5})`; gg.fillRect(x, y - (1 - (y / CH - 0.62) / 0.38) * rnd() * 18, w, w); }

  } else if (kind === 'warp') {
    pix((x, y) => {
      const dx = x - 100, dy = y - 148, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), tw = ang + 2.6 * (1 - Math.min(1, r / 170)), n = nzF(Math.cos(tw) * r / 26 + 8, Math.sin(tw) * r / 26 + 8, 14), cut = 52 + 46 * n, q = cut - r, halo = clamp01(1 - r / 150);
      const edge = Math.exp(-Math.pow((q - 1) / 5, 2));
      return [q > 4 ? 0 : 1, [34, 8, 80, clamp01(halo * 0.55 + (q > -22 ? 0.5 * clamp01((q + 22) / 22) : 0))], edge > 0.05 ? [200, 120 + 80 * edge, 255, edge * 0.9] : null];
    });
    og.save(); og.globalCompositeOperation = 'lighter'; for (let a = 0; a < 4; a++) { og.beginPath(); for (let i = 0; i <= 70; i++) { const q = i / 70, ang = a * 1.571 + q * 7, rr = 14 + q * 120, x = 100 + Math.cos(ang) * rr, y = 148 + Math.sin(ang) * rr * 1.05; i ? og.lineTo(x, y) : og.moveTo(x, y); } og.strokeStyle = 'rgba(190,130,255,.35)'; og.lineWidth = 4; og.stroke(); og.strokeStyle = 'rgba(255,235,255,.4)'; og.lineWidth = 1; og.stroke(); } og.restore();
    paintBlackHole(og, 100, 148, 24, 1.2, 1);
    paintBlackHole(gg, 100, 148, 24, 1.2, 0.5);
  } else if (kind === 'sliced') {
    const cuts = [0.22, 0.5, 0.78];
    for (const c of cuts) { const y0 = c * CH + 0.11 * CH, y1 = c * CH - 0.11 * CH; const lg = gg.createLinearGradient(0, 0, CW, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.25, 'rgba(255,255,255,.75)'); lg.addColorStop(0.75, 'rgba(255,255,255,.75)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); gg.strokeStyle = lg; gg.lineWidth = 2.4; gg.shadowColor = 'rgba(190,220,255,.9)'; gg.shadowBlur = 8; gg.beginPath(); gg.moveTo(0, y0); gg.lineTo(CW, y1); gg.stroke(); }
    og.save(); og.shadowColor = 'rgba(0,0,0,.65)'; og.shadowBlur = 6; og.shadowOffsetY = 3; paintShuriken(og, 150, 118, 20, 24, 1); paintShuriken(og, 52, 190, 17, -38, 1); og.restore();
  } else if (kind === 'katana') {
    // clean diagonal iaijutsu moon-slash across the card with crimson-sakura gleam and drifting sakura petals (no shurikens)
    const x0 = 0, y0 = CH * 0.73, x1 = CW, y1 = CH * 0.27;
    // subtle dark seam shadow on the overlay
    og.save();
    og.strokeStyle = 'rgba(28,8,20,.58)'; og.lineWidth = 5;
    og.beginPath(); og.moveTo(x0, y0 + 2); og.lineTo(x1, y1 + 2); og.stroke();
    og.restore();
    // glowing crimson-pink & moonlit silver blade cut + curved moon-slash arc
    gg.save();
    const sg = gg.createLinearGradient(x0, y0, x1, y1);
    sg.addColorStop(0, 'rgba(255,75,135,0)'); sg.addColorStop(0.18, 'rgba(255,88,148,.92)');
    sg.addColorStop(0.5, 'rgba(255,240,248,1)'); sg.addColorStop(0.82, 'rgba(255,88,148,.92)');
    sg.addColorStop(1, 'rgba(255,75,135,0)');
    gg.shadowColor = 'rgba(255,65,130,.95)'; gg.shadowBlur = 12;
    gg.strokeStyle = sg; gg.lineWidth = 4.6;
    gg.beginPath(); gg.moveTo(x0, y0); gg.lineTo(x1, y1); gg.stroke();
    gg.strokeStyle = 'rgba(255,255,255,.98)'; gg.lineWidth = 1.8;
    gg.beginPath(); gg.moveTo(x0 + 8, y0 - 4); gg.lineTo(x1 - 8, y1 + 4); gg.stroke();
    // faint crescent moon-arc afterimage sweeping through the cut
    gg.strokeStyle = 'rgba(255,175,212,.55)'; gg.lineWidth = 2.2;
    gg.beginPath(); gg.moveTo(14, y0 + 8); gg.quadraticCurveTo(CW * 0.46, CH * 0.42, CW - 10, y1 - 12); gg.stroke();
    // crisp star-glint where the blade struck center
    const gx = CW * 0.54, gy = CH * 0.48;
    gg.strokeStyle = 'rgba(255,255,255,.95)'; gg.lineWidth = 1.4;
    gg.beginPath(); gg.moveTo(gx - 14, gy); gg.lineTo(gx + 14, gy); gg.moveTo(gx, gy - 14); gg.lineTo(gx, gy + 14); gg.stroke();
    gg.restore();
    // 3 shaded cherry blossom petals resting along the cut
    const petal = (px, py, ang, sc) => {
      og.save(); og.translate(px, py); og.rotate(ang); og.scale(sc, sc);
      og.shadowColor = 'rgba(20,4,14,.45)'; og.shadowBlur = 4; og.shadowOffsetY = 2;
      const pg = og.createLinearGradient(-10, -6, 12, 8);
      pg.addColorStop(0, '#fff3f8'); pg.addColorStop(0.55, '#ffb2cf'); pg.addColorStop(1, '#e84d84');
      og.fillStyle = pg;
      og.beginPath();
      og.moveTo(-11, 0);
      og.bezierCurveTo(-6, -9, 6, -9, 12, -2.5);
      og.lineTo(8.5, 0);
      og.lineTo(12, 2.5);
      og.bezierCurveTo(6, 9, -6, 9, -11, 0);
      og.closePath(); og.fill();
      og.shadowBlur = 0; og.shadowOffsetY = 0;
      og.strokeStyle = 'rgba(255,255,255,.65)'; og.lineWidth = 0.9;
      og.beginPath(); og.moveTo(-7, 0); og.quadraticCurveTo(0, -1.2, 6, 0); og.stroke();
      og.restore();
    };
    petal(144, 102, -0.45, 1.05); petal(58, 194, 0.72, 0.95); petal(116, 152, 2.25, 0.72);
  } else if (kind === 'foxfire') {
    // spectral cyan-blue & sakura-violet kitsune spirit-flame burn (distinct silhouette & palette from Dragon's orange char)
    pix((x, y, d) => {
      const n = nzF(x / 30, y / 30, 19) * 1.15 + nzF(x / 10, y / 10, 27) * 0.38;
      const safe = 1 - 0.92 * Math.max(
        Math.exp(-(Math.pow(x - 32, 2) + Math.pow(y - 38, 2)) / 3600),
        Math.exp(-(Math.pow(x - 168, 2) + Math.pow(y - 252, 2)) / 3600)
      );
      // twin swirling spirit-flame tongues eating in from upper-right and lower-left flanks
      const flankR = Math.pow(clamp01(x / CW), 2.1) * Math.exp(-Math.pow((y - CH * 0.36) / (CH * 0.38), 2));
      const flankL = Math.pow(clamp01(1 - x / CW), 2.1) * Math.exp(-Math.pow((y - CH * 0.68) / (CH * 0.38), 2));
      const reach = (6 + 26 * n + 64 * (flankR + flankL) * (0.45 + n)) * safe;
      const q = reach - d;
      const consumed = q > 23, rim = Math.exp(-Math.pow((q - 20) / 3.8, 2)), char = clamp01((q + 22) / 26);
      const speck = nzF(x / 2.6, y / 2.6, 51) > 0.69 ? 0.18 : 0;
      const mix = clamp01(0.5 + 0.5 * Math.sin(x * 0.055 - y * 0.045));
      const gr = 75 + 180 * mix * rim + 40 * rim, ggg = 215 - 70 * mix + 40 * rim, gb = 255;
      return [
        consumed ? 0 : 1,
        q > -22 ? [16 + 26 * (1 - char), 12 + 16 * (1 - char), 44 + 42 * (1 - char), clamp01(char * 0.9 + speck)] : null,
        rim > 0.04 ? [gr, ggg, gb, clamp01(rim * 1.05)] : null,
      ];
    });
    // glowing floating kitsune-bi spirit wisps & spectral embers on the unmasked glow layer
    const wisp = (wx, wy, sc, flip) => {
      gg.save(); gg.translate(wx, wy); gg.scale(flip * sc, sc);
      const wg = gg.createRadialGradient(0, 4, 2, 0, 2, 22);
      wg.addColorStop(0, 'rgba(245,255,255,.98)'); wg.addColorStop(0.38, 'rgba(110,235,255,.85)');
      wg.addColorStop(0.72, 'rgba(230,105,215,.48)'); wg.addColorStop(1, 'rgba(120,70,255,0)');
      gg.fillStyle = wg; gg.beginPath(); gg.arc(0, 2, 22, 0, 6.283); gg.fill();
      gg.fillStyle = 'rgba(215,252,255,.95)';
      gg.beginPath();
      gg.moveTo(0, 12);
      gg.bezierCurveTo(-11, 10, -10, -2, -2, -13);
      gg.quadraticCurveTo(3, -22, 10, -26);
      gg.quadraticCurveTo(6, -15, 7, -6);
      gg.bezierCurveTo(11, 3, 9, 12, 0, 12);
      gg.closePath(); gg.fill();
      gg.restore();
    };
    wisp(156, 102, 0.88, 1); wisp(46, 202, 0.78, -1);
    for (let i = 0; i < 18; i++) {
      const mx = 16 + rnd() * (CW - 32), my = 24 + rnd() * (CH - 48), mr = 1.2 + rnd() * 2.2;
      gg.fillStyle = i % 2 ? 'rgba(135,245,255,.85)' : 'rgba(255,130,210,.82)';
      gg.beginPath(); gg.arc(mx, my, mr, 0, 6.283); gg.fill();
    }
  } else if (kind === 'wolfclaw') {
    // 4 fierce curved diagonal beast-claw slashes (top-right -> bottom-left) with icy lunar-blue frost rim (zero feathers)
    const gashes = [
      [[148, 28], [102, 94], [48, 162]],
      [[170, 58], [118, 130], [58, 206]],
      [[178, 102], [128, 172], [72, 242]],
      [[164, 154], [124, 208], [94, 258]],
    ];
    for (const [a0, a1, a2] of gashes) {
      const pts = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26, u = 1 - t;
        const x = u * u * a0[0] + 2 * u * t * a1[0] + t * t * a2[0];
        const y = u * u * a0[1] + 2 * u * t * a1[1] + t * t * a2[1];
        pts.push({ x, y, w: 0.7 + 3.1 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.02)), 0.72) });
      }
      pts.forEach((q, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
        q.nx = -dy / l; q.ny = dx / l;
      });
      const edge = (side, k) => pts.map((q) => [q.x + q.nx * side * (q.w * k), q.y + q.ny * side * (q.w * k)]);
      const poly = (g, L, R) => { g.beginPath(); L.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); };
      og.fillStyle = 'rgba(10,22,48,.34)'; poly(og, edge(1, 2.1), edge(-1, 2.1)); og.fill();
      og.fillStyle = 'rgba(14,28,58,.62)'; poly(og, edge(1, 1.25), edge(-1, 1.25)); og.fill();
      mg.globalCompositeOperation = 'destination-out'; poly(mg, edge(1, 1), edge(-1, 1)); mg.fill(); mg.globalCompositeOperation = 'source-over';
      // curled frosty paper lip on one side with icy lunar-blue frost edge
      const lip = og.createLinearGradient(0, 0, CW, CH); lip.addColorStop(0, 'rgba(135,212,255,.95)'); lip.addColorStop(0.5, 'rgba(235,248,255,.98)'); lip.addColorStop(1, 'rgba(110,188,248,.94)');
      og.fillStyle = lip; poly(og, edge(1, 1.04), pts.map((q) => [q.x + q.nx * (q.w * 1.04 + 3.0 + q.w * 0.28), q.y + q.ny * (q.w * 1.04 + 3.0 + q.w * 0.28)])); og.fill();
      og.strokeStyle = 'rgba(42,126,218,.78)'; og.lineWidth = 1.2; og.beginPath(); edge(-1, 1.06).forEach((q, i) => (i ? og.lineTo(q[0], q[1]) : og.moveTo(q[0], q[1]))); og.stroke();
      // frayed paper fibers
      for (let i = 0; i < 34; i++) {
        const q = pts[Math.floor(rnd() * pts.length)], sd = rnd() < 0.5 ? -1 : 1, l = 2 + rnd() * 5.5;
        og.strokeStyle = 'rgba(232,246,255,.85)'; og.lineWidth = 0.8;
        og.beginPath(); og.moveTo(q.x + q.nx * sd * q.w, q.y + q.ny * sd * q.w);
        og.lineTo(q.x + q.nx * sd * (q.w + l) + (rnd() - 0.5) * 3, q.y + q.ny * sd * (q.w + l) + (rnd() - 0.5) * 4); og.stroke();
      }
      // cold silver-blue moonlight glow along the torn wolf claw edges
      gg.save(); gg.lineCap = 'round'; gg.shadowColor = 'rgba(90,185,255,.95)'; gg.shadowBlur = 7;
      gg.strokeStyle = 'rgba(120,205,255,.78)'; gg.lineWidth = 2.4;
      gg.beginPath(); edge(1, 1.15).forEach((q, i) => (i ? gg.lineTo(q[0], q[1]) : gg.moveTo(q[0], q[1]))); gg.stroke();
      gg.strokeStyle = 'rgba(232,250,255,.88)'; gg.lineWidth = 1.0;
      gg.beginPath(); edge(-1, 1.1).forEach((q, i) => (i ? gg.lineTo(q[0], q[1]) : gg.moveTo(q[0], q[1]))); gg.stroke();
      gg.restore();
    }
    // subtle icy moonlight slash mist across the middle (rank corners kept clear)
    gg.save();
    const mist = gg.createLinearGradient(170, 48, 44, 240);
    mist.addColorStop(0, 'rgba(140,215,255,0)'); mist.addColorStop(0.5, 'rgba(140,215,255,.22)'); mist.addColorStop(1, 'rgba(140,215,255,0)');
    gg.strokeStyle = mist; gg.lineWidth = 34; gg.beginPath(); gg.moveTo(166, 62); gg.lineTo(54, 224); gg.stroke();
    gg.restore();
  } else if (kind === 'cardcut') {
    // razor playing-card slits + sheared upper-right corner + 2 bold embedded miniature golden playing cards (no shurikens)
    const slits = [
      { x: 136, y: 102, ang: -0.52, len: 54, card: { suit: '♠', rank: 'A', col: '#182038', side: 1 } },
      { x: 64, y: 194, ang: -0.44, len: 54, card: { suit: '♦', rank: 'A', col: '#c92a2a', side: -1 } },
      { x: 128, y: 178, ang: 0.46, len: 42, card: null },
    ];
    // clean diagonal corner clip off top-right edge (stays well clear of both rank corners)
    mg.save(); mg.globalCompositeOperation = 'destination-out';
    mg.beginPath(); mg.moveTo(156, 0); mg.lineTo(CW, 0); mg.lineTo(CW, 56); mg.closePath(); mg.fill();
    for (const s of slits) {
      mg.save(); mg.translate(s.x, s.y); mg.rotate(s.ang);
      mg.beginPath(); mg.moveTo(-s.len / 2, 0); mg.quadraticCurveTo(0, -3.6, s.len / 2, 0); mg.quadraticCurveTo(0, 3.6, -s.len / 2, 0); mg.closePath(); mg.fill();
      mg.restore();
    }
    mg.restore();
    // crisp amber-gold trimmed sheared corner edge
    og.save(); og.strokeStyle = '#c88b16'; og.lineWidth = 3.2; og.beginPath(); og.moveTo(156, 0); og.lineTo(CW, 56); og.stroke(); og.strokeStyle = '#fff5c8'; og.lineWidth = 1.2; og.stroke(); og.restore();
    gg.save(); gg.shadowColor = 'rgba(255,195,60,.95)'; gg.shadowBlur = 7; gg.strokeStyle = 'rgba(255,232,145,.9)'; gg.lineWidth = 2; gg.beginPath(); gg.moveTo(156, 0); gg.lineTo(CW, 56); gg.stroke(); gg.restore();
    // slit lips, golden cut flash, and bold embedded miniature golden razor cards
    for (const s of slits) {
      og.save(); og.translate(s.x, s.y); og.rotate(s.ang);
      og.fillStyle = 'rgba(26,14,6,.86)';
      og.beginPath(); og.moveTo(-s.len / 2 - 2, 0); og.quadraticCurveTo(0, -5.2, s.len / 2 + 2, 0); og.quadraticCurveTo(0, 5.2, -s.len / 2 - 2, 0); og.closePath(); og.fill();
      og.strokeStyle = '#e5a928'; og.lineWidth = 1.6;
      og.beginPath(); og.moveTo(-s.len / 2, 4.0); og.quadraticCurveTo(0, 6.2, s.len / 2, 4.0); og.stroke();
      og.restore();
      gg.save(); gg.translate(s.x, s.y); gg.rotate(s.ang);
      gg.shadowColor = 'rgba(255,190,45,.95)'; gg.shadowBlur = 8;
      gg.strokeStyle = 'rgba(255,236,155,.95)'; gg.lineWidth = 2.4;
      gg.beginPath(); gg.moveTo(-s.len / 2 - 4, 0); gg.lineTo(s.len / 2 + 4, 0); gg.stroke();
      gg.restore();
      if (s.card) {
        // draw the protruding half of a crisp miniature golden-bordered playing card wedged cleanly into the slit
        og.save(); og.translate(s.x, s.y); og.rotate(s.ang);
        const dir = s.card.side;   // +1 emerges upward (-y), -1 emerges downward (+y)
        og.beginPath(); og.rect(-70, dir > 0 ? -85 : 0, 140, 85); og.clip();
        og.save();
        og.shadowColor = 'rgba(0,0,0,.64)'; og.shadowBlur = 7; og.shadowOffsetX = 2.5; og.shadowOffsetY = dir > 0 ? 5 : -2.5;
        const cw = 44, ch = 58, cy0 = dir > 0 ? -44 : -14;
        // rich golden metallic frame + bright ivory card face
        const bg = og.createLinearGradient(-cw / 2, cy0, cw / 2, cy0 + ch);
        bg.addColorStop(0, '#fffef7'); bg.addColorStop(0.55, '#faf0d6'); bg.addColorStop(1, '#e8ce8c');
        og.fillStyle = bg; og.strokeStyle = '#b97a0d'; og.lineWidth = 3.2;
        og.beginPath(); og.roundRect(-cw / 2, cy0, cw, ch, 5); og.fill(); og.stroke();
        og.shadowBlur = 0; og.shadowOffsetX = 0; og.shadowOffsetY = 0;
        // gleaming bright gold rim inside dark bronze outline
        og.strokeStyle = '#ffd65c'; og.lineWidth = 1.4;
        og.beginPath(); og.roundRect(-cw / 2 + 1.5, cy0 + 1.5, cw - 3, ch - 3, 4); og.stroke();
        // crisp corner rank + bold center suit pip on the protruding half
        og.fillStyle = s.card.col;
        og.font = 'bold 11px system-ui, sans-serif'; og.textAlign = 'left'; og.textBaseline = 'top';
        og.fillText(s.card.rank, -cw / 2 + 5, dir > 0 ? cy0 + 4 : cy0 + ch - 15);
        og.font = 'bold 22px Georgia, serif'; og.textAlign = 'center'; og.textBaseline = 'middle';
        og.fillText(s.card.suit, 2, dir > 0 ? cy0 + 23 : cy0 + ch - 21);
        og.restore();
        og.restore();
        // subtle specular highlight along the mini card's golden rim
        gg.save(); gg.translate(s.x, s.y); gg.rotate(s.ang);
        gg.strokeStyle = 'rgba(255,244,185,.82)'; gg.lineWidth = 1.6;
        gg.beginPath(); gg.moveTo(-20, dir > 0 ? -44 : 44); gg.lineTo(20, dir > 0 ? -44 : 44); gg.stroke();
        gg.restore();
      }
    }
    // tiny golden razor-spark motes
    for (let i = 0; i < 12; i++) {
      const mx = 34 + rnd() * (CW - 68), my = 56 + rnd() * (CH - 112), r = 1.5 + rnd() * 2.2;
      og.fillStyle = 'rgba(218,154,28,.75)';
      og.beginPath(); og.moveTo(mx, my - r); og.lineTo(mx + r * 0.7, my); og.lineTo(mx, my + r); og.lineTo(mx - r * 0.7, my); og.closePath(); og.fill();
      gg.fillStyle = 'rgba(255,232,135,.9)';
      gg.beginPath(); gg.moveTo(mx, my - r); gg.lineTo(mx + r * 0.7, my); gg.lineTo(mx, my + r); gg.lineTo(mx - r * 0.7, my); gg.closePath(); gg.fill();
    }
  } else if (kind === 'inked') {
    // abyssal Kraken aftermath: soggy torn side notches, wet sea-teal water stains, purple-teal tentacle suction-cup trails & glossy black squid ink splatter
    pix((x, y, d) => {
      // soggy torn bite-like notches on mid-left and mid-right (keeps both rank corners completely safe)
      const n = nzF(x / 14, y / 14, 33);
      const tearL = Math.hypot((x + 12) * 1.15, (y - 208) * 0.78) < 34 + 14 * n;
      const tearR = Math.hypot((x - CW - 14) * 1.15, (y - 108) * 0.82) < 30 + 12 * n;
      if (tearL || tearR) return [0, null, null];
      // translucent sea-teal waterlogged stain spreading inward
      const damp = clamp01(1 - Math.hypot(x - 104, y - 148) / (118 + 30 * n)) * 0.34;
      const wetEdge = (Math.hypot((x + 12) * 1.15, (y - 208) * 0.78) < 46 + 14 * n || Math.hypot((x - CW - 14) * 1.15, (y - 108) * 0.82) < 42 + 12 * n) ? 0.38 : 0;
      const a = clamp01(damp + wetEdge);
      return [1, a > 0.02 ? [14, 72, 92, a] : null, null];
    });
    // two sweeping curved tentacle-wrap trails of purple-teal suction-cup ring imprints
    const paintSucker = (sx, sy, r) => {
      og.save();
      og.fillStyle = 'rgba(26,18,54,.44)'; og.beginPath(); og.arc(sx, sy, r, 0, 6.283); og.fill();
      og.strokeStyle = 'rgba(22,12,44,.82)'; og.lineWidth = Math.max(1.5, r * 0.34); og.beginPath(); og.arc(sx, sy, r * 0.86, 0, 6.283); og.stroke();
      og.strokeStyle = 'rgba(64,196,214,.62)'; og.lineWidth = Math.max(0.9, r * 0.16); og.beginPath(); og.arc(sx, sy, r * 0.56, 0, 6.283); og.stroke();
      // wet specular highlight arc on the rim of the suction cup
      og.strokeStyle = 'rgba(215,252,255,.68)'; og.lineWidth = 1.1; og.beginPath(); og.arc(sx, sy, r * 0.78, -2.5, -1.1); og.stroke();
      og.restore();
      gg.save(); gg.strokeStyle = 'rgba(92,235,248,.48)'; gg.lineWidth = 1.1; gg.beginPath(); gg.arc(sx, sy, r * 0.74, -2.5, -1.0); gg.stroke(); gg.restore();
    };
    const trails = [
      [[188, 72], [116, 118], [26, 174]],
      [[192, 168], [114, 206], [38, 248]],
    ];
    for (const [p0, p1, p2] of trails) {
      // faint dark tentacle compression band under the suction cups
      og.save(); og.strokeStyle = 'rgba(24,24,62,.32)'; og.lineWidth = 28; og.lineCap = 'round';
      og.beginPath(); og.moveTo(p0[0], p0[1]); og.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); og.stroke();
      og.restore();
      for (let i = 0; i <= 7; i++) {
        const t = (i + 0.3) / 7.8, u = 1 - t;
        const bx = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
        const by = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
        const tx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
        const ty = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
        const l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l;
        const side = i % 2 ? 1 : -1, r = 5.5 + (1 - Math.abs(t - 0.5)) * 3.4;
        paintSucker(bx + nx * side * 7.5, by + ny * side * 7.5, r);
      }
    }
    // glossy abyssal black-indigo squid ink splash, drips & droplets
    const ix = 108, iy = 148;
    og.save();
    const ig = og.createRadialGradient(ix - 8, iy - 10, 4, ix, iy, 54);
    ig.addColorStop(0, 'rgba(8,10,24,.94)'); ig.addColorStop(0.65, 'rgba(16,20,46,.86)'); ig.addColorStop(1, 'rgba(14,44,68,.55)');
    og.fillStyle = ig;
    og.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = i / 48 * 6.283;
      const rad = 28 + 18 * nzF(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 5, 43) + (i % 6 === 0 ? 10 : 0);
      const px = ix + Math.cos(a) * rad, py = iy + Math.sin(a) * rad * 0.92;
      i ? og.lineTo(px, py) : og.moveTo(px, py);
    }
    og.closePath(); og.fill();
    // runny abyssal ink drips sliding down from the splash
    for (const [dx, len, w] of [[ix - 18, 42, 4.2], [ix + 6, 56, 5.2], [ix + 22, 34, 3.6]]) {
      og.fillStyle = 'rgba(10,14,32,.88)';
      og.beginPath(); og.moveTo(dx - w, iy + 24); og.quadraticCurveTo(dx - w * 0.5, iy + 24 + len * 0.7, dx, iy + 26 + len); og.quadraticCurveTo(dx + w * 0.5, iy + 24 + len * 0.7, dx + w, iy + 24); og.closePath(); og.fill();
      og.beginPath(); og.arc(dx, iy + 26 + len, w * 0.72, 0, 6.283); og.fill();
    }
    // radiating squid ink droplets
    for (let i = 0; i < 24; i++) {
      const a = rnd() * 6.283, dist = 36 + rnd() * 54, rx = ix + Math.cos(a) * dist, ry = iy + Math.sin(a) * dist;
      const dr = 1.6 + rnd() * 4.4;
      og.fillStyle = i % 3 ? 'rgba(12,16,38,.86)' : 'rgba(16,66,86,.72)';
      og.beginPath(); og.ellipse(rx, ry, dr, dr * (1 + rnd() * 0.7), a, 0, 6.283); og.fill();
    }
    // wet glossy specular sheen on the ink blotch
    og.fillStyle = 'rgba(180,245,255,.32)';
    og.beginPath(); og.ellipse(ix - 10, iy - 12, 11, 5, -0.5, 0, 6.283); og.fill();
    og.fillStyle = 'rgba(235,252,255,.55)';
    og.beginPath(); og.ellipse(ix - 12, iy - 13, 5, 2.2, -0.5, 0, 6.283); og.fill();
    og.restore();
    // keep both rank corners clear so card rank/suit stay crisp
    for (const g2 of [og, gg]) {
      g2.save(); g2.globalCompositeOperation = 'destination-out';
      for (const [cx, cy] of [[24, 36], [CW - 24, CH - 36]]) {
        const cg = g2.createRadialGradient(cx, cy, 18, cx, cy, 52);
        cg.addColorStop(0, 'rgba(0,0,0,1)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
        g2.fillStyle = cg; g2.fillRect(0, 0, CW, CH);
      }
      g2.restore();
    }
  } else if (kind === 'impaled') {
    // heavenly Sword Rain aftermath: 3 sharp blade-pierce slits, high-contrast amber-gold fractures & 3 impaled ornate golden sword hilts (no volcanic crater)
    const stabs = [
      { x: 138, y: 102, ang: -0.56, len: 38, hilt: true, sc: 1.18 },
      { x: 66, y: 196, ang: -0.40, len: 36, hilt: true, sc: 1.08 },
      { x: 112, y: 162, ang: -0.66, len: 30, hilt: true, sc: 0.86 },
    ];
    // punch 3 crisp diamond-pointed blade slits through the mask
    mg.save(); mg.globalCompositeOperation = 'destination-out';
    for (const s of stabs) {
      mg.save(); mg.translate(s.x, s.y); mg.rotate(s.ang);
      mg.beginPath();
      mg.moveTo(-s.len / 2, 0); mg.lineTo(0, -5.0); mg.lineTo(s.len / 2, 0); mg.lineTo(0, 5.0);
      mg.closePath(); mg.fill();
      mg.restore();
    }
    mg.restore();
    // sharp geometric golden light fractures radiating from each blade puncture (painted boldly on og & gg so they pop over bright card faces)
    const goldCrack = (x, y, ang, len, w, dep) => {
      for (let i = 0; i < 4 && dep > 0; i++) {
        ang += (rnd() - 0.5) * 0.55;
        const step = len * (0.2 + rnd() * 0.14), nx = x + Math.cos(ang) * step, ny = y + Math.sin(ang) * step;
        og.strokeStyle = 'rgba(62,36,6,.76)'; og.lineWidth = w * 1.75; og.lineCap = 'round';
        og.beginPath(); og.moveTo(x, y); og.lineTo(nx, ny); og.stroke();
        og.strokeStyle = 'rgba(232,162,24,.92)'; og.lineWidth = Math.max(0.9, w * 0.72);
        og.beginPath(); og.moveTo(x, y); og.lineTo(nx, ny); og.stroke();
        gg.strokeStyle = 'rgba(255,195,55,.92)'; gg.lineWidth = Math.max(1.1, w * 1.0); gg.lineCap = 'round';
        gg.beginPath(); gg.moveTo(x, y); gg.lineTo(nx, ny); gg.stroke();
        gg.strokeStyle = 'rgba(255,252,215,.98)'; gg.lineWidth = Math.max(0.6, w * 0.42);
        gg.beginPath(); gg.moveTo(x, y); gg.lineTo(nx, ny); gg.stroke();
        if (rnd() < 0.35) goldCrack(nx, ny, ang + (rnd() < 0.5 ? 0.65 : -0.65), len * 0.55, w * 0.65, dep - 1);
        x = nx; y = ny; w *= 0.82;
      }
    };
    for (const s of stabs) {
      for (let k = 0; k < 4; k++) {
        const a = s.ang + k * 1.57 + (rnd() - 0.5) * 0.42;
        goldCrack(s.x + Math.cos(a) * 6, s.y + Math.sin(a) * 6, a, 42 + rnd() * 24, 2.1, 2);
      }
      // warm golden scorch halo on og + radiant white-gold light pouring through the blade slit on gg
      og.save();
      const ogHalo = og.createRadialGradient(s.x, s.y, 4, s.x, s.y, 32);
      ogHalo.addColorStop(0, 'rgba(218,142,16,.55)'); ogHalo.addColorStop(0.55, 'rgba(186,118,18,.22)'); ogHalo.addColorStop(1, 'rgba(186,118,18,0)');
      og.fillStyle = ogHalo; og.beginPath(); og.arc(s.x, s.y, 32, 0, 6.283); og.fill();
      og.restore();
      gg.save();
      const rg = gg.createRadialGradient(s.x, s.y, 2, s.x, s.y, 36);
      rg.addColorStop(0, 'rgba(255,254,230,.98)'); rg.addColorStop(0.4, 'rgba(255,205,72,.82)'); rg.addColorStop(1, 'rgba(255,170,30,0)');
      gg.fillStyle = rg; gg.beginPath(); gg.arc(s.x, s.y, 36, 0, 6.283); gg.fill();
      gg.restore();
      // deep dark blade entry slit rim on overlay
      og.save(); og.translate(s.x, s.y); og.rotate(s.ang);
      og.fillStyle = 'rgba(24,12,4,.88)';
      og.beginPath(); og.moveTo(-s.len / 2 - 2, 0); og.lineTo(0, -6.2); og.lineTo(s.len / 2 + 2, 0); og.lineTo(0, 6.2); og.closePath(); og.fill();
      og.restore();
    }
    // 3 bold high-contrast ornate golden sword hilts protruding at impaled angles out of the card
    const paintSwordHilt = (sx, sy, ang, sc) => {
      og.save(); og.translate(sx, sy); og.rotate(ang - Math.PI / 2); og.scale(sc, sc);
      // realistic cast shadow across the card face
      og.fillStyle = 'rgba(12,8,4,.44)';
      og.beginPath(); og.ellipse(14, -18, 19, 6, -0.45, 0, 6.283); og.fill();
      og.shadowColor = 'rgba(0,0,0,.68)'; og.shadowBlur = 6; og.shadowOffsetX = 2.5; og.shadowOffsetY = 3.5;
      // gleaming steel-gold blade shoulder disappearing cleanly into the puncture slit
      const bg = og.createLinearGradient(-8, 0, 8, 0);
      bg.addColorStop(0, '#78849a'); bg.addColorStop(0.42, '#ffffff'); bg.addColorStop(0.58, '#dce4f2'); bg.addColorStop(1, '#58647a');
      og.fillStyle = bg; og.strokeStyle = '#2d3444'; og.lineWidth = 1.4;
      og.beginPath(); og.moveTo(-6, 3); og.lineTo(-8, -16); og.lineTo(8, -16); og.lineTo(6, 3); og.closePath(); og.fill(); og.stroke();
      // winged ornate golden crossguard with crisp dark bronze outline
      const cg = og.createLinearGradient(-25, -18, 25, -18);
      cg.addColorStop(0, '#8f5408'); cg.addColorStop(0.28, '#ffdb6e'); cg.addColorStop(0.5, '#fffbe0'); cg.addColorStop(0.72, '#f5a81c'); cg.addColorStop(1, '#7a4504');
      og.fillStyle = cg; og.strokeStyle = '#4a2802'; og.lineWidth = 1.6;
      og.beginPath();
      og.moveTo(-25, -13); og.quadraticCurveTo(-11, -24, 0, -21); og.quadraticCurveTo(11, -24, 25, -13);
      og.lineTo(19, -10); og.quadraticCurveTo(9, -15, 0, -13); og.quadraticCurveTo(-9, -15, -19, -10);
      og.closePath(); og.fill(); og.stroke();
      // wrapped deep royal-blue & gold grip
      og.fillStyle = '#142a66'; og.strokeStyle = '#5c3606'; og.lineWidth = 1.6;
      og.beginPath(); og.roundRect(-4.2, -41, 8.4, 22, 2); og.fill(); og.stroke();
      og.strokeStyle = '#ffd95e'; og.lineWidth = 1.3;
      for (let ry = -37; ry <= -22; ry += 4.5) { og.beginPath(); og.moveTo(-3.8, ry); og.lineTo(3.8, ry - 2.2); og.stroke(); }
      // jeweled golden pommel
      og.fillStyle = '#ffd04a'; og.strokeStyle = '#4a2802'; og.lineWidth = 1.5;
      og.beginPath(); og.moveTo(0, -50); og.lineTo(6.5, -44); og.lineTo(0, -38); og.lineTo(-6.5, -44); og.closePath(); og.fill(); og.stroke();
      // center sapphire jewel on crossguard
      og.fillStyle = '#38d8ff'; og.strokeStyle = '#124670'; og.lineWidth = 0.9;
      og.beginPath(); og.arc(0, -17, 3.0, 0, 6.283); og.fill(); og.stroke();
      og.restore();
      // golden star-glint on the pommel
      gg.save(); gg.translate(sx, sy); gg.rotate(ang - Math.PI / 2); gg.scale(sc, sc);
      gg.strokeStyle = 'rgba(255,250,210,.95)'; gg.lineWidth = 1.5;
      gg.beginPath(); gg.moveTo(-10, -44); gg.lineTo(10, -44); gg.moveTo(0, -54); gg.lineTo(0, -34); gg.stroke();
      gg.restore();
    };
    for (const s of stabs) if (s.hilt) paintSwordHilt(s.x, s.y, s.ang, s.sc);
    // keep both rank corners completely clean
    for (const g2 of [og, gg]) {
      g2.save(); g2.globalCompositeOperation = 'destination-out';
      for (const [cx, cy] of [[24, 34], [CW - 24, CH - 34]]) {
        const cg = g2.createRadialGradient(cx, cy, 18, cx, cy, 48);
        cg.addColorStop(0, 'rgba(0,0,0,1)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
        g2.fillStyle = cg; g2.fillRect(0, 0, CW, CH);
      }
      g2.restore();
    }
  }
  return { mask, ov, gl, rt, ...Object.fromEntries(extra.map((canvas, i) => ['ex' + i, canvas])) };
}
