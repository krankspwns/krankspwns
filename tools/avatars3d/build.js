#!/usr/bin/env node
// Builds glTF 2.0 (.glb) 3D avatar models into public/models/avatars/ and validates every binary.
'use strict';

const fs = require('fs');
const path = require('path');
const { validateGLB } = require('./glb');
const { buildCat } = require('./models/cat');
const { buildFox } = require('./models/fox');
const { buildRobot } = require('./models/robot');
const { buildDragon } = require('./models/dragon');
const { buildPhoenix } = require('./models/phoenix');
const { buildReaper } = require('./models/reaper');

const OUT_DIR = path.resolve(__dirname, '../../public/models/avatars');
const BUILDERS = [buildCat, buildFox, buildRobot, buildDragon, buildPhoenix, buildReaper];

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const filter = process.argv.slice(2);
  const manifest = { version: 1, format: 'glb', yUp: true, forward: '+Z', avatars: [] };

  for (const buildFn of BUILDERS) {
    const { builder, meta } = buildFn();
    if (filter.length && !filter.includes(meta.id)) continue;
    const t0 = Date.now();
    const buf = builder.toGLB();
    const stats = validateGLB(buf);
    const outPath = path.join(OUT_DIR, `${meta.id}.glb`);
    fs.writeFileSync(outPath, buf);
    const ms = Date.now() - t0;
    console.log(
      `[glb] ${meta.id.padEnd(10)} (${meta.tier.padEnd(9)}) ` +
      `${String(stats.triangles).padStart(5)} tris · ${String(stats.materials).padStart(2)} mats · ` +
      `${String(stats.textures)} tex · ${(stats.bytes / 1024).toFixed(1).padStart(6)} KB · ` +
      `anims=[${stats.animations.join(',')}] (${ms}ms)`
    );
    manifest.avatars.push({
      ...meta,
      file: `/models/avatars/${meta.id}.glb`,
      sockets: ['AccessorySocket', 'HandSocket_L', 'HandSocket_R', 'BackSocket'],
      ...stats,
    });
  }

  if (!filter.length) {
    fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  }
  console.log(`Done: ${manifest.avatars.length} validated .glb avatar models in ${OUT_DIR}`);
}

main();
