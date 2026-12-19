// ---- the showdown: the row's strongest hand sends a creature to strike the weakest, and the screen follows it ----
const reduceFx = () => ui.calm || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);   // no big effects for calm mode or a phone set to reduce motion
const atkHeld = new Set();   // losers whose verdict is still being held back until the creature arrives
const ATK_STYLES = ['dragon', 'eagle', 'thunder', 'comet', 'meteors', 'shark', 'ninja', 'blackhole', 'fist', 'ice', 'cannon', 'ufo', 'katana', 'kitsune', 'wolf', 'cards', 'kraken', 'swords'];
// Ease into the attack framing instead of moving a large fraction on the first frame.
async function panAttackCamera(docY, height, tween) {
  const start = window.scrollY;
  const visibleY = docY - start;
  if (visibleY >= height * .25 && visibleY <= height * .7) return;
  // the animated table is framed on screen already: only pan for a target that is actually out of view
  // (on a landscape phone the whole table fills the screen, and re-centring pushed your own hand off the bottom)
  if (typeof tableMode === 'function' && tableMode() && document.querySelector('.stage.armode .arena') && visibleY >= (height > 520 ? 80 : 36) && visibleY <= height - 24) return;
  const end = Math.max(0, Math.min(document.documentElement.scrollHeight - height, docY - height * .45));
  if (Math.abs(end - start) < 4) return;
  const duration = Math.min(1000, Math.max(650, Math.abs(end - start) * .7));
  await tween(duration, (progress) => {
    const eased = progress * progress * (3 - 2 * progress);
    window.scrollTo({ top: start + (end - start) * eased, behavior: 'instant' });
  });
}
function strengthOf(res, e) {   // bigger = stronger, for whatever that row rewards
  if (res.row === 0) return e.val;
  if (res.row === 1) return -e.val;
  if (res.row === 2) return e.bust ? -100 - e.total : e.total;
  return HAND_RANK.indexOf(e.hand);
}
function championsOf(res) {
  const ent = (res && res.entries) || [];
  const champ = ent.reduce((a, e) => (!a || strengthOf(res, e) > strengthOf(res, a) ? e : a), null);
  if (!champ) return [];
  const best = strengthOf(res, champ), losers = res.losers || [];
  const tied = ent.filter((e) => strengthOf(res, e) === best && !losers.includes(e.id));
  return tied.length ? tied : [champ];
}
function attackTierOf(res) {
  const n = championsOf(res).length;
  return n >= 3 ? 3 : n === 2 ? 2 : 1;
}
// ---- a small canvas engine for the showdown: additive fire and sparks, smoke, jagged lightning, slashes and shockwaves ----
function atkEngine(host = document.body) {
  const W = window.innerWidth, H = window.innerHeight;
  // soft glows and particles do not need the phone's full pixel density: a full-screen 2-3x canvas blended additively
  // and uploaded every frame was the heaviest part of the battle on phones
  // Cap the backing store even on high-DPI tablets. Keep CSS coordinates unchanged.
  const dpr = Math.min(1.25, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(1200000 / (W * H))));
  const cv = document.createElement('canvas'); cv.className = 'atkcv'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;z-index:${host === document.body ? 81 : 5}`;
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const parts = [], bolts = [], rings = [], slashes = [], beams = [], layers = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const sprites = new Map();
  const sprite = (c) => {   // a soft glowing dot in that colour, drawn once and reused
    const key = ((c[0] >> 4) << 8) | ((c[1] >> 4) << 4) | (c[2] >> 4);
    let s = sprites.get(key);
    if (!s) { s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${c[0]|0},${c[1]|0},${c[2]|0},1)`); gr.addColorStop(0.35, `rgba(${c[0]|0},${c[1]|0},${c[2]|0},.55)`); gr.addColorStop(1, `rgba(${c[0]|0},${c[1]|0},${c[2]|0},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); sprites.set(key, s); }
    return s;
  };
  // The interpolated color is consumed immediately. Reuse its storage across particles.
  const rgb = [0, 0, 0];
  const mix = (a, b, k) => {
    for (let i = 0; i < 3; i++) rgb[i] = a[i] + (b[i] - a[i]) * k;
    return rgb;
  };
  // the battle runs on its own clock: a hit freezes it (hit-stop), then it eases back from slow motion,
  // so creatures, tweens and particles all stop together on impact instead of only the sparks pausing
  let frozen = 0, slowLeft = 0, slowMax = 1, clock = 0, alive = true, last = performance.now(), dirty = false, stoppedAt = 0, heldFrame = false, ema = 16, lite = false;
  const emit = (o) => {
    if (lite && o.add !== false && Math.random() < 0.45) return;
    const p = { x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0.98, life: 600, s: 8, s1: 0, col: [255, 170, 60], col1: [150, 30, 0], a: 1, add: true, ...o };
    p.max = p.life;
    parts.push(p);
    if (parts.length > (lite ? 320 : 700)) parts.shift();
  };
  // one jagged line from a to b (midpoint displacement)
  const jag = (x0, y0, x1, y1, disp, depth = 5) => {
    let pts = [[x0, y0], [x1, y1]];
    for (let d = 0; d < depth; d++) { const n = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = by - ay, dy = ax - bx, l = Math.hypot(dx, dy) || 1; const o = rnd(-disp, disp); n.push(pts[i], [mx + (dx / l) * o, my + (dy / l) * o]); } n.push(pts[pts.length - 1]); pts = n; disp *= 0.55; }
    return pts;
  };
  const api = {
    W, H, cv, rnd, emit,
    freeze(ms) {
      if (!(ms > 0)) return;
      heldFrame = false; frozen = Math.max(frozen, ms); slowMax = slowLeft = Math.round(ms * 1.8);
      // DOM pieces of the battle (creatures, badges, pops) hold still for the hit-stop too
      try { const list = host.getAnimations({ subtree: true }).filter((a) => a.playState === 'running'); list.forEach((a) => a.pause()); setTimeout(() => list.forEach((a) => { try { a.play(); } catch {} }), ms); } catch {}
    },
    now() { return alive ? clock : clock + (performance.now() - stoppedAt); },
    // a burst of particles (fire, sparks, debris...)
    burst(x, y, n, o = {}) { const { spd = [80, 380], life = [400, 900], s = [6, 18], col = [255, 190, 70], col1 = [160, 30, 0], g = 120, add = true, up = 0, streak = s[1] <= 6 } = o; for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(spd[0], spd[1]); emit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g, life: rnd(life[0], life[1]), s: rnd(s[0], s[1]), s1: 0, col, col1, add, drag: 0.94, streak }); } },
    // a stream of flame from (x,y) heading along (dx,dy)
    flame(x, y, dx, dy, n = 6, o = {}) { const { spd = 700, spread = 0.2, size = [14, 30], life = [260, 520], col = [255, 235, 140], col1 = [200, 40, 0] } = o; const a0 = Math.atan2(dy, dx); for (let i = 0; i < n; i++) { const a = a0 + rnd(-spread, spread), v = spd * rnd(0.6, 1.1); emit({ x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: -60, life: rnd(life[0], life[1]), s: rnd(size[0] * 0.6, size[0]), s1: rnd(size[1] * 0.8, size[1]), col, col1, drag: 0.96 }); } },
    smoke(x, y, n, o = {}) { const { size = [26, 60], life = [900, 1600] } = o; for (let i = 0; i < n; i++) emit({ x: x + rnd(-30, 30), y: y + rnd(-20, 20), vx: rnd(-40, 40), vy: rnd(-90, -20), g: -20, life: rnd(life[0], life[1]), s: size[0], s1: size[1] * rnd(0.8, 1.4), col: [70, 66, 78], col1: [30, 28, 36], a: 0.55, add: false, drag: 0.97 }); },
    embers(x0, y0, w, h, n = 24) { for (let i = 0; i < n; i++) emit({ x: x0 + rnd(0, w), y: y0 + rnd(0, h), vx: rnd(-30, 30), vy: rnd(-160, -50), g: -10, life: rnd(700, 1500), s: rnd(2, 5), s1: 0, col: [255, 200, 90], col1: [255, 80, 20], drag: 0.99 }); },
    ring(x, y, r1, col, ms = 520, w = 6) { rings.push({ x, y, r1, col, life: ms, max: ms, w }); },
    bolt(x0, y0, x1, y1, o = {}) { const { w = 7, ms = 300, branches = 3, col = [190, 215, 255] } = o; bolts.push({ x0, y0, x1, y1, w, col, life: ms, max: ms, branches, pts: jag(x0, y0, x1, y1, Math.hypot(x1 - x0, y1 - y0) * 0.12), subs: [], next: 0 }); },
    slash(x, y, ang, len, o = {}) { const { ms = 420, col = [210, 235, 255], w = 14 } = o; slashes.push({ x, y, ang, len, col, w, life: ms, max: ms }); },
    beam(x0, y0, x1, y1, o = {}) { const { w = 26, col = [255, 190, 70], ms = 80 } = o; beams.push({ x0, y0, x1, y1, w, col, life: ms, max: ms }); },
    speed(x, y, dx, dy, n = 4) { const l = Math.hypot(dx, dy) || 1; for (let i = 0; i < n; i++) { emit({ x: x + rnd(-90, 90), y: y + rnd(-90, 90), vx: (-dx / l) * 900, vy: (-dy / l) * 900, g: 0, life: 260, s: 3, s1: 1, col: [230, 240, 255], col1: [150, 190, 255], drag: 1 }); } },
    // the big one: a fireball with a flash, shockwaves, sparks, smoke and embers
    explosion(x, y, power = 1, pal = null) { const c0 = pal ? pal[0] : [255, 200, 80], c1 = pal ? pal[1] : [190, 30, 0], cr = pal ? pal[2] : [255, 220, 140]; api.burst(x, y, 4, { spd: [0, 30], life: [90, 170], s: [55 * power, 95 * power], col: [255, 250, 235], col1: c0, g: 0 }); api.burst(x, y, 46 * power, { spd: [120, 560], life: [500, 1100], s: [14, 34], col: c0, col1: c1, g: 160 }); api.burst(x, y, 30 * power, { spd: [200, 700], life: [350, 800], s: [2, 5], col: [255, 245, 220], col1: c0, g: 260 }); api.smoke(x, y, 12 * power); api.ring(x, y, 220 * power, cr, 560, 10); api.ring(x, y, 140 * power, c0, 420, 6); api.debris(x, y, Math.round(9 * power)); if (power >= 1.2) api.chroma(x, y, 150 * power); },
    // Flying creatures draw before the other effect layers.
    trailLayer(fn) { fn.trail = true; return api.layer(fn); },
    layer(fn) { layers.push(fn); return () => { const i = layers.indexOf(fn); if (i >= 0) layers.splice(i, 1); }; },   // draw anything each frame, under the particles
    // card-paper and stone chips that tumble and fall (not glowing): sells the weight of a hit
    debris(x, y, n, o = {}) { const { spd = [160, 520], col = [[246, 240, 226], [214, 52, 64], [40, 36, 52]], size = [4, 11], up = 220 } = o; for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(spd[0], spd[1]), c = col[i % col.length]; emit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g: 1100, life: rnd(650, 1150), s: rnd(size[0], size[1]), s1: 0, col: c, col1: c, add: false, drag: 0.985, shard: true, rot: rnd(0, 6.283), spin: rnd(-14, 14), asp: rnd(0.35, 0.8) }); } },
    // red/cyan split ring: a quick chromatic kick on the heaviest hits
    chroma(x, y, r = 160) { rings.push({ x: x - 4, y, r1: r, col: [255, 60, 90], life: 300, max: 300, w: 7 }); rings.push({ x: x + 4, y, r1: r, col: [70, 230, 255], life: 300, max: 300, w: 7 }); },
    stop() { alive = false; stoppedAt = performance.now(); cv.remove(); },
  };
  function step(p, dt) { p.life -= dt; if (p.life <= 0) return; const f = dt / 1000; p.vx *= Math.pow(p.drag, dt / 16); p.vy *= Math.pow(p.drag, dt / 16); p.vy += p.g * f; p.x += p.vx * f; p.y += p.vy * f; if (p.shard) p.rot += p.spin * f; }
  function draw(p) {
    if (p.streak || p.shard) {   // sparks stretch along their motion (motion blur); chips are small tumbling slivers
      const k = 1 - p.life / p.max, c = mix(p.col, p.col1, Math.min(1, k * 1.4)), al = Math.max(0, p.a * (1 - k));
      if (p.shard) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${al})`; ctx.fillRect(-p.s / 2, -p.s * p.asp / 2, p.s, p.s * p.asp); ctx.restore(); return; }
      const v = Math.hypot(p.vx, p.vy), len = Math.min(46, Math.max(p.s * 2, v * 0.045)), ux = v ? p.vx / v : 0, uy = v ? p.vy / v : 0;
      ctx.strokeStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${al})`; ctx.lineWidth = Math.max(1, p.s * (1 - k * 0.6)); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - ux * len, p.y - uy * len); ctx.stroke(); return;
    }
    const k = 1 - p.life / p.max, size = Math.max(0.5, p.s + (p.s1 - p.s) * k), c = mix(p.col, p.col1, Math.min(1, k * 1.4)); ctx.globalAlpha = Math.max(0, p.a * Math.pow(1 - k, p.add ? 1.2 : 0.8)); ctx.drawImage(sprite(c), p.x - size, p.y - size, size * 2, size * 2); ctx.globalAlpha = 1; }
  const loop = (now) => {
    if (!alive) return;
    const raw = Math.max(0, Math.min(100, now - last)); last = now;
    // dynamic quality: if this phone starts dropping frames, the extras (higher resolution, half the glow particles) switch off for the rest of the battle
    ema += (raw - ema) * 0.08; if (!lite && ema > 23) {
      lite = true;
      if (dpr > 1) { cv.width = W; cv.height = H; heldFrame = false; } // resizing also resets the transform
    }
    let dt = Math.min(48, raw), scale = 1;   // physics steps stay small; the clock keeps real time on slow phones
    if (frozen > 0) { frozen -= raw; scale = 0; }
    else if (slowLeft > 0) { const q = 1 - slowLeft / slowMax; slowLeft -= raw; scale = 0.3 + 0.7 * q * q; }   // ease back out of slow motion
    dt *= scale; clock += raw * scale;
    // Paint the moment of contact once. Replaying the same paths during hit-stop
    // wastes a full frame and lets time-based details creep through the pause.
    if (!scale && heldFrame) { requestAnimationFrame(loop); return; }
    heldFrame = !scale;
    // nothing to draw and nothing left on the canvas: skip the frame (no clear, no upload)
    const busy = layers.length || parts.length || bolts.length || rings.length || slashes.length || beams.length;
    if (!busy && !dirty) { requestAnimationFrame(loop); return; }
    dirty = !!busy;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    for (const fn of layers) if (fn.trail) { ctx.save(); try { fn(ctx); } catch {} ctx.restore(); }
    for (const fn of layers) if (!fn.trail) { ctx.save(); try { fn(ctx); } catch {} ctx.restore(); }
    // Compact once, then draw smoke behind the sparks. Skip offscreen sprite
    // creation and blending, but keep moving particles that can return to view.
    let live = 0;
    for (const p of parts) {
      step(p, dt);
      if (p.life <= 0) continue;
      parts[live++] = p;
      const pad = Math.max(p.s, p.s1, p.streak ? 46 : 0);
      p.visible = p.x >= -pad && p.x <= W + pad && p.y >= -pad && p.y <= H + pad;
    }
    parts.length = live;
    for (let i = live - 1; i >= 0; i--) if (parts[i].visible && !parts[i].add) draw(parts[i]);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = live - 1; i >= 0; i--) if (parts[i].visible && parts[i].add) draw(parts[i]);
    for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; b.life -= dt; if (b.life <= 0) { beams.splice(i, 1); continue; } const k = b.life / b.max; ctx.lineCap = 'round'; for (const [ww, al, cc] of [[b.w * 2.2, 0.18, b.col], [b.w, 0.5, b.col], [b.w * 0.4, 0.95, [255, 250, 230]]]) { ctx.strokeStyle = `rgba(${cc[0]},${cc[1]},${cc[2]},${al * k})`; ctx.lineWidth = ww; ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke(); } }
    for (let i = bolts.length - 1; i >= 0; i--) {   // lightning re-jags a few times so it flickers
      const b = bolts[i]; b.life -= dt; if (b.life <= 0) { bolts.splice(i, 1); continue; }
      b.next -= dt; if (b.next <= 0) { b.next = 55; b.pts = jag(b.x0, b.y0, b.x1, b.y1, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) * 0.12); b.subs = []; for (let s = 0; s < b.branches; s++) { const from = b.pts[Math.floor(rnd(4, b.pts.length - 4))]; const a = Math.atan2(b.y1 - b.y0, b.x1 - b.x0) + rnd(-1.1, 1.1), l = rnd(60, 160); b.subs.push(jag(from[0], from[1], from[0] + Math.cos(a) * l, from[1] + Math.sin(a) * l, l * 0.2, 4)); } }
      const k = Math.min(1, b.life / (b.max * 0.5)), line = (pts, w, al, c) => { ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${al * k})`; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); };
      line(b.pts, b.w * 3.2, 0.16, b.col); line(b.pts, b.w * 1.4, 0.5, b.col); line(b.pts, b.w * 0.5, 1, [255, 255, 255]);
      for (const sp of b.subs) { line(sp, b.w * 0.9, 0.45, b.col); line(sp, b.w * 0.3, 0.9, [255, 255, 255]); }
    }
    for (let i = slashes.length - 1; i >= 0; i--) {   // a bright crescent that sweeps across and fades
      const s = slashes[i]; s.life -= dt; if (s.life <= 0) { slashes.splice(i, 1); continue; }
      const k = 1 - s.life / s.max, reveal = Math.min(1, k / 0.35), fade = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65;
      const ca = Math.cos(s.ang), sa = Math.sin(s.ang), x0 = s.x - ca * s.len / 2, y0 = s.y - sa * s.len / 2, bend = s.len * 0.18;
      const pt = (t) => { const u = 1 - t, cx = s.x - sa * bend, cy = s.y + ca * bend; return [u * u * x0 + 2 * u * t * cx + t * t * (x0 + ca * s.len), u * u * y0 + 2 * u * t * cy + t * t * (y0 + sa * s.len)]; };
      for (const [ww, al, cc] of [[s.w * 2.4, 0.22, s.col], [s.w, 0.6, s.col], [s.w * 0.35, 1, [255, 255, 255]]]) { ctx.strokeStyle = `rgba(${cc[0]},${cc[1]},${cc[2]},${al * fade})`; ctx.lineWidth = ww; ctx.lineCap = 'round'; ctx.beginPath(); for (let j = 0; j <= 18; j++) { const q = pt((j / 18) * reveal); j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); }
    }
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.life -= dt; if (r.life <= 0) { rings.splice(i, 1); continue; } const k = 1 - r.life / r.max, e = 1 - Math.pow(1 - k, 3); ctx.strokeStyle = `rgba(${r.col[0]},${r.col[1]},${r.col[2]},${(1 - k) * 0.9})`; ctx.lineWidth = Math.max(1, r.w * (1 - k)); ctx.beginPath(); ctx.arc(r.x, r.y, r.r1 * e, 0, 6.283); ctx.stroke(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  (host || document.body).append(cv);
  return api;
}


// ---- hand-drawn showdown props (canvas): a black hole with accretion disk, a flying saucer, a shark and a war hammer ----
// pre-drawn accretion-disk bands for the black hole (drawn once per tier and front/back half at a reference size)
const BH_REF = 150, bhCache = new Map();
function bhBands(tier, front) {
  const key = tier + (front ? 'f' : 'b');
  let c = bhCache.get(key);
  if (c) return c;
  const R = BH_REF, half = Math.ceil(R * 2.9);
  c = document.createElement('canvas'); c.width = half * 2; c.height = Math.ceil(half * 0.3) * 2 + 8;
  const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(1, 0.3); g.globalCompositeOperation = 'lighter';
  const bands = tier === 3 ? 56 : 48;
  for (let i = 0; i < bands; i++) {
      const q = i / (bands - 1), r = R * (1.06 + q * (tier === 3 ? 1.7 : tier === 2 ? 1.55 : 1.4)), a0 = Math.pow(1 - q, 1.15) * (tier >= 2 ? 0.72 : 0.6), gg = g.createLinearGradient(-r, 0, r, 0);
      if (tier === 3) {
        gg.addColorStop(0, `rgba(255,${245 - q * 80 | 0},${190 + q * 65 | 0},${a0})`);
        gg.addColorStop(0.45, `rgba(${130 + q * 80 | 0},${210 - q * 90 | 0},255,${a0 * 0.58})`);
        gg.addColorStop(1, `rgba(215,90,255,${a0 * 0.45})`);
      } else if (tier === 2) {
        gg.addColorStop(0, `rgba(255,${235 - q * 95 | 0},${170 - q * 90 | 0},${a0})`);
        gg.addColorStop(0.5, `rgba(255,${80 + q * 40 | 0},${165 + q * 50 | 0},${a0 * 0.5})`);
        gg.addColorStop(1, `rgba(210,70,255,${a0 * 0.38})`);
      } else {
        gg.addColorStop(0, `rgba(255,${230 - q * 130 | 0},${150 - q * 110 | 0},${a0})`); gg.addColorStop(0.5, `rgba(255,${120 - q * 60 | 0},${50 + q * 40 | 0},${a0 * 0.4})`); gg.addColorStop(1, `rgba(170,70,255,${a0 * 0.3})`);
      }
      g.strokeStyle = gg; g.lineWidth = R * 0.052; g.beginPath(); g.arc(0, 0, r, front ? 0 : Math.PI, front ? Math.PI : 6.283); g.stroke();
    }
  bhCache.set(key, c);
  return c;
}
function paintBlackHole(g, x, y, R, rot, a, tier = 1) {
  g.save(); g.globalAlpha = a; g.translate(x, y);
  const halo0 = tier === 3 ? 'rgba(190,120,255,.7)' : tier === 2 ? 'rgba(255,110,190,.6)' : 'rgba(120,70,255,.5)';
  const halo1 = tier === 3 ? 'rgba(60,180,255,.28)' : tier === 2 ? 'rgba(140,25,110,.26)' : 'rgba(60,20,150,.2)';
  let gr = g.createRadialGradient(0, 0, R * 0.5, 0, 0, R * (tier === 3 ? 3.8 : tier === 2 ? 3.5 : 3.2)); gr.addColorStop(0, halo0); gr.addColorStop(0.45, halo1); gr.addColorStop(1, 'rgba(20,0,60,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R * (tier === 3 ? 3.8 : tier === 2 ? 3.5 : 3.2), 0, 6.283); g.fill();
  // relativistic polar jets for Tier 2 (binary quasar) and Tier 3 (supermassive singularity)
  if (tier >= 2) {
    g.save(); g.rotate(-0.3); g.globalCompositeOperation = 'lighter';
    const jetL = R * (tier === 3 ? 4.4 : 3.1), jetW = R * (tier === 3 ? 0.42 : 0.28);
    for (const dir of [-1, 1]) {
      const jg = g.createLinearGradient(0, 0, 0, dir * jetL);
      jg.addColorStop(0, tier === 3 ? 'rgba(255,250,255,.95)' : 'rgba(255,220,245,.88)');
      jg.addColorStop(0.35, tier === 3 ? 'rgba(130,220,255,.65)' : 'rgba(255,110,190,.55)');
      jg.addColorStop(1, 'rgba(120,60,255,0)');
      g.fillStyle = jg; g.beginPath(); g.moveTo(-jetW * 0.25, 0); g.lineTo(-jetW, dir * jetL); g.lineTo(jetW, dir * jetL); g.lineTo(jetW * 0.25, 0); g.closePath(); g.fill();
    }
    g.restore();
  }
  const disk = (front) => {
    g.save(); g.rotate(-0.3); g.globalCompositeOperation = 'lighter';
    // the 48-56 gradient bands never change with the spin: they come pre-drawn (once per tier and half) and are scaled to size
    const img = bhBands(tier, front), kk = R / BH_REF; g.drawImage(img, -img.width / 2 * kk, -img.height / 2 * kk, img.width * kk, img.height * kk);
    g.scale(1, 0.3);
    const knots = tier === 3 ? 20 : tier === 2 ? 16 : 14;
    for (let k = 0; k < knots; k++) {   // glowing knots of matter orbiting in the disk
      const ang = rot * (1.6 - k * 0.04) + k * 0.9, r = R * (1.15 + (k % 5) * 0.28), px = Math.cos(ang) * r, py = Math.sin(ang) * r;
      if ((py > 0) !== front) continue; const kg = g.createRadialGradient(px, py, 0, px, py, R * 0.24); kg.addColorStop(0, tier === 3 ? 'rgba(220,250,255,.95)' : 'rgba(255,240,210,.9)'); kg.addColorStop(1, tier === 3 ? 'rgba(170,110,255,0)' : 'rgba(255,140,60,0)'); g.fillStyle = kg; g.beginPath(); g.arc(px, py, R * 0.24, 0, 6.283); g.fill();
    }
    g.restore();
  };
  disk(false);
  g.globalCompositeOperation = 'source-over';
  const hg = g.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 1.18); hg.addColorStop(0, 'rgba(0,0,0,1)'); hg.addColorStop(0.7, 'rgba(0,0,0,.9)'); hg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = hg; g.beginPath(); g.arc(0, 0, R * 1.18, 0, 6.283); g.fill();
  g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.fill();
  g.globalCompositeOperation = 'lighter';
  const ring = g.createRadialGradient(0, 0, R * 0.95, 0, 0, R * (tier === 3 ? 1.32 : 1.22)); ring.addColorStop(0, 'rgba(255,255,255,0)'); ring.addColorStop(0.35, tier === 3 ? 'rgba(220,250,255,.98)' : 'rgba(255,235,190,.95)'); ring.addColorStop(1, tier === 3 ? 'rgba(170,100,255,0)' : 'rgba(255,150,80,0)'); g.fillStyle = ring; g.beginPath(); g.arc(0, 0, R * (tier === 3 ? 1.32 : 1.22), 0, 6.283); g.fill();   // the photon ring
  if (tier === 3) {
    // gravitational lensing Einstein ring around the outer halo
    g.strokeStyle = 'rgba(210,240,255,.45)'; g.lineWidth = R * 0.05; g.beginPath(); g.arc(0, 0, R * 1.72, 0, 6.283); g.stroke();
  }
  g.save(); g.rotate(-0.3); const lg = g.createLinearGradient(-R * 1.5, 0, R * 1.5, 0); lg.addColorStop(0, tier === 3 ? 'rgba(210,245,255,.95)' : 'rgba(255,240,200,.85)'); lg.addColorStop(0.5, tier === 2 ? 'rgba(255,110,190,.75)' : tier === 3 ? 'rgba(255,215,120,.8)' : 'rgba(255,170,90,.6)'); lg.addColorStop(1, 'rgba(190,100,255,.45)'); g.strokeStyle = lg; g.lineWidth = R * (tier >= 2 ? 0.14 : 0.11); g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, R * 1.2, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.restore();   // the far side of the disk, bent over the top
  g.globalCompositeOperation = 'source-over'; disk(true);
  g.restore();
}
function paintUfo(g, x, y, s, rot, t, ch = 0, tier = 1) {
  // a sleek saucer (Tier 1), gilded crimson-gold Dreadnought (Tier 2), or celestial obsidian-violet Galactic Mothership (Tier 3)
  g.save(); g.translate(x, y); g.rotate(rot * 0.0174533); g.scale(s, s);
  const pulse = 0.5 + 0.5 * Math.sin(t / 160);
  const auraCol = tier === 3 ? '190,130,255' : tier === 2 ? '255,190,80' : '110,255,210';
  const rimCol = tier === 3 ? '160,230,255' : tier === 2 ? '255,145,70' : '120,255,215';
  // soft light it throws downward
  const glow = g.createRadialGradient(0, 30, 6, 0, 30, tier >= 2 ? 132 : 110); glow.addColorStop(0, `rgba(${auraCol},${0.36 + 0.18 * ch})`); glow.addColorStop(1, `rgba(${auraCol},0)`); g.fillStyle = glow; g.beginPath(); g.ellipse(0, 30, tier >= 2 ? 132 : 112, tier >= 2 ? 54 : 46, 0, 0, 6.283); g.fill();
  // Tier 3 rotating celestial energy ring around the mothership
  if (tier === 3) {
    g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,220,130,${0.48 + 0.25 * pulse})`; g.lineWidth = 3.2; g.setLineDash([14, 9]); g.lineDashOffset = -(t * 0.08);
    g.beginPath(); g.ellipse(0, 8, 118, 28, 0, 0, 6.283); g.stroke(); g.setLineDash([]); g.restore();
  }
  // underside
  const ug = g.createLinearGradient(0, 6, 0, 34); ug.addColorStop(0, tier === 3 ? '#2c1e4a' : tier === 2 ? '#4d2326' : '#3d4658'); ug.addColorStop(1, '#10121e'); g.fillStyle = ug; g.beginPath(); g.ellipse(0, 12, tier >= 2 ? 92 : 84, 21, 0, 0, Math.PI); g.closePath(); g.fill();
  g.strokeStyle = tier >= 2 ? 'rgba(255,215,120,.38)' : 'rgba(150,170,200,.25)'; g.lineWidth = 1.2; for (const rr of [62, 44]) { g.beginPath(); g.ellipse(0, 14, rr, rr * 0.24, 0, 0.1, Math.PI - 0.1); g.stroke(); }
  // the engine core, brighter while it charges
  const cr = 15 + 3 * pulse + 10 * ch + (tier - 1) * 4, cg = g.createRadialGradient(0, 26, 0, 0, 26, cr * 1.9); cg.addColorStop(0, 'rgba(255,255,255,1)'); cg.addColorStop(0.3, `rgba(${auraCol},${0.88 + 0.12 * ch})`); cg.addColorStop(1, `rgba(${auraCol},0)`);
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = cg; g.beginPath(); g.ellipse(0, 26, cr * 1.9, cr * 0.75, 0, 0, 6.283); g.fill(); g.restore();
  g.fillStyle = '#0d121c'; g.beginPath(); g.ellipse(0, 24, 22, 6, 0, 0, 6.283); g.fill(); g.fillStyle = `rgba(${auraCol},${0.8 + 0.2 * pulse})`; g.beginPath(); g.ellipse(0, 25, 16, 3.6, 0, 0, 6.283); g.fill();
  // Tier 2/3 twin wing emitter pods
  if (tier >= 2) {
    for (const sx of [-1, 1]) {
      g.fillStyle = tier === 3 ? '#2c1e4a' : '#4a1b1f'; g.beginPath(); g.ellipse(sx * 78, 17, 15, 7, sx * 0.18, 0, 6.283); g.fill();
      g.fillStyle = tier === 3 ? '#a0e8ff' : '#ffd260'; g.beginPath(); g.ellipse(sx * 78, 20, 8, 3, 0, 0, 6.283); g.fill();
    }
  }
  // the top hull: a lens of brushed metal (or gilded crimson / royal obsidian)
  const hw = tier === 3 ? 104 : tier === 2 ? 98 : 92;
  const hull = () => { g.beginPath(); g.moveTo(-hw, 10); g.bezierCurveTo(-hw * 0.76, -6, -hw * 0.39, -18, 0, -19); g.bezierCurveTo(hw * 0.39, -18, hw * 0.76, -6, hw, 10); g.bezierCurveTo(hw * 0.65, 17, -hw * 0.65, 17, -hw, 10); g.closePath(); };
  const hg = g.createLinearGradient(0, -20, 0, 16);
  if (tier === 3) { hg.addColorStop(0, '#f3dcff'); hg.addColorStop(0.35, '#8654db'); hg.addColorStop(0.75, '#351c6e'); hg.addColorStop(1, '#160a30'); }
  else if (tier === 2) { hg.addColorStop(0, '#ffe4a8'); hg.addColorStop(0.38, '#d45a3a'); hg.addColorStop(0.76, '#6e1d22'); hg.addColorStop(1, '#2b0b10'); }
  else { hg.addColorStop(0, '#f4f7fc'); hg.addColorStop(0.45, '#b9c4d4'); hg.addColorStop(0.8, '#7a879b'); hg.addColorStop(1, '#4a5466'); }
  g.fillStyle = hg; hull(); g.fill();
  g.save(); hull(); g.clip();
  const sp = g.createLinearGradient(-hw, 0, hw, 0); sp.addColorStop(0, 'rgba(255,255,255,0)'); sp.addColorStop(0.3, 'rgba(255,255,255,.55)'); sp.addColorStop(0.38, 'rgba(255,255,255,0)'); sp.addColorStop(0.7, 'rgba(255,255,255,.2)'); sp.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sp; g.fillRect(-hw - 3, -22, hw * 2 + 6, 40);
  g.strokeStyle = tier >= 2 ? 'rgba(255,220,130,.38)' : 'rgba(40,52,70,.35)'; g.lineWidth = 1.1; for (let i = -5; i <= 5; i++) { if (!i) continue; const bx = i * 16; g.beginPath(); g.moveTo(bx * 0.35, -17); g.quadraticCurveTo(bx * 0.8, -6, bx * 1.12, 14); g.stroke(); }
  g.strokeStyle = tier >= 2 ? 'rgba(255,220,130,.35)' : 'rgba(40,52,70,.3)'; g.beginPath(); g.ellipse(0, 2, 70, 9, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  g.restore();
  // a bright machined rim
  g.strokeStyle = tier >= 2 ? 'rgba(255,226,135,.92)' : 'rgba(255,255,255,.85)'; g.lineWidth = tier >= 2 ? 2.2 : 1.6; g.beginPath(); g.moveTo(-hw + 2, 10); g.bezierCurveTo(-hw * 0.65, 16.5, hw * 0.65, 16.5, hw - 2, 10); g.stroke();
  g.strokeStyle = 'rgba(20,28,40,.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-hw + 2, 11.6); g.bezierCurveTo(-hw * 0.65, 18.2, hw * 0.65, 18.2, hw - 2, 11.6); g.stroke();
  // chasing rim lights
  g.save(); g.globalCompositeOperation = 'lighter';
  const nLights = tier === 3 ? 13 : 11;
  for (let i = 0; i < nLights; i++) {
    const u = -0.86 + i * (1.72 / (nLights - 1)), lx = u * (hw - 4), ly = 10 + 5.5 * (1 - u * u), head = ((t / (95 - 50 * ch)) % nLights + nLights) % nLights, d = Math.min(Math.abs(i - head), nLights - Math.abs(i - head)), on = Math.max(0, 1 - d / 2.2);
    const lr = 3.2 + 4 * on, lg = g.createRadialGradient(lx, ly, 0, lx, ly, lr * 2); lg.addColorStop(0, `rgba(255,255,255,${0.55 + 0.45 * on})`); lg.addColorStop(0.35, `rgba(${rimCol},${0.45 + 0.5 * on})`); lg.addColorStop(1, `rgba(${rimCol},0)`); g.fillStyle = lg; g.beginPath(); g.arc(lx, ly, lr * 2, 0, 6.283); g.fill();
  }
  g.restore();
  // dome collar
  const cl = g.createLinearGradient(0, -24, 0, -14); cl.addColorStop(0, tier >= 2 ? '#ffe599' : '#dfe6f0'); cl.addColorStop(1, tier >= 2 ? '#9c6816' : '#5c677a'); g.fillStyle = cl; g.beginPath(); g.ellipse(0, -18, 38, 7, 0, 0, 6.283); g.fill();
  // the dome: smoked glass, a faint pilot, reflections
  const dome = () => { g.beginPath(); g.moveTo(-33, -19); g.bezierCurveTo(-33, -46, -18, -58, 0, -58); g.bezierCurveTo(18, -58, 33, -46, 33, -19); g.closePath(); };
  const dg = g.createLinearGradient(0, -58, 0, -18);
  if (tier === 3) { dg.addColorStop(0, 'rgba(130,85,220,.92)'); dg.addColorStop(1, 'rgba(26,12,62,.95)'); }
  else if (tier === 2) { dg.addColorStop(0, 'rgba(180,85,45,.92)'); dg.addColorStop(1, 'rgba(42,14,16,.95)'); }
  else { dg.addColorStop(0, 'rgba(40,110,140,.92)'); dg.addColorStop(1, 'rgba(12,36,58,.95)'); }
  g.fillStyle = dg; dome(); g.fill();
  g.save(); dome(); g.clip();
  g.fillStyle = tier === 3 ? 'rgba(215,170,255,.4)' : tier === 2 ? 'rgba(255,210,110,.38)' : 'rgba(80,200,170,.35)'; g.beginPath(); g.ellipse(0, -30, 9, 10.5, 0, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(0, -16, 15, 9, 0, Math.PI, 6.283); g.fill();
  g.fillStyle = `rgba(${auraCol},${0.75 + 0.25 * pulse})`; for (const ex of [-3.6, 3.6]) { g.beginPath(); g.ellipse(ex, -31, 2.6, 1.5, ex < 0 ? 0.5 : -0.5, 0, 6.283); g.fill(); }
  const rf = g.createLinearGradient(-30, -56, 10, -24); rf.addColorStop(0, 'rgba(255,255,255,.75)'); rf.addColorStop(0.5, 'rgba(255,255,255,.08)'); rf.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rf; g.beginPath(); g.moveTo(-27, -24); g.bezierCurveTo(-28, -44, -16, -54, -2, -55); g.bezierCurveTo(-14, -50, -21, -40, -20, -24); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(14, -47, 3.4, 1.8, 0.7, 0, 6.283); g.fill();
  g.restore();
  g.strokeStyle = tier >= 2 ? 'rgba(255,235,175,.8)' : 'rgba(200,245,255,.7)'; g.lineWidth = 1.3; dome(); g.stroke();
  // antenna (or twin/triple imperial spires for Tier 2/3)
  g.strokeStyle = tier >= 2 ? '#f4cf72' : '#9aa6b8'; g.lineWidth = 1.6;
  const tips = tier === 3 ? [[-14, -55, -20, -68], [0, -58, 0, -72], [14, -55, 20, -68]] : tier === 2 ? [[-10, -56, -14, -67], [10, -56, 14, -67]] : [[0, -58, 0, -66]];
  const at = (Math.floor(t / 320) % 2) ? 1 : 0.35;
  for (const [x0, y0, x1, y1] of tips) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.save(); g.globalCompositeOperation = 'lighter'; const ag = g.createRadialGradient(x1, y1, 0, x1, y1, 8); ag.addColorStop(0, tier === 3 ? `rgba(170,240,255,${at})` : `rgba(255,140,90,${at})`); ag.addColorStop(1, 'rgba(255,80,80,0)'); g.fillStyle = ag; g.beginPath(); g.arc(x1, y1, 8, 0, 6.283); g.fill(); g.restore();
  }
  g.restore();
}
// the bite point (where the teeth meet) sits at local (SHARK_BITE_X, SHARK_BITE_Y); half the gape at full open is about SHARK_GAPE
const SHARK_BITE_X = 112, SHARK_BITE_Y = 13, SHARK_GAPE = 27;
function paintShark(g, x, y, s, rot, flip, open, chunk = 0, tier = 1) {
  g.save(); g.translate(x, y); g.rotate(rot * 0.0174533); g.scale(s * flip, s);
  const t = performance.now();
  g.lineJoin = 'round'; g.lineCap = 'round';
  const cTop = tier === 3 ? '#15193d' : tier === 2 ? '#3e1a24' : '#2b3f58';
  const cMid = tier === 3 ? '#263878' : tier === 2 ? '#6e2836' : '#4f6c8c';
  const cLow = tier === 3 ? '#3b64a6' : tier === 2 ? '#8f4b56' : '#6f8aa6';
  const fHi = tier === 3 ? '#2c4894' : tier === 2 ? '#782a38' : '#4c6683';
  const fLo = tier === 3 ? '#101536' : tier === 2 ? '#341119' : '#26384f';
  const fin = (pts, c0, c1) => { const gr = g.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); g.quadraticCurveTo(pts[3][0], pts[3][1], pts[4][0], pts[4][1]); g.closePath(); g.fill(); };
  // Tier 2/3 glowing aura around the predator
  if (tier >= 2) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const ag = g.createRadialGradient(0, 0, 20, 0, 0, 175);
    ag.addColorStop(0, tier === 3 ? 'rgba(80,235,255,.32)' : 'rgba(255,100,70,.28)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ag; g.beginPath(); g.ellipse(0, 0, 175, 80, 0, 0, 6.283); g.fill(); g.restore();
  }
  // tail (the upper lobe longer), sweeping slightly
  const sw = Math.sin(t / 120) * 4;
  fin([[-126, -2], [-150, -30], [-188, -66 + sw], [-160, -26], [-142, 0]], fHi, fLo);
  fin([[-136, 2], [-152, 16], [-172, 36 + sw * 0.6], [-152, 14], [-128, 6]], fHi, fLo);
  // second dorsal and pelvic fins, far side pectoral
  fin([[-84, -22], [-92, -36], [-102, -38], [-96, -26], [-94, -18]], fHi, fLo);
  fin([[-70, 20], [-82, 34], [-96, 38], [-88, 26], [-84, 18]], fHi, fLo);
  // body: a torpedo, countershaded
  const body = () => { g.beginPath(); g.moveTo(132, 6); g.bezierCurveTo(124, -14, 92, -32, 40, -38); g.bezierCurveTo(-20, -42, -80, -28, -132, -2); g.lineTo(-132, 4); g.bezierCurveTo(-80, 22, -20, 32, 40, 32); g.bezierCurveTo(84, 30, 116, 22, 132, 6); g.closePath(); };
  const bg = g.createLinearGradient(0, -40, 0, 20); bg.addColorStop(0, cTop); bg.addColorStop(0.5, cMid); bg.addColorStop(1, cLow); g.fillStyle = bg; body(); g.fill();
  g.save(); body(); g.clip();
  g.fillStyle = tier === 3 ? '#d8f6ff' : tier === 2 ? '#f7e6de' : '#eef3f8'; g.beginPath(); g.moveTo(140, 8); g.bezierCurveTo(90, 4, 60, 10, 30, 6); g.bezierCurveTo(0, 2, -20, 12, -50, 10); g.bezierCurveTo(-80, 8, -110, 4, -140, 4); g.lineTo(-140, 50); g.lineTo(140, 50); g.closePath(); g.fill();
  const bs = g.createLinearGradient(0, 4, 0, 34); bs.addColorStop(0, 'rgba(255,255,255,0)'); bs.addColorStop(1, 'rgba(120,140,165,.45)'); g.fillStyle = bs; g.fillRect(-140, 4, 280, 40);
  const rim = g.createLinearGradient(0, -40, 0, -20); rim.addColorStop(0, tier === 3 ? 'rgba(120,245,255,.65)' : tier === 2 ? 'rgba(255,195,120,.55)' : 'rgba(200,225,255,.45)'); rim.addColorStop(1, 'rgba(200,225,255,0)'); g.fillStyle = rim; g.fillRect(-140, -44, 280, 26);
  // Tier 2 golden battle scars / Tier 3 glowing bioluminescent runes along the flank
  if (tier >= 2) {
    g.save(); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = tier === 3 ? 'rgba(110,245,255,.92)' : 'rgba(255,195,95,.85)'; g.lineWidth = tier === 3 ? 2.6 : 2.1;
    for (let i = 0; i < (tier === 3 ? 6 : 4); i++) {
      const rx = 20 - i * 24, ry = -16 + (i % 2) * 6;
      g.beginPath(); g.moveTo(rx + 8, ry - 7); g.lineTo(rx - 4, ry + 2); g.lineTo(rx + 4, ry + 9); g.stroke();
    }
    g.restore();
  }
  g.strokeStyle = tier === 3 ? 'rgba(110,245,255,.65)' : 'rgba(20,32,48,.55)'; g.lineWidth = 1.6; for (let i = 0; i < 5; i++) { const gx = 52 - i * 7; g.beginPath(); g.moveTo(gx, -16 + i); g.quadraticCurveTo(gx - 5, -2, gx + 1, 12 - i * 0.5); g.stroke(); }   // five gill slits
  g.restore();
  // dorsal fin (larger & ridged for Tier 2/3), and pectoral fin
  if (tier >= 2) {
    fin([[22, -36], [0, -78 - tier * 4], [-38, -104 - tier * 5], [-28, -58], [-46, -34]], fHi, fLo);
    g.strokeStyle = tier === 3 ? '#7cf7ff' : '#ffb84d'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(18, -38); g.quadraticCurveTo(-2, -74, -36, -102 - tier * 4); g.stroke();
  } else {
    fin([[18, -36], [-2, -70], [-34, -92], [-26, -56], [-44, -34]], '#3d5677', '#1f2f45');
  }
  fin([[34, 18], [14, 44], [-18, 66], [-2, 40], [6, 20]], fHi, fLo);
  // the head ahead of the hinge: the snout lifts as the jaw opens, the lower jaw drops
  const hx = 62, hy = 12, up = -0.16 * open, down = 0.62 * open;
  if (open > 0.02) {
    g.save(); g.translate(hx, hy);
    const ut = [Math.cos(up) * 58 - Math.sin(up) * -2, Math.sin(up) * 58 + Math.cos(up) * -2], lt = [Math.cos(down) * 52 - Math.sin(down) * 8, Math.sin(down) * 52 + Math.cos(down) * 8];
    const mg = g.createRadialGradient(10, 4, 4, 18, 4, 60);
    if (tier === 3) { mg.addColorStop(0, '#07223a'); mg.addColorStop(0.6, '#155c82'); mg.addColorStop(1, '#58e4ff'); }
    else { mg.addColorStop(0, '#2a0508'); mg.addColorStop(0.6, '#6b1220'); mg.addColorStop(1, '#a8394a'); }
    g.fillStyle = mg; g.beginPath(); g.moveTo(-4, 0); g.lineTo(ut[0], ut[1]); g.quadraticCurveTo((ut[0] + lt[0]) / 2 + 6, (ut[1] + lt[1]) / 2, lt[0], lt[1]); g.closePath(); g.fill();
    g.restore();
  }
  // lower jaw
  g.save(); g.translate(hx, hy); g.rotate(down);
  const lj = g.createLinearGradient(0, 0, 0, 18); lj.addColorStop(0, tier === 3 ? '#e2f9ff' : '#f2f6fa'); lj.addColorStop(1, tier === 3 ? '#7eb5d6' : '#b9c7d6'); g.fillStyle = lj;
  g.beginPath(); g.moveTo(-6, 2); g.quadraticCurveTo(26, 12, 50, 10); g.quadraticCurveTo(56, 9, 58, 6); g.quadraticCurveTo(30, 4, -6, -1); g.closePath(); g.fill();
  if (open > 0.05) { g.fillStyle = tier === 3 ? '#32a8c8' : '#c2475a'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(28, 2, 54, 5); g.lineTo(54, 8); g.quadraticCurveTo(28, 6, 0, 3); g.closePath(); g.fill(); }
  g.fillStyle = tier === 3 ? '#e8feff' : '#fbfaf3'; for (let i = 0; i < 9; i++) { const tx = 8 + i * 5.4, ty = 3 + i * 0.25; g.beginPath(); g.moveTo(tx - 2.2, ty); g.lineTo(tx + 0.4, ty - (5.5 + (tier - 1) * 1.4) - (i % 2)); g.lineTo(tx + 2.4, ty); g.closePath(); g.fill(); }
  g.restore();
  // upper jaw / snout
  g.save(); g.translate(hx, hy); g.rotate(up);
  const sn = g.createLinearGradient(0, -40, 0, 0); sn.addColorStop(0, cTop); sn.addColorStop(0.55, cMid); sn.addColorStop(1, tier === 3 ? '#d8f6ff' : '#e6edf4'); g.fillStyle = sn;
  g.beginPath(); g.moveTo(-14, -44); g.bezierCurveTo(26, -42, 62, -24, 70, -6); g.quadraticCurveTo(70, 0, 62, 0); g.quadraticCurveTo(30, -2, -4, 0); g.closePath(); g.fill();
  if (open > 0.05) { g.fillStyle = tier === 3 ? '#32a8c8' : '#c2475a'; g.beginPath(); g.moveTo(-2, -1); g.quadraticCurveTo(30, -3, 60, -1); g.lineTo(60, 2); g.quadraticCurveTo(30, 1, -2, 2); g.closePath(); g.fill(); }
  g.fillStyle = tier === 3 ? '#e8feff' : '#fbfaf3'; for (let i = 0; i < 10; i++) { const tx = 6 + i * 5.3, ty = -0.5; g.beginPath(); g.moveTo(tx - 2.4, ty); g.lineTo(tx + 0.2, ty + (6.5 + (tier - 1) * 1.5) + (i % 2) * 1.2); g.lineTo(tx + 2.6, ty); g.closePath(); g.fill(); }
  // the eye: cold glint (T1), blazing amber (T2), or glowing electric cyan (T3)
  if (tier >= 2) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const eg = g.createRadialGradient(36, -14, 0, 36, -14, 14);
    eg.addColorStop(0, '#fff'); eg.addColorStop(0.4, tier === 3 ? 'rgba(90,245,255,.95)' : 'rgba(255,170,50,.95)'); eg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = eg; g.beginPath(); g.arc(36, -14, 14, 0, 6.283); g.fill(); g.restore();
  }
  g.fillStyle = tier === 3 ? '#7cf7ff' : tier === 2 ? '#ffb830' : '#05070c'; g.beginPath(); g.ellipse(36, -14, 4.6, 4.2, 0, 0, 6.283); g.fill(); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(37.6, -15.6, 1.5, 0, 6.283); g.fill();
  g.strokeStyle = 'rgba(15,25,40,.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(58, -10); g.quadraticCurveTo(62, -8, 64, -10); g.stroke();
  g.restore();
  // a torn piece of the card held in its teeth
  if (chunk > 0.01) {
    g.save(); g.translate(SHARK_BITE_X - 4, SHARK_BITE_Y); g.rotate(0.1); g.globalAlpha = chunk;
    g.fillStyle = '#f7f3ea'; g.strokeStyle = 'rgba(80,70,60,.5)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(-4, -20); g.quadraticCurveTo(14, -14, 18, 0); g.quadraticCurveTo(14, 14, -4, 20); for (let i = 0; i < 6; i++) g.lineTo(i % 2 ? 2 : -3, 20 - (i + 1) * 6.6); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  g.restore();
}
function paintHammer(g, x, y, s, rot, glow = 0, tier = 1) {
  // forged steel war hammer (T1), gilded Runic Thunder Hammer (T2), or celestial obsidian-gold Titan Worldbreaker (T3)
  g.save(); g.translate(x, y); g.rotate(rot * 0.0174533); g.scale(s, s);
  const auraR = tier === 3 ? 225 : tier === 2 ? 195 : 170;
  if (glow > 0.02 || tier >= 2) {
    g.globalCompositeOperation = 'lighter';
    const gl = Math.max(glow, tier >= 2 ? 0.5 : 0);
    const ag = g.createRadialGradient(0, 0, 20, 0, 0, auraR);
    if (tier === 3) { ag.addColorStop(0, `rgba(210,170,255,${0.48 * gl})`); ag.addColorStop(0.5, `rgba(255,205,90,${0.25 * gl})`); ag.addColorStop(1, 'rgba(130,60,255,0)'); }
    else if (tier === 2) { ag.addColorStop(0, `rgba(255,215,110,${0.45 * gl})`); ag.addColorStop(1, 'rgba(255,110,30,0)'); }
    else { ag.addColorStop(0, `rgba(255,200,120,${0.32 * gl})`); ag.addColorStop(1, 'rgba(255,140,60,0)'); }
    g.fillStyle = ag; g.beginPath(); g.arc(0, 0, auraR, 0, 6.283); g.fill(); g.globalCompositeOperation = 'source-over';
  }
  // the forged hammer itself never changes mid-swing except for its rune glow: it is pre-drawn per tier and glow step
  const gq = Math.round(Math.min(1, Math.max(0, glow)) * 10) / 10, spr = hammerSprite(tier, gq);
  g.drawImage(spr, -HAM_X, -HAM_UP, HAM_X * 2, HAM_UP + HAM_DN);
  g.restore();
}
const HAM_X = 124, HAM_UP = 380, HAM_DN = 92, HAM_RES = 1.75, hamCache = new Map();
function hammerSprite(tier, glow) {
  const key = tier + ':' + glow; let c = hamCache.get(key); if (c) return c;
  if (hamCache.size > 24) hamCache.clear();
  c = document.createElement('canvas'); c.width = Math.ceil(HAM_X * 2 * HAM_RES); c.height = Math.ceil((HAM_UP + HAM_DN) * HAM_RES);
  const g = c.getContext('2d'); g.scale(HAM_RES, HAM_RES); g.translate(HAM_X, HAM_UP);
  const rr = (x0, y0, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x0, y0, w, h, r) : g.rect(x0, y0, w, h); };
  const cyl = (x0, w, stops) => { const gr = g.createLinearGradient(x0, 0, x0 + w, 0); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
  // ---- the shaft ----
  g.fillStyle = cyl(-13, 26, tier === 3 ? [[0, '#2a1840'], [0.3, '#8057b8'], [0.55, '#c4a4f5'], [1, '#1f1033']] : [[0, '#4a3420'], [0.3, '#a58457'], [0.55, '#c49f6c'], [1, '#3e2b19']]); rr(-13, -320, 26, 330, 6); g.fill();
  g.strokeStyle = 'rgba(60,38,18,.35)'; g.lineWidth = 0.9; for (let i = -10; i <= 10; i += 4) { g.beginPath(); g.moveTo(i, -320); g.bezierCurveTo(i + 2, -240, i - 2, -120, i + 1, 10); g.stroke(); }
  for (let i = 0; i < 11; i++) {
    const yy = -86 - i * 19, band = new Path2D(); band.moveTo(-14.5, yy + 9); band.lineTo(14.5, yy - 4); band.lineTo(14.5, yy + 13); band.lineTo(-14.5, yy + 26); band.closePath();
    g.fillStyle = cyl(-14.5, 29, tier >= 2 ? [[0, '#3a1a0c'], [0.35, '#8f4720'], [0.5, '#b86c2c'], [1, '#261008']] : [[0, '#2a170c'], [0.35, '#6e4426'], [0.5, '#80522e'], [1, '#22130a']]); g.fill(band);
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-14.5, yy + 26); g.lineTo(14.5, yy + 13); g.stroke();
    g.strokeStyle = tier >= 2 ? 'rgba(255,225,130,.7)' : 'rgba(230,200,150,.55)'; g.lineWidth = 0.9; g.setLineDash([2.2, 2.4]); g.beginPath(); g.moveTo(-12, yy + 13); g.lineTo(12, yy + 2); g.stroke(); g.setLineDash([]);
  }
  // pommel
  g.strokeStyle = tier >= 2 ? '#c9932e' : '#3b2412'; g.lineWidth = 5.5; g.beginPath(); g.ellipse(0, -352, 12, 15, 0, 0, 6.283); g.stroke(); g.strokeStyle = 'rgba(255,220,140,.55)'; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = cyl(-18, 36, tier >= 2 ? [[0, '#5a3a08'], [0.3, '#f0c24f'], [0.48, '#fff4c8'], [0.75, '#a86e14'], [1, '#3d2404']] : [[0, '#1f242c'], [0.3, '#8e98a8'], [0.45, '#d3dae4'], [0.7, '#59626f'], [1, '#161a20']]); rr(-18, -338, 36, 22, 6); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5; g.stroke();
  // collar
  g.fillStyle = cyl(-19, 38, tier >= 2 ? [[0, '#5a3a08'], [0.35, '#e8b642'], [0.5, '#fff0b0'], [1, '#3d2404']] : [[0, '#14181e'], [0.35, '#5c6573'], [0.5, '#8a93a1'], [1, '#101318']]); rr(-19, -70, 38, 16, 3); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-19, -56, 38, 2);
  // ---- the head ----
  const HW = tier === 3 ? 114 : tier === 2 ? 106 : 100, HH = tier === 3 ? 62 : 56, C = 14;
  const outline = new Path2D(); outline.moveTo(-HW + C, -HH); outline.lineTo(HW - C, -HH); outline.lineTo(HW, -HH + C); outline.lineTo(HW, HH - C); outline.lineTo(HW - C, HH); outline.lineTo(-HW + C, HH); outline.lineTo(-HW, HH - C); outline.lineTo(-HW, -HH + C); outline.closePath();
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 18; g.shadowOffsetY = 8; g.fillStyle = '#2a3039'; g.fill(outline); g.restore();
  const steel = g.createLinearGradient(0, -HH, 0, HH);
  if (tier === 3) { steel.addColorStop(0, '#f0e2ff'); steel.addColorStop(0.18, '#9366d4'); steel.addColorStop(0.45, '#46267a'); steel.addColorStop(0.52, '#1a0c33'); steel.addColorStop(0.76, '#573096'); steel.addColorStop(1, '#140826'); }
  else if (tier === 2) { steel.addColorStop(0, '#fff3cc'); steel.addColorStop(0.18, '#e3b24b'); steel.addColorStop(0.45, '#8e5c16'); steel.addColorStop(0.52, '#3d2308'); steel.addColorStop(0.78, '#9c6b1c'); steel.addColorStop(1, '#2b1605'); }
  else { steel.addColorStop(0, '#f4f7fb'); steel.addColorStop(0.16, '#c2cbd7'); steel.addColorStop(0.42, '#7b8696'); steel.addColorStop(0.5, '#2c333d'); steel.addColorStop(0.56, '#4a5361'); steel.addColorStop(0.8, '#69727f'); steel.addColorStop(1, '#22272f'); }
  g.fillStyle = steel; g.fill(outline);
  g.save(); g.clip(outline);
  for (let i = 0; i < 70; i++) { const yy = -HH + ((i * 37) % 112) + (i % 3) * 0.4; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-HW, yy); g.lineTo(HW, yy + 0.6); g.stroke(); }
  for (const sx of [-1, 1]) {
    const fx = sx > 0 ? HW - 26 : -HW, fg = g.createLinearGradient(0, -HH, 0, HH);
    if (tier >= 2) { fg.addColorStop(0, '#fff4c8'); fg.addColorStop(0.45, '#d1982a'); fg.addColorStop(0.52, '#69440a'); fg.addColorStop(1, '#9c6b1c'); }
    else { fg.addColorStop(0, '#dfe5ed'); fg.addColorStop(0.45, '#5c6573'); fg.addColorStop(0.52, '#232931'); fg.addColorStop(1, '#3a414c'); }
    g.fillStyle = fg; g.fillRect(fx, -HH, 26, 2 * HH); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(sx > 0 ? fx : fx + 24, -HH, 2, 2 * HH); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(sx > 0 ? fx + 2 : fx + 22, -HH, 1, 2 * HH);
    for (let k = 0; k < 6; k++) { const dx = fx + 4 + ((k * 7) % 18), dy = -HH + 10 + ((k * 29) % 90); g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(dx, dy, 3, 2, 0.4, 0, 6.283); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(dx - 1, dy - 1, 2, 1, 0.4, 0, 6.283); g.fill(); }
  }
  // engraved knotwork panel
  const PW = 52, PH = 34; g.fillStyle = 'rgba(10,14,20,.35)'; rr(-PW, -PH, PW * 2, PH * 2, 5); g.fill(); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-PW + 4, PH); g.lineTo(PW - 4, PH); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.moveTo(-PW + 4, -PH); g.lineTo(PW - 4, -PH); g.stroke();
  const knot = new Path2D(); for (let i = 0; i < 4; i++) { const cx = -36 + i * 24; knot.moveTo(cx - 12, -16); knot.bezierCurveTo(cx - 2, -30, cx + 14, -2, cx + 12, 16); knot.moveTo(cx - 12, 16); knot.bezierCurveTo(cx - 2, 30, cx + 14, 2, cx + 12, -16); } knot.moveTo(-48, 0); knot.bezierCurveTo(-30, -26, 30, 26, 48, 0); knot.moveTo(-48, 0); knot.bezierCurveTo(-30, 26, 30, -26, 48, 0);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.save(); g.translate(0, 1.2); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3.4; g.stroke(knot); g.restore();
  g.strokeStyle = 'rgba(12,16,22,.85)'; g.lineWidth = 3; g.stroke(knot);
  if (glow > 0.05 || tier >= 2) { g.strokeStyle = tier === 3 ? `rgba(170,245,255,${0.95 * Math.max(glow, 0.65)})` : tier === 2 ? `rgba(255,220,95,${0.9 * Math.max(glow, 0.6)})` : `rgba(255,170,80,${0.75 * glow})`; g.lineWidth = tier >= 2 ? 2.4 : 1.6; g.stroke(knot); }
  for (let i = 0; i < 26; i++) { const sx2 = -HW + ((i * 53) % 190) + 5, sy2 = -HH + ((i * 31) % 104) + 4, l = 6 + (i % 5) * 4, a = (i % 7) * 0.35 - 1; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.25)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(sx2, sy2); g.lineTo(sx2 + Math.cos(a) * l, sy2 + Math.sin(a) * l); g.stroke(); }
  g.restore();
  g.lineJoin = 'round';
  g.strokeStyle = tier >= 2 ? 'rgba(255,245,200,.95)' : 'rgba(255,255,255,.9)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-HW, -HH + C); g.lineTo(-HW + C, -HH); g.lineTo(HW - C, -HH); g.lineTo(HW, -HH + C); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-HW + C + 2, -HH + 4); g.lineTo(HW - C - 2, -HH + 4); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-HW, HH - C); g.lineTo(-HW + C, HH); g.lineTo(HW - C, HH); g.lineTo(HW, HH - C); g.stroke();
  g.strokeStyle = 'rgba(8,10,14,.9)'; g.lineWidth = 1.5; g.stroke(outline);
  if (glow > 0.05 || tier >= 2) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = tier === 3 ? `rgba(210,160,255,${0.7 * Math.max(glow, 0.5)})` : `rgba(255,190,110,${0.6 * Math.max(glow, 0.45)})`; g.lineWidth = tier >= 2 ? 4 : 3; g.stroke(outline); g.restore(); }
  const top = new Path2D(); top.moveTo(-HW + C, -HH); top.lineTo(-HW + C + 10, -HH - 11); top.lineTo(HW - C - 10, -HH - 11); top.lineTo(HW - C, -HH); top.closePath();
  const tg = g.createLinearGradient(0, -HH - 11, 0, -HH); tg.addColorStop(0, tier === 3 ? '#6d44ad' : tier === 2 ? '#b88224' : '#8d98a8'); tg.addColorStop(1, tier === 3 ? '#f0e2ff' : tier === 2 ? '#fff0bd' : '#e6ecf3'); g.fillStyle = tg; g.fill(top); g.strokeStyle = 'rgba(8,10,14,.8)'; g.lineWidth = 1.3; g.stroke(top);
  g.fillStyle = cyl(-17, 34, tier >= 2 ? [[0, '#5a3a08'], [0.35, '#e8b642'], [0.5, '#fff0b0'], [1, '#3d2404']] : [[0, '#14181e'], [0.35, '#5c6573'], [0.5, '#8a93a1'], [1, '#101318']]); rr(-17, -HH - 22, 34, 14, 3); g.fill();
    hamCache.set(key, c); return c;
}
function paintNinja(g, x, y, s, a, t, tier = 1) {
  g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = a;
  const flow = Math.sin(t / 110) * 6;
  if (tier >= 2) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const ag = g.createRadialGradient(0, 0, 12, 0, 0, 76);
    ag.addColorStop(0, tier === 3 ? 'rgba(185,115,255,.65)' : 'rgba(255,95,70,.55)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ag; g.beginPath(); g.arc(0, 0, 76, 0, 6.283); g.fill(); g.restore();
  }
  const bandCol = tier === 3 ? '#9f4aff' : tier === 2 ? '#e6a825' : '#c41e3a';
  g.fillStyle = bandCol; g.beginPath(); g.moveTo(24, 6); g.quadraticCurveTo(70, -4 + flow, 96, 16 + flow * 2); g.quadraticCurveTo(66, 12 + flow, 28, 18); g.closePath(); g.fill();   // headband tails
  g.beginPath(); g.moveTo(24, 10); g.quadraticCurveTo(64, 14 + flow, 90, 40 + flow * 1.5); g.quadraticCurveTo(62, 26 + flow, 26, 22); g.closePath(); g.fill();
  const hood = g.createRadialGradient(-10, -12, 4, 0, 0, 52); hood.addColorStop(0, tier === 3 ? '#3b1f66' : tier === 2 ? '#421622' : '#2b3350'); hood.addColorStop(1, '#070a14');
  g.fillStyle = hood; g.beginPath(); g.arc(0, 0, 44, 0, 6.283); g.fill();
  g.fillStyle = '#e9d2b6'; g.beginPath(); g.ellipse(2, 2, 30, 12, 0, 0, 6.283); g.fill();
  g.fillStyle = '#0a0d18'; g.fillRect(-30, 8, 66, 24);
  g.fillStyle = bandCol; g.fillRect(-44, -18, 88, 11);
  if (tier >= 2) {
    // forehead crest plate
    g.fillStyle = '#ffd978'; g.beginPath(); g.roundRect ? g.roundRect(-14, -20, 28, 14, 3) : g.rect(-14, -20, 28, 14); g.fill();
    g.fillStyle = tier === 3 ? '#5a18b8' : '#b81d2c'; g.beginPath(); g.arc(0, -13, 3.8, 0, 6.283); g.fill();
  }
  g.save(); g.globalCompositeOperation = 'lighter';
  const eyeCol = tier === 3 ? 'rgba(180,120,255,.95)' : tier === 2 ? 'rgba(255,210,70,.95)' : 'rgba(255,90,90,.9)';
  for (const ex of [-12, 16]) { const eg = g.createRadialGradient(ex, 2, 0, ex, 2, 16); eg.addColorStop(0, 'rgba(255,255,255,1)'); eg.addColorStop(0.4, eyeCol); eg.addColorStop(1, 'rgba(255,40,40,0)'); g.fillStyle = eg; g.beginPath(); g.arc(ex, 2, 16, 0, 6.283); g.fill(); }
  g.restore();
  g.fillStyle = '#0a0d18'; g.beginPath(); g.moveTo(-18, -2); g.lineTo(-4, 4); g.lineTo(-18, 5); g.closePath(); g.fill(); g.beginPath(); g.moveTo(26, -2); g.lineTo(12, 4); g.lineTo(26, 5); g.closePath(); g.fill();
  g.restore();
}
function paintShuriken(g, x, y, r, rot, a, tier = 1) {
  g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot * 0.0174533);
  const blades = tier === 3 ? 6 : 4;
  for (let i = 0; i < blades; i++) {
    const an = i * (6.283185 / blades), tx = Math.cos(an) * r, ty = Math.sin(an) * r, l = [Math.cos(an + 0.72) * r * 0.34, Math.sin(an + 0.72) * r * 0.34], rr2 = [Math.cos(an - 0.72) * r * 0.34, Math.sin(an - 0.72) * r * 0.34];
    const lg = g.createLinearGradient(0, 0, tx, ty);
    lg.addColorStop(0, tier === 3 ? '#d8b0ff' : tier === 2 ? '#f5c24a' : '#9aa5b8'); lg.addColorStop(1, '#ffffff');
    g.fillStyle = lg; g.beginPath(); g.moveTo(0, 0); g.lineTo(l[0], l[1]); g.lineTo(tx, ty); g.closePath(); g.fill();
    const dg = g.createLinearGradient(0, 0, tx, ty);
    dg.addColorStop(0, tier === 3 ? '#5925a8' : tier === 2 ? '#8f2520' : '#3b4458'); dg.addColorStop(1, tier === 3 ? '#a674ff' : tier === 2 ? '#e08b38' : '#8793a8');
    g.fillStyle = dg; g.beginPath(); g.moveTo(0, 0); g.lineTo(rr2[0], rr2[1]); g.lineTo(tx, ty); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(15,20,32,.9)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(tx, ty); g.lineTo(rr2[0], rr2[1]); g.stroke();
  }
  g.fillStyle = '#1a2030'; g.beginPath(); g.arc(0, 0, r * 0.26, 0, 6.283); g.fill(); g.strokeStyle = tier === 3 ? '#d9b5ff' : '#c9a24a'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#05070c'; g.beginPath(); g.arc(0, 0, r * 0.12, 0, 6.283); g.fill();
  g.restore();
}
function paintMeteor(g, hx, hy, dx, dy, sz, rocks, tier = 1) {
  const L = (tier === 3 ? 280 : tier === 2 ? 255 : 230) * sz, nx = -dy, ny = dx;
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const tailCols = tier === 3
    ? [[38, 'rgba(165,70,255,.46)', 'rgba(120,40,220,0)', 1], [24, 'rgba(255,130,220,.7)', 'rgba(180,60,255,0)', 0.82], [11, 'rgba(255,250,235,.98)', 'rgba(255,215,130,0)', 0.5]]
    : tier === 2
      ? [[36, 'rgba(255,45,35,.46)', 'rgba(220,25,10,0)', 1], [23, 'rgba(255,185,55,.72)', 'rgba(255,100,20,0)', 0.82], [10, 'rgba(255,252,225,.98)', 'rgba(255,220,120,0)', 0.48]]
      : [[34, 'rgba(255,70,10,.4)', 'rgba(255,60,10,0)', 1], [22, 'rgba(255,150,40,.65)', 'rgba(255,100,20,0)', 0.8], [9, 'rgba(255,250,215,.95)', 'rgba(255,200,100,0)', 0.45]];
  for (const [w, c0, c1, l] of tailCols) { const gr = g.createLinearGradient(hx, hy, hx + dx * L * l, hy + dy * L * l); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.strokeStyle = gr; g.lineWidth = w * sz; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + dx * L * l, hy + dy * L * l); g.stroke(); }
  for (let i = -1; i <= 1; i += 2) { const gr = g.createLinearGradient(hx, hy, hx + dx * L * 0.7 + nx * i * 26 * sz, hy + dy * L * 0.7 + ny * i * 26 * sz); gr.addColorStop(0, tier === 3 ? 'rgba(220,160,255,.55)' : 'rgba(255,170,60,.5)'); gr.addColorStop(1, 'rgba(255,80,10,0)'); g.strokeStyle = gr; g.lineWidth = 9 * sz; g.beginPath(); g.moveTo(hx + nx * i * 6 * sz, hy + ny * i * 6 * sz); g.quadraticCurveTo(hx + dx * L * 0.35 + nx * i * 22 * sz, hy + dy * L * 0.35 + ny * i * 22 * sz, hx + dx * L * 0.7 + nx * i * 26 * sz, hy + dy * L * 0.7 + ny * i * 26 * sz); g.stroke(); }
  const hg = g.createRadialGradient(hx, hy, 0, hx, hy, 56 * sz); hg.addColorStop(0, 'rgba(255,248,230,.9)'); hg.addColorStop(0.4, tier === 3 ? 'rgba(200,115,255,.55)' : 'rgba(255,140,40,.45)'); hg.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = hg; g.beginPath(); g.arc(hx, hy, 56 * sz, 0, 6.283); g.fill();
  g.globalCompositeOperation = 'source-over';
  const R = 19 * sz; g.beginPath(); rocks.forEach((f, i) => { const a = i / rocks.length * 6.283, q = [hx + Math.cos(a) * R * f, hy + Math.sin(a) * R * f]; i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
  const rg = g.createRadialGradient(hx - dx * R * 0.4, hy - dy * R * 0.4, 1, hx, hy, R * 1.2);
  if (tier === 3) { rg.addColorStop(0, '#a870ff'); rg.addColorStop(0.5, '#3b1866'); rg.addColorStop(1, '#0c051c'); }
  else { rg.addColorStop(0, '#7a5a40'); rg.addColorStop(0.5, '#2f1f15'); rg.addColorStop(1, '#0d0705'); }
  g.fillStyle = rg; g.fill(); g.strokeStyle = tier === 3 ? 'rgba(255,210,140,.95)' : 'rgba(255,170,70,.85)'; g.lineWidth = 2 * sz; g.stroke();
  g.globalCompositeOperation = 'lighter'; g.strokeStyle = tier === 3 ? 'rgba(255,220,130,.95)' : 'rgba(255,150,50,.85)'; g.lineWidth = 1.6 * sz; for (let k = 0; k < 3; k++) { const a = k * 2.1 + rocks[0]; g.beginPath(); g.moveTo(hx + Math.cos(a) * R * 0.15, hy + Math.sin(a) * R * 0.15); g.lineTo(hx + Math.cos(a + 0.4) * R * 0.8, hy + Math.sin(a + 0.4) * R * 0.8); g.stroke(); }
  g.restore();
}
function paintCannon(g, x, y, ang, rec, spin, fuse, t, tier = 1) {
  g.save(); g.translate(x, y);
  if (tier >= 2) g.scale(tier === 3 ? 1.18 : 1.08, tier === 3 ? 1.18 : 1.08);
  g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.ellipse(0, 44, 76, 13, 0, 0, 6.283); g.fill();
  const wd = g.createLinearGradient(0, 4, 0, 36); wd.addColorStop(0, tier === 3 ? '#592082' : tier === 2 ? '#8f2424' : '#8a5a30'); wd.addColorStop(1, tier === 3 ? '#240a3d' : tier === 2 ? '#450d10' : '#4a2c14');
  g.fillStyle = wd; g.beginPath(); g.moveTo(-52, 8); g.lineTo(46, 8); g.lineTo(34, 40); g.lineTo(-40, 40); g.closePath(); g.fill(); g.strokeStyle = tier >= 2 ? '#d4a02a' : '#2a1608'; g.lineWidth = 3; g.stroke();
  g.strokeStyle = tier >= 2 ? '#e8bd62' : '#2b2f38'; g.lineWidth = 5; g.beginPath(); g.moveTo(-46, 16); g.lineTo(40, 16); g.stroke();
  const wc = [0, 24], WR = 36;
  g.fillStyle = tier === 3 ? '#3b1559' : tier === 2 ? '#6e191d' : '#7a4f28'; g.strokeStyle = '#21140a'; g.lineWidth = 4; g.beginPath(); g.arc(wc[0], wc[1], WR, 0, 6.283); g.fill(); g.stroke();
  g.strokeStyle = tier >= 2 ? '#d4a02a' : '#2a2f39'; g.lineWidth = 6; g.beginPath(); g.arc(wc[0], wc[1], WR - 3, 0, 6.283); g.stroke();
  g.strokeStyle = '#e8bd62'; g.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = spin + i * 0.7854; g.beginPath(); g.moveTo(wc[0] + Math.cos(a) * 8, wc[1] + Math.sin(a) * 8); g.lineTo(wc[0] + Math.cos(a) * (WR - 5), wc[1] + Math.sin(a) * (WR - 5)); g.stroke(); }
  g.fillStyle = '#fff0b0'; for (let i = 0; i < 12; i++) { const a = spin + i * 0.5236; g.beginPath(); g.arc(wc[0] + Math.cos(a) * (WR - 3), wc[1] + Math.sin(a) * (WR - 3), 2.2, 0, 6.283); g.fill(); }
  const hub = g.createRadialGradient(wc[0] - 2, wc[1] - 2, 1, wc[0], wc[1], 9); hub.addColorStop(0, '#fff2c0'); hub.addColorStop(1, '#a8741a'); g.fillStyle = hub; g.beginPath(); g.arc(wc[0], wc[1], 9, 0, 6.283); g.fill();
  const flip = Math.cos(ang) < 0 ? -1 : 1;
  g.save(); g.translate(0, -4); g.rotate(ang); g.scale(1, flip); g.translate(-rec, 0);
  const bg = g.createLinearGradient(0, -24, 0, 24);
  if (tier === 3) { bg.addColorStop(0, '#c29eff'); bg.addColorStop(0.28, '#4f288a'); bg.addColorStop(0.7, '#1d0e3b'); bg.addColorStop(1, '#0a0418'); }
  else if (tier === 2) { bg.addColorStop(0, '#ffdfa0'); bg.addColorStop(0.28, '#a66b1e'); bg.addColorStop(0.7, '#4f2b09'); bg.addColorStop(1, '#1e0e03'); }
  else { bg.addColorStop(0, '#8b97a8'); bg.addColorStop(0.25, '#4b5566'); bg.addColorStop(0.7, '#1e2530'); bg.addColorStop(1, '#0a0d13'); }
  g.fillStyle = bg; g.beginPath(); g.moveTo(-30, -24); g.lineTo(82, -18); g.lineTo(82, 18); g.lineTo(-30, 24); g.closePath(); g.fill(); g.beginPath(); g.arc(-30, 0, 24, Math.PI / 2, Math.PI * 1.5); g.fill();
  g.fillStyle = '#1a1f29'; g.beginPath(); g.arc(-56, 0, 9, 0, 6.283); g.fill(); g.fillRect(-56, -3, 20, 6);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-40, -19); g.lineTo(78, -14); g.stroke();
  const gd = g.createLinearGradient(0, -22, 0, 22); gd.addColorStop(0, '#fff4c4'); gd.addColorStop(0.5, '#e8b63a'); gd.addColorStop(1, '#6e4a0a');
  g.fillStyle = gd; for (const bx of [-12, 24, 58]) { const h = 23 - (bx + 30) * 0.045; g.fillRect(bx, -h, tier >= 2 ? 10 : 8, h * 2); }
  g.fillRect(78, -21, 15, 42); g.fillStyle = tier === 3 ? '#a0e8ff' : '#000'; g.beginPath(); g.ellipse(93, 0, 3.8, 13, 0, 0, 6.283); g.fill();
  g.strokeStyle = '#6b5528'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-14, -23); g.quadraticCurveTo(-18, -38, -10, -46); g.stroke();
  if (fuse) { const fx = -10, fy = -46, fl = 0.7 + 0.3 * Math.sin(t / 40), fg = g.createRadialGradient(fx, fy, 0, fx, fy, (tier >= 2 ? 22 : 16) * fl); fg.addColorStop(0, 'rgba(255,255,230,1)'); fg.addColorStop(0.4, tier === 3 ? 'rgba(180,140,255,.88)' : 'rgba(255,170,50,.85)'); fg.addColorStop(1, 'rgba(255,90,10,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = fg; g.beginPath(); g.arc(fx, fy, (tier >= 2 ? 22 : 16) * fl, 0, 6.283); g.fill(); }
  g.restore(); g.restore();
}
// ---- elemental card-awakening seal & custom animated painters for prototype showcase (eagle/phoenix, dragon portal, ice lance) ----
function paintCardSeal(g, x, y, r, rot, open, style, tier = 1) {
  if (open <= 0.01 || r < 4) return;
  const pal = style === 'ice'
    ? (tier === 3 ? { c0: '220,250,255', c1: '175,135,255', core: '#160c36' } : tier === 2 ? { c0: '190,242,255', c1: '65,155,255', core: '#091f3d' } : { c0: '205,245,255', c1: '95,190,255', core: '#0b223a' })
    : style === 'eagle' || style === 'swords'
      ? (tier === 3 ? { c0: '255,240,145', c1: '165,115,255', core: '#200c40' } : tier === 2 ? { c0: '255,215,105', c1: '255,80,30', core: '#3b0e08' } : { c0: '255,232,145', c1: '240,165,45', core: '#2b1b06' })
      : style === 'katana'
        ? (tier === 3 ? { c0: '215,170,255', c1: '120,245,255', core: '#14082e' } : tier === 2 ? { c0: '255,205,140', c1: '235,45,65', core: '#330812' } : { c0: '255,200,220', c1: '255,105,155', core: '#2b0b1d' })
        : style === 'kitsune'
          ? (tier === 3 ? { c0: '235,210,255', c1: '120,245,255', core: '#190a38' } : tier === 2 ? { c0: '255,215,120', c1: '255,55,30', core: '#3b0a08' } : { c0: '165,240,255', c1: '255,95,70', core: '#141c38' })
          : style === 'wolf'
            ? (tier === 3 ? { c0: '175,240,255', c1: '155,85,255', core: '#10082a' } : tier === 2 ? { c0: '255,150,115', c1: '215,28,45', core: '#30060d' } : { c0: '195,235,255', c1: '85,155,255', core: '#091830' })
            : style === 'cards'
              ? (tier === 3 ? { c0: '255,220,130', c1: '185,95,255', core: '#1d0838' } : tier === 2 ? { c0: '255,215,105', c1: '230,40,60', core: '#330810' } : { c0: '255,228,130', c1: '255,155,45', core: '#241806' })
              : style === 'kraken'
                ? (tier === 3 ? { c0: '140,255,245', c1: '155,75,255', core: '#090928' } : tier === 2 ? { c0: '255,180,145', c1: '225,55,95', core: '#2b0918' } : { c0: '125,245,220', c1: '30,150,185', core: '#051f29' })
                : style === 'shark'
                  ? (tier === 3 ? { c0: '130,250,255', c1: '95,120,255', core: '#071438' } : tier === 2 ? { c0: '255,175,130', c1: '215,55,75', core: '#300b14' } : { c0: '155,230,255', c1: '55,145,235', core: '#08203a' })
                  : style === 'blackhole' || style === 'ninja'
                    ? (tier === 3 ? { c0: '215,165,255', c1: '115,235,255', core: '#160530' } : tier === 2 ? { c0: '255,150,210', c1: '180,65,255', core: '#2a082c' } : { c0: '190,145,255', c1: '125,75,235', core: '#170a2e' })
                    : style === 'ufo'
                      ? (tier === 3 ? { c0: '185,240,255', c1: '175,115,255', core: '#190b3d' } : tier === 2 ? { c0: '255,220,120', c1: '245,100,45', core: '#35100c' } : { c0: '145,255,215', c1: '60,210,165', core: '#062b22' })
                      : style === 'thunder'
                        ? (tier === 3 ? { c0: '255,235,145', c1: '175,120,255', core: '#1e0e3d' } : tier === 2 ? { c0: '225,190,255', c1: '135,90,255', core: '#18103d' } : { c0: '200,225,255', c1: '110,160,255', core: '#0c1836' })
                        : (tier === 3 ? { c0: '215,165,255', c1: '115,235,255', core: '#19083a' } : tier === 2 ? { c0: '255,210,100', c1: '245,65,30', core: '#38090a' } : { c0: '125,248,170', c1: '255,195,70', core: '#082919' });
  const sc = 0.45 + 0.55 * Math.min(1, open * 1.35);
  const rad = r * sc;
  g.save(); g.translate(x, y); g.globalAlpha = Math.min(1, open * 1.6);
  // dimensional dark rift core inside the card so creatures/spells emerge out of it
  if (open > 0.2) {
    const ka = Math.min(1, (open - 0.2) / 0.5);
    g.save(); g.scale(1, 0.78);
    const dk = g.createRadialGradient(0, 0, rad * 0.1, 0, 0, rad * 0.86);
    dk.addColorStop(0, pal.core); dk.addColorStop(0.65, `rgba(${pal.c1},${0.42 * ka})`); dk.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = dk; g.beginPath(); g.arc(0, 0, rad * 0.86, 0, 6.283); g.fill();
    g.restore();
  }
  g.save(); g.globalCompositeOperation = 'lighter';
  // outer soft aura
  const halo = g.createRadialGradient(0, 0, rad * 0.12, 0, 0, rad * 1.45);
  halo.addColorStop(0, `rgba(255,255,255,${0.55 * open})`);
  halo.addColorStop(0.38, `rgba(${pal.c0},${0.6 * open})`);
  halo.addColorStop(0.75, `rgba(${pal.c1},${0.28 * open})`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo; g.beginPath(); g.ellipse(0, 0, rad * 1.45, rad * 1.15, 0, 0, 6.283); g.fill();
  // tilted perspective magic circle
  g.scale(1, 0.78);
  g.save(); g.rotate(rot);
  g.strokeStyle = `rgba(${pal.c0},${0.92 * open})`; g.lineWidth = 2.2;
  g.beginPath(); g.arc(0, 0, rad * 0.94, 0, 6.283); g.stroke();
  g.strokeStyle = `rgba(${pal.c1},${0.78 * open})`; g.lineWidth = 1.6; g.setLineDash([10, 7]);
  g.beginPath(); g.arc(0, 0, rad * 1.12, 0, 6.283); g.stroke(); g.setLineDash([]);
  // inner geometric sigil tailored to each style
  const pts = style === 'ice' ? 6 : (style === 'eagle' || style === 'swords' || style === 'cards') ? 8 : style === 'kitsune' ? 10 : 6;
  g.strokeStyle = `rgba(255,255,255,${0.72 * open})`; g.lineWidth = 1.4;
  if (style === 'ice') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283, c = Math.cos(a), s = Math.sin(a);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(c * rad * 0.88, s * rad * 0.88);
      const bx = c * rad * 0.56, by = s * rad * 0.56;
      g.moveTo(bx + Math.cos(a + 0.7) * rad * 0.24, by + Math.sin(a + 0.7) * rad * 0.24);
      g.lineTo(bx, by);
      g.lineTo(bx + Math.cos(a - 0.7) * rad * 0.24, by + Math.sin(a - 0.7) * rad * 0.24);
      g.stroke();
    }
  } else if (style === 'kraken') {
    // swirling abyssal whirlpool spiral arms
    for (let arm = 0; arm < 4; arm++) {
      g.beginPath();
      for (let j = 0; j <= 16; j++) {
        const u = j / 16, a = arm * 1.5708 + u * 3.2, rr = rad * 0.9 * u;
        j ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(0, 0);
      }
      g.stroke();
    }
  } else if (style === 'wolf') {
    // lunar crescent inside hex rune
    g.beginPath(); g.arc(0, 0, rad * 0.54, -0.9, 3.9); g.stroke();
    g.beginPath(); g.arc(rad * 0.16, -rad * 0.08, rad * 0.44, -0.8, 3.6); g.stroke();
  } else {
    for (let p = 0; p < 2; p++) {
      g.beginPath();
      for (let i = 0; i < pts / 2; i++) {
        const a = ((i * 2 + p) / pts) * 6.283;
        const px = Math.cos(a) * rad * 0.86, py = Math.sin(a) * rad * 0.86;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath(); g.stroke();
    }
  }
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * 6.283;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.cos(a) * rad * 0.94, Math.sin(a) * rad * 0.94, 2.6, 0, 6.283); g.fill();
  }
  g.restore();
  // counter-rotating inner ring
  g.save(); g.rotate(-rot * 1.6);
  g.strokeStyle = `rgba(${pal.c0},${0.65 * open})`; g.lineWidth = 1.5; g.setLineDash([5, 6]);
  g.beginPath(); g.arc(0, 0, rad * 0.56, 0, 6.283); g.stroke(); g.setLineDash([]);
  g.restore();
  g.restore(); g.restore();
}

// Heroic 3/4 side-profile cel-shaded anime raptor:
// Tier 1: Gale Sky Eagle (sleek feathered crest, sharp hawk gaze, S-curved cel-shaded wings)
// Tier 2: Blazing Crimson Phoenix (swept flame crest, molten-gold wing tips dissolving into fire, undulating tail ribbons)
// Tier 3: Astral Solar Thunderbird (crowned violet-gold sovereign, floating solar halo, crackling cyan wing lightning)
function paintBird(g, x, y, s, rot, flap, dive = 0, tier = 1, t = 0) {
  const facingLeft = Math.cos(rot) < 0;
  let pitch = facingLeft ? Math.atan2(Math.sin(rot), -Math.cos(rot)) : rot;
  pitch = Math.max(-0.62, Math.min(0.62, pitch * 0.55));

  g.save(); g.translate(x, y);
  if (facingLeft) g.scale(-1, 1);
  g.rotate(pitch);
  g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';

  const beat = Math.sin(flap) * (1 - dive * 0.58);
  const P = tier === 3
    ? {
      ink: '#170738', aura0: 'rgba(185,120,255,.48)', aura1: 'rgba(110,240,255,.24)',
      farW0: '#5a2cb8', farW1: '#230d57', farTip: '#78e8ff',
      w0: '#ffe98a', w1: '#8648f2', w2: '#35147a', wSh: '#1e084a', tip: '#94f8ff', rim: '#fff9d6',
      chest0: '#fff2be', chest1: '#b88aff', belly: '#3c168a',
      head0: '#fff9ea', head1: '#dfd0ff', headSh: '#a58ce6', crest: '#7cf7ff', crest2: '#ffd966',
      beak0: '#fff2a6', beak1: '#d98f18', eye: '#6ef6ff', pupil: '#12032e',
      talon: '#ffe278', tail0: '#7f42eb', tail1: '#8cf7ff', tail2: '#ffe985',
    }
    : tier === 2
      ? {
        ink: '#380706', aura0: 'rgba(255,150,40,.52)', aura1: 'rgba(255,50,15,.24)',
        farW0: '#9e1912', farW1: '#450808', farTip: '#ffa430',
        w0: '#ffe270', w1: '#eb3b1c', w2: '#800d10', wSh: '#4a0608', tip: '#fff29e', rim: '#fff8cc',
        chest0: '#ffea94', chest1: '#f06e1f', belly: '#7d1010',
        head0: '#ffea8c', head1: '#f05a1f', headSh: '#b82514', crest: '#ff3b14', crest2: '#ffe97a',
        beak0: '#fff4b8', beak1: '#e08d16', eye: '#fff69e', pupil: '#4f0704',
        talon: '#ffd65c', tail0: '#e62e14', tail1: '#ff9e24', tail2: '#fff29e',
      }
      : {
        ink: '#1f0e06', aura0: 'rgba(255,222,140,.3)', aura1: 'rgba(170,225,255,.14)',
        farW0: '#573016', farW1: '#281307', farTip: '#ba884e',
        w0: '#cf8e46', w1: '#7d471e', w2: '#3d1e0b', wSh: '#241005', tip: '#f5d6a2', rim: '#fff3d6',
        chest0: '#bf7d3d', chest1: '#6b3a18', belly: '#301708',
        head0: '#ffffff', head1: '#efe9df', headSh: '#cfc4b4', crest: '#ffffff', crest2: '#e3d8c8',
        beak0: '#ffe26a', beak1: '#cc7b12', eye: '#ffbe24', pupil: '#170902',
        talon: '#f0b228', tail0: '#542d13', tail1: '#f7f1e5', tail2: '#ffffff',
      };

  // Sculpted scythe-curved anime feather plume
  const plume = (x0, y0, cx, cy, x1, y1, w0, c0, c1, rimCol) => {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x0 + nx * w0 * 0.52, y0 + ny * w0 * 0.52);
    g.quadraticCurveTo(cx + nx * w0 * 0.65, cy + ny * w0 * 0.65, x1, y1);
    g.quadraticCurveTo(cx - nx * w0 * 0.34, cy - ny * w0 * 0.34, x0 - nx * w0 * 0.42, y0 - ny * w0 * 0.42);
    g.closePath();
    g.fill();
    g.strokeStyle = P.ink; g.lineWidth = 1.45; g.stroke();
    if (rimCol) {
      g.strokeStyle = rimCol; g.lineWidth = 1.15;
      g.beginPath(); g.moveTo(x0 + nx * w0 * 0.32, y0 + ny * w0 * 0.32); g.quadraticCurveTo(cx + nx * w0 * 0.45, cy + ny * w0 * 0.45, x1, y1); g.stroke();
    }
  };

  // 1) Radiant anime aura behind the creature
  g.save(); g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(4, -10, 10, 0, -6, tier >= 2 ? 124 : 82);
  ag.addColorStop(0, P.aura0); ag.addColorStop(0.55, P.aura1); ag.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ag; g.beginPath(); g.arc(0, -6, tier >= 2 ? 124 : 82, 0, 6.283); g.fill();
  g.restore();

  // Tier 3 radiant celestial solar halo behind head & shoulders
  if (tier === 3) {
    g.save(); g.translate(22, -24); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(255,232,130,.88)'; g.lineWidth = 2.6;
    g.beginPath(); g.arc(0, 0, 30, 0, 6.283); g.stroke();
    g.rotate(t * 0.0025);
    g.strokeStyle = 'rgba(130,245,255,.72)'; g.lineWidth = 1.7; g.setLineDash([7, 6]);
    g.beginPath(); g.arc(0, 0, 38, 0, 6.283); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      g.strokeStyle = 'rgba(255,240,165,.78)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); g.stroke();
    }
    g.restore();
  }

  // 2) Far Wing (sweeping dynamically up-forward behind the shoulders for true 3D depth)
  g.save();
  g.translate(10, -14);
  g.rotate(-0.18 + beat * 0.28 - dive * 0.18);
  const fReach = 96 + tier * 8;
  for (let i = 0; i < 6; i++) {
    const u = i / 5;
    const bx = 4 - u * 18, by = -12 + u * 8;
    const fx = 28 - u * 44, fy = -fReach * (1.02 - u * 0.36);
    plume(bx, by, (bx + fx) * 0.5 + 10, (by + fy) * 0.5 - 6, fx, fy, 13 - u * 2.5, P.farW0, u < 3 ? P.farTip : P.farW1, tier >= 2 ? 'rgba(255,235,160,.45)' : null);
  }
  const fwg = g.createLinearGradient(0, 0, 14, -fReach * 0.65);
  fwg.addColorStop(0, P.farW0); fwg.addColorStop(1, P.farW1);
  g.fillStyle = fwg; g.strokeStyle = P.ink; g.lineWidth = 1.7;
  g.beginPath();
  g.moveTo(10, 4);
  g.bezierCurveTo(22, -24, 24, -fReach * 0.48, 12, -fReach * 0.68);
  g.quadraticCurveTo(-8, -fReach * 0.46, -24, -8);
  g.closePath(); g.fill(); g.stroke();
  g.restore();

  // 3) Sweeping Anime Tail Plumes & Tier 2/3 Elemental Ribbon Streamers
  if (tier >= 2) {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let r = 0; r < 3; r++) {
      const oy = (r - 1) * 13, ph = t * 0.015 + r * 1.45;
      const rg = g.createLinearGradient(-24, 10 + oy * 0.3, -158, 22 + oy);
      rg.addColorStop(0, P.tail2); rg.addColorStop(0.45, P.tail0); rg.addColorStop(1, 'rgba(255,80,20,0)');
      g.strokeStyle = rg; g.lineWidth = r === 1 ? 7.5 : 5;
      g.beginPath();
      g.moveTo(-26, 12 + oy * 0.25);
      g.bezierCurveTo(-68, 20 + oy + Math.sin(ph) * 18, -110, 6 + oy - Math.sin(ph) * 20, -158, 22 + oy * 1.15 + Math.sin(ph + 1.2) * 13);
      g.stroke();
    }
    g.restore();
  }
  for (let i = 0; i < 5; i++) {
    const tx1 = -88 - (2 - Math.abs(i - 2)) * 16 - tier * 8;
    const ty1 = 4 + (i - 2) * 13 + Math.sin(t * 0.012 + i) * 2.5;
    plume(-24, 10 + (i - 2) * 2.5, (tx1 - 24) * 0.5, (ty1 + 10) * 0.5 + 3, tx1, ty1, 12, P.tail0, i % 2 ? P.tail2 : P.tail1, tier >= 2 ? P.rim : null);
  }

  // 4) Sleek Aerodynamic Torso & Cel-Shaded Chest
  const bg = g.createLinearGradient(34, -18, -24, 24);
  bg.addColorStop(0, P.chest0); bg.addColorStop(0.55, P.chest1); bg.addColorStop(1, P.belly);
  const torsoPath = new Path2D();
  torsoPath.moveTo(22, -22);
  torsoPath.bezierCurveTo(42, -12, 46, 6, 26, 19);
  torsoPath.bezierCurveTo(8, 28, -16, 23, -34, 10);
  torsoPath.bezierCurveTo(-22, -6, -2, -20, 22, -22);
  torsoPath.closePath();
  g.fillStyle = bg; g.fill(torsoPath);
  g.save(); g.clip(torsoPath);
  g.fillStyle = P.belly; g.globalAlpha = 0.52;
  g.beginPath(); g.moveTo(36, 8); g.quadraticCurveTo(8, 21, -36, 5); g.lineTo(-36, 36); g.lineTo(44, 36); g.closePath(); g.fill();
  g.globalAlpha = 0.72; g.strokeStyle = P.rim; g.lineWidth = 2.8;
  g.beginPath(); g.moveTo(30, -12); g.quadraticCurveTo(40, 1, 25, 14); g.stroke();
  g.restore();
  g.strokeStyle = P.ink; g.lineWidth = 1.9; g.stroke(torsoPath);

  // 5) Feathered Thigh & Razor Curved Anime Talons reaching forward
  const tr = 1 + dive * 0.42;
  g.save(); g.translate(10, 17);
  g.fillStyle = P.chest1; g.strokeStyle = P.ink; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(-10, -4); g.quadraticCurveTo(-4, 11, 7, 10); g.quadraticCurveTo(14, 3, 8, -6); g.closePath(); g.fill(); g.stroke();
  for (const [ox, oy, sc2] of [[0, 0, 1], [10, -3, 0.85]]) {
    g.save(); g.translate(ox, oy); g.scale(sc2, sc2);
    g.strokeStyle = P.ink; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, 6); g.lineTo(10 * tr, 14); g.stroke();
    g.strokeStyle = P.talon; g.lineWidth = 3; g.stroke();
    for (const [cx, cy, tx, ty] of [[18, 11, 26, 19], [16, 18, 21, 27], [6, 18, 2, 26]]) {
      g.fillStyle = '#fff9e6'; g.strokeStyle = P.ink; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(10 * tr, 13); g.quadraticCurveTo(cx * tr, cy, tx * tr, ty); g.quadraticCurveTo((cx - 4) * tr, cy + 2, 8 * tr, 16); g.closePath(); g.fill(); g.stroke();
    }
    g.restore();
  }
  g.restore();

  // 6) Sleek Fierce Anime Raptor Head + Jagged Feathered Neck Ruff (seamless anime silhouette!)
  g.save(); g.translate(29, -20);
  // Swept-back dynamic anime crest plumes streaming sharply backward from crown
  for (const [x1, y1, w2, col] of [[-28, -22, 10, P.crest], [-38, -11, 9.5, P.crest2], [-30, 0, 8.5, P.crest]]) {
    plume(-4, -9, x1 * 0.55, y1 * 0.85 - 4, x1 - tier * 6, y1 - tier * 3, w2, P.head0, col, P.rim);
  }
  // Tier 2/3 sleek angular anime forehead crest / crown
  if (tier >= 2) {
    g.fillStyle = '#ffe066'; g.strokeStyle = P.ink; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, -14); g.lineTo(-9, -28); g.lineTo(4, -18); g.lineTo(10, -29); g.lineTo(15, -13); g.closePath(); g.fill(); g.stroke();
  }
  // Streamlined raptor skull flowing cleanly down into jagged feathered neck-ruff hackles!
  const hg = g.createLinearGradient(16, -16, -16, 18);
  hg.addColorStop(0, P.head0); hg.addColorStop(0.68, P.head1); hg.addColorStop(1, P.headSh);
  const headPath = new Path2D();
  headPath.moveTo(-16, 14);
  headPath.bezierCurveTo(-18, -2, -10, -16, 6, -16);
  headPath.bezierCurveTo(17, -16, 23, -10, 23, -3);
  headPath.quadraticCurveTo(21, 5, 13, 10);
  headPath.lineTo(15, 17); headPath.lineTo(6, 12); headPath.lineTo(4, 21); headPath.lineTo(-4, 14); headPath.lineTo(-9, 22); headPath.lineTo(-14, 15);
  headPath.closePath();
  g.fillStyle = hg; g.fill(headPath);
  g.save(); g.clip(headPath);
  g.fillStyle = P.headSh; g.globalAlpha = 0.55;
  g.beginPath(); g.moveTo(-18, 4); g.quadraticCurveTo(4, 6, 22, 0); g.lineTo(24, 26); g.lineTo(-20, 26); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = P.ink; g.lineWidth = 1.8; g.stroke(headPath);

  // Sharp hooked anime eagle beak (fiercely curved tip, slight battle screech)
  g.fillStyle = tier === 3 ? '#3a1478' : '#73101d';
  g.beginPath(); g.moveTo(19, -2); g.lineTo(36, 2); g.lineTo(21, 8); g.closePath(); g.fill();
  g.fillStyle = P.beak1; g.strokeStyle = P.ink; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(18, 4); g.quadraticCurveTo(27, 6, 33, 7); g.quadraticCurveTo(25, 10.5, 16, 8); g.closePath(); g.fill(); g.stroke();
  const bkg = g.createLinearGradient(19, -9, 44, 6);
  bkg.addColorStop(0, P.beak0); bkg.addColorStop(1, P.beak1);
  g.fillStyle = bkg; g.strokeStyle = P.ink; g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(17, -9);
  g.bezierCurveTo(31, -10, 42, -4, 45, 7.5);
  g.quadraticCurveTo(38, 4.5, 34, 1.5);
  g.quadraticCurveTo(25, 0.5, 18, 1.5);
  g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = '#fffbe0'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(21, -6.5); g.quadraticCurveTo(33, -6, 39, 0); g.stroke();

  // Razor-narrow intense anime hawk eye tucked under sharp furrowed brow ridge
  if (tier >= 2) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const eg = g.createRadialGradient(12, -5.5, 0, 12, -5.5, 11);
    eg.addColorStop(0, '#fff'); eg.addColorStop(0.45, P.eye); eg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = eg; g.beginPath(); g.arc(12, -5.5, 11, 0, 6.283); g.fill(); g.restore();
  }
  g.fillStyle = '#fff'; g.strokeStyle = P.ink; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(3, -8.5); g.lineTo(18.5, -5); g.quadraticCurveTo(13, -0.5, 5, -2.5); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = P.eye; g.beginPath(); g.arc(11.8, -5.2, 2.9, 0, 6.283); g.fill();
  g.fillStyle = P.pupil; g.beginPath(); g.ellipse(12.4, -5.2, 1.0, 2.2, 0.1, 0, 6.283); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(10.8, -6.2, 1.0, 0, 6.283); g.fill();
  g.strokeStyle = P.ink; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(1, -10.5); g.lineTo(19.5, -5.2); g.stroke();
  g.restore();

  // 7) Majestic Sweeping S-Curved Foreground Anime Wing (rises steeply up-forward, sweeps dramatically back!)
  g.save();
  g.translate(2, -8);
  g.rotate(0.18 - beat * 0.42 - dive * 0.24);
  const wSpan = 114 + tier * 10;

  // 7 long, sweeping, tightly layered scythe-curved primary flight feathers fanning cleanly from wrist to back
  const tips = [];
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const bx = -4 - u * 30, by = -22 + u * 26;
    const tx = -42 - u * 66 + (1 - u) * 28, ty = -wSpan * (1.02 - u * 0.72) + Math.pow(u, 1.6) * 26;
    const cx = (bx + tx) * 0.5 + (1 - u) * 14, cy = (by + ty) * 0.5 - 16;
    tips.push([tx, ty]);
    plume(bx, by, cx, cy, tx, ty, 16 - u * 3, i < 3 ? P.w0 : P.w1, i < 4 ? P.tip : P.w2, P.rim);
  }

  // Tier 2 Phoenix flame licks / Tier 3 lightning wisps anchored DIRECTLY onto the outer primary feather tips!
  if (tier >= 2) {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const [fx, fy] = tips[i], sw = Math.sin(t * 0.018 + i * 1.4) * 9;
      const flg = g.createLinearGradient(fx, fy, fx - 32, fy - 14 + sw);
      flg.addColorStop(0, tier === 3 ? 'rgba(130,245,255,.94)' : 'rgba(255,235,120,.94)');
      flg.addColorStop(0.5, tier === 3 ? 'rgba(175,110,255,.55)' : 'rgba(255,95,25,.6)');
      flg.addColorStop(1, 'rgba(255,50,10,0)');
      g.fillStyle = flg;
      g.beginPath(); g.moveTo(fx + 5, fy - 3); g.quadraticCurveTo(fx - 14, fy - 14 + sw, fx - 34, fy - 6 + sw); g.quadraticCurveTo(fx - 14, fy + 6 + sw, fx + 3, fy + 5); g.closePath(); g.fill();
    }
    g.restore();
  }

  // Graceful S-curved muscular wing shoulder & scalloped secondary covert plumage
  const covG = g.createLinearGradient(14, -14, -54, -wSpan * 0.62);
  covG.addColorStop(0, P.w0); covG.addColorStop(0.55, P.w1); covG.addColorStop(1, P.w2);
  const wingPath = new Path2D();
  wingPath.moveTo(12, -2);
  wingPath.bezierCurveTo(22, -38, 6, -wSpan * 0.62, -22, -wSpan * 0.80);
  wingPath.quadraticCurveTo(-20, -wSpan * 0.56, -36, -wSpan * 0.58);
  wingPath.quadraticCurveTo(-34, -wSpan * 0.36, -50, -wSpan * 0.36);
  wingPath.quadraticCurveTo(-44, -18, -56, -12);
  wingPath.quadraticCurveTo(-24, 6, 12, -2);
  wingPath.closePath();
  g.fillStyle = covG; g.fill(wingPath);
  g.save(); g.clip(wingPath);
  g.fillStyle = P.wSh; g.globalAlpha = 0.44;
  g.beginPath(); g.moveTo(10, -4); g.quadraticCurveTo(-20, -24, -60, -18); g.lineTo(-64, 16); g.lineTo(24, 16); g.closePath(); g.fill();
  g.globalAlpha = 0.9; g.strokeStyle = P.rim; g.lineWidth = 3.0;
  g.beginPath(); g.moveTo(10, -4); g.bezierCurveTo(18, -36, 4, -wSpan * 0.58, -20, -wSpan * 0.76); g.stroke();
  g.restore();
  g.strokeStyle = P.ink; g.lineWidth = 1.85; g.stroke(wingPath);

  // Tier 3 crackling cyan lightning vein down the near wing
  if (tier === 3) {
    g.save(); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = '#9cfaff'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(6, -10); g.lineTo(-6, -34); g.lineTo(2, -48); g.lineTo(-18, -wSpan * 0.74); g.stroke();
    g.restore();
  }
  g.restore();

  g.restore();
}

// Faceted 3D crystalline Frost Lance launched out of the champion's card seal
function paintIceLance(g, x, y, ang, len, w, tier = 1, t = 0) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const L = len, W = w;
  // luminous frost aura around the spear
  g.save(); g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(L * 0.15, 0, 2, 0, 0, L * 0.85);
  ag.addColorStop(0, tier === 3 ? 'rgba(210,185,255,.72)' : 'rgba(180,242,255,.68)');
  ag.addColorStop(0.5, tier === 3 ? 'rgba(120,235,255,.35)' : 'rgba(80,175,255,.32)');
  ag.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ag; g.beginPath(); g.ellipse(0, 0, L * 0.85, W * 2.4, 0, 0, 6.283); g.fill();
  g.restore();

  // Tier 2/3 twin crystalline wing-barbs near the crossguard
  if (tier >= 2) {
    for (const sy of [-1, 1]) {
      g.fillStyle = tier === 3 ? 'rgba(195,165,255,.9)' : 'rgba(140,215,255,.9)';
      g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-L * 0.18, sy * W * 0.45);
      g.lineTo(-L * 0.04, sy * W * (tier === 3 ? 1.85 : 1.45));
      g.lineTo(-L * 0.42, sy * W * 0.72);
      g.closePath(); g.fill(); g.stroke();
    }
  }

  // upper sunlit crystal facet
  const ug = g.createLinearGradient(-L * 0.55, -W, L * 0.55, 0);
  ug.addColorStop(0, tier === 3 ? 'rgba(215,205,255,.88)' : 'rgba(195,238,255,.88)');
  ug.addColorStop(0.6, 'rgba(255,255,255,.98)');
  ug.addColorStop(1, '#ffffff');
  g.fillStyle = ug;
  g.beginPath(); g.moveTo(L * 0.55, 0); g.lineTo(-L * 0.15, -W); g.lineTo(-L * 0.55, 0); g.closePath(); g.fill();

  // lower refracted sapphire/violet crystal facet
  const lg = g.createLinearGradient(-L * 0.55, 0, L * 0.55, W);
  lg.addColorStop(0, tier === 3 ? 'rgba(130,85,235,.92)' : 'rgba(55,135,235,.92)');
  lg.addColorStop(0.65, tier === 3 ? 'rgba(120,235,255,.95)' : 'rgba(145,220,255,.95)');
  lg.addColorStop(1, '#ffffff');
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(L * 0.55, 0); g.lineTo(-L * 0.15, W); g.lineTo(-L * 0.55, 0); g.closePath(); g.fill();

  // razor-sharp center ridge & white diamond specular edge
  g.strokeStyle = 'rgba(255,255,255,.96)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(-L * 0.55, 0); g.lineTo(L * 0.55, 0); g.stroke();
  g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(L * 0.55, 0); g.lineTo(-L * 0.15, -W); g.lineTo(-L * 0.55, 0); g.lineTo(-L * 0.15, W); g.closePath(); g.stroke();

  // Tier 3 spinning aurora frost halo ring around the lance shaft
  if (tier === 3) {
    g.save(); g.translate(-L * 0.18, 0); g.scale(0.32, 1); g.rotate(t * 0.012);
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(175,245,255,.9)'; g.lineWidth = 2.6;
    g.beginPath(); g.arc(0, 0, W * 1.9, 0, 6.283); g.stroke();
    g.restore();
  }
  g.restore();
}

// ---- 6 NEW ANIME-STYLED ATTACK PAINTERS: Katana, Kitsune, Direwolf/Fenrir, Holographic Cards, Kraken, Valkyrie Swords ----

// 1) Ornate Curved Anime Katana (distinct sori curve, hamon bevel, floral tsuba, fluttering silk sageo) + Demon Slayer Curved Breathing Slash Wave
function paintKatana(g, x, y, s, ang, drawFrac = 1, tier = 1, t = 0) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const P = tier === 3
    ? { ink: '#120529', aura: 'rgba(175,120,255,.62)', edge: '#9ef8ff', b0: '#ffffff', b1: '#dcc4ff', b2: '#4f28a3', wrap: '#3b1278', cord: '#94f8ff', guard: '#ffe278', saya: '#170833', silk: '#c084ff' }
    : tier === 2
      ? { ink: '#29050a', aura: 'rgba(255,70,50,.6)', edge: '#ffe896', b0: '#fffaf0', b1: '#ffb8a6', b2: '#7a1220', wrap: '#5c0c18', cord: '#ffd65c', guard: '#ffd254', saya: '#2b0810', silk: '#ff4d4d' }
      : { ink: '#1c0b16', aura: 'rgba(255,155,195,.5)', edge: '#ffd6e8', b0: '#ffffff', b1: '#e0e7f5', b2: '#5f6f8c', wrap: '#1e1829', cord: '#ff8fb8', guard: '#f5c762', saya: '#1a1524', silk: '#ff99bd' };

  // Luminous blade slipstream aura
  g.save(); g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(64, -8, 8, 64, -8, 165);
  ag.addColorStop(0, P.aura); ag.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ag; g.beginPath(); g.ellipse(64, -8, 165, 36, -0.1, 0, 6.283); g.fill();
  g.restore();

  // Fluttering silk sageo tassel ribbon off the pommel
  const sw = Math.sin(t * 0.014) * 12;
  g.strokeStyle = P.silk; g.lineWidth = 3.2;
  g.beginPath(); g.moveTo(-72, 0); g.bezierCurveTo(-96, -12 + sw, -116, 16 - sw, -138, 4 + sw * 0.7); g.stroke();
  g.strokeStyle = P.guard; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(-72, 2); g.bezierCurveTo(-92, 12 - sw * 0.7, -110, -8 + sw, -128, 10 - sw * 0.5); g.stroke();

  // Gracefully curved Japanese katana blade (pronounced sori curve + kissaki point)
  const bLen = 172 + tier * 16;
  const blade = new Path2D();
  blade.moveTo(-12, -5.5);
  blade.quadraticCurveTo(bLen * 0.56, -13, bLen, -28);
  blade.lineTo(bLen + 18, -16);
  blade.quadraticCurveTo(bLen * 0.58, -1, -12, 4.5);
  blade.closePath();
  const bg = g.createLinearGradient(0, -26, 0, 6);
  bg.addColorStop(0, P.b0); bg.addColorStop(0.52, P.b1); bg.addColorStop(1, P.b2);
  g.fillStyle = bg; g.fill(blade);
  // Crisp shinogi spine bevel & wavy hamon temper pattern
  g.save(); g.clip(blade);
  g.fillStyle = P.b2; g.globalAlpha = 0.45;
  g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(bLen * 0.56, -6, bLen + 14, -20); g.lineTo(bLen + 20, 6); g.lineTo(-12, 10); g.closePath(); g.fill();
  g.globalAlpha = 0.92; g.strokeStyle = '#ffffff'; g.lineWidth = 2.1;
  g.beginPath();
  for (let i = 0; i <= 16; i++) {
    const u = i / 16, px = -8 + u * (bLen + 12);
    const py = -1.5 - u * u * 18 + Math.sin(i * 1.45) * 2;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.stroke();
  g.restore();
  g.strokeStyle = P.ink; g.lineWidth = 1.7; g.stroke(blade);
  // Gleaming elemental edge highlight along the razor curve
  g.save(); g.globalCompositeOperation = 'lighter';
  g.strokeStyle = P.edge; g.lineWidth = 2.6 + Math.sin(t * 0.02) * 0.6;
  g.beginPath(); g.moveTo(-10, -5.5); g.quadraticCurveTo(bLen * 0.56, -13.5, bLen + 16, -16.5); g.stroke();
  g.restore();

  // Sliding lacquered scabbard (saya) when unsheathing
  if (drawFrac < 0.94) {
    const sx = (1 - drawFrac) * (bLen * 0.84) - bLen * 0.06;
    g.save(); g.translate(sx, 0);
    g.fillStyle = P.saya; g.strokeStyle = P.ink; g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, -8); g.quadraticCurveTo(bLen * 0.56, -16, bLen + 12, -31);
    g.lineTo(bLen + 16, -14); g.quadraticCurveTo(bLen * 0.58, 2, 0, 7); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = P.guard; g.fillRect(2, -8, 11, 15);
    g.restore();
  }

  // Ornate gilded floral Tsuba (handguard) + habaki blade collar
  g.fillStyle = P.guard; g.strokeStyle = P.ink; g.lineWidth = 1.5;
  g.fillRect(-12, -5.5, 9, 10.5); g.strokeRect(-12, -5.5, 9, 10.5);
  g.beginPath(); g.ellipse(-15, 0, 5.5, 17, 0, 0, 6.283); g.fill(); g.stroke();
  g.fillStyle = P.ink; g.beginPath(); g.ellipse(-15, -7.5, 1.8, 3.3, 0, 0, 6.283); g.ellipse(-15, 7.5, 1.8, 3.3, 0, 0, 6.283); g.fill();

  // Diamond-laced Tsuka (hilt) + gilded kashira pommel
  g.fillStyle = P.wrap; g.strokeStyle = P.ink; g.lineWidth = 1.6;
  g.beginPath(); g.roundRect ? g.roundRect(-70, -5.5, 53, 11, 3) : g.rect(-70, -5.5, 53, 11); g.fill(); g.stroke();
  g.strokeStyle = P.cord; g.lineWidth = 1.65;
  for (let i = 0; i < 7; i++) {
    const hx = -64 + i * 7.2;
    g.beginPath(); g.moveTo(hx, -5); g.lineTo(hx + 4, 5); g.moveTo(hx + 4, -5); g.lineTo(hx, 5); g.stroke();
  }
  g.fillStyle = P.guard; g.fillRect(-73, -6, 6, 12); g.strokeRect(-73, -6, 6, 12);
  g.restore();
}
function paintKatanaArc(g, x, y, r, startA, endA, maxW, tier = 1, t = 0) {
  // Demon Slayer / Vergil sweeping tapered curved crescent slash wave!
  const P = tier === 3
    ? { ink: '#140533', c0: '#c084ff', c1: '#7cf7ff', core: '#ffffff', glow: 'rgba(170,110,255,.78)' }
    : tier === 2
      ? { ink: '#2e050a', c0: '#ff3b2e', c1: '#ffd254', core: '#fff8e0', glow: 'rgba(255,80,35,.78)' }
      : { ink: '#260816', c0: '#ff70a6', c1: '#ffd6e8', core: '#ffffff', glow: 'rgba(255,145,195,.72)' };
  const segs = 22, O = [], I = [], M = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = startA + (endA - startA) * u;
    const taper = Math.pow(Math.sin(u * Math.PI), 0.72);
    const w = maxW * taper;
    const ca = Math.cos(a), sa = Math.sin(a);
    O.push([x + ca * (r + w * 0.55), y + sa * (r + w * 0.55)]);
    I.push([x + ca * (r - w * 0.72), y + sa * (r - w * 0.72)]);
    M.push([x + ca * (r + w * 0.16), y + sa * (r + w * 0.16)]);
  }
  const path = new Path2D();
  path.moveTo(O[0][0], O[0][1]);
  for (let i = 1; i <= segs; i++) path.lineTo(O[i][0], O[i][1]);
  for (let i = segs; i >= 0; i--) path.lineTo(I[i][0], I[i][1]);
  path.closePath();

  g.save();
  g.shadowColor = P.glow; g.shadowBlur = 16;
  const gr = g.createLinearGradient(O[0][0], O[0][1], O[segs][0], O[segs][1]);
  gr.addColorStop(0, P.c0); gr.addColorStop(0.55, P.c1); gr.addColorStop(1, P.c0);
  g.fillStyle = gr; g.fill(path);
  g.shadowBlur = 0;
  // Calligraphic dark anime ink accent edge + razor white inner gleam
  g.strokeStyle = P.ink; g.lineWidth = 2; g.stroke(path);
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  g.strokeStyle = P.core; g.lineWidth = Math.max(2.2, maxW * 0.22);
  g.beginPath();
  for (let i = 2; i <= segs - 2; i++) i === 2 ? g.moveTo(M[i][0], M[i][1]) : g.lineTo(M[i][0], M[i][1]);
  g.stroke();
  // Leading 4-point anime blade-flash star at end of arc
  const tip = O[segs - 1];
  g.translate(tip[0], tip[1]); g.rotate(t * 0.005);
  g.fillStyle = '#ffffff';
  for (let k = 0; k < 2; k++) { g.rotate(Math.PI * 0.5); g.beginPath(); g.ellipse(0, 0, maxW * 0.9, 2.4, 0, 0, 6.283); g.fill(); }
  g.restore();
  g.restore();
}

// 2) Majestic Shinto Torii Gate + Cel-Shaded Kitsunebi Foxfire + Lush 9-Tail Celestial Anime Spirit Kitsune
function paintToriiGate(g, x, y, s, open, tier = 1, t = 0) {
  if (open <= 0.02) return;
  const P = tier === 3
    ? { ink: '#140530', red0: '#d92648', red1: '#6e0d24', cap: '#1a0b38', gold: '#ffe484', aura: 'rgba(175,120,255,.55)', ring: '#9cfaff' }
    : tier === 2
      ? { ink: '#290508', red0: '#e62e2e', red1: '#780e14', cap: '#26080c', gold: '#ffd65c', aura: 'rgba(255,105,40,.52)', ring: '#ffd65c' }
      : { ink: '#171026', red0: '#d93848', red1: '#6e1624', cap: '#1a1529', gold: '#f5d27a', aura: 'rgba(120,225,255,.42)', ring: '#8cf4ff' };
  g.save(); g.translate(x, y); g.scale(s * (0.65 + 0.35 * open), s * (0.65 + 0.35 * open));
  g.globalAlpha = Math.min(1, open * 1.35); g.lineJoin = 'round'; g.lineCap = 'round';

  // Rotating Shinto Spirit Ring Halo behind the Torii Gate
  g.save(); g.globalCompositeOperation = 'lighter';
  const hg = g.createRadialGradient(0, -18, 12, 0, -18, 122);
  hg.addColorStop(0, P.aura); hg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hg; g.beginPath(); g.arc(0, -18, 122, 0, 6.283); g.fill();
  g.translate(0, -18); g.rotate(t * 0.0018);
  g.strokeStyle = P.gold; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 82, 0, 6.283); g.stroke();
  g.strokeStyle = P.ring; g.lineWidth = 1.4; g.setLineDash([9, 7]); g.beginPath(); g.arc(0, 0, 94, 0, 6.283); g.stroke();
  g.setLineDash([]);
  g.restore();

  if (tier >= 2) {
    // Architectural Vermilion & Gold Shinto Torii Gate (Tier 2 & Tier 3!)
    const pg = g.createLinearGradient(-64, -46, 64, 62); pg.addColorStop(0, P.red0); pg.addColorStop(1, P.red1);
    g.fillStyle = pg; g.strokeStyle = P.ink; g.lineWidth = 2;
    // Two slightly angled vermilion pillars + dark stone pedestals
    for (const sx of [-1, 1]) {
      g.beginPath(); g.moveTo(sx * 54, -42); g.lineTo(sx * 68, -42); g.lineTo(sx * 74, 64); g.lineTo(sx * 58, 64); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = P.cap; g.fillRect(sx > 0 ? 55 : -77, 56, 22, 11); g.strokeRect(sx > 0 ? 55 : -77, 56, 22, 11);
      g.fillStyle = pg;
    }
    // Lower nuki tie-beam + gilded central shrine plaque
    g.fillRect(-84, -20, 168, 12); g.strokeRect(-84, -20, 168, 12);
    g.fillStyle = P.cap; g.fillRect(-14, -40, 28, 28); g.strokeRect(-14, -40, 28, 28);
    g.strokeStyle = P.gold; g.lineWidth = 1.6; g.strokeRect(-10, -36, 20, 20);
    // Upturned curved kasagi roof lintel + dark cap + gilded ends
    g.fillStyle = pg; g.strokeStyle = P.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-104, -52); g.quadraticCurveTo(0, -34, 104, -52); g.lineTo(96, -34); g.quadraticCurveTo(0, -22, -96, -34); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = P.cap;
    g.beginPath(); g.moveTo(-108, -57); g.quadraticCurveTo(0, -38, 108, -57); g.lineTo(104, -47); g.quadraticCurveTo(0, -31, -104, -47); g.closePath(); g.fill(); g.stroke();
    // Braided golden shimenawa rope + 5 crisp white zigzag shide paper talismans!
    g.strokeStyle = P.gold; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-58, -8); g.quadraticCurveTo(0, 6, 58, -8); g.stroke();
    g.fillStyle = '#ffffff'; g.strokeStyle = P.ink; g.lineWidth = 1.1;
    for (const rx of [-36, -18, 0, 18, 36]) {
      const ry = -2 + (1 - Math.abs(rx) / 48) * 5;
      g.beginPath(); g.moveTo(rx - 3, ry); g.lineTo(rx + 3, ry); g.lineTo(rx + 5, ry + 7); g.lineTo(rx - 1, ry + 9); g.lineTo(rx + 2, ry + 16); g.lineTo(rx - 4, ry + 13); g.lineTo(rx - 1, ry + 7); g.closePath(); g.fill(); g.stroke();
    }
  }
  g.restore();
}
function paintFoxfire(g, x, y, r, tier = 1, t = 0, phase = 0) {
  const P = tier === 3
    ? { c0: '#ffffff', c1: '#8cfaff', c2: '#9333ea', glow: 'rgba(140,245,255,.78)' }
    : tier === 2
      ? { c0: '#fffbeb', c1: '#ffd24c', c2: '#ef4444', glow: 'rgba(255,120,40,.78)' }
      : { c0: '#ffffff', c1: '#7cf7ff', c2: '#3b82f6', glow: 'rgba(110,225,255,.74)' };
  const sway = Math.sin(t * 0.016 + phase) * r * 0.35;
  g.save(); g.translate(x, y);
  g.save(); g.globalCompositeOperation = 'lighter';
  const hg = g.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
  hg.addColorStop(0, P.glow); hg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hg; g.beginPath(); g.arc(0, 0, r * 1.9, 0, 6.283); g.fill();
  g.restore();
  // Crisp S-curved anime spirit-flame teardrop
  const fl = new Path2D();
  fl.moveTo(0, r * 0.85);
  fl.bezierCurveTo(-r * 0.95, r * 0.65, -r * 0.85, -r * 0.35, sway, -r * 1.75);
  fl.bezierCurveTo(r * 0.45, -r * 0.65, r * 0.98, r * 0.45, 0, r * 0.85);
  fl.closePath();
  const gr = g.createLinearGradient(0, -r * 1.6, 0, r * 0.85);
  gr.addColorStop(0, P.c2); gr.addColorStop(0.55, P.c1); gr.addColorStop(1, P.c0);
  g.fillStyle = gr; g.fill(fl);
  g.fillStyle = P.c0; g.beginPath(); g.ellipse(0, r * 0.15, r * 0.34, r * 0.48, 0, 0, 6.283); g.fill();
  g.restore();
}
function paintKitsune(g, x, y, s, rot, stride, tier = 1, t = 0) {
  const facingLeft = Math.cos(rot) < 0;
  let pitch = facingLeft ? Math.atan2(Math.sin(rot), -Math.cos(rot)) : rot;
  pitch = Math.max(-0.4, Math.min(0.4, pitch * 0.38));
  g.save(); g.translate(x, y);
  if (facingLeft) g.scale(-1, 1);
  g.rotate(pitch); g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';

  const P = tier === 3
    ? {
      ink: '#160538', aura0: 'rgba(180,125,255,.5)', aura1: 'rgba(110,248,255,.24)',
      fur0: '#ffffff', fur1: '#ede4ff', furSh: '#ae94e8', mark: '#8f42ff',
      tip0: '#7cf7ff', tip1: '#ffe680', eye: '#7cf7ff', pupil: '#160438', earIn: '#d8b4fe', scarf: '#8cfaff',
    }
    : tier === 2
      ? {
        ink: '#300608', aura0: 'rgba(255,115,40,.5)', aura1: 'rgba(255,40,25,.22)',
        fur0: '#fff8ec', fur1: '#ffd4a3', furSh: '#db7448', mark: '#d91e2a',
        tip0: '#ff3b1f', tip1: '#ffe678', eye: '#ffd84d', pupil: '#380404', earIn: '#ff705c', scarf: '#ffd65c',
      }
      : {
        ink: '#170f29', aura0: 'rgba(115,225,255,.42)', aura1: 'rgba(255,95,85,.18)',
        fur0: '#ffffff', fur1: '#eef4ff', furSh: '#b8c8e6', mark: '#e63946',
        tip0: '#5ce1ff', tip1: '#a8f8ff', eye: '#ffb703', pupil: '#1b0d29', earIn: '#ff9ebb', scarf: '#ff6b7a',
      };

  // Radiant spirit aura
  g.save(); g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(-8, -4, 14, -8, -4, tier >= 2 ? 142 : 108);
  ag.addColorStop(0, P.aura0); ag.addColorStop(0.55, P.aura1); ag.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ag; g.beginPath(); g.arc(-8, -4, tier >= 2 ? 142 : 108, 0, 6.283); g.fill();
  g.restore();

  // Flowing Celestial Hagoromo Silk Scarf arching behind the Kitsune's shoulders!
  const scW = Math.sin(t * 0.011) * 10;
  g.save(); g.globalAlpha = 0.85;
  const scG = g.createLinearGradient(-72, -55, 68, -20);
  scG.addColorStop(0, P.scarf); scG.addColorStop(0.5, '#ffffff'); scG.addColorStop(1, P.tip0);
  g.strokeStyle = scG; g.lineWidth = tier === 3 ? 8 : 6;
  g.beginPath();
  g.moveTo(-78, -28 + scW); g.bezierCurveTo(-48, -82 - scW, 24, -84 + scW, 66, -34 - scW * 0.6);
  g.stroke();
  g.restore();

  // LUSH, BILLOWING S-CURVED SCALLOPED ANIME FOX TAILS (3 -> 6 -> 9 majestic plume tails!)
  const nTails = tier === 3 ? 9 : tier === 2 ? 6 : 3;
  for (let i = 0; i < nTails; i++) {
    const u = nTails === 1 ? 0 : (i / (nTails - 1)) * 2 - 1;
    const baseA = Math.PI + u * (tier === 3 ? 1.38 : tier === 2 ? 1.18 : 0.78);
    const wave = Math.sin(t * 0.01 + i * 0.9) * 12;
    const len = (108 + tier * 12) - Math.abs(u) * 16;
    const c1x = -22 + Math.cos(baseA + 0.34) * len * 0.44, c1y = 6 + Math.sin(baseA + 0.34) * len * 0.44 - 8 + wave * 0.4;
    const c2x = -22 + Math.cos(baseA - 0.28) * len * 0.82, c2y = 6 + Math.sin(baseA - 0.28) * len * 0.82 - 14 + wave;
    const tx = -22 + Math.cos(baseA - 0.08) * len, ty = 6 + Math.sin(baseA - 0.08) * len * 0.88 + wave;
    const dx = tx + 22, dy = ty - 6, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const tw = (tier === 3 ? 21 : tier === 2 ? 23 : 26) * (1 - Math.abs(u) * 0.16);
    const tailP = new Path2D();
    tailP.moveTo(-20, 6);
    tailP.bezierCurveTo(c1x + nx * tw * 1.15, c1y + ny * tw * 1.15, c2x + nx * tw * 0.9, c2y + ny * tw * 0.9, tx, ty);
    // Scalloped fur tuft notch on outer-lower edge for authentic anime plush tail silhouette!
    tailP.quadraticCurveTo(c2x - nx * tw * 0.52, c2y - ny * tw * 0.52, c1x - nx * tw * 0.68, c1y - ny * tw * 0.68);
    tailP.quadraticCurveTo(-24 - nx * tw * 0.32, 10 - ny * tw * 0.32, -20, 12);
    tailP.closePath();
    const tg = g.createLinearGradient(-20, 8, tx, ty);
    tg.addColorStop(0, P.fur0); tg.addColorStop(0.5, P.fur1); tg.addColorStop(0.78, P.tip0); tg.addColorStop(1, P.tip1);
    g.fillStyle = tg; g.fill(tailP);
    // Cel-shaded under-shadow along tail base
    g.save(); g.clip(tailP);
    g.fillStyle = P.furSh; g.globalAlpha = 0.42;
    g.beginPath(); g.moveTo(-20, 8); g.quadraticCurveTo(c1x, c1y, tx, ty); g.lineTo(c1x - nx * tw * 1.4, c1y - ny * tw * 1.4); g.closePath(); g.fill();
    g.restore();
    g.strokeStyle = P.ink; g.lineWidth = 1.6; g.stroke(tailP);
    // Luminous elemental foxfire tip flare
    g.save(); g.globalCompositeOperation = 'lighter';
    const fg = g.createRadialGradient(tx, ty, 0, tx, ty, 14);
    fg.addColorStop(0, '#fff'); fg.addColorStop(0.45, P.tip0); fg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fg; g.beginPath(); g.arc(tx, ty, 14, 0, 6.283); g.fill();
    g.restore();
  }

  // Agile Leaping Fox Body & Hind Legs
  const leap = Math.sin(stride) * 6;
  g.fillStyle = P.furSh; g.strokeStyle = P.ink; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(-14, 10); g.quadraticCurveTo(-34, 28 + leap, -46, 36 + leap); g.lineTo(-39, 41 + leap); g.quadraticCurveTo(-22, 31 + leap, -4, 18); g.closePath(); g.fill(); g.stroke();

  const torso = new Path2D();
  torso.moveTo(22, -16);
  torso.bezierCurveTo(36, -6, 34, 12, 18, 19);
  torso.bezierCurveTo(-2, 24, -24, 18, -32, 6);
  torso.bezierCurveTo(-22, -10, 0, -21, 22, -16);
  torso.closePath();
  const bg = g.createLinearGradient(26, -16, -24, 20);
  bg.addColorStop(0, P.fur0); bg.addColorStop(0.65, P.fur1); bg.addColorStop(1, P.furSh);
  g.fillStyle = bg; g.fill(torso);
  g.save(); g.clip(torso);
  g.fillStyle = P.furSh; g.globalAlpha = 0.5;
  g.beginPath(); g.moveTo(30, 8); g.quadraticCurveTo(0, 19, -34, 5); g.lineTo(-34, 30); g.lineTo(36, 30); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = P.ink; g.lineWidth = 1.8; g.stroke(torso);

  // Graceful reaching front paws + glowing shrine cuffs
  for (const [ox, oy, sc2] of [[18, 10, 1], [7, 15, 0.88]]) {
    g.save(); g.translate(ox, oy); g.scale(sc2, sc2);
    g.fillStyle = P.fur0; g.strokeStyle = P.ink; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(-4, -2); g.quadraticCurveTo(14, 12 - leap * 0.5, 28, 22 - leap * 0.5); g.lineTo(22, 27 - leap * 0.5); g.quadraticCurveTo(6, 17 - leap * 0.5, -8, 6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = P.mark; g.beginPath(); g.ellipse(23, 22 - leap * 0.5, 5.5, 3.2, 0.5, 0, 6.283); g.fill();
    g.restore();
  }

  // Lush Layered Anime Chest Ruff + Sacred Shinto Collar Rope & Golden Bell!
  g.fillStyle = P.fur0; g.strokeStyle = P.ink; g.lineWidth = 1.65;
  g.beginPath();
  g.moveTo(12, -22); g.lineTo(34, -12); g.lineTo(39, 2); g.lineTo(28, 7); g.lineTo(32, 17);
  g.lineTo(17, 12); g.lineTo(14, 22); g.lineTo(4, 12); g.lineTo(-4, 18); g.lineTo(-2, -10); g.closePath();
  g.fill(); g.stroke();
  // Sacred vermilion rope collar + golden shrine suzu bell + white shide charm
  g.strokeStyle = P.mark; g.lineWidth = 3.8;
  g.beginPath(); g.moveTo(6, -13); g.quadraticCurveTo(22, -2, 29, 10); g.stroke();
  g.fillStyle = '#ffe278'; g.strokeStyle = P.ink; g.lineWidth = 1.4;
  g.beginPath(); g.arc(28, 12, 5.5, 0, 6.283); g.fill(); g.stroke();
  g.strokeStyle = P.ink; g.lineWidth = 1.2; g.beginPath(); g.moveTo(24, 12); g.lineTo(32, 12); g.stroke();

  // Sculpted Aristocratic Anime Fox Head (3/4 profile, tall swept feathered ears, glowing kumadori markings)
  g.save(); g.translate(31, -22);
  for (const [ex, ey, tx, ty, flipE] of [[-13, -10, -28, -50, -1], [0, -13, -6, -54, 1]]) {
    g.fillStyle = P.fur0; g.strokeStyle = P.ink; g.lineWidth = 1.7;
    g.beginPath(); g.moveTo(ex - 7, ey + 5); g.quadraticCurveTo(ex - 6, ey - 20, tx, ty); g.quadraticCurveTo(ex + 10, ey - 18, ex + 9, ey + 3); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = P.earIn;
    g.beginPath(); g.moveTo(ex - 2, ey + 2); g.quadraticCurveTo(ex - 1, ey - 13, tx + flipE * 2, ty + 10); g.quadraticCurveTo(ex + 5, ey - 11, ex + 4, ey + 1); g.closePath(); g.fill();
    g.fillStyle = P.mark;
    g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx - 4, ty + 12); g.lineTo(tx + 4.5, ty + 10); g.closePath(); g.fill();
  }
  const head = new Path2D();
  head.moveTo(-17, 10);
  head.bezierCurveTo(-19, -9, -8, -21, 9, -18);
  head.bezierCurveTo(20, -16, 28, -9, 43, -2);
  head.quadraticCurveTo(45, 2, 37, 7);
  head.quadraticCurveTo(23, 12, 11, 13);
  head.lineTo(7, 19); head.lineTo(-1, 13); head.lineTo(-11, 18);
  head.closePath();
  const hg = g.createLinearGradient(12, -20, -10, 18);
  hg.addColorStop(0, P.fur0); hg.addColorStop(0.74, P.fur1); hg.addColorStop(1, P.furSh);
  g.fillStyle = hg; g.fill(head);
  g.strokeStyle = P.ink; g.lineWidth = 1.8; g.stroke(head);

  // Shinto kumadori cheek & glowing forehead flame-diamond crest
  g.fillStyle = P.mark;
  g.beginPath(); g.moveTo(6, -15); g.lineTo(13, -11); g.lineTo(6, -7); g.lineTo(1, -11); g.closePath(); g.fill();
  g.strokeStyle = P.mark; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(2, 2); g.lineTo(12, 5); g.moveTo(-5, 4); g.lineTo(5, 8); g.stroke();
  g.fillStyle = P.ink; g.beginPath(); g.ellipse(41.5, -1, 3.2, 2.2, 0.2, 0, 6.283); g.fill();

  // Sharp glowing anime fox eye + sweeping crimson kumadori eyeliner!
  g.save(); g.globalCompositeOperation = 'lighter';
  const eg = g.createRadialGradient(14, -4, 0, 14, -4, 12);
  eg.addColorStop(0, '#fff'); eg.addColorStop(0.48, P.eye); eg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = eg; g.beginPath(); g.arc(14, -4, 12, 0, 6.283); g.fill(); g.restore();
  g.fillStyle = '#fff'; g.strokeStyle = P.ink; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(4, -7); g.lineTo(22, -4.5); g.quadraticCurveTo(15, 1.5, 6, -1.5); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = P.eye; g.beginPath(); g.arc(13.5, -4, 2.9, 0, 6.283); g.fill();
  g.fillStyle = P.pupil; g.beginPath(); g.ellipse(14, -4, 0.9, 2.4, 0, 0, 6.283); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(12.2, -5.2, 1.1, 0, 6.283); g.fill();
  g.strokeStyle = P.mark; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(-2, -9.5); g.quadraticCurveTo(10, -8, 24, -4.8); g.stroke();
  g.restore();

  g.restore();
}

// 3) Atmospheric Anime Moon / Bloodmoon / Total Solar Eclipse + High-Craft Solo-Leveling Style Direwolf / Bloodmoon Alpha / Eclipse Fenrir
function paintAnimeMoon(g, x, y, r, open, tier = 1, t = 0) {
  if (open <= 0.02) return;
  const mr = r * (0.45 + 0.55 * open);
  g.save(); g.translate(x, y); g.globalAlpha = Math.min(1, open * 1.25);

  // Atmospheric lunar / eclipse corona glow
  g.save(); g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(0, 0, mr * 0.45, 0, 0, mr * 2.05);
  if (tier === 3) {
    ag.addColorStop(0, 'rgba(130,248,255,.78)'); ag.addColorStop(0.45, 'rgba(155,75,255,.42)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
  } else if (tier === 2) {
    ag.addColorStop(0, 'rgba(255,95,45,.76)'); ag.addColorStop(0.5, 'rgba(195,20,30,.36)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    ag.addColorStop(0, 'rgba(165,225,255,.68)'); ag.addColorStop(0.5, 'rgba(70,130,235,.28)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
  }
  g.fillStyle = ag; g.beginPath(); g.arc(0, 0, mr * 2.05, 0, 6.283); g.fill();

  // Tier 3 Total Solar Eclipse: radiating astral corona flares + diamond-ring spark!
  if (tier === 3) {
    g.save(); g.rotate(t * 0.0008);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      const rl = mr * (i % 2 ? 1.85 : 1.48);
      g.strokeStyle = i % 2 ? 'rgba(148,248,255,.55)' : 'rgba(195,130,255,.45)';
      g.lineWidth = i % 2 ? 4 : 2.2;
      g.beginPath(); g.moveTo(Math.cos(a) * mr * 0.9, Math.sin(a) * mr * 0.9); g.lineTo(Math.cos(a) * rl, Math.sin(a) * rl); g.stroke();
    }
    g.restore();
  }
  g.restore();

  if (tier === 1) {
    // Crisp luminous Frost Crescent Moon (true crescent arc — no ugly dark circle stamped on top!)
    const moonP = new Path2D();
    moonP.arc(0, 0, mr, -Math.PI * 0.72, Math.PI * 0.62, false);
    moonP.quadraticCurveTo(-mr * 0.08, mr * 0.14, Math.cos(-Math.PI * 0.72) * mr, Math.sin(-Math.PI * 0.72) * mr);
    moonP.closePath();
    const mg = g.createLinearGradient(-mr, -mr, mr, mr);
    mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.6, '#d6ecff'); mg.addColorStop(1, '#78b8f5');
    g.fillStyle = mg; g.fill(moonP);
    g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke(moonP);
  } else if (tier === 2) {
    // Ominous Crimson Bloodmoon with dramatic dark atmospheric cloud bands!
    const moonP = new Path2D(); moonP.arc(0, 0, mr, 0, 6.283);
    const mg = g.createRadialGradient(-mr * 0.25, -mr * 0.25, mr * 0.1, 0, 0, mr);
    mg.addColorStop(0, '#ff6842'); mg.addColorStop(0.55, '#c81d25'); mg.addColorStop(1, '#520810');
    g.fillStyle = mg; g.fill(moonP);
    g.save(); g.clip(moonP);
    g.fillStyle = 'rgba(42,4,10,.38)';
    for (const [cx, cy, rx, ry] of [[-18, -16, 22, 16], [24, 10, 26, 18], [-8, 26, 20, 14]]) {
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0.3, 0, 6.283); g.fill();
    }
    g.fillStyle = 'rgba(26,4,10,.65)';
    g.beginPath(); g.ellipse(-18 + Math.sin(t * 0.002) * 8, mr * 0.34, mr * 1.1, mr * 0.16, -0.06, 0, 6.283); g.fill();
    g.beginPath(); g.ellipse(22 - Math.sin(t * 0.002) * 8, -mr * 0.28, mr * 0.9, mr * 0.12, 0.05, 0, 6.283); g.fill();
    g.restore();
    g.strokeStyle = '#ffd26b'; g.lineWidth = 2.6; g.stroke(moonP);
  } else {
    // Tier 3 Pitch-Black Total Solar Eclipse with blazing cyan-violet corona & diamond-ring flash!
    g.fillStyle = '#070317'; g.beginPath(); g.arc(0, 0, mr, 0, 6.283); g.fill();
    g.save(); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = '#9cfaff'; g.lineWidth = 4.2; g.shadowColor = '#a855f7'; g.shadowBlur = 20;
    g.beginPath(); g.arc(0, 0, mr, 0, 6.283); g.stroke();
    // Diamond-ring solar flare at upper-right rim
    const dx = mr * 0.72, dy = -mr * 0.68;
    const dg = g.createRadialGradient(dx, dy, 0, dx, dy, mr * 0.48);
    dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.35, 'rgba(150,248,255,.9)'); dg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = dg; g.beginPath(); g.arc(dx, dy, mr * 0.48, 0, 6.283); g.fill();
    g.restore();
  }
  g.restore();
}
function paintWolf(g, x, y, s, rot, stride, bite = 0, tier = 1, t = 0) {
  const facingLeft = Math.cos(rot) < 0;
  let pitch = facingLeft ? Math.atan2(Math.sin(rot), -Math.cos(rot)) : rot;
  pitch = Math.max(-0.45, Math.min(0.45, pitch * 0.42));
  g.save(); g.translate(x, y);
  if (facingLeft) g.scale(-1, 1);
  g.rotate(pitch); g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';

  const P = tier === 3
    ? {
      ink: '#09031c', aura0: 'rgba(130,240,255,.5)', aura1: 'rgba(145,75,255,.26)',
      coat0: '#493c96', coat1: '#1e144f', coatSh: '#0c0626', belly: '#c9c2ff',
      mane0: '#98f4ff', mane1: '#6535d6', eye: '#7cf7ff', claw: '#98f4ff', rune: '#8cfaff',
    }
    : tier === 2
      ? {
        ink: '#240408', aura0: 'rgba(255,75,45,.5)', aura1: 'rgba(255,165,45,.24)',
        coat0: '#99202a', coat1: '#450d14', coatSh: '#210408', belly: '#f2cfc2',
        mane0: '#ff9638', mane1: '#c41c2c', eye: '#ffdf4d', claw: '#ffd966', rune: '#ffb84d',
      }
      : {
        ink: '#0d1626', aura0: 'rgba(135,215,255,.42)', aura1: 'rgba(70,130,240,.2)',
        coat0: '#829fc2', coat1: '#384e6e', coatSh: '#172338', belly: '#edf4fc',
        mane0: '#e0efff', mane1: '#547096', eye: '#7cf4ff', claw: '#e0f4ff', rune: '#a8dcff',
      };

  // Predatory anime aura
  g.save(); g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(4, -6, 14, 4, -6, tier >= 2 ? 132 : 98);
  ag.addColorStop(0, P.aura0); ag.addColorStop(0.55, P.aura1); ag.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ag; g.beginPath(); g.arc(4, -6, tier >= 2 ? 132 : 98, 0, 6.283); g.fill();
  g.restore();

  // Tier 3 Shattering 3D Metallic Celestial Chains (interlocked forged links aligned smoothly along a curved whip spline!)
  if (tier === 3) {
    g.save();
    for (const [sy, ph] of [[-12, 0], [16, 2.2]]) {
      const linkPos = [];
      for (let i = 0; i <= 6; i++) linkPos.push([-26 - i * 14, sy + Math.sin(t * 0.012 + i * 0.65 + ph) * 7]);
      for (let i = 0; i < 6; i++) {
        const [x0, y0] = linkPos[i], [x1, y1] = linkPos[i + 1];
        const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;
        const ang = Math.atan2(y1 - y0, x1 - x0);
        g.save(); g.translate(cx, cy); g.rotate(ang);
        if (i % 2 === 0) {
          g.strokeStyle = '#09031c'; g.lineWidth = 5.6; g.beginPath(); g.ellipse(0, 0, 9.5, 4.4, 0, 0, 6.283); g.stroke();
          g.strokeStyle = '#ffe278'; g.lineWidth = 2.8; g.beginPath(); g.ellipse(0, 0, 9.5, 4.4, 0, 0, 6.283); g.stroke();
          g.strokeStyle = '#fff8dc'; g.lineWidth = 1.1; g.beginPath(); g.ellipse(0, -1, 7.5, 2.4, 0, Math.PI, 6.283); g.stroke();
        } else {
          g.fillStyle = '#e6ad35'; g.strokeStyle = '#09031c'; g.lineWidth = 1.5;
          g.beginPath(); g.roundRect ? g.roundRect(-8.5, -2.3, 17, 4.6, 2) : g.rect(-8.5, -2.3, 17, 4.6); g.fill(); g.stroke();
        }
        g.restore();
      }
    }
    g.restore();
  }

  // Flowing windswept plume wolf tail
  const sw = Math.sin(t * 0.014) * 10;
  const tail = new Path2D();
  tail.moveTo(-28, 2);
  tail.bezierCurveTo(-56, -18 + sw, -84, -14 + sw, -116, -2 + sw);
  tail.lineTo(-92, 6 + sw); tail.lineTo(-104, 17 + sw);
  tail.bezierCurveTo(-72, 22 + sw * 0.5, -44, 18, -26, 13);
  tail.closePath();
  const tg = g.createLinearGradient(-28, 4, -112, 4);
  tg.addColorStop(0, P.coat0); tg.addColorStop(0.55, P.mane1); tg.addColorStop(1, P.mane0);
  g.fillStyle = tg; g.fill(tail); g.strokeStyle = P.ink; g.lineWidth = 1.75; g.stroke(tail);

  // Muscular Coiled Direwolf Torso & Hind Leg
  const leap = Math.sin(stride) * 7;
  g.fillStyle = P.coat1; g.strokeStyle = P.ink; g.lineWidth = 1.75;
  g.beginPath(); g.moveTo(-18, 8); g.quadraticCurveTo(-44, 30 + leap, -62, 38 + leap); g.lineTo(-50, 44 + leap); g.quadraticCurveTo(-24, 31 + leap, -4, 16); g.closePath(); g.fill(); g.stroke();

  const torso = new Path2D();
  torso.moveTo(26, -22);
  torso.bezierCurveTo(46, -11, 44, 12, 24, 21);
  torso.bezierCurveTo(0, 26, -24, 18, -38, 6);
  torso.bezierCurveTo(-26, -14, -2, -25, 26, -22);
  torso.closePath();
  const bg = g.createLinearGradient(28, -22, -26, 22);
  bg.addColorStop(0, P.coat0); bg.addColorStop(0.58, P.coat1); bg.addColorStop(1, P.coatSh);
  g.fillStyle = bg; g.fill(torso);
  g.save(); g.clip(torso);
  g.fillStyle = P.belly; g.globalAlpha = 0.62;
  g.beginPath(); g.moveTo(38, 6); g.quadraticCurveTo(6, 22, -36, 8); g.lineTo(-36, 34); g.lineTo(42, 34); g.closePath(); g.fill();
  // Glowing Fenrir / Alpha flank rune stripes!
  if (tier >= 2) {
    g.strokeStyle = P.rune; g.globalAlpha = 0.85; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(-6, -12); g.lineTo(-18, 2); g.moveTo(4, -14); g.lineTo(-8, 4); g.stroke();
  }
  g.restore();
  g.strokeStyle = P.ink; g.lineWidth = 1.9; g.stroke(torso);

  // Muscular Lunging Forelegs + Energy-Wreathed Razor Claws
  for (const [ox, oy, sc2] of [[24, 10, 1], [11, 17, 0.88]]) {
    g.save(); g.translate(ox, oy); g.scale(sc2, sc2);
    g.fillStyle = P.coat0; g.strokeStyle = P.ink; g.lineWidth = 1.75;
    g.beginPath(); g.moveTo(-6, -5); g.quadraticCurveTo(18, 8 - leap * 0.5, 36, 19 - leap * 0.5); g.lineTo(27, 27 - leap * 0.5); g.quadraticCurveTo(6, 16 - leap * 0.5, -10, 6); g.closePath(); g.fill(); g.stroke();
    // 3 sweeping energy-wreathed curved wolf claws
    g.save(); g.shadowColor = P.claw; g.shadowBlur = 10;
    g.fillStyle = P.claw; g.strokeStyle = P.ink; g.lineWidth = 1.15;
    for (let c = 0; c < 3; c++) {
      const cy = 17 - leap * 0.5 + c * 3.8;
      g.beginPath(); g.moveTo(29, cy); g.quadraticCurveTo(42, cy - 1, 50, cy + 7); g.quadraticCurveTo(38, cy + 5, 27, cy + 3.5); g.closePath(); g.fill(); g.stroke();
    }
    g.restore();
    g.restore();
  }

  // Unified Sweeping Windswept Anime Wolf Mane (single organic multi-tuft fur collar with cel-shadow depth!)
  const mane = new Path2D();
  mane.moveTo(18, -26);
  mane.quadraticCurveTo(-2, -39, -22, -34);
  mane.lineTo(-8, -21);
  mane.quadraticCurveTo(-24, -22, -35, -12);
  mane.lineTo(-14, -7);
  mane.quadraticCurveTo(-28, 2, -26, 12);
  mane.lineTo(-8, 8);
  mane.quadraticCurveTo(-12, 20, 0, 24);
  mane.lineTo(14, 15);
  mane.quadraticCurveTo(28, 12, 34, -8);
  mane.closePath();
  const mg = g.createLinearGradient(28, -26, -32, 16);
  mg.addColorStop(0, P.mane0); mg.addColorStop(0.55, P.mane1); mg.addColorStop(1, P.coatSh);
  g.fillStyle = mg; g.fill(mane);
  g.save(); g.clip(mane);
  g.fillStyle = P.coatSh; g.globalAlpha = 0.45;
  g.beginPath(); g.moveTo(28, 2); g.quadraticCurveTo(0, 14, -36, 6); g.lineTo(-36, 30); g.lineTo(36, 30); g.closePath(); g.fill();
  g.globalAlpha = 0.72; g.strokeStyle = P.mane0; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(18, -22); g.quadraticCurveTo(-2, -30, -18, -31); g.moveTo(16, -12); g.quadraticCurveTo(-8, -15, -28, -11); g.stroke();
  g.restore();
  g.strokeStyle = P.ink; g.lineWidth = 1.8; g.stroke(mane);

  // Fierce Snarling Solo-Leveling Anime Wolf Head
  g.save(); g.translate(33, -21);
  // Swept-back sharp wolf ears with inner tufts
  for (const [ex, tx, ty] of [[-15, -34, -44], [-1, -13, -48]]) {
    g.fillStyle = P.coat0; g.strokeStyle = P.ink; g.lineWidth = 1.75;
    g.beginPath(); g.moveTo(ex - 6, -6); g.quadraticCurveTo(ex - 10, -26, tx, ty); g.quadraticCurveTo(ex + 6, -24, ex + 9, -10); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = P.mane0; g.beginPath(); g.moveTo(ex - 2, -8); g.lineTo(tx + 5, ty + 11); g.lineTo(ex + 5, -10); g.closePath(); g.fill();
  }
  // Tier 3 Crystalline Ice-Crown Horns piercing back from Fenrir's brow
  if (tier === 3) {
    g.fillStyle = '#9cfaff'; g.strokeStyle = P.ink; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(2, -17); g.lineTo(-18, -42); g.lineTo(10, -19); g.closePath(); g.fill(); g.stroke();
  }
  // Open snarling lower jaw + crimson inner maw + curved razor fangs
  const jawOpen = 0.28 + bite * 0.42;
  g.save(); g.translate(9, 4); g.rotate(jawOpen);
  g.fillStyle = tier === 3 ? '#2c1466' : '#6e0d1c';
  g.beginPath(); g.moveTo(-4, -3); g.lineTo(24, 1); g.lineTo(0, 6); g.closePath(); g.fill();
  g.fillStyle = P.coat1; g.strokeStyle = P.ink; g.lineWidth = 1.65;
  g.beginPath(); g.moveTo(-6, 0); g.lineTo(29, 2); g.quadraticCurveTo(23, 11, -2, 10); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.strokeStyle = P.ink; g.lineWidth = 1;
  for (const [fx, fl] of [[13, 6], [20, 7.5], [25, 6]]) { g.beginPath(); g.moveTo(fx - 2, 2); g.lineTo(fx + 1, 2 - fl); g.lineTo(fx + 2.4, 2); g.closePath(); g.fill(); g.stroke(); }
  g.restore();

  // Sculpted angular snarling wolf skull + curved cheek fur tufts
  const skull = new Path2D();
  skull.moveTo(-18, 9);
  skull.bezierCurveTo(-20, -10, -6, -23, 13, -19);
  skull.lineTo(43, -8); skull.quadraticCurveTo(46, -2, 39, 3);
  skull.lineTo(15, 5); skull.lineTo(6, 15); skull.lineTo(-3, 11); skull.lineTo(-12, 17);
  skull.closePath();
  const sg = g.createLinearGradient(14, -22, -8, 14);
  sg.addColorStop(0, P.coat0); sg.addColorStop(0.68, P.coat1); sg.addColorStop(1, P.coatSh);
  g.fillStyle = sg; g.fill(skull);
  // Crisp anime muzzle highlight ridge
  g.save(); g.clip(skull);
  g.strokeStyle = P.mane0; g.globalAlpha = 0.5; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(10, -16); g.lineTo(40, -7); g.stroke();
  g.restore();
  g.strokeStyle = P.ink; g.lineWidth = 1.85; g.stroke(skull);

  // Curved upper canines + dark wolf nose
  g.fillStyle = '#fff'; g.strokeStyle = P.ink; g.lineWidth = 1.05;
  for (const [fx, fl] of [[25, 8], [32, 9.5], [18, 5.5]]) { g.beginPath(); g.moveTo(fx - 2.3, 3); g.lineTo(fx - 0.5, 3 + fl); g.lineTo(fx + 2.3, 3); g.closePath(); g.fill(); g.stroke(); }
  g.fillStyle = P.ink; g.beginPath(); g.ellipse(42, -5.5, 3.4, 2.3, 0.2, 0, 6.283); g.fill();

  // Intense glowing wolf eye + iconic anime berserk trailing eye-light streak!
  g.save(); g.globalCompositeOperation = 'lighter';
  const eg = g.createRadialGradient(13, -7, 0, 13, -7, 14);
  eg.addColorStop(0, '#fff'); eg.addColorStop(0.45, P.eye); eg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = eg; g.beginPath(); g.arc(13, -7, 14, 0, 6.283); g.fill();
  // Trailing luminous berserk eye-light ribbon streaming backward!
  const elg = g.createLinearGradient(13, -7, -38, -22);
  elg.addColorStop(0, '#ffffff'); elg.addColorStop(0.35, P.eye); elg.addColorStop(1, 'rgba(0,0,0,0)');
  g.strokeStyle = elg; g.lineWidth = tier === 3 ? 4.2 : 3.2;
  g.beginPath(); g.moveTo(13, -7); g.quadraticCurveTo(-8, -14, -36, -21 + Math.sin(t * 0.02) * 3); g.stroke();
  g.restore();
  g.fillStyle = P.eye; g.strokeStyle = P.ink; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(3, -10.5); g.lineTo(20, -6); g.lineTo(7, -3.5); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(12, -7, 1.5, 0, 6.283); g.fill();
  g.strokeStyle = P.ink; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(1, -12); g.lineTo(22, -6.5); g.stroke();
  g.restore();

  g.restore();
}

// Crisp vector card-suit painter (avoids OS color-emoji fonts turning ♠ black on dark velvet cards)
function paintSuitGlyph(g, suit, x, y, r, fill, stroke) {
  g.save(); g.translate(x, y); g.fillStyle = fill;
  g.beginPath();
  if (suit === '♦') {
    g.moveTo(0, -r); g.quadraticCurveTo(r * 0.28, -r * 0.28, r * 0.82, 0);
    g.quadraticCurveTo(r * 0.28, r * 0.28, 0, r); g.quadraticCurveTo(-r * 0.28, r * 0.28, -r * 0.82, 0);
    g.quadraticCurveTo(-r * 0.28, -r * 0.28, 0, -r); g.closePath();
  } else if (suit === '♥') {
    g.moveTo(0, r * 0.92);
    g.bezierCurveTo(-r * 1.15, r * 0.25, -r * 1.02, -r * 0.95, 0, -r * 0.34);
    g.bezierCurveTo(r * 1.02, -r * 0.95, r * 1.15, r * 0.25, 0, r * 0.92); g.closePath();
  } else if (suit === '♣') {
    const cr = r * 0.42;
    g.arc(0, -r * 0.42, cr, 0, 6.283);
    g.moveTo(-r * 0.44 + cr, r * 0.06); g.arc(-r * 0.44, r * 0.06, cr, 0, 6.283);
    g.moveTo(r * 0.44 + cr, r * 0.06); g.arc(r * 0.44, r * 0.06, cr, 0, 6.283);
    g.moveTo(0, 0); g.lineTo(-r * 0.24, r * 0.92); g.lineTo(r * 0.24, r * 0.92); g.closePath();
  } else if (suit === '★') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 - Math.PI * 0.5, rad = i % 2 ? r * 0.34 : r;
      i === 0 ? g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad) : g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    g.closePath();
  } else {
    // Razor-crisp anime Spade (♠)
    g.moveTo(0, -r);
    g.bezierCurveTo(r * 1.08, -r * 0.16, r * 1.06, r * 0.68, r * 0.16, r * 0.38);
    g.lineTo(r * 0.32, r * 0.95); g.lineTo(-r * 0.32, r * 0.95);
    g.lineTo(-r * 0.16, r * 0.38);
    g.bezierCurveTo(-r * 1.06, r * 0.68, -r * 1.08, -r * 0.16, 0, -r); g.closePath();
  }
  g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = Math.max(1.2, r * 0.1); g.stroke(); }
  g.restore();
}

// 4) Velvet-Gold Anime Tarot Card + Illustrated Centerpiece Hero Card (Ace of Fate / Royal Crown / Grand Sovereign Joker)
function paintHoloCard(g, x, y, w, h, rot, spinY = 0, suit = '♠', rank = 'A', tier = 1) {
  const sx = Math.max(0.26, Math.abs(Math.cos(spinY)));
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(sx, 1);
  g.lineJoin = 'round';
  const P = tier === 3
    ? { bg0: '#2d1162', bg1: '#0b0420', rim: '#ffe082', rim2: '#c084ff', glow: 'rgba(180,105,255,.85)', ink: '#94f8ff', glyph: '#fff4c2' }
    : tier === 2
      ? { bg0: '#540e20', bg1: '#18040a', rim: '#ffd966', rim2: '#ff5238', glow: 'rgba(255,95,40,.8)', ink: '#ffe599', glyph: '#fff2cc' }
      : { bg0: '#18264a', bg1: '#090d1c', rim: '#ffd86b', rim2: '#7cc4ff', glow: 'rgba(255,205,85,.72)', ink: '#ffe8a3', glyph: '#ffffff' };
  const isRed = suit === '♥' || suit === '♦';
  const isJk = rank === '★';
  const cardP = new Path2D();
  if (cardP.roundRect) cardP.roundRect(-w / 2, -h / 2, w, h, 6); else cardP.rect(-w / 2, -h / 2, w, h);

  // Outer anime blade-edge glow
  g.save(); g.globalCompositeOperation = 'lighter';
  g.shadowColor = P.glow; g.shadowBlur = 14;
  g.strokeStyle = P.rim; g.lineWidth = 2.2; g.stroke(cardP);
  g.restore();

  // Deep velvet gradient body
  const fg = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  fg.addColorStop(0, P.bg0); fg.addColorStop(1, P.bg1);
  g.fillStyle = fg; g.fill(cardP);

  // Diagonal holographic sheen + inner gold filigree frame
  g.save(); g.clip(cardP);
  const sh = g.createLinearGradient(-w, -h * 0.6, w, h * 0.6);
  sh.addColorStop(0.34, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,.26)'); sh.addColorStop(0.66, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.fillRect(-w / 2, -h / 2, w, h);
  g.strokeStyle = P.rim; g.globalAlpha = 0.62; g.lineWidth = 1;
  g.strokeRect(-w / 2 + 3.5, -h / 2 + 3.5, w - 7, h - 7);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45;
  g.strokeStyle = P.rim2; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(0, -h * 0.28); g.lineTo(w * 0.28, 0); g.lineTo(0, h * 0.28); g.lineTo(-w * 0.28, 0); g.closePath(); g.stroke();
  g.restore();

  g.strokeStyle = P.rim; g.lineWidth = 1.8; g.stroke(cardP);

  // Crisp vector suit glyph (glowing ruby/gold/white) + corner rank
  const sCol = isJk ? '#ffe57f' : isRed ? '#ff6478' : P.glyph;
  g.save();
  g.shadowColor = isJk ? '#c084ff' : isRed ? '#ff3b52' : P.rim2; g.shadowBlur = 8;
  paintSuitGlyph(g, isJk ? '★' : suit, 0, h * 0.03, h * 0.2, sCol);
  g.restore();
  g.fillStyle = P.ink; g.font = `900 ${Math.round(h * 0.2)}px system-ui`;
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(rank, -w * 0.36, -h * 0.3);
  g.restore();
}
function paintHeroTarot(g, x, y, s, rot, tier = 1, t = 0) {
  const w = 108, h = 154;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const P = tier === 3
    ? { bg0: '#381378', bg1: '#0b0420', rim: '#ffe484', acc: '#94f8ff', glow: 'rgba(180,105,255,.78)' }
    : tier === 2
      ? { bg0: '#751025', bg1: '#1c040a', rim: '#ffe078', acc: '#ff7043', glow: 'rgba(255,100,40,.74)' }
      : { bg0: '#1c2f5e', bg1: '#090f26', rim: '#ffe27a', acc: '#7cc4ff', glow: 'rgba(255,210,85,.7)' };

  // Radiant arcane aura behind hero card
  g.save(); g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(0, 0, 22, 0, 0, 124);
  ag.addColorStop(0, P.glow); ag.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ag; g.beginPath(); g.arc(0, 0, 124, 0, 6.283); g.fill();
  g.restore();

  const cardP = new Path2D();
  if (cardP.roundRect) cardP.roundRect(-w / 2, -h / 2, w, h, 10); else cardP.rect(-w / 2, -h / 2, w, h);
  const bg = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  bg.addColorStop(0, P.bg0); bg.addColorStop(1, P.bg1);
  g.fillStyle = bg; g.fill(cardP);
  g.save(); g.clip(cardP);
  // Radial sunburst filigree rays
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.24; g.rotate(t * 0.0012);
  g.strokeStyle = P.rim; g.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 108, Math.sin(a) * 108); g.stroke();
  }
  g.restore();
  // Ornate inner double filigree border + corner diamonds
  g.strokeStyle = P.rim; g.lineWidth = 1.6; g.strokeRect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 14);
  g.strokeStyle = P.acc; g.globalAlpha = 0.6; g.lineWidth = 1; g.strokeRect(-w / 2 + 11, -h / 2 + 11, w - 22, h - 22);
  g.globalAlpha = 1;
  for (const [cx, cy] of [[-w / 2 + 13, -h / 2 + 13], [w / 2 - 13, -h / 2 + 13], [-w / 2 + 13, h / 2 - 13], [w / 2 - 13, h / 2 - 13]]) {
    paintSuitGlyph(g, '♦', cx, cy, 4.5, P.rim);
  }
  g.restore();
  g.strokeStyle = P.rim; g.lineWidth = 3; g.stroke(cardP);

  // Centerpiece Illustrated Emblem per Tier!
  if (tier === 3) {
    // Tier 3: Iconic Anime Grand Sovereign Joker (3-point Jester Crown + Glowing Masquerade Mask + Cyan Anime Eyes + Wicked Grin!)
    g.fillStyle = '#ffe078'; g.strokeStyle = '#180638'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-27, -10); g.quadraticCurveTo(-39, -36, -24, -49); g.quadraticCurveTo(-14, -28, -7, -20);
    g.lineTo(0, -56); g.lineTo(7, -20);
    g.quadraticCurveTo(14, -28, 24, -49); g.quadraticCurveTo(39, -36, 27, -10); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#94f8ff';
    for (const [bx, by] of [[-24, -49], [0, -56], [24, -49]]) { g.beginPath(); g.arc(bx, by, 4.8, 0, 6.283); g.fill(); g.stroke(); }
    // Sleek phantom masquerade mask with pointed wings
    g.fillStyle = '#fff9eb'; g.strokeStyle = '#180638'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-34, -4); g.quadraticCurveTo(-18, -15, 0, -5); g.quadraticCurveTo(18, -15, 34, -4);
    g.quadraticCurveTo(24, 15, 0, 11); g.quadraticCurveTo(-24, 15, -34, -4); g.closePath();
    g.fill(); g.stroke();
    // Piercing glowing cyan anime eyes inside mask
    for (const sx of [-1, 1]) {
      g.fillStyle = '#140530';
      g.beginPath(); g.moveTo(sx * 6, -1); g.lineTo(sx * 23, -5); g.lineTo(sx * 17, 6); g.closePath(); g.fill();
      g.fillStyle = '#7cf7ff'; g.beginPath(); g.arc(sx * 15, 0, 2.8, 0, 6.283); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(sx * 14, -1, 1.1, 0, 6.283); g.fill();
    }
    // Stylized wicked joker crescent grin + glowing star below
    g.strokeStyle = '#ff6be6'; g.lineWidth = 2.8;
    g.beginPath(); g.moveTo(-20, 21); g.quadraticCurveTo(0, 38, 20, 21); g.stroke();
    g.fillStyle = '#ffe078'; g.font = '900 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('JOKER', 0, 52);
  } else if (tier === 2) {
    // Tier 2: Blazing Royal Flush Crown over Twin Crossed Golden Swords
    for (const sx of [-1, 1]) {
      g.save(); g.rotate(sx * 0.72);
      g.fillStyle = '#fff3c4'; g.strokeStyle = '#38060c'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, -44); g.lineTo(4.5, 22); g.lineTo(-4.5, 22); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffd254'; g.fillRect(-12, 20, 24, 5); g.strokeRect(-12, 20, 24, 5);
      g.restore();
    }
    g.fillStyle = '#ffd966'; g.strokeStyle = '#38060c'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-29, 14); g.lineTo(-34, -22); g.lineTo(-14, -4); g.lineTo(0, -34); g.lineTo(14, -4); g.lineTo(34, -22); g.lineTo(29, 14); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#ff3b4e';
    for (const gx of [-16, 0, 16]) { g.beginPath(); g.arc(gx, 4, 4.2, 0, 6.283); g.fill(); }
    g.fillStyle = '#fff2cc'; g.font = '900 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ROYAL', 0, 50);
  } else {
    // Tier 1: Winged Golden Ace of Spades (crisp luminous vector Spade flanked by sculpted gold angel wings!)
    g.fillStyle = '#ffe27a'; g.strokeStyle = '#101830'; g.lineWidth = 1.8;
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx * 8, 2);
      g.quadraticCurveTo(sx * 24, -26, sx * 42, -16);
      g.quadraticCurveTo(sx * 36, -2, sx * 24, 0);
      g.quadraticCurveTo(sx * 38, 6, sx * 30, 14);
      g.quadraticCurveTo(sx * 18, 14, sx * 10, 10);
      g.closePath(); g.fill(); g.stroke();
    }
    g.save(); g.shadowColor = '#7cc4ff'; g.shadowBlur = 14;
    paintSuitGlyph(g, '♠', 0, -2, 27, '#ffffff', '#101830');
    g.restore();
    paintSuitGlyph(g, '♦', 0, -4, 6, '#ffd86b');
    g.fillStyle = '#ffe27a'; g.font = '900 14px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ACE', 0, 50);
  }
  g.restore();
}

// 5) Cel-Shaded Anime Leviathan Kraken Boss + 3D Wet-Shaded Muscular Tentacles + Organic Crashing Sea Waves
function paintKrakenTentacle(g, pts, w0, tier = 1, t = 0) {
  if (pts.length < 3) return;
  const N = pts.length - 1;
  const P = tier === 3
    ? { ink: '#060318', body0: '#6434d6', body1: '#200d54', sh: '#0c0529', spec: 'rgba(155,250,255,.78)', cup: '#b5f6ff', cupIn: '#46208a', spot: '#8cfaff' }
    : tier === 2
      ? { ink: '#26040e', body0: '#e03452', body1: '#6e0d24', sh: '#380512', spec: 'rgba(255,220,165,.72)', cup: '#ffe6d4', cupIn: '#8f1b32', spot: '#ffd65c' }
      : { ink: '#04161e', body0: '#21a09c', body1: '#0a4a59', sh: '#042430', spec: 'rgba(175,252,240,.68)', cup: '#d6faf2', cupIn: '#0f5c66', spot: '#9ffae8' };
  const L = [], R = [], HI = [];
  for (let i = 0; i <= N; i++) {
    const p = pts[i], prev = pts[Math.max(0, i - 1)], next = pts[Math.min(N, i + 1)];
    const dx = next[0] - prev[0], dy = next[1] - prev[1], d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d;
    const u = i / N, w = Math.max(2, w0 * Math.pow(1 - u, 0.88));
    L.push([p[0] + nx * w, p[1] + ny * w]);
    R.push([p[0] - nx * w, p[1] - ny * w]);
    HI.push([p[0] + nx * w * 0.44, p[1] + ny * w * 0.44]);
  }
  const path = new Path2D();
  path.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i <= N; i++) path.lineTo(L[i][0], L[i][1]);
  for (let i = N; i >= 0; i--) path.lineTo(R[i][0], R[i][1]);
  path.closePath();

  const gr = g.createLinearGradient(pts[0][0], pts[0][1], pts[N][0], pts[N][1]);
  gr.addColorStop(0, P.body1); gr.addColorStop(0.55, P.body0); gr.addColorStop(1, P.body1);
  g.fillStyle = gr; g.fill(path);

  // 3D Cylindrical Cel-Shading (dark shadow underside + glossy wet-skin ridge highlight)
  g.save(); g.clip(path);
  const shP = new Path2D();
  shP.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= N; i++) shP.lineTo(pts[i][0], pts[i][1]);
  for (let i = N; i >= 0; i--) shP.lineTo(R[i][0], R[i][1]);
  shP.closePath();
  g.fillStyle = P.sh; g.globalAlpha = 0.56; g.fill(shP);
  g.globalAlpha = 1;
  g.strokeStyle = P.spec; g.lineWidth = Math.max(1.8, w0 * 0.16); g.lineCap = 'round';
  g.beginPath();
  for (let i = 1; i < N; i++) { i === 1 ? g.moveTo(HI[i][0], HI[i][1]) : g.lineTo(HI[i][0], HI[i][1]); }
  g.stroke();
  g.restore();

  g.strokeStyle = P.ink; g.lineWidth = 2.1; g.stroke(path);

  // Sculpted 3D suction cups along shaded underside + pulsing bioluminescent nodes
  for (let i = 2; i < N - 1; i += 2) {
    const u = i / N, r = Math.max(2.1, w0 * 0.28 * (1 - u * 0.8));
    const cx = R[i][0] * 0.72 + pts[i][0] * 0.28, cy = R[i][1] * 0.72 + pts[i][1] * 0.28;
    g.fillStyle = P.cup; g.strokeStyle = P.ink; g.lineWidth = 1.25;
    g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill(); g.stroke();
    g.fillStyle = P.cupIn; g.beginPath(); g.arc(cx, cy, r * 0.44, 0, 6.283); g.fill();
    if (tier >= 2 && i % 4 === 0) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = P.spot; g.globalAlpha = 0.65 + 0.3 * Math.sin(t * 0.015 + i);
      g.beginPath(); g.arc(HI[i][0], HI[i][1], r * 0.58, 0, 6.283); g.fill(); g.restore();
    }
  }
}
function paintKrakenBoss(g, x, y, s, rise, tier = 1, t = 0) {
  if (rise <= 0.02) return;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const P = tier === 3
    ? { ink: '#060318', aura: 'rgba(130,248,255,.46)', m0: '#7240eb', m1: '#2a1269', mSh: '#110633', fin: '#4622a3', eye: '#7cf7ff', rim: '#aef8ff', plate: '#94f8ff' }
    : tier === 2
      ? { ink: '#26040e', aura: 'rgba(255,95,70,.44)', m0: '#e83c54', m1: '#7d1128', mSh: '#3d0614', fin: '#b01e3b', eye: '#ffde59', rim: '#ffd980', plate: '#ffd254' }
      : { ink: '#04161e', aura: 'rgba(90,235,215,.38)', m0: '#27aba6', m1: '#0d4e5e', mSh: '#062630', fin: '#157078', eye: '#ffb703', rim: '#9ef5e8', plate: '#8ef2e2' };

  // Eerie abyssal aura behind the Leviathan hood
  g.save(); g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(0, -34, 14, 0, -34, 112);
  ag.addColorStop(0, P.aura); ag.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ag; g.beginPath(); g.arc(0, -34, 112, 0, 6.283); g.fill();
  g.restore();

  const bob = Math.sin(t * 0.008) * 3.5;
  g.save(); g.translate(0, (1 - rise) * 44 + bob);

  // Swept-back razor arrowhead spear-fins near the TOP apex of the giant-squid hood (fierce anime silhouette!)
  for (const sx of [-1, 1]) {
    g.fillStyle = P.fin; g.strokeStyle = P.ink; g.lineWidth = 2.1;
    g.beginPath();
    g.moveTo(sx * 14, -92);
    g.lineTo(sx * 54, -108);
    g.quadraticCurveTo(sx * 46, -74, sx * 36, -54);
    g.lineTo(sx * 24, -64);
    g.closePath(); g.fill(); g.stroke();
    // Sharp glossy highlight edge on spear fin
    g.strokeStyle = P.rim; g.globalAlpha = 0.55; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(sx * 18, -90); g.lineTo(sx * 48, -103); g.stroke();
    g.globalAlpha = 1;
  }

  // Sculpted Angular Armored Anime Leviathan Kraken Hood / Mantle (tapered spear apex + fierce broad brow!)
  const mantle = new Path2D();
  mantle.moveTo(0, -112);
  mantle.bezierCurveTo(32, -96, 44, -62, 42, -24);
  mantle.lineTo(48, -8);
  mantle.lineTo(36, 18);
  mantle.quadraticCurveTo(0, 28, -36, 18);
  mantle.lineTo(-48, -8);
  mantle.lineTo(-42, -24);
  mantle.bezierCurveTo(-44, -62, -32, -96, 0, -112);
  mantle.closePath();
  const mg = g.createLinearGradient(-34, -108, 36, 20);
  mg.addColorStop(0, P.m0); mg.addColorStop(0.58, P.m1); mg.addColorStop(1, P.mSh);
  g.fillStyle = mg; g.fill(mantle);

  g.save(); g.clip(mantle);
  // Crisp anime cel-shaded dark right half + armored brow shadow + wet specular ridge
  g.fillStyle = P.mSh; g.globalAlpha = 0.56;
  g.beginPath(); g.moveTo(6, -116); g.quadraticCurveTo(28, -50, 18, 30); g.lineTo(56, 30); g.lineTo(56, -116); g.closePath(); g.fill();
  g.globalAlpha = 0.72; g.strokeStyle = P.rim; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-26, -26); g.bezierCurveTo(-30, -64, -18, -92, -3, -104); g.stroke();
  // Armored chevron ridge seams on hood
  g.globalAlpha = 0.42; g.strokeStyle = P.ink; g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(-26, -48); g.lineTo(0, -64); g.lineTo(26, -48); g.stroke();
  g.beginPath(); g.moveTo(-20, -72); g.lineTo(0, -86); g.lineTo(20, -72); g.stroke();
  g.restore();
  g.strokeStyle = P.ink; g.lineWidth = 2.4; g.stroke(mantle);

  // Fierce swept bone cheek-fins / kraken mandible crests flanking lower face
  for (const sx of [-1, 1]) {
    g.fillStyle = P.m1; g.strokeStyle = P.ink; g.lineWidth = 1.9;
    g.beginPath();
    g.moveTo(sx * 36, -12); g.lineTo(sx * 54, -22); g.lineTo(sx * 44, 6); g.lineTo(sx * 32, 12); g.closePath();
    g.fill(); g.stroke();
  }

  // Tier 2/3 jagged coral/eldritch crown spines piercing upward
  if (tier >= 2) {
    g.fillStyle = P.plate; g.strokeStyle = P.ink; g.lineWidth = 1.7;
    for (const [cx, cy, tx, ty] of [[-22, -78, -36, -114], [0, -104, 0, -130], [22, -78, 36, -114]]) {
      g.beginPath(); g.moveTo(cx - 5.5, cy + 5); g.lineTo(tx, ty); g.lineTo(cx + 5.5, cy + 5); g.closePath(); g.fill(); g.stroke();
    }
  }

  // Tier 3 Colossal Glowing Third Abyssal Forehead Eye!
  if (tier === 3) {
    g.save(); g.translate(0, -60);
    g.save(); g.globalCompositeOperation = 'lighter';
    const eg3 = g.createRadialGradient(0, 0, 2, 0, 0, 26); eg3.addColorStop(0, '#9cfaff'); eg3.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = eg3; g.beginPath(); g.arc(0, 0, 26, 0, 6.283); g.fill(); g.restore();
    const eP = new Path2D(); eP.moveTo(-20, 0); eP.quadraticCurveTo(0, -14, 20, 0); eP.quadraticCurveTo(0, 14, -20, 0); eP.closePath();
    g.fillStyle = '#9cfaff'; g.fill(eP);
    g.save(); g.clip(eP); g.fillStyle = '#0a0322'; g.beginPath(); g.ellipse(0, 0, 3.6, 12, 0, 0, 6.283); g.fill(); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.stroke(eP);
    g.restore();
  }

  // Razor-sharp Sunken Anime Twin Predatory Eyes under Heavy Angled Brow Plates
  for (const sx of [-1, 1]) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const eg = g.createRadialGradient(sx * 21, -20, 0, sx * 21, -20, 18);
    eg.addColorStop(0, '#fff'); eg.addColorStop(0.42, P.eye); eg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = eg; g.beginPath(); g.arc(sx * 21, -20, 18, 0, 6.283); g.fill(); g.restore();

    g.fillStyle = P.eye; g.strokeStyle = P.ink; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(sx * 7, -14); g.lineTo(sx * 34, -27); g.lineTo(sx * 27, -11); g.quadraticCurveTo(sx * 16, -9, sx * 7, -14); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#080314'; g.beginPath(); g.ellipse(sx * 21, -17, 2.1, 5.4, sx * 0.2, 0, 6.283); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(sx * 19, -19, 1.4, 0, 6.283); g.fill();
    g.strokeStyle = P.ink; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(sx * 4, -15); g.lineTo(sx * 39, -31); g.stroke();
  }
  g.restore();
  g.restore();
}
// Organic crashing sea-foam & swirling dark wave collar drawn cleanly over all tentacle roots (no flat rectangular edge!)
function paintKrakenWaves(g, x, y, s, rise, tier = 1, t = 0) {
  if (rise <= 0.02) return;
  const P = tier === 3
    ? { ink: '#060318', w0: '#271466', w1: 'rgba(12,5,38,0)', foam: '#9cfaff' }
    : tier === 2
      ? { ink: '#26040e', w0: '#5e0f2c', w1: 'rgba(28,4,14,0)', foam: '#ffe3cc' }
      : { ink: '#04161e', w0: '#0a485c', w1: 'rgba(4,24,36,0)', foam: '#ccf9f2' };
  g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; g.lineJoin = 'round';
  // Soft-fading curved oceanic swell hiding every tentacle base smoothly into the table
  const wg = g.createLinearGradient(0, -6, 0, 46);
  wg.addColorStop(0, P.w0); wg.addColorStop(0.55, P.w0); wg.addColorStop(1, P.w1);
  g.fillStyle = wg;
  g.beginPath();
  g.moveTo(-92, 26);
  g.quadraticCurveTo(-70, 2, -46, 12);
  g.quadraticCurveTo(-24, -4 + Math.sin(t * 0.013) * 4, 0, 8);
  g.quadraticCurveTo(24, -4 + Math.cos(t * 0.013) * 4, 46, 12);
  g.quadraticCurveTo(70, 2, 92, 26);
  g.quadraticCurveTo(48, 44, 0, 46);
  g.quadraticCurveTo(-48, 44, -92, 26);
  g.closePath(); g.fill();
  // Crisp anime curling white sea-foam crests
  g.strokeStyle = P.foam; g.lineWidth = 2.8;
  g.beginPath();
  g.moveTo(-84, 22);
  g.quadraticCurveTo(-66, 2, -44, 13);
  g.quadraticCurveTo(-22, -4 + Math.sin(t * 0.013) * 4, 0, 9);
  g.quadraticCurveTo(22, -4 + Math.cos(t * 0.013) * 4, 44, 13);
  g.quadraticCurveTo(66, 2, 84, 22);
  g.stroke();
  g.strokeStyle = P.foam; g.globalAlpha = 0.6; g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(-58, 26); g.quadraticCurveTo(-26, 15, 0, 24); g.quadraticCurveTo(26, 15, 58, 26);
  g.stroke();
  g.restore();
}

// 6) Fate-Style 3D Perspective Liquid-Gold Ripple Gates + Cel-Shaded Sweeping Seraph Wings + Razor-Sleek Anime Valkyrie Blades
function paintSkyGate(g, x, y, r, rot, open, tier = 1, tiltAng = 0) {
  if (open <= 0.02) return;
  const c0 = tier === 3 ? '210,165,255' : tier === 2 ? '255,195,75' : '255,222,105';
  const c1 = tier === 3 ? '105,245,255' : tier === 2 ? '255,68,28' : '228,145,24';
  const core = tier === 3 ? '#1a0845' : tier === 2 ? '#3d0908' : '#2e1a03';
  const rad = r * (0.35 + 0.65 * open);
  g.save(); g.translate(x, y); g.rotate(tiltAng); g.scale(1, 0.42); g.globalAlpha = Math.min(1, open * 1.5);
  // Deep rich dimensional portal interior (NO solid white egg washout!)
  const dk = g.createRadialGradient(0, 0, rad * 0.08, 0, 0, rad);
  dk.addColorStop(0, core);
  dk.addColorStop(0.58, `rgba(${c1},.68)`);
  dk.addColorStop(0.88, `rgba(${c0},.42)`);
  dk.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = dk; g.beginPath(); g.arc(0, 0, rad, 0, 6.283); g.fill();
  // Crisp concentric Gate-of-Babylon liquid-gold shimmer rings
  g.save(); g.globalCompositeOperation = 'lighter'; g.rotate(rot);
  g.strokeStyle = `rgba(${c0},.95)`; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, rad * 0.96, 0, 6.283); g.stroke();
  g.strokeStyle = 'rgba(255,250,220,.85)'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, rad * 0.78, 0, 6.283); g.stroke();
  g.strokeStyle = `rgba(${c1},.9)`; g.lineWidth = 1.5; g.setLineDash([7, 5]); g.beginPath(); g.arc(0, 0, rad * 0.56, 0, 6.283); g.stroke();
  g.strokeStyle = `rgba(${c0},.75)`; g.lineWidth = 1.2; g.setLineDash([4, 4]); g.beginPath(); g.arc(0, 0, rad * 0.3, 0, 6.283); g.stroke();
  g.setLineDash([]);
  g.restore();
  g.restore();
}
function paintSeraphWings(g, x, y, s, spread, tier = 1, t = 0) {
  if (spread <= 0.02) return;
  const P = tier === 3
    ? { ink: '#220b54', f0: '#ffffff', f1: '#d8b4fe', f2: '#67e8f9', aura: 'rgba(165,120,255,.5)' }
    : tier === 2
      ? { ink: '#4a1208', f0: '#fffbeb', f1: '#fde047', f2: '#f97316', aura: 'rgba(255,145,40,.48)' }
      : { ink: '#3b2406', f0: '#ffffff', f1: '#fef08a', f2: '#f59e0b', aura: 'rgba(255,220,105,.45)' };
  g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = Math.min(1, spread * 1.2);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // Soft radiant halo behind the wings (without washing out individual feathers!)
  g.save(); g.globalCompositeOperation = 'lighter';
  const hg = g.createRadialGradient(0, -10, 12, 0, -10, 155 * spread);
  hg.addColorStop(0, P.aura); hg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hg; g.beginPath(); g.ellipse(0, -10, 155 * spread, 78 * spread, 0, 0, 6.283); g.fill();
  g.restore();

  // Cel-shaded graceful arched anime angel wings (6 primary sweeping feathers + 4 lower secondary plumes per side)
  for (const sx of [-1, 1]) {
    g.save(); g.scale(sx, 1);
    const sway = Math.sin(t * 0.008) * 0.035;
    // Lower secondary plumes
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      const ang = (0.14 + u * 0.56) * spread + sway;
      const len = (96 - u * 26) * (0.45 + 0.55 * spread);
      g.save(); g.rotate(ang);
      const gr = g.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, P.f1); gr.addColorStop(1, P.f2);
      g.fillStyle = gr; g.strokeStyle = P.ink; g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(10, 4); g.quadraticCurveTo(len * 0.52, -10, len, 4);
      g.quadraticCurveTo(len * 0.52, 16, 10, 12); g.closePath();
      g.fill(); g.stroke();
      g.restore();
    }
    // Upper sweeping primary wing feathers arching majestically upward!
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      const ang = (-0.54 + u * 0.72) * spread + sway;
      const len = (156 - u * 44) * (0.45 + 0.55 * spread);
      const fw = 15 - u * 3.5;
      g.save(); g.rotate(ang);
      const gr = g.createLinearGradient(0, 0, len, -8);
      gr.addColorStop(0, P.f0); gr.addColorStop(0.58, P.f1); gr.addColorStop(1, P.f2);
      g.fillStyle = gr; g.strokeStyle = P.ink; g.lineWidth = 1.45;
      g.beginPath();
      g.moveTo(8, 2);
      g.bezierCurveTo(len * 0.36, -fw * 1.4, len * 0.76, -fw * 0.9, len, -fw * 0.35);
      g.quadraticCurveTo(len * 0.62, fw * 0.55, 8, 8);
      g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
    g.restore();
  }
  g.restore();
}
function paintValkyrieSword(g, x, y, len, w, ang, tier = 1, t = 0) {
  // Razor-sleek anime proportions: narrow needle-tapered blade, angular royal swept crossguard, wrapped tapered grip
  const bw = Math.max(4.5, Math.min(w, len * 0.068));
  g.save(); g.translate(x, y); g.rotate(ang);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const P = tier === 3
    ? { ink: '#140630', b0: '#ffffff', b1: '#dfd0ff', b2: '#5529b0', fuller: '#8cfaff', g0: '#fff6c4', g1: '#c98816', gem: '#7cf7ff', aura: 'rgba(180,125,255,.52)' }
    : tier === 2
      ? { ink: '#2e0806', b0: '#fffbf0', b1: '#ffd985', b2: '#ad3510', fuller: '#fff5b8', g0: '#fff4c2', g1: '#c46c12', gem: '#ff3b2e', aura: 'rgba(255,145,40,.52)' }
      : { ink: '#12182b', b0: '#ffffff', b1: '#dbe6f5', b2: '#5c6e8a', fuller: '#fff0a6', g0: '#fff3ba', g1: '#bd8318', gem: '#66c2ff', aura: 'rgba(255,228,135,.44)' };

  // Sleek energy slipstream aura
  g.save(); g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(len * 0.14, 0, 2, len * 0.14, 0, len * 0.62);
  ag.addColorStop(0, P.aura); ag.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ag; g.beginPath(); g.ellipse(len * 0.14, 0, len * 0.62, bw * 2.1, 0, 0, 6.283); g.fill();
  g.restore();

  // Long razor-tapered mirror-steel blade (tip at +len*0.62, guard at -len*0.18)
  const tip = len * 0.62, base = -len * 0.18, shoulder = base + len * 0.56;
  const upper = new Path2D(); upper.moveTo(tip, 0); upper.lineTo(shoulder, -bw * 0.78); upper.lineTo(base, -bw); upper.lineTo(base, 0); upper.closePath();
  const lower = new Path2D(); lower.moveTo(tip, 0); lower.lineTo(shoulder, bw * 0.78); lower.lineTo(base, bw); lower.lineTo(base, 0); lower.closePath();
  const ug = g.createLinearGradient(base, -bw, tip, 0); ug.addColorStop(0, P.b1); ug.addColorStop(1, P.b0);
  const lg = g.createLinearGradient(base, 0, tip, bw); lg.addColorStop(0, P.b2); lg.addColorStop(1, P.b1);
  g.fillStyle = ug; g.fill(upper);
  g.fillStyle = lg; g.fill(lower);

  // Crisp anime ink outline + gleaming white central spine + rune fuller
  g.strokeStyle = P.ink; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(tip, 0); g.lineTo(shoulder, -bw * 0.78); g.lineTo(base, -bw); g.lineTo(base, bw); g.lineTo(shoulder, bw * 0.78); g.closePath(); g.stroke();
  g.save(); g.globalCompositeOperation = 'lighter';
  g.strokeStyle = P.fuller; g.lineWidth = Math.max(1.5, bw * 0.24);
  g.beginPath(); g.moveTo(base + 5, 0); g.lineTo(tip * 0.84, 0); g.stroke();
  g.restore();

  // Angular Razor-Swept Royal Excalibur Crossguard (sharp forward-swept gold quillons!)
  const gg = g.createLinearGradient(base - 8, -bw * 3.6, base + 14, bw * 3.6);
  gg.addColorStop(0, P.g0); gg.addColorStop(1, P.g1);
  g.fillStyle = gg; g.strokeStyle = P.ink; g.lineWidth = 1.5;
  const span = bw * (tier >= 2 ? 3.5 : 3.0);
  for (const sy of [-1, 1]) {
    g.beginPath();
    g.moveTo(base + 6, sy * bw * 0.45);
    g.lineTo(base + len * 0.08, sy * span);
    g.lineTo(base - len * 0.01, sy * span * 0.68);
    g.lineTo(base - len * 0.07, sy * span * 0.76);
    g.lineTo(base - 6, sy * bw * 0.42);
    g.closePath(); g.fill(); g.stroke();
  }

  // Slender tapered wrapped grip + spear-point pommel
  const gripL = len * 0.2;
  g.fillStyle = tier === 3 ? '#281054' : tier === 2 ? '#4d1016' : '#1e273d';
  g.strokeStyle = P.ink; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(base - 6, -bw * 0.42); g.lineTo(base - 6 - gripL, -bw * 0.28); g.lineTo(base - 6 - gripL, bw * 0.28); g.lineTo(base - 6, bw * 0.42); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = P.g0;
  g.beginPath(); g.moveTo(base - 6 - gripL, -bw * 0.46); g.lineTo(base - 14 - gripL, 0); g.lineTo(base - 6 - gripL, bw * 0.46); g.closePath(); g.fill(); g.stroke();

  // Faceted diamond crossguard jewel
  const jr = bw * 0.56 * (1 + 0.08 * Math.sin(t * 0.015));
  g.fillStyle = P.gem; g.strokeStyle = P.ink; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(base + jr * 1.15, 0); g.lineTo(base - 1, -jr * 0.85); g.lineTo(base - 1 - jr * 1.15, 0); g.lineTo(base - 1, jr * 0.85); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// draws a miniature Tier-1 avatar/creature converging toward the fusion core when 2+ players tie for strongest hand
function paintFuseAgent(g, style, x, y, ang, sc, t) {
  g.save(); g.translate(x, y);
  if (style === 'dragon') {
    g.rotate(ang); if (Math.cos(ang) < 0) g.scale(1, -1); g.scale(sc, sc);
    // undulating miniature emerald dragon body + flame tail + cute horned head
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,175,60,.45)'; g.lineWidth = 24; g.beginPath(); g.moveTo(0, 0);
    for (let i = 1; i <= 10; i++) g.lineTo(-i * 14, Math.sin(t * 0.015 - i * 0.65) * (4 + i * 0.8));
    g.stroke();
    g.strokeStyle = '#24a85e'; g.lineWidth = 17; g.stroke();
    g.strokeStyle = '#ffdf8e'; g.lineWidth = 5; g.stroke();
    // tail flame
    const tx = -140, ty = Math.sin(t * 0.015 - 6.5) * 12;
    g.fillStyle = '#ff9d2e'; g.beginPath(); g.ellipse(tx - 12, ty, 16, 7, 0, 0, 6.283); g.fill();
    // head
    g.fillStyle = '#34c46e'; g.beginPath(); g.ellipse(10, 0, 22, 16, 0, 0, 6.283); g.fill();
    g.fillStyle = '#ffd260'; g.beginPath(); g.moveTo(-4, -12); g.lineTo(-18, -26); g.lineTo(4, -14); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(12, -4, 5.5, 0, 6.283); g.fill();
    g.fillStyle = '#241442'; g.beginPath(); g.arc(14, -4, 3.2, 0, 6.283); g.fill();
  } else if (style === 'ufo') {
    paintUfo(g, 0, 0, sc * 0.56, Math.sin(t * 0.01) * 10, t, 0.7, 1);
  } else if (style === 'ninja') {
    paintNinja(g, 0, 0, sc * 0.62, 1, t, 1);
    paintShuriken(g, Math.cos(t * 0.012) * 34 * sc, Math.sin(t * 0.012) * 34 * sc, 13 * sc, t * 1.1, 0.95, 1);
  } else if (style === 'fist') {
    paintHammer(g, 0, 0, sc * 0.32, ang * 57.3 + 90, 0.7, 1);
  } else if (style === 'shark') {
    g.rotate(ang); if (Math.cos(ang) < 0) g.scale(1, -1); g.scale(sc, sc);
    const gr = g.createLinearGradient(0, -34, 0, 12); gr.addColorStop(0, '#96b4d6'); gr.addColorStop(1, '#263a54');
    g.fillStyle = gr; g.beginPath(); g.moveTo(-26, 8); g.quadraticCurveTo(-4, -18, 22, -34); g.quadraticCurveTo(10, -8, 24, 8); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(200,240,255,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-36, 10); g.lineTo(30, 10); g.stroke();
  } else if (style === 'blackhole') {
    // lightweight orbiting singularity (does not call paintBlackHole so attack-anchors hooks stay untouched)
    g.scale(sc, sc);
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(0, 0, 6, 0, 0, 38); gr.addColorStop(0, 'rgba(255,220,160,.95)'); gr.addColorStop(0.5, 'rgba(170,90,255,.55)'); gr.addColorStop(1, 'rgba(80,20,180,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 38, 0, 6.283); g.fill(); g.restore();
    g.fillStyle = '#05030c'; g.beginPath(); g.arc(0, 0, 14, 0, 6.283); g.fill();
    g.strokeStyle = '#ffd27a'; g.lineWidth = 2.5; g.save(); g.rotate(t * 0.008); g.scale(1, 0.35); g.beginPath(); g.arc(0, 0, 28, 0, 6.283); g.stroke(); g.restore();
  } else if (style === 'ice') {
    paintIceLance(g, 0, 0, ang, 54 * sc, 11 * sc, 1, t);
  } else if (style === 'thunder') {
    g.scale(sc, sc); g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 34); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, 'rgba(145,205,255,.95)'); gr.addColorStop(1, 'rgba(80,120,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 34, 0, 6.283); g.fill();
  } else if (style === 'cannon') {
    g.scale(sc, sc);
    const gr = g.createRadialGradient(-5, -5, 2, 0, 0, 22); gr.addColorStop(0, '#ffe8a8'); gr.addColorStop(0.4, '#c47b20'); gr.addColorStop(1, '#261408');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 19, 0, 6.283); g.fill(); g.strokeStyle = '#ffd670'; g.lineWidth = 2.2; g.stroke();
  } else if (style === 'eagle') {
    paintBird(g, 0, 0, sc * 0.44, ang, t * 0.024, 0.15, 1, t);
  } else if (style === 'katana') {
    paintKatana(g, 0, 0, sc * 0.44, ang, 1, 1, t);
  } else if (style === 'kitsune') {
    paintKitsune(g, 0, 0, sc * 0.46, ang, t * 0.02, 1, t);
  } else if (style === 'wolf') {
    paintWolf(g, 0, 0, sc * 0.46, ang, t * 0.02, 0.35, 1, t);
  } else if (style === 'cards') {
    paintHoloCard(g, 0, 0, 34 * sc, 48 * sc, ang, t * 0.012, '♠', 'A', 1);
  } else if (style === 'kraken') {
    const pts = []; for (let i = 0; i <= 8; i++) pts.push([-i * 8 * sc, Math.sin(t * 0.018 - i * 0.7) * 7 * sc]);
    g.rotate(ang); paintKrakenTentacle(g, pts, 11 * sc, 1, t);
  } else if (style === 'swords') {
    paintValkyrieSword(g, 0, 0, 74 * sc, 9 * sc, ang, 1, t);
  } else {
    // comet & meteors: blazing star/magma core
    g.rotate(ang); g.scale(sc, sc); g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 34); gr.addColorStop(0, '#fff8dc'); gr.addColorStop(0.4, 'rgba(255,170,50,.9)'); gr.addColorStop(1, 'rgba(255,70,10,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 34, 0, 6.283); g.fill();
  }
  g.restore();
}

// while a strike is playing the page holds still: the creatures are aimed at where the loser's card is, and a finger scroll would make them miss
// (the attack moves the camera itself; the Skip button still works)
{ const busy = () => !!document.querySelector('.atkfx');
  const stop = (e) => { if (busy() && !(e.target.closest && e.target.closest('.atkskip, button, .guide-ov, .drinkfx, .shop-ov, .set-ov, .arov'))) e.preventDefault(); };   // an open popup (the shop, settings, chat…) still scrolls
  for (const ev of ['wheel', 'touchmove']) document.addEventListener(ev, stop, { passive: false });
  document.addEventListener('keydown', (e) => { if (busy() && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) e.preventDefault(); }); }
// the battle's sounds: the designed attack sounds where one fits this creature and tier, the live synthesised sound otherwise
const ATK_SAMPLES = ['hit_t1', 'hit_t2', 'hit_t3', 'whoosh', 'charge', 'self_hit', 'thunder', 'blade', 'splash', 'ice', 'cannon', 'laser', 'roar'];
function atkSound(style, tier) {
  const G = SND;
  G.loadSamples(ATK_SAMPLES);
  const pick = (n) => {
    switch (n) {
      case 'impact': return 'hit_t' + tier;
      case 'boom': return style === 'cannon' ? 'cannon' : tier >= 2 ? 'hit_t3' : null;
      case 'thunder': return 'thunder';
      case 'swoop': case 'whistle': case 'whoosh': return 'whoosh';
      case 'roar': return 'roar';
      case 'splat': return style === 'shark' || style === 'kraken' ? 'splash' : null;
      case 'chime': return style === 'ice' ? 'ice' : null;
      case 'clash': return style === 'katana' || style === 'swords' || style === 'ninja' ? 'blade' : null;
      case 'beep': return style === 'ufo' ? 'laser' : null;
      default: return null;
    }
  };
  const trim = { whoosh: 0.5, roar: 0.6, thunder: 0.8, hit_t3: 0.85 };   // background swooshes and roars sit under the hits
  return { play(n) { const s = pick(n); if (s) G.sample(s, n, trim[s] || 1); else G.play(n); }, sample: (n, fb, v) => G.sample(n, fb, v) };
}
// A contracting sight over each threatened hand. Track document coordinates
// through camera pans, without measuring DOM geometry on every frame.
function attackSight(E, from, to, radius, accent) {
  const start = E.now();
  return E.layer((g) => {
    const age = E.now() - start, k = Math.min(1, age / 410);
    g.translate(to.x, to.y - window.scrollY);
    if (k < 1) {
      const dx = from.x - to.x, dy = from.y - to.y;
      const bend = Math.min(90, Math.hypot(dx, dy) * .22);
      g.strokeStyle = accent; g.lineWidth = 2;
      g.globalAlpha = .85 * Math.sin(k * Math.PI);
      g.setLineDash([7, 6]); g.lineDashOffset = -age * .1;
      g.beginPath(); g.moveTo(dx, dy); g.quadraticCurveTo(dx / 2, dy / 2 - bend, 0, 0); g.stroke();
      g.setLineDash([]);
      const u = 1 - k;
      g.fillStyle = '#fffbd1'; g.beginPath(); g.arc(dx * u, dy * u - 2 * bend * u * k, 4, 0, Math.PI * 2); g.fill();
    }
    const r = radius * (1 + .65 * (1 - k) ** 3 + .035 * Math.sin(age * .008));
    g.rotate((1 - k) ** 2 * 1.3 + .08 * Math.sin(age * .004));
    g.globalAlpha = .9 * k;
    g.strokeStyle = '#ff504e'; g.lineWidth = 3; g.fillStyle = '#ff6053';
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      g.beginPath(); g.arc(0, 0, r, -.51, .51); g.stroke();
      g.beginPath(); g.moveTo(r - 7, 0); g.lineTo(r + 6, -6); g.lineTo(r + 6, 6); g.fill();
    }
    g.strokeStyle = '#fff1bf'; g.lineWidth = 1;
    g.beginPath(); g.arc(0, 0, r + 4, 0, 2 * Math.PI); g.stroke();
  });
}

// Hand-cut wedges expand from the actual contact point. Two staggered
// silhouettes give a sharp impact even when the particles are throttled.
function attackBreak(E, x, y, color, tier) {
  const start = E.now(), count = 12 + tier * 3;
  const rays = new Path2D();
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count, length = E.rnd(80, 150) * (i % 3 ? 1 : 1.6);
    rays.moveTo(Math.cos(a - .16) * 34, Math.sin(a - .16) * 34);
    rays.lineTo(Math.cos(a) * length, Math.sin(a) * length);
    rays.lineTo(Math.cos(a + .08) * 38, Math.sin(a + .08) * 38);
    rays.closePath();
  }
  const drop = E.layer((g) => {
    const k = (E.now() - start) / 360;
    if (k >= 1) { drop(); return; }
    g.translate(x, y);
    const s = (.25 + .85 * (1 - (1 - k) ** 4)) * Math.min(1.3, E.W / 440 + .22);
    g.scale(s, s); g.globalAlpha = (1 - k) ** 1.4;
    g.fillStyle = color; g.fill(rays);
    g.rotate(.08); g.scale(.74, .74); g.fillStyle = '#ffffe6'; g.fill(rays);
  });
}

// Both kinds of battle use the canvas clock for motion and real time for
// pauses. Skip releases all pending stagger delays, even with multiple targets.
function battleTimeline(fx, engine) {
  let skipped = false;
  const pending = new Set();
  const skip = () => {
    skipped = true;
    for (const finish of pending) finish();
  };
  fx.append(el('button', { type: 'button', class: 'atkskip', onclick: skip }, t('atkSkip')));
  const wait = (ms) => skipped ? Promise.resolve() : new Promise((resolve) => {
    const finish = () => { clearTimeout(id); pending.delete(finish); resolve(); };
    const id = setTimeout(finish, ms);
    pending.add(finish);
  });
  const tween = async (ms, fn) => {
    const start = engine.now();
    let prev = -1;
    while (prev < 1) {
      if (!skipped) await new Promise((resolve) => requestAnimationFrame(resolve));
      const k = skipped ? 1 : Math.min(1, (engine.now() - start) / ms);
      if (k !== prev) fn(k);
      prev = k;
    }
  };
  return { wait, tween, skipped: () => skipped };
}

async function runShowdown(res) {
  const allChamps = championsOf(res), tier = attackTierOf(res);
  const SND = atkSound(atkStyleOf(res), tier);   // shadows the global for this battle
  const sights = new Map();
  const release = (id, keepCards = false) => {   // the verdict lands on that tile: the card tears, the tile turns red, the tag says LOST
    sights.get(id)?.(); sights.delete(id);
    atkHeld.delete(id);
    const tile = document.querySelector(`.tile[data-pid="${id}"]`), e = res.entries.find((x) => x.id === id);
    if (id === st.meId && tableMode() && document.querySelector('.stage.armode .arena')) firstPersonHit(atkStyleOf(res), tile, tier);   // the animated table: themed strike lands on your own hands
    if (tableMode() && typeof arFlyPenalty === 'function') arFlyPenalty(res, id);
    if (!tile || !e) return;
    tile.classList.add('lose');
    const cards = tile.querySelector('.tcards'); if (cards && !keepCards) { cards.replaceChildren(...e.cards.map((c, ci) => tornCard(c, true, e.as ? e.as[ci] : null, 0, atkStyleOf(res)))); cards.querySelectorAll('.tcard.end').forEach((n) => n.classList.add('hitin')); }
    const tag = tile.querySelector('.tstat'); if (tag) tag.replaceWith(el('span', { class: 'tstat lost' }, icon('x', 12), t('lostTag')));
    if (!res.losers.some((x) => atkHeld.has(x))) {
      document.querySelectorAll('.tile .tstat.pend').forEach((n) => n.replaceWith(el('span', { class: 'tstat safe' }, icon('tick', 12), t('safeTag'))));   // the last strike landed: everyone else is safe
      if (tableMode() && typeof arCallPops === 'function') arCallPops(res);
    }
  };
  const releaseAll = () => res.losers.forEach((id) => release(id));
  let E = null;
  try {
    const ent = res.entries, champ = allChamps[0] || null;
    const targets = res.losers.map((id) => ent.find((e) => e.id === id)).filter(Boolean);
    // Tier 1 (1 champion): normal strike(s) against up to 3 losers.
    // Tier 2 (2 tied champions) & Tier 3 (3+ tied champions): champions fuse into one evolved entity that strikes each loser (up to 3).
    const champs = allChamps.slice(0, 4);
    const pairs = targets.slice(0, 3).map((tgt) => ({ champ, tgt }));
    const W = window.innerWidth, H = window.innerHeight, style = atkStyleOf(res);
    const blocked = !!document.querySelector('.guide-ov, .avbig, .arov') || document.hidden;
    const tileOf = (id) => document.querySelector(`.tile[data-pid="${id}"]`);
    const champTile = champ && tileOf(champ.id);
    if (!champ || !targets.length || reduceFx()) { releaseAll(); if (st) render(); return; }
    SND.play({ thunder: 'thunder', eagle: 'swoop', meteors: 'swoop', shark: 'swoop', ninja: 'whistle', fist: 'whistle', ufo: 'whistle', cannon: 'tick', ice: 'chime', katana: 'whistle', kitsune: 'chime', wolf: 'roar', cards: 'swoop', kraken: 'splat', swords: 'chime' }[style] || 'roar');
    const fx = el('div', { class: 'atkfx' + (tier >= 2 ? ' atk-t' + tier : ''), 'data-tier': String(tier), 'data-style': style }); document.body.append(fx);
    E = atkEngine(fx);
    const { tween, wait, skipped } = battleTimeline(fx, E);
    const cap = el('div', { class: 'atkcap battle-title' }); fx.append(cap);
    const accent = tier === 3 ? '#cfadff' : tier === 2 ? '#ff995b' :
      ({ ice: '#82edff', shark: '#69caff', kraken: '#5af6d6', ufo: '#68ffb6', wolf: '#95e6ff', thunder: '#b3adff', blackhole: '#cda1ff', kitsune: '#ff99ba' }[style] || '#ffd16b');
    fx.style.setProperty('--attack', accent);
    const rnd = E.rnd, app = document.getElementById('app');
    const ease = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    const mk = (css, html = '') => { const d = el('i', { class: 'atkbit' }); d.style.cssText = css; if (html) d.innerHTML = html; fx.append(d); return d; };
    const anim = (n, f, o) => { try { return n.animate(f, o); } catch { return null; } };
    const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - H);
    const docPos = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + window.scrollY + r.height / 2 }; };
    const arenaEl = tableMode() ? document.querySelector('.stage.armode .arena') : null;
    const arenaFramed = () => {
      if (!arenaEl) return false;
      const r = arenaEl.getBoundingClientRect();
      return r.height <= H + 40 && r.top >= -24 && r.bottom <= H + 24;
    };
    let scrollNow = window.scrollY;
    // on the animated table the scene is framed before the strike; scrolling the page every frame (and measuring the
    // table to decide) repainted the screen each frame, so the table keeps still and only an off-screen target pans once
    const follow = (docY, rate = 0.18) => { if (arenaEl) return; const want = Math.max(0, Math.min(maxScroll(), docY - H * 0.45)); scrollNow += (want - scrollNow) * rate; window.scrollTo(0, scrollNow); };
    const vp = (pos) => ({ x: pos.x, y: pos.y - window.scrollY });
    // ---- screen effects ----
    const dimEl = mk('inset:0;width:100vw;height:100vh;background:radial-gradient(ellipse at 50% 48%, rgba(12,14,35,.32) 15%, rgba(4,6,22,.93) 88%);opacity:0;transition:opacity .3s ease'); dimEl.style.zIndex = '1';
    const setDim = (a) => { dimEl.style.opacity = String(a); };
    const flash = (col = '#fff', a = 0.6, ms = 260) => { const f = mk(`inset:0;width:100vw;height:100vh;background:${col};z-index:8`); anim(f, [{ opacity: a * .56 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }); setTimeout(() => f.remove(), ms + 50); };
    // trauma-style camera shake: smooth layered waves that die away quickly, not random jumps
    const shake = (amp = 10, ms = 460) => { if (!app) return; const ph = [rnd(0, 6.3), rnd(0, 6.3), rnd(0, 6.3)], fr = []; const n = 16; for (let i = 0; i <= n; i++) { const q = i / n, d = Math.pow(1 - q, 2) * amp, w = i * 1.9; fr.push({ transform: i === 0 || i === n ? 'none' : `translate(${(Math.sin(w + ph[0]) * d).toFixed(1)}px,${(Math.sin(w * 1.3 + ph[1]) * d * 0.8).toFixed(1)}px) rotate(${(Math.sin(w * 0.9 + ph[2]) * d * 0.05).toFixed(2)}deg)` }); } anim(app, fr, { duration: ms, composite: 'add' }); };
    // camera punch toward the hit: snaps in, overshoots back out, settles
    const punch = (x, y, s = 1.07, ms = 340) => { if (!app) return; const d = s - 1; app.style.transformOrigin = `${x}px ${y + window.scrollY}px`; const a = anim(app, [{ transform: 'scale(1)' }, { transform: `scale(${1 + d})`, offset: .14, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: `scale(${1 - d * 0.3})`, offset: .46 }, { transform: `scale(${1 + d * 0.1})`, offset: .72 }, { transform: 'scale(1)' }], { duration: ms * 1.25, easing: 'ease-out' }); if (a) a.onfinish = () => { app.style.transformOrigin = ''; }; };
    // squash and stretch: a creature stretches along its flight when it moves fast, and squashes flat for a moment when it
    // stops dead (a landing or a hit). It reads the creature's own drawn position each frame, so it needs no per-attack timing.
    const sqs = (g, o, x, y, amt = 1) => {
      const now = E.now(), m = o.__sq || (o.__sq = { x, y, t: now, vx: 0, vy: 0, sq: 0, a: 0 });
      const dt = now - m.t;
      if (dt > 150 || dt <= 0 || Math.hypot(x - m.x, y - m.y) > 260) { m.vx = m.vy = 0; m.sq = 0; }   // first frame or a teleport: no fake speed
      else {
        const vx = (x - m.x) / dt * 1000, vy = (y - m.y) / dt * 1000, before = Math.hypot(m.vx, m.vy);
        m.vx += (vx - m.vx) * 0.45; m.vy += (vy - m.vy) * 0.45;
        const after = Math.hypot(m.vx, m.vy);
        if (before - after > 700) m.sq = Math.min(0.32, m.sq + (before - after) / 6000);   // came to a sudden stop
      }
      m.x = x; m.y = y; m.t = now; if (dt > 0) m.sq *= Math.pow(0.84, Math.min(dt, 60) / 16);
      const sp = Math.hypot(m.vx, m.vy); if (sp > 60) m.a = Math.atan2(m.vy, m.vx);
      // Taper the slipstream along the velocity vector instead of copying
      // the entire viewport into a second canvas and blending it back.
      if (sp > 380) {
        const length = Math.min(180, sp * .09) * amt;
        g.save(); g.translate(x, y); g.rotate(m.a);
        g.fillStyle = accent;
        for (const offset of [-18, 0, 18]) {
          g.globalAlpha = offset ? .48 : .23;
          g.beginPath(); g.moveTo(0, offset - 3); g.lineTo(-length * (offset ? .76 : 1), offset * 1.3);
          g.lineTo(0, offset + 3); g.fill();
        }
        g.restore();
      }
      const k = (Math.min(0.22, sp / 7000) - m.sq) * amt;
      if (Math.abs(k) < 0.008) return;
      g.translate(x, y); g.rotate(m.a); g.scale(1 + k, 1 / (1 + k)); g.rotate(-m.a); g.translate(-x, -y);
    };
    const jitter = (amp) => { if (app) app.style.transform = amp ? `translate(${rnd(-amp, amp).toFixed(1)}px,${rnd(-amp, amp).toFixed(1)}px)` : ''; };
    const pop = (x, y, text, col, delay = 0) => {
      if (skipped()) return;
      attackBreak(E, x, y, col, tier);
      const p = el('div', { class: 'atk-score', 'aria-hidden': 'true' }, text);
      p.style.setProperty('--ink', col);
      fx.append(p);
      // Keep the number adjacent to the torn hand, including corner seats.
      const margin = p.offsetWidth * .6 + 6;
      p.style.left = Math.max(margin, Math.min(W - margin, x)) + 'px';
      p.style.top = Math.max(82, Math.min(H - 50, y + (y < H * .46 ? 102 : -78))) + 'px';
      anim(p, [
        { transform: 'scale(.3) rotate(10deg)', opacity: 0 },
        { transform: 'scale(1.16) rotate(-8deg)', opacity: 1, offset: .12 },
        { transform: 'scale(1) rotate(-5deg)', opacity: 1, offset: .24 },
        { transform: 'translateY(-8px) rotate(-5deg)', opacity: 1, offset: .78 },
        { transform: 'translateY(-25px) scale(.88)', opacity: 0 },
      ], { duration: 1420, delay: Math.max(115, delay), fill: 'both' });
    };
    // the loser's seat takes the hit: flashes white-hot, gets knocked back and squashed, then wobbles to rest
    const hurt = (tile) => {
      const r = tile.getBoundingClientRect();
      anim(tile, [{ transform: 'none', filter: 'brightness(1)' }, { transform: 'translate(-14px,6px) scale(1.1,.86) rotate(-3deg)', filter: 'brightness(3) saturate(.2)', offset: .07 }, { transform: 'translate(11px,-5px) scale(.94,1.07) rotate(2.4deg)', filter: 'brightness(1.5)', offset: .24 }, { transform: 'translate(-7px,2px) scale(1.03,.97) rotate(-1deg)', offset: .42 }, { transform: 'translate(4px) scale(.99,1.01)', offset: .62 }, { transform: 'translate(-1px)', offset: .82 }, { transform: 'none', filter: 'brightness(1)' }], { duration: 760, easing: 'cubic-bezier(.2,.8,.3,1)' });
      if (!r.width) return;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      E.burst(cx, cy, 14, { spd: [260, 620], life: [220, 420], s: [2, 4], col: [255, 255, 240], col1: [255, 120, 60], g: 300 });
      E.debris(cx, cy, 8, { spd: [140, 380], size: [3, 8] });
    };
    const scorch = (tile, col) => { const s = mk(`position:absolute;inset:0;width:100%;height:100%;border-radius:14px;background:radial-gradient(circle at 50% 55%, ${col}, transparent 70%);mix-blend-mode:multiply;opacity:0`); tile.append(s); anim(s, [{ opacity: 0 }, { opacity: .85, offset: .25 }, { opacity: .55 }], { duration: 1400, fill: 'forwards' }); setTimeout(() => s.remove(), 1450); };
    const tileRect = (n) => n.getBoundingClientRect();

    // ---- a screen is in the way (shop, chat, settings...): one quick pass across the foreground ----
    if (blocked || !champTile) {
      cap.remove();
      const mini = { x: -60, y: H * .2, scale: .6 };
      const drop = E.layer((g) => paintFuseAgent(g, style, mini.x, mini.y, .25, mini.scale, E.now()));
      const hx = W * 0.8, hy = H * 0.62;
      await tween(900, (k) => { const e = ease(k), x = -60 + (W * 0.8 + 60) * e, y = H * 0.2 + H * 0.42 * e + Math.sin(k * 9) * 14; mini.x = x; mini.y = y; mini.scale = .6 + .65 * Math.min(1, k * 3); E.flame(x - 30, y + 10, -1, 0.2, 3 + tier, { spd: 160, spread: 0.6, size: [12, 26], life: [300, 500] }); });
      drop(); E.explosion(hx, hy, 1.2 + (tier - 1) * 0.35); flash('#fff', 0.45, 240); shake(12 + (tier - 1) * 4); SND.play('impact'); releaseAll();
      await wait(700); E.stop(); fx.remove(); if (st) render(); return;
    }

    // ---- 1) the strongest hand(s) charge up together ----
    const capNames = () => {
      const names = allChamps.slice(0, 3).map((c) => c.name).join(' & ');
      return allChamps.length > 3 ? `${names} +${allChamps.length - 3}` : names;
    };
    const protoCardSpawn = ['dragon', 'eagle', 'ice', 'katana', 'kitsune', 'wolf', 'cards', 'kraken', 'swords'].includes(style);
    const cardPosOf = (tl) => {
      const cardsEl = (tl && tl.querySelector('.tcards')) || tl;
      return cardsEl ? docPos(cardsEl) : { x: W / 2, y: H * 0.6 };
    };
    const cardRadiusOf = (tl) => {
      const cardsEl = (tl && tl.querySelector('.tcards')) || tl;
      if (!cardsEl) return 44;
      const r = cardsEl.getBoundingClientRect();
      return Math.max(30, Math.min(72, Math.max(r.width, r.height) * 0.56));
    };
    const cardSeals = [];
    let dropSeals = null;
    const ensureSealLayer = () => {
      if (dropSeals) return;
      dropSeals = E.layer((g) => {
        const now = E.now();
        for (const s of cardSeals) {
          if (s.open <= 0.01) continue;
          const p = vp(s.pos);
          paintCardSeal(g, p.x, p.y, s.r, now * 0.0032 * s.dir, s.open, style, tier);
        }
      });
    };
    const closeCardSeals = (ms = 260) => {
      if (!dropSeals) return;
      const fn = dropSeals; dropSeals = null;
      tween(ms, (k) => { for (const s of cardSeals) s.open = 1 - k; }).then(fn);
    };
    ensureSealLayer();
    const charge = async () => {
      const tl0 = tileOf(champs[0].id) || champTile;
      if (!arenaFramed()) { await panAttackCamera(docPos(tl0).y, H, tween); scrollNow = window.scrollY; }
      const pCol0 = style === 'ice'
        ? [225, 250, 255]
        : (tier === 3 ? [230, 195, 255] : tier === 2 ? [255, 225, 130] : [255, 235, 150]);
      const pCol1 = style === 'ice'
        ? (tier === 3 ? [165, 120, 255] : [70, 165, 255])
        : (tier === 3 ? [130, 60, 255] : tier === 2 ? [255, 70, 35] : [255, 160, 30]);
      for (let ci = 0; ci < allChamps.length; ci++) {
        const c = allChamps[ci];
        const tl = tileOf(c.id); if (!tl) continue;
        if (c.id === st.meId && tl.classList.contains('arhand')) {
          tl.classList.add('champ-raise');
          setTimeout(() => tl.classList.remove('champ-raise'), 1200);
        }
        const cardsNode = tl.querySelector('.tcards');
        if (cardsNode) {
          // physically lift and tilt the triggering card(s) off the felt as the elemental seal ignites
          anim(cardsNode, [
            { transform: 'none', filter: 'none' },
            { transform: 'translateY(-11px) scale(1.11) perspective(460px) rotateX(11deg)', offset: .26 },
            { transform: 'translateY(-8px) scale(1.08) perspective(460px) rotateX(8deg)', offset: .76 },
            { transform: 'none', filter: 'none' },
          ], { duration: tier >= 2 ? 1550 : 1250, easing: 'cubic-bezier(.22,.85,.32,1)' });
          cardSeals.push({ id: c.id, pos: cardPosOf(tl), r: cardRadiusOf(tl), open: 0, dir: ci % 2 ? -1 : 1 });
        }
        const r = tileRect(cardsNode || tl);
        for (let i = 0; i < (tier >= 2 ? 32 : 28); i++) E.emit({ x: r.left + rnd(0, r.width), y: r.top + rnd(0, r.height), vx: rnd(-28, 28), vy: rnd(-230, -70), g: -30, life: rnd(500, 900), s: rnd(4, 9), s1: 0, col: pCol0, col1: pCol1, drag: 0.97 });
      }
      cap.replaceChildren(
        el('span', { class: 'atk-power' },
          el('span', { class: 'atk-rank' }, icon('crown', 16), ['I', 'II', 'III'][tier - 1]),
          el('strong', {}, t(`atkT${tier}_${style}`))),
        el('span', { class: 'atk-duel' },
          el('span', { class: 'atk-source' }, capNames()),
          el('span', { class: 'atk-arrow' }, '➜'),
          el('span', { class: 'atk-target' }, targets.map((e) => e.name).join(' + '))));
      setDim(.6);
      cap.classList.add('on');
      if (cardSeals.length) {
        await tween(440, (k) => {
          const e = ease(k);
          for (const s of cardSeals) s.open = e;
        });
        // flare ring on each awakened card seal as the summon breaks out
        for (const s of cardSeals) {
          const p = vp(s.pos);
          E.ring(p.x, p.y, s.r * 2.3, pCol0, 420, 5);
        }
      } else {
        await wait(420);
      }
      // wind-up: energy is drawn into the winning cards while the camera leans back a touch, then the strike lets go
      SND.sample('charge', null, 0.6);
      for (const c of allChamps.slice(0, 4)) {
        const tl = tileOf(c.id); if (!tl) continue;
        const r = tileRect(tl.querySelector('.tcards') || tl), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        for (let i = 0; i < 18; i++) { const a = rnd(0, 6.283), d = rnd(70, 130), life = rnd(260, 380); E.emit({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: -Math.cos(a) * d / (life / 1000), vy: -Math.sin(a) * d / (life / 1000), g: 0, drag: 1, life, s: rnd(2, 4), s1: 1, col: pCol0, col1: pCol1, streak: true }); }
      }
      if (app && !arenaEl) { app.style.transformOrigin = `50% ${window.scrollY + H / 2}px`; const a = anim(app, [{ transform: 'scale(1)' }, { transform: 'scale(.975)', offset: .75, easing: 'cubic-bezier(.3,0,.2,1)' }, { transform: 'scale(1)' }], { duration: 420, composite: 'add' }); if (a) a.onfinish = () => { app.style.transformOrigin = ''; }; }
      await wait(320);
      setDim(style === 'thunder' ? 0.9 : tier === 3 ? 0.72 : 0.55);
    };
    await charge();
    if (tier === 1 && !protoCardSpawn) closeCardSeals(320);

    // ---- 1b) Tier 2 (2 tied) & Tier 3 (3+ tied): triggered players combine into the evolved power ----
    let fusedOrigin = null;
    if (tier >= 2) {
      const feltEl = arenaEl && arenaEl.querySelector('.arfelt');
      const fRect = feltEl ? feltEl.getBoundingClientRect() : null;
      const onFelt = !!(fRect && fRect.width > 40 && fRect.top >= 40 && fRect.bottom <= H - 40);
      const fvp = { x: onFelt ? fRect.left + fRect.width / 2 : W / 2, y: onFelt ? fRect.top + fRect.height / 2 : H * 0.44 };
      fusedOrigin = { x: fvp.x, y: fvp.y + window.scrollY };

      // Compute each champion's actual screen seat position first so showcase slots match naturally with zero crossed tethers
      const nC = champs.length;
      const rx = Math.min(156, Math.max(78, W * (nC === 2 ? 0.275 : 0.265)));
      const ry = Math.min(108, Math.max(66, H * 0.13));
      const padX = Math.min(82, W * 0.23), topSafe = 86, botSafe = Math.max(108, H * 0.14);
      const clampX = (v) => Math.max(padX, Math.min(W - padX, v));
      const clampY = (v) => Math.max(topSafe, Math.min(H - botSafe, v));
      const seatCoords = champs.map((c, idx) => {
        const tl = tileOf(c.id);
        const cardsNode = tl && (tl.querySelector('.tcards') || tl);
        const r = cardsNode ? tileRect(cardsNode) : null;
        const onScreen = r && r.width > 0 && r.bottom > -60 && r.top < H + 60;
        const fa = (idx / nC) * 6.283 - Math.PI / 2;
        return {
          sx: onScreen ? r.left + r.width / 2 : clampX(fvp.x + Math.cos(fa) * rx),
          sy: onScreen ? r.top + r.height / 2 : clampY(fvp.y + Math.sin(fa) * ry),
        };
      });
      const rawPts = nC === 2
        ? [[-rx, 0], [rx, 0]]
        : nC === 3
          ? (seatCoords.filter((p) => p.sy > fvp.y + 12).length === 1
            ? [[-rx, -ry * 0.72], [rx, -ry * 0.72], [0, ry * 0.96]]
            : [[0, -ry * 0.96], [-rx, ry * 0.72], [rx, ry * 0.72]])
          : [[-rx, -ry * 0.78], [rx, -ry * 0.78], [rx, ry * 0.78], [-rx, ry * 0.78]];
      const slots = rawPts.map(([dx, dy]) => ({ hx: clampX(fvp.x + dx), hy: clampY(fvp.y + dy) }));
      // Minimum-distance permutation assignment (nC <= 4, at most 24 checks) guarantees zero crossed seat tethers
      const perms = (arr) => (arr.length <= 1 ? [arr] : arr.flatMap((v, i) => perms(arr.filter((_, j) => j !== i)).map((rest) => [v, ...rest])));
      let bestPerm = slots.map((_, i) => i), bestCost = Infinity;
      for (const perm of perms(bestPerm)) {
        let cost = 0;
        for (let i = 0; i < nC; i++) {
          const dx = seatCoords[i].sx - slots[perm[i]].hx, dy = seatCoords[i].sy - slots[perm[i]].hy;
          cost += dx * dx + dy * dy;
        }
        if (cost < bestCost) { bestCost = cost; bestPerm = perm; }
      }

      const suitSym = { S: '♠', H: '♥', D: '♦', C: '♣' };
      const miniCard = (cid, eff) => {
        const id = eff || cid || '?';
        if (id === 'JK' || id === 'JKR') return el('span', { class: 'atkf-mc jk' }, '★');
        const suit = id.slice(-1), rank = id.slice(0, -1);
        const isRed = suit === 'H' || suit === 'D';
        return el('span', { class: 'atkf-mc' + (isRed ? ' red' : '') + (eff && cid === 'JK' ? ' jk' : '') }, `${rank}${suitSym[suit] || ''}`);
      };

      const avSz = W <= 420 ? 28 : 34;
      const playerNodes = [];
      const agents = champs.map((c, idx) => {
        const { sx, sy } = seatCoords[idx];
        const { hx, hy } = slots[bestPerm[idx]];
        const baseAng = Math.atan2(hy - fvp.y, hx - fvp.x);
        // Build glowing player fusion medallion (live avatar + name + crisp triggering card badges)
        const cardsWrap = el('div', { class: 'atkf-cards' },
          ...(c.cards || []).slice(0, 3).map((cid, ci) => miniCard(cid, c.as ? c.as[ci] : null)));
        const node = el('div', { class: 'atkf-p t' + tier, 'data-pid': c.id },
          el('div', { class: 'atkf-av' }, typeof avatarEl === 'function' ? avatarEl(avOf(c.id), avSz, 'happy', accOf(c.id), bdOf(c.id)) : ''),
          el('div', { class: 'atkf-meta' },
            el('div', { class: 'atkf-name' }, c.name),
            cardsWrap));
        node.style.opacity = '0';
        node.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%) scale(.35)`;
        fx.append(node);
        playerNodes.push(node);
        return {
          c, node, sx, sy, hx, hy,
          px2: sx, py2: sy,
          x: sx, y: sy, px: sx, py: sy,
          ang: Math.atan2(fvp.y - sy, fvp.x - sx),
          baseAng,
          hRad: Math.hypot(hx - fvp.x, hy - fvp.y) || 1,
        };
      });

      const plusBadge = el('div', { class: 'atkf-plus t' + tier }, `×${allChamps.length}`);
      plusBadge.style.opacity = '0';
      plusBadge.style.transform = `translate(${fvp.x}px,${fvp.y}px) translate(-50%,-50%) scale(.2)`;
      fx.append(plusBadge);

      const FST = { k: 0, core: 0, ringRot: 0, alpha: 1, link: 0 };
      const fCol0 = tier === 3 ? [210, 145, 255] : [255, 195, 70];
      const fCol1 = tier === 3 ? [115, 225, 255] : [255, 65, 35];
      const dropFuse = E.layer((g) => {
        if (FST.alpha <= 0.01) return;
        const now = performance.now();
        g.save(); g.globalAlpha = FST.alpha;
        // 1) Central Fusion Alchemy Seal & plasma core
        if (FST.core > 0.02) {
          const cr = (34 + 86 * FST.core) * (tier === 3 ? 1.24 : 1.04);
          paintCardSeal(g, fvp.x, fvp.y, cr * 0.96, FST.ringRot * 0.55, Math.min(1, FST.core * 1.2), style, tier);
          g.save(); g.globalCompositeOperation = 'lighter';
          const cg = g.createRadialGradient(fvp.x, fvp.y, 0, fvp.x, fvp.y, cr);
          cg.addColorStop(0, 'rgba(255,255,245,.95)');
          cg.addColorStop(0.36, `rgba(${fCol0[0]},${fCol0[1]},${fCol0[2]},${0.8 * FST.core})`);
          cg.addColorStop(0.75, `rgba(${fCol1[0]},${fCol1[1]},${fCol1[2]},${0.34 * FST.core})`);
          cg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = cg; g.beginPath(); g.arc(fvp.x, fvp.y, cr, 0, 6.283); g.fill();
          // spinning dashed convergence rings
          g.translate(fvp.x, fvp.y); g.rotate(FST.ringRot);
          g.strokeStyle = `rgba(${fCol0[0]},${fCol0[1]},${fCol0[2]},${0.78 * FST.core})`; g.lineWidth = tier === 3 ? 3.5 : 2.6; g.setLineDash([16, 10]);
          g.beginPath(); g.arc(0, 0, cr * 0.96, 0, 6.283); g.stroke();
          if (tier === 3) {
            g.rotate(-FST.ringRot * 2.2);
            g.strokeStyle = `rgba(140,235,255,${0.72 * FST.core})`; g.lineWidth = 2.4; g.setLineDash([10, 8]);
            g.beginPath(); g.arc(0, 0, cr * 1.28, 0, 6.283); g.stroke();
          }
          g.setLineDash([]); g.restore();
        }
        // 2) Seat-to-medallion resonance ribbons + inter-player constellation + core tethers
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        // faint anchor stream from each player's actual table seat to their converging medallion
        const seatFade = Math.max(0, 1 - Math.max(0, (FST.k - 0.52) / 0.34));
        if (seatFade > 0.02) {
          for (const ag of agents) {
            const sg = g.createLinearGradient(ag.sx, ag.sy, ag.px2, ag.py2);
            sg.addColorStop(0, `rgba(${fCol0[0]},${fCol0[1]},${fCol0[2]},${0.55 * seatFade})`);
            sg.addColorStop(1, `rgba(255,255,255,${0.32 * seatFade})`);
            g.strokeStyle = sg; g.lineWidth = 3;
            g.beginPath(); g.moveTo(ag.sx, ag.sy); g.lineTo(ag.px2, ag.py2); g.stroke();
          }
        }
        // inter-player energy constellation linking the combining players directly together
        if (FST.link > 0.02) {
          const pairsN = agents.length === 2 ? 1 : agents.length;
          for (let i = 0; i < pairsN; i++) {
            const a = agents[i], b = agents[(i + 1) % agents.length];
            g.strokeStyle = `rgba(${fCol1[0]},${fCol1[1]},${fCol1[2]},${0.36 * FST.link})`; g.lineWidth = 9;
            g.beginPath(); g.moveTo(a.px2, a.py2); g.lineTo(b.px2, b.py2); g.stroke();
            g.strokeStyle = `rgba(255,250,230,${0.86 * FST.link})`; g.lineWidth = 2.6;
            g.beginPath(); g.moveTo(a.px2, a.py2); g.lineTo(b.px2, b.py2); g.stroke();
          }
        }
        // glowing energy beams pulling every combining player & spirit straight into the core
        for (const ag of agents) {
          const gr = g.createLinearGradient(ag.px2, ag.py2, fvp.x, fvp.y);
          gr.addColorStop(0, `rgba(${fCol0[0]},${fCol0[1]},${fCol0[2]},.78)`);
          gr.addColorStop(1, 'rgba(255,255,255,.92)');
          g.strokeStyle = gr; g.lineWidth = 3 + 4.5 * FST.k;
          g.beginPath(); g.moveTo(ag.px2, ag.py2); g.lineTo(fvp.x, fvp.y); g.stroke();
        }
        g.restore();
        // 3) Converging Tier-1 creatures / weapons orbiting in alongside their players
        const sc = (0.64 + 0.34 * Math.sin(Math.min(1, FST.k) * Math.PI * 0.85)) * (1 - Math.max(0, FST.k - 0.84) / 0.16);
        for (const ag of agents) {
          if (sc > 0.05) paintFuseAgent(g, style, ag.x, ag.y, ag.ang, sc, now);
        }
        g.restore();
      });

      SND.play('morph'); SND.play('swoop');
      const orbitR0 = Math.min(W, H) * (tier === 3 ? 0.31 : 0.26);
      await tween(1340, (k) => {
        FST.k = k; FST.core = Math.min(1, Math.pow(k, 1.15) * 1.12); FST.ringRot += 0.08 + k * 0.24;
        FST.link = k < 0.18 ? k / 0.18 : k < 0.82 ? 1 : Math.max(0, 1 - (k - 0.82) / 0.18);
        if (cardSeals.length) {
          const so = Math.max(0, 1 - Math.max(0, (k - 0.5) / 0.38));
          for (const s of cardSeals) s.open = so;
        }

        // Central ×N resonance emblem scales up during showcase and implodes right at fusion clash
        const pSc = k < 0.24
          ? 0.2 + 0.85 * ease(k / 0.24)
          : k < 0.58
            ? 1.05 + 0.12 * Math.sin((k - 0.24) * 28)
            : Math.max(0, 1.12 * (1 - Math.pow((k - 0.58) / 0.42, 1.5)));
        const pRot = k < 0.5 ? Math.sin(k * 12) * 5 : (k - 0.5) * 360;
        plusBadge.style.opacity = String(Math.min(1, k * 6) * (k > 0.88 ? Math.max(0, 1 - (k - 0.88) / 0.12) : 1));
        plusBadge.style.transform = `translate(${fvp.x}px,${fvp.y}px) translate(-50%,-50%) scale(${pSc.toFixed(3)}) rotate(${pRot.toFixed(1)}deg)`;

        // Update each triggered player's medallion (3 beats: Erupt -> Showcase Hold -> Spiral Merge)
        const mergeK = k <= 0.48 ? 0 : Math.min(1, (k - 0.48) / 0.52);
        const mergeSpin = Math.pow(mergeK, 1.72) * (tier === 3 ? 6.6 : 5.4);
        const mergeRadF = Math.pow(1 - mergeK, 1.38);
        const spiritSpin = Math.pow(k, 1.65) * (tier === 3 ? 9.8 : 7.8);
        const spiritRad = orbitR0 * Math.pow(1 - k, 1.12);

        for (const ag of agents) {
          let mx, my, mSc = 1, mRot = 0, mOp = 1, mBr = 1;
          if (k < 0.24) {
            const e = ease(k / 0.24);
            mx = ag.sx + (ag.hx - ag.sx) * e;
            my = ag.sy + (ag.hy - ag.sy) * e;
            mSc = 0.36 + 0.64 * e;
            mOp = Math.min(1, (k / 0.24) * 2.4);
          } else if (k < 0.48) {
            const hk = (k - 0.24) / 0.24;
            const pulse = Math.sin(hk * Math.PI);
            mx = ag.hx + (fvp.x - ag.hx) * 0.04 * pulse;
            my = ag.hy + (fvp.y - ag.hy) * 0.04 * pulse;
            mSc = 1 + 0.055 * pulse;
            mBr = 1 + 0.18 * pulse;
          } else {
            const a = ag.baseAng + mergeSpin;
            mx = fvp.x + Math.cos(a) * ag.hRad * mergeRadF;
            my = fvp.y + Math.sin(a) * ag.hRad * mergeRadF * 0.86;
            mSc = (1 - 0.14 * mergeK) * (mergeK > 0.78 ? Math.max(0.12, 1 - (mergeK - 0.78) / 0.22) : 1);
            mRot = mergeK * (tier === 3 ? 28 : 20) * (ag.baseAng < 0 ? -1 : 1);
            mOp = mergeK > 0.84 ? Math.max(0, 1 - (mergeK - 0.84) / 0.16) : 1;
            mBr = 1 + 1.15 * mergeK;
          }
          ag.px2 = mx; ag.py2 = my;
          ag.node.style.opacity = String(mOp.toFixed(3));
          ag.node.style.transform = `translate(${mx.toFixed(1)}px,${my.toFixed(1)}px) translate(-50%,-50%) scale(${mSc.toFixed(3)}) rotate(${mRot.toFixed(1)}deg)`;
          ag.node.style.filter = mBr > 1.02 ? `brightness(${mBr.toFixed(2)})` : '';

          // Orbiting Tier-1 creature spirit
          ag.px = ag.x; ag.py = ag.y;
          const sa = ag.baseAng + 0.55 + spiritSpin;
          const ox = fvp.x + Math.cos(sa) * spiritRad, oy = fvp.y + Math.sin(sa) * spiritRad * 0.78;
          const blend = Math.min(1, k * 2.3), eb = blend * blend * (3 - 2 * blend);
          ag.x = ag.sx + (ox - ag.sx) * eb;
          ag.y = ag.sy + (oy - ag.sy) * eb;
          const dx = ag.x - ag.px, dy = ag.y - ag.py;
          if (Math.hypot(dx, dy) > 0.5) ag.ang = Math.atan2(dy, dx);
          if (Math.random() < 0.75) {
            E.emit({ x: mx + rnd(-12, 12), y: my + rnd(-10, 10), vx: (fvp.x - mx) * 1.4 + rnd(-35, 35), vy: (fvp.y - my) * 1.4 + rnd(-35, 35), life: 280, s: rnd(4, 10), s1: 0, col: fCol0, col1: fCol1, drag: 0.94 });
          }
        }
        if (k > 0.3 && Math.random() < (tier === 3 ? 0.52 : 0.3)) {
          const ag = agents[Math.floor(rnd(0, agents.length))];
          E.bolt(ag.px2, ag.py2, fvp.x, fvp.y, { w: tier === 3 ? 4.5 : 3.2, ms: 130, branches: 1, col: tier === 3 ? [190, 235, 255] : [255, 220, 120] });
        }
        jitter(Math.max(0, k - 0.35) * (tier === 3 ? 6.2 : 3.8));
      });
      jitter(0); dropFuse();
      playerNodes.forEach((n) => n.remove());
      plusBadge.remove();

      // Replace individual card seals with one oversized Evolved Fusion Portal at fusedOrigin!
      cardSeals.length = 0;
      ensureSealLayer();
      cardSeals.push({ id: 'fused', pos: fusedOrigin, r: tier === 3 ? 86 : 74, open: 1, dir: 1 });

      // Fusion climax burst!
      E.freeze(tier === 3 ? 115 : 85);
      SND.play('clash'); SND.play(tier === 3 ? 'boom' : 'roar');
      flash(tier === 3 ? '#ead4ff' : '#ffe3a8', tier === 3 ? 0.56 : 0.42, 340);
      shake(tier === 3 ? 18 : 12, 460); punch(fvp.x, fvp.y, tier === 3 ? 1.09 : 1.06, 360);
      E.burst(fvp.x, fvp.y, tier === 3 ? 64 : 44, { spd: [140, 560], life: [420, 920], s: [7, 18], col: [255, 252, 230], col1: fCol1, g: 40 });
      E.ring(fvp.x, fvp.y, tier === 3 ? 340 : 250, fCol0, 560, tier === 3 ? 11 : 8);
      E.ring(fvp.x, fvp.y, tier === 3 ? 210 : 155, [255, 255, 255], 400, 5);
      if (tier === 3) {
        E.ring(fvp.x, fvp.y, 420, [130, 225, 255], 680, 7);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * 6.283 + rnd(-0.2, 0.2);
          E.bolt(fvp.x, fvp.y, fvp.x + Math.cos(a) * 230, fvp.y + Math.sin(a) * 190, { w: 5, ms: 300, branches: 2, col: [215, 175, 255] });
        }
      }
      // Show the champions together as their powers combine.
      const evoName = t(`atkT${tier}_${style}`);
      const tierLabel = t(tier === 3 ? 'atkTier3' : 'atkTier2');
      const whoKids = [];
      champs.forEach((c, idx) => {
        if (idx > 0) whoKids.push(el('span', { class: 'atkfuse-x' }, '+'));
        whoKids.push(el('span', { class: 'atkfuse-av' }, typeof avatarEl === 'function' ? avatarEl(avOf(c.id), 26, 'happy', accOf(c.id), bdOf(c.id)) : ''));
      });
      if (allChamps.length > champs.length) whoKids.push(el('span', { class: 'atkfuse-more' }, `+${allChamps.length - champs.length}`));
      const fuseBadge = el('div', { class: 'atkfuse t' + tier },
        el('div', { class: 'atkfuse-who' }, ...whoKids),
        el('div', { class: 'atkfuse-by' }, capNames()),
        el('div', { class: 'atkfuse-k' }, tierLabel),
        el('div', { class: 'atkfuse-n' }, evoName));
      fuseBadge.style.left = fvp.x + 'px'; fuseBadge.style.top = Math.max(106, Math.min(H - 120, fvp.y)) + 'px';
      fx.append(fuseBadge);
      anim(fuseBadge, [
        { transform: 'translate(-50%,-50%) scale(.35)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1.12)', opacity: 1, offset: .15 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .76 },
        { transform: 'translate(-50%,-62%) scale(.96)', opacity: 0 },
      ], { duration: 1380, easing: 'cubic-bezier(.2,.85,.3,1)', fill: 'forwards' });
      setTimeout(() => fuseBadge.remove(), 1420);
      await wait(tier === 3 ? 520 : 440);
      if (!protoCardSpawn) closeCardSeals(420);
    }

    const shown = pairs.map((p) => p.tgt), seen = new Set(), followBase = follow, jitterBase = jitter, flashBase = flash;
    const anchoredStrikes = style === 'ice' || style === 'blackhole';
    // These effects cover a tile. Keep their drawing in document coordinates
    // while the camera travels to the next target.
    const tileLayer = (draw) => {
      const scrollAtStart = window.scrollY;
      return E.layer((g) => { g.save(); g.translate(0, scrollAtStart - window.scrollY); try { draw(g); } finally { g.restore(); } });
    };
    // every strike is its own little show and they all run at the same time, a beat apart; only the first one steers the camera
    const strike = async (ti) => {
      const follow = ti === 0 ? followBase : () => {}, jitter = ti === 0 ? jitterBase : () => {};
      const flash = ti === 0 ? flashBase : (c, al, ms) => flashBase(c, al * 0.4, ms);   // several strikes at once must not white the screen out
      const cTile = tileOf(pairs[ti].champ.id) || champTile;
      let from = fusedOrigin ? { x: fusedOrigin.x, y: fusedOrigin.y } : docPos(cTile.querySelector('.tcards') || cTile);
      const tgt = shown[ti], tTile = tileOf(tgt.id); if (!tTile) { release(tgt.id); return; }
      if (!skipped()) {
        const r = tileRect(tTile);
        sights.set(tgt.id, attackSight(E, from, docPos(tTile), Math.max(32, Math.min(74, r.width * .46, r.height * .46)), accent));
      }
      // A tall portrait table may have scrolled to the champion, leaving
      // the opposing arc behind the banner. Frame the first target once.
      if (!ti && arenaEl && !arenaFramed() && !skipped()) {
        const goal = docPos(tTile);
        if (vp(goal).y < 80 || vp(goal).y > H - 24) await panAttackCamera(goal.y, H, tween);
      }
      const again = seen.has(tgt.id); seen.add(tgt.id);
      const popT = (...a) => { if (!again) pop(...a); };
      const tdoc = () => docPos(tTile), pen = '×' + res.penalty;
      if (style === 'dragon') {
        // Tier 1: Emerald dragon emerging coiled out of the winning card portal.
        // Tier 2: Crimson-Gold Elder Dragon (crowned, twin-horned, fiery wings, braided plasma fire).
        // Tier 3: Celestial Sovereign Dragon (astral violet & starlight gold, floating halo, antler horns, braided cosmic beam).
        const LEN = tier === 3 ? 520 : tier === 2 ? 460 : 400, HEAD = tier === 3 ? 1.56 : tier === 2 ? 1.48 : 1.4;
        const scBoost = tier === 3 ? 1.24 : tier === 2 ? 1.13 : 1;
        const goal = tdoc(), minHoverY = arenaFramed() ? window.scrollY + (tier >= 2 ? 175 : 135) : -1e9;
        const reach = Math.min(285, W * .4);
        const hoverDoc = { x: Math.min(W - 85, Math.max(85, goal.x + (goal.x > W / 2 ? -reach : reach))), y: Math.max(minHoverY, goal.y - 190) };
        const dir0 = Math.atan2(hoverDoc.y - from.y, hoverDoc.x - from.x);
        const hist = []; for (let d = LEN + 80; d >= 0; d -= 6) hist.push({ x: from.x - Math.cos(dir0) * d, y: from.y - Math.sin(dir0) * d });
        const D = { x: from.x, y: from.y, ang: dir0, alpha: 0, scale: 0.34 * scBoost, mouth: 0.1, flame: 0, v: 0, charge: 0, emerge: tier >= 2 ? 0.35 : 0.08 };
        const pushHist = () => { const l = hist[hist.length - 1]; if (Math.hypot(D.x - l.x, D.y - l.y) > 4) hist.push({ x: D.x, y: D.y }); if (hist.length > 1500) hist.shift(); };
        const sampleAll = (ds) => {
          const out = []; let acc = 0, prev = { x: D.x, y: D.y }, i = hist.length - 1, k = 0;
          while (k < ds.length) {
            if (i < 0) { out.push(prev); k++; continue; }
            const q = hist[i], seg = Math.hypot(prev.x - q.x, prev.y - q.y);
            if (acc + seg >= ds[k]) { const f = (ds[k] - acc) / (seg || 1); out.push({ x: prev.x + (q.x - prev.x) * f, y: prev.y + (q.y - prev.y) * f }); k++; }
            else { acc += seg; prev = q; i--; }
          }
          return out;
        };
        const turn = (to, rate) => { let d = to - D.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); D.ang += d * rate; };
        const fillPath = (g, pts, close = true) => { g.beginPath(); pts.forEach((q, j) => (j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (close) g.closePath(); };
        // per-tier dragon colour palettes
        const DP = tier === 3
          ? { b0: '#a86dff', b1: '#5624ba', b2: '#1b0947', leg: '#471ea0', legOut: 'rgba(18,6,48,.9)', fin: '#7cf7ff', belly: 'rgba(255,232,165,.95)', mane: '#c084ff', head0: '#c79dff', head1: '#6932d6', head2: '#250d5e', stroke: 'rgba(26,8,64,.82)', glow: [195, 130, 255], tail0: '#8f4aff', tail1: '#8cf7ff', eye0: '#fff2a0', eye1: '#a060ff', eye2: '#2d0b66', ear: '#6932d6' }
          : tier === 2
            ? { b0: '#ff5238', b1: '#c41e22', b2: '#660a14', leg: '#a8181c', legOut: 'rgba(60,6,12,.9)', fin: '#ffd24a', belly: 'rgba(255,230,145,.94)', mane: '#ffca42', head0: '#ff7048', head1: '#d12624', head2: '#7a0d14', stroke: 'rgba(72,8,14,.8)', glow: [255, 190, 60], tail0: '#ff3b1f', tail1: '#ffe97a', eye0: '#fff0a0', eye1: '#ff7a1f', eye2: '#6b1206', ear: '#c92424' }
            : { b0: '#34c46e', b1: '#1f9a58', b2: '#127046', leg: '#1c8f52', legOut: 'rgba(6,60,34,.85)', fin: '#ffb03a', belly: 'rgba(255,222,140,.9)', mane: '#ff9a3a', head0: '#6ae89a', head1: '#2cb56a', head2: '#178a4c', stroke: 'rgba(8,70,38,.75)', glow: [255, 150, 50], tail0: '#ff7a1f', tail1: '#ffe27a', eye0: '#5a3a8a', eye1: '#2a1a4a', eye2: '#120a22', ear: '#2aa862' };
        const paintDragon = (g) => {
          if (D.alpha < 0.02) return;
          const sy = window.scrollY, tt = E.now(), sc = D.scale; g.globalAlpha = D.alpha;
          const fullN = shown.length > 1 ? 46 : 62;
          const N = Math.max(6, Math.min(fullN, Math.round(fullN * D.emerge)));
          const step = (LEN * sc) / fullN, L = [], R = [], C = [];
          const S = sampleAll(Array.from({ length: N + 2 }, (_, i) => i * step + 30 * sc));
          const hq = S[0], tq = S[N], side = hq.x >= tq.x ? 1 : -1;
          for (let i = 0; i <= N; i++) {
            const q = S[i], a = S[Math.max(0, i - 1)], b = S[i + 1];
            let dx = a.x - b.x, dy = a.y - b.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
            const nx = -dy * side, ny = dx * side, t = i / fullN, wave = Math.sin(tt * 0.005 - i * 0.28) * 5 * (0.2 + t), w = ((tier === 3 ? 28 : tier === 2 ? 26 : 24) * Math.pow(1 - t, 0.7) + 2.5) * sc;
            const px = q.x + nx * wave, py = q.y - sy + ny * wave;
            L.push([px + nx * w, py + ny * w, nx, ny, w, dx, dy]); R.push([px - nx * w, py - ny * w]); C.push([px, py]);
          }
          // soft grounded shadow ribbon gliding across the felt below the dragon
          g.save();
          g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 34 * sc; g.lineCap = 'round'; g.lineJoin = 'round';
          g.beginPath();
          for (let i = 0; i <= N; i += 2) { const cx = C[i][0], cy = C[i][1] + 28 * sc; i ? g.lineTo(cx, cy) : g.moveTo(cx, cy); }
          g.stroke(); g.restore();
          // spine fins (larger & blazing for Tier 2/3)
          g.beginPath();
          for (let i = 4; i < N - 2; i += 3) {
            const t = i / fullN, [, , nx, ny, w, dx, dy] = L[i], up = ny < 0 ? 1 : -1, cx = C[i][0], cy = C[i][1], h = ((tier === 3 ? 28 : tier === 2 ? 24 : 20) * (1 - t) + 6) * sc, sway = Math.sin(tt * 0.008 - i * 0.4) * 4 * sc;
            const bx = cx + nx * up * w * 0.9, by = cy + ny * up * w * 0.9, tipx = bx + nx * up * h + dx * (h * 0.9) + sway, tipy = by + ny * up * h + dy * (h * 0.9);
            g.moveTo(bx + dx * 7 * sc, by + dy * 7 * sc); g.quadraticCurveTo(bx + nx * up * h * 0.6 + dx * 2, by + ny * up * h * 0.6 + dy * 2, tipx, tipy); g.quadraticCurveTo(bx + nx * up * h * 0.3 - dx * 6, by + ny * up * h * 0.3 - dy * 6, bx - dx * 7 * sc, by - dy * 7 * sc); g.closePath();
          }
          g.fillStyle = DP.fin; g.fill();
          // Fold the wing during emergence, then unfurl and flex the spars
          // from the shoulder on the downbeat of each stroke.
          if (N > 12) {
            const shoulder = C[Math.round(fullN * .16)];
            const beat = Math.sin(tt * .011), span = sc * Math.min(1, (D.emerge - .15) * 1.7);
            const face = Math.cos(D.ang) < 0 ? -1 : 1;
            g.save(); g.translate(...shoulder); g.scale(face * span, span);
            g.rotate(.22 * beat - .15 * D.flame);
            const tip = -91 - beat * 31, knuckle = -68 - beat * 13;
            const membrane = g.createLinearGradient(0, 0, -100, tip);
            membrane.addColorStop(0, DP.head2); membrane.addColorStop(.6, DP.head1);
            membrane.addColorStop(1, DP.fin);
            g.fillStyle = membrane; g.lineWidth = 3; g.strokeStyle = DP.stroke;
            g.beginPath(); g.moveTo(7, 6); g.lineTo(-32, knuckle);
            g.quadraticCurveTo(-83, tip - 18, -160, tip);
            g.quadraticCurveTo(-123, tip + 18, -132, -22);
            g.quadraticCurveTo(-94, -40, -92, 7);
            g.quadraticCurveTo(-60, -14, -42, 18);
            g.quadraticCurveTo(-18, 0, 7, 6); g.fill(); g.stroke();
            g.strokeStyle = DP.head0; g.lineWidth = 4;
            g.beginPath(); g.moveTo(4, 4); g.lineTo(-32, knuckle);
            g.quadraticCurveTo(-83, tip - 18, -160, tip); g.stroke();
            g.strokeStyle = DP.fin; g.lineWidth = 2;
            g.beginPath();
            for (const [x, y] of [[-132, -22], [-92, 7], [-42, 18]]) {
              g.moveTo(-32, knuckle); g.quadraticCurveTo(x + 25, knuckle + 14, x, y);
            }
            g.stroke(); g.fillStyle = '#ffe69d';
            g.beginPath(); g.moveTo(-40, knuckle + 1); g.lineTo(-28, knuckle - 19);
            g.lineTo(-27, knuckle + 4); g.fill(); g.restore();
          }
          // Tier 2/3 sweeping energy wing-crests on shoulders
          if (tier >= 2 && N > Math.round(fullN * 0.16)) {
            const wi = Math.round(fullN * 0.14), [, , nx, ny, w, dx, dy] = L[wi], up = ny < 0 ? 1 : -1, cx = C[wi][0], cy = C[wi][1];
            const flap = Math.sin(tt * 0.012) * 18 * sc, wSpan = (tier === 3 ? 115 : 88) * sc;
            g.save(); g.globalCompositeOperation = 'lighter';
            const wg = g.createLinearGradient(cx, cy, cx + nx * up * wSpan, cy + ny * up * wSpan);
            wg.addColorStop(0, tier === 3 ? 'rgba(200,150,255,.88)' : 'rgba(255,210,80,.88)');
            wg.addColorStop(1, tier === 3 ? 'rgba(110,235,255,.15)' : 'rgba(255,70,25,.15)');
            g.fillStyle = wg; g.beginPath();
            g.moveTo(cx + dx * 18 * sc, cy + dy * 18 * sc);
            g.quadraticCurveTo(cx + nx * up * wSpan * 0.7 - dx * 20 * sc, cy + ny * up * wSpan * 0.7 - dy * 20 * sc + flap, cx + nx * up * wSpan - dx * 62 * sc, cy + ny * up * wSpan - dy * 62 * sc + flap);
            g.quadraticCurveTo(cx + nx * up * wSpan * 0.35 - dx * 55 * sc, cy + ny * up * wSpan * 0.35 - dy * 55 * sc, cx - dx * 32 * sc, cy - dy * 32 * sc);
            g.closePath(); g.fill(); g.restore();
          }
          // two clawed legs (only draw once emerged from the card portal)
          for (const [li, ph] of [[Math.round(fullN * 0.17), 0], [Math.round(fullN * 0.52), 2.1]]) {
            if (li >= N) continue;
            const [, , nx, ny, w, dx, dy] = L[li], cx = C[li][0], cy = C[li][1], sw = Math.sin(tt * 0.011 + ph);
            const bx = cx + nx * w * 0.5, by = cy + ny * w * 0.5, l1 = 27 * sc, l2 = 22 * sc;
            const ax = nx * Math.cos(0.5 * sw) - dx * Math.sin(0.5 * sw) * 0.9, ay = ny * Math.cos(0.5 * sw) - dy * Math.sin(0.5 * sw) * 0.9;
            const kx = bx + ax * l1 - dx * 5 * sc, ky = by + ay * l1 - dy * 5 * sc, fx2 = kx + (nx * 0.35 + dx * 0.95) * l2, fy2 = ky + (ny * 0.35 + dy * 0.95) * l2;
            g.lineCap = 'round'; g.lineJoin = 'round';
            for (const [lw, col] of [[15 * sc, DP.legOut], [11 * sc, DP.leg]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(bx, by); g.lineTo(kx, ky); g.stroke(); g.lineWidth = lw * 0.8; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx2, fy2); g.stroke(); }
            g.strokeStyle = tier >= 2 ? '#ffe599' : '#f2e4c0'; g.lineWidth = 3 * sc; for (const ca of [-0.6, 0, 0.6]) { const cdx = dx * Math.cos(ca) - nx * Math.sin(ca), cdy = dy * Math.cos(ca) - ny * Math.sin(ca); g.beginPath(); g.moveTo(fx2, fy2); g.quadraticCurveTo(fx2 + cdx * 9 * sc, fy2 + cdy * 9 * sc, fx2 + cdx * 10 * sc + nx * 6 * sc, fy2 + cdy * 10 * sc + ny * 6 * sc); g.stroke(); }
          }
          const edge = L.map((q) => [q[0], q[1]]).concat(R.slice().reverse());
          const bg = g.createLinearGradient(C[0][0], C[0][1], C[N][0], C[N][1]); bg.addColorStop(0, DP.b0); bg.addColorStop(0.55, DP.b1); bg.addColorStop(1, DP.b2);
          fillPath(g, edge); g.lineJoin = 'round'; g.strokeStyle = `rgba(${DP.glow[0]},${DP.glow[1]},${DP.glow[2]},${(tier >= 2 ? 0.3 : 0.14) + 0.25 * D.mouth})`; g.lineWidth = ((tier === 3 ? 20 : tier === 2 ? 16 : 12) + 12 * D.mouth) * sc; g.stroke();
          g.fillStyle = bg; g.fill(); g.strokeStyle = DP.stroke; g.lineWidth = 2; g.stroke();
          const band = (a0, a1, P) => { const pts = []; for (let i = 0; i <= N; i++) pts.push([C[i][0] + (P[i][0] - C[i][0]) * a0, C[i][1] + (P[i][1] - C[i][1]) * a0]); for (let i = N; i >= 0; i--) pts.push([C[i][0] + (P[i][0] - C[i][0]) * a1, C[i][1] + (P[i][1] - C[i][1]) * a1]); return pts; };
          g.fillStyle = tier === 3 ? 'rgba(210,235,255,.28)' : tier === 2 ? 'rgba(255,220,160,.26)' : 'rgba(190,255,215,.22)'; fillPath(g, band(0.28, 0.72, R)); g.fill();
          g.fillStyle = 'rgba(255,255,255,.18)'; fillPath(g, band(0.42, 0.58, R)); g.fill();
          g.fillStyle = 'rgba(4,20,22,.28)'; fillPath(g, band(0.8, 1, L)); g.fill();
          const belly = []; for (let i = 0; i <= N; i++) belly.push([C[i][0] + (L[i][0] - C[i][0]) * 0.78, C[i][1] + (L[i][1] - C[i][1]) * 0.78]); for (let i = N; i >= 0; i--) belly.push([C[i][0] + (L[i][0] - C[i][0]) * 0.18, C[i][1] + (L[i][1] - C[i][1]) * 0.18]);
          g.fillStyle = DP.belly; fillPath(g, belly); g.fill();
          g.lineCap = 'round';
          const scD = new Path2D(), scL = new Path2D(), plates = new Path2D();
          for (let i = 3; i < N - 2; i += 2) {
            const [, , nx, ny, w, dx, dy] = L[i]; if (w < 5) break; const cx = C[i][0], cy = C[i][1], ha = Math.atan2(dy, dx), r = w * 0.3;
            for (const [k, off] of [[-0.62, (i % 4) * 0.5], [-0.2, ((i + 2) % 4) * 0.5]]) { const px = cx + nx * w * k - dx * off * r, py = cy + ny * w * k - dy * off * r; scD.moveTo(px + Math.cos(ha + 1.5708) * r, py + Math.sin(ha + 1.5708) * r); scD.arc(px, py, r, ha + 1.5708, ha + 4.7124); scL.moveTo(px - dx + Math.cos(ha + 2) * r * 0.8, py - dy + Math.sin(ha + 2) * r * 0.8); scL.arc(px - dx, py - dy, r * 0.8, ha + 2, ha + 3.4); }
            plates.moveTo(cx + nx * w * 0.22, cy + ny * w * 0.22); plates.lineTo(cx + nx * w * 0.74, cy + ny * w * 0.74);
          }
          g.strokeStyle = DP.stroke; g.lineWidth = 1.4; g.stroke(scD); g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 0.9; g.stroke(scL); g.strokeStyle = 'rgba(160,110,30,.45)'; g.lineWidth = 1.2; g.stroke(plates);
          // Tier 3 orbiting starlight gems along the spine
          if (tier === 3) {
            g.save(); g.globalCompositeOperation = 'lighter';
            for (let i = 6; i < N - 4; i += 8) {
              const cx = C[i][0], cy = C[i][1], ox = cx + Math.cos(tt * 0.008 + i) * 26 * sc, oy = cy + Math.sin(tt * 0.008 + i) * 18 * sc;
              g.fillStyle = '#fff0a8'; g.beginPath(); g.arc(ox, oy, 3.6 * sc, 0, 6.283); g.fill();
            }
            g.restore();
          }
          // tail flame (once fully emerged from card portal)
          if (D.emerge > 0.92) { const [, , nx, ny, , dx, dy] = L[N], tx = C[N][0], ty = C[N][1]; for (let j = 0; j < (tier >= 2 ? 5 : 3); j++) { const jj = j - (tier >= 2 ? 2 : 1), a = jj * 0.38, len = ((tier === 3 ? 48 : tier === 2 ? 42 : 34) - Math.abs(jj) * 8) * sc, ex = tx - dx * len * Math.cos(a) + nx * len * Math.sin(a) * 0.8 + Math.sin(tt * 0.01 + j) * 3, ey = ty - dy * len * Math.cos(a) + ny * len * Math.sin(a) * 0.8; const gr = g.createLinearGradient(tx, ty, ex, ey); gr.addColorStop(0, DP.tail0); gr.addColorStop(1, DP.tail1); g.fillStyle = gr; g.beginPath(); g.moveTo(tx + nx * 5 * sc, ty + ny * 5 * sc); g.quadraticCurveTo((tx + ex) / 2 + nx * 8 * sc, (ty + ey) / 2 + ny * 8 * sc, ex, ey); g.quadraticCurveTo((tx + ex) / 2 - nx * 8 * sc, (ty + ey) / 2 - ny * 8 * sc, tx - nx * 5 * sc, ty - ny * 5 * sc); g.closePath(); g.fill(); } }
          // ---- the head ----
          g.save(); g.translate(D.x, D.y - sy); g.rotate(D.ang); if (Math.cos(D.ang) < 0) g.scale(1, -1); g.scale(sc * HEAD, sc * HEAD);
          g.lineJoin = 'round'; g.lineCap = 'round';
          const mo = D.mouth, flick = Math.sin(tt * 0.01), blink = (tt % 3200) < 120 && mo < 0.5;
          // Tier 3 floating celestial halo behind the head
          if (tier === 3) {
            g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,225,120,.88)'; g.lineWidth = 3.2; g.beginPath(); g.arc(-14, -14, 54, 0, 6.283); g.stroke();
            g.strokeStyle = 'rgba(130,235,255,.55)'; g.lineWidth = 1.8; g.setLineDash([7, 7]); g.lineDashOffset = -(tt * 0.05); g.beginPath(); g.arc(-14, -14, 62, 0, 6.283); g.stroke(); g.setLineDash([]); g.restore();
          }
          // mane
          g.fillStyle = DP.mane; for (let j = 0; j < (tier >= 2 ? 5 : 4); j++) { const x0 = -30 + j * 8, y0 = -26 + j * 2.2, len = (tier >= 2 ? 38 : 30) - j * 3.5, wv = Math.sin(tt * 0.009 - j * 0.8) * 5; g.beginPath(); g.moveTo(x0 + 6, y0 + 4); g.quadraticCurveTo(x0 - len * 0.4, y0 - len * 0.6 + wv, x0 - len, y0 - len * 0.3 + wv); g.quadraticCurveTo(x0 - len * 0.5, y0 + 2, x0 - 4, y0 + 8); g.closePath(); g.fill(); }
          // horns (sweeping regal horns for Tier 2, celestial branched antlers for Tier 3)
          const horns = tier === 3 ? [[-6, -28, -36, -68], [-20, -22, -56, -50]] : tier === 2 ? [[-7, -28, -32, -60], [-20, -22, -48, -46]] : [[-8, -28, -26, -50], [-20, -22, -42, -38]];
          for (const [x0, y0, x1, y1] of horns) {
            const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#fff7dc'); gr.addColorStop(1, tier === 3 ? '#7cf7ff' : '#f0b642'); g.fillStyle = gr;
            g.beginPath(); g.moveTo(x0 - 5, y0 + 3); g.quadraticCurveTo(x1 + 2, y1 + 10, x1, y1); g.quadraticCurveTo(x1 + 10, y1 + 6, x0 + 6, y0 + 1); g.closePath(); g.fill(); g.strokeStyle = 'rgba(150,95,20,.55)'; g.lineWidth = 1.3; g.stroke();
            if (tier === 3) { g.beginPath(); g.moveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5); g.lineTo(x1 + 14, y1 - 8); g.strokeStyle = '#fff2b0'; g.lineWidth = 3; g.stroke(); }
          }
          // Tier 2/3 golden royal crown crest on forehead
          if (tier >= 2) {
            g.fillStyle = '#ffd966'; g.strokeStyle = '#7a4a08'; g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(-4, -31); g.lineTo(2, -47); g.lineTo(10, -34); g.lineTo(18, -49); g.lineTo(22, -31); g.closePath(); g.fill(); g.stroke();
          }
          // ear fin
          g.fillStyle = DP.ear; g.beginPath(); g.moveTo(-14, -12); g.quadraticCurveTo(-40, -20, -46, -6); g.quadraticCurveTo(-30, -4, -16, -2); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,215,170,.65)'; g.beginPath(); g.moveTo(-18, -9); g.quadraticCurveTo(-34, -14, -39, -7); g.quadraticCurveTo(-28, -6, -18, -5); g.closePath(); g.fill();
          // skull & snout
          const hg = g.createRadialGradient(4, -18, 4, 10, -4, 52); hg.addColorStop(0, DP.head0); hg.addColorStop(0.55, DP.head1); hg.addColorStop(1, DP.head2); g.fillStyle = hg;
          g.beginPath(); g.moveTo(-30, 8); g.bezierCurveTo(-36, -18, -16, -36, 6, -34); g.bezierCurveTo(26, -32, 36, -22, 44, -14); g.bezierCurveTo(60, -16, 76, -10, 76, 2); g.bezierCurveTo(76, 14 + mo * 4, 60, 18 + mo * 6, 40, 18 + mo * 6); g.bezierCurveTo(20, 22, -22, 24, -30, 8); g.closePath(); g.fill(); g.strokeStyle = DP.stroke; g.lineWidth = 2; g.stroke();
          g.fillStyle = 'rgba(255,255,255,.24)'; g.beginPath(); g.ellipse(-2, -24, 18, 6, -0.15, 0, 6.283); g.fill();
          g.fillStyle = '#fff1c4'; g.beginPath(); g.ellipse(52, 6 + mo * 3, 23, 10 + mo * 3, 0.05, 0, 6.283); g.fill();
          if (mo > 0.35) {
            // A hinged lower jaw, curved fangs and a glowing throat.
            const gap = 18 * mo;
            g.fillStyle = '#ffdf98'; g.strokeStyle = DP.stroke; g.lineWidth = 2;
            g.beginPath(); g.moveTo(28, 12); g.quadraticCurveTo(49, 19 + gap, 72, 5 + gap);
            g.lineTo(66, 9); g.closePath(); g.fill(); g.stroke();
            g.fillStyle = '#45102b';
            g.beginPath(); g.moveTo(25, 6); g.lineTo(75, 2); g.lineTo(72, gap + 3);
            g.quadraticCurveTo(46, gap + 11, 25, 6); g.fill();
            g.fillStyle = tier === 3 ? '#ac83ff' : '#ff7146';
            g.beginPath(); g.ellipse(51, 7 + gap * .67, 13, gap * .28, .1, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#fffbe3';
            for (const x of [39, 48, 60, 69]) {
              g.beginPath(); g.moveTo(x - 4, 7 - x * .065);
              g.quadraticCurveTo(x - 2, 11, x + 1, 5 + mo * (x === 60 ? 13 : 7));
              g.lineTo(x + 3, 7 - x * .065); g.fill();
            }
          } else { g.strokeStyle = '#3a1a1a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(40, 9); g.quadraticCurveTo(52, 17, 64, 9); g.stroke(); }
          g.fillStyle = 'rgba(30,30,40,.8)'; g.beginPath(); g.ellipse(68, -4, 2.2, 1.6, 0.4, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(61, -6, 2, 1.5, 0.4, 0, 6.283); g.fill();
          if (mo > 0.6) { g.fillStyle = tier === 3 ? `rgba(150,235,255,${0.6 + 0.3 * flick})` : `rgba(255,170,60,${0.5 + 0.3 * flick})`; g.beginPath(); g.arc(72, -8, 5 + 2 * flick, 0, 6.283); g.fill(); }
          g.strokeStyle = tier === 3 ? 'rgba(170,240,255,.9)' : 'rgba(255,215,110,.9)'; g.lineWidth = tier >= 2 ? 2.6 : 2.2; g.beginPath(); for (const [wx, wy, ph, dir] of [[66, -2, 0, -1], [60, 6, 1.7, 1]]) { g.moveTo(wx, wy); for (let k = 1; k <= 8; k++) { const s2 = k / 8; g.lineTo(wx - s2 * (tier >= 2 ? 78 : 66), wy + dir * s2 * 12 + Math.sin(tt * 0.006 - s2 * 5 + ph) * 8 * s2); } } g.stroke();
          g.fillStyle = tier === 3 ? 'rgba(180,120,255,.45)' : 'rgba(255,120,150,.5)'; g.beginPath(); g.ellipse(24, 10, 8, 4.5, 0, 0, 6.283); g.fill();
          g.save(); g.translate(14, -10);
          if (blink) { g.strokeStyle = '#1b1430'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-10, 1); g.quadraticCurveTo(0, 6, 10, 1); g.stroke(); }
          else {
            g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 12, 13, 0, 0, 6.283); g.fill(); g.strokeStyle = DP.stroke; g.lineWidth = 1.4; g.stroke();
            const pg = g.createRadialGradient(4, 1, 1, 4, 2, 9.5); pg.addColorStop(0, DP.eye0); pg.addColorStop(0.6, DP.eye1); pg.addColorStop(1, DP.eye2); g.fillStyle = pg; g.beginPath(); g.ellipse(4, 2, 8.6, 9.6, 0, 0, 6.283); g.fill();
            g.fillStyle = '#19142a'; g.beginPath(); g.ellipse(5, 2, 2.4, 8, .1, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#fff'; g.beginPath(); g.arc(1, -3, 3.6, 0, 6.283); g.fill(); g.beginPath(); g.arc(7.5, 6, 1.7, 0, 6.283); g.fill();
            if (mo > 0.5 || tier >= 2) { g.strokeStyle = DP.stroke; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-18, -20); g.quadraticCurveTo(2, -16, 15, -4); g.lineTo(-9, -12); g.fillStyle = DP.head2; g.fill(); g.stroke(); }
          }
          g.restore();
          g.restore();
          if (D.charge > 0.02) {
            const m = mouthAt(), r = (10 + (tier === 3 ? 42 : tier === 2 ? 36 : 30) * D.charge) * sc * (1 + 0.08 * Math.sin(tt * 0.04));
            g.save(); g.globalCompositeOperation = 'lighter';
            const og = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, r * 2.4);
            og.addColorStop(0, tier === 3 ? `rgba(180,130,255,${0.6 * D.charge})` : `rgba(255,170,60,${0.55 * D.charge})`); og.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = og; g.beginPath(); g.arc(m.x, m.y, r * 2.4, 0, 6.283); g.fill();
            const cg = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, r);
            if (tier === 3) { cg.addColorStop(0, 'rgba(255,255,255,1)'); cg.addColorStop(0.35, 'rgba(160,240,255,.95)'); cg.addColorStop(0.75, 'rgba(175,90,255,.78)'); cg.addColorStop(1, 'rgba(90,20,220,0)'); }
            else { cg.addColorStop(0, 'rgba(255,255,235,1)'); cg.addColorStop(0.35, 'rgba(255,220,120,.95)'); cg.addColorStop(0.75, 'rgba(255,120,30,.75)'); cg.addColorStop(1, 'rgba(255,60,10,0)'); }
            g.fillStyle = cg; g.beginPath(); g.arc(m.x, m.y, r, 0, 6.283); g.fill();
            g.restore();
          }
          // braided helical energy filaments twisting around the breath beam during fire breathing
          if (D.flame > 0.05 && D.aim) {
            const m = mouthAt(), dx = D.aim.x - m.x, dy = D.aim.y - m.y, L2 = Math.hypot(dx, dy) || 1, ux = dx / L2, uy = dy / L2, nx = -uy, ny = ux;
            g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
            const strands = tier === 3 ? 3 : 2;
            for (let s2 = 0; s2 < strands; s2++) {
              g.strokeStyle = tier === 3 ? (s2 % 2 ? 'rgba(130,245,255,.85)' : 'rgba(215,155,255,.82)') : (s2 % 2 ? 'rgba(255,245,170,.85)' : 'rgba(255,130,35,.78)');
              g.lineWidth = tier === 3 ? 4.2 : 3.4;
              g.beginPath();
              for (let j = 0; j <= 18; j++) {
                const u = j / 18, amp = Math.sin(u * Math.PI) * (14 + tier * 5), ph = u * 11 - tt * 0.028 + s2 * (6.283 / strands);
                const px = m.x + dx * u + nx * Math.sin(ph) * amp, py = m.y + dy * u + ny * Math.sin(ph) * amp;
                j ? g.lineTo(px, py) : g.moveTo(px, py);
              }
              g.stroke();
            }
            g.restore();
          }
        };
        const dropLayer = E.trailLayer((g) => { const dv = vp(D); sqs(g, D, dv.x, dv.y); paintDragon(g); g.globalAlpha = 1; });
        const mouthAt = () => { const v = vp(D), c = Math.cos(D.ang), s2 = Math.sin(D.ang), up = (Math.cos(D.ang) < 0 ? -1 : 1) * 12 * D.scale * HEAD; return { x: v.x + c * 62 * D.scale * HEAD - s2 * up, y: v.y + s2 * 62 * D.scale * HEAD + c * up }; };
        const goTo = (tx, ty, ms, o = {}) => new Promise((resolve) => {
          const sx = D.x, sy0 = D.y; let px = D.x, py = D.y;
          const bow = o.arc ? Math.hypot(tx - sx, ty - sy0) * o.arc : 0, mx = (sx + tx) / 2 + ((ty - sy0) / (Math.hypot(tx - sx, ty - sy0) || 1)) * bow, my = (sy0 + ty) / 2 - ((tx - sx) / (Math.hypot(tx - sx, ty - sy0) || 1)) * bow;
          tween(ms, (k) => {
            const e = o.ease ? o.ease(k) : 0.5 - 0.5 * Math.cos(Math.PI * k), u = 1 - e;
            D.x = u * u * sx + 2 * u * e * mx + e * e * tx; D.y = u * u * sy0 + 2 * u * e * my + e * e * ty;
            const tdx = 2 * u * (mx - sx) + 2 * e * (tx - mx), tdy = 2 * u * (my - sy0) + 2 * e * (ty - my);
            if (Math.hypot(tdx, tdy) > 0.5) turn(Math.atan2(tdy, tdx), 0.3);
            if (o.emerging) {
              D.emerge = Math.min(1, (tier >= 2 ? 0.35 : 0.08) + k * 1.45);
              if (D.emerge < 0.96 && Math.random() < 0.85) {
                const pv = vp(from);
                E.emit({ x: pv.x + rnd(-22, 22), y: pv.y + rnd(-16, 16), vx: rnd(-90, 90), vy: rnd(-120, 40), life: 360, s: rnd(5, 11), s1: 0, col: DP.glow, col1: [255, 80, 20], drag: 0.94 });
              }
              if (k > 0.62 && cardSeals.length) {
                const so = Math.max(0, 1 - (k - 0.62) / 0.34);
                for (const s of cardSeals) s.open = so;
              }
            }
            if (o.alpha) { const sp = Math.hypot(D.x - px, D.y - py); D.v = Math.min(1, sp / 34); if (sp > 6) { const v = vp(D); E.speed(v.x, v.y, D.x - px, D.y - py, 4); } }
            px = D.x; py = D.y;
            if (o.alpha) D.alpha = Math.min(1, k * 4.5) * (o.fadeOut ? 1 - Math.max(0, k - 0.6) / 0.4 : 1);
            if (o.scale) D.scale = o.scale(k);
            if (o.follow !== false) follow(D.y, 0.14);
            pushHist();
          }).then(resolve);
        });
        const dist = Math.hypot(hoverDoc.x - from.x, hoverDoc.y - from.y), ms = Math.round(Math.min(1600, Math.max(tier >= 2 ? 920 : 1150, dist * 1.1)));
        await goTo(hoverDoc.x, hoverDoc.y, ms, { emerging: true, alpha: true, arc: 0.22 * (hoverDoc.x > from.x ? 1 : -1), scale: (k) => (0.34 + 0.34 * Math.min(1, k * 2.1)) * scBoost });
        closeCardSeals(160);
        D.emerge = 1; D.v = 0;
        const T0 = vp(tdoc()), face = vp(hoverDoc).x < T0.x ? 1 : -1;
        await tween(420, (k) => { const hv = vp({ x: D.x, y: D.y }); turn(Math.atan2(T0.y - hv.y, T0.x - hv.x) - 0.25 * face, 0.14); D.scale = (0.68 + 0.08 * ease(k)) * scBoost; D.mouth = 0.1 + 0.9 * ease(k); D.charge = ease(k); D.y = hoverDoc.y + Math.sin(performance.now() * 0.008) * 6; const m = mouthAt(); for (let i = 0; i < (tier >= 2 ? 5 : 3); i++) { const a = rnd(0, 6.283), r = rnd(60, 115); E.emit({ x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r, vx: -Math.cos(a) * 360, vy: -Math.sin(a) * 360, life: 220, s: rnd(8, 16), s1: 2, col: tier === 3 ? [190, 235, 255] : [255, 220, 110], col1: tier === 3 ? [160, 60, 255] : [255, 65, 20], drag: 1 }); } });
        E.freeze(tier === 3 ? 115 : 90); await wait(90); SND.play('roar'); if (tier === 3) SND.play('thunder');
        const T = vp(tdoc()), r0 = tileRect(tTile);
        const fCol = tier === 3 ? [180, 240, 255] : tier === 2 ? [255, 245, 160] : [255, 235, 140];
        const fCol1 = tier === 3 ? [165, 60, 255] : tier === 2 ? [255, 50, 15] : [200, 40, 0];
        await tween(tier === 3 ? 900 : 780, (k) => {
          D.y = hoverDoc.y + Math.sin(performance.now() * 0.012) * 5; const hv = vp({ x: D.x, y: D.y });
          turn(Math.atan2(T.y - hv.y, T.x - hv.x), 0.25); D.mouth = 1; D.flame = 1; D.charge = Math.max(0, 1 - k * 2.5);
          const mouth = mouthAt(), aim = { x: T.x + rnd(-12, 12), y: T.y + rnd(-12, 12) }, dx = aim.x - mouth.x, dy = aim.y - mouth.y;
          D.aim = aim;
          E.flame(mouth.x, mouth.y, dx, dy, tier === 3 ? 18 : tier === 2 ? 15 : 13, { spd: tier >= 2 ? 1400 : 1250, spread: tier === 3 ? 0.12 : 0.09, size: [20, 42], life: [240, 400], col: fCol, col1: fCol1 });
          E.beam(mouth.x, mouth.y, aim.x, aim.y, { w: tier === 3 ? 34 : tier === 2 ? 28 : 22, col: tier === 3 ? [185, 120, 255] : tier === 2 ? [255, 185, 55] : [255, 190, 70], ms: 80 });
          if (tier >= 2) E.beam(mouth.x, mouth.y, aim.x, aim.y, { w: tier === 3 ? 14 : 11, col: tier === 3 ? [150, 245, 255] : [255, 250, 210], ms: 70 });
          if (tier === 3 && Math.random() < 0.45) E.bolt(mouth.x, mouth.y, aim.x, aim.y, { w: 4.5, ms: 120, branches: 2, col: [200, 160, 255] });
          E.burst(aim.x, aim.y, 4 + tier, { spd: [80, 320], life: [300, 620], s: [10, 22], col: fCol, col1: fCol1, g: -80 });
          E.embers(r0.left, r0.top, r0.width, r0.height, 2 + tier);
          jitter(1 + (3 + tier) * k);
        });
        jitter(0); D.mouth = 0.3; D.charge = 0; D.flame = 0; D.aim = null;
        const expPal = tier === 3 ? [[205, 130, 255], [90, 25, 210], [150, 240, 255]] : tier === 2 ? [[255, 195, 70], [220, 25, 15], [255, 235, 150]] : null;
        E.explosion(T.x, T.y, tier === 3 ? 2.2 : tier === 2 ? 1.8 : 1.45, expPal);
        if (tier === 3) { E.ring(T.x, T.y, 360, [160, 235, 255], 640, 8); for (let i = 0; i < 4; i++) E.bolt(T.x, T.y, T.x + rnd(-200, 200), T.y + rnd(-160, 160), { w: 5, ms: 340, branches: 2, col: [215, 175, 255] }); }
        flash(tier === 3 ? '#dfc4ff' : '#ffb84a', tier === 3 ? 0.5 : 0.4, 360); shake(16 + (tier - 1) * 5, 580); punch(T.x, T.y, 1.07 + (tier - 1) * 0.025); popT(T.x, T.y, pen, tier === 3 ? '#d8b4ff' : '#ffb02e'); hurt(tTile); scorch(tTile, tier === 3 ? 'rgba(35,8,65,.95)' : 'rgba(40,12,0,.95)'); SND.play('impact'); SND.play('boom'); release(tgt.id);
        goTo(D.x + face * 440, D.y - 400, 950, { ease: (k) => k * k, alpha: true, fadeOut: true, follow: false }).then(dropLayer); from = tdoc(); await wait(950);
      } else if (style === 'eagle') {
        // Custom-illustrated animated winged raptor erupting directly out of the champion's card seal:
        // Tier 1: Sky Eagle. Tier 2: Blazing Phoenix Hawk. Tier 3: Solar Thunderbird.
        const goal = tdoc(), dist = Math.hypot(goal.x - from.x, goal.y - from.y);
        const ms = Math.round(Math.min(1250, Math.max(820, dist * 0.92)));
        const bankSign = goal.x >= from.x ? -1 : 1;
        const B = { x: from.x, y: from.y, s: 0.16, rot: Math.atan2(goal.y - from.y, goal.x - from.x), flap: 0, dive: 0, alt: 0, a: 1 };
        const ghosts = [], feathers = [];
        const bBoost = tier === 3 ? 1.24 : tier === 2 ? 1.12 : 1;
        let lastGhost = 0, lastFt = performance.now();
        const fCol0 = tier === 3 ? '#fff0a0' : tier === 2 ? '#ffae3b' : '#f5d29c';
        const fCol1 = tier === 3 ? '#9f5cff' : tier === 2 ? '#e63b1c' : '#8a5226';
        const spawnFeathers = (x, y, n, spd = 280) => {
          for (let i = 0; i < n; i++) {
            const a = rnd(0, 6.283), v = rnd(spd * 0.35, spd);
            feathers.push({ x: x + rnd(-16, 16), y: y + rnd(-16, 16), vx: Math.cos(a) * v, vy: Math.sin(a) * v - rnd(30, 120), rot: rnd(0, 6.28), vr: rnd(-7, 7), len: rnd(10, 18) * bBoost, col: i % 2 ? fCol0 : fCol1, life: rnd(0.55, 1.15), max: 1.15 });
          }
        };
        const dropBird = E.trailLayer((g) => {
          const now = performance.now(), dt = Math.min(0.05, (now - lastFt) / 1000); lastFt = now;
          // sculpted drifting feathers
          for (let i = feathers.length - 1; i >= 0; i--) {
            const f = feathers[i]; f.life -= dt; if (f.life <= 0) { feathers.splice(i, 1); continue; }
            f.vx *= 0.96; f.vy = f.vy * 0.96 + 150 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
            g.save(); g.globalAlpha = Math.min(1, f.life * 2); g.translate(f.x, f.y); g.rotate(f.rot);
            g.fillStyle = f.col; g.beginPath(); g.moveTo(f.len, 0); g.quadraticCurveTo(0, -f.len * 0.32, -f.len * 0.8, 0); g.quadraticCurveTo(0, f.len * 0.32, f.len, 0); g.closePath(); g.fill();
            g.restore();
          }
          // motion-blur winged afterimages
          for (let i = ghosts.length - 1; i >= 0; i--) {
            const gh = ghosts[i]; gh.life -= dt; if (gh.life <= 0) { ghosts.splice(i, 1); continue; }
            g.save(); g.globalAlpha = (gh.life / gh.max) * 0.34;
            paintBird(g, gh.x, gh.y, gh.s, gh.rot, gh.flap, gh.dive, tier, now);
            g.restore();
          }
          if (B.a <= 0.01) return;
          const v = vp(B);
          // altitude-reactive shadow gliding across the green felt beneath the raptor
          if (B.alt > 2) {
            g.save(); g.globalAlpha = B.a * Math.max(0.14, 0.36 - B.alt * 0.0012);
            g.translate(v.x, v.y + 18 + B.alt * 0.52); g.rotate(B.rot);
            g.fillStyle = '#040a07';
            g.beginPath(); g.ellipse(0, 0, 32 * B.s, 72 * B.s * (1 - B.dive * 0.35), 0, 0, 6.283); g.fill();
            g.restore();
          }
          g.save(); g.globalAlpha = B.a;
          sqs(g, B, v.x, v.y); paintBird(g, v.x, v.y, B.s, B.rot, B.flap, B.dive, tier, now);
          g.restore();
        });
        // Burst feathers & wind shockwave directly out of the champion's card portal
        {
          const pv = vp(from);
          spawnFeathers(pv.x, pv.y, 12 + tier * 4, 240);
          E.ring(pv.x, pv.y, 125 * bBoost, tier === 3 ? [190, 140, 255] : [255, 220, 120], 380, 5);
        }
        let prev = null;
        const midX = (from.x + goal.x) / 2 + bankSign * Math.min(130, Math.max(68, dist * 0.34));
        const midY = (from.y + goal.y) / 2 - Math.min(185, Math.max(95, dist * 0.42));
        await tween(ms, (k) => {
          const e = k < 0.65 ? (k / 0.65) * 0.52 : 0.52 + Math.pow((k - 0.65) / 0.35, 1.45) * 0.48;
          const u = 1 - e;
          B.x = u * u * from.x + 2 * u * e * midX + e * e * goal.x;
          B.y = u * u * from.y + 2 * u * e * midY + e * e * goal.y;
          B.alt = Math.sin(Math.PI * e) * 145;
          B.dive = k > 0.58 ? Math.min(1, (k - 0.58) / 0.24) : 0;
          B.s = (0.18 + 0.84 * Math.min(1, k * 3.1) + 0.16 * B.dive) * bBoost;
          B.flap += 0.36;
          if (k > 0.35 && cardSeals.length) {
            const so = Math.max(0, 1 - (k - 0.35) / 0.3);
            for (const s of cardSeals) s.open = so;
          }
          follow(B.y, 0.22);
          const v = vp(B), dx = prev ? v.x - prev.x : 1, dy = prev ? v.y - prev.y : -1; prev = v;
          if (Math.hypot(dx, dy) > 0.6) B.rot = Math.atan2(dy, dx);
          E.speed(v.x, v.y, dx, dy, 2 + tier);
          if (tier >= 2) E.flame(v.x - Math.cos(B.rot) * 26, v.y - Math.sin(B.rot) * 26, -dx, -dy, tier === 3 ? 5 : 3, { spd: 250, spread: 0.4, size: [10, 22], life: [200, 380], col: tier === 3 ? [255, 240, 140] : [255, 215, 100], col1: tier === 3 ? [165, 80, 255] : [255, 70, 20] });
          if (tier === 3 && Math.random() < 0.28) E.bolt(v.x, v.y, v.x + rnd(-100, 100), v.y + rnd(-80, 80), { w: 3.5, ms: 130, branches: 1, col: [150, 240, 255] });
          const nowT = performance.now();
          if (nowT - lastGhost > 42 && k > 0.18) { lastGhost = nowT; ghosts.push({ x: v.x, y: v.y, s: B.s, rot: B.rot, flap: B.flap, dive: B.dive, life: 0.24, max: 0.24 }); }
        });
        closeCardSeals(140);
        const T = vp(tdoc());
        E.freeze(tier === 3 ? 115 : 95); await wait(95); SND.play('impact'); if (tier === 3) SND.play('thunder');
        const slashSpec = tier === 3
          ? [[-0.85, -42, 0], [0.85, -24, 52], [-0.55, 0, 104], [0.55, 18, 156], [-1.05, -10, 208], [0.15, 34, 260], [-0.35, -30, 312]]
          : tier === 2
            ? [[-0.8, -32, 0], [0.75, -10, 62], [-0.5, 16, 124], [0.5, 34, 186], [-0.95, 2, 248]]
            : [[-0.7, -26, 0], [-0.95, 4, 65], [-0.45, 30, 130]];
        const sCol = tier === 3 ? [255, 232, 125] : tier === 2 ? [255, 195, 80] : [220, 240, 255];
        const sCol2 = tier === 3 ? [185, 115, 255] : tier === 2 ? [255, 80, 30] : [160, 200, 255];
        slashSpec.forEach(([a, off, d], si) => setTimeout(() => {
          if (skipped()) return;
          E.slash(T.x + off * 0.6, T.y + off, a, tier === 3 ? 400 : tier === 2 ? 350 : 310, { ms: 460, w: tier === 3 ? 18 : tier === 2 ? 15 : 13, col: si % 2 && tier === 3 ? [140, 240, 255] : sCol });
          E.burst(T.x + off, T.y + off, 7 + tier * 2, { spd: [120, 400], life: [300, 580], s: [3, 7], col: sCol, col1: sCol2, g: 40 });
          if (tier === 3 && si % 2 === 0) E.bolt(T.x + rnd(-110, 110), Math.max(0, T.y - 240), T.x + off, T.y, { w: 6, ms: 250, branches: 3, col: [255, 235, 130] });
          hurt(tTile); if (d) shake(10 + tier * 2, 280);
        }, skipped() ? 0 : d));
        // Bank gracefully upward past the target while talon slashes finish!
        const exX = B.x + Math.cos(B.rot) * 260, exY = B.y + Math.sin(B.rot) * 140 - 200;
        const bx0 = B.x, by0 = B.y;
        await tween(tier === 3 ? 380 : tier === 2 ? 320 : 250, (k) => {
          B.x = bx0 + (exX - bx0) * k * 0.45; B.y = by0 + (exY - by0) * k * 0.45;
          B.dive = Math.max(0, 1 - k * 2); B.flap += 0.42; B.alt = 40 + k * 90;
        });
        spawnFeathers(T.x, T.y, 18 + tier * 8, 360);
        flash(tier === 3 ? '#fff0b8' : tier === 2 ? '#ffe0a8' : '#e8f4ff', tier === 3 ? 0.36 : 0.28, 300);
        shake(15 + (tier - 1) * 5, 520); punch(T.x, T.y, 1.06 + (tier - 1) * 0.025);
        if (tier === 3) E.explosion(T.x, T.y, 1.45, [[255, 225, 110], [160, 70, 255], [160, 240, 255]]);
        E.ring(T.x, T.y, tier === 3 ? 330 : tier === 2 ? 280 : 240, sCol, 520, 7 + tier); E.ring(T.x, T.y, 165, [255, 255, 255], 380, 4);
        popT(T.x, T.y, pen, tier === 3 ? '#ffe078' : tier === 2 ? '#ffb84d' : '#cfe6ff'); release(tgt.id);
        // Climb out cleanly and drop the canvas layer
        const cx0 = B.x, cy0 = B.y;
        tween(480, (k) => {
          B.x = cx0 + (exX - bx0) * 0.8 * k; B.y = cy0 - 240 * k;
          B.a = 1 - k; B.flap += 0.45; B.s *= 1.008;
        }).then(() => setTimeout(dropBird, 750));
        from = tdoc();
        await wait(ti < shown.length - 1 ? 520 : 760);
      } else if (style === 'katana') {
        // Tier 1: Sakura Iaijutsu (Sakura Moon + curved Demon Slayer sakura crescent wave + blooming petals + glowing '斬').
        // Tier 2: Twin-Moon Cross Slash (Crimson Eclipse + twin interlocking fiery crescent waves + ink splatter).
        // Tier 3: Dimension Judgment Cut (Cracked reality-glass mirror sphere + 4 astral crescent waves + gleaming katana!).
        const goal = tdoc(), F0 = vp(from);
        const K = { x: from.x, y: from.y, s: 0.45, ang: -0.52, draw: 0, a: 1, kanji: 0, moon: 0, arcs: 0 };
        const petals = [], shards = [];
        const pCols = tier === 3 ? ['#e2c4ff', '#8cfaff', '#fff'] : tier === 2 ? ['#ff5757', '#ffd666', '#ffb4a2'] : ['#ffb3cf', '#ffe0ec', '#ff7aa8'];
        const spawnPetals = (x, y, n, spd = 220) => {
          for (let i = 0; i < n; i++) {
            const a = rnd(0, 6.283), v = rnd(spd * 0.25, spd);
            petals.push({ x: x + rnd(-34, 34), y: y + rnd(-28, 28), vx: Math.cos(a) * v, vy: Math.sin(a) * v - rnd(20, 90), rot: rnd(0, 6.28), vr: rnd(-6, 6), sz: rnd(6, 12), col: pCols[i % pCols.length], life: rnd(0.75, 1.5) });
          }
        };
        // Pre-seeded reality-glass crack shards clipped cleanly inside Tier 3 Judgment Cut sphere
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 6.283 + 0.2;
          shards.push({ a, r0: 36 + (i % 3) * 16, r1: 108 + (i % 2) * 10, w: 0.22 });
        }
        let lastKt = performance.now();
        const dropKatana = E.trailLayer((g) => {
          const now = performance.now(), dt = Math.min(0.05, (now - lastKt) / 1000); lastKt = now;
          const v = vp(K), tv = vp(tdoc());

          // Atmospheric Samurai Moon / Crimson Eclipse / Cracked Dimension Sphere behind the loser's card
          if (K.moon > 0.02) {
            const sr = (tier === 3 ? 132 : tier === 2 ? 124 : 112) * (0.55 + 0.45 * K.moon);
            g.save(); g.globalAlpha = K.moon * 0.94;
            const sg = g.createRadialGradient(tv.x, tv.y, sr * 0.1, tv.x, tv.y, sr);
            if (tier === 3) {
              sg.addColorStop(0, 'rgba(18,5,48,.88)'); sg.addColorStop(0.7, 'rgba(92,30,190,.42)'); sg.addColorStop(1, 'rgba(120,248,255,0)');
            } else if (tier === 2) {
              sg.addColorStop(0, 'rgba(46,6,12,.84)'); sg.addColorStop(0.68, 'rgba(185,24,36,.38)'); sg.addColorStop(1, 'rgba(255,140,40,0)');
            } else {
              sg.addColorStop(0, 'rgba(34,12,28,.76)'); sg.addColorStop(0.68, 'rgba(215,90,140,.28)'); sg.addColorStop(1, 'rgba(255,190,220,0)');
            }
            g.fillStyle = sg; g.beginPath(); g.arc(tv.x, tv.y, sr, 0, 6.283); g.fill();
            // Crisp calligraphic brush circle rim
            g.save(); g.globalCompositeOperation = 'lighter';
            g.strokeStyle = tier === 3 ? 'rgba(148,248,255,.92)' : tier === 2 ? 'rgba(255,195,95,.88)' : 'rgba(255,185,215,.85)';
            g.lineWidth = tier === 3 ? 2.6 : 2.2;
            g.beginPath(); g.arc(tv.x, tv.y, sr * 0.92, 0.25, 6.0); g.stroke();
            // Tier 3 faceted cracked-mirror reality panes clipped strictly inside the Judgment Sphere!
            if (tier === 3) {
              g.save(); g.beginPath(); g.arc(tv.x, tv.y, sr * 0.91, 0, 6.283); g.clip();
              for (const sh of shards) {
                g.fillStyle = 'rgba(190,145,255,.16)';
                g.strokeStyle = 'rgba(148,248,255,.68)'; g.lineWidth = 1.25;
                g.beginPath();
                g.moveTo(tv.x + Math.cos(sh.a) * sh.r0, tv.y + Math.sin(sh.a) * sh.r0);
                g.lineTo(tv.x + Math.cos(sh.a - sh.w) * sh.r1, tv.y + Math.sin(sh.a - sh.w) * sh.r1);
                g.lineTo(tv.x + Math.cos(sh.a + sh.w * 0.7) * sh.r1 * 0.94, tv.y + Math.sin(sh.a + sh.w * 0.7) * sh.r1 * 0.94);
                g.closePath(); g.fill(); g.stroke();
              }
              g.restore();
            }
            g.restore(); g.restore();
          }

          // Glowing Calligraphic Brush Kanji ('斬' / '滅' / '絶') behind the slash arcs!
          if (K.kanji > 0.02) {
            g.save(); g.globalAlpha = K.kanji * 0.82; g.translate(tv.x, tv.y - 6);
            g.font = '900 84px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillStyle = tier === 3 ? '#d8b4fe' : tier === 2 ? '#ffd260' : '#ffb8d6';
            g.shadowColor = tier === 3 ? '#9333ea' : tier === 2 ? '#ef4444' : '#ff5c93'; g.shadowBlur = 24;
            g.fillText(tier === 3 ? '絶' : tier === 2 ? '滅' : '斬', 0, 0);
            g.restore();
          }

          // Demon Slayer / Vergil Sweeping Tapered Curved Crescent Slash Waves!
          if (K.arcs > 0.02) {
            const p = Math.min(1, K.arcs);
            if (tier === 1) {
              paintKatanaArc(g, tv.x - 6, tv.y + 8, 108, -2.55, -2.55 + 3.25 * p, 28, 1, now);
              paintKatanaArc(g, tv.x + 8, tv.y - 10, 82, 0.45, 0.45 + 2.35 * p, 16, 1, now);
            } else if (tier === 2) {
              paintKatanaArc(g, tv.x - 10, tv.y + 6, 118, -2.65, -2.65 + 3.45 * p, 34, 2, now);
              paintKatanaArc(g, tv.x + 12, tv.y - 6, 102, 0.42, 0.42 + 3.35 * p, 30, 2, now);
              paintKatanaArc(g, tv.x, tv.y, 76, -1.2, -1.2 + 2.6 * p, 18, 2, now);
            } else {
              paintKatanaArc(g, tv.x - 8, tv.y + 6, 126, -2.7, -2.7 + 3.6 * p, 34, 3, now);
              paintKatanaArc(g, tv.x + 10, tv.y - 8, 112, 0.35, 0.35 + 3.55 * p, 30, 3, now);
              paintKatanaArc(g, tv.x - 4, tv.y - 4, 90, -1.1, -1.1 + 3.1 * p, 22, 3, now);
              paintKatanaArc(g, tv.x + 6, tv.y + 10, 74, 1.9, 1.9 + 2.8 * p, 18, 3, now);
            }
          }

          // Drifting sakura petals / fiery maple sparks / prism shards
          for (let i = petals.length - 1; i >= 0; i--) {
            const p = petals[i]; p.life -= dt; if (p.life <= 0) { petals.splice(i, 1); continue; }
            p.vx *= 0.96; p.vy = p.vy * 0.96 + 65 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
            g.save(); g.globalAlpha = Math.min(1, p.life * 2); g.translate(p.x, p.y); g.rotate(p.rot);
            g.fillStyle = p.col; g.beginPath(); g.moveTo(p.sz, 0); g.quadraticCurveTo(0, -p.sz * 0.55, -p.sz * 0.7, 0); g.quadraticCurveTo(0, p.sz * 0.55, p.sz, 0); g.closePath(); g.fill();
            g.restore();
          }

          if (K.a > 0.01) {
            g.save(); g.globalAlpha = K.a;
            g.save(); sqs(g, K, v.x, v.y, 0.5); paintKatana(g, v.x, v.y, K.s, K.ang, K.draw, tier, now); g.restore();
            g.restore();
          }
        });

        // Beat 1: Unsheathe gleaming curved katana cleanly out of the card seal as the Samurai Moon opens!
        spawnPetals(F0.x, F0.y, 18 + tier * 6, 220);
        SND.play('chime');
        await tween(420, (k) => {
          const e = ease(k);
          K.draw = e; K.s = (0.52 + 0.54 * e) * (1 + (tier - 1) * 0.08);
          K.moon = Math.min(1, k * 1.45);
          K.kanji = Math.min(1, k * 1.6);
          if (k > 0.4 && cardSeals.length) for (const s of cardSeals) s.open = Math.max(0, 1 - (k - 0.4) / 0.45);
        });
        closeCardSeals(120);
        // Beat 2: Blinding diagonal Iaijutsu flash-sweep across the target carving curved Demon Slayer crescent waves!
        const endX = goal.x + 28, endY = goal.y - 14;
        SND.play('whistle');
        const sx0 = K.x, sy0 = K.y;
        await tween(340, (k) => {
          const e = ease(k);
          K.x = sx0 + (endX - sx0) * e; K.y = sy0 + (endY - sy0) * e;
          K.ang = -0.58 + 0.14 * e;
          K.arcs = Math.min(1, Math.max(0, (k - 0.15) / 0.72));
          K.moon = 1; K.kanji = 1;
          follow(K.y, 0.3);
          const v = vp(K); E.speed(v.x, v.y, endX - sx0, endY - sy0, 5 + tier * 2);
        });
        const T = vp(tdoc());
        const sCol = tier === 3 ? [195, 130, 255] : tier === 2 ? [255, 110, 75] : [255, 165, 205];
        spawnPetals(T.x, T.y, 28 + tier * 10, 320);
        // Beat 3: Dramatic anime blade sheathe (*click!*) -> delayed dimensional shatter!
        await tween(260, (k) => { K.draw = 1 - k * 0.85; K.ang = -0.44 + k * 0.12; });
        SND.play('chime'); E.ring(vp(K).x, vp(K).y, 92, [255, 255, 255], 260, 4);
        await wait(140);
        K.arcs = 0; K.moon = 0; K.kanji = 0;
        E.freeze(tier === 3 ? 120 : 95); SND.play('impact'); SND.play('tear'); if (tier === 3) SND.play('boom');
        for (let ci = 0; ci < (tier === 3 ? 5 : tier === 2 ? 3 : 2); ci++) {
          E.slash(T.x, T.y, -0.65 + ci * 0.65, 340 + tier * 35, { ms: 440, w: 13 + tier * 2, col: ci % 2 && tier === 3 ? [130, 245, 255] : sCol });
        }
        flash(tier === 3 ? '#e4d0ff' : tier === 2 ? '#ffd2cc' : '#ffe6f0', tier === 3 ? 0.44 : 0.32, 300);
        E.ring(T.x, T.y, 270 + tier * 50, sCol, 520, 8 + tier);
        E.burst(T.x, T.y, 26 + tier * 12, { spd: [140, 520], life: [360, 820], s: [4, 10], col: [255, 255, 255], col1: sCol, g: 60 });
        if (tier === 3) E.explosion(T.x, T.y, 1.48, [[210, 145, 255], [95, 35, 225], [140, 245, 255]]);
        shake(16 + (tier - 1) * 5, 520); punch(T.x, T.y, 1.07 + (tier - 1) * 0.025);
        popT(T.x, T.y, pen, tier === 3 ? '#d8b4ff' : tier === 2 ? '#ff8b78' : '#ffb8d2'); hurt(tTile); release(tgt.id);
        tween(380, (k) => { K.a = 1 - k; }).then(() => setTimeout(dropKatana, 800));
        from = tdoc(); await wait(ti < shown.length - 1 ? 520 : 820);
      } else if (style === 'kitsune') {
        // Tier 1: Spirit Kitsune (3 lush S-curved tails + Shinto Spirit Ring + cel-shaded cyan foxfire).
        // Tier 2: Crimson Nine-Tails (6 blazing tails + Vermilion Torii Gate + shide talismans + fiery foxfire).
        // Tier 3: Celestial Inari Sovereign (9 radiant celestial tails + Grand Torii Sanctuary + hagoromo silk scarf!).
        const goal = tdoc(), dist = Math.hypot(goal.x - from.x, goal.y - from.y);
        // Centerpiece perch directly over the loser's card with full room on the left for all 9 lush flowing tails!
        const perch = {
          x: Math.min(W - 108, Math.max(176, goal.x + 24)),
          y: Math.max(window.scrollY + 206, goal.y + 4),
        };
        const FX = { x: from.x, y: from.y, s: 0.28, rot: 0.12, stride: 0, a: 1, torii: 0 };
        const nWisps = tier === 3 ? 8 : tier === 2 ? 6 : 4;
        const wisps = Array.from({ length: nWisps }, (_, i) => ({
          ang: (i / nWisps) * 6.283 - 0.5, r: 96 + (i % 2) * 20, x: from.x, y: from.y,
          launched: false, hit: false, sx: 0, sy: 0, bend: (i % 2 ? 1 : -1) * rnd(52, 108),
        }));
        const wCol0 = tier === 3 ? [150, 248, 255] : tier === 2 ? [255, 215, 100] : [135, 232, 255];
        const wCol1 = tier === 3 ? [175, 95, 255] : tier === 2 ? [255, 50, 25] : [65, 145, 255];
        const dropFox = E.trailLayer((g) => {
          const now = performance.now(), tv = vp(tdoc());
          // Architectural Shinto Torii Sanctuary & Spirit Ring framed prominently above & behind the Kitsune
          if (FX.torii > 0.02) {
            paintToriiGate(g, tv.x, Math.max(152, tv.y - 44), tier === 3 ? 1.14 : tier === 2 ? 1.04 : 0.94, FX.torii, tier, now);
          }
          // Heroic Centerpiece Celestial Kitsune
          if (FX.a > 0.01) {
            const v = vp(FX);
            g.save(); g.globalAlpha = FX.a;
            g.save(); sqs(g, FX, v.x, v.y); paintKitsune(g, v.x, v.y, FX.s, FX.rot, FX.stride, tier, now); g.restore();
            g.restore();
          }
          // Cel-Shaded Kitsunebi Spirit-Flames orbiting & arcing onto the loser!
          for (const w of wisps) {
            if (w.hit) continue;
            const wp = vp(w);
            paintFoxfire(g, wp.x, wp.y, 12 + tier * 1.5, tier, now, w.ang);
          }
        });
        // Beat 1: Kitsune leaps gracefully out of the card portal to its heroic shrine perch
        const kBoost = tier === 3 ? 1.12 : tier === 2 ? 1.06 : 1.02;
        await tween(Math.round(Math.min(860, Math.max(660, dist * 0.78))), (k) => {
          const e = ease(k);
          FX.x = from.x + (perch.x - from.x) * e;
          FX.y = from.y + (perch.y - from.y) * e - Math.sin(Math.PI * e) * 52;
          FX.s = (0.28 + 0.74 * Math.min(1, k * 2.5)) * kBoost;
          FX.stride += 0.3;
          FX.rot = 0.14;
          FX.torii = Math.min(1, Math.max(0, (k - 0.14) / 0.62));
          if (k > 0.35 && cardSeals.length) for (const s of cardSeals) s.open = Math.max(0, 1 - (k - 0.35) / 0.35);
          follow(FX.y, 0.2);
          for (const w of wisps) {
            w.ang += 0.075;
            w.x = FX.x - 16 + Math.cos(w.ang) * w.r * Math.min(1, k * 1.9);
            w.y = FX.y + Math.sin(w.ang) * w.r * 0.68 * Math.min(1, k * 1.9);
          }
          const fv = vp(FX);
          if (Math.random() < 0.72) E.emit({ x: fv.x + rnd(-28, 28), y: fv.y + rnd(-18, 18), vx: rnd(-40, 40), vy: rnd(-90, -20), life: 360, s: rnd(4, 9), s1: 0, col: wCol0, col1: wCol1, drag: 0.95 });
        });
        closeCardSeals(140);
        // Beat 2: Foxfire wisps swoop along curved arcs and detonate on the loser!
        SND.play('swoop');
        wisps.forEach((w) => { w.sx = w.x; w.sy = w.y; });
        await tween(620, (k) => {
          FX.stride += 0.16; FX.y = perch.y + Math.sin(k * Math.PI * 2) * 7;
          const gdoc = tdoc();
          wisps.forEach((w, idx) => {
            const delay = (idx / wisps.length) * 0.42;
            const wk = Math.max(0, Math.min(1, (k - delay) / 0.54));
            if (wk <= 0) { w.ang += 0.1; w.x = FX.x - 16 + Math.cos(w.ang) * w.r; w.y = FX.y + Math.sin(w.ang) * w.r * 0.68; w.sx = w.x; w.sy = w.y; return; }
            const e = wk * wk * (3 - 2 * wk), u = 1 - e;
            const mx = (w.sx + gdoc.x) * 0.5 + w.bend, my = (w.sy + gdoc.y) * 0.5 - 42;
            w.x = u * u * w.sx + 2 * u * e * mx + e * e * gdoc.x;
            w.y = u * u * w.sy + 2 * u * e * my + e * e * gdoc.y;
            const wp = vp(w);
            if (Math.random() < 0.75) E.emit({ x: wp.x, y: wp.y, vx: rnd(-30, 30), vy: rnd(-30, 30), life: 260, s: rnd(5, 10), s1: 0, col: wCol0, col1: wCol1, drag: 0.94 });
            if (wk >= 1 && !w.hit) {
              w.hit = true; SND.play('pop');
              E.burst(wp.x, wp.y, 10 + tier * 2, { spd: [80, 320], life: [260, 560], s: [4, 10], col: [255, 255, 255], col1: wCol1, g: 40 });
              E.ring(wp.x, wp.y, 95 + tier * 18, wCol0, 340, 4); hurt(tTile);
            }
          });
        });
        const T = vp(tdoc());
        E.freeze(tier === 3 ? 115 : 85); SND.play('impact'); SND.play('boom');
        const kPal = tier === 3 ? [[160, 245, 255], [135, 65, 255], [255, 232, 130]] : tier === 2 ? [[255, 210, 95], [225, 30, 20], [255, 175, 70]] : [[140, 235, 255], [235, 70, 55], [210, 245, 255]];
        E.explosion(T.x, T.y, 1.42 + (tier - 1) * 0.4, kPal);
        E.ring(T.x, T.y, 280 + tier * 55, wCol0, 540, 8 + tier);
        flash(tier === 3 ? '#e8d8ff' : tier === 2 ? '#ffd2a8' : '#d6f5ff', tier === 3 ? 0.42 : 0.32, 320);
        shake(16 + (tier - 1) * 5, 540); punch(T.x, T.y, 1.07 + (tier - 1) * 0.025);
        popT(T.x, T.y, pen, tier === 3 ? '#c8f8ff' : tier === 2 ? '#ffb84d' : '#9eeeff'); scorch(tTile, tier === 3 ? 'rgba(30,10,65,.85)' : 'rgba(45,12,10,.85)'); release(tgt.id);
        tween(460, (k) => { FX.a = 1 - k; FX.torii = 1 - k; FX.y -= 3.5; }).then(dropFox);
        from = tdoc(); await wait(ti < shown.length - 1 ? 520 : 840);
      } else if (style === 'wolf') {
        // Tier 1: Frostfang Direwolf vaulting before a luminous Frost Crescent Moon.
        // Tier 2: Bloodmoon Alpha + spectral crimson pack-wolves before a cloud-streaked Bloodmoon.
        // Tier 3: Eclipse Fenrir shattering 3D forged celestial chains before a Diamond-Ring Total Solar Eclipse!
        const goal = tdoc();
        const apex = {
          x: Math.min(W - 118, Math.max(150, goal.x + 12)),
          y: Math.max(window.scrollY + 188, goal.y - 36),
        };
        const WF = { x: from.x, y: from.y, s: 0.28, rot: 0.22, stride: 0, bite: 0, a: 1, moon: 0 };
        const wBoost = tier === 3 ? 1.18 : tier === 2 ? 1.12 : 1.04;
        const dropWolf = E.trailLayer((g) => {
          const now = performance.now(), tv = vp(tdoc());
          // Atmospheric Moon / Bloodmoon / Total Solar Eclipse framed cleanly below the top banner!
          if (WF.moon > 0.02) {
            paintAnimeMoon(g, tv.x, Math.max(152, tv.y - 54), tier === 3 ? 74 : tier === 2 ? 68 : 58, WF.moon, tier, now);
          }
          if (WF.a > 0.01) {
            const v = vp(WF);
            // Tier 2/3 spectral flanking pack-wolves in a crisp V-formation behind the Alpha!
            if (tier >= 2) {
              for (const [ox, oy] of [[-78, -22], [68, 22]]) {
                g.save(); g.globalAlpha = WF.a * 0.42;
                paintWolf(g, v.x + ox, v.y + oy, WF.s * 0.66, WF.rot, WF.stride + ox, WF.bite, tier, now);
                g.restore();
              }
            }
            g.save(); g.globalAlpha = WF.a;
            g.save(); sqs(g, WF, v.x, v.y); paintWolf(g, v.x, v.y, WF.s, WF.rot, WF.stride, WF.bite, tier, now); g.restore();
            g.restore();
          }
        });
        // Beat 1: Vault out of the card seal high up in front of the rising Moon / Bloodmoon / Eclipse!
        SND.play('roar');
        await tween(580, (k) => {
          const e = ease(k);
          WF.x = from.x + (apex.x - from.x) * e;
          WF.y = from.y + (apex.y - from.y) * e - Math.sin(Math.PI * e) * 38;
          WF.s = (0.28 + 0.78 * Math.min(1, k * 2.4)) * wBoost;
          WF.moon = Math.min(1, k * 1.55);
          WF.stride += 0.36; WF.bite = Math.min(1, k * 1.4);
          WF.rot = 0.24;
          if (k > 0.35 && cardSeals.length) for (const s of cardSeals) s.open = Math.max(0, 1 - (k - 0.35) / 0.35);
          follow(WF.y, 0.22);
        });
        closeCardSeals(140);
        // Beat 2: Predatory downward lunge straight into the loser's card!
        SND.play('swoop');
        const lx0 = WF.x, ly0 = WF.y;
        await tween(310, (k) => {
          const e = k * k;
          WF.x = lx0 + (goal.x - lx0) * e; WF.y = ly0 + (goal.y - ly0) * e;
          WF.s = (1.06 + 0.16 * e) * wBoost; WF.bite = 1; WF.stride += 0.46;
          const v = vp(WF); E.speed(v.x, v.y, goal.x - lx0, goal.y - ly0, 4 + tier * 2);
        });
        const T = vp(tdoc());
        const cCol = tier === 3 ? [130, 248, 255] : tier === 2 ? [255, 110, 75] : [185, 232, 255];
        E.freeze(tier === 3 ? 120 : 90); SND.play('impact'); SND.play('tear');
        const claws = tier === 3 ? [-42, -21, 0, 21, 42] : tier === 2 ? [-34, -12, 12, 34] : [-26, 0, 26];
        claws.forEach((off, ci) => setTimeout(() => {
          E.slash(T.x + off * 0.7, T.y + off, -0.78, 330 + tier * 35, { ms: 460, w: 14 + tier * 2, col: ci % 2 && tier === 3 ? [195, 130, 255] : cCol });
          E.burst(T.x + off, T.y + off, 9 + tier * 2, { spd: [120, 420], life: [300, 620], s: [4, 9], col: [255, 255, 255], col1: cCol, g: 70 });
        }, skipped() ? 0 : ci * 45));
        if (tier === 3) {
          E.explosion(T.x, T.y, 1.5, [[145, 245, 255], [115, 50, 235], [255, 225, 125]]);
          for (let i = 0; i < 4; i++) E.bolt(T.x, T.y, T.x + rnd(-170, 170), T.y + rnd(-130, 130), { w: 4.5, ms: 260, branches: 2, col: [140, 248, 255] });
        }
        flash(tier === 3 ? '#d8f6ff' : tier === 2 ? '#ffccc4' : '#e0f2ff', tier === 3 ? 0.42 : 0.3, 300);
        E.ring(T.x, T.y, 260 + tier * 50, cCol, 520, 8 + tier);
        shake(17 + (tier - 1) * 5, 540); punch(T.x, T.y, 1.07 + (tier - 1) * 0.025);
        popT(T.x, T.y, pen, tier === 3 ? '#8cfaff' : tier === 2 ? '#ff8b78' : '#bfe8ff'); hurt(tTile); release(tgt.id);
        await tween(440, (k) => { WF.a = 1 - k; WF.moon = 1 - k; WF.x += (goal.x >= from.x ? 1 : -1) * 5; WF.y -= 2; });
        dropWolf();
        from = tdoc(); await wait(ti < shown.length - 1 ? 500 : 780);
      } else if (style === 'cards') {
        // Tier 1: Ace of Fate (6 velvet-gold cards + Golden 4-Suit Ring + Winged Ace Hero Tarot).
        // Tier 2: Royal Flush Cyclone (8 crimson-gold twin-orbit cards + Ruby Tarot Ring + Royal Crown Hero Tarot).
        // Tier 3: Grand Sovereign Joker (10 astral cards + 8-Point Arcane Domain + Colossal Sovereign Joker Hero Tarot!).
        const goal = tdoc(), nCards = tier === 3 ? 10 : tier === 2 ? 8 : 6;
        const suits = ['♠', '♥', '♦', '♣'], ranks = ['A', 'K', 'Q', 'J', '10'];
        const maxR = Math.min(W * 0.36, 144);
        const deck = Array.from({ length: nCards }, (_, i) => {
          const outer = tier === 1 || i % 2 === 0;
          return {
            x: from.x, y: from.y, rot: 0, spin: i * 0.65,
            suit: suits[i % 4], rank: tier === 3 && i % 5 === 0 ? '★' : ranks[i % ranks.length],
            ang: (i / nCards) * 6.283 - Math.PI * 0.5,
            rr: outer ? maxR : maxR * 0.66,
            dir: outer ? 1 : -1,
            trail: [], hit: false,
          };
        });
        const CSt = { ring: 0, hero: 0, heroY: -36, slam: 0, a: 1 };
        const ringCol = tier === 3 ? '195,130,255' : tier === 2 ? '255,105,65' : '255,215,105';
        const rimHex = tier === 3 ? '#c084ff' : tier === 2 ? '#ff7043' : '#ffd86b';
        const accHex = tier === 3 ? '#94f8ff' : tier === 2 ? '#ffe078' : '#7cc4ff';
        const dropCards = E.trailLayer((g) => {
          if (CSt.a <= 0.01) return;
          const now = performance.now(), tv = vp(tdoc());
          g.save(); g.globalAlpha = CSt.a;

          // Structured Geometric 4-Suit Tarot Magic Ring locked around the loser's card
          if (CSt.ring > 0.02) {
            const rr = maxR * (0.45 + 0.55 * CSt.ring);
            g.save(); g.translate(tv.x, tv.y); g.globalAlpha *= Math.min(1, CSt.ring * 1.4);
            // Deep velvet vignette behind the ring so cards & runes pop cleanly
            const dg = g.createRadialGradient(0, 0, rr * 0.12, 0, 0, rr * 1.18);
            dg.addColorStop(0, tier === 3 ? 'rgba(22,6,52,.72)' : tier === 2 ? 'rgba(54,8,16,.66)' : 'rgba(10,18,44,.62)');
            dg.addColorStop(0.72, `rgba(${ringCol},.16)`);
            dg.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = dg; g.beginPath(); g.arc(0, 0, rr * 1.18, 0, 6.283); g.fill();

            g.save(); g.globalCompositeOperation = 'lighter';
            g.rotate(now * 0.0012);
            g.strokeStyle = rimHex; g.lineWidth = 2.2;
            g.beginPath(); g.arc(0, 0, rr, 0, 6.283); g.stroke();
            g.strokeStyle = accHex; g.lineWidth = 1.3; g.setLineDash([10, 7]);
            g.beginPath(); g.arc(0, 0, rr * 0.84, 0, 6.283); g.stroke();
            g.setLineDash([]);
            // Geometric 4-point (or 8-point for T3) arcane tarot star
            const pts = tier === 3 ? 8 : 4;
            g.strokeStyle = `rgba(${ringCol},.65)`; g.lineWidth = 1.5;
            g.beginPath();
            for (let i = 0; i <= pts; i++) {
              const a = (i / pts) * 6.283;
              const px = Math.cos(a) * rr * 0.84, py = Math.sin(a) * rr * 0.84;
              i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
            }
            g.stroke();
            if (tier >= 2) {
              g.rotate(Math.PI / pts);
              g.strokeStyle = 'rgba(255,240,180,.55)'; g.lineWidth = 1.2;
              g.beginPath();
              for (let i = 0; i <= pts; i++) {
                const a = (i / pts) * 6.283;
                const px = Math.cos(a) * rr * 0.84, py = Math.sin(a) * rr * 0.84;
                i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
              }
              g.stroke();
            }
            // Compass 4-suit glowing vector sigils around the outer circle
            for (let i = 0; i < 4; i++) {
              const a = (i / 4) * 6.283;
              const sx = Math.cos(a) * rr * 0.92, sy = Math.sin(a) * rr * 0.92;
              paintSuitGlyph(g, suits[i], sx, sy, 9.5, i % 2 ? '#ff6478' : '#fff4c4');
            }
            g.restore(); g.restore();
          }

          // Smooth glowing curved light-ribbon trails behind every orbiting tarot card
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
          for (const c of deck) {
            if (c.hit || c.trail.length < 2) continue;
            for (let j = 1; j < c.trail.length; j++) {
              const p0 = vp(c.trail[j - 1]), p1 = vp(c.trail[j]);
              const frac = j / c.trail.length;
              g.strokeStyle = `rgba(${ringCol},${(frac * 0.65).toFixed(3)})`;
              g.lineWidth = 2 + frac * (tier === 3 ? 6.5 : 5);
              g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
            }
          }
          g.restore();

          // Orbiting velvet-gold anime tarot cards
          for (const c of deck) {
            if (c.hit) continue;
            const p = vp(c);
            paintHoloCard(g, p.x, p.y, 34 + tier * 2, 48 + tier * 3, c.rot, c.spin, c.suit, c.rank, tier);
          }

          // Centerpiece Illustrated Anime Hero Tarot Card (Winged Ace / Royal Crown / Grand Sovereign Joker!)
          if (CSt.hero > 0.02) {
            const hy = Math.max(106, tv.y + CSt.heroY);
            const hs = (0.55 + 0.45 * ease(CSt.hero)) * (tier === 3 ? 1.06 : tier === 2 ? 0.96 : 0.88) * (1 + CSt.slam * 0.16);
            const hrot = Math.sin(now * 0.005) * 0.05 * (1 - CSt.slam);
            g.save(); g.globalAlpha *= Math.min(1, CSt.hero * 1.35);
            paintHeroTarot(g, tv.x, hy, hs, hrot, tier, now);
            g.restore();
          }
          g.restore();
        });

        // Beat 1: Cards sweep out in glowing ribbon arcs into the 4-Suit Tarot Ring + Hero Tarot materializes overhead!
        SND.play('swoop');
        await tween(760, (k) => {
          const gdoc = tdoc();
          if (k > 0.35 && cardSeals.length) for (const s of cardSeals) s.open = Math.max(0, 1 - (k - 0.35) / 0.38);
          CSt.ring = Math.min(1, k * 1.9);
          CSt.hero = Math.min(1, Math.max(0, (k - 0.24) / 0.56));
          CSt.heroY = -44 + Math.sin(k * Math.PI) * -6;
          deck.forEach((c, idx) => {
            const dk = Math.max(0, Math.min(1, (k - (idx / nCards) * 0.28) / 0.68));
            const e = ease(dk);
            const a2 = c.ang + k * 4.2 * c.dir;
            const ox = gdoc.x + Math.cos(a2) * c.rr, oy = gdoc.y + Math.sin(a2) * c.rr * 0.86;
            c.x = from.x + (ox - from.x) * e; c.y = from.y + (oy - from.y) * e;
            c.rot = a2 + Math.PI * 0.5; c.spin = Math.sin(k * 7 + idx) * 0.55;
            c.trail.push({ x: c.x, y: c.y });
            if (c.trail.length > 8) c.trail.shift();
          });
          follow(gdoc.y, 0.2);
        });
        closeCardSeals(120);
        // Beat 2: Cards snap inward like razor knives as the Hero Tarot slams down onto the loser's card!
        SND.play('whistle');
        const snapPos = deck.map((c) => ({ x: c.x, y: c.y }));
        await tween(300, (k) => {
          const e = k * k, gdoc = tdoc();
          CSt.slam = e; CSt.heroY = -44 * (1 - e);
          deck.forEach((c, idx) => {
            c.x = snapPos[idx].x + (gdoc.x - snapPos[idx].x) * e;
            c.y = snapPos[idx].y + (gdoc.y - snapPos[idx].y) * e;
            c.rot = Math.atan2(gdoc.y - snapPos[idx].y, gdoc.x - snapPos[idx].x) + Math.PI * 0.5;
            c.spin = 0;
            c.trail.push({ x: c.x, y: c.y });
            if (c.trail.length > 7) c.trail.shift();
          });
        });
        const T = vp(tdoc());
        const mCol = tier === 3 ? [205, 145, 255] : tier === 2 ? [255, 185, 70] : [255, 220, 110];
        E.freeze(tier === 3 ? 115 : 85); SND.play('impact'); SND.play('boom');
        for (let i = 0; i < (tier === 3 ? 6 : tier === 2 ? 4 : 2); i++) {
          E.slash(T.x, T.y, (i / (tier === 3 ? 3 : 2)) * Math.PI - 0.52, 340 + tier * 35, { ms: 440, w: 12 + tier * 2, col: i % 2 && tier === 3 ? [148, 248, 255] : mCol });
        }
        E.explosion(T.x, T.y, 1.32 + (tier - 1) * 0.38, tier === 3 ? [[215, 150, 255], [100, 35, 225], [255, 230, 130]] : [[255, 215, 105], [220, 35, 50], [255, 240, 175]]);
        E.ring(T.x, T.y, 280 + tier * 55, mCol, 520, 8 + tier);
        flash(tier === 3 ? '#ecd6ff' : '#ffe8b8', tier === 3 ? 0.42 : 0.3, 300);
        shake(16 + (tier - 1) * 5, 520); punch(T.x, T.y, 1.07 + (tier - 1) * 0.025);
        popT(T.x, T.y, pen, tier === 3 ? '#e2c4ff' : '#ffd260'); hurt(tTile); release(tgt.id);
        await tween(360, (k) => { CSt.a = 1 - k; CSt.ring = 1 - k; });
        dropCards();
        from = tdoc(); await wait(ti < shown.length - 1 ? 500 : 780);
      } else if (style === 'kraken') {
        // Tier 1: Abyssal Kraken Boss + 4 thick teal tentacles erupting from churning sea foam.
        // Tier 2: Coral Empress Kraken + crown spikes + 6 bioluminescent crimson-gold tentacles.
        // Tier 3: Eldritch Leviathan Kraken + Glowing 3rd Forehead Eye + 8 void-cyan tentacles!
        if (ti === 0) { await panAttackCamera(tdoc().y, H, tween); scrollNow = window.scrollY; }
        const KR = { rise: 0, reach: 0, squeeze: 0, a: 1 };
        const bossS = tier === 3 ? 1.08 : tier === 2 ? 1.0 : 0.94;
        const spreadX = Math.min(W * 0.43, 168);
        // Asymmetric, organic Bezier tentacle descriptors rooted cleanly inside the Kraken's crashing wave collar!
        const backSpec = tier === 3
          ? [
            { side: -1, rx: -32, ry: 12, c1x: -0.92, c1y: -58, c2x: -1.04, c2y: -145, tx: -0.58, ty: -124, w: 18, ph: 0.4 },
            { side: 1, rx: 32, ry: 12, c1x: 0.96, c1y: -64, c2x: 1.02, c2y: -152, tx: 0.54, ty: -128, w: 18, ph: 2.1 },
            { side: -1, rx: -46, ry: 15, c1x: -1.06, c1y: -16, c2x: -0.98, c2y: -94, tx: -0.66, ty: -70, w: 15, ph: 3.6 },
            { side: 1, rx: 46, ry: 15, c1x: 1.06, c1y: -22, c2x: 0.96, c2y: -100, tx: 0.68, ty: -74, w: 15, ph: 5.0 },
          ]
          : [
            { side: -1, rx: -34, ry: 12, c1x: -0.88, c1y: -52, c2x: -0.98, c2y: -136, tx: -0.54, ty: -114, w: 16 + tier, ph: 0.6 },
            { side: 1, rx: 34, ry: 12, c1x: 0.92, c1y: -60, c2x: 0.96, c2y: -142, tx: 0.50, ty: -118, w: 16 + tier, ph: 2.4 },
          ];
        const frontSpec = tier === 1
          ? [
            { side: -1, rx: -38, ry: 16, c1x: -0.95, c1y: 20, c2x: -0.84, c2y: 88, tx: -0.14, ty: 42, w: 18, ph: 1.2 },
            { side: 1, rx: 38, ry: 16, c1x: 0.98, c1y: 26, c2x: 0.80, c2y: 94, tx: 0.16, ty: 48, w: 18, ph: 4.1 },
          ]
          : [
            { side: -1, rx: -40, ry: 16, c1x: -1.0, c1y: 16, c2x: -0.88, c2y: 84, tx: -0.14, ty: 38, w: 18 + (tier === 3 ? 2 : 0), ph: 1.0 },
            { side: 1, rx: 40, ry: 16, c1x: 1.02, c1y: 22, c2x: 0.84, c2y: 90, tx: 0.16, ty: 44, w: 18 + (tier === 3 ? 2 : 0), ph: 3.7 },
            { side: -1, rx: -18, ry: 18, c1x: -0.78, c1y: 66, c2x: -0.46, c2y: 118, tx: 0.10, ty: 72, w: 15 + (tier === 3 ? 1 : 0), ph: 2.3 },
            { side: 1, rx: 18, ry: 18, c1x: 0.78, c1y: 62, c2x: 0.44, c2y: 114, tx: -0.08, ty: 66, w: 15 + (tier === 3 ? 1 : 0), ph: 5.2 },
          ];
        const buildTentaclePts = (arm, bx, by, tv, now) => {
          const sq = KR.squeeze;
          const p0x = bx + arm.rx * bossS, p0y = by + arm.ry * bossS;
          const p1x = bx + arm.c1x * spreadX * (1 - sq * 0.14), p1y = by + arm.c1y;
          const p2x = bx + arm.c2x * spreadX * (1 - sq * 0.22), p2y = by + arm.c2y + sq * 18;
          // Tips sweep dramatically inward over the loser's card as the Kraken crushes!
          const p3x = (bx + arm.tx * spreadX) * (1 - sq * 0.72) + tv.x * (sq * 0.72);
          const p3y = (by + arm.ty) * (1 - sq * 0.72) + (tv.y + 8) * (sq * 0.72);
          const pts = [], segs = 16;
          for (let j = 0; j <= segs; j++) {
            const u = (j / segs) * KR.reach;
            const mu = 1 - u;
            const x = mu * mu * mu * p0x + 3 * mu * mu * u * p1x + 3 * mu * u * u * p2x + u * u * u * p3x;
            const y = mu * mu * mu * p0y + 3 * mu * mu * u * p1y + 3 * mu * u * u * p2y + u * u * u * p3y;
            const sway = Math.sin(now * 0.011 + u * 5.2 + arm.ph) * (9 * u * (1 - sq * 0.45));
            pts.push([x + sway, y + sway * 0.45]);
          }
          return pts;
        };
        const dropKraken = E.layer((g) => {
          if (KR.a <= 0.01) return;
          const now = performance.now(), tv = vp(tdoc());
          const bx = tv.x, by = Math.max(162, tv.y - 14);
          g.save(); g.globalAlpha = KR.a;

          // Dark abyssal oceanic storm pool beneath the Kraken boss
          if (KR.rise > 0.02) {
            const pr = (122 + tier * 16) * KR.rise;
            const wg = g.createRadialGradient(bx, by + 24, pr * 0.1, bx, by + 24, pr);
            wg.addColorStop(0, tier === 3 ? 'rgba(10,4,34,.92)' : tier === 2 ? 'rgba(38,4,16,.88)' : 'rgba(4,24,38,.88)');
            wg.addColorStop(0.62, tier === 3 ? 'rgba(56,22,130,.52)' : tier === 2 ? 'rgba(130,18,46,.46)' : 'rgba(12,86,98,.46)');
            wg.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = wg; g.beginPath(); g.ellipse(bx, by + 26, pr, pr * 0.56, 0, 0, 6.283); g.fill();
          }

          // Back layer: towering flanking tentacles emerging behind the Kraken boss
          if (KR.reach > 0.02) {
            for (const arm of backSpec) paintKrakenTentacle(g, buildTentaclePts(arm, bx, by, tv, now), arm.w, tier, now);
          }

          // Centerpiece: Fierce Armored Anime Leviathan Kraken Boss!
          if (KR.rise > 0.02) {
            paintKrakenBoss(g, bx, by, bossS, KR.rise, tier, now);
          }

          // Front crushing tentacles rooted inside the wave collar
          if (KR.reach > 0.02) {
            for (const arm of frontSpec) paintKrakenTentacle(g, buildTentaclePts(arm, bx, by, tv, now), arm.w, tier, now);
          }

          // Foreground organic crashing sea-foam collar hiding EVERY tentacle root seamlessly!
          if (KR.rise > 0.02) {
            paintKrakenWaves(g, bx, by, bossS, KR.rise, tier, now);
          }
          g.restore();
        });

        // Beat 1: Abyssal Kraken Boss rises from churning waves + muscular tentacles erupt & rear high!
        SND.play('splat');
        await tween(720, (k) => {
          KR.rise = Math.min(1, ease(Math.min(1, k * 1.55)));
          KR.reach = Math.min(1, ease(Math.max(0, (k - 0.14) / 0.76)));
          if (k > 0.42 && cardSeals.length) for (const s of cardSeals) s.open = Math.max(0, 1 - (k - 0.42) / 0.36);
          const tv = vp(tdoc());
          if (Math.random() < 0.72) {
            E.emit({ x: tv.x + rnd(-96, 96), y: tv.y + rnd(-20, 48), vx: rnd(-85, 85), vy: -rnd(75, 210), g: 420, life: 520, s: rnd(4, 9), s1: 1, col: tier === 3 ? [145, 250, 255] : tier === 2 ? [255, 225, 195] : [195, 252, 244], col1: [16, 76, 122], add: false });
          }
        });
        closeCardSeals(140);
        // Beat 2: All tentacles whip inward to CONSTRICT & CRUSH the loser's card in an ink-splash explosion!
        await tween(340, (k) => { KR.squeeze = ease(k); jitter(4.8 * k); });
        jitter(0);
        const T = vp(tdoc());
        const inkCol = tier === 3 ? [140, 255, 245] : tier === 2 ? [255, 130, 110] : [90, 230, 205];
        E.freeze(tier === 3 ? 115 : 90); SND.play('impact'); SND.play('splat'); if (tier === 3) SND.play('boom');
        E.burst(T.x, T.y, 38 + tier * 14, { spd: [120, 520], life: [480, 980], s: [6, 15], col: [22, 16, 46], col1: [8, 4, 20], g: 320, add: false });
        E.burst(T.x, T.y, 26 + tier * 10, { spd: [140, 480], life: [360, 760], s: [5, 12], col: [255, 255, 255], col1: inkCol, g: 120 });
        E.ring(T.x, T.y, 270 + tier * 55, inkCol, 540, 8 + tier);
        flash(tier === 3 ? '#c8fff8' : tier === 2 ? '#ffd2c4' : '#b8fff0', tier === 3 ? 0.38 : 0.28, 300);
        shake(18 + (tier - 1) * 5, 560); punch(T.x, T.y, 1.07 + (tier - 1) * 0.025);
        popT(T.x, T.y, pen, tier === 3 ? '#8cfaff' : tier === 2 ? '#ff9d82' : '#7ef2dc'); hurt(tTile); scorch(tTile, 'rgba(8,14,38,.9)'); release(tgt.id);
        await tween(440, (k) => { KR.reach = 1 - k; KR.rise = 1 - k; KR.a = 1 - k; });
        dropKraken();
        from = tdoc(); await wait(ti < shown.length - 1 ? 500 : 780);
      } else if (style === 'swords') {
        // Tier 1: Gate of Blades (5 tilted 3D golden ripples + sleek Valkyrie volley + Golden Wings Excalibur).
        // Tier 2: Seraphic Spear Rain (7 staggered crimson-gold gates + blazing seraph wings + Royal Greatsword).
        // Tier 3: Sovereign Excalibur (9 regal astral gates + colossal luminous Seraph Wings + Astral Excalibur Pillar!).
        const goal = tdoc(), nSw = tier === 3 ? 9 : tier === 2 ? 7 : 5;
        const arcRX = Math.min(W * 0.44, 174), arcRY = 104;
        const arcCY = Math.max(window.scrollY + 236, goal.y - 12);
        const gates = Array.from({ length: nSw }, (_, i) => {
          const u = nSw === 1 ? 0 : (i / (nSw - 1)) * 2 - 1;
          const a = -Math.PI * 0.5 + u * 1.18;
          // Stagger alternating gates into two graceful royal depth tiers so portals never clump into a bar!
          const depth = i % 2 === 0 ? 1.0 : 0.78;
          const gx = Math.min(W - 34, Math.max(34, goal.x + Math.cos(a) * arcRX * depth));
          const gy = Math.max(window.scrollY + 110, Math.min(goal.y - 46, arcCY + Math.sin(a) * arcRY * depth));
          return {
            gx, gy, sx: gx, sy: gy,
            tx: goal.x + u * 54 + rnd(-6, 6), ty: goal.y + Math.abs(u) * 14 - 8 + rnd(-8, 8),
            open: 0, prog: 0, hit: false, delay: Math.abs(u) * 0.34 + (i % 2) * 0.08,
          };
        });
        const exGateY = Math.max(window.scrollY + 136, goal.y - 148);
        const EX = { open: 0, wings: 0, y: exGateY - 10, a: 0, beam: 0 };
        const streakCol = tier === 3 ? '170,225,255' : tier === 2 ? '255,170,65' : '255,232,140';
        const dropSwords = E.trailLayer((g) => {
          const now = performance.now(), tv = vp(tdoc());
          const exGateVpY = vp({ x: goal.x, y: exGateY }).y;

          // Back: 3D tilted Fate-style liquid-gold sky gates + gleaming sword trails + sleek Valkyrie blades
          for (const s of gates) {
            const gp = vp({ x: s.gx, y: s.gy }), tgtP = vp({ x: s.tx, y: s.ty });
            const ang = Math.atan2(tgtP.y - gp.y, tgtP.x - gp.x);
            if (s.open > 0.02) paintSkyGate(g, gp.x, gp.y, 26 + tier * 3, now * 0.0045, s.open, tier, ang + Math.PI * 0.5);
            if (s.prog > 0.02) {
              const cur = vp({ x: s.sx, y: s.sy });
              // Crisp luminous slipstream streak from the gate to the sword
              if (s.prog > 0.26) {
                g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
                const sg = g.createLinearGradient(gp.x, gp.y, cur.x, cur.y);
                sg.addColorStop(0, 'rgba(255,255,255,0)');
                sg.addColorStop(0.7, `rgba(${streakCol},.55)`);
                sg.addColorStop(1, 'rgba(255,255,255,.92)');
                g.strokeStyle = sg; g.lineWidth = 3.2 + tier * 0.8;
                g.beginPath(); g.moveTo(gp.x, gp.y); g.lineTo(cur.x, cur.y); g.stroke();
                g.restore();
              }
              paintValkyrieSword(g, cur.x, cur.y, 92 + tier * 10, 6.2 + tier * 0.65, ang, tier, now);
            }
          }

          // Centerpiece Finisher: Colossal Horizontal Overhead Sky Gate + Cel-Shaded Seraph Wings + Holy Pillar + Sovereign Excalibur!
          if (EX.open > 0.02) paintSkyGate(g, tv.x, exGateVpY, 64 + tier * 12, -now * 0.004, EX.open, tier, 0);
          if (EX.beam > 0.02) {
            g.save(); g.globalCompositeOperation = 'lighter';
            const bw = (38 + tier * 15) * EX.beam;
            const bg = g.createLinearGradient(tv.x - bw, 0, tv.x + bw, 0);
            bg.addColorStop(0, 'rgba(255,255,255,0)');
            bg.addColorStop(0.32, tier === 3 ? 'rgba(175,120,255,.72)' : tier === 2 ? 'rgba(255,140,45,.72)' : 'rgba(255,220,110,.68)');
            bg.addColorStop(0.5, 'rgba(255,255,255,.96)');
            bg.addColorStop(0.68, tier === 3 ? 'rgba(120,248,255,.72)' : tier === 2 ? 'rgba(255,215,95,.72)' : 'rgba(255,185,65,.68)');
            bg.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = bg; g.fillRect(tv.x - bw, 0, bw * 2, tv.y + 44);
            g.restore();
          }
          if (EX.wings > 0.02) {
            const wy = Math.max(122, vp({ x: goal.x, y: EX.y }).y - (26 + tier * 4));
            paintSeraphWings(g, tv.x, wy, 0.74 + tier * 0.13, EX.wings, tier, now);
          }
          if (EX.a > 0.01) {
            const ep = vp({ x: goal.x, y: EX.y });
            g.save(); g.globalAlpha = EX.a;
            paintValkyrieSword(g, ep.x, ep.y, 190 + tier * 22, 13.5 + tier * 1.5, Math.PI * 0.5, tier, now);
            g.restore();
          }
        });

        // Beat 1: Tilted 3D liquid-gold Sky Gates ripple open in a grand sky arch & razor blades emerge locked onto the loser!
        SND.play('chime');
        await tween(480, (k) => {
          const e = ease(k);
          if (k > 0.42 && cardSeals.length) for (const s of cardSeals) s.open = Math.max(0, 1 - (k - 0.42) / 0.38);
          for (const s of gates) {
            s.open = Math.min(1, e * 1.45);
            s.prog = Math.min(0.24, e * 0.24);
            const a = Math.atan2(s.ty - s.gy, s.tx - s.gx);
            s.sx = s.gx + Math.cos(a) * 32 * e; s.sy = s.gy + Math.sin(a) * 32 * e;
          }
          follow(goal.y, 0.2);
        });
        closeCardSeals(140);
        // Beat 2: Rapid-fire Valkyrie volley skewers the loser's card while the overhead Sovereign Gate & Seraph Wings begin unfurling!
        SND.play('whistle');
        await tween(600, (k) => {
          if (k > 0.48) {
            const uk = (k - 0.48) / 0.52;
            EX.open = Math.min(1, uk * 1.6);
            EX.wings = ease(uk) * 0.85;
            EX.a = Math.min(1, uk * 1.8);
          }
          for (const s of gates) {
            const lk = Math.max(0, Math.min(1, (k - s.delay) / 0.46));
            if (lk <= 0) continue;
            const e = lk * lk;
            s.prog = 0.24 + 0.76 * e;
            s.sx = s.gx + (s.tx - s.gx) * e; s.sy = s.gy + (s.ty - s.gy) * e;
            if (lk >= 1 && !s.hit) {
              s.hit = true; SND.play('pop');
              const hp = vp({ x: s.tx, y: s.ty });
              E.ring(hp.x, hp.y, 82, tier === 3 ? [175, 240, 255] : [255, 225, 130], 300, 3.5);
              E.burst(hp.x, hp.y, 7 + tier, { spd: [80, 280], life: [240, 480], s: [3, 8], col: [255, 255, 255], col1: tier === 3 ? [175, 110, 255] : [255, 185, 60], g: 60 });
              hurt(tTile);
            }
          }
        });
        // Beat 3: Seraph Wings flare full-span & Sovereign Excalibur plunges straight through center with a radiant holy pillar!
        SND.play('swoop');
        const exStartY = exGateY - 10, exEndY = goal.y + 18;
        await tween(340, (k) => {
          const e = k * k * k;
          EX.open = 1; EX.a = 1;
          EX.wings = 0.85 + 0.15 * ease(k);
          EX.y = exStartY + (exEndY - exStartY) * e;
        });
        const T = vp(tdoc());
        const eCol = tier === 3 ? [195, 145, 255] : tier === 2 ? [255, 185, 70] : [255, 232, 135];
        EX.beam = 1;
        E.freeze(tier === 3 ? 125 : 95); SND.play('impact'); SND.play('boom'); if (tier === 3) SND.play('thunder');
        E.explosion(T.x, T.y, 1.42 + (tier - 1) * 0.4, tier === 3 ? [[255, 238, 150], [135, 65, 235], [140, 248, 255]] : [[255, 235, 140], [235, 80, 25], [255, 245, 195]]);
        E.ring(T.x, T.y, 290 + tier * 55, eCol, 560, 9 + tier);
        flash(tier === 3 ? '#eee0ff' : '#fff0c8', tier === 3 ? 0.44 : 0.34, 340);
        shake(19 + (tier - 1) * 5, 580); punch(T.x, T.y, 1.08 + (tier - 1) * 0.025);
        popT(T.x, T.y, pen, tier === 3 ? '#ffe88a' : '#ffd86b'); hurt(tTile); release(tgt.id);
        await tween(460, (k) => { EX.beam = 1 - k; EX.open = 1 - k; EX.wings = 1 - k; EX.a = 1 - k; for (const s of gates) { s.open = 1 - k; s.prog = 1 - k; } });
        dropSwords();
        from = tdoc(); await wait(ti < shown.length - 1 ? 520 : 800);
      } else {
        // from the sky: the screen goes to the loser first
        if (ti === 0 || anchoredStrikes) { await panAttackCamera(tdoc().y, H, tween); scrollNow = window.scrollY; }
        const T = vp(tdoc());
        if (style === 'thunder') {
          // Tier 1: storm cloud + 4 bolts. Tier 2: indigo-violet Supercell + 6 bolts & twin finale. Tier 3: apocalyptic gold-violet Skyfall + 8 bolts & orbital lightning pillar.
          const S1 = Math.min(tier === 3 ? 1.38 : tier === 2 ? 1.22 : 1.1, (W / 2 - 8) / 185), cx = Math.min(W - 190 * S1 - 4, Math.max(190 * S1 + 4, T.x)), cy = Math.max(175 * S1 + 12, T.y - 240), CL = { x: cx + (cx > W / 2 ? 260 : -260), y: cy - 40, s: 0.35, a: 0, f: 0 };
          const PUFFS = [[-120, 14, 62], [-70, -18, 78], [-10, -38, 90], [55, -22, 80], [115, 12, 64], [-85, 34, 54], [0, 28, 74], [82, 32, 56], [-35, -2, 66], [38, -6, 70]];
          const clC0 = tier === 3 ? '#6d4a96' : tier === 2 ? '#594a8a' : '#59638a';
          const clC1 = tier === 3 ? '#22103d' : tier === 2 ? '#231c4a' : '#2a3150';
          const flCol = tier === 3 ? '255,220,140' : tier === 2 ? '210,160,255' : '190,215,255';
          const bCol = tier === 3 ? [255, 225, 130] : tier === 2 ? [210, 165, 255] : [190, 215, 255];
          const dropCloud = E.layer((g) => {
            if (CL.a < 0.01) return;
            g.save(); g.globalAlpha = CL.a;
            for (const [px, py, pr] of PUFFS) { const x = CL.x + px * CL.s, y = CL.y + py * CL.s, r = pr * CL.s * 1.25; const gr = g.createRadialGradient(x, y - r * 0.25, r * 0.1, x, y, r); gr.addColorStop(0, clC0); gr.addColorStop(0.55, clC1); gr.addColorStop(1, 'rgba(14,18,36,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
            if (CL.f > 0.02) { g.globalCompositeOperation = 'lighter'; for (const [px, py, pr] of PUFFS) { const x = CL.x + px * CL.s, y = CL.y + py * CL.s + pr * CL.s * 0.2, r = pr * CL.s * 1.35; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${flCol},${(CL.f * 0.48).toFixed(3)})`); gr.addColorStop(1, 'rgba(120,160,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); } }
            g.restore();
          });
          const rain = (n) => { for (let i = 0; i < n; i++) E.emit({ x: CL.x + rnd(-140, 140) * CL.s, y: CL.y + 40 * CL.s, vx: -90, vy: rnd(800, 1150), g: 0, life: rnd(350, 520), s: 2.2, s1: 1.2, col: bCol, col1: [110, 150, 230], drag: 1 }); };
          SND.play('swoop');
          await tween(760, (k) => {
            const e = ease(k); CL.x = cx + (CL.x0 === undefined ? (CL.x0 = CL.x - cx) : CL.x0) * (1 - e); CL.a = Math.min(1, k * 3); CL.s = 0.35 + (S1 - 0.35) * e;
            CL.f = Math.random() < (tier >= 2 ? 0.28 : 0.18) ? rnd(0.25, 0.7) : CL.f * 0.8; rain(2 + tier);
            if (Math.random() < 0.12 * tier) E.bolt(CL.x + rnd(-90, 90) * CL.s, CL.y, CL.x + rnd(-140, 140) * CL.s, CL.y + 95 * CL.s, { w: 3 + tier, ms: 130, branches: 1 + tier, col: bCol });
          });
          const strikes = tier === 3 ? 7 : tier === 2 ? 5 : 4;
          for (let i = 0; i < strikes; i++) {
            const big = i === strikes - 1, tx = T.x + rnd(-18, 18), bx = cx + rnd(-45, 45);
            await tween(i ? (tier === 3 ? 95 : 120) : 220, () => { CL.f = rnd(0.2, 0.6); rain(2 + tier); });
            flash(tier === 3 && big ? '#fff0c8' : '#fff', big ? 0.68 : 0.38, big ? 460 : 280); E.freeze(big ? (tier === 3 ? 115 : 85) : 0); CL.f = 1;
            const bColNow = tier === 3 && i % 2 ? [190, 130, 255] : bCol;
            E.bolt(bx, CL.y + 60 * CL.s, tx, T.y, { w: big ? 14 + tier * 3 : 9 + tier, ms: big ? 600 : 340, branches: big ? 7 + tier * 2 : 4 + tier, col: bColNow });
            E.beam(bx, CL.y + 60 * CL.s, tx, T.y, { w: big ? 70 + tier * 22 : 46 + tier * 8, col: bColNow, ms: big ? 180 : 90 });
            if (big && tier >= 2) {
              // twin flanking bolts for Tier 2, triple orbital pillar for Tier 3
              E.bolt(cx - 75, CL.y + 50 * CL.s, T.x - 10, T.y, { w: 12, ms: 560, branches: 5, col: tier === 3 ? [150, 240, 255] : [255, 220, 130] });
              E.bolt(cx + 75, CL.y + 50 * CL.s, T.x + 10, T.y, { w: 12, ms: 560, branches: 5, col: [210, 160, 255] });
              if (tier === 3) E.beam(cx, 0, T.x, T.y, { w: 120, col: [255, 235, 165], ms: 260 });
            }
            E.burst(tx, T.y, big ? 44 + tier * 12 : 18 + tier * 4, { spd: [100, 480], life: [300, 780], s: [3, 9], col: [255, 250, 255], col1: bColNow, g: 80 }); E.ring(tx, T.y, big ? 260 + tier * 45 : 160, bColNow, 480, big ? 9 + tier : 5);
            if (big) { E.explosion(tx, T.y, 1.1 + (tier - 1) * 0.45, tier === 3 ? [[255, 225, 120], [130, 60, 255], [160, 240, 255]] : null); setDim(0.97); setTimeout(() => setDim(0.9), 260); }
            shake(big ? 19 + (tier - 1) * 5 : 10, big ? 620 : 340); hurt(tTile); SND.play('thunder');
            const fade = setInterval(() => { CL.f *= 0.8; }, 30); setTimeout(() => clearInterval(fade), 500);
            await wait(big ? 200 : (tier === 3 ? 190 : 260));
          }
          punch(T.x, T.y, 1.06 + (tier - 1) * 0.025); popT(T.x, T.y, pen, tier === 3 ? '#ffe08a' : tier === 2 ? '#e0b8ff' : '#bcd8ff');
          const r0 = tileRect(tTile); for (let i = 0; i < 8 + tier * 4; i++) setTimeout(() => { const a = { x: r0.left + rnd(0, r0.width), y: r0.top + rnd(0, r0.height) }, b = { x: r0.left + rnd(0, r0.width), y: r0.top + rnd(0, r0.height) }; E.bolt(a.x, a.y, b.x, b.y, { w: 3, ms: 140, branches: 1, col: bCol }); }, skipped() ? 0 : i * 65);
          E.smoke(T.x, T.y, 8 + tier * 3); scorch(tTile, 'rgba(10,14,40,.95)'); release(tgt.id);
          tween(700, (k) => { CL.a = 1 - k; CL.x += 3; CL.f *= 0.9; }).then(dropCloud);
          await wait(ti < shown.length - 1 ? 750 : 1300);
        } else if (style === 'meteors') {
          // Tier 1: 13 meteors + 1 big. Tier 2: 20 crimson-gold meteors + twin colossal magma meteors. Tier 3: 28 violet-gold starfall + giant planetoid core.
          SND.play('swoop'); setDim(0.84);
          const dx = 0.5, dy = -0.86, dist = Math.max(H, 700), t0 = performance.now(), items = [];
          const rockSet = () => Array.from({ length: 9 }, () => rnd(0.78, 1.18));
          const count = tier === 3 ? 28 : tier === 2 ? 20 : 13;
          for (let i = 0; i < count; i++) items.push({ tx: Math.min(W - 20, Math.max(20, T.x + rnd(-190, 190))), ty: T.y + rnd(-140, 170), t0: i * (1200 / count) + rnd(0, 45), dur: rnd(340, 480), sz: rnd(0.5, 0.9 + tier * 0.08), rocks: rockSet(), dx, dy });
          if (tier === 2) {
            items.push({ tx: T.x - 16, ty: T.y, t0: 1220, dur: 660, sz: 1.7, subBig: true, rocks: rockSet(), dx: -0.45, dy: -0.89 });
            items.push({ tx: T.x + 12, ty: T.y, t0: 1280, dur: 680, sz: 2.0, big: true, rocks: rockSet(), dx, dy });
          } else if (tier === 3) {
            items.push({ tx: T.x, ty: T.y, t0: 1240, dur: 760, sz: 2.45, big: true, rocks: rockSet(), dx, dy });
          } else {
            items.push({ tx: T.x, ty: T.y, t0: 1300, dur: 700, sz: 1.75, big: true, rocks: rockSet(), dx, dy });
          }
          const at = (m, now) => { const k = (now - m.t0) / m.dur; if (k < 0 || k >= 1) return null; const e = Math.pow(k, 1.5); return { x: m.tx + m.dx * dist * (1 - e), y: m.ty + m.dy * dist * (1 - e) }; };
          const dropM = E.layer((g) => { const now = performance.now() - t0; for (const m of items) { const q = at(m, now); if (q) paintMeteor(g, q.x, q.y, m.dx, m.dy, m.sz, m.rocks, tier); } });
          const mCol0 = tier === 3 ? [225, 165, 255] : [255, 220, 120], mCol1 = tier === 3 ? [140, 40, 255] : [255, 60, 10];
          await tween(2050, (k) => {
            const now = k * 2050;
            for (const m of items) {
              const q = at(m, now); if (q && Math.random() < (m.big || m.subBig ? 1 : 0.5)) { E.emit({ x: q.x + m.dx * 24 * m.sz, y: q.y + m.dy * 24 * m.sz, vx: rnd(-50, 50) + m.dx * 90, vy: rnd(-30, 60) + m.dy * 90, g: 120, life: rnd(350, 700), s: rnd(3, 7) * m.sz, s1: 0, col: mCol0, col1: mCol1 }); if (m.big) E.emit({ x: q.x + m.dx * 60, y: q.y + m.dy * 60, vx: m.dx * 60, vy: m.dy * 60, g: -10, life: rnd(500, 900), s: rnd(14, 26), s1: rnd(40, 70), col: [60, 50, 48], col1: [30, 26, 26], add: false, a: 0.55 }); }
              if (m.done || now < m.t0 + m.dur) continue; m.done = true;
              if (!m.big && !m.subBig) { E.burst(m.tx, m.ty, 9, { spd: [60, 240], life: [300, 650], s: [4, 9], col: mCol0, col1: mCol1, g: 220 }); E.burst(m.tx, m.ty, 4, { spd: [60, 200], life: [400, 800], s: [4, 8], col: [70, 56, 50], col1: [30, 24, 22], g: 500, add: false }); E.ring(m.tx, m.ty, 80, mCol0, 340, 3); SND.play('pop'); }
              else if (m.subBig) { E.explosion(m.tx, m.ty, 1.35); shake(16, 400); SND.play('boom'); }
              else {
                const pal = tier === 3 ? [[215, 140, 255], [110, 25, 225], [255, 220, 140]] : null;
                E.freeze(tier === 3 ? 130 : 100); flash(tier === 3 ? '#e8c4ff' : '#ffd9a0', tier === 3 ? 0.65 : 0.5, 420);
                E.explosion(T.x, T.y, tier === 3 ? 2.5 : tier === 2 ? 2.1 : 1.8, pal);
                E.burst(T.x, T.y, 30 + tier * 10, { spd: [160, 660], life: [700, 1300], s: [6, 15], col: [90, 70, 60], col1: [30, 24, 22], g: 800, add: false });
                E.ring(T.x, T.y, 320 + tier * 45, [255, 255, 255], 540, 9); E.ring(T.x, T.y, 220 + tier * 35, mCol0, 480, 7);
                if (tier === 3) E.ring(T.x, T.y, 440, [255, 210, 120], 700, 8);
                shake(24 + (tier - 1) * 5, 700); punch(T.x, T.y, 1.1 + (tier - 1) * 0.02, 430); popT(T.x, T.y, pen, tier === 3 ? '#e4b8ff' : '#ffb347', 350); hurt(tTile); scorch(tTile, tier === 3 ? 'rgba(30,8,55,.55)' : 'rgba(30,10,0,.5)'); SND.play('boom'); SND.play('impact'); release(tgt.id);
              }
            }
          });
          dropM();
          await wait(ti < shown.length - 1 ? 700 : 1500);
        } else if (style === 'shark') {
          // Tier 1: Great White. Tier 2: Apex Megalodon (crimson-steel, twin circling fins). Tier 3: Abyssal Leviathan (bioluminescent cyan, 3 circling fins + electric breaches).
          SND.play('swoop'); setDim(0.9);
          const side = T.x > W / 2 ? -1 : 1, mv = -side, wy = Math.min(H - 80, T.y + 105);
          const F = { x: T.x + side * Math.min(W * 0.58, 340), a: 0, dy: 0 }, Wt = { a: 0, t0: performance.now() };
          const wave = (x, t) => wy + 6 + Math.sin(x * 0.035 + t * 2.4) * (5 + tier * 1.5) + Math.sin(x * 0.09 - t * 3.1) * 2.5;
          const dropWater = E.layer((g) => {
            if (Wt.a < 0.01) return; const t = (performance.now() - Wt.t0) / 1000; g.save(); g.globalAlpha = Wt.a;
            g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 14; x += 14) g.lineTo(x, wave(x, t)); g.lineTo(W, H); g.closePath();
            const gr = g.createLinearGradient(0, wy, 0, wy + 170);
            if (tier === 3) { gr.addColorStop(0, 'rgba(35,175,215,.62)'); gr.addColorStop(1, 'rgba(10,16,64,.88)'); }
            else if (tier === 2) { gr.addColorStop(0, 'rgba(120,65,95,.56)'); gr.addColorStop(1, 'rgba(30,14,42,.86)'); }
            else { gr.addColorStop(0, 'rgba(70,150,220,.5)'); gr.addColorStop(1, 'rgba(8,40,100,.8)'); }
            g.fillStyle = gr; g.fill();
            g.strokeStyle = tier === 3 ? 'rgba(130,250,255,.85)' : 'rgba(215,242,255,.7)'; g.lineWidth = 2.4; g.beginPath(); for (let x = 0; x <= W + 14; x += 14) { const y = wave(x, t); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.restore();
          });
          const drawFin = (g, x, y, dir, sc = 1) => {
            g.strokeStyle = tier === 3 ? 'rgba(130,250,255,.82)' : 'rgba(215,242,255,.75)'; g.lineWidth = 3; g.lineCap = 'round';
            for (const o of [-1, 1]) { g.beginPath(); g.moveTo(x + dir * 8, y + 2); g.lineTo(x - dir * 84 * sc, y + o * 16); g.stroke(); }
            g.beginPath(); g.ellipse(x, y + 3, 38 * sc, 9, 0, 0, 6.283); g.stroke();
            const gr = g.createLinearGradient(x, y - 58 * sc, x, y);
            gr.addColorStop(0, tier === 3 ? '#58e4ff' : tier === 2 ? '#b84050' : '#8aa2c0'); gr.addColorStop(1, tier === 3 ? '#151b45' : tier === 2 ? '#3d121a' : '#27374f'); g.fillStyle = gr;
            g.beginPath(); g.moveTo(x - 28 * sc, y); g.quadraticCurveTo(x - 9 * sc + dir * 7, y - 30 * sc, x + dir * 20 * sc, y - 58 * sc); g.quadraticCurveTo(x + 11 * sc + dir * 2, y - 24 * sc, x + 28 * sc, y); g.closePath(); g.fill();
          };
          const dropFin = E.layer((g) => {
            if (F.a < 0.01) return; g.save(); g.globalAlpha = F.a; const x = F.x, y = wy + 4 + F.dy;
            drawFin(g, x, y, mv, tier >= 2 ? 1.15 : 1);
            if (tier >= 2) {
              const x2 = T.x - (x - T.x);
              drawFin(g, x2, y + 6, -mv, 0.9);
            }
            if (tier === 3) drawFin(g, T.x + (x - T.x) * 0.45, y - 6, mv, 0.85);
            g.restore();
          });
          let sonar = 0;
          await tween(1150, (k) => {
            Wt.a = Math.min(1, k * 3); F.x = T.x + side * Math.min(W * 0.58, 340) * Math.pow(1 - ease(k), 1); F.a = Math.min(1, k * 5);
            const now = performance.now(); if (now - sonar > 240) { sonar = now; E.ring(F.x, wy, 110 + tier * 20, tier === 3 ? [120, 245, 255] : [200, 235, 255], 760, 2.5); if (k > 0.5) punch(T.x, T.y, 1.014, 280); }
            if (Math.random() < 0.7) E.burst(F.x - mv * 22, wy, 1, { spd: [10, 70], life: [300, 640], s: [3, 6], col: [215, 240, 255], col1: [100, 170, 235], g: 140, add: false, up: 90 });
          });
          await wait(240);
          await tween(300, (k) => { F.dy = k * 46; F.a = 1 - k; });
          E.burst(F.x, wy, 12 + tier * 4, { spd: [20, 100], life: [500, 900], s: [4, 8], col: [215, 240, 255], col1: [100, 170, 235], g: -60, add: false, up: 0 });
          await wait(340);
          const Sk = { x: -999, y: -999, s: 1, rot: 0, o: 0, chunk: 0 }, dropShark = E.layer((g) => { sqs(g, Sk, Sk.x, Sk.y); paintShark(g, Sk.x, Sk.y, Sk.s, Sk.rot, -1, Sk.o, Sk.chunk, tier); });
          const ent = res.entries.find((x) => x.id === tgt.id), cardEls = () => [...tTile.querySelectorAll('.tcards > *')];
          const biteAt = (el2) => { const q = el2.getBoundingClientRect(), half = q.height * 70 / 290, sc = half / SHARK_GAPE; return { s: sc, x: q.left + q.width * 0.75 + SHARK_BITE_X * sc, y: q.top + q.height * 128 / 290 - SHARK_BITE_Y * sc }; };
          const water = (x, n, big) => { for (let i = 0; i < n; i++) E.emit({ x: x + rnd(-45, 45), y: wy + rnd(-6, 10), vx: rnd(-180, 180), vy: -rnd(300, big ? 1050 : 720), g: 900, life: rnd(700, 1400), s: rnd(4, 12), s1: 1, col: tier === 3 ? [180, 252, 255] : [235, 248, 255], col1: tier === 3 ? [40, 140, 240] : [110, 175, 235], add: false, drag: 0.995 }); E.ring(x, wy, big ? 300 + tier * 40 : 200, tier === 3 ? [110, 245, 255] : [220, 242, 255], 620, big ? 9 : 6); E.ring(x, wy + 10, big ? 200 : 130, [255, 255, 255], 440, 4); };
          const order = cardEls().map((_, i) => i).reverse();
          { const y0 = window.scrollY, y1 = Math.max(0, Math.min(maxScroll(), tdoc().y - H * 0.45)); if (Math.abs(y1 - y0) > 4) await tween(520, (k) => { scrollNow = y0 + (y1 - y0) * ease(k); window.scrollTo(0, scrollNow); }); }
          let P = biteAt(cardEls()[order[0]]);
          const startX = Math.max(P.x + 160 * P.s, W + 60 * P.s), startY = wy + 90 * P.s;
          Sk.x = startX; Sk.y = startY; Sk.s = P.s; Sk.rot = -24;
          water(Math.min(W - 20, P.x + 40 * P.s), 70 + tier * 18, true); SND.play('splat'); SND.play('boom'); if (tier === 3) SND.play('thunder'); flash(tier === 3 ? '#b0f8ff' : '#bfe6ff', 0.32 + (tier - 1) * 0.08, 300); shake(12 + tier * 3, 400);
          let trail = 0;
          await tween(620, (k) => {
            P = biteAt(cardEls()[order[0]]); Sk.s = P.s;
            const pre = { x: P.x + 46 * P.s, y: P.y - 6 * P.s }, e = 1 - Math.pow(1 - k, 3), x = startX + (pre.x - startX) * e, y = startY + (pre.y - startY) * e - Math.sin(Math.PI * k) * 40 * P.s;
            Sk.x = x; Sk.y = y; Sk.rot = -24 * (1 - e) + 6 * Math.sin(Math.PI * k); Sk.o = Math.min(1, k * 1.6);
            const now = performance.now(); if (now - trail > 30) { trail = now; for (let i = 0; i < 3 + tier; i++) E.emit({ x: x + rnd(20, 110) * P.s, y: y + rnd(-10, 30) * P.s, vx: rnd(-40, 80), vy: rnd(0, 140), g: 700, life: rnd(500, 900), s: rnd(3, 8), s1: 1, col: tier === 3 ? [160, 250, 255] : [235, 248, 255], col1: [110, 175, 235], add: false }); }
          });
          for (let bi = 0; bi < order.length; bi++) {
            const idx = order[bi], card = cardEls()[idx]; if (!card) continue;
            const fx = Sk.x, fy = Sk.y, fr = Sk.rot;
            await tween(bi ? 200 : 150, (k) => { P = biteAt(card); Sk.s = P.s; const e = k * k; Sk.x = fx + (P.x - fx) * e; Sk.y = fy + (P.y - fy) * e; Sk.rot = fr * (1 - e); Sk.o = 1; });
            await tween(80, (k) => { P = biteAt(card); Sk.x = P.x; Sk.y = P.y; Sk.o = 1 - k; });
            P = biteAt(card); Sk.x = P.x; Sk.y = P.y; Sk.rot = 0; Sk.o = 0;
            E.freeze(120); SND.play('impact'); SND.play('tear'); shake(18 + tier * 2 - bi * 3, 360);
            const mouth = { x: P.x - SHARK_BITE_X * P.s, y: P.y + SHARK_BITE_Y * P.s };
            E.burst(mouth.x, mouth.y, 22 + tier * 6, { spd: [120, 440], life: [500, 1000], s: [3, 8], col: [250, 248, 240], col1: [200, 190, 170], g: 600, add: false, up: 120 });
            E.ring(mouth.x, mouth.y, (120 + tier * 35) * P.s, tier === 3 ? [110, 248, 255] : tier === 2 ? [255, 160, 110] : [210, 240, 255], 380, 4 + tier);
            if (tier === 3) E.bolt(mouth.x, mouth.y, mouth.x + rnd(-150, 150), mouth.y + rnd(-120, 120), { w: 5, ms: 240, branches: 2, col: [120, 248, 255] });
            const torn = tornCard(ent.cards[idx], true, ent.as ? ent.as[idx] : null, 0, 'shark'); torn.classList.add('hitin'); card.replaceWith(torn);
            if (bi === 0) { punch(mouth.x, mouth.y, 1.06 + (tier - 1) * 0.02, 300); popT(T.x, T.y, pen, tier === 3 ? '#7cf7ff' : tier === 2 ? '#ff9d78' : '#9fd8ff', 300); }
            await wait(110);
            if (bi < order.length - 1) await tween(160, (k) => { Sk.x = P.x + 34 * P.s * k; Sk.y = P.y - 4 * P.s * k; Sk.o = k; Sk.chunk = 0; });
          }
          Sk.chunk = 1; hurt(tTile); scorch(tTile, 'rgba(10,40,90,.4)');
          await tween(420, (k) => { Sk.rot = Math.sin(k * Math.PI * 5) * 7 * (1 - k); Sk.x = P.x + Math.sin(k * Math.PI * 5) * 6 * P.s; });
          release(tgt.id, true);
          const bx = Sk.x, by0 = Sk.y, endX = bx + 150 * P.s, endY = wy + 140 * P.s;
          await tween(560, (k) => { const e = k * k; Sk.x = bx + (endX - bx) * k; Sk.y = by0 + (endY - by0) * e - Math.sin(Math.PI * k) * 30 * P.s; Sk.rot = 34 * e; });
          const xe = Math.min(W - 20, Sk.x - 60 * P.s);
          water(xe, 50 + tier * 15, true); SND.play('splat'); shake(10 + tier * 2, 360);
          await tween(500, (k) => { Wt.a = 1 - k; });
          dropShark(); dropWater(); dropFin();
          await wait(ti < shown.length - 1 ? 450 : 1100);
        } else if (style === 'ninja') {
          // Tier 1: 10 shurikens + 1 giant blade + 3 slashes. Tier 2: 16 golden shurikens in twin rings + 2 giant blades + 5 slashes. Tier 3: 22 6-blade violet phantom shurikens + 3 giant blades + 7-slash omnislash grid.
          SND.play('whistle'); setDim(0.84);
          const F = vp(from), st0 = performance.now(), N = tier === 3 ? 22 : tier === 2 ? 16 : 10, stars = [], NJ = { a: 0, s: 0.45, x: F.x, y: F.y - 40 }, RET = { a: 0, r: 120 };
          E.smoke(F.x, F.y, 10 + tier * 3, { size: [40, 100] }); E.burst(F.x, F.y, 18 + tier * 6, { spd: [80, 320], life: [300, 700], s: [4, 10], col: tier === 3 ? [210, 160, 255] : [210, 210, 225], col1: [50, 50, 70], g: 0, add: false }); E.ring(F.x, F.y, 160 + tier * 30, [255, 255, 255], 380, 4);
          for (let i = 0; i < N; i++) stars.push({ ang: i / N * 6.283, rr: (tier >= 2 && i % 2 ? 156 : 118) + (i % 2) * 20, dir: tier >= 2 && i % 2 ? -1 : 1, t0: 180 + i * (580 / N), dur: 400, rot0: rnd(0, 360), sz: 18 + (i % 3) * 2 + (tier - 1) * 2, state: 0, hit: 0, bend: rnd(-90, 90) });
          const BIG = { a: 0, x: 0, y: 0, rot: 0, r: tier === 3 ? 82 : tier === 2 ? 72 : 64, x2: 0, y2: 0, a2: 0 };
          const ringPos = (s2, now) => { const spin = Math.max(0, now - 900) * 0.0028 * s2.dir; const a2 = s2.ang + spin; return { x: T.x + Math.cos(a2) * s2.rr, y: T.y + Math.sin(a2) * s2.rr * 0.8 }; };
          const retCol = tier === 3 ? '#b566ff' : tier === 2 ? '#ffb830' : '#ff3b3b';
          const shGlow = tier === 3 ? 'rgba(200,150,255,.55)' : tier === 2 ? 'rgba(255,210,120,.5)' : 'rgba(200,225,255,.45)';
          const dropN = E.trailLayer((g) => {
            const now = performance.now() - st0;
            if (NJ.a > 0.01) {
              if (tier === 3) { paintNinja(g, NJ.x - 42, NJ.y + 8, NJ.s * 0.85, NJ.a * 0.45, now, tier); paintNinja(g, NJ.x + 42, NJ.y + 8, NJ.s * 0.85, NJ.a * 0.45, now, tier); }
              g.save(); sqs(g, NJ, NJ.x, NJ.y); paintNinja(g, NJ.x, NJ.y, NJ.s * (tier >= 2 ? 1.15 : 1), NJ.a, now, tier); g.restore();
            }
            if (RET.a > 0.01) {
              g.save(); g.translate(T.x, T.y); g.globalAlpha = RET.a; g.strokeStyle = retCol; g.lineWidth = 3; g.shadowColor = retCol; g.shadowBlur = 14; g.rotate(now * 0.002);
              g.beginPath(); g.arc(0, 0, RET.r, 0, 6.283); g.stroke(); g.beginPath(); g.arc(0, 0, RET.r * 0.62, 0, 6.283); g.stroke(); for (let i = 0; i < 4; i++) { g.rotate(1.5708); g.beginPath(); g.moveTo(RET.r - 10, 0); g.lineTo(RET.r + 14, 0); g.stroke(); } g.restore();
            }
            for (const s2 of stars) {
              if (s2.state === 3) { if (now - s2.hit < 1200) paintShuriken(g, T.x + Math.cos(s2.ang) * 16, T.y + Math.sin(s2.ang) * 16, s2.sz, s2.rot0 + 400, Math.max(0, 1 - (now - s2.hit - 800) / 400), tier); continue; }
              let q;
              if (s2.state === 0) { const k = (now - s2.t0) / s2.dur; if (k < 0) continue; if (k >= 1) s2.state = 1; else { const e = 1 - Math.pow(1 - k, 2), t2 = ringPos(s2, 0); q = { x: F.x + (t2.x - F.x) * e + s2.bend * Math.sin(Math.PI * k), y: F.y + (t2.y - F.y) * e - Math.abs(s2.bend) * 0.6 * Math.sin(Math.PI * k) }; } }
              if (s2.state === 1) q = ringPos(s2, now);
              if (s2.state === 2) { const k = Math.min(1, (now - s2.go) / 200), e = k * k, r0 = s2.from, q0 = { x: T.x + Math.cos(s2.ang) * 16, y: T.y + Math.sin(s2.ang) * 16 }; q = { x: r0.x + (q0.x - r0.x) * e, y: r0.y + (q0.y - r0.y) * e }; }
              if (!q) continue; const spinR = s2.rot0 + now * (s2.state === 1 ? 0.9 : 1.6);
              for (const back of [0.05, 0.1, 0.15]) paintShuriken(g, q.x - (q.x - T.x) * back * (s2.state === 2 ? 0.8 : 0), q.y - (q.y - T.y) * back * (s2.state === 2 ? 0.8 : 0), s2.sz, spinR - back * 200, 0.14, tier);
              g.save(); g.globalCompositeOperation = 'lighter'; const gg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, s2.sz * 1.8); gg.addColorStop(0, shGlow); gg.addColorStop(1, 'rgba(140,180,255,0)'); g.fillStyle = gg; g.beginPath(); g.arc(q.x, q.y, s2.sz * 1.8, 0, 6.283); g.fill(); g.restore();
              paintShuriken(g, q.x, q.y, s2.sz, spinR, 1, tier); s2.px = q;
            }
            if (BIG.a > 0.01) { for (const back of [0.12, 0.08, 0.04]) paintShuriken(g, BIG.x - 70 * back * 4, BIG.y, BIG.r, BIG.rot - back * 400, 0.18, tier); paintShuriken(g, BIG.x, BIG.y, BIG.r, BIG.rot, BIG.a, tier); }
            if (BIG.a2 > 0.01) { for (const back of [0.12, 0.08, 0.04]) paintShuriken(g, BIG.x2 + 70 * back * 4, BIG.y2, BIG.r * 0.92, -BIG.rot + back * 400, 0.18, tier); paintShuriken(g, BIG.x2, BIG.y2, BIG.r * 0.92, -BIG.rot, BIG.a2, tier); }
          });
          await tween(380, (k) => { NJ.a = Math.min(1, k * 3); NJ.s = 0.4 + 0.2 * ease(k); NJ.y = F.y - 40 - 20 * ease(k); });
          SND.play('swoop'); RET.a = 0;
          await tween(1000, (k) => {
            NJ.a = 1 - Math.max(0, (k - 0.3) / 0.7); RET.a = Math.min(1, k * 2); RET.r = 120 - 30 * ease(k);
            for (const s2 of stars) { if (s2.state === 0 && Math.random() < 0.3) { const q = s2.px; if (q) E.emit({ x: q.x, y: q.y, vx: 0, vy: 0, life: 260, s: 5, s1: 1, col: tier === 3 ? [220, 175, 255] : [225, 235, 255], col1: [140, 170, 230], drag: 1 }); } }
          });
          NJ.a = 0;
          E.freeze(60); SND.play('beep');
          await tween(620, (k) => { setDim(0.82 + 0.12 * k); RET.r = 90 - 12 * Math.sin(k * 18); const q = stars[Math.floor(rnd(0, N))].px; if (q && Math.random() < 0.5) E.burst(q.x, q.y, 1, { spd: [10, 50], life: [200, 400], s: [3, 6], col: [255, 255, 255], col1: tier === 3 ? [190, 120, 255] : [150, 190, 255], g: 0 }); });
          const now2 = performance.now() - st0;
          for (const s2 of stars) { s2.from = ringPos(s2, now2); s2.go = now2; s2.state = 2; }
          SND.play('whistle');
          await tween(200, () => {});
          const nowH = performance.now() - st0; for (const s2 of stars) { s2.state = 3; s2.hit = nowH; }
          E.freeze(110); RET.a = 0; flash('#fff', 0.65, 300); SND.play('impact'); SND.play('tick');
          for (const s2 of stars) E.burst(T.x + Math.cos(s2.ang) * 16, T.y + Math.sin(s2.ang) * 16, 6, { spd: [80, 320], life: [200, 500], s: [3, 7], col: [255, 255, 255], col1: tier === 3 ? [190, 110, 255] : [255, 220, 120], g: 100 });
          E.ring(T.x, T.y, 280 + tier * 35, tier === 3 ? [210, 150, 255] : [255, 255, 255], 480, 7 + tier);
          BIG.a = 1; if (tier >= 2) BIG.a2 = 1; SND.play('swoop'); const bx0 = T.x - 260, bx1 = T.x + 260;
          await tween(340, (k) => { BIG.x = bx0 + (bx1 - bx0) * k; BIG.y = T.y + (k - 0.5) * -65; BIG.x2 = bx1 + (bx0 - bx1) * k; BIG.y2 = T.y + (k - 0.5) * 65; BIG.rot = k * 960; if (Math.random() < 0.85) E.burst(BIG.x, BIG.y, 2, { spd: [20, 90], life: [200, 420], s: [3, 6], col: [255, 255, 255], col1: tier === 3 ? [190, 115, 255] : [255, 200, 90], g: 0 }); });
          BIG.a = 0; BIG.a2 = 0;
          const nSlashes = tier === 3
            ? [[-0.95, -34], [0.95, 34], [0, -14], [-1.57, 14], [-0.45, 26], [0.45, -26], [1.2, 0]]
            : tier === 2
              ? [[-0.9, -28], [0.9, 28], [0, 0], [-1.57, 0], [-0.45, -18]]
              : [[-0.9, -22], [0.9, 22], [0, 0]];
          const slAccent = tier === 3 ? [195, 110, 255] : tier === 2 ? [255, 190, 55] : [255, 60, 60];
          nSlashes.forEach(([a, o], i) => setTimeout(() => { E.slash(T.x + o * 0.6, T.y + o, a + (tier === 1 && i === 2 ? -1.57 : 0), 380 + tier * 25, { ms: 460, w: 17 + tier * 2, col: [255, 255, 255] }); E.slash(T.x + o * 0.6, T.y + o, a + (tier === 1 && i === 2 ? -1.57 : 0), 380 + tier * 25, { ms: 460, w: 7 + tier, col: slAccent }); }, skipped() ? 0 : i * 55));
          await wait(tier === 3 ? 340 : tier === 2 ? 250 : 180); flash(tier === 3 ? '#e8c4ff' : '#fff', 0.55, 320); shake(18 + (tier - 1) * 4, 540); punch(T.x, T.y, 1.07 + (tier - 1) * 0.02); popT(T.x, T.y, pen, tier === 3 ? '#e0b8ff' : tier === 2 ? '#ffd27a' : '#e6ecff'); hurt(tTile); scorch(tTile, 'rgba(10,14,40,.5)'); E.smoke(T.x, T.y, 6); SND.play('impact'); SND.play('tear'); release(tgt.id);
          setTimeout(dropN, 1300);
          await wait(ti < shown.length - 1 ? 650 : 1500);
        } else if (style === 'blackhole') {
          // Tier 1: classic accretion disk (R=62). Tier 2: Binary Quasar with polar jets (R=76). Tier 3: Supermassive Singularity with relativistic hyper-jets & lensing ring (R=92).
          SND.play('roar'); setDim(0.92);
          const maxR = tier === 3 ? 92 : tier === 2 ? 76 : 62;
          const BH = { r: 0, rot: 0, a: 1 };
          const dropBH = tileLayer((g) => { if (BH.r < 2) return; paintBlackHole(g, T.x, T.y, BH.r, BH.rot, BH.a, tier); });
          await tween(650, (k) => { BH.r = maxR * ease(k); BH.rot += 0.05 + (tier - 1) * 0.02; });
          try { tTile.animate([{ transform: 'none' }, { transform: 'scale(.94) rotate(-3deg)', offset: .25 }, { transform: 'scale(.82) rotate(4deg)', offset: .6 }, { transform: 'scale(.56) rotate(-10deg)', opacity: .5 }], { duration: 950, easing: 'ease-in' }); } catch {}
          await tween(950, (k) => {
            BH.rot += 0.07 + k * (0.1 + tier * 0.03); BH.r = maxR + (4 + tier) * Math.sin(k * 22);
            for (let i = 0; i < 2 + tier * 2; i++) { const a = rnd(0, 6.283), r0 = rnd(140, 260 + tier * 30), x = T.x + Math.cos(a) * r0, y = T.y + Math.sin(a) * r0 * 0.8; E.emit({ x, y, vx: -Math.cos(a) * r0 / 0.42, vy: -Math.sin(a) * r0 * 0.8 / 0.42, life: 440, s: 6 + tier, s1: 1, col: tier === 3 ? [160, 240, 255] : tier === 2 ? [255, 165, 220] : [225, 175, 255], col1: [110, 50, 200], drag: 1 }); }
            if (tier === 3 && Math.random() < 0.25) E.bolt(T.x, T.y, T.x + rnd(-160, 160), T.y + rnd(-160, 160), { w: 4, ms: 160, branches: 2, col: [185, 235, 255] });
          });
          await tween(220, (k) => { BH.r = (maxR + 4) * (1 - k * k); });
          E.freeze(tier === 3 ? 130 : 100); flash(tier === 3 ? '#d8f4ff' : '#e3c4ff', tier === 3 ? 0.68 : 0.55, 440);
          E.burst(T.x, T.y, 46 + tier * 16, { spd: [140, 560], life: [500, 1150], s: [6, 18], col: tier === 3 ? [190, 245, 255] : [235, 200, 255], col1: [100, 40, 200], g: 80 });
          E.ring(T.x, T.y, 280 + tier * 55, tier === 3 ? [160, 235, 255] : [210, 160, 255], 580, 8 + tier); E.ring(T.x, T.y, 180 + tier * 20, [255, 255, 255], 400, 5);
          if (tier === 3) E.explosion(T.x, T.y, 1.9, [[170, 235, 255], [130, 40, 240], [255, 215, 130]]);
          shake(20 + (tier - 1) * 5, 640); punch(T.x, T.y, 1.08 + (tier - 1) * 0.025, 440); popT(T.x, T.y, pen, tier === 3 ? '#b8f0ff' : '#e0b8ff', 250); hurt(tTile); scorch(tTile, 'rgba(30,0,60,.55)'); SND.play('boom'); release(tgt.id);
          dropBH();
          await wait(ti < shown.length - 1 ? 650 : 1500);
        } else if (style === 'fist') {
          // Tier 1: Steel war hammer. Tier 2: Gilded Runic Thunder Hammer + molten fissures. Tier 3: Titan Worldbreaker + double slam + celestial lightning cage!
          SND.play('whistle'); setDim(0.8);
          const hmScale = tier === 3 ? 1.25 : tier === 2 ? 1.13 : 1;
          const Hm = { x: -999, y: -999, s: 0.9 * hmScale, rot: 0, glow: 0.3 }, dropHm = E.trailLayer((g) => { sqs(g, Hm, Hm.x, Hm.y, 0.6); paintHammer(g, Hm.x, Hm.y, Hm.s, Hm.rot, Hm.glow, tier); }), sh = mk('width:240px;height:70px;margin:-35px 0 0 -120px;border-radius:50%;background:radial-gradient(ellipse, rgba(0,0,0,.72), transparent 70%);opacity:0');
          const y0 = -200, yHit = Math.max(130, T.y - 24);
          await tween(660, (k) => { const e = k * k * k, y = y0 + (yHit - y0) * e; Hm.x = T.x + 80 * (1 - e); Hm.y = y; Hm.s = (0.75 + 0.4 * e) * hmScale; Hm.rot = 32 * (1 - e); Hm.glow = 0.3 + 0.7 * k; sh.style.opacity = String(k); sh.style.transform = `translate(${T.x}px,${T.y + 44}px) scale(${(0.4 + 0.9 * k) * hmScale})`; E.speed(Hm.x, y, 0, 1, 2 + tier); if (Math.random() < 0.85) E.emit({ x: Hm.x + rnd(-80, 80), y: y + rnd(-40, 40), vx: rnd(-30, 30), vy: -rnd(60, 200), g: 0, life: rnd(300, 600), s: rnd(4, 10), s1: 0, col: tier === 3 ? [210, 170, 255] : [255, 220, 130], col1: tier === 3 ? [130, 60, 255] : [255, 90, 20] }); });
          if (tier === 3) {
            // Tier 3 first thunderous impact -> rebound -> second devastating crush!
            SND.play('boom'); shake(18, 300); E.ring(T.x, T.y, 260, [210, 170, 255], 420, 8); E.burst(T.x, T.y, 24, { spd: [120, 460], life: [300, 650], s: [5, 12], col: [255, 240, 180], col1: [160, 80, 255], g: 300 });
            await tween(240, (k) => { const e = 1 - Math.pow(1 - k, 2); Hm.y = yHit - 220 * e; Hm.rot = -18 * e; });
            await tween(220, (k) => { const e = k * k * k; Hm.y = yHit - 220 * (1 - e); Hm.rot = -18 * (1 - e); });
          }
          sh.remove(); E.freeze(tier === 3 ? 150 : 130); SND.play('boom'); SND.play('impact'); if (tier >= 2) SND.play('thunder'); Hm.glow = 1;
          const CX = T.x, CY = T.y + 24, branches = [];
          const crack = (x, y, ang, len, w, dep, d0) => {
            let cx = x, cy = y, a = ang, dist = d0; const n = 5 + Math.floor(rnd(0, 4)), step = len / n, pts = [{ x, y, w, d: d0 }];
            branches.push({ pts, main: dep === 2 });
            for (let j = 0; j < n; j++) {
              a += (rnd(0, 1) < 0.3 ? rnd(-0.6, 0.6) : rnd(-0.18, 0.18)) * (j ? 1 : 0.4);
              cx += Math.cos(a) * step * rnd(0.7, 1.3); cy += Math.sin(a) * step * rnd(0.7, 1.3) * 0.72;
              dist += step; const ww = w * Math.max(0, 1 - (j + 1) / n); pts.push({ x: cx, y: cy, w: ww, d: dist });
              if (dep > 0 && j > 0 && j < n - 1 && rnd(0, 1) < 0.28) crack(cx, cy, a + (rnd(0, 1) < 0.5 ? -1 : 1) * rnd(0.45, 1.1), len * rnd(0.3, 0.55), ww * 0.75, dep - 1, dist);
            }
          };
          const nMain = tier === 3 ? 12 : tier === 2 ? 10 : 7;
          for (let i = 0; i < nMain; i++) crack(CX + rnd(-6, 6), CY + rnd(-4, 4), (i / nMain) * 6.283 + rnd(-0.3, 0.3), rnd(80, 150 + tier * 35), rnd(5, 7.5 + tier), 2, 0);
          for (let i = 0; i < 14 + tier * 4; i++) { const a = rnd(0, 6.283), r = rnd(14, 34); crack(CX + Math.cos(a) * r, CY + Math.sin(a) * r * 0.72, a + rnd(-0.6, 0.6), rnd(12, 26), 1.6, 0, r); }
          const rings = Array.from({ length: 5 + tier * 2 }, () => ({ r: rnd(26, 56), a0: rnd(0, 6.283), span: rnd(0.5, 1.3) }));
          const maxD = branches.reduce((m, br) => Math.max(m, br.pts[br.pts.length - 1].d), 1);
          const ribbon = (pts, reach, wk, oy) => {
            const vis = []; for (let i = 0; i < pts.length; i++) { const q = pts[i]; if (q.d <= reach) { vis.push(q); continue; } const pv = pts[i - 1]; if (pv) { const f = (reach - pv.d) / (q.d - pv.d || 1); vis.push({ x: pv.x + (q.x - pv.x) * f, y: pv.y + (q.y - pv.y) * f, w: pv.w + (q.w - pv.w) * f * 0.5, d: reach }); } break; }
            if (vis.length < 2) return null;
            const L = [], R = [];
            vis.forEach((q, i) => { const a = vis[Math.max(0, i - 1)], b = vis[Math.min(vis.length - 1, i + 1)]; let dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const h = Math.max(0.3, q.w * wk) / 2; L.push([q.x - dy * h, q.y + dx * h + oy]); R.push([q.x + dy * h, q.y - dx * h + oy]); });
            const path = new Path2D(); path.moveTo(L[0][0], L[0][1]); L.forEach((q) => path.lineTo(q[0], q[1])); for (let i = R.length - 1; i >= 0; i--) path.lineTo(R[i][0], R[i][1]); path.closePath(); return path;
          };
          const ct0 = performance.now(), dropCr = E.layer((g) => {
            const t = (performance.now() - ct0) / 1000; if (t > 1.9) return;
            const reach = Math.min(1, t / 0.28) * maxD * 1.05, fade = 1 - Math.max(0, t - 1.25) / 0.65; g.globalAlpha = Math.max(0, fade);
            const dg = g.createRadialGradient(CX, CY, 0, CX, CY, 58 + tier * 12); dg.addColorStop(0, 'rgba(10,6,3,.55)'); dg.addColorStop(0.6, 'rgba(20,12,6,.25)'); dg.addColorStop(1, 'rgba(20,12,6,0)'); g.save(); g.translate(CX, CY); g.scale(1, 0.72); g.translate(-CX, -CY); g.fillStyle = dg; g.beginPath(); g.arc(CX, CY, 58 + tier * 12, 0, 6.283); g.fill();
            g.lineCap = 'round'; for (const q of rings) { g.strokeStyle = 'rgba(8,5,3,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, q.r, q.a0, q.a0 + q.span * Math.min(1, t / 0.2)); g.stroke(); g.strokeStyle = 'rgba(255,235,210,.14)'; g.lineWidth = 1; g.beginPath(); g.arc(CX, CY - 1.4, q.r, q.a0, q.a0 + q.span * Math.min(1, t / 0.2)); g.stroke(); } g.restore();
            const lips = new Path2D(), dark = new Path2D();
            for (const br of branches) { const l = ribbon(br.pts, reach, 0.7, -1.3), d = ribbon(br.pts, reach, 1, 0.5); if (l) lips.addPath(l); if (d) dark.addPath(d); }
            g.fillStyle = 'rgba(255,236,214,.2)'; g.fill(lips, 'nonzero');
            g.fillStyle = 'rgba(6,4,2,.9)'; g.fill(dark, 'nonzero');
            const ember = Math.max(0, 1 - t / (tier >= 2 ? 1.4 : 0.9));
            if (ember > 0) { g.save(); g.globalCompositeOperation = 'lighter'; const eg = g.createRadialGradient(CX, CY, 0, CX, CY, tier === 3 ? 170 : tier === 2 ? 120 : 26); eg.addColorStop(0, tier === 3 ? `rgba(180,240,255,${0.85 * ember})` : `rgba(255,180,60,${(tier === 2 ? 0.8 : 0.5) * ember})`); eg.addColorStop(0.5, tier === 3 ? `rgba(170,80,255,${0.55 * ember})` : `rgba(255,95,20,${(tier === 2 ? 0.5 : 0.15) * ember})`); eg.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = eg; g.fill(dark, 'nonzero'); g.restore(); }
          });
          flash(tier === 3 ? '#e8d4ff' : '#fff0d0', tier === 3 ? 0.65 : 0.5, 380);
          for (const [rr, c, w, ms] of [[360 + tier * 50, tier === 3 ? [210, 175, 255] : [255, 240, 210], 10 + tier, 580], [230 + tier * 30, tier === 3 ? [150, 240, 255] : [255, 190, 100], 7 + tier, 460], [120, [255, 255, 255], 4, 330]]) E.ring(T.x, T.y, rr, c, ms, w);
          for (let i = 0; i < 6 + tier * 3; i++) E.bolt(Hm.x + rnd(-70, 70), Hm.y + rnd(-30, 30), T.x + rnd(-200, 200), T.y + rnd(20, 130), { w: 4 + tier, ms: 300, branches: 2 + tier, col: tier === 3 ? [185, 235, 255] : [255, 190, 90] });
          E.burst(T.x, T.y, 38 + tier * 10, { spd: [140, 620], life: [600, 1200], s: [6, 15], col: [150, 130, 110], col1: [60, 50, 45], g: 900, add: false }); E.burst(T.x, T.y, 26 + tier * 10, { spd: [100, 520], life: [500, 1000], s: [4, 10], col: tier === 3 ? [210, 245, 255] : [255, 230, 150], col1: tier === 3 ? [150, 60, 255] : [255, 80, 20], g: 500 }); E.smoke(T.x, T.y, 12 + tier * 4, { size: [40, 100] });
          shake(28 + (tier - 1) * 5, 720); punch(T.x, T.y, 1.12 + (tier - 1) * 0.02, 460); popT(T.x, T.y, pen, tier === 3 ? '#d8c4ff' : '#ffd27a', 200); hurt(tTile); scorch(tTile, 'rgba(30,15,0,.5)'); release(tgt.id);
          try { tTile.animate([{ transform: 'none' }, { transform: 'scale(1.06,.78)', offset: .25 }, { transform: 'none' }], { duration: 520 }); } catch {}
          await wait(320);
          await tween(480, (k) => { Hm.y -= 14 * k; Hm.rot = -10 * k; Hm.glow = 1 - k; });
          dropHm(); setTimeout(dropCr, 1300);
          await wait(ti < shown.length - 1 ? 650 : 1500);
        } else if (style === 'ice') {
          // Card-cast Frost Lance(s) -> Glacier Spire Eruption -> Shatter!
          // Tier 1: Frost Spear + frost slab + 12 crystals + 46 shards.
          // Tier 2: Glacier Trident + 2 flanking ice darts + 18 tall sapphire spires + 68 shards.
          // Tier 3: Prismatic Diamond Lance + 4 orbiting aurora shards + 24 obelisks + rotating aurora rune ring + 92 shards.
          // Keep rrPath calling roundRect on the exact tile rect (r.left, r.top, r.width, r.height) for attack-anchors compatibility.
          SND.play('chime'); setDim(0.76);
          const r = tileRect(tTile), IC = { k: 0, impaled: 0 }, shards = [];
          const fv = vp(from);
          const lStart = { x: fv.x, y: fv.y };
          const lEnd = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
          const lAng = Math.atan2(lEnd.y - lStart.y, lEnd.x - lStart.x);
          const lLen = tier === 3 ? 128 : tier === 2 ? 108 : 90;
          const lWid = tier === 3 ? 22 : tier === 2 ? 18 : 14;
          const LNC = { x: lStart.x, y: lStart.y, s: 0.12, a: 1, k: 0 };
          const dropLance = E.trailLayer((g) => {
            if (LNC.a <= 0.01) return;
            const now = performance.now();
            g.save(); g.globalAlpha = LNC.a;
            // cool frost shadow gliding across the felt below the lance
            g.save(); g.globalAlpha = LNC.a * 0.28; g.translate(LNC.x, LNC.y + 22); g.rotate(lAng);
            g.fillStyle = '#031224'; g.beginPath(); g.ellipse(0, 0, lLen * 0.45 * LNC.s, lWid * 0.65 * LNC.s, 0, 0, 6.283); g.fill(); g.restore();
            // Tier 2 flanking ice darts / Tier 3 orbiting diamond shards
            if (tier === 2) {
              const nx = -Math.sin(lAng), ny = Math.cos(lAng), off = 32 * Math.sin(Math.min(1, LNC.k * 1.4) * Math.PI * 0.6);
              paintIceLance(g, LNC.x + nx * off - Math.cos(lAng) * 26, LNC.y + ny * off - Math.sin(lAng) * 26, lAng, lLen * 0.52 * LNC.s, lWid * 0.48 * LNC.s, 1, now);
              paintIceLance(g, LNC.x - nx * off - Math.cos(lAng) * 26, LNC.y - ny * off - Math.sin(lAng) * 26, lAng, lLen * 0.52 * LNC.s, lWid * 0.48 * LNC.s, 1, now);
            } else if (tier === 3) {
              for (let i = 0; i < 4; i++) {
                const a = now * 0.009 + (i / 4) * 6.283, ox = LNC.x + Math.cos(a) * 44 * LNC.s, oy = LNC.y + Math.sin(a) * 28 * LNC.s;
                paintIceLance(g, ox, oy, lAng, lLen * 0.42 * LNC.s, lWid * 0.42 * LNC.s, 2, now);
              }
            }
            g.save(); sqs(g, LNC, LNC.x, LNC.y, 0.5); paintIceLance(g, LNC.x, LNC.y, lAng, lLen * LNC.s, lWid * LNC.s, tier, now); g.restore();
            g.restore();
          });
          // Step 1: Forge crystal spear out of the champion's card seal (160ms)
          SND.play('whistle');
          await tween(160, (k) => {
            LNC.s = 0.14 + 0.86 * ease(k);
            if (Math.random() < 0.8) E.emit({ x: lStart.x + rnd(-18, 18), y: lStart.y + rnd(-18, 18), vx: rnd(-60, 60), vy: rnd(-80, 40), life: 320, s: rnd(4, 9), s1: 1, col: [235, 252, 255], col1: tier === 3 ? [180, 140, 255] : [90, 190, 255], drag: 0.94 });
          });
          // Step 2: Rocket across the table straight into the loser's card (340ms)
          await tween(340, (k) => {
            const e = k * k * (2.4 - 1.4 * k);
            LNC.k = k; LNC.x = lStart.x + (lEnd.x - lStart.x) * e; LNC.y = lStart.y + (lEnd.y - lStart.y) * e;
            LNC.s = 1 + 0.12 * Math.sin(k * Math.PI);
            if (k > 0.25 && cardSeals.length) {
              const so = Math.max(0, 1 - (k - 0.25) / 0.45);
              for (const s of cardSeals) s.open = so;
            }
            E.emit({ x: LNC.x - Math.cos(lAng) * 34 + rnd(-8, 8), y: LNC.y - Math.sin(lAng) * 34 + rnd(-8, 8), vx: -Math.cos(lAng) * 140 + rnd(-45, 45), vy: -Math.sin(lAng) * 140 + rnd(-45, 45), life: 360, s: rnd(5, 11), s1: 1, col: [240, 252, 255], col1: tier === 3 ? [185, 145, 255] : [80, 185, 255], drag: 0.95 });
          });
          closeCardSeals(120);
          dropLance();
          // Impale impact flash & ring as the frost instantly spreads across the loser's tile
          SND.play('impact'); SND.play('chime');
          E.ring(lEnd.x, lEnd.y, 180 + tier * 35, tier === 3 ? [195, 170, 255] : [175, 235, 255], 420, 6 + tier);
          E.burst(lEnd.x, lEnd.y, 18 + tier * 6, { spd: [80, 320], life: [280, 560], s: [4, 9], col: [255, 255, 255], col1: tier === 3 ? [180, 150, 255] : [120, 210, 255], g: 60 });
          IC.impaled = 1;

          const seg = []; const fern = (x, y, an, len, dep, d0) => { if (dep <= 0 || len < 5) return; const x2 = x + Math.cos(an) * len, y2 = y + Math.sin(an) * len; seg.push([x, y, x2, y2, d0, dep]); fern(x2, y2, an + 0.6, len * 0.62, dep - 1, d0 + 0.08); fern(x2, y2, an - 0.6, len * 0.62, dep - 1, d0 + 0.08); fern(x2, y2, an + rnd(-0.15, 0.15), len * 0.72, dep - 1, d0 + 0.1); };
          const nFern = tier === 3 ? 16 : tier === 2 ? 13 : 9;
          for (let i = 0; i < nFern; i++) { const side = i % 4; const px = side === 0 ? r.left + rnd(0, r.width) : side === 1 ? r.right : side === 2 ? r.left + rnd(0, r.width) : r.left; const py = side === 0 ? r.top : side === 1 ? r.top + rnd(0, r.height) : r.bottom; const base = side === 0 ? Math.PI / 2 : side === 1 ? Math.PI : side === 2 ? -Math.PI / 2 : 0; fern(px, py, base + rnd(-0.3, 0.3), rnd(34, 52 + tier * 6), 4, rnd(0, 0.25)); }
          const nCrys = tier === 3 ? 24 : tier === 2 ? 18 : 12;
          const crystals = Array.from({ length: nCrys }, (_, i) => { const bottom = i < Math.ceil(nCrys * 0.58), bc = Math.ceil(nCrys * 0.58), bx = bottom ? r.left + (i + 0.5) / bc * r.width + rnd(-8, 8) : (i % 2 ? r.right : r.left), by = bottom ? r.bottom + 4 : r.top + rnd(0.18, 0.9) * r.height; return { x: bx, y: by, an: bottom ? -Math.PI / 2 + rnd(-0.45, 0.45) : (i % 2 ? -0.4 : -Math.PI + 0.4) + rnd(-0.3, 0.3), len: (bottom ? rnd(48, 96) : rnd(30, 60)) * (tier === 3 ? 1.38 : tier === 2 ? 1.2 : 1), w: rnd(15, 26) * (tier >= 2 ? 1.15 : 1), d: rnd(0, 0.35) }; });
          const rrPath = (g, pad = 0) => { g.beginPath(); g.roundRect ? g.roundRect(r.left - pad, r.top - pad, r.width + pad * 2, r.height + pad * 2, 14 + pad) : g.rect(r.left - pad, r.top - pad, r.width + pad * 2, r.height + pad * 2); };
          let lastT = performance.now();
          const dropIce = tileLayer((g) => {
            const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
            if (shards.length) { for (const sh of shards) { sh.life -= dt; if (sh.life <= 0) continue; sh.vy += 900 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.rot += sh.vr * dt; g.save(); g.globalAlpha = Math.min(1, sh.life * 1.4); g.translate(sh.x, sh.y); g.rotate(sh.rot); const gr = g.createLinearGradient(-sh.sz, -sh.sz, sh.sz, sh.sz); gr.addColorStop(0, 'rgba(250,255,255,.95)'); gr.addColorStop(0.5, tier === 3 ? 'rgba(190,170,255,.85)' : 'rgba(150,210,255,.8)'); gr.addColorStop(1, tier === 3 ? 'rgba(80,220,255,.8)' : 'rgba(70,140,230,.75)'); g.fillStyle = gr; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(sh.sz, 0); g.lineTo(-sh.sz * 0.5, sh.sz * 0.8); g.lineTo(-sh.sz * 0.7, -sh.sz * 0.6); g.closePath(); g.fill(); g.stroke(); g.restore(); } return; }
            if (IC.k <= 0) return; const k = IC.k;
            // Tier 3 rotating hexagonal aurora frost rune ring behind the frozen tile
            if (tier === 3) {
              const cx2 = r.left + r.width / 2, cy2 = r.top + r.height / 2, rad = Math.max(r.width, r.height) * 0.68 * Math.min(1, k * 1.3);
              g.save(); g.translate(cx2, cy2); g.rotate(now * 0.0012); g.globalCompositeOperation = 'lighter';
              g.strokeStyle = `rgba(175,235,255,${0.72 * k})`; g.lineWidth = 2.5;
              g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.0472; i ? g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); } g.closePath(); g.stroke();
              g.strokeStyle = `rgba(205,155,255,${0.55 * k})`; g.beginPath(); g.arc(0, 0, rad * 1.08, 0, 6.283); g.stroke();
              g.restore();
            }
            g.save(); rrPath(g); g.clip();
            const sl = g.createLinearGradient(r.left, r.top, r.right, r.bottom);
            if (tier === 3) { sl.addColorStop(0, `rgba(225,255,255,${0.72 * k})`); sl.addColorStop(0.5, `rgba(165,155,255,${0.58 * k})`); sl.addColorStop(1, `rgba(130,245,255,${0.7 * k})`); }
            else if (tier === 2) { sl.addColorStop(0, `rgba(220,248,255,${0.68 * k})`); sl.addColorStop(0.45, `rgba(75,165,255,${0.58 * k})`); sl.addColorStop(1, `rgba(200,240,255,${0.68 * k})`); }
            else { sl.addColorStop(0, `rgba(235,250,255,${0.62 * k})`); sl.addColorStop(0.45, `rgba(130,195,255,${0.5 * k})`); sl.addColorStop(1, `rgba(215,242,255,${0.62 * k})`); }
            g.fillStyle = sl; g.fillRect(r.left, r.top, r.width, r.height);
            g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineCap = 'round'; for (const [x1, y1, x2, y2, d0, dep] of seg) { const p = Math.max(0, Math.min(1, (k * 1.4 - d0) * 2.2)); if (p <= 0) continue; g.lineWidth = 0.8 + dep * 0.5; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 + (x2 - x1) * p, y1 + (y2 - y1) * p); g.stroke(); }
            const sx = r.left + ((now / 900) % 1.6 - 0.3) * r.width * 1.6, bg2 = g.createLinearGradient(sx - 40, 0, sx + 40, 0); bg2.addColorStop(0, 'rgba(255,255,255,0)'); bg2.addColorStop(0.5, `rgba(255,255,255,${0.4 * k})`); bg2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = bg2; g.save(); g.translate(0, 0); g.transform(1, 0, -0.35, 1, 0, 0); g.fillRect(sx - 40, r.top, 80, r.height); g.restore();
            g.restore();
            g.save(); g.shadowColor = tier === 3 ? 'rgba(180,150,255,.98)' : 'rgba(150,215,255,.95)'; g.shadowBlur = 22 + tier * 5; g.strokeStyle = `rgba(255,255,255,${0.95 * k})`; g.lineWidth = 3 + (tier - 1); rrPath(g); g.stroke(); g.restore();
            for (const c of crystals) { const q = Math.max(0, Math.min(1, (k - c.d) / 0.55)); if (q <= 0) continue; const L2 = c.len * q, ca = Math.cos(c.an), sa = Math.sin(c.an), nx = -sa, ny = ca, tx = c.x + ca * L2, ty = c.y + sa * L2, mx = c.x + ca * L2 * 0.35, my = c.y + sa * L2 * 0.35, hw = c.w * 0.5 * q; const lf = g.createLinearGradient(c.x - nx * hw, c.y - ny * hw, tx, ty); lf.addColorStop(0, tier === 3 ? 'rgba(235,230,255,.95)' : 'rgba(230,248,255,.95)'); lf.addColorStop(1, 'rgba(255,255,255,.98)'); g.fillStyle = lf; g.beginPath(); g.moveTo(c.x - nx * hw, c.y - ny * hw); g.lineTo(mx - nx * hw * 1.05, my - ny * hw * 1.05); g.lineTo(tx, ty); g.lineTo(c.x, c.y); g.closePath(); g.fill(); const rf = g.createLinearGradient(c.x + nx * hw, c.y + ny * hw, tx, ty); rf.addColorStop(0, tier === 3 ? 'rgba(145,115,250,.95)' : 'rgba(90,165,240,.95)'); rf.addColorStop(1, tier === 3 ? 'rgba(130,240,255,.95)' : 'rgba(170,220,255,.95)'); g.fillStyle = rf; g.beginPath(); g.moveTo(c.x + nx * hw, c.y + ny * hw); g.lineTo(mx + nx * hw * 1.05, my + ny * hw * 1.05); g.lineTo(tx, ty); g.lineTo(c.x, c.y); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(c.x - nx * hw, c.y - ny * hw); g.lineTo(mx - nx * hw * 1.05, my - ny * hw * 1.05); g.lineTo(tx, ty); g.lineTo(mx + nx * hw * 1.05, my + ny * hw * 1.05); g.lineTo(c.x + nx * hw, c.y + ny * hw); g.stroke(); if (q > 0.85) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; const gl = 9 + 4 * Math.sin(now / 120 + c.x); g.beginPath(); g.moveTo(tx - gl, ty); g.lineTo(tx + gl, ty); g.moveTo(tx, ty - gl); g.lineTo(tx, ty + gl); g.stroke(); g.restore(); } }
            // keep the impaled Frost Lance visibly embedded in the glacier until shatter!
            if (IC.impaled) {
              paintIceLance(g, lEnd.x - Math.cos(lAng) * 18, lEnd.y - Math.sin(lAng) * 18, lAng, lLen * 0.92, lWid * 0.92, tier, now);
            }
          });
          await tween(920, (k) => {
            IC.k = k;
            if (Math.random() < 0.85) E.emit({ x: r.left + rnd(0, r.width), y: r.top - 24, vx: rnd(-30, 30), vy: rnd(50, 140), g: 20, life: 900, s: rnd(3, 6), s1: 2, col: [255, 255, 255], col1: tier === 3 ? [190, 160, 255] : [170, 215, 255], drag: 0.99 });
            if (Math.random() < 0.55) E.emit({ x: r.left + rnd(0, r.width), y: r.bottom + 6, vx: rnd(-40, 40), vy: -rnd(20, 70), g: -10, life: 1100, s: rnd(28, 48), s1: rnd(60, 90), col: [210, 236, 255], col1: [170, 210, 250], add: false, a: 0.22, drag: 0.99 });
          });
          SND.play('crackle'); await wait(400);
          E.freeze(tier === 3 ? 130 : 110); SND.play('boom'); SND.play('impact');
          const nShards = tier === 3 ? 92 : tier === 2 ? 68 : 46;
          for (let i = 0; i < nShards; i++) { const px = r.left + rnd(0, r.width), py = r.top + rnd(0, r.height), an = Math.atan2(py - T.y, px - T.x), sp = rnd(180, 740); shards.push({ x: px, y: py, vx: Math.cos(an) * sp + rnd(-60, 60), vy: Math.sin(an) * sp - rnd(80, 320), rot: rnd(0, 6.28), vr: rnd(-8, 8), sz: rnd(8, 28), life: rnd(0.9, 1.65) }); }
          IC.k = 0; IC.impaled = 0;
          E.burst(T.x, T.y, 30 + tier * 14, { spd: [100, 420], life: [400, 860], s: [6, 13], col: [255, 255, 255], col1: tier === 3 ? [180, 155, 255] : [160, 215, 255], g: 100 });
          E.ring(T.x, T.y, 320 + tier * 50, tier === 3 ? [185, 210, 255] : [190, 230, 255], 560, 9 + tier); E.ring(T.x, T.y, 190, [255, 255, 255], 380, 5);
          if (tier === 3) { E.ring(T.x, T.y, 440, [150, 245, 255], 680, 7); for (let i = 0; i < 4; i++) E.bolt(T.x, T.y, T.x + rnd(-200, 200), T.y + rnd(-150, 150), { w: 4, ms: 260, branches: 2, col: [185, 240, 255] }); }
          flash(tier === 3 ? '#e4f0ff' : '#d6f0ff', tier === 3 ? 0.5 : 0.4, 340);
          shake(20 + (tier - 1) * 5, 620); punch(T.x, T.y, 1.07 + (tier - 1) * 0.025); popT(T.x, T.y, pen, tier === 3 ? '#d8e8ff' : '#bfe6ff', 200); hurt(tTile); release(tgt.id);
          setTimeout(dropIce, 1800);
          await wait(ti < shown.length - 1 ? 650 : 1500);
        } else if (style === 'cannon') {
          // Tier 1: single iron cannon. Tier 2: Twin Royal Broadside from both sides firing twin molten shells. Tier 3: Twin Imperial Siege cannons firing rapid salvo + colossal plasma shell.
          setDim(0.74);
          const dirx = T.x > W / 2 ? 1 : -1, cy = Math.min(H - 100, Math.max(140, T.y + 90));
          const guns = tier >= 2
            ? [{ dir: 1, cx: 72, ang: Math.atan2(T.y - (cy - 4), T.x - 72), rec: 0 }, { dir: -1, cx: W - 72, ang: Math.atan2(T.y - (cy - 4), T.x - (W - 72)), rec: 0 }]
            : [{ dir: dirx, cx: dirx > 0 ? 70 : W - 70, ang: Math.atan2(T.y - (cy - 4), T.x - (dirx > 0 ? 70 : W - 70)), rec: 0 }];
          const C = { off: 190, fuse: false, spin: 0 }, balls = [], cn0 = performance.now();
          const dropCn = E.layer((g) => {
            const now = performance.now() - cn0;
            for (const gn of guns) paintCannon(g, gn.cx - gn.dir * C.off, cy, gn.ang, gn.rec, C.spin * gn.dir, C.fuse, now, tier);
            for (const b of balls) {
              if (b.a <= 0) continue;
              const rad = b.r || 19;
              for (const [b2, al] of [[0.3, 0.18], [0.15, 0.3]]) { const bx2 = b.x - (b.x - b.px) * b2 * 4, by2 = b.y - (b.y - b.py) * b2 * 4; g.save(); g.globalAlpha = al; g.fillStyle = tier === 3 ? '#6b28cc' : tier === 2 ? '#b84010' : '#222'; g.beginPath(); g.arc(bx2, by2, rad * 0.9, 0, 6.283); g.fill(); g.restore(); }
              g.save(); const gr2 = g.createRadialGradient(b.x - rad * 0.3, b.y - rad * 0.35, 2, b.x, b.y, rad);
              if (tier === 3) { gr2.addColorStop(0, '#ffffff'); gr2.addColorStop(0.35, '#a8e8ff'); gr2.addColorStop(0.75, '#7c3aed'); gr2.addColorStop(1, '#1e0842'); }
              else if (tier === 2) { gr2.addColorStop(0, '#fff7cc'); gr2.addColorStop(0.38, '#ff9a24'); gr2.addColorStop(1, '#4a1206'); }
              else { gr2.addColorStop(0, '#d7dde8'); gr2.addColorStop(0.35, '#4b5566'); gr2.addColorStop(1, '#05070a'); }
              g.fillStyle = gr2; g.beginPath(); g.arc(b.x, b.y, rad, 0, 6.283); g.fill(); g.strokeStyle = tier >= 2 ? 'rgba(255,235,160,.65)' : 'rgba(255,255,255,.3)'; g.lineWidth = 1.6; g.stroke(); g.restore();
            }
          });
          SND.play('whistle');
          await tween(520, (k) => { C.off = 190 * (1 - ease(k)); C.spin = (1 - ease(k)) * 9; });
          const fuseXY = (gn) => { const fl = Math.cos(gn.ang) < 0 ? -1 : 1, lx = -10, ly = -46 * fl, ca = Math.cos(gn.ang), sa = Math.sin(gn.ang); return [gn.cx + lx * ca - ly * sa, cy - 4 + lx * sa + ly * ca]; };
          C.fuse = true;
          await tween(580, () => { for (const gn of guns) { const [fx, fy] = fuseXY(gn); E.burst(fx, fy, 2, { spd: [30, 140], life: [200, 420], s: [3, 6], col: [255, 240, 170], col1: tier === 3 ? [160, 80, 255] : [255, 110, 30], g: 120 }); } });
          C.fuse = false;
          const fireVolley = async (rSize, isFinal) => {
            const shotBalls = guns.map((gn) => {
              const mx = gn.cx + Math.cos(gn.ang) * 94, my = cy - 4 + Math.sin(gn.ang) * 94;
              E.flame(mx, my, Math.cos(gn.ang), Math.sin(gn.ang), 18, { spd: 580, spread: 0.32, size: [20, 46], life: [220, 460], col: tier === 3 ? [190, 235, 255] : [255, 235, 140], col1: tier === 3 ? [150, 60, 255] : [200, 40, 0] });
              E.smoke(mx, my, 10, { size: [44, 96] }); E.ring(mx, my, 110, tier === 3 ? [185, 230, 255] : [255, 220, 150], 360, 6);
              const b = { x: mx, y: my, px: mx, py: my, sx: mx, sy: my, a: 1, r: rSize, arc: Math.min(130, Math.hypot(T.x - mx, T.y - my) * 0.18) };
              balls.push(b); return { gn, b };
            });
            SND.play('boom'); flash(tier === 3 ? '#e2d0ff' : '#ffe3b0', 0.32, 200); shake(10, 280);
            const rc0 = performance.now();
            await tween(isFinal ? 540 : 340, (k) => {
              for (const { gn, b } of shotBalls) {
                gn.rec = 26 * Math.max(0, 1 - (performance.now() - rc0) / 260);
                b.px = b.x; b.py = b.y; b.x = b.sx + (T.x - b.sx) * k; b.y = b.sy + (T.y - b.sy) * k - b.arc * 4 * k * (1 - k);
                E.smoke(b.x, b.y, 1, { size: [12, 26], life: [320, 560] });
                if (Math.random() < 0.7) E.emit({ x: b.x, y: b.y, vx: rnd(-30, 30), vy: rnd(-30, 30), g: 100, life: 300, s: 4 + tier, s1: 0, col: tier === 3 ? [180, 240, 255] : [255, 210, 110], col1: tier === 3 ? [140, 50, 255] : [255, 70, 10] });
              }
            });
            for (const { gn, b } of shotBalls) { b.a = 0; gn.rec = 0; }
            if (!isFinal) { E.explosion(T.x, T.y, 1.15, tier === 3 ? [[200, 150, 255], [110, 40, 230], [160, 240, 255]] : null); shake(14, 240); hurt(tTile); SND.play('impact'); }
          };
          if (tier === 3) await fireVolley(16, false);
          await fireVolley(tier === 3 ? 28 : tier === 2 ? 23 : 19, true);
          E.freeze(tier === 3 ? 130 : 110); flash(tier === 3 ? '#e8d4ff' : '#fff0c8', tier === 3 ? 0.68 : 0.6, 400);
          E.explosion(T.x, T.y, tier === 3 ? 2.4 : tier === 2 ? 2.05 : 1.7, tier === 3 ? [[210, 150, 255], [115, 30, 235], [255, 225, 130]] : null);
          E.burst(T.x, T.y, 24 + tier * 10, { spd: [140, 600], life: [600, 1200], s: [6, 14], col: [90, 76, 68], col1: [30, 26, 24], g: 800, add: false });
          E.ring(T.x, T.y, 320 + tier * 50, [255, 255, 255], 540, 9); E.ring(T.x, T.y, 210 + tier * 35, tier === 3 ? [190, 140, 255] : [255, 180, 80], 460, 7);
          shake(22 + (tier - 1) * 5, 660); punch(T.x, T.y, 1.1 + (tier - 1) * 0.025, 440); popT(T.x, T.y, pen, tier === 3 ? '#d8b4ff' : '#ffb02e', 300); hurt(tTile); scorch(tTile, 'rgba(30,10,0,.5)'); SND.play('impact'); release(tgt.id);
          await wait(500);
          await tween(400, (k) => { C.off = 200 * k; C.spin = -k * 6; });
          dropCn();
          await wait(ti < shown.length - 1 ? 300 : 900);
        } else if (style === 'ufo') {
          // Tier 1: sleek saucer. Tier 2: Crimson-Gold Dreadnought with twin wing plasma lances. Tier 3: Galactic Mothership flanked by 2 escort drones + triple orbital hyper-cannons.
          SND.play('whistle'); setDim(0.9);
          const uBoost = tier === 3 ? 1.32 : tier === 2 ? 1.16 : 1;
          const uPad = tier === 3 ? Math.min(155, W * 0.42) : tier === 2 ? Math.min(108, W * 0.3) : 0;
          const uxGoal = uPad ? Math.min(W - uPad, Math.max(uPad, T.x)) : T.x;
          const uy = Math.max(tier === 3 ? 138 : 118, T.y - 205), U = { x: T.x + (T.x > W / 2 ? -1 : 1) * W * 0.65, y: -140, b: 0, f: 1, ang: 0, lock: 0, ch: 0, dx: 0, dy: -300, sc: 0.7, rot: 0 }, ut0 = performance.now();
          const dropUfo = E.trailLayer((g) => {
            const now = performance.now() - ut0;
            if (tier === 3) {
              const ex = Math.min(112 * U.sc * uBoost, W * 0.34), bob = Math.sin(now * 0.008) * 10;
              paintUfo(g, U.dx - ex, U.dy + 26 + bob, U.sc * 0.52, U.rot * 0.8 - 6, now + 300, U.ch, 2);
              paintUfo(g, U.dx + ex, U.dy + 26 - bob, U.sc * 0.52, U.rot * 0.8 + 6, now + 600, U.ch, 2);
            }
            g.save(); sqs(g, U, U.dx, U.dy, 0.6); paintUfo(g, U.dx, U.dy, U.sc * 1.2 * uBoost, U.rot, now, U.ch, tier); g.restore();
          });
          const cardBox = () => (tTile.querySelector('.tcards') || tTile).getBoundingClientRect();
          const bm0 = tier === 3 ? '210,165,255' : tier === 2 ? '255,220,130' : '190,255,230';
          const bm1 = tier === 3 ? '120,235,255' : tier === 2 ? '255,145,70' : '120,255,200';
          const dropBm = E.layer((g) => {
            if (U.b <= 0.01) return;
            const rr = cardBox(), by2 = U.dy + 24 * U.sc * 1.2 * uBoost, ex = rr.left + rr.width / 2, ey = rr.bottom + 4, al = U.f * U.b, now = performance.now();
            let tx = ex, hw = rr.width / 2 + 12 + (tier - 1) * 10;
            if (U.lock < 1) { tx = ex + Math.sin(U.ang) * W * 0.5 * (1 - U.lock); hw = 60 + (hw - 60) * U.lock; }
            const top = 22 * U.sc * 1.2 * uBoost, ty = ey;
            g.save(); g.globalCompositeOperation = 'lighter';
            for (const [wk, a0] of [[1, 0.16], [0.72, 0.19], [0.42, 0.24]]) {
              const lt = U.dx - top * wk, rt = U.dx + top * wk, lb = tx - hw * wk, rb = tx + hw * wk;
              const gr = g.createLinearGradient(0, by2, 0, ty); gr.addColorStop(0, `rgba(${bm0},${a0 * 1.6 * al})`); gr.addColorStop(0.7, `rgba(${bm1},${a0 * al})`); gr.addColorStop(1, `rgba(${bm1},${a0 * 0.5 * al})`);
              g.fillStyle = gr; g.beginPath(); g.moveTo(lt, by2); g.lineTo(rt, by2); g.lineTo(rb, ty); g.lineTo(lb, ty); g.closePath(); g.fill();
            }
            for (let i = 0; i < 5 + tier; i++) {
              const ph = ((now / 900 + i / (5 + tier)) % 1), y = ty - ph * (ty - by2), w2 = hw + (top - hw) * ph, x2 = tx + (U.dx - tx) * ph;
              g.strokeStyle = `rgba(${bm0},${0.45 * (1 - ph) * al})`; g.lineWidth = 2 + (tier - 1) * 0.5; g.beginPath(); g.ellipse(x2, y, w2, Math.max(2, w2 * 0.16), 0, 0, 6.283); g.stroke();
            }
            const pool = g.createRadialGradient(tx, ty, 0, tx, ty, hw * 1.35); pool.addColorStop(0, `rgba(${bm0},${0.48 * al})`); pool.addColorStop(1, `rgba(${bm1},0)`); g.fillStyle = pool; g.beginPath(); g.ellipse(tx, ty, hw * 1.35, hw * 0.3, 0, 0, 6.283); g.fill();
            g.restore();
          });
          await tween(760, (k) => { const e = ease(k); U.x = U.x + (uxGoal - U.x) * 0.15; U.y = -140 + (uy + 140) * e; U.dx = U.x; U.dy = U.y + Math.sin(k * 14) * 6; U.sc = 0.6 + 0.45 * e; U.rot = Math.sin(k * 10) * 7; jitter(3 * k); });
          jitter(0); SND.play('boom'); shake(10 + tier * 2, 420); E.ring(U.dx, U.dy + 40, 260 + tier * 40, tier === 3 ? [190, 140, 255] : tier === 2 ? [255, 200, 95] : [150, 255, 210], 640, 6 + tier);
          SND.play('beep'); U.b = 0.01;
          await tween(1000, (k) => { U.b = Math.min(1, k * 6); U.ang = k * 9; U.lock = k > 0.72 ? Math.min(1, (k - 0.72) / 0.28) : 0; U.dx = U.x + Math.sin(k * 16) * 7; U.dy = uy + Math.sin(k * 11) * 5; });
          U.lock = 1; SND.play('chime'); { const cb = cardBox(); E.ring(cb.left + cb.width / 2, cb.bottom, 150 + tier * 25, tier === 3 ? [160, 235, 255] : [160, 255, 215], 520, 4 + tier); }
          const liftGlow = tier === 3 ? '#c084ff' : tier === 2 ? '#ffb84d' : '#7dffc8';
          try { tTile.animate([{ transform: 'none', filter: 'none' }, { transform: 'translateY(-30px) rotate(-4deg)', filter: `brightness(1.3) drop-shadow(0 0 16px ${liftGlow})`, offset: .2 }, { transform: 'translateY(-54px) rotate(6deg)', filter: `brightness(1.5) drop-shadow(0 0 28px ${liftGlow})`, offset: .6 }, { transform: 'translateY(-48px) rotate(-5deg)', filter: `brightness(1.65) drop-shadow(0 0 34px ${liftGlow})` }], { duration: 1100, easing: 'ease-in-out' }); } catch {}
          await tween(1100, (k) => {
            U.dx = U.x + Math.sin(k * 20) * 6; U.dy = uy + Math.sin(k * 13) * 5; U.ch = Math.max(0, (k - 0.35) / 0.65);
            for (let i = 0; i < 2 + tier; i++) { const cb = cardBox(), a = rnd(0, 6.283), rr = cb.width * rnd(0.35, 0.6), cx2 = cb.left + cb.width / 2, cy2 = cb.bottom - 6; E.emit({ x: cx2 + Math.cos(a) * rr, y: cy2 + rnd(-6, 6), vx: -Math.sin(a) * 160, vy: -rnd(160, 340), g: 0, life: rnd(500, 900), s: rnd(3, 7), s1: 1, col: tier === 3 ? [210, 180, 255] : tier === 2 ? [255, 225, 140] : [210, 255, 235], col1: tier === 3 ? [90, 225, 255] : tier === 2 ? [255, 100, 35] : [60, 230, 160], drag: 0.99 }); }
            if (k > 0.55 && Math.random() < 0.55) { const cb = cardBox(); E.bolt(U.dx + rnd(-40, 40), U.dy + 30, cb.left + rnd(0, cb.width), cb.top + rnd(0, cb.height), { w: 3 + tier, ms: 140, branches: 1, col: tier === 3 ? [160, 235, 255] : tier === 2 ? [255, 200, 90] : [150, 255, 210] }); }
            jitter(2 * k);
          });
          jitter(0);
          E.freeze(tier === 3 ? 130 : 110); SND.play('thunder'); SND.play('boom'); flash(tier === 3 ? '#e2d0ff' : tier === 2 ? '#ffe4b0' : '#d4ffee', tier === 3 ? 0.42 : 0.25, 300); U.ch = 1;
          { const cb = cardBox(), cx = cb.left + cb.width / 2, cy = cb.top + cb.height / 2, bMain = tier === 3 ? [190, 130, 255] : tier === 2 ? [255, 185, 65] : [110, 255, 190];
            for (let i = 0; i < 3; i++) E.beam(U.dx, U.dy + 30, cx, cy, { w: (46 + tier * 10) - i * 15, col: i % 2 ? [255, 255, 255] : bMain, ms: 300 });
            E.bolt(U.dx, U.dy + 30, cx, cy, { w: 8 + tier * 2, ms: 440, branches: 4 + tier, col: tier === 3 ? [150, 240, 255] : bMain });
            if (tier >= 2) {
              const span = (tier === 3 ? 112 : 76) * U.sc * uBoost;
              E.beam(U.dx - span, U.dy + 28, cx, cy, { w: tier === 3 ? 24 : 16, col: tier === 3 ? [140, 240, 255] : [255, 140, 60], ms: 280 });
              E.beam(U.dx + span, U.dy + 28, cx, cy, { w: tier === 3 ? 24 : 16, col: tier === 3 ? [140, 240, 255] : [255, 140, 60], ms: 280 });
            }
          }
          const uPal = tier === 3 ? [[195, 135, 255], [90, 35, 225], [140, 240, 255]] : tier === 2 ? [[255, 195, 75], [220, 45, 25], [255, 230, 140]] : null;
          E.explosion(T.x, T.y, 1.5 + (tier - 1) * 0.45, uPal); E.burst(T.x, T.y, 60 + tier * 15, { spd: [160, 720], life: [600, 1300], s: [4, 11], col: [235, 255, 245], col1: tier === 3 ? [150, 70, 255] : tier === 2 ? [255, 110, 30] : [30, 200, 130], g: 160 });
          for (const [rr, c, w, ms] of [[340 + tier * 50, tier === 3 ? [170, 235, 255] : tier === 2 ? [255, 200, 90] : [150, 255, 210], 9 + tier, 600], [220, [255, 255, 255], 6, 460], [120, tier === 3 ? [200, 140, 255] : [100, 255, 190], 4, 340]]) E.ring(T.x, T.y, rr, c, ms, w);
          shake(26 + (tier - 1) * 5, 720); punch(T.x, T.y, 1.1 + (tier - 1) * 0.025, 460); popT(T.x, T.y, pen, tier === 3 ? '#d4b8ff' : tier === 2 ? '#ffd27a' : '#9dffd0', 220); hurt(tTile); scorch(tTile, 'rgba(0,40,20,.55)'); release(tgt.id);
          await wait(300);
          E.ring(U.dx, U.dy, 300 + tier * 40, [200, 255, 230], 520, 5); SND.play('swoop');
          await tween(520, (k) => { U.ch = 1 - k; U.f = 1 - k; U.b = 1 - k; const e = k * k; U.dx += 34; U.dy -= 38 * e * 3; E.speed(U.dx, U.dy, 1, -1, 3); });
          dropBm(); dropUfo();
          await wait(ti < shown.length - 1 ? 400 : 1100);
        } else {
          // comet — Tier 1: blazing orange comet. Tier 2: Hyper Blue-White Twin-Core Comet. Tier 3: Supernova Starfall (magenta-gold dwarf star + double detonation).
          const cBoost = tier === 3 ? 1.42 : tier === 2 ? 1.22 : 1;
          const cm = { x: -999, y: -999, s: 0.5, a: 0, k: 0 }, sh = mk(`width:240px;height:240px;margin:-120px 0 0 -120px;border-radius:50%;background:radial-gradient(circle, rgba(0,0,0,.75), transparent 70%);opacity:0`), warn = mk(`inset:0;width:100vw;height:100vh;background:radial-gradient(circle at ${T.x}px ${T.y}px, rgba(255,60,40,.0), ${tier === 3 ? 'rgba(180,60,255,.32)' : tier === 2 ? 'rgba(60,180,255,.3)' : 'rgba(255,40,30,.28)'});opacity:0`);
          const sx = Math.min(W + 30, T.x + W * 0.62), sy = Math.max(-40, T.y - H * 0.7);
          const cdx = sx - T.x, cdy = sy - T.y, cl2 = Math.hypot(cdx, cdy) || 1, ux = cdx / cl2, uy = cdy / cl2;
          const cTails = tier === 3
            ? [[58, '190,80,255', 0.62], [38, '255,130,210', 0.78], [18, '255,250,235', 0.96]]
            : tier === 2
              ? [[52, '60,170,255', 0.6], [34, '145,235,255', 0.78], [16, '255,255,255', 0.95]]
              : [[46, '255,120,30', 0.55], [30, '255,190,80', 0.7], [14, '255,250,220', 0.9]];
          const dropComet = E.trailLayer((g) => {
            if (cm.a <= 0) return; const sc = cm.s * cBoost, tail = 380 * sc, nx = -uy, ny = ux; g.globalAlpha = cm.a; g.globalCompositeOperation = 'lighter';
            for (const [wd, c0, al] of cTails) { const gr = g.createLinearGradient(cm.x, cm.y, cm.x + ux * tail, cm.y + uy * tail); gr.addColorStop(0, `rgba(${c0},${al})`); gr.addColorStop(1, `rgba(${c0},0)`); g.fillStyle = gr; g.beginPath(); g.moveTo(cm.x + nx * wd * sc * 0.5, cm.y + ny * wd * sc * 0.5); g.lineTo(cm.x + ux * tail, cm.y + uy * tail); g.lineTo(cm.x - nx * wd * sc * 0.5, cm.y - ny * wd * sc * 0.5); g.closePath(); g.fill(); }
            if (tier === 3) {
              // glowing planetary halo ring around the supernova comet
              g.save(); g.translate(cm.x, cm.y); g.rotate(cm.k * 6); g.strokeStyle = 'rgba(255,225,130,.75)'; g.lineWidth = 3 * sc; g.beginPath(); g.ellipse(0, 0, 62 * sc, 20 * sc, 0.3, 0, 6.283); g.stroke(); g.restore();
            }
            const hr = 54 * sc, og = g.createRadialGradient(cm.x, cm.y, 0, cm.x, cm.y, hr);
            if (tier === 3) { og.addColorStop(0, 'rgba(255,255,255,1)'); og.addColorStop(0.32, 'rgba(255,200,255,.95)'); og.addColorStop(0.68, 'rgba(170,70,255,.6)'); og.addColorStop(1, 'rgba(90,20,200,0)'); }
            else if (tier === 2) { og.addColorStop(0, 'rgba(255,255,255,1)'); og.addColorStop(0.32, 'rgba(165,240,255,.95)'); og.addColorStop(0.68, 'rgba(55,155,255,.6)'); og.addColorStop(1, 'rgba(20,70,220,0)'); }
            else { og.addColorStop(0, 'rgba(255,255,240,1)'); og.addColorStop(0.3, 'rgba(255,214,120,.95)'); og.addColorStop(0.65, 'rgba(255,110,30,.55)'); og.addColorStop(1, 'rgba(255,60,10,0)'); }
            g.fillStyle = og; g.beginPath(); g.arc(cm.x, cm.y, hr, 0, 6.283); g.fill();
            g.globalCompositeOperation = 'source-over'; const rk = g.createRadialGradient(cm.x - 5 * sc, cm.y - 6 * sc, 2, cm.x, cm.y, 24 * sc);
            if (tier === 3) { rk.addColorStop(0, '#ffffff'); rk.addColorStop(0.5, '#e879f9'); rk.addColorStop(1, '#581c87'); }
            else if (tier === 2) { rk.addColorStop(0, '#ffffff'); rk.addColorStop(0.5, '#60d6ff'); rk.addColorStop(1, '#1d4ed8'); }
            else { rk.addColorStop(0, '#fff2c4'); rk.addColorStop(0.5, '#ff9a3a'); rk.addColorStop(1, '#a83a10'); }
            g.fillStyle = rk; g.beginPath(); g.arc(cm.x, cm.y, 22 * sc, 0, 6.283); g.fill();
          });
          SND.play('swoop');
          const cf0 = tier === 3 ? [255, 210, 255] : tier === 2 ? [175, 245, 255] : [255, 235, 140];
          const cf1 = tier === 3 ? [160, 45, 255] : tier === 2 ? [40, 120, 255] : [200, 40, 0];
          await tween(1700, (k) => {
            const e = Math.pow(k, 1.7); cm.k = k;
            const x = sx + (T.x - sx) * e, y = sy + (T.y - sy) * e;
            cm.x = x; cm.y = y; cm.s = 0.5 + 0.9 * e; cm.a = Math.min(1, k * 5);
            sh.style.opacity = String(0.95 * Math.min(1, k * 1.4)); sh.style.transform = `translate(${T.x}px,${T.y}px) scale(${(0.25 + 1.0 * e) * cBoost})`; warn.style.opacity = String(0.6 + 0.4 * Math.sin(k * 22));
            E.flame(x + ux * 30, y + uy * 30, ux, uy, 5 + tier * 2, { spd: 200, spread: 0.45, size: [16, 44], life: [500, 900], col: cf0, col1: cf1 }); E.burst(x, y, 1 + (tier - 1), { spd: [40, 180], life: [400, 800], s: [3, 8], col: cf0, col1: cf1, g: 120 });
            jitter((6 + tier * 2) * e);
          });
          jitter(0); dropComet(); sh.remove(); warn.remove();
          flash(tier === 3 ? '#f0d4ff' : tier === 2 ? '#d4f4ff' : '#fff', tier === 3 ? 0.72 : 0.6, 440); E.freeze(tier === 3 ? 135 : 110); await wait(110);
          const cmPal = tier === 3 ? [[230, 150, 255], [130, 30, 240], [255, 225, 130]] : tier === 2 ? [[140, 235, 255], [35, 95, 240], [210, 250, 255]] : null;
          E.explosion(T.x, T.y, tier === 3 ? 2.6 : tier === 2 ? 2.25 : 2, cmPal);
          E.burst(T.x, T.y, 28 + tier * 10, { spd: [160, 640], life: [700, 1300], s: [6, 15], col: [150, 120, 100], col1: [40, 30, 30], g: 900, add: false });
          E.ring(T.x, T.y, 300 + tier * 60, [255, 255, 255], 540, 9); E.smoke(T.x, T.y, 18 + tier * 4, { size: [40, 90] });
          if (tier === 3) {
            E.ring(T.x, T.y, 460, [255, 215, 130], 720, 10);
            setTimeout(() => { if (!skipped()) { E.explosion(T.x, T.y, 1.8, [[255, 220, 130], [190, 70, 255], [150, 240, 255]]); SND.play('boom'); } }, 220);
          }
          shake(24 + (tier - 1) * 6, 720); punch(T.x, T.y, 1.1 + (tier - 1) * 0.03, 460); popT(T.x, T.y, pen, tier === 3 ? '#f0b8ff' : tier === 2 ? '#9ae8ff' : '#ffc247', 300); hurt(tTile); scorch(tTile, 'rgba(30,10,0,.5)'); SND.play('boom'); SND.play('impact'); release(tgt.id);
          await wait(ti < shown.length - 1 ? 900 : 1500);
        }
      }
    };
    if (anchoredStrikes) {
      for (let ti = 0; ti < shown.length; ti++) await strike(ti);
    } else await Promise.all(shown.map(async (_, ti) => { await wait(ti * 450); await strike(ti); }));
    targets.slice(3).forEach((e) => release(e.id));
    dimEl.style.transition = 'opacity 1.1s cubic-bezier(.4,0,.2,1)'; setDim(0); cap.classList.remove('on');
    await wait(1150);
    E.stop(); fx.remove();
    { const y = window.scrollY; if (app) { app.style.transform = ''; } if (st) render(); window.scrollTo(0, y); }   // show the verdict chip and the results list, staying where we are
  } catch (err) {
    console.error('showdown', err);
    if (E) E.stop(); releaseAll(); document.querySelector('.atkfx')?.remove(); const a = document.getElementById('app'); if (a) { a.style.transform = ''; a.style.transformOrigin = ''; } if (st) render();
  }
}

// a dead heat: two creatures set off from the two ends of the table, meet in the middle and clash, then it is settled with a handshake
async function runClash(res) {
  const W = window.innerWidth, H = window.innerHeight;
  const pairs = [['dragon', 'eagle'], ['wolf', 'kitsune'], ['katana', 'swords'], ['ice', 'comet']];
  const pair = pairs[(st.round * 3 + res.row) % pairs.length];
  const tiles = [...document.querySelectorAll('.stage .tile[data-pid]')];
  const blocked = !!document.querySelector('.guide-ov, .avbig, .arov') || document.hidden || tiles.length < 2;
  if (reduceFx()) { atkHeld.delete('tie:' + res.row); return; }
  const fx = el('div', { class: 'atkfx' }); document.body.append(fx);
  const E = atkEngine(fx);
  const { tween, wait } = battleTimeline(fx, E);
  const cap = el('div', { class: 'atkcap' }, t('atkClash')); fx.append(cap);
  const ease = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const mk = (css, html = '') => { const d = el('i', { class: 'atkbit' }); d.style.cssText = css; if (html) d.innerHTML = html; fx.append(d); return d; };
  const anim = (n, f, o) => { try { return n.animate(f, o); } catch { return null; } };
  const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - H);
  const docY = (n) => { const r = n.getBoundingClientRect(); return r.top + window.scrollY + r.height / 2; };
  const arenaEl = tableMode() ? document.querySelector('.stage.armode .arena') : null;
  const feltEl = arenaEl && arenaEl.querySelector('.arfelt');
  const feltRect = feltEl ? feltEl.getBoundingClientRect() : null;
  const onTable = !!(arenaEl && feltRect && feltRect.width > 0 && feltRect.top >= 0 && feltRect.bottom <= H);
  let scrollNow = window.scrollY;
  const follow = (y, rate = 0.2) => { if (onTable) return; const want = Math.max(0, Math.min(maxScroll(), y - H * 0.45)); scrollNow += (want - scrollNow) * rate; window.scrollTo(0, scrollNow); };
  const spark = (x, y, n, cols, spd = 180, life = 700, size = [4, 9]) => E.burst(x, y, n, { spd: [spd * 0.4, spd * 1.3], life: [life * 0.6, life * 1.2], s: [size[0], size[1] * 1.8], col: [255, 230, 160], col1: [255, 110, 30], g: 80 });
  const ring = (x, y, col, sz = 140, ms = 560) => E.ring(x, y, sz * 1.15, [255, 235, 180], ms, 7);
  const shakeAll = () => { try { document.getElementById('app')?.animate([{ transform: 'none' }, { transform: 'translate(-8px,5px)' }, { transform: 'translate(8px,-4px)' }, { transform: 'translate(-5px,3px)' }, { transform: 'translate(3px)' }, { transform: 'none' }], { duration: 440 }); } catch {} };
  const cx = W / 2, cy = H * .5;
  // Use the same illustrated summons as the main attacks, facing each other.
  const duel = { ax: -80, ay: cy, bx: W + 80, by: cy, s: .5 };
  const stopDuel = E.layer((g) => {
    paintFuseAgent(g, pair[0], duel.ax, duel.ay, 0, duel.s, E.now());
    g.translate(duel.bx, duel.by); g.scale(-1, 1);
    paintFuseAgent(g, pair[1], 0, 0, 0, duel.s, E.now());
  });
  SND.play('roar');
  try {
    let first = null, last = null;
    if (!blocked) {
      first = tiles[0]; last = tiles[tiles.length - 1];
      const midY = (docY(first) + docY(last)) / 2;
      if (!onTable) { await panAttackCamera(docY(first), H, tween); scrollNow = window.scrollY; }
      anim(first, [{ boxShadow: '0 0 0 0 rgba(255,207,64,0)' }, { boxShadow: '0 0 0 4px rgba(255,207,64,.95), 0 0 46px rgba(255,207,64,.8)', offset: .4 }, { boxShadow: '0 0 0 0 rgba(255,207,64,0)' }], { duration: 800 });
      anim(last, [{ boxShadow: '0 0 0 0 rgba(255,207,64,0)' }, { boxShadow: '0 0 0 4px rgba(255,207,64,.95), 0 0 46px rgba(255,207,64,.8)', offset: .4 }, { boxShadow: '0 0 0 0 rgba(255,207,64,0)' }], { duration: 800 });
      cap.classList.add('on');
      const fr0 = first.getBoundingClientRect(), lr0 = last.getBoundingClientRect();
      const ax0 = onTable ? fr0.left + fr0.width / 2 : W * 0.18, ay0 = onTable ? fr0.top + fr0.height / 2 : docY(first) - scrollNow;
      const bx0 = onTable ? lr0.left + lr0.width / 2 : W * 0.82, by0 = onTable ? lr0.top + lr0.height / 2 : H + 60;
      SND.play('swoop');
      await tween(1050, (k) => {
        const e = ease(k);
        follow(docY(first) + (midY - docY(first)) * e, 0.2);   // the screen travels from the top of the table to its middle
        const ax = ax0 + (cx - 34 - ax0) * e, ay = Math.max(40, ay0 + (cy - ay0) * e) + Math.sin(k * 8) * 10;
        const bx = bx0 + (cx + 34 - bx0) * e, by = by0 + (cy - by0) * e + Math.sin(k * 8 + 2) * 10;
        Object.assign(duel, { ax, ay, bx, by, s: .5 + Math.min(1, k * 3) * .72 });
        if (Math.random() < 0.6) { spark(ax, ay + 8, 1, ['#ffd23f', '#ff9a1f'], 30, 450, [6, 12]); spark(bx, by + 8, 1, ['#9fd2ff', '#fff'], 30, 450, [6, 12]); }
      });
      stopDuel(); attackBreak(E, cx, cy, '#ffd369', 2);
      SND.play('clash');
      const flash = mk('inset:0;width:100vw;height:100vh;background:#fff'); anim(flash, [{ opacity: .4 }, { opacity: 0 }], { duration: 320, fill: 'forwards' });
      E.freeze(90); E.explosion(cx, cy, 1.5); E.ring(cx, cy, 300, [160, 210, 255], 560, 8); for (let i = 0; i < 3; i++) E.bolt(cx + (Math.random() - 0.5) * 60, cy + (Math.random() - 0.5) * 60, cx + (Math.random() - 0.5) * 360, cy + (Math.random() - 0.5) * 360, { w: 5, ms: 340, branches: 2 }); shakeAll();
      const word = mk('font:900 italic clamp(28px,8vmin,46px) Inter,sans-serif;color:white;text-shadow:0 3px 0 #a16810,0 0 18px #ffa923;white-space:nowrap;width:200px;text-align:center;z-index:9');
      word.textContent = t('tie');
      anim(word, [{ transform: `translate(${cx - 100}px,${cy - 120}px) scale(.2) rotate(-8deg)`, opacity: 0 }, { transform: `translate(${cx - 100}px,${cy - 120}px) scale(1.25) rotate(-4deg)`, opacity: 1, offset: .35 }, { transform: `translate(${cx - 100}px,${cy - 130}px) scale(1) rotate(-4deg)`, opacity: 1, offset: .75 }, { transform: `translate(${cx - 100}px,${cy - 150}px) scale(1.05)`, opacity: 0 }], { duration: 1100, fill: 'forwards' });
      await wait(650);
      // settled: a handshake and a gold pulse over the whole table (or center felt)
      const hs = mk('font-size:64px;line-height:1', '🤝'); anim(hs, [{ transform: `translate(${cx - 32}px,${cy}px) scale(.2)`, opacity: 0 }, { transform: `translate(${cx - 32}px,${cy - 20}px) scale(1.2)`, opacity: 1, offset: .4 }, { transform: `translate(${cx - 32}px,${cy - 60}px) scale(1)`, opacity: 0 }], { duration: 1000, fill: 'forwards' });
      spark(cx, cy, 16, ['#ffd23f', '#ff8fb8', '#7be08f', '#9fd2ff'], 200, 1100, [5, 9]);
      document.querySelectorAll('.stage .tile, .stage.armode .arfelt').forEach((n) => anim(n, [{ boxShadow: '0 0 0 0 rgba(255,207,64,0)' }, { boxShadow: '0 0 0 3px rgba(255,207,64,.85), 0 0 26px rgba(255,207,64,.55)', offset: .4 }, { boxShadow: '0 0 0 0 rgba(255,207,64,0)' }], { duration: 900 }));
      SND.play('tie');
      await wait(700);
    } else {   // a screen is in the way: a quick clash across the foreground
      cap.remove();
      await tween(700, (k) => {
        const e = ease(k);
        duel.ax = -60 + (cx + 30) * e; duel.bx = W - duel.ax;
        duel.ay = duel.by = H * .3 + 32; duel.s = 1;
      });
      stopDuel();
      SND.play('clash'); ring(cx, H * 0.3 + 32, '#fff', 160, 500); spark(cx, H * 0.3 + 32, 22, ['#ffd23f', '#fff', '#9fd2ff'], 220); shakeAll();
      SND.play('tie');
      await wait(500);
    }
  } catch (e) { /* the verdict follows anyway */ }
  await wait(300); E.stop(); fx.remove();
  atkHeld.delete('tie:' + res.row);
  { const y = window.scrollY; if (st) render(); window.scrollTo(0, y); }   // now the verdict chip and the results list may show
}
function showResult(r, view, elapsed = 0) {
  // close any open table overview / seat peek so the player sees the live reveal and battle
  document.querySelectorAll('.arov').forEach((o) => { if (typeof o.close === 'function') o.close(); else o.remove(); });
  // the row turns over and the cards tear first; the verdict then eases in over them
  const at = (ms) => Math.max(0, ms - elapsed);
  const sched = (fn, ms) => (typeof arTimeout === 'function' ? arTimeout(fn, ms) : setTimeout(fn, ms));
  // the animated table turns the cards over one by one (best first); everything after waits for the last card
  const plan = tableMode() && revealPlan && revealPlan.round === view.round && revealPlan.row === r.row && !reduceFx() ? revealPlan : null;
  const cas = plan ? Math.max(0, plan.end - 700) : cascadeOf(r.entries.length);
  if (plan) {
    arSounds(plan, elapsed);
    sched(() => {   // bring the table into view for the reveal
      const a = document.querySelector('.stage.armode .arena'); if (!a) return;
      const r0 = a.getBoundingClientRect();
      if (r0.top < 0 || r0.bottom > window.innerHeight) window.scrollTo({ top: Math.max(0, r0.top + window.scrollY - Math.max(8, (window.innerHeight - r0.height) / 2)), behavior: 'smooth' });
    }, 40);
  }
  else {
    if (elapsed < 300) SND.play('flip');
    for (let i = 1; i < r.entries.length && i * CASCADE_STEP <= CASCADE_MAX; i++) sched(() => SND.play('tick'), at(i * CASCADE_STEP));   // the drumroll
    if (r.entries.some((e) => e.as)) sched(() => SND.play('morph'), at(520 + cas));
  }
  const late = plan ? 1500 + plan.end : 1500;   // a phone that hears late still gets the strike while the table is turning over
  const showdown = !r.tie && r.losers.length && elapsed < late && !reduceFx();
  const clashing = r.tie && elapsed < late && !reduceFx() && r.entries.length >= 2;
  if (showdown) SND.loadSamples(ATK_SAMPLES); // decode during the flip, before the opening sound
  if (plan || showdown || clashing) arSetBusy(true, (plan ? plan.end : 0) + 16000);   // background loops hold still for the show
  if (r.tie && !clashing) sched(() => SND.play('tie'), at(380 + cas));
  else if (!showdown && !clashing) sched(() => SND.play('tear'), at(520 + cas));   // with a showdown the tear happens when the creature lands
  const goShowdown = () => {
    if (!st || st.round !== view.round) return;
    revealPlan = null; revealSkipFn = null;
    runShowdown(r).then(() => buildResult(r, view, 0));
  };
  const goClash = () => {
    if (!st || st.round !== view.round) return;
    revealPlan = null; revealSkipFn = null;
    runClash(r).then(() => buildResult(r, view, 0));
  };
  const goVerdict = () => {
    if (!st || st.round !== view.round) return;
    revealPlan = null; revealSkipFn = null;
    buildResult(r, view, Math.max(0, elapsed - 950 - cas));
  };
  if (showdown) {   // the strongest hand's creature strikes the weakest first, then the verdict
    r.losers.forEach((id) => atkHeld.add(id));
    if (plan) revealSkipFn = () => { if (st) render(); goShowdown(); };
    sched(goShowdown, at(700 + cas));
    return;
  }
  if (clashing) {
    atkHeld.add('tie:' + r.row);
    if (plan) revealSkipFn = () => { if (st) render(); goClash(); };
    sched(goClash, at(700 + cas));
    return;
  }
  if (plan) revealSkipFn = () => { if (st) render(); goVerdict(); };
  sched(goVerdict, at(950 + cas));
}

function buildResult(r, view, late = 0) {
  arSetBusy(false);
  document.querySelector('.resfx')?.remove();
  const meId = (view || st).meId;
  const names = loserNames(r);
  const iLose = !r.tie && r.losers.includes(meId);
  const others = r.losers.filter((id) => id !== meId).map((id) => r.entries.find((e) => e.id === id).name);
  const penalty = r.tie ? el('div', { class: 'respen big none' }, t('noPenalty')) : el('div', { class: 'respen big' }, el('small', {}, t('penalty')), '×' + r.penalty);
  const cm = commentFor(r);
  const extra = [cm ? el('div', { class: 'resextra' }, '🎙️ ' + cm) : '', r.hits && r.hits.length ? el('div', { class: 'resextra hit' }, t('cmCalled', { names: r.hits.join(', '), wp: r.wp || st.predWp || 3 })) : '', r.misses && r.misses.length ? el('div', { class: 'resextra miss' }, t('cmMissed', { names: r.misses.join(', '), pen: st.predPen || 1 })) : ''];
  const onArena = tableMode() && !!document.querySelector('.stage.armode .arena');
  let box;
  if (onArena) {
    // in Animated Table mode, show a sleek floating verdict ribbon so the torn cards in your hands and the reacting table stay visible behind it
    box = iLose
      ? el('div', { class: 'resbox armode-box youlose' },
          el('div', { class: 'rf-k' }, t('rowN', { n: r.row + 1 })),
          el('div', { class: 'resnames youlose' }, t('youLose')),
          others.length ? el('div', { class: 'resk' }, t('alongWith', { names: others.join(' · ') })) : '',
          penalty, ...extra)
      : el('div', { class: 'resbox armode-box' },
          el('div', { class: 'rf-k' }, t('rowN', { n: r.row + 1 })),
          r.tie ? '' : el('div', { class: 'resk' }, t(names.length > 1 ? 'losers' : 'loser')),
          el('div', { class: 'resnames' }, r.tie ? t('tie') : names.join(' · ')),
          penalty, ...extra);
  } else {
    // classic mode: the same torn / safe tiles as the stage, inside the pop-up (you first), sized so they all fit on screen
    const k = r.entries[0].cards.length, n = r.entries.length;
    const availW = Math.min(window.innerWidth * 0.92, 580) - 36, availH = window.innerHeight * 0.94 - 190;
    let best = null;
    for (let c = 1; c <= Math.min(n, 6); c++) {
      const rows = Math.ceil(n / c), tw = (availW - (c - 1) * 8) / c;
      const cw = Math.floor(Math.min(70, (tw - 16 - k * 14 - (k - 1) * 6) / k, ((availH - (rows - 1) * 8) / rows - 62) / 1.45));
      if (!best || cw > best.cw) best = { c, cw };
    }
    const board = el('div', { class: 'tiles resboard', style: `--cw:${Math.max(best.cw, 14)}px; grid-template-columns: repeat(${best.c}, minmax(0, 1fr))` },
      ...[...r.entries].sort((a, b) => (b.id === meId) - (a.id === meId)).map((e) => {
        const lose = !r.tie && r.losers.includes(e.id), safe = !r.tie && !lose, mine = e.id === meId;
        return el('div', { class: 'tile' + (mine ? ' me' : '') + (lose ? ' lose' : '') + (safe ? ' safe' : '') },
          el('div', { class: 'tname' }, avatarEl(avOf(e.id), 18, lose ? 'sad' : safe ? 'happy' : '', accOf(e.id), bdOf(e.id)), el('span', { class: 'tn' }, e.name + (mine ? t('you') : ''))),
          el('div', { class: 'tcards' }, ...(() => { const tr = tiersOf(r.row, e.cards); return e.cards.map((c, ci) => lose ? tornCard(c, true, e.as ? e.as[ci] : null, 0, atkStyleOf(r)) : cardEl(c, { up: true, as: e.as ? e.as[ci] : null, morph: !!e.as, prime: tr[ci] })); })()),
          el('div', { class: 'tfoot' }, lose ? el('span', { class: 'tstat lost' }, icon('x', 12), t('lostTag')) : safe ? el('span', { class: 'tstat safe' }, icon('tick', 12), t('safeTag')) : ''));
      }));
    box = iLose
      ? el('div', { class: 'resbox hasboard youlose' },
          el('div', { class: 'rf-k' }, t('rowN', { n: r.row + 1 })),
          el('div', { class: 'resnames youlose' }, t('youLose')),
          others.length ? el('div', { class: 'resk' }, t('alongWith', { names: others.join(' · ') })) : '',
          penalty, ...extra, board)
      : el('div', { class: 'resbox hasboard' },
          el('div', { class: 'rf-k' }, t('rowN', { n: r.row + 1 })),
          r.tie ? '' : el('div', { class: 'resk' }, t(names.length > 1 ? 'losers' : 'loser')),
          el('div', { class: 'resnames' }, r.tie ? t('tie') : names.join(' · ')),
          penalty, ...extra, board);
  }
  const o = el('div', { class: 'resfx' + (iLose ? ' lose' : '') + (onArena ? ' armode-res' : '') }, iLose ? el('div', { class: 'spikes' }) : '', box);
  document.body.append(o);
  if (!r.tie) {
    if (iLose) setTimeout(() => SND.play('youlose'), 250);
    else { setTimeout(() => SND.play('names'), 250); setTimeout(() => SND.play('safe'), 700); }
  }
  if (iLose) buzz([220, 90, 220, 90, 360]);
  setTimeout(() => { o.remove(); queueOwnCardReturn(); }, Math.max(900, (onArena ? 3200 : 3700) - late));
   // the host's phone says when the next row's guessing may begin
}

function showNext(row) {
  document.querySelector('.nextfx')?.remove();
  const done = row >= 4;
  SND.play('whoosh'); if (done) setTimeout(() => SND.play('final'), 450);
  const o = el('div', { class: 'nextfx' }, el('i', { class: 'nx-streak' }), el('div', { class: 'nx-box' },
    el('div', { class: 'nx-k' }, done ? t('allDone') : t('nextUp')),
    el('div', { class: 'nx-n' }, done ? t('finalTitle') : t('rowN', { n: row + 1 })),
    done ? '' : el('div', { class: 'nx-r' }, t('rule' + (row + 1)))));
  document.body.append(o);
  setTimeout(() => o.remove(), 1900);
}


