// All 8 equippable 3D accessories (glTF 2.0 .glb) designed to snap cleanly onto any chibi avatar's
// AccessorySocket (top-of-head) or Head node (eyes/ears/mouth)!
'use strict';

const { hexToRgb255, smoothstep } = require('../math');
const {
  makeSculptSphere, makeSuperEllipsoid, makeLathe, makeTube, makeTorus, makeBlade, makeGem,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { paintTexture, mixRgb } = require('../textures');
const { GlbBuilder } = require('../glb');

function wrapAccessory(id, name, socket, buildFn) {
  const b = new GlbBuilder(`Accessory_${name.replace(/\s+/g, '')}`);
  const root = b.addNode({ name: 'AccessoryRoot' });
  const prims = buildFn(b);
  const mesh = b.addMesh(`${id}Mesh`, prims);
  b.addNode({ name: `${id}Model`, parent: root, mesh });
  return {
    builder: b,
    meta: { id, name, socket, file: `/models/accessories/${id}.glb` },
  };
}

// 1. Party Hat (striped pink cone + gold rim + gold pom-pom)
function buildAccHat() {
  return wrapAccessory('hat', 'Party Hat', 'AccessorySocket', (b) => {
    const tex = b.addTexture(paintTexture(128, 128, (u, v) => {
      const stripe = Math.sin((u * 4 + v * 5) * Math.PI * 2) > 0.35 ? 1 : 0;
      const col = mixRgb(hexToRgb255('#ff68ac'), hexToRgb255('#ffe2f0'), stripe * 0.72);
      return [col[0], col[1], col[2], 255];
    }), 'acc_hat_tex');
    const mCone = b.addMaterial({ name: 'HatCone', baseColorTexture: tex, roughness: 0.56 });
    const mGold = b.addMaterial({ name: 'HatGold', color: '#ffd23f', metallic: 0.75, roughness: 0.25 });

    const cone = makeLathe({
      profile: [[0.145, 0.0], [0.135, 0.03], [0.075, 0.17], [0.014, 0.295], [0.002, 0.30]],
      segU: 26,
    });
    const rim = transformMesh(makeTorus({ R: 0.142, r: 0.022, segU: 26, segV: 10 }), { pos: [0, 0.012, 0] });
    const pom = transformMesh(makeSculptSphere({ rx: 0.044, ry: 0.044, rz: 0.044, segU: 18, segV: 12 }), { pos: [0, 0.315, 0] });
    return [
      { mesh: cone, material: mCone },
      { mesh: mergeMeshes([rim, pom]), material: mGold },
    ];
  });
}

// 2. Cool Shades (sleek dark sunglasses with sky-blue specular glint)
function buildAccShades() {
  return wrapAccessory('shades', 'Cool Shades', 'Head', (b) => {
    const mFrame = b.addMaterial({ name: 'ShadesFrame', color: '#14182b', metallic: 0.45, roughness: 0.16 });
    const mLens = b.addMaterial({ name: 'ShadesLens', color: '#182442', metallic: 0.82, roughness: 0.06 });
    const mGlint = b.addMaterial({ name: 'ShadesGlint', color: '#7fc2ff', emissive: '#58aeff', emissiveIntensity: 0.65, roughness: 0.12 });

    // Positioned at standard chibi Head eye level (y=0.248, z=0.258)
    const lensL = transformMesh(makeSuperEllipsoid({ rx: 0.092, ry: 0.062, rz: 0.022, n1: 0.42, n2: 0.42, segU: 20, segV: 14 }), {
      pos: [0.108, 0.248, 0.268], rot: [0, 0.20, 0],
    });
    const rimL = transformMesh(makeSuperEllipsoid({ rx: 0.102, ry: 0.070, rz: 0.020, n1: 0.40, n2: 0.40, segU: 20, segV: 14 }), {
      pos: [0.108, 0.248, 0.258], rot: [0, 0.20, 0],
    });
    const bridge = transformMesh(makeSuperEllipsoid({ rx: 0.048, ry: 0.014, rz: 0.016, n1: 0.4, n2: 0.4, segU: 12, segV: 8 }), {
      pos: [0, 0.272, 0.278],
    });
    const templeL = makeTube({
      points: [[0.195, 0.270, 0.245], [0.275, 0.268, 0.12], [0.285, 0.255, -0.02]],
      segL: 12, segR: 8, radiusFn: () => 0.013,
    });
    const glintL = makeTube({
      points: [[0.068, 0.274, 0.292], [0.118, 0.242, 0.284]],
      segL: 6, segR: 6, radiusFn: () => 0.008,
    });
    return [
      { mesh: mergeMeshes([rimL, mirrorX(rimL), bridge, templeL, mirrorX(templeL)]), material: mFrame },
      { mesh: mergeMeshes([lensL, mirrorX(lensL)]), material: mLens },
      { mesh: mergeMeshes([glintL, mirrorX(glintL)]), material: mGlint },
    ];
  });
}

// 3. Royal Gold Crown (metallic 5-point crown with ruby & sapphire gems!)
function buildAccCrown() {
  return wrapAccessory('crown', 'Royal Crown', 'AccessorySocket', (b) => {
    const mGold = b.addMaterial({ name: 'CrownGold', color: '#ffcf40', metallic: 0.90, roughness: 0.18 });
    const mRuby = b.addMaterial({ name: 'CrownRuby', color: '#ff3b54', emissive: '#e01834', emissiveIntensity: 0.65, metallic: 0.2, roughness: 0.10 });
    const mCyan = b.addMaterial({ name: 'CrownSapphire', color: '#38d2ff', emissive: '#00a8ff', emissiveIntensity: 0.65, metallic: 0.2, roughness: 0.10 });

    const band = transformMesh(makeTorus({ R: 0.158, r: 0.028, segU: 30, segV: 12 }), { pos: [0, 0.022, 0] });
    const wall = makeLathe({
      profile: [[0.148, 0.02], [0.168, 0.08], [0.155, 0.08], [0.138, 0.02]],
      segU: 30,
    });
    const spikes = [], rubies = [], sapphires = [];
    const N = 5;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const sx = Math.sin(a) * 0.160, sz = Math.cos(a) * 0.160;
      const isFront = i === 0;
      const h = isFront ? 0.145 : 0.115;
      spikes.push(transformMesh(makeBlade({ length: h, width: 0.075, thickness: 0.032 }), {
        pos: [sx, 0.055, sz], rot: [Math.cos(a) * 0.16, a, -Math.sin(a) * 0.16],
      }));
      const gem = transformMesh(makeGem({ rx: 0.024, ry: 0.026, rz: 0.024, sides: 6 }), {
        pos: [sx * 1.06, 0.068 + h, sz * 1.06],
      });
      if (i % 2 === 0) sapphires.push(gem); else rubies.push(gem);
    }
    const frontRuby = transformMesh(makeGem({ rx: 0.030, ry: 0.036, rz: 0.022, sides: 6 }), { pos: [0, 0.058, 0.184] });
    rubies.push(frontRuby);

    return [
      { mesh: mergeMeshes([band, wall, ...spikes]), material: mGold },
      { mesh: mergeMeshes(rubies), material: mRuby },
      { mesh: mergeMeshes(sapphires), material: mCyan },
    ];
  });
}

// 4. Studio Headphones (over-the-head band + padded cobalt ear cups!)
function buildAccHeadphones() {
  return wrapAccessory('headphones', 'Headphones', 'Head', (b) => {
    const mBand = b.addMaterial({ name: 'HPBand', color: '#262b40', metallic: 0.45, roughness: 0.36 });
    const mBlue = b.addMaterial({ name: 'HPCupBlue', color: '#3b74ff', metallic: 0.48, roughness: 0.24 });
    const mCushion = b.addMaterial({ name: 'HPCushion', color: '#181c2c', roughness: 0.85 });

    // Overhead arch centered over chibi head (y=0.228..0.52)
    const archPts = [];
    for (let i = 0; i <= 16; i++) {
      const a = -Math.PI * 0.54 + (i / 16) * Math.PI * 1.08;
      archPts.push([Math.sin(a) * 0.315, 0.245 + Math.cos(a) * 0.295, 0]);
    }
    const arch = makeTube({ points: archPts, segL: 24, segR: 12, radiusFn: () => [0.024, 0.032] });

    const cupL = transformMesh(makeSculptSphere({ rx: 0.056, ry: 0.105, rz: 0.098, segU: 20, segV: 14 }), { pos: [0.312, 0.220, 0] });
    const padL = transformMesh(makeTorus({ R: 0.072, r: 0.028, segU: 22, segV: 12 }), { pos: [0.278, 0.220, 0], rot: [0, 0, Math.PI * 0.5] });
    return [
      { mesh: arch, material: mBand },
      { mesh: mergeMeshes([cupL, mirrorX(cupL)]), material: mBlue },
      { mesh: mergeMeshes([padL, mirrorX(padL)]), material: mCushion },
    ];
  });
}

// 5. Golden Angel Halo (floating luminous golden ring!)
function buildAccHalo() {
  return wrapAccessory('halo', 'Angel Halo', 'AccessorySocket', (b) => {
    const mHalo = b.addMaterial({ name: 'HaloGold', color: '#ffe570', emissive: '#ffbf24', emissiveIntensity: 0.95, metallic: 0.65, roughness: 0.18 });
    const ring = transformMesh(makeTorus({ R: 0.195, r: 0.024, segU: 36, segV: 14 }), { pos: [0, 0.14, 0] });
    return [{ mesh: ring, material: mHalo }];
  });
}

// 6. Gentleman Mustache (sculpted curled dark-espresso handlebar mustache!)
function buildAccMustache() {
  return wrapAccessory('mustache', 'Mustache', 'Head', (b) => {
    const mHair = b.addMaterial({ name: 'MustacheHair', color: '#382210', roughness: 0.72 });
    const sideL = makeTube({
      points: [[0, 0.168, 0.285], [0.055, 0.174, 0.292], [0.118, 0.156, 0.276], [0.165, 0.172, 0.252]],
      segL: 16, segR: 10, radiusFn: (t) => 0.026 * Math.sin(t * Math.PI * 0.85 + 0.25) * (1 - 0.55 * t) + 0.006,
    });
    return [{ mesh: mergeMeshes([sideL, mirrorX(sideL)]), material: mHair }];
  });
}

// 7. Devil Horns (curved glossy ruby-crimson horns!)
function buildAccHorns() {
  return wrapAccessory('horns', 'Devil Horns', 'AccessorySocket', (b) => {
    const mHorn = b.addMaterial({ name: 'DevilHornRed', color: '#eb2d38', emissive: '#8f0a14', emissiveIntensity: 0.25, roughness: 0.26, metallic: 0.15 });
    const hornL = makeTube({
      points: [[0.135, -0.02, 0.03], [0.195, 0.07, 0.02], [0.220, 0.17, -0.01], [0.185, 0.23, -0.02]],
      segL: 16, segR: 12, radiusFn: (t) => 0.044 * (1 - 0.85 * t),
    });
    return [{ mesh: mergeMeshes([hornL, mirrorX(hornL)]), material: mHorn }];
  });
}

// 8. Blossom Flower (5 pastel-pink petals + sunny golden center!)
function buildAccFlower() {
  return wrapAccessory('flower', 'Blossom Flower', 'AccessorySocket', (b) => {
    const mPetal = b.addMaterial({ name: 'FlowerPetal', color: '#ff88bc', roughness: 0.58 });
    const mCenter = b.addMaterial({ name: 'FlowerCenter', color: '#ffd23f', roughness: 0.42 });
    const mLeaf = b.addMaterial({ name: 'FlowerLeaf', color: '#42b862', roughness: 0.62 });

    const petals = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      petals.push(transformMesh(makeSculptSphere({ rx: 0.056, ry: 0.024, rz: 0.056, segU: 16, segV: 10 }), {
        pos: [0.165 + Math.cos(a) * 0.068, 0.022, 0.055 + Math.sin(a) * 0.068], rot: [0.28, 0, -0.35],
      }));
    }
    const center = transformMesh(makeSculptSphere({ rx: 0.044, ry: 0.032, rz: 0.044, segU: 16, segV: 12 }), {
      pos: [0.165, 0.030, 0.055], rot: [0.28, 0, -0.35],
    });
    const leaf = transformMesh(makeBlade({ length: 0.11, width: 0.058, thickness: 0.018 }), {
      pos: [0.125, 0.01, 0.025], rot: [0.4, 0.5, 1.1],
    });
    return [
      { mesh: mergeMeshes(petals), material: mPetal },
      { mesh: center, material: mCenter },
      { mesh: leaf, material: mLeaf },
    ];
  });
}

const ACCESSORY_BUILDERS = [
  buildAccHat, buildAccShades, buildAccCrown, buildAccHeadphones,
  buildAccHalo, buildAccMustache, buildAccHorns, buildAccFlower,
];

module.exports = { ACCESSORY_BUILDERS };
