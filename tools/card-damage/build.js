// Run after changing paint.js or selecting a new end variant in src/stage.js.
// The PNGs are checked in so production builds don't need a browser.
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs/promises');

async function build() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ path: path.resolve(__dirname, '../../src/stage.js') });
    await page.addScriptTag({ path: path.resolve(__dirname, '../../src/attack-art.js') });
    await page.addScriptTag({ path: path.resolve(__dirname, '../../src/showdown.js') }); // shuriken artwork
    await page.addScriptTag({ path: path.resolve(__dirname, 'paint.js') });
    const assets = await page.evaluate(() => {
      const files = {};
      for (const style of Object.keys(ATK_ENDS)) {
        const kind = damageKind(style);
        if (kind === 'bitten') continue; // SVG bite cutout
        const art = paintDamage(kind);
        for (const [key, url] of Object.entries(damageLayers(kind))) {
          if (Array.isArray(url)) url.forEach((u, i) => files[u] = art[key + i].toDataURL());
          else files[url] = art[key].toDataURL();
        }
      }
      return files;
    });
    const dir = path.resolve(__dirname, '../../public/card-damage');
    await fs.mkdir(dir, { recursive: true });
    for (const [url, data] of Object.entries(assets)) {
      await fs.writeFile(path.join(dir, path.basename(url)), Buffer.from(data.split(',')[1], 'base64'));
    }
    console.log('Rendered', Object.keys(assets).length, 'card damage layers');
  } finally {
    await browser.close();
  }
}
build().catch(err => { console.error(err); process.exitCode = 1; });
