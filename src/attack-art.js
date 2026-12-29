// Original canvas artwork for the showdown. All coordinates are CSS pixels.
// Keep reusable silhouettes and scenery out of the per-frame drawing work.
const BattleArt = (() => {
  const tau = Math.PI * 2;
  const clamp = k => Math.max(0, Math.min(1, k));
  const paths = new Map();
  function shape(g, d, fill, edge, width = 1) {
    let path = paths.get(d);
    if (!path) { path = new Path2D(d); paths.set(d, path); }
    if (fill) { g.fillStyle = fill; g.fill(path); }
    if (edge) { g.strokeStyle = edge; g.lineWidth = width; g.stroke(path); }
    return path;
  }
  // The painted card look shared with the creatures: brush dabs, engraved shade and a gold-leaf edge.
  let weave;
  function engrave(g, path, alpha = .3) {
    if (!weave) {
      const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = 20;
      q.strokeStyle = '#08081f'; q.lineWidth = 3.4; q.lineCap = 'square'; q.beginPath();
      for (const k of [-10, 0, 10, 20, 30]) { q.moveTo(k - 2, 22); q.lineTo(k + 22, -2); } q.stroke();
      weave = g.createPattern(c, 'repeat'); weave.setTransform(new DOMMatrix([.32, 0, 0, .32, 0, 0]));
    }
    g.save(); g.globalAlpha *= alpha; g.fillStyle = weave; g.fill(path); g.restore();
  }
  function gild(g, path, width, alpha = .9) {
    g.save(); g.globalAlpha *= alpha; g.lineJoin = 'round';
    g.strokeStyle = '#0b0a22'; g.lineWidth = width * 2.6; g.stroke(path);
    g.strokeStyle = '#efc56c'; g.lineWidth = width; g.stroke(path); g.restore();
  }
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  // Tapered dabs; `at` places each one and gives its lean and colour.
  function* daub(g, count, rand, size, alpha, at) {
    g.save(); g.globalAlpha *= alpha;
    for (let i = 0; i < count; i++) {
      if (i % 60 === 59) yield;
      const [x, y, lean, c] = at(rand(), rand()), l = size * (.6 + rand() * 1.1), w = l * (.10 + rand() * .10), light = (rand() - .5) * 46;
      const dx = Math.cos(lean) * l, dy = Math.sin(lean) * l, nx = -Math.sin(lean) * w, ny = Math.cos(lean) * w;
      g.fillStyle = `rgb(${c.map(v => Math.max(0, Math.min(255, v + light * (.35 + v / 200)) | 0)).join()})`;
      g.beginPath(); g.moveTo(x - dx, y - dy); g.quadraticCurveTo(x - dx * .2 + nx * 1.5, y - dy * .2 + ny * 1.5, x + dx, y + dy);
      g.quadraticCurveTo(x + dx * .1 - nx, y + dy * .1 - ny, x - dx, y - dy); g.fill();
    }
    g.restore();
  }
  const paintNow = (...a) => { for (const _ of daub(...a)); };
  const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  // Fire and smoke are small swirls of brush dabs instead of blurred dots.
  function puff(c, seed = 1) {
    const s = document.createElement('canvas'), g = s.getContext('2d'); s.width = s.height = 96; g.translate(48, 48);
    const core = g.createRadialGradient(0, 0, 0, 0, 0, 40); core.addColorStop(0, css(c, .75)); core.addColorStop(1, css(c, 0)); g.fillStyle = core; g.fillRect(-48, -48, 96, 96);
    paintNow(g, 20, arSeeded('puff' + seed), 17, .72, (a, b) => { const t = a * tau, d = b * 27; return [Math.cos(t) * d, Math.sin(t) * d, t + 1.9, c.map(v => v * (1.12 - b * .5))]; });
    return s;
  }
  // The heart of a blast: ragged painted petals, dark at the rim and white hot inside.
  const blasts = new Map();
  function blast(c0, c1) {
    const key = c0.join() + '|' + c1.join();
    if (blasts.has(key)) return blasts.get(key);
    const s = document.createElement('canvas'), g = s.getContext('2d'), rand = arSeeded('blast' + key); s.width = s.height = 320; g.translate(160, 160); g.scale(1.5, 1.5);
    const tips = Array.from({ length: 13 }, () => .66 + rand() * .34);
    const petals = r => {
      const p = new Path2D(); p.moveTo(r * .5, 0);
      tips.forEach((tip, i) => { const a = i / 13 * tau, b = (i + 1) / 13 * tau, m = a + (b - a) * .62;
        p.quadraticCurveTo(Math.cos(a + .10) * r * tip * .8, Math.sin(a + .10) * r * tip * .8, Math.cos(m) * r * tip, Math.sin(m) * r * tip);
        p.quadraticCurveTo(Math.cos(b - .06) * r * .62, Math.sin(b - .06) * r * .62, Math.cos(b) * r * .5, Math.sin(b) * r * .5); });
      p.closePath(); return p;
    };
    const rim = petals(100), mid = petals(76), deep = c1.map(v => v * .62);
    g.fillStyle = css(c1); g.fill(rim); g.save(); g.clip(rim);
    paintNow(g, 130, rand, 24, .75, (a, b) => { const t = a * tau, d = 30 + b * 70, k = clamp((d - 38) / 62); return [Math.cos(t) * d, Math.sin(t) * d, t + .35, c0.map((v, n) => v + (deep[n] - v) * k)]; });
    engrave(g, rim, .5); g.restore(); gild(g, rim, 1.7);
    g.fillStyle = css(c0); g.fill(mid); g.save(); g.clip(mid);
    paintNow(g, 70, rand, 20, .8, (a, b) => { const t = a * tau, d = b * 74, k = clamp((d - 16) / 56); return [Math.cos(t) * d, Math.sin(t) * d, t + .3, [255, 250, 228].map((v, n) => v + (c0[n] - v) * k)]; }); g.restore();
    blasts.set(key, s); return s;
  }
  // A brushed crescent from (0,0) along +x: dark ink, colour, a pale heart and dry bristles at the tail.
  function stroke(g, len, width, bend, reveal, color) {
    const at = (t, side) => [t * len, 4 * bend * t * (1 - t) + side * width * Math.sin(Math.PI * Math.pow(clamp(t / reveal), 1.25)) * .5];
    const body = (from, to, wide) => {
      const p = new Path2D();
      for (let i = 0; i <= 20; i++) { const t = from + (to - from) * i / 20, [x, y] = at(t, -wide); i ? p.lineTo(x, y) : p.moveTo(x, y); }
      for (let i = 20; i >= 0; i--) { const t = from + (to - from) * i / 20, [x, y] = at(t, wide); p.lineTo(x, y); }
      p.closePath(); return p;
    };
    const full = body(0, reveal, 1.35); g.fillStyle = css(color, .92); g.fill(full); engrave(g, full, .35); gild(g, full, 1.3);
    g.fillStyle = css(color.map(v => v + (255 - v) * .55)); g.fill(body(.06 * reveal, reveal, .72));
    g.fillStyle = '#fff'; g.fill(body(.2 * reveal, reveal, .3));
    g.strokeStyle = css(color, .8); g.lineWidth = 1.1;
    for (const [side, from, to] of [[-2.1, .10, .62], [1.9, .2, .8], [2.7, .05, .45]]) {
      g.beginPath(); for (let i = 0; i <= 10; i++) { const [x, y] = at((from + (to - from) * i / 10) * reveal, side); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    }
  }
  function gradient(g, x, y, dx, dy, ...colors) {
    const ramp = g.createLinearGradient(x, y, dx, dy);
    colors.forEach((c, i) => ramp.addColorStop(i / (colors.length - 1), c));
    return ramp;
  }
  function halo(g, x, y, r, color) {
    const glow = g.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, color); glow.addColorStop(1, color.slice(0, 7) + '00');
    g.fillStyle = glow; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function gleam(g, x, y, r, color, angle = 0) {
    g.save(); g.translate(x, y); g.rotate(angle);
    halo(g, 0, 0, r, color);
    g.scale(r, r);
    shape(g, 'M-1 0 Q-.05 -.04 0 -.6 Q.05 -.04 1 0 Q.05 .04 0 .6 Q-.05 .04 -1 0', '#fff');
    g.restore();
  }
  const bladeColors = [null, ['#ff477f', '#ffccdf', '#541432'], ['#ff351e', '#ffe084', '#731218'], ['#9763ff', '#8dfaff', '#361276']];
  const frostColors = [null, ['#123eae','#079eed','#60faff'], ['#11216e','#434eff','#5bdeff'], ['#4b119c','#9a50ff','#66ffef']];
  const gold = ['#79401c', '#ffe79c', '#bd722c', '#ffffd2', '#a26119'];
  function blossom(g, x, y, r, color) {
    g.save(); g.translate(x, y); g.scale(r, r);
    for (let i = 0; i < 5; i++) {
      g.rotate(tau / 5);
      shape(g, 'M0 0 Q-.53 -.6 -.13 -1 L0 -.84 L.15 -1 Q.54 -.5 0 0', color);
    }
    g.fillStyle = '#fff2bc'; g.beginPath(); g.arc(0, 0, .2, 0, tau); g.fill(); g.restore();
  }

  // A single illustrated horizon per battle. Painting this into a separate,
  // static layer leaves just the wind, snow and weapon on the active canvas.
  function* horizon(g, W, H, style, tier, rand) {
    const shrine = ['katana', 'kitsune', 'ninja'].includes(style);
    const sea = ['kraken', 'shark', 'cannon'].includes(style);
    const space = ['ufo', 'comet', 'blackhole', 'meteors'].includes(style);
    const winter = style === 'ice';
    const colors = shrine ? bladeColors[tier] : winter ? frostColors[tier] : null;
    const sky = shrine ? ['#100e29', colors[2], colors[0], '#170e28'] :
      winter ? ['#020721', '#12367e', colors[1], '#030e2d'] :
      sea ? ['#050d22','#16456e','#2ec5c8','#032145'] :
      space ? ['#030516','#15103a','#673081','#0e0a25'] :
      ['wolf','thunder'].includes(style) ? ['#090820','#212252','#847ada','#100e24'] :
      ['dragon','fist'].includes(style) ? ['#130818','#621329','#fb7225','#21061c'] :
      ['#0b0923','#482857','#ec9a5f','#201339'];
    g.fillStyle = gradient(g, 0, 0, 0, H, ...sky); g.fillRect(0, 0, W, H);
    const u = Math.min(W, H), dab = arSeeded('paint' + style + tier), tones = sky.map(rgb);     // its own seed keeps the scene's layout
    const tone = k => { k = clamp(k) * (tones.length - 1); const i = Math.min(tones.length - 2, k | 0); return tones[i].map((v, c) => v + (tones[i + 1][c] - v) * (k - i)); };
    const lamp = !['wolf', 'thunder'].includes(style), heart = [W * (shrine ? .30 : .72), H * .41];
    yield* daub(g, 460, dab, u * .11, .42, (a, b) => {     // the sky circles its light; deep space drifts
      const x = a * W, y = b * H, lean = space ? -.35 + .5 * Math.sin(x / W * 5 + y / H * 3) : winter || Math.hypot(x - heart[0], y - heart[1]) > u * .42 || !lamp ? .34 * Math.sin(x / W * 6 + y / H * 4) : Math.atan2(y - heart[1], x - heart[0]) + Math.PI / 2;
      return [x, y, lean, tone(y / H + (dab() - .5) * .14)];
    });
    if (winter) {
      // Aurora curtains, their lower fringe following two intersecting waves.
      for (let j = 0; j < 2; j++) {
        for (let x = 0; x < W; x += 3) {
          const k = x / W, y = H * (.27 + .13 * Math.sin(k * 7 + j * 3) + .07 * Math.sin(k * 13));
          const tint = j ? '#7278ff' : '#27fff7';
          g.fillStyle = gradient(g, x, y - u * (.27 + rand() * .2), x, y + 20, tint+'00', tint+'35', tint+'83', tint+'00');
          g.fillRect(x, 0, 3, y + 20);
        }
      }
    }
    for (let i = 0; i < (space ? 430 : 95); i++) {
      const x = rand() * W, y = rand() * H * .78;
      if (i % 36 === 0) gleam(g, x, y, 4 + rand() * 6, '#fff3bb');
      else { g.fillStyle = '#fff9'; g.fillRect(x, y, 1.4, 1.4); }
    }
    if (space) {
      const r = Math.max(W,H) * .82;
      const cx = W * .28, cy = H * .72 + r;
      const planet = g.createRadialGradient(cx, cy, r * .7, cx, cy, r + 18);
      planet.addColorStop(0,'#050619'); planet.addColorStop(.78,'#221355');
      planet.addColorStop(.9,'#8b6dff'); planet.addColorStop(.92,'#fff'); planet.addColorStop(1,'#b648ff00');
      g.fillStyle = planet; g.fillRect(0, H * .72 - 19, W, H);
      const globe = new Path2D(); globe.arc(cx, cy, r * .985, 0, tau); g.save(); g.clip(globe);
      yield* daub(g, 260, dab, u * .10, .5, (a, b) => {
        const t = -Math.PI / 2 + (a - .35) * 1.3, d = r * (.99 - b * b * .16); return [cx + Math.cos(t) * d, cy + Math.sin(t) * d, t + Math.PI / 2, b < .25 ? [126, 92, 214] : b < .5 ? [66, 42, 136] : [30, 20, 78]];
      });
      engrave(g, globe, .34); g.restore();
      const rim = new Path2D(); rim.arc(cx, cy, r * .99, 0, tau); gild(g, rim, 1.6, .8);
      return;
    }
    if (!winter && !['wolf', 'thunder'].includes(style)) {
      const x = W * (shrine ? .30 : .72), y = H * .41, r = u * .227;
      halo(g, x, y, r * 2, '#ffd3a079');
      g.fillStyle = gradient(g, x, y-r, x, y+r, '#fffae4', shrine ? colors[1] : '#ffb983');
      g.beginPath(); g.arc(x, y, r, 0, tau); g.fill();
      const moon = new Path2D(); moon.arc(x, y, r, 0, tau); g.save(); g.clip(moon);
      const lit = rgb('#fffae4'), low = rgb(shrine ? colors[1] : '#ffb983');
      yield* daub(g, 90, dab, r * .34, .55, (a, b) => [x + (a * 2 - 1) * r, y + (b * 2 - 1) * r, Math.atan2(b - .5, a - .5) + 1.6, lit.map((v, c) => v + (low[c] - v) * clamp(b * .75 + a * .35))]);
      const shade = new Path2D(); shade.arc(x, y, r * 1.02, 0, tau); shade.arc(x - r * .30, y - r * .26, r * 1.02, 0, tau, true); engrave(g, shade, .42); g.restore();
      gild(g, moon, 1.6, .85);
      if (shrine && tier > 1) {
        g.fillStyle = sky[0]; g.beginPath(); g.arc(x + r * .2, y - r * .18, r * .94, 0, tau); g.fill();
      }
      for (let i = 0; i < 16; i++) {
        g.fillStyle = '#fff5da48'; g.beginPath();
        g.ellipse(rand()*W, H*(.32 + .32*rand()), rand()*u*.35, rand()*u*.008, 0, 0, tau); g.fill();
      }
    }
    for (let j = 0; j < 3; j++) {
      const fill = ['#24133683','#121332aa','#080b20'][j], base = H * (.72 + .13 * j);
      const ridge = new Path2D(), hill = new Path2D(), tops = []; hill.moveTo(0, H);
      for (let i = 0; i <= 80; i++) {
        const x = i * W / 80;
        const y = base - u * (.09 * Math.sin(i*.2 + j*4) + .09 * rand() + .1 * Math.cos(i*.41+j));
        hill.lineTo(x, y); i ? ridge.lineTo(x, y) : ridge.moveTo(x, y); tops.push(y);
      }
      hill.lineTo(W,H); g.fillStyle = fill; g.fill(hill);
      if (!sea) {     // strokes fall down each slope, catching the sky's light along the crest
        const rock = rgb(fill), glow = tone(.62); g.save(); g.clip(hill);
        yield* daub(g, 240, dab, u * .055, .62, (a, b) => {
          const i = Math.min(79, a * 80 | 0), fall = b * b * u * .34, k = clamp(1 - fall / (u * .16)) * (.46 - j * .09), slope = tops[i + 1] - tops[i];
          return [a * W, tops[i] + fall, slope > 0 ? 1.05 : 2.1, rock.map((v, c) => v + 8 + (glow[c] - v) * k)];
        });
        engrave(g, hill, .26); g.restore();
      }
      if (!winter) gild(g, ridge, 1.1, .34 + j * .14);
      if (winter) {
        for (let i = -1; i < 9; i++) {
          const x = (i + rand()) * W / 8, y = base - u * (.14 + .24 * rand());
          g.save(); g.translate(x,y); g.scale(u*.003, u*.003);
          shape(g,'M-111 143 L-49 48 -34 45 0 0 43 41 47 62 139 143 Z', ['#406aae','#194584','#102951'][j]);
          engrave(g, shape(g,'M0 0 L43 41 47 62 139 143 13 91 22 72 -6 40 Z','#061c4d99'), .55);
          shape(g,'M-69 80 L-49 48 -34 45 0 0 43 41 18 28 25 49 0 13 -11 45 -16 34 Z','#b9ffffb0');
          g.save(); g.clip(shape(g,'M-111 143 L-49 48 -34 45 0 0 43 41 47 62 139 143 Z'));
          yield* daub(g, 22, dab, 26, .34, (p, q) => [p * 230 - 105, q * 140, p < .46 ? 2.2 : .85, p < .46 ? [92, 168, 214] : [12, 38, 104]]); g.restore();
          gild(g, shape(g,'M-111 143 L-49 48 -34 45 0 0 43 41 47 62 139 143'), 1.5, .7);
          g.restore();
        }
      }
    }
    if (style === 'thunder') for (let i = 0; i < 3; i++) yield* wheel(tier, i);
    if (shrine) {
      g.save(); g.translate(W*.19, H*.80); g.scale(u/420, u/420);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = '#100b23'; g.fillRect(-23,-37,46,40);
        g.fillStyle = '#ffbc79'; for (let k=-3;k<=3;k++) g.fillRect(k*6,-18,2,8);
        gild(g, shape(g,'M-53 -29 Q-27 -20 0 -52 Q28 -20 53 -29 L39 -19 -39 -19Z','#100b23'), 1.1, .75);
        g.translate(0,-29); g.scale(.89,.94);
      }
      shape(g,'M-5 -18 L0 -96 5 -18Z','#100b23'); g.restore();
      g.save(); g.translate(W,0); g.scale(-u/370, u/370);
      shape(g,'M-20 -9 Q58 47 102 51 L177 36 122 55 Q164 75 224 75 L140 73 70 57 109 104 44 51 -12 34Z','#160b23');
      for (let i=0;i<120;i++) {
        const x = rand()*216, y = 22 + x*.21 + (rand()-.5)*60;
        blossom(g, x, y, 2+rand()*10, [colors[0], colors[1], colors[2]][i%3]);
      }
      g.restore();
    }
    if (sea) {
      g.fillStyle = gradient(g,0,.67*H,0,H,'#279abd','#0a436f','#020c20'); g.fillRect(0,.67*H,W,H);
      const deep = [[52, 170, 200], [14, 84, 124], [4, 22, 44]];
      yield* daub(g, 420, dab, u * .09, .5, (a, b) => { const k = b * 1.99, i = k | 0; return [a * W, (.675 + .33 * b) * H, (dab() - .5) * .16, deep[i].map((v, c) => v + (deep[i + 1][c] - v) * (k - i))]; });
      const water = new Path2D(); water.rect(0, .67 * H, W, H); engrave(g, water, .20);
      const shore = new Path2D(); shore.moveTo(0, .67 * H); shore.lineTo(W, .67 * H); gild(g, shore, 1.1, .6);
      for (let i=0;i<280;i++) {
        g.fillStyle = i%3 ? '#87eeff66' : '#0615308c';
        g.fillRect(rand()*W, (.67+.33*rand())*H, 3+rand()*u*.11, 1+rand()*2);
      }
    }
  }

  // The scenery is painted a few milliseconds per frame while the attack charges, then finished on entrance.
  const easels = [];
  function easel(W, H, style, tier) {
    const key = [W, H, style, tier].join();
    if (easels[0]?.key === key) return easels[0].paint;
    const canvas = document.createElement('canvas'), scale = Math.min(1, 1280 / Math.max(W,H));
    canvas.width = Math.ceil(W*scale); canvas.height = Math.ceil(H*scale);
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;z-index:2;transition:opacity .28s';
    const g = canvas.getContext('2d'); g.scale(scale,scale);
    const strokes = horizon(g,W,H,style,tier,arSeeded(style + tier));
    let done = false;
    const paint = budget => { const end = performance.now() + budget; while (!done && performance.now() < end) done = strokes.next().done; return done ? canvas : null; };
    easels[0] = { key, paint }; return paint;
  }
  function prepare(W, H, style, tier) {
    const paint = easel(W,H,style,tier), next = () => { if (easels[0]?.paint === paint && !paint(3)) requestAnimationFrame(next); };
    requestAnimationFrame(next);
  }

  function stage(E, fx, style, tier) {
    const { W,H } = E, rand = arSeeded(style + tier + 'air');
    const canvas = easel(W,H,style,tier)(Infinity); easels.length = 0;
    fx.append(canvas);
    const petals = ['katana','kitsune','ninja'].includes(style), snow = style === 'ice';
    const sea = ['kraken','shark','cannon'].includes(style);
    const flakes = Array.from({ length: snow ? 68 : 35 }, () => [rand(), rand(), rand()]);
    let strength = 0;
    const drop = E.trailLayer(ctx => {
      if (!strength) return;
      const t = E.now() / 1000;
      ctx.globalAlpha = Math.min(.85, strength);
      for (const [a,b,c] of flakes) {
        const x = ((a + t * (.025 + .07*c)) % 1) * W + 12 * Math.sin(3*t + b*78);
        const y = ((b + t*(.09 + c*.18)) % 1) * H;
        if (petals) {
          ctx.save(); ctx.translate(x,y); ctx.rotate(a*91+t*3);
          ctx.scale(4+6*c,(4+6*c)*Math.cos(t*4+a*36));
          shape(ctx,'M-1 0 Q-1 -1 .6 -.4 L1 0 Q.1 .8 -1 0',bladeColors[tier][1]); ctx.restore();
        } else {
          ctx.beginPath(); ctx.arc(x, snow ? y : H-y, (sea ? 6 : 2.5)*c+.4, 0,tau);
          if (sea) { ctx.strokeStyle='#c5ffff9c'; ctx.stroke(); }
          else { ctx.fillStyle=snow ? '#efffff' : '#ffe9ae'; ctx.fill(); }
        }
      }
    });
    return {
      reveal(a) { strength = a; canvas.style.opacity = a; },
      close() { drop(); canvas.style.opacity = 0; },
    };
  }

  // The guard is the origin. Blade and scabbard follow the same curved spine.
  function katana(g, x, y, scale, angle, draw, tier, time) {
    const [red, silk, dark] = bladeColors[tier];
    g.save(); g.translate(x,y); g.rotate(angle); g.scale(scale,scale);
    const metal = gradient(g,0,-10,0,10,...gold);
    const edge = 'M7 -9 Q188 6 288 -39 Q279 -23 251 -14 Q165 17 7 11Z';
    g.lineJoin='round';
    // Streamers trail the moving hilt.
    for (let j=0;j<2;j++) {
      const wave = Math.sin(time*.008+j)*13;
      g.fillStyle = j ? red : dark; g.beginPath(); g.moveTo(-105,-4);
      g.bezierCurveTo(-137,3+wave,-118,56-wave,-174-j*17,40+wave);
      g.bezierCurveTo(-121,67-wave,-126,17+wave,-105,5); g.fill();
    }
    if (!AttackCast.frame(g,'katana',time/84,452,87)) {
      const steel = shape(g,edge,gradient(g,0,-9,0,11,'#748fab','#21283e','#4c627c','#adcde2','#fff'), '#101020', 3);
      shape(g,'M6 -6 Q171 7 288 -39 Q190 13 7 2Z',gradient(g,0,0,284,-23,'#313352','#c2edff','#515973','#f3fbff','#27234b','#7788a8'));
      shape(g,'M6 4 Q132 8 225 -15 L288 -39 Q264 -14 191 -3 Q113 14 7 11Z', gradient(g,4,1,270,-16,silk,'#fff','#97bed2','#fff',silk));
      shape(g,'M7 11 Q166 18 251 -14 Q279 -23 288 -39',null,'#fff',2);
      g.save(); g.clip(steel);
      const shine = (time*.34)%410-45;
      g.fillStyle=gradient(g,shine-40,0,shine+35,22,'#ffffff00','#fff','#ffffff00');
      g.fillRect(shine-60,-45,120,70);
      g.restore();
      // Braided grip and a pierced flower guard.
      shape(g,'M-109 -9 L-3 -11 -3 11 -109 9Z','#12132c','#080717',3);
      for(let i=0;i<10;i++) {
        g.save(); g.translate(-99+i*9.6,0);
        shape(g,'M-6 -10 L6 10 1 10 -11 -10Z',dark);
        shape(g,'M-6 10 L6 -10 1 -10 -11 10Z', gradient(g,0,-10,0,10,dark,red,silk,red,dark));
        shape(g,'M-3 0 L0 -4 3 0 0 4Z','#ffe8af'); g.restore();
      }
      g.fillStyle=metal; g.fillRect(-114,-11,12,22); g.fillRect(-13,-12,9,24); g.fillRect(3,-10,20,21);
      for (const k of [-1,1]) {
        g.save(); g.scale(1,k);
        shape(g,'M-5 0 C-10 16 -19 31 0 36 C18 32 13 20 6 0Z', gradient(g,-12,0,13,0,...gold),'#271521',2);
        shape(g,'M-5 21 L0 12 6 23 0 31Z',dark);
        g.restore();
      }
      blossom(g,0,0,12,red);
    }
    if (draw < 1) {
      g.save(); g.translate(17+draw*278, draw*draw*-36); g.rotate(-draw*.21); g.globalAlpha *= clamp((1-draw)*3);
      shape(g,'M0 -14 Q177 -2 273 -43 L280 -20 Q169 23 0 15Z',gradient(g,0,-10,0,16,dark,'#1a1c38','#4c4c72','#0b0b21'),'#050819',3);
      const sheath = shape(g,'M0 -14 Q177 -2 273 -43 L280 -20 Q169 23 0 15Z'); engrave(g, sheath, .5); gild(g, sheath, 1.5);
      g.fillStyle=metal; g.fillRect(-3,-16,12,33); g.fillRect(17,-14,3,30);
      shape(g,'M28 5 Q104 -6 151 2 M72 0 L115 -8',null,'#ebc07d',1.4);
      for (let i=0;i<6;i++) blossom(g,48+i*22, i%2 ? -5:5, i%2 ? 6:8, i%2 ? red:silk);
      shape(g,'M255 -37 L274 -43 281 -19 259 -12Z',metal);
      g.restore();
    }
    if (draw > .55) gleam(g,286,-37,19+14*Math.sin(time*.017),silk,-.4);
    g.restore();
  }

  // A tapered arc swept out by the moving tip, plus finer strands of ink.
  function cut(g,x,y,angle,span,progress,tier) {
    const [red,silk,dark] = bladeColors[tier];
    const k = clamp(progress);
    if (k<=0 || k>=1) return;
    const end = -1.35+2.7*clamp(k*2.6), start = -1.35+2.7*k*k;
    g.save(); g.translate(x,y); g.rotate(angle); g.scale(span,span);
    g.globalAlpha *= Math.min(1,(1-k)*2.4);
    for (const [width,fill] of [[.27,dark],[.19,red],[.095,silk],[.036,'#fff']]) {
      const blade=new Path2D();
      for(let i=0;i<=32;i++) {
        const a = start+(end-start)*i/32;
        blade.lineTo(Math.sin(a),.45-.45*Math.cos(a));
      }
      for(let i=32;i>=0;i--) {
        const a = start+(end-start)*i/32;
        blade.lineTo(Math.sin(a),.45-.45*Math.cos(a)+width*Math.sin(Math.PI*i/32));
      }
      g.fillStyle=fill; g.fill(blade);
      if (width>.25) gild(g,blade,.007);
    }
    // Dry bristles dragged through the colour, following the cut.
    g.lineWidth=.008; g.strokeStyle=dark+'8c';
    for (let j=0;j<5;j++) {
      const inner=.055+j*.032, from=start+(end-start)*(.12+(j*37%10)*.03), to=start+(end-start)*(.62+(j*53%10)*.03);
      g.beginPath();
      for (let i=0;i<=14;i++) { const a=from+(to-from)*i/14, q=(a-start)/(end-start||1); g.lineTo(Math.sin(a),.45-.45*Math.cos(a)+inner*Math.sin(Math.PI*q)); }
      g.stroke();
    }
    g.strokeStyle=silk; g.lineWidth=.006;
    for(let i=1;i<=3;i++) {
      g.beginPath(); g.ellipse(0,.45,1+i*.02,.45+i*.035,0,start-Math.PI/2,end-Math.PI/2); g.stroke();
    }
    gleam(g,Math.sin(end),.45-.45*Math.cos(end),.24,silk,end*.4);
    g.restore();
  }

  // Sweep a real arc around the wrist. At contact (q = 0) the middle of
  // the cutting edge intersects the target, whichever side of the table it is on.
  function swing(g, target, direction, size, k, tier, now) {
    const q = (k-.5)*2;
    const a = direction + Math.PI/2 + q*1.55;
    const h = size/290;
    const px = target.x + Math.sin(direction)*size*.72;
    const py = target.y - Math.cos(direction)*size*.72;
    katana(g,px,py,h,a,1,tier,now);
  }

  // A rotating hexagonal crystal. Project the front facets and shade them
  // separately so the bright face rolls around the shaft during flight.
  function ice(g, x, y, angle, len, width, tier, time) {
    const [dark,blue,light] = frostColors[tier];
    g.save(); g.translate(x,y); g.rotate(angle); g.scale(len/200,width/32);
    if (AttackCast.frame(g,'ice',time/48,224)) {
      shape(g,'M-102 0 L-58 -27 -35 -33 104 0 -34 33 -59 28Z','#0b1c5e');
      shape(g,'M-100 0 L-36 -28 105 0 -36 -12Z',gradient(g,-80,-16,96,0,dark,blue,light,'#fff'));
      engrave(g, shape(g,'M-100 0 L-40 26 105 0 -33 8Z',gradient(g,-60,0,90,0,blue,dark,light,'#fff')), .55);
      shape(g,'M-36 -27 L-12 -8 102 0Z M-39 25 L-25 18 102 0Z','#defbff99');
      gild(g, shape(g,'M-102 0 L-58 -27 -35 -33 104 0 -34 33 -59 28Z'), 1.5);
      // Facet glints travel from the base to the point during the draw.
      const shine=(time%610)/610;
      shape(g,'M-98 0 L-36 -3 99 0 -36 3Z','#ffffffba');
      gleam(g,-42+129*shine,-19*(1-shine),18*Math.sin(Math.PI*shine),light,time*.003);
      g.restore(); return;
    }
    const phase = time*.004;
    const spine = gradient(g,-75,0,100,0,dark,blue,light,'#efffff');
    g.lineJoin = 'round';
    for (let i=0;i<6;i++) {
      const a = phase + i*tau/6, b = a+tau/6, normal = Math.sin(a+tau/12);
      if (normal < 0) continue;
      const y0=32*Math.cos(a), y1=32*Math.cos(b);
      const x0=-42+12*Math.sin(a), x1=-42+12*Math.sin(b);
      g.beginPath(); g.moveTo(-100,0); g.lineTo(x0,y0); g.lineTo(100,0); g.lineTo(x1,y1); g.closePath();
      g.fillStyle=spine; g.fill();
      g.fillStyle=normal>.88 ? '#ffffff42' : '#00125577'; g.fill();
      g.strokeStyle='#b0ffffdb'; g.lineWidth=1.2; g.stroke();
      g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y1); g.lineTo(3,y1*.62); g.closePath();
      g.fillStyle=normal>.84 ? '#fff9' : dark+'a0'; g.fill();
      g.beginPath(); g.moveTo(-100,0); g.lineTo(x1,y1); g.lineTo(x0,y0); g.closePath();
      g.fillStyle=normal>.9 ? light : blue; g.fill();
      g.beginPath(); g.moveTo(x0,y0); g.lineTo(100,0); g.lineTo(-12,y0*.58);
      g.fillStyle=normal>.9 ? '#fffe' : '#56e8ff99'; g.fill();
    }
    shape(g,'M-98 0 L-35 -4 100 0 -29 3Z','#e8ffff');
    shape(g,'M-65 -9 L9 -2 -44 -5Z M-42 5 L66 1 -34 10Z','#fff9');
    g.restore();
  }

  function snowSeal(g,x,y,r,spin,alpha,tier) {
    g.save(); g.translate(x,y); g.rotate(spin); g.scale(r/100,r/100); g.globalAlpha*=alpha;
    g.strokeStyle=frostColors[tier][2]; g.lineWidth=1.3;
    g.beginPath(); g.arc(0,0,96,0,tau); g.stroke();
    for(let i=0;i<6;i++) {
      g.rotate(tau/6);
      shape(g,'M0 -105 L5 -82 0 -66 -5 -82Z M0 -49 L9 -34 0 -18 -9 -34Z','#d6ffff');
      shape(g,'M0 -86 V0 M-16 -76 L0 -59 16 -76 M-23 -70 L0 -48 23 -70 M0 -89 L77 -44.5 M0 -27 L24 -41 23.4 -13.5',null,'#b9fbff',2);
      shape(g,'M-2 -109 L0 -119 2 -109 0 -100Z','#fff');
    }
    g.restore();
  }

  function glacier(g, r, k, tier, time) {
    const x = r.left+r.width/2, y = r.top+r.height/2;
    const [dark,blue,light] = frostColors[tier];
    const radius = Math.min(114, Math.max(54, Math.max(r.width,r.height)*.65));
    g.save(); g.beginPath();
    if (g.roundRect) g.roundRect(r.left,r.top,r.width,r.height,14);
    else g.rect(r.left,r.top,r.width,r.height);
    g.clip();
    g.fillStyle=gradient(g,x,r.top,x,r.bottom,light+'74',blue+'99',dark+'af');
    g.beginPath(); g.arc(x,y,Math.hypot(r.width,r.height)*clamp(k*2),0,tau); g.fill();
    const pane=new Path2D(); pane.rect(r.left,r.top,r.width,r.height); engrave(g,pane,.4*clamp(k*2)); g.restore();
    const frame=new Path2D(); if (frame.roundRect) frame.roundRect(r.left,r.top,r.width,r.height,14); else frame.rect(r.left,r.top,r.width,r.height);
    gild(g,frame,1.6,clamp(k*2));
    // Stagger the peaks to grow out from the point of contact, then
    // splinter them from the inside before the hand is released.
    const count = 4 + tier * 2;
    for (let i=0;i<count;i++) {
      const side=i%2 ? 1:-1;
      const v = (Math.floor(i/2)+.5)/(count/2);
      const a = -Math.PI/2 + side*(.1 + v*1.25);
      const growth = clamp((k-.25*v)*2.5);
      const len = radius*(1.57-.66*v+.17*Math.sin(i*5))*growth;
      const bx = x+side*v*radius*.4, by = y+radius*(.5-.37*v);
      if (len<1) continue;
      ice(g,bx+Math.cos(a)*len*.37,by+Math.sin(a)*len*.37,a,len,radius*.27*growth,tier,i*231+time*.09);
      if (i%2 && growth>.9) gleam(g,bx+Math.cos(a)*len*.87,by+Math.sin(a)*len*.87,12,light);
    }
    for (let i=0;i<6;i++) {
      const angle=i*tau/6-.35, len=radius*clamp((k-.6)*3.4);
      g.save(); g.translate(x,y); g.rotate(angle); g.scale(len/100,len/100);
      shape(g,'M0 0 L31 4 39 -8 75 -3 100 -22 76 2 41 -4 34 9Z M31 5 L45 20 71 22 44 24Z', '#f7ffff');
      g.restore();
    }
    if (k>.65) gleam(g,x,y,130*(k-.65),light,time*.001);
  }

  function shatter(E, tileLayer, r, tier) {
    const pieces = Array.from({length: 28+tier*6}, (_,i) => {
      const a = i*2.4, speed = E.rnd(145,590);
      return { a, vx: Math.cos(a)*speed, vy: Math.sin(a)*speed-150, len: E.rnd(12,48), spin:E.rnd(-10,10) };
    });
    const start = E.now();
    const drop = tileLayer(g=>{
      const age = (E.now()-start)/1000;
      if (age >= 1.15) { drop(); return; }
      g.globalAlpha=clamp((1.15-age)*2);
      for (const p of pieces) {
        const x = r.left+r.width/2+p.vx*(.06+age);
        const y = r.top+r.height/2+p.vy*(.06+age)+490*age*age;
        if (x < -48 || x > E.W+48 || y > E.H+48) continue;
        g.save(); g.translate(x,y); g.rotate(p.a+p.spin*age);
        g.scale(p.len,p.len*Math.cos(p.a+age*7));
        shape(g,'M-.5 0 L-.14 -.31 .54 .02 -.26 .23Z',frostColors[tier][1],'#efc56c',.05);
        shape(g,'M-.5 0 L-.14 -.31 .54 .02Z','#bcffff');
        shape(g,'M-.14 -.31 L.54 .02 -.06 -.1Z','#fff'); g.restore();
      }
    });
  }
  // A round storm vortex: three counter-turning wheels of cloud blades around a glowing eye.
  // Each wheel is painted once, stroke by stroke along its swirl, then only turned while it plays.
  const stormColors = [null, ['#0d1238','#27509c','#77cfff','#eafcff'], ['#1a0b38','#5a2ca4','#be80ff','#fbeaff'], ['#0f1036','#4a3a78','#ffd970','#fffbe0']];
  const wheels = new Map(), WHEEL = 224;
  function* wheel(tier, layer) {
    const key = tier * 3 + layer;
    if (wheels.has(key)) return;
    const c = document.createElement('canvas'), q = c.getContext('2d'), rand = arSeeded('storm' + key);
    const half = [360, 280, 200][layer]; c.width = c.height = half * 2; q.translate(half, half); q.scale(half / WHEEL, half / WHEEL);
    const [ink, mid, lit, hot] = stormColors[tier].map(rgb), blend = (a, b, k) => a.map((v, n) => v + (b[n] - v) * clamp(k));
    const swirl = (x, y) => Math.atan2(y, x) + Math.PI / 2 + .24;
    if (!layer) yield* daub(q, 150, rand, 34, .30, (a, b) => {     // torn wisps thrown off the rim
      const t = a * tau, d = 96 + b * 92, x = Math.cos(t) * d, y = Math.sin(t) * d; return [x, y, swirl(x, y), blend(mid, lit, rand() * .7)];
    });
    for (let n = 0; n < 7; n++) {
      q.rotate(tau / 7);
      const blade = shape(q, 'M-58 -48 Q-60 -174 157 -119 Q68 -114 30 -36 L40 -76Z', gradient(q, 0, -150, 10, -34, stormColors[tier][1], stormColors[tier][0]));
      q.save(); q.clip(blade);
      yield* daub(q, 46, rand, 38, .7, (a, b) => {
        const x = -62 + a * 220, y = -160 + b * 126, crest = -152 + Math.pow((x - 25) / 100, 2) * 34;
        return [x, y, swirl(x, y), blend(ink, y - crest < 22 ? lit : mid, 1.05 - (y - crest) / 78 - layer * .06)];
      });
      q.restore();
      // Engraving follows the turn of the storm, so it stays smooth while the wheel spins.
      q.save(); q.clip(shape(q, 'M-56 -48 Q-46 -122 84 -119 Q50 -92 30 -36 L40 -76Z')); q.strokeStyle = '#080720'; q.globalAlpha = .5; q.lineWidth = 2.1;
      for (let d = 52; d < 150; d += layer ? 11 : 7.5) { q.beginPath(); q.ellipse(6, 4, d, d * 1.03, 0, -2.6, -.7); q.stroke(); }
      q.restore();
      q.globalAlpha = .9; shape(q, 'M-46 -86 Q22 -168 157 -119 Q58 -146 -46 -86Z', stormColors[tier][2]);
      q.globalAlpha = 1; shape(q, 'M-30 -106 Q34 -156 120 -126 Q42 -146 -30 -106Z', stormColors[tier][3]);
      gild(q, blade, [1.8, 1.5, 1.2][layer], [.95, .7, .4][layer]);
      yield;
    }
    wheels.set(key, c);
  }
  function tempest(g, cloud, tier, time) {
    const color = stormColors[tier][2];
    g.save(); g.translate(cloud.x,cloud.y); g.scale(cloud.s,cloud.s*.49);
    g.globalAlpha=cloud.a; g.imageSmoothingQuality='medium';     // keeps the gold lines clean when tilted
    halo(g,0,0,218,color+'66');
    for (let i=0;i<3;i++) {
      if (!wheels.has(tier*3+i)) for (const _ of wheel(tier,i));
      const size = WHEEL*(1-i*.24);
      // Upper wheels sit nearer the eye of the storm and cast a shadow on the one below.
      if (i) { const r=size*.86, dark=g.createRadialGradient(0,8,r*.35,0,8,r); dark.addColorStop(0,'#070618c0'); dark.addColorStop(1,'#07061800'); g.fillStyle=dark; g.fillRect(-r,8-r,r*2,r*2); }
      g.save(); g.rotate(time*.0011*(i%2 ? -1 : 1)+i);
      g.drawImage(wheels.get(tier*3+i),-size,-size,size*2,size*2);
      g.restore();
    }
    g.fillStyle='#0a071c'; g.beginPath(); g.arc(0,0,34,0,tau); g.fill();
    const eye=new Path2D(); eye.arc(0,0,34,0,tau); gild(g,eye,2.4);
    halo(g,0,0,50+cloud.f*81,color);
    gleam(g,0,0,40+cloud.f*64,color);
    g.restore();
  }

  // Impact debris moves on ballistic paths, with a different silhouette and
  // motion for feathers, embers, spray, foil, metal and the gravity well.
  const fireColors = [null, ['#e9390a','#ff891c','#ffe678'], ['#e21630','#ff651e','#fff395'], ['#6924dd','#cb74ff','#89faff']];

  // The same kernel grows at the jaw, then pulls out a flame in the direction of flight.
  // Use a solid outer contour so the fire still reads over white cards and bright scenery.
  function dragonFire(g, x, y, angle, r, tier, time, trail = 0) {
    const [edge, flame, hot] = fireColors[tier];
    const phase = time * .018;
    g.save();
    g.translate(x, y); g.rotate(angle); g.scale(r, r);
    halo(g, 0, 0, 2.55, flame + 'cc');
    if (trail > 0) {
      const length = trail * (1 + .08 * Math.sin(phase));
      // Three uneven tongues. Their tips travel independently of the hot center.
      for (const side of [-1, 1, 0]) {
        g.save();
        g.translate(-.14, side * .46);
        g.rotate(-side * .14 + .075 * Math.sin(phase + side * 2));
        g.scale(length * (side ? .73 + side * .09 : 1), (side || 1) * (side ? .62 : .94));
        shape(g,'M0 -.88 Q-1 -.94 -1.94 -.34 L-1.59 -.32 Q-2.2 .26 -3.62 -.17 Q-2.59 .68 -1.65 .35 L-2.06 .69 Q-.62 .48 0 .97Z',edge,'#160720',.09);
        shape(g,'M0 -.7 Q-.7 -.85 -1.89 -.16 L-1.31 -.24 Q-2.15 .28 -2.94 .035 Q-2.42 .52 -1.42 .2 L-1.7 .43 Q-.59 .28 0 .8Z',flame,'#efc56c',.035);
        shape(g,'M-.5 .1 Q-1.3 .34 -2.1 .12 M-.45 .34 Q-1.1 .42 -1.5 .3 M-.5 -.52 Q-1.05 -.6 -1.6 -.28 M-.6 -.3 Q-1.2 -.42 -1.8 -.05',null,edge,.05);
        shape(g,'M0 -.42 Q-.9 -.4 -1.95 .11 Q-1.24 -.04 -1.02 .05 L-1.32 .23 Q-.53 .11 0 .51Z',hot);
        g.restore();
      }
    }
    g.rotate(phase * .6);
    const core = g.createRadialGradient(.08, -.04, .12, 0, 0, 1);
    core.addColorStop(0, '#fff'); core.addColorStop(.4, '#fffef1');
    core.addColorStop(.66, hot); core.addColorStop(.9, flame); core.addColorStop(1, edge);
    g.fillStyle = core; g.beginPath(); g.arc(0, 0, 1, 0, tau); g.fill();
    g.strokeStyle = '#160720'; g.lineWidth = .1; g.stroke(); g.strokeStyle = '#efc56c'; g.lineWidth = .04; g.stroke();
    for (let i = 0; i < 3; i++) {
      g.rotate(tau / 3);
      shape(g,'M-.8 -.5 Q-.12 -1.35 1 -.8 Q.6 -.86 .34 -.74 Q-.32 -.99 -.8 -.5',hot);
      shape(g,'M-.71 -.1 Q-.51 -.84 .34 -.63 Q-.32 -.66 -.71 -.1','#fff');
    }
    g.restore();
  }

  // Keep the charred rank readable. Fire recedes along the edges after the impact.
  function burnHand(E, tileLayer, rect, tier) {
    const [edge, flame, hot] = fireColors[tier];
    const start = E.now(), count = Math.min(15, 5 + Math.ceil(rect.width / 14));
    const drop = tileLayer(g => {
      const age = E.now() - start, k = age / 1240;
      if (k >= 1) { drop(); return; }
      g.translate(rect.left, rect.bottom - 4);
      g.globalAlpha = clamp((1 - k) * 3) * clamp(age / 100);
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1), rim = Math.abs(2 * u - 1);
        const phase = i * 4.2 + age * .016;
        const h = Math.min(72, rect.height) * (.23 + .56 * rim ** 4) * (1 - k) * (1 + .26 * Math.sin(phase));
        g.save(); g.translate(rect.width * u, 0);
        g.transform(1, 0, .22 * Math.sin(phase * .65), 1, 0, 0);
        g.scale(Math.min(14, rect.width / count * 1.35) * (1 - k), h);
        shape(g,'M-1 0 C-1.1 -.4 0 -.4 -.46 -1 Q.4 -.77 .25 -.42 L.8 -.63 Q.59 -.37 1 0 Q0 .28 -1 0',edge);
        shape(g,'M-.85 0 Q-.87 -.18 -.13 -.72 Q.67 -.24 .78 0Z',flame);
        shape(g,'M-.53 0 Q.1 -.17 .28 -.4 L.53 0Z',hot);
        g.restore();
      }
    });
  }

  // Unified elemental palette per style & tier for 8-step spell juice (charge, core, burst, aftermath)
  function stylePalette(style, tier = 1) {
    if (style === 'ice') return tier === 3 ? { edge: '#5a22c9', mid: '#8e62ff', hot: '#9bfdff', rgb0: [185, 252, 255], rgb1: [142, 98, 255] }
      : tier === 2 ? { edge: '#14389c', mid: '#3b8bff', hot: '#b8f8ff', rgb0: [184, 248, 255], rgb1: [59, 139, 255] }
        : { edge: '#1250a8', mid: '#39c2ff', hot: '#d6ffff', rgb0: [214, 255, 255], rgb1: [57, 194, 255] };
    if (style === 'thunder') return tier === 3 ? { edge: '#6d30d9', mid: '#c685ff', hot: '#fff099', rgb0: [255, 240, 153], rgb1: [198, 133, 255] }
      : { edge: '#333cb8', mid: '#7e9cff', hot: '#e3f4ff', rgb0: [227, 244, 255], rgb1: [126, 156, 255] };
    if (style === 'ufo') return tier === 3 ? { edge: '#5a24c4', mid: '#b678ff', hot: '#9efbff', rgb0: [158, 251, 255], rgb1: [182, 120, 255] }
      : tier === 2 ? { edge: '#b53220', mid: '#ff9038', hot: '#fff1a8', rgb0: [255, 241, 168], rgb1: [255, 144, 56] }
        : { edge: '#0d755a', mid: '#3ef0b4', hot: '#d2ffee', rgb0: [210, 255, 238], rgb1: [62, 240, 180] };
    if (style === 'shark' || style === 'kraken') return tier === 3 ? { edge: '#1b2082', mid: '#58b4ff', hot: '#a8ffff', rgb0: [168, 255, 255], rgb1: [88, 180, 255] }
      : tier === 2 ? { edge: '#8a1f36', mid: '#ff6470', hot: '#ffd4b8', rgb0: [255, 212, 184], rgb1: [255, 100, 112] }
        : { edge: '#0b507d', mid: '#38c7e0', hot: '#b8ffff', rgb0: [184, 255, 255], rgb1: [56, 199, 224] };
    if (style === 'katana' || style === 'ninja') {
      const [red, silk] = bladeColors[tier];
      return { edge: red, mid: silk, hot: '#ffffff', rgb0: [255, 244, 250], rgb1: tier === 3 ? [151, 99, 255] : tier === 2 ? [255, 90, 48] : [255, 71, 127] };
    }
    if (style === 'kitsune') return tier === 3 ? { edge: '#5f28cc', mid: '#a87dff', hot: '#9bfdff', rgb0: [155, 253, 255], rgb1: [168, 125, 255] }
      : tier === 2 ? { edge: '#c92616', mid: '#ff8a2b', hot: '#fff3a8', rgb0: [255, 243, 168], rgb1: [255, 138, 43] }
        : { edge: '#265bd4', mid: '#5ee2ff', hot: '#ff96be', rgb0: [170, 245, 255], rgb1: [255, 120, 170] };
    if (style === 'blackhole') return tier === 3 ? { edge: '#46149e', mid: '#b06aff', hot: '#a8f6ff', rgb0: [168, 246, 255], rgb1: [176, 106, 255] }
      : { edge: '#4a1278', mid: '#b34eff', hot: '#ffd8a8', rgb0: [255, 216, 168], rgb1: [179, 78, 255] };
    if (style === 'wolf') return tier === 3 ? { edge: '#4622b5', mid: '#9f6cff', hot: '#9efbff', rgb0: [158, 251, 255], rgb1: [159, 108, 255] }
      : tier === 2 ? { edge: '#991426', mid: '#ff4f5c', hot: '#ffd6b0', rgb0: [255, 214, 176], rgb1: [255, 79, 92] }
        : { edge: '#1c4f9c', mid: '#6bb8ff', hot: '#e3f7ff', rgb0: [227, 247, 255], rgb1: [107, 184, 255] };
    if (style === 'eagle' || style === 'swords' || style === 'cards') return tier === 3 ? { edge: '#6526cc', mid: '#c480ff', hot: '#fff3a8', rgb0: [255, 243, 168], rgb1: [196, 128, 255] }
      : tier === 2 ? { edge: '#bf2616', mid: '#ff7b24', hot: '#fff2a0', rgb0: [255, 242, 160], rgb1: [255, 123, 36] }
        : { edge: '#b56a12', mid: '#ffbf3b', hot: '#fff6c2', rgb0: [255, 246, 194], rgb1: [255, 191, 59] };
    // dragon, cannon, meteors, comet, fist
    const [edge, mid, hot] = fireColors[tier];
    return { edge, mid, hot, rgb0: tier === 3 ? [165, 252, 255] : [255, 232, 117], rgb1: tier === 3 ? [169, 80, 255] : [255, 92, 24] };
  }

  // Step 1: pull glowing elemental streaks inward out of the surrounding air into the caster/weapon.
  function pullCharge(E, x, y, style, tier = 1, count = 2, spread = [52, 118]) {
    const p = stylePalette(style, tier);
    for (let i = 0; i < count; i++) {
      const a = E.rnd(0, tau), d = E.rnd(spread[0], spread[1]);
      const ox = Math.cos(a) * d, oy = Math.sin(a) * d, life = E.rnd(180, 290);
      E.emit({
        x: x + ox, y: y + oy, vx: -ox / (life / 1000), vy: -oy / (life / 1000),
        g: 0, drag: 1, life, s: E.rnd(2.6, 5.2), s1: 1, col: p.rgb0, col1: p.rgb1, streak: true,
      });
    }
  }

  // Step 2: a hot swelling elemental core that pulses in the caster's card/hand before release.
  function spellCore(g, x, y, r, style, tier, time, k = 1) {
    if (r < 1.5 || k <= 0.01) return;
    const p = stylePalette(style, tier);
    const pulse = 1 + .08 * Math.sin(time * .026), rr = r * pulse;
    g.save();
    g.translate(x, y);
    g.globalAlpha *= clamp(k * 1.15) * .82;
    g.globalCompositeOperation = 'lighter';
    halo(g, 0, 0, rr * 1.95, p.mid + '77');
    // Swirling outer energy tongues hugging the growing core
    g.save(); g.rotate(time * .010);
    g.scale(rr * .92, rr * .92);
    for (let i = 0; i < 3; i++) {
      g.rotate(tau / 3);
      shape(g, 'M-.75 -.48 Q-.1 -1.35 1.05 -.78 Q.58 -.82 .3 -.7 Q-.3 -.96 -.75 -.48', p.mid);
    }
    g.restore();
    // Crisp jewel-hot center core (never washes out surrounding cards)
    const cg = g.createRadialGradient(0, 0, 0, 0, 0, rr);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(.28, p.hot);
    cg.addColorStop(.64, p.mid + 'cc');
    cg.addColorStop(1, p.edge + '00');
    g.fillStyle = cg; g.beginPath(); g.arc(0, 0, rr, 0, tau); g.fill();
    if (k > .5) gleam(g, 0, 0, rr * (1.05 + .35 * k), p.hot + 'cc', time * .004);
    g.restore();
  }

  // Step 7: lingering elemental aftermath directly on the struck cards that dies down naturally
  // while keeping the torn card ranks readable in the middle.
  function handAftermath(E, tileLayer, rect, style, tier = 1) {
    if (!rect || rect.width < 8) return;
    if (['dragon', 'cannon', 'meteors', 'comet', 'fist'].includes(style)) {
      burnHand(E, tileLayer, rect, tier);
      E.embers(rect.left, rect.top, rect.width, rect.height, 10 + tier * 4);
      return;
    }
    const p = stylePalette(style, tier), start = E.now(), dur = 1320;
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const pts = Array.from({ length: 10 + tier * 2 }, (_, i) => {
      const a = (i / (10 + tier * 2)) * tau + E.rnd(-.2, .2);
      return {
        u: (i + .5) / (10 + tier * 2),
        x: rect.left + rect.width * ((i + .5) / (10 + tier * 2)),
        y: rect.top + rect.height * E.rnd(.15, .88),
        a, len: E.rnd(12, 26), ph: E.rnd(0, tau),
      };
    });
    const drop = tileLayer((g) => {
      const age = E.now() - start, k = age / dur;
      if (k >= 1) { drop(); return; }
      const fade = clamp((1 - k) * 2.4) * clamp(age / 90);
      g.save();
      g.globalAlpha = fade;
      if (style === 'ice') {
        // Shimmering translucent frost rim + thawing edge crystal needles
        g.strokeStyle = p.hot; g.lineWidth = Math.max(1, (4.5 - 3.5 * k));
        g.beginPath();
        if (g.roundRect) g.roundRect(rect.left - 2, rect.top - 2, rect.width + 4, rect.height + 4, 10);
        else g.rect(rect.left - 2, rect.top - 2, rect.width + 4, rect.height + 4);
        g.stroke();
        for (const q of pts) {
          const h = q.len * (1 - k * .85);
          if (h < 2) continue;
          const bx = q.x, by = q.ph > Math.PI ? rect.top + 2 : rect.bottom - 2;
          const dir = q.ph > Math.PI ? -1 : 1;
          g.save(); g.translate(bx, by); g.rotate(Math.sin(q.ph) * .35);
          g.fillStyle = p.hot;
          g.beginPath(); g.moveTo(-4, 0); g.lineTo(0, dir * h); g.lineTo(4, 0); g.closePath(); g.fill();
          g.fillStyle = '#ffffffcc';
          g.beginPath(); g.moveTo(-1.5, 0); g.lineTo(0, dir * h * .82); g.lineTo(1.5, 0); g.closePath(); g.fill();
          g.restore();
        }
        if (Math.random() < .35 * (1 - k)) {
          E.emit({ x: rect.left + E.rnd(0, rect.width), y: rect.top + E.rnd(0, rect.height), vx: E.rnd(-18, 18), vy: E.rnd(-45, -12), g: 18, life: 380, s: 3.5, s1: 0, col: p.rgb0, col1: p.rgb1 });
        }
      } else if (style === 'thunder' || style === 'ufo') {
        // Flickering electric / plasma arcs dancing across card edges and dying out
        g.globalCompositeOperation = 'lighter';
        const arcs = k < .65 ? 3 : 1;
        for (let i = 0; i < arcs; i++) {
          const tick = Math.floor(age / 65) + i * 7;
          const s0 = (tick * 37 % 100) / 100, s1 = ((tick * 61 + 29) % 100) / 100;
          const x0 = rect.left + rect.width * s0, y0 = rect.top + rect.height * (i % 2 ? .12 : .88);
          const x1 = rect.left + rect.width * s1, y1 = rect.top + rect.height * (i % 2 ? .85 : .15);
          const mx = (x0 + x1) / 2 + Math.sin(tick * 3.1) * 18, my = (y0 + y1) / 2 + Math.cos(tick * 2.7) * 16;
          g.strokeStyle = p.mid; g.lineWidth = 4.2 * (1 - k * .6); g.lineCap = 'round';
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(mx, my); g.lineTo(x1, y1); g.stroke();
          g.strokeStyle = '#fff'; g.lineWidth = 1.6 * (1 - k * .5); g.stroke();
        }
        if (Math.random() < .42 * (1 - k)) {
          E.emit({ x: rect.left + E.rnd(0, rect.width), y: rect.top + E.rnd(0, rect.height), vx: E.rnd(-90, 90), vy: E.rnd(-90, 90), g: 120, life: 180, s: 3, s1: 0, col: p.rgb0, col1: p.rgb1, streak: true });
        }
      } else if (style === 'katana' || style === 'ninja' || style === 'swords' || style === 'wolf') {
        // White-hot slash / claw scars cooling across the struck hand
        g.globalCompositeOperation = 'lighter';
        const cuts = style === 'wolf' ? 3 : 2;
        for (let i = 0; i < cuts; i++) {
          const off = (i - (cuts - 1) / 2) * 16;
          const x0 = rect.left - 8, y0 = rect.bottom - 8 + off * .5;
          const x1 = rect.left + rect.width + 8, y1 = rect.top + 8 + off * .5;
          g.strokeStyle = p.edge; g.lineWidth = (7 - 5 * k); g.lineCap = 'round';
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
          g.strokeStyle = k < .35 ? '#ffffff' : p.mid; g.lineWidth = Math.max(.8, 2.8 * (1 - k)); g.stroke();
        }
      } else if (style === 'shark' || style === 'kraken') {
        // Wet ocean foam & translucent bubbles sliding off the cards
        for (const q of pts) {
          const bx = q.x + Math.sin(age * .006 + q.ph) * 6;
          const by = q.y + k * 34 - Math.sin(q.ph) * 10;
          const rr = Math.max(1.5, (4.5 + (q.len % 5)) * (1 - k * .75));
          g.strokeStyle = p.hot; g.lineWidth = 1.4;
          g.beginPath(); g.arc(bx, by, rr, 0, tau); g.stroke();
          g.fillStyle = '#ffffffaa'; g.beginPath(); g.arc(bx - rr * .3, by - rr * .3, rr * .28, 0, tau); g.fill();
        }
      } else if (style === 'blackhole' || style === 'kitsune') {
        // Void collapse ripples (blackhole) or rising ethereal spirit wisps (kitsune)
        g.globalCompositeOperation = 'lighter';
        if (style === 'blackhole') {
          for (let i = 0; i < 2; i++) {
            const rr = Math.max(6, (rect.width * (.65 - .18 * i)) * (1 - k * .78));
            g.strokeStyle = i ? p.hot : p.mid; g.lineWidth = 3 * (1 - k);
            g.beginPath(); g.ellipse(cx, cy, rr, rr * .42, -.22 + age * .002, 0, tau); g.stroke();
          }
        } else {
          for (const q of pts.slice(0, 8)) {
            const wy = rect.bottom - 4 - k * (46 + q.len);
            const wx = q.x + Math.sin(age * .01 + q.ph) * 10;
            halo(g, wx, wy, (11 + tier * 2) * (1 - k * .7), p.mid + 'cc');
            g.fillStyle = '#fff'; g.beginPath(); g.arc(wx, wy, Math.max(1, 3.2 * (1 - k)), 0, tau); g.fill();
          }
        }
      } else {
        // Eagle & Cards: glowing gale/golden-suit sparkles swirling & settling
        g.globalCompositeOperation = 'lighter';
        for (const q of pts.slice(0, 9)) {
          const gx = q.x + Math.cos(age * .006 + q.ph) * 14 * k;
          const gy = q.y - 24 * k + Math.sin(age * .008 + q.ph) * 8;
          gleam(g, gx, gy, (10 + tier * 2) * (1 - k * .75), p.hot, age * .004 + q.ph);
        }
      }
      g.restore();
    });
  }

  // Step 8 ("burn it to ashes"): heavy/crit hits lift charred ash flakes + glowing cinders off the torn hand.
  function ashDisintegrate(E, tileLayer, rect, style, tier = 1) {
    if (!rect || rect.width < 8) return;
    const p = stylePalette(style, tier), start = E.now(), dur = 1480;
    const flakes = Array.from({ length: 18 + tier * 6 }, () => ({
      x: rect.left + E.rnd(0, rect.width),
      y: rect.top + E.rnd(0, rect.height),
      vx: E.rnd(-38, 38), vy: E.rnd(-115, -35),
      s: E.rnd(2.6, 6.4), rot: E.rnd(0, tau), vr: E.rnd(-5, 5),
      hot: Math.random() < .42, ph: E.rnd(0, tau),
    }));
    const drop = tileLayer((g) => {
      const age = (E.now() - start) / 1000, k = (E.now() - start) / dur;
      if (k >= 1) { drop(); return; }
      for (const f of flakes) {
        const x = f.x + f.vx * age + Math.sin(age * 5 + f.ph) * 9;
        const y = f.y + f.vy * age;
        const al = clamp((1 - k) * 2.2);
        g.save();
        g.translate(x, y); g.rotate(f.rot + f.vr * age);
        g.globalAlpha = al * (f.hot ? .95 : .78);
        g.fillStyle = f.hot && k < .55 ? p.mid : '#1c1824';
        g.fillRect(-f.s * .6, -f.s * .35, f.s * 1.2, f.s * .7);
        if (f.hot && k < .45) {
          g.fillStyle = p.hot;
          g.fillRect(-f.s * .3, -f.s * .2, f.s * .6, f.s * .4);
        }
        g.restore();
      }
    });
  }

  function aftermath(E,x,y,style,tier,color) {
    const start=E.now();
    const water=style==='shark'||style==='kraken', fire=style==='dragon'||style==='kitsune';
    const feathers=style==='eagle'||style==='swords', singular=style==='blackhole';
    const rock=style==='fist'||style==='cannon'||style==='meteors';
    const particles=Array.from({length:12+tier*3},(_,i)=>({
      a:i*2.4, speed:E.rnd(140,460), size:E.rnd(.5,1.25), spin:E.rnd(-6,6)
    }));
    const drop=E.layer(g=>{
      const k=(E.now()-start)/880;
      if(k>=1){ drop(); return; }
      g.save(); g.translate(x,y);
      for(const p of particles) {
        const a=p.a+(singular ? k*5 : fire ? k*1.2 : 0);
        const d=singular ? p.speed*.8*(1-k)**2 : p.speed*(1-(1-k)**2)*.76;
        const drift=singular ? 0 : water ? k*(360*k-240) : fire ? -k*145 : k*(190*k-80);
        g.save(); g.translate(Math.cos(a)*d,Math.sin(a)*d+drift);
        g.globalAlpha=Math.min(1,(1-k)*2);
        g.rotate(a+k*p.spin*(water||fire ? .1:1));
        const s=p.size*(1-.38*k); g.scale(s,s);
        if(feathers) {
          shape(g,'M-22 0 Q-12 -12 13 -8 L8 -4 17 -7 25 -3 Q9 6 4 5 L8 2 0 6 Q-16 7 -22 0',color);
          shape(g,'M-26 2 Q-8 -4 18 -3',null,'#ffffdf',1.6);
        } else if(water) {
          shape(g,'M-24 0 Q14 -16 10 0 Q6 10 -24 0','#41baff','#bcffff',1.3);
          shape(g,'M-8 -2 Q6 -8 6 -2Z','#fff');
        } else if(fire) {
          shape(g,'M-34 -7 Q-22 1 -4 -8 Q12 -10 14 0 Q13 11 -11 6 L-5 2 Q-22 5 -34 -7',style==='kitsune' ? '#55d9ff' : fireColors[tier][1]);
          shape(g,'M-11 0 Q14 -12 9 2 Q4 10 -11 0','#ffed9c');
        } else if(rock) {
          shape(g,'M-14 -5 L0 -12 11 -7 14 8 -6 12Z','#231927','#d27741');
          shape(g,'M-14 -5 L0 -12 11 -7 -2 -1Z','#f9a35d');
        } else if(style==='cards') {
          g.scale(Math.cos(k*8+p.a),1);
          g.fillStyle='#fff6df'; g.fillRect(-9,-13,18,26);
          shape(g,'M0 -9 L6 0 0 9 -6 0Z','#d12951');
        } else if(style==='wolf'||style==='ninja') {
          shape(g,'M-30 -3 Q4 -2 24 -9 L9 -3 24 -4 Q-7 5 -30 -3',color);
        } else {
          shape(g,'M-29 0 L0 -3 12 0 0 3Z',color);
          shape(g,'M-8 0 L0 -1 10 0 0 1Z','#fff');
        }
        g.restore();
      }
      g.restore();
    });
  }
  return { dragonFire, burnHand, handAftermath, ashDisintegrate, spellCore, pullCharge, stylePalette, tempest, aftermath, stage, prepare, katana, swing, cut, ice, snowSeal, glacier, shatter, gleam, halo, gradient, shape, engrave, gild, puff, blast, stroke };
})();
