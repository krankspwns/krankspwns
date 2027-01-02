// node export-strikes.cjs: paints the web's own weapons into Native/Resources/Crown/Strike.
// Reads only local files. Run it again after the web's attack art changes.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..'), pub = path.join(root, 'public'), out = path.join(__dirname, 'Native/Resources/Crown/Strike');
const { chromium } = require(path.join(root, 'node_modules/@playwright/test'));
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const server = http.createServer((q, r) => {
    const f = path.resolve(pub, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(pub + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.on('listening', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage();
  await p.goto(`http://127.0.0.1:${server.address().port}/reckoning.html`); await p.waitForTimeout(800);
  const art = await p.evaluate(async () => {
    const done = {}, B = BattleArt, A = AttackCast, later = ms => new Promise(r => setTimeout(r, ms));
    const sheet = (name, cols, rows, w, h, ox, oy, paint, scale = 1) => {
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = cols * w * scale; c.height = rows * h * scale;
      for (let i = 0; i < cols * rows; i++) {
        g.save(); g.scale(scale, scale); g.beginPath(); g.rect(i % cols * w, Math.floor(i / cols) * h, w, h); g.clip();
        g.translate(i % cols * w + ox, Math.floor(i / cols) * h + oy); paint(g, i); g.restore();
      }
      done[name] = c.toDataURL('image/png');
    };
    const ready = async (style, tier) => { A.warm(style, tier); for (let i = 0; i < 80 && !A.loaded(style, tier); i++) await later(50); A.enter(style, tier); if (!A.loaded(style, tier)) throw Error('art missing ' + style); return A.loaded(style, tier); };
    A.warmHammer(); for (let i = 0; i < 80 && !A.warmHammer(); i++) await later(50);
    for (const t of [1, 2, 3]) {
      sheet('hammer-' + t, 5, 3, 340, 490, 170, 312, (g, i) => A.hammer(g, 0, 0, 1, 0, .75, t, Math.max(.01, i * 4)), .8);
      let im = await ready('cannon', t);
      sheet('cannon-' + t, 2, 1, 250, 130, 125, 65, (g, i) => { const w = im.width / 2, h = w * .52; g.drawImage(im, w * i, 0, w, h, -125, -65, 250, 130); }, 2);
      if (t === 1) sheet('carriage', 1, 1, 150, 90, 75, 16, g => {
        B.shape?.(g, 'M-58 40 L-44 3 34 3 56 40Z', B.gradient(g, 0, 3, 0, 40, '#2c3a5c', '#8fa6c8', '#1b2440'), '#0a0b18', 3);
        B.shape?.(g, 'M-54 31 H50', null, B.gradient(g, -54, 0, 50, 0, '#79401c', '#ffe79c', '#bd722c', '#ffffd2', '#a26119'), 6); }, 2);
      sheet('ball-' + t, 1, 4, 275, 130, 205, 65, (g, i) => {
        const r = 24; B.dragonFire(g, 0, 0, 0, r * 1.05, t, i * 70, 1.35);
        const q = g.createRadialGradient(-r * .3, -r * .35, 2, 0, 0, r), c = [['#d7dde8', '#4b5566', '#4b5566', '#05070a'], ['#fff7cc', '#ff9a24', '#c2561a', '#4a1206'], ['#ffffff', '#a8e8ff', '#7c3aed', '#1e0842']][t - 1];
        c.forEach((v, k) => q.addColorStop([0, .36, .75, 1][k], v)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r * .86, 0, 7); g.fill(); g.strokeStyle = '#ffebA0a0'; g.lineWidth = 1.6; g.stroke(); }, 2);
      im = await ready('ufo', t);
      sheet('ufo-' + t, 5, 2, 250, 250, 125, 120, (g, i) => A.saucer(g, im, 0, 0, 1, 0, i * 43 + 1, .25, t), 1.25);
      sheet('beam-' + t, 4, 1, 170, 260, 85, 20, (g, i) => A.beacon(g, 0, 0, 0, 200, 20, 54, 1, .35, t, i * 180), 1.5);
      im = await ready('swords', t);
      sheet('sword-' + t, 2, 5, 290, 100, 145, 50, (g, i) => A.sword(g, 0, 0, 200, 12, 0, t, 400, im, i / 9), 2);
      sheet('gate-' + t, 1, 1, 260, 150, 130, 75, g => paintSkyGate(g, 0, 0, 100, 1.2, 1, t, 0), 1.5);
      sheet('wings-' + t, 1, 1, 560, 420, 280, 250, g => paintSeraphWings(g, 0, 0, 1, 1, t, 300), 1.5);
      await ready('ice', t);
      sheet('ice-' + t, 2, 3, 240, 90, 120, 45, (g, i) => B.ice(g, 0, 0, 0, 200, 32, t, i * 102), 2);
      sheet('seal-' + t, 1, 1, 250, 250, 125, 125, g => B.snowSeal(g, 0, 0, 100, 0, 1, t), 2);
      sheet('glacier-' + t, 1, 1, 320, 300, 160, 165, g => B.glacier(g, { left: -61, top: -72, width: 122, height: 144, right: 61, bottom: 72, x: -61, y: -72 }, 1, t, 200), 2);
      await ready('comet', t);
      const C = [[[46, '255,120,30', .55], [30, '255,190,80', .7], [14, '255,250,220', .9]], [[52, '60,170,255', .6], [34, '145,235,255', .78], [16, '255,255,255', .95]], [[58, '190,80,255', .62], [38, '255,130,210', .78], [18, '255,250,235', .96]]][t - 1];
      const F = [[[255, 235, 140], [200, 40, 0]], [[175, 245, 255], [40, 120, 255]], [[255, 210, 255], [160, 45, 255]]][t - 1];
      sheet('comet-' + t, 1, 6, 560, 190, 95, 95, (g, i) => {
        // The tail streams away along +x. Fire is packed along it, as the web's particles are.
        g.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 90; k++) { const u = (k * .6180339 + i / 6) % 1, v = Math.sin(k * 12.9898 + i) * 43758.5453 % 1, r = (20 + 26 * u) * (1 - u * .55), x = 20 + u * 430, y = v * (10 + 34 * u) * (1 - .3 * u), c = F[0].map((a, n) => a + (F[1][n] - a) * Math.min(1, u * 1.5)); B.halo(g, x, y, r, '#' + c.map(a => Math.round(a).toString(16).padStart(2, '0')).join('') + Math.round(150 * (1 - u)).toString(16).padStart(2, '0')); }
        for (const [w, c, al] of C) { const q = g.createLinearGradient(0, 0, 420, 0); q.addColorStop(0, `rgba(${c},${al})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w * .5); g.quadraticCurveTo(200, -w * .42, 420, 0); g.quadraticCurveTo(200, w * .42, 0, w * .5); g.fill(); }
        for (let j = 0; j < 2; j++) { const a = i / 6 * Math.PI + j * Math.PI, x = 64 * Math.cos(a), y = 52 * Math.sin(a); g.strokeStyle = ['#ffc888', '#83e5ff', '#fcbcff'][t - 1]; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(90, -y, 196, 0); g.stroke(); B.gleam(g, x, y, 16, g.strokeStyle); }
        const o = g.createRadialGradient(0, 0, 0, 0, 0, 54); o.addColorStop(0, '#fffff0'); o.addColorStop(.32, `rgba(${C[1][1]},.95)`); o.addColorStop(.68, `rgba(${C[0][1]},.55)`); o.addColorStop(1, `rgba(${C[0][1]},0)`); g.fillStyle = o; g.beginPath(); g.arc(0, 0, 54, 0, 7); g.fill();
        g.globalCompositeOperation = 'source-over'; g.rotate(i * 1.2); A.frame(g, 'comet', i, 152); }, 1.5);
    }
    for (const [n, a, c] of [['fire', [255, 200, 80], [190, 30, 0]], ['blue', [140, 235, 255], [35, 95, 240]], ['violet', [230, 150, 255], [130, 30, 240]], ['mint', [150, 255, 210], [20, 130, 110]]]) done['blast-' + n] = B.blast(a, c).toDataURL('image/png');
    return done;
  });
  for (const [n, d] of Object.entries(art)) fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(d.split(',')[1], 'base64'));
  console.log(Object.keys(art).length, 'pictures'); await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
