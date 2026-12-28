#!/usr/bin/env node
// Builds all glTF 2.0 (.glb) 3D avatar models + equippable 3D accessories into public/models/
// and validates every binary against the glTF 2.0 specification.
'use strict';

const fs = require('fs');
const path = require('path');
const { GlbBuilder, validateGLB } = require('./glb');

const { buildRobot } = require('./models/robot');
const { buildDragon } = require('./models/dragon');
const { buildPhoenix } = require('./models/phoenix');
const { buildReaper } = require('./models/reaper');
const { buildAlien, buildGhost, buildWizard, buildNinja } = require('./models/shop-chars');
const { buildShadowPhoenix, buildMoonWolf, buildThunderTiger, buildGoldLion } = require('./models/legendaries');
const { ACCESSORY_BUILDERS } = require('./models/accessories');

// See blender/sculpt.py
const SCULPTED = new Set(['panda', 'cat', 'fox', 'dog', 'rabbit', 'bear', 'frog',
  'lion', 'pig', 'koala', 'owl', 'tiger', 'penguin', 'monkey', 'elephant', 'mouse', 'chicken', 'cow', 'dino', 'unicorn']);

const AVATAR_DIR = path.resolve(__dirname, '../../public/models/avatars');
const ACC_DIR = path.resolve(__dirname, '../../public/models/accessories');

async function main() {
  // Import the same pinned browser module on Node 18+, independent of the package's CommonJS mode.
  const vendor = fs.readFileSync(path.resolve(__dirname, '../../public/vendor/three-0.170.0.module.min.js'));
  const THREE = await import('data:text/javascript;base64,' + vendor.toString('base64'));
  const { buildFriend, buildFox, buildSunFox, buildSamurai, buildImmortal, buildEnchanted, decorate, dress, finish } = require('./models/sculpts')(THREE);

  // Reuse the skeleton and clips while sculpting each Immortal edition separately.
  const immortal = (id, name, build) => () => {
    const { builder, meta } = build();
    builder.name = 'Avatar_' + name;
    return { builder, meta: { ...meta, id, name, tier: 'immortal' } };
  };
  // Painted eyes, soft blush, strands and baked shadows. Masked and glowing-eyed characters keep their plain finish.
  const polished = (build) => () => {
    GlbBuilder.defer = GlbBuilder.small = true;
    const made = build();
    dress(made.builder, made.meta.id);
    finish(made.builder, made.meta.id);
    GlbBuilder.defer = GlbBuilder.small = false;
    return { ...made, dressed: true };
  };
  const compact = (build) => () => { GlbBuilder.small = true; const made = build(); decorate(made.builder, made.meta.id); GlbBuilder.small = false; return { ...made, dressed: true }; };
  const AVATAR_BUILDERS = [
    // 20 Free Animals
    ...require('../../lib/catalog').AVATARS.map(id => id === 'fox' ? buildFox : () => buildFriend(id)),
    // 6 Shop / Premium Characters
    polished(buildDragon), buildRobot, polished(buildAlien), polished(buildGhost), polished(buildWizard), buildNinja,
    // 7 Legendary Characters
    polished(buildPhoenix), polished(buildShadowPhoenix), polished(buildMoonWolf), buildSamurai,
    polished(buildThunderTiger), polished(buildGoldLion), buildReaper,
    () => buildImmortal('chronarch', 'Chronarch'),
    compact(() => buildImmortal('oni', 'Cinder Oni')),
    compact(() => buildImmortal('lotus', 'Lotus Queen')),
    compact(immortal('sunfox', 'Sun Fox', buildSunFox)),
    polished(immortal('seraph', 'Seraph', () => buildMoonWolf(true))),
    polished(immortal('leviathan', 'Leviathan', () => buildDragon(true))),
    // Enchanted set
    () => buildEnchanted('princess', 'Rose Princess', 'legendary'),
    () => buildEnchanted('fairy', 'Butterfly Fairy', 'legendary'),
    () => buildEnchanted('witch', 'Star Witch', 'legendary'),
    () => buildEnchanted('popstar', 'Pop Star', 'legendary'),
    () => buildEnchanted('mermaid', 'Pearl Mermaid', 'immortal'),
    () => buildEnchanted('moongoddess', 'Moon Goddess', 'immortal'),
    () => {
      const model = buildImmortal('spadeking', 'King of Spades');
      model.meta.tier = 'exclusive';
      return model;
    },
  ];

  fs.mkdirSync(AVATAR_DIR, { recursive: true });
  fs.mkdirSync(ACC_DIR, { recursive: true });
  const args = process.argv.slice(2), rigs = args.includes('--rigs') && args.splice(args.indexOf('--rigs'), 2)[1];
  const filter = args;
  const manifest = {
    version: 1,
    format: 'glb',
    yUp: true,
    forward: '+Z',
    avatars: [],
    accessories: [],
  };

  let totalBytes = 0;
  for (const buildFn of AVATAR_BUILDERS) {
    const { builder, meta, dressed } = buildFn();
    if (filter.length && !filter.includes(meta.id)) continue;
    if (meta.tier !== 'free' && !dressed) decorate(builder, meta.id);
    const t0 = Date.now();
    const file = path.join(AVATAR_DIR, `${meta.id}.glb`);
    if (rigs) {
      fs.mkdirSync(rigs, { recursive: true });
      fs.writeFileSync(path.join(rigs, `${meta.id}.glb`), builder.toGLB());
      continue;
    }
    // Sculpted in Blender: keep the finished model and only refresh its manifest entry.
    const buf = SCULPTED.has(meta.id) ? fs.readFileSync(file) : builder.toGLB();
    const stats = validateGLB(buf);
    fs.writeFileSync(file, buf);
    totalBytes += stats.bytes;
    console.log(
      `[av ] ${meta.id.padEnd(14)} (${meta.tier.padEnd(9)}) ` +
      `${String(stats.triangles).padStart(5)} tris · ${String(stats.materials).padStart(2)} mats · ` +
      `${(stats.bytes / 1024).toFixed(0).padStart(4)} KB (${Date.now() - t0}ms)`
    );
    manifest.avatars.push({
      ...meta,
      file: `/models/avatars/${meta.id}.glb`,
      sockets: ['AccessorySocket', 'HandSocket_L', 'HandSocket_R', 'BackSocket'],
      ...stats,
    });
  }

  for (const buildFn of ACCESSORY_BUILDERS) {
    const { builder, meta } = buildFn();
    if (filter.length && !filter.includes(meta.id)) continue;
    const buf = builder.toGLB();
    const stats = validateGLB(buf);
    fs.writeFileSync(path.join(ACC_DIR, `${meta.id}.glb`), buf);
    totalBytes += stats.bytes;
    console.log(
      `[acc] ${meta.id.padEnd(14)} (${meta.socket.padEnd(15)}) ` +
      `${String(stats.triangles).padStart(5)} tris · ${(stats.bytes / 1024).toFixed(0).padStart(4)} KB`
    );
    manifest.accessories.push({ ...meta, ...stats });
  }

  if (!filter.length) {
    fs.writeFileSync(path.join(AVATAR_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  }
  console.log(
    `\nDone: ${manifest.avatars.length} avatars + ${manifest.accessories.length} accessories ` +
    `(${(totalBytes / 1024 / 1024).toFixed(2)} MB total)`
  );
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
