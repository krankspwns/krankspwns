// Run after build.js, outside npm run build. Render one WebP per catalog entry
// in an isolated browser with only local assets available.
'use strict';
const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../public');
const { royalTiers } = require('../../lib/catalog');
const { avatars } = require('../../public/models/avatars/manifest.json');
const destination = path.join(root, 'avatars/chibi');
async function main() {
  fs.mkdirSync(destination, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage();
    await page.route('**/*', (route) => {
      const file = new URL(route.request().url()).pathname;
      if (file === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas></canvas>' });
      if (file !== '/models/avatars/manifest.json' && !/^\/(avatars3d|vendor|models\/(avatars|accessories))\/[\w.-]+\.(js|glb)$/.test(file)) return route.abort();
      return route.fulfill({ path: path.join(root, file) });
    });
    await page.goto('http://avatars.local/');
    await page.evaluate(async () => {
      const { Box3 } = await import('/vendor/three-0.170.0.module.min.js');
      const { studio, character } = await import('/avatars3d/studio.js');
      const canvas = document.querySelector('canvas'),
        view = studio(canvas, 512);
      const tile = document.createElement('canvas');
      tile.width = tile.height = 256;
      const ctx = tile.getContext('2d');
      const crops = {
        princess: [.87, .87], fairy: [.87, .90], witch: [.93, 1.0], popstar: [.86, .90], mermaid: [.87, .87], moongoddess: [.90, .97],
        // center Y, square extent (model units)
        spadeking: [.874,1.185],
        chronarch: [.84,1.17], oni: [.84,1.18], lotus: [.85,1.16],
        sunfox: [0.80, 1.13], seraph: [0.91, 1.1], leviathan: [0.87, 1.12],
        fox: [.80, 1.13],
        dog: [.80, 1.06],
        bear: [.80, 1.06],
        frog: [.79, 1.12],
        lion: [.80, 1.18],
        pig: [.80, 1.10],
        koala: [.80, 1.18],
        owl: [.80, 1.12],
        tiger: [.80, 1.08],
        penguin: [.80, 1.10],
        monkey: [.80, 1.12],
        elephant: [.79, 1.26],
        mouse: [.83, 1.18],
        chicken: [.80, 1.10],
        cow: [.80, 1.18],
        dino: [.81, 1.14],
        unicorn: [.86, 1.22],
        samurai: [0.923, 0.967],
        rabbit: [.90, 1.30],
        ghost: [.89, 1.26],
        reaper: [0.95, 1.03],
        robot: [.85, 1.1], dragon: [.834, 1.12],
        wizard: [.918, 1.39],
        alien: [.879, 1.14],
        phoenix: [0.923, 1.065],
        shadowphoenix: [0.929, 1.1],
        goldlion: [0.895, 1.025],
        panda: [.80, 1.06],
        cat: [.80, 1.13],
        ninja: [0.82, 0.826],
        moonwolf: [0.92, 1.03],
        thundertiger: [0.885, 1.014],
      };
      window.portrait = async ({ id, tier, acc }) => {
        const { scene } = await character(id, acc);
        view.scene.add(scene);
        let [y, w] = crops[id] || (tier === 'free' ? [.737, 1.014] : [0.827, 0.948]);
        const hat = scene.getObjectByName('Headpiece');
        if (!acc && hat && (tier==='free' || tier==='shop')) {
          const top = new Box3().setFromObject(hat,true).max.y;
          const extra = Math.max(0,top+.055-y-w/2);
          y+=extra/2; w+=extra;
        }
        // Include the full headpiece inside the circular portrait without shrinking the face more than needed.
        if (acc) {
          scene.rotation.y = .12;
          scene.updateMatrixWorld(true);
          const bounds = new Box3().setFromObject(scene.getObjectByName('AccessorySocket'), true);
          const span = Math.max(w, (bounds.max.y - y + .53*w) / .94);
          view.frame(0, y + .5*span - .53*w, span, .105);
        } else view.frame(0, y, w, 0.035);
        view.draw();
        const grad = ctx.createRadialGradient(113, 72, 4, 130, 128, 177);
        const colors =
          tier === 'exclusive' ? ['#ffb142','#671335'] :
          tier === 'immortal' ? ({ chronarch:['#619bff','#17063f'], oni:['#48dfff','#252068'], lotus:['#85ffcf','#2b3762'], sunfox: ['#ef893e','#641d41'], seraph: ['#e192ff','#422382'], leviathan: ['#40edda','#092a57'], mermaid: ['#8fd8ff','#5b3a9e'], moongoddess: ['#8fa4ff','#1b1f56'] })[id] :
          tier === 'legendary'
            ? ['#a867ba', '#32235d']
            : tier === 'shop'
              ? ['#68d9ed', '#334685']
              : ['lion', 'cat', 'tiger', 'chicken', 'bear', 'monkey', 'dog', 'pig'].includes(id)
                ? ['#a2e9ed', '#428391']
                : ['#bea9ee', '#594a96'];
        grad.addColorStop(0, colors[0]);
        grad.addColorStop(1, colors[1]);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(canvas, 0, 0, 256, 256);
        view.scene.remove(scene);
        scene.traverse((o) => {
          o.geometry?.dispose();
          o.material?.map?.dispose();
          o.material?.dispose();
        });
        return tile.toDataURL('image/webp', 0.92).split(',')[1];
      };
    });
    const pieces = Object.values(royalTiers).flatMap(tier => tier.acc);
    for (const avatar of avatars) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(avatar.id)) continue;
      for (const acc of ['', ...pieces]) {
        const data = await page.evaluate(a => window.portrait(a), { ...avatar, acc });
        const file = avatar.id + (acc ? '-' + acc : '') + '.webp';
        fs.writeFileSync(path.join(destination, file), Buffer.from(data, 'base64'));
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
