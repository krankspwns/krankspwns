// Verifies complete catalog parity & glTF 2.0 structural validity for all avatars and accessories.
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const catalog = require('../lib/catalog');
const { validateGLB } = require('../tools/avatars3d/glb');

// Both materials must meet along a shared edge with continuous shading.
const dies = require('../tools/avatars3d/blender/dies.json');
for (const [name, [vertices, rim, face]] of Object.entries(dies)) {
  const edges = new Set();
  for (const indices of [rim, face]) {
    assert(indices.length && indices.length % 3 === 0, name);
    for (let t = 0; t < indices.length; t += 3) {
      for (let i = 0; i < 3; i++) {
        const a = indices[t + i], b = indices[t + (i + 1) % 3];
        assert(a !== b && vertices[a] && !edges.has(a + ',' + b), name);
        edges.add(a + ',' + b);
      }
    }
  }
  for (const edge of edges) {
    assert(edges.has(edge.split(',').reverse().join(',')), name + ' has an open edge');
  }
  for (const v of vertices) assert(Math.abs(Math.hypot(...v.slice(3)) - 1) < .0001, name);
}

const AV_DIR = path.resolve(__dirname, '../public/models/avatars');
const ACC_DIR = path.resolve(__dirname, '../public/models/accessories');
const manifest = JSON.parse(fs.readFileSync(path.join(AV_DIR, 'manifest.json'), 'utf8'));

const expectedAvatars = [...catalog.AVATARS, ...Object.keys(catalog.PREMIUM), 'spadeking'];
const expectedAccessories = Object.keys(catalog.ACC_PRICE);

assert.strictEqual(manifest.avatars.length, expectedAvatars.length, 'Every catalog avatar must have a 3D model');
assert.strictEqual(manifest.accessories.length, expectedAccessories.length, 'Every catalog accessory must have a 3D model');

for (const id of expectedAvatars) {
  const entry = manifest.avatars.find((a) => a.id === id);
  assert(entry, `Missing manifest entry for avatar "${id}"`);
  const filePath = path.join(AV_DIR, `${id}.glb`);
  assert(fs.existsSync(filePath), `Missing .glb file for avatar "${id}"`);
  const glb = fs.readFileSync(filePath);
  const stats = validateGLB(glb);
  assert.strictEqual(stats.bytes, entry.bytes, `Stale manifest for ${id}`);
  const json = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  for (const socket of [...entry.sockets, 'Head']) {
    assert(json.nodes.some(n => n.name === socket), `Missing ${socket} on ${id}`);
  }
  if (json.materials.some(m => m.name === 'JewelEye')) {
    const blink = json.nodes.findIndex(n => n.name === 'Blink');
    const idle = json.animations.find(a => a.name === 'Idle');
    assert(blink >= 0 && idle.channels.some(c => c.target.node === blink && c.target.path === 'scale'),
      `Missing idle blink on ${id}`);
  }
  if (json.skins) {
    // Sculpted bodies must follow the same joints the games pose directly.
    const joints = json.skins[0].joints.map(i => json.nodes[i].name);
    for (const joint of ['Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R']) assert(joints.includes(joint), `Unskinned ${joint} on ${id}`);
  }
  const portrait = fs.readFileSync(path.join(AV_DIR, '../../avatars/chibi', id + '.webp'));
  assert.strictEqual(portrait.toString('ascii', 8, 12), 'WEBP', `Invalid portrait for ${id}`);
  assert(portrait.length < 32 * 1024, `Oversized portrait for ${id}`);
  for (const tier of Object.values(catalog.royalTiers)) {
    for (const acc of tier.acc) {
      const equipped = fs.readFileSync(path.join(AV_DIR, '../../avatars/chibi', id + '-' + acc + '.webp'));
      assert.strictEqual(equipped.toString('ascii', 8, 12), 'WEBP');
      assert(!equipped.equals(portrait) && equipped.length < 32768, 'Invalid gear portrait ' + id + '/' + acc);
    }
  }
  assert(stats.triangles > 3000, `Avatar "${id}" mesh too sparse (${stats.triangles} tris)`);
  assert.deepStrictEqual(stats.animations, ['Idle', 'Walk', 'Jump', 'Celebrate'], `Avatar "${id}" missing standard animations`);
}

for (const id of expectedAccessories) {
  const entry = manifest.accessories.find((a) => a.id === id);
  assert(entry, `Missing manifest entry for accessory "${id}"`);
  const filePath = path.join(ACC_DIR, `${id}.glb`);
  assert(fs.existsSync(filePath), `Missing .glb file for accessory "${id}"`);
  const stats = validateGLB(fs.readFileSync(filePath));
  assert(stats.triangles > 400, `Accessory "${id}" mesh too sparse (${stats.triangles} tris)`);
  assert(['AccessorySocket', 'Head'].includes(entry.socket), `Unexpected socket "${entry.socket}" for "${id}"`);
}

console.log(`3D Avatars: all ${expectedAvatars.length} avatars + ${expectedAccessories.length} accessories validated as glTF 2.0 (.glb)`);
