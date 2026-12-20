// Sculpted 3D chibi Free Animal avatars (Batch 2: Lion, Tiger, Koala, Monkey, Elephant, Cow)
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeTube, makeTorus, makeBlade,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { makeCoatTexture, makeEyeTexture, mixRgb, paintTexture } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
const {
  makeChibiHead, makeChibiTorso, makeBellyPatch,
  makeEyePair, makeBlushPair, makeScarf, makeCuteMouth,
} = require('../parts');
const { addStandardLimbs } = require('./animals-pets');

// ==================== 7. LION ====================
function buildLion() {
  const b = new GlbBuilder('Avatar_Lion');
  const rig = createChibiRig(b, {
    hipsY: 0.255, torsoY: 0.0, headY: 0.355,
    armPosL: [0.200, 0.255, 0.012], armPosR: [-0.200, 0.255, 0.012],
    legPosL: [0.100, 0.0, 0.0], legPosR: [-0.100, 0.0, 0.0],
    tailPos: [0, 0.070, -0.180], accessoryY: 0.30,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#ffde8a', botHex: '#eba034', furAmp: 7 }), 'lion_head_tex');
  // Rich warm cinnamon-amber-to-honey mane gradient!
  const maneTex = b.addTexture(paintTexture(128, 256, (_u, v) => {
    let col = mixRgb(hexToRgb255('#b45212'), hexToRgb255('#e5861e'), smoothstep(0.08, 0.60, v));
    col = mixRgb(col, hexToRgb255('#f8b848'), smoothstep(0.60, 0.96, v));
    return [col[0], col[1], col[2], 255];
  }), 'lion_mane_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#2e1808', irisLightHex: '#bd7220', fullIris: true }), 'lion_eye_tex');

  const mFur = b.addMaterial({ name: 'LionFur', baseColorTexture: headTex, roughness: 0.72 });
  const mBodyFur = b.addMaterial({ name: 'LionBodyFur', color: '#f4ba54', roughness: 0.74 });
  const mMane = b.addMaterial({ name: 'LionMane', baseColorTexture: maneTex, roughness: 0.78 });
  const mCream = b.addMaterial({ name: 'LionCream', color: '#fff3da', roughness: 0.76 });
  const mPink = b.addMaterial({ name: 'LionEarPink', color: '#ffb6c4', roughness: 0.68 });
  const mNose = b.addMaterial({ name: 'LionNose', color: '#7a3c1c', roughness: 0.28 });
  const mMouth = b.addMaterial({ name: 'LionMouth', color: '#5e2c14', roughness: 0.55 });
  const mBlush = b.addMaterial({ name: 'LionBlush', color: '#ff8da0', roughness: 0.74 });
  const mEye = b.addMaterial({ name: 'LionEye', baseColorTexture: eyeTex, roughness: 0.07, metallic: 0.05 });
  const mScarf = b.addMaterial({ name: 'LionScarf', color: '#c82e36', roughness: 0.76 });
  const mGold = b.addMaterial({ name: 'LionCharm', color: '#ffd24c', metallic: 0.86, roughness: 0.22 });

  const headBase = makeChibiHead({ rx: 0.258, ry: 0.236, rz: 0.252, cheekPuff: 0.036, snoutBulge: 0.026 });

  // Lush sculpted layered fluffy teardrop-tuft lion mane (NO bread-roll balls!) + cute swooping forehead forelock!
  const maneParts = [
    // Soft plush back mane cushion
    transformMesh(makeSculptSphere({ rx: 0.305, ry: 0.295, rz: 0.235, segU: 28, segV: 20 }), { pos: [0, 0.005, -0.075] }),
  ];
  // Outer sweeping fluffy fur tufts radiating smoothly around the head!
  const N = 14;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 0.225;
    const len = 0.185 + (i % 2) * 0.035;
    maneParts.push(transformMesh(makeBlade({ length: len, width: 0.135, thickness: 0.068, bendZ: -0.045 }), {
      pos: [Math.cos(a) * r, Math.sin(a) * r * 0.94, -0.020],
      rot: [-0.22, Math.cos(a) * 0.22, a - Math.PI * 0.5],
    }));
  }
  // Playful swooping mane forelock/bangs across top of forehead (breaks up the tall forehead!)
  maneParts.push(
    transformMesh(makeSculptSphere({ rx: 0.095, ry: 0.068, rz: 0.075, segU: 18, segV: 12 }), { pos: [0.015, 0.218, 0.115], rot: [0.25, 0.1, -0.18] }),
    transformMesh(makeBlade({ length: 0.14, width: 0.092, thickness: 0.046, bendZ: 0.02 }), { pos: [0.02, 0.225, 0.155], rot: [2.25, 0.15, -0.35] }),
    transformMesh(makeBlade({ length: 0.12, width: 0.082, thickness: 0.042, bendZ: 0.02 }), { pos: [-0.04, 0.220, 0.148], rot: [2.20, -0.18, 0.42] }),
  );

  // Adorable rounded lion cub ears clearly peeking UP & FORWARD above the mane!
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.078, ry: 0.078, rz: 0.052, segU: 20, segV: 14 }), {
    pos: [0.185, 0.215, 0.055], rot: [0.06, 0.18, -0.24],
  });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.046, ry: 0.046, rz: 0.026, segU: 16, segV: 12 }), {
    pos: [0.185, 0.214, 0.088], rot: [0.06, 0.18, -0.24],
  });

  // Soft plush cream muzzle + cute rounded heart nose + sweet cat-cub smile!
  const padL = transformMesh(makeSculptSphere({ rx: 0.058, ry: 0.042, rz: 0.044, segU: 20, segV: 14 }), { pos: [0.038, -0.054, 0.238] });
  const chin = transformMesh(makeSculptSphere({ rx: 0.052, ry: 0.036, rz: 0.038, segU: 16, segV: 12 }), { pos: [0, -0.088, 0.224] });
  const nose = transformMesh(makeSculptSphere({
    rx: 0.034, ry: 0.024, rz: 0.022, segU: 18, segV: 12,
    deform: ([x, y, z], _sx, sy) => [x * (0.76 + 0.36 * sy), y, z],
  }), { pos: [0, -0.028, 0.276] });
  const mouth = makeCuteMouth({ y: -0.064, z: 0.276, width: 0.054, drop: 0.017, r: 0.0062 });
  const eyes = makeEyePair({ x: 0.102, y: 0.024, z: 0.228, rx: 0.054, ry: 0.058, rz: 0.034, tiltY: 0.23 });
  const blush = makeBlushPair({ x: 0.168, y: -0.042, z: 0.204, rx: 0.038, ry: 0.023, rz: 0.012, tiltY: 0.54 });

  b.addNode({
    name: 'LionHeadMesh', parent: rig.head, translation: [0, 0.235, 0],
    mesh: b.addMesh('LionHead', [
      { mesh: mergeMeshes([headBase, earOutL, mirrorX(earOutL)]), material: mFur },
      { mesh: mergeMeshes(maneParts), material: mMane },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mPink },
      { mesh: mergeMeshes([padL, mirrorX(padL), chin]), material: mCream },
      { mesh: nose, material: mNose },
      { mesh: mouth, material: mMouth },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.216, rChest: 0.172, rNeck: 0.116 });
  const belly = makeBellyPatch({ rx: 0.132, ry: 0.144, rz: 0.060, y: 0.145, z: 0.175 });
  const scarf = makeScarf({ y: 0.324, R: 0.158, r: 0.038, tailSide: 0.075 });
  const charm = transformMesh(makeSculptSphere({ rx: 0.030, ry: 0.030, rz: 0.018, segU: 16, segV: 10 }), { pos: [0, 0.285, 0.198] });
  b.addNode({
    name: 'LionTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('LionTorso', [
      { mesh: torsoBase, material: mBodyFur },
      { mesh: belly, material: mCream },
      { mesh: scarf, material: mScarf },
      { mesh: charm, material: mGold },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Lion', mBody: mBodyFur, mPaw: mCream, mFoot: mCream, hipHeight: 0.255 });

  // Long slender lion tail with plush sculpted fur tuft!
  const tailStem = makeTube({
    points: [[0, 0, 0], [0, 0.01, -0.14], [0.05, 0.10, -0.27], [0.07, 0.25, -0.28]],
    segL: 22, segR: 12, radiusFn: () => 0.025,
  });
  const tailTuft = transformMesh(makeBlade({ length: 0.14, width: 0.085, thickness: 0.065, bendZ: -0.02 }), {
    pos: [0.07, 0.23, -0.28], rot: [0.22, 0, -0.15],
  });
  b.addNode({
    name: 'LionTailMesh', parent: rig.tail,
    mesh: b.addMesh('LionTail', [{ mesh: tailStem, material: mBodyFur }, { mesh: tailTuft, material: mMane }]),
  });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.26 });
  return { builder: b, meta: { id: 'lion', name: 'Lion', tier: 'free', height: 1.22, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 8. TIGER ====================
function buildTiger() {
  const b = new GlbBuilder('Avatar_Tiger');
  const rig = createChibiRig(b, {
    hipsY: 0.255, torsoY: 0.0, headY: 0.352,
    armPosL: [0.198, 0.255, 0.012], armPosR: [-0.198, 0.255, 0.012],
    legPosL: [0.100, 0.0, 0.0], legPosR: [-0.100, 0.0, 0.0],
    tailPos: [0, 0.070, -0.180], accessoryY: 0.26,
  });

  const stripe = hexToRgb255('#2a1608');
  const cream = hexToRgb255('#fff4e2');
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#ffb549', botHex: '#ec7914', furAmp: 9,
    markings: (col, u, v) => {
      const du = u - 0.5, ad = Math.abs(du);
      // Bold tiger forehead stripes
      const inFh = smoothstep(0.10, 0.16, v) * (1 - smoothstep(0.32, 0.37, v));
      const sC = Math.exp(-Math.pow(du / 0.015, 2));
      const sL = Math.exp(-Math.pow((du - 0.048 + (v - 0.18) * 0.09) / 0.014, 2));
      const sR = Math.exp(-Math.pow((du + 0.048 - (v - 0.18) * 0.09) / 0.014, 2));
      col = mixRgb(col, stripe, Math.min(1, (sC + sL + sR) * inFh) * 0.95);
      // Bold side cheek stripes
      const inCk = smoothstep(0.14, 0.18, ad) * (1 - smoothstep(0.28, 0.33, ad));
      const c1 = Math.exp(-Math.pow((v - 0.48) / 0.018, 2));
      const c2 = Math.exp(-Math.pow((v - 0.57) / 0.018, 2));
      col = mixRgb(col, stripe, Math.min(1, (c1 + c2) * inCk) * 0.92);
      // Back tiger stripes
      const back = Math.max(1 - smoothstep(0.06, 0.18, u), smoothstep(0.82, 0.94, u));
      const bk = Math.exp(-Math.pow((v - 0.36) / 0.024, 2)) + Math.exp(-Math.pow((v - 0.52) / 0.024, 2));
      col = mixRgb(col, stripe, Math.min(1, bk * back) * 0.85);
      // Cream cheeks & lower muzzle
      const mMask = Math.exp(-Math.pow(du / 0.14, 2) - Math.pow((v - 0.68) / 0.12, 2));
      col = mixRgb(col, cream, smoothstep(0.28, 0.65, mMask) * 0.95);
      return col;
    },
  }), 'tiger_head_tex');

  const tailTex = b.addTexture(paintTexture(128, 256, (_u, v) => {
    const base = mixRgb(hexToRgb255('#f59a28'), hexToRgb255('#e57612'), v);
    const band = Math.pow(Math.max(0, Math.sin(v * Math.PI * 10)), 3);
    let col = mixRgb(base, stripe, band * 0.92);
    col = mixRgb(col, stripe, smoothstep(0.86, 0.95, v) * 0.95);
    return [col[0], col[1], col[2], 255];
  }), 'tiger_tail_tex');

  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#281508', irisLightHex: '#c47b1e', fullIris: true }), 'tiger_eye_tex');

  const mHead = b.addMaterial({ name: 'TigerHead', baseColorTexture: headTex, roughness: 0.74 });
  const mBody = b.addMaterial({ name: 'TigerBody', color: '#f39828', roughness: 0.76 });
  const mTail = b.addMaterial({ name: 'TigerTail', baseColorTexture: tailTex, roughness: 0.74 });
  const mCream = b.addMaterial({ name: 'TigerCream', color: '#fff4e2', roughness: 0.78 });
  const mNose = b.addMaterial({ name: 'TigerNose', color: '#e85a78', roughness: 0.34 });
  const mMouth = b.addMaterial({ name: 'TigerMouth', color: '#5a2414', roughness: 0.55 });
  const mBlush = b.addMaterial({ name: 'TigerBlush', color: '#ff8da0', roughness: 0.75 });
  const mEye = b.addMaterial({ name: 'TigerEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mSash = b.addMaterial({ name: 'TigerSash', color: '#d42c2c', roughness: 0.76 });

  const headBase = makeChibiHead({ rx: 0.288, ry: 0.252, rz: 0.258, cheekPuff: 0.044, snoutBulge: 0.028 });
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.084, ry: 0.084, rz: 0.056, segU: 20, segV: 14 }), { pos: [0.205, 0.195, -0.005] });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.046, ry: 0.046, rz: 0.026, segU: 16, segV: 12 }), { pos: [0.205, 0.194, 0.032] });

  const padL = transformMesh(makeSculptSphere({ rx: 0.062, ry: 0.044, rz: 0.044, segU: 18, segV: 12 }), { pos: [0.038, -0.058, 0.242] });
  const cheekL = transformMesh(makeSculptSphere({ rx: 0.065, ry: 0.042, rz: 0.040, segU: 16, segV: 12 }), { pos: [0.268, -0.065, 0.045] });
  const nose = transformMesh(makeSculptSphere({
    rx: 0.032, ry: 0.023, rz: 0.022, segU: 18, segV: 12,
    deform: ([x, y, z], _sx, sy) => [x * (0.78 + 0.35 * sy), y, z],
  }), { pos: [0, -0.034, 0.280] });
  const mouth = makeCuteMouth({ y: -0.068, z: 0.280, width: 0.056, drop: 0.017, r: 0.0064 });
  const eyes = makeEyePair({ x: 0.106, y: 0.020, z: 0.233, rx: 0.054, ry: 0.058, rz: 0.035, tiltY: 0.24 });
  const blush = makeBlushPair({ x: 0.178, y: -0.048, z: 0.206, rx: 0.040, ry: 0.023, rz: 0.012, tiltY: 0.55 });

  b.addNode({
    name: 'TigerHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('TigerHead', [
      { mesh: headBase, material: mHead },
      { mesh: mergeMeshes([earOutL, mirrorX(earOutL)]), material: mBody },
      { mesh: mergeMeshes([earInL, mirrorX(earInL), padL, mirrorX(padL), cheekL, mirrorX(cheekL)]), material: mCream },
      { mesh: nose, material: mNose },
      { mesh: mouth, material: mMouth },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.218, rChest: 0.172, rNeck: 0.116 });
  const belly = makeBellyPatch({ rx: 0.132, ry: 0.145, rz: 0.060, y: 0.145, z: 0.176 });
  const scarf = makeScarf({ y: 0.326, R: 0.156, r: 0.040, tailSide: -0.078 });
  b.addNode({
    name: 'TigerTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('TigerTorso', [
      { mesh: torsoBase, material: mBody },
      { mesh: belly, material: mCream },
      { mesh: scarf, material: mSash },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Tiger', mBody, mPaw: mCream, mFoot: mCream, hipHeight: 0.255 });

  const tailGeo = makeTube({
    points: [[0,0,0], [-0.23,-0.055,-0.085], [-0.376,0.027,-0.12], [-0.41,0.194,-0.136], [-0.48,0.225,-0.103]],
    segL: 26, segR: 16, radiusFn: (t) => 0.046 * (1 - 0.15 * t),
  });
  b.addNode({ name: 'TigerTailMesh', parent: rig.tail, mesh: b.addMesh('TigerTail', [{ mesh: tailGeo, material: mTail }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.28 });
  return { builder: b, meta: { id: 'tiger', name: 'Tiger', tier: 'free', height: 1.16, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 9. KOALA ====================
function buildKoala() {
  const b = new GlbBuilder('Avatar_Koala');
  const rig = createChibiRig(b, {
    hipsY: 0.252, torsoY: 0.0, headY: 0.352,
    armPosL: [0.200, 0.252, 0.012], armPosR: [-0.200, 0.252, 0.012],
    legPosL: [0.100, 0.0, 0.0], legPosR: [-0.100, 0.0, 0.0],
    tailPos: [0, 0.075, -0.190], accessoryY: 0.258,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#c4cdd9', botHex: '#8d99aa', furAmp: 10 }), 'koala_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#1f222a', irisLightHex: '#5c667a', fullIris: true }), 'koala_eye_tex');

  const mFur = b.addMaterial({ name: 'KoalaFur', baseColorTexture: headTex, roughness: 0.80 });
  const mEarOut = b.addMaterial({ name: 'KoalaEarOut', color: '#8f9bab', roughness: 0.80 });
  const mEarIn = b.addMaterial({ name: 'KoalaEarIn', color: '#f4f6fa', roughness: 0.82 });
  const mBelly = b.addMaterial({ name: 'KoalaBelly', color: '#dce2eb', roughness: 0.80 });
  const mNose = b.addMaterial({ name: 'KoalaNose', color: '#2b2f3a', roughness: 0.24 });
  const mMouth = b.addMaterial({ name: 'KoalaMouth', color: '#4a5160', roughness: 0.55 });
  const mBlush = b.addMaterial({ name: 'KoalaBlush', color: '#ff8ea6', roughness: 0.75 });
  const mEye = b.addMaterial({ name: 'KoalaEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mLeaf = b.addMaterial({ name: 'KoalaEucalyptus', color: '#4da876', roughness: 0.74 });

  const headBase = makeChibiHead({ rx: 0.285, ry: 0.258, rz: 0.262, cheekPuff: 0.036, snoutBulge: 0.020 });

  // Huge fluffy iconic round koala ears set wide on the sides!
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.148, ry: 0.152, rz: 0.068, segU: 24, segV: 18 }), {
    pos: [0.255, 0.115, -0.010], rot: [0.04, 0.16, -0.12],
  });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.100, ry: 0.104, rz: 0.038, segU: 20, segV: 14 }), {
    pos: [0.255, 0.112, 0.032], rot: [0.04, 0.16, -0.12],
  });

  // Iconic big glossy oval dark koala nose!
  const nose = transformMesh(makeSculptSphere({
    rx: 0.058, ry: 0.074, rz: 0.046, segU: 24, segV: 18,
    deform: ([x, y, z], _sx, sy) => [x * (1 - sy * 0.15), y, z],
  }), { pos: [0, -0.025, 0.262] });
  const mouth = makeCuteMouth({ y: -0.095, z: 0.260, width: 0.048, drop: 0.015, r: 0.0058 });
  const eyes = makeEyePair({ x: 0.120, y: 0.026, z: 0.226, rx: 0.048, ry: 0.052, rz: 0.032, tiltY: 0.26 });
  const blush = makeBlushPair({ x: 0.184, y: -0.044, z: 0.204, rx: 0.042, ry: 0.024, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'KoalaHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('KoalaHead', [
      { mesh: headBase, material: mFur },
      { mesh: mergeMeshes([earOutL, mirrorX(earOutL)]), material: mEarOut },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mEarIn },
      { mesh: nose, material: mNose },
      { mesh: mouth, material: mMouth },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.224, rChest: 0.176, rNeck: 0.116 });
  const belly = makeBellyPatch({ rx: 0.136, ry: 0.148, rz: 0.062, y: 0.145, z: 0.182 });
  const scarf = makeScarf({ y: 0.326, R: 0.158, r: 0.040, tailSide: 0.075 });
  b.addNode({
    name: 'KoalaTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('KoalaTorso', [
      { mesh: torsoBase, material: mFur },
      { mesh: belly, material: mBelly },
      { mesh: scarf, material: mLeaf },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Koala', mBody: mFur, mPaw: mEarOut, mFoot: mEarOut, hipHeight: 0.252 });

  const stub = transformMesh(makeSculptSphere({ rx: 0.055, ry: 0.055, rz: 0.052, segU: 16, segV: 12 }), { pos: [0, 0, -0.02] });
  b.addNode({ name: 'KoalaTailMesh', parent: rig.tail, mesh: b.addMesh('KoalaTail', [{ mesh: stub, material: mEarOut }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.12 });
  return { builder: b, meta: { id: 'koala', name: 'Koala', tier: 'free', height: 1.15, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 10. MONKEY ====================
function buildMonkey() {
  const b = new GlbBuilder('Avatar_Monkey');
  const rig = createChibiRig(b, {
    hipsY: 0.255, torsoY: 0.0, headY: 0.352,
    armPosL: [0.194, 0.255, 0.012], armPosR: [-0.194, 0.255, 0.012],
    legPosL: [0.098, 0.0, 0.0], legPosR: [-0.098, 0.0, 0.0],
    tailPos: [0, 0.070, -0.175], accessoryY: 0.27,
  });

  const peach = hexToRgb255('#f8d5ac');
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#b8763e', botHex: '#73411a', furAmp: 8,
    markings: (col, u, v) => {
      // Soft blended cute chibi heart-arch face mask (higher forehead curve, wider gentle cheeks!)
      const d1 = Math.hypot((u - 0.435) / 0.105, (v - 0.47) / 0.145);
      const d2 = Math.hypot((u - 0.565) / 0.105, (v - 0.47) / 0.145);
      const d3 = Math.hypot((u - 0.50) / 0.165, (v - 0.65) / 0.165);
      const mask = Math.min(1, (1 - smoothstep(0.72, 1.04, d1)) + (1 - smoothstep(0.72, 1.04, d2)) + (1 - smoothstep(0.72, 1.04, d3)));
      return mixRgb(col, peach, mask * 0.96);
    },
  }), 'monkey_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#251409', irisLightHex: '#965826', fullIris: true }), 'monkey_eye_tex');

  const mFur = b.addMaterial({ name: 'MonkeyFur', baseColorTexture: headTex, roughness: 0.74 });
  const mBrown = b.addMaterial({ name: 'MonkeyBrown', color: '#8f5526', roughness: 0.76 });
  const mFace = b.addMaterial({ name: 'MonkeyFace', color: '#f7d2a6', roughness: 0.72 });
  const mEarIn = b.addMaterial({ name: 'MonkeyEarPink', color: '#f5be98', roughness: 0.70 });
  const mMouth = b.addMaterial({ name: 'MonkeyMouth', color: '#6b321c', roughness: 0.52 });
  const mBlush = b.addMaterial({ name: 'MonkeyBlush', color: '#ff8298', roughness: 0.72 });
  const mEye = b.addMaterial({ name: 'MonkeyEye', baseColorTexture: eyeTex, roughness: 0.07, metallic: 0.05 });
  const mScarf = b.addMaterial({ name: 'MonkeyScarf', color: '#e23d3d', roughness: 0.76 });
  const mGold = b.addMaterial({ name: 'MonkeyGold', color: '#f8c848', metallic: 0.82, roughness: 0.24 });

  // Cuter rounder plush monkey head with softer cheeks (less tall bald forehead!)
  const headBase = makeChibiHead({ rx: 0.285, ry: 0.245, rz: 0.258, cheekPuff: 0.042, snoutBulge: 0.022 });

  // Playful fluffy 3-curl swoop hair tuft on top of head (NOT tiny sharp spikes!)
  const hairCurl1 = transformMesh(makeSculptSphere({ rx: 0.075, ry: 0.055, rz: 0.068, segU: 18, segV: 12 }), {
    pos: [0.015, 0.248, 0.045], rot: [0.22, 0.15, -0.35],
  });
  const hairCurl2 = transformMesh(makeSculptSphere({ rx: 0.062, ry: 0.048, rz: 0.058, segU: 16, segV: 12 }), {
    pos: [-0.048, 0.238, 0.032], rot: [0.18, -0.20, 0.42],
  });
  const hairSwoop = transformMesh(makeBlade({ length: 0.13, width: 0.088, thickness: 0.046, bendZ: 0.02 }), {
    pos: [0.02, 0.242, 0.075], rot: [1.85, 0.18, -0.30],
  });

  // Cute cupped plush round monkey ears!
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.095, ry: 0.098, rz: 0.054, segU: 22, segV: 16 }), {
    pos: [0.282, 0.012, -0.008], rot: [0, 0.18, 0],
  });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.060, ry: 0.064, rz: 0.028, segU: 18, segV: 12 }), {
    pos: [0.282, 0.012, 0.028], rot: [0, 0.18, 0],
  });

  // Gentle soft rounded lower muzzle + tiny cute nose button + sweet delicate smile!
  const muzzle = transformMesh(makeSculptSphere({ rx: 0.118, ry: 0.068, rz: 0.056, segU: 24, segV: 16 }), {
    pos: [0, -0.074, 0.226],
  });
  const noseBtn = transformMesh(makeSculptSphere({ rx: 0.020, ry: 0.013, rz: 0.014, segU: 14, segV: 10 }), {
    pos: [0, -0.042, 0.272],
  });
  const smile = makeTube({
    points: [[-0.058, -0.076, 0.268], [-0.028, -0.094, 0.278], [0, -0.098, 0.282], [0.028, -0.094, 0.278], [0.058, -0.076, 0.268]],
    segL: 14, segR: 8, radiusFn: () => 0.0052,
  });
  const eyes = makeEyePair({ x: 0.098, y: 0.018, z: 0.236, rx: 0.054, ry: 0.058, rz: 0.034, tiltY: 0.22 });
  const blush = makeBlushPair({ x: 0.175, y: -0.048, z: 0.208, rx: 0.040, ry: 0.023, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'MonkeyHeadMesh', parent: rig.head, translation: [0, 0.226, 0],
    mesh: b.addMesh('MonkeyHead', [
      { mesh: headBase, material: mFur },
      { mesh: mergeMeshes([hairCurl1, hairCurl2, hairSwoop, earOutL, mirrorX(earOutL)]), material: mBrown },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mEarIn },
      { mesh: muzzle, material: mFace },
      { mesh: mergeMeshes([noseBtn, smile]), material: mMouth },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.208, rChest: 0.164, rNeck: 0.112 });
  const belly = makeBellyPatch({ rx: 0.125, ry: 0.140, rz: 0.058, y: 0.145, z: 0.168 });
  const scarf = makeScarf({ y: 0.324, R: 0.154, r: 0.038, tailSide: -0.072 });
  const clasp = transformMesh(makeSculptSphere({ rx: 0.024, ry: 0.024, rz: 0.016, segU: 14, segV: 10 }), { pos: [0, 0.294, 0.194] });
  b.addNode({
    name: 'MonkeyTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('MonkeyTorso', [
      { mesh: torsoBase, material: mBrown },
      { mesh: belly, material: mFace },
      { mesh: scarf, material: mScarf },
      { mesh: clasp, material: mGold },
    ]),
  });

  // Warm peach-tan paws & feet matching face (not stark white!)
  addStandardLimbs(b, rig, { prefix: 'Monkey', mBody: mBrown, mPaw: mFace, mFoot: mFace, hipHeight: 0.255 });

  // Long playful spiral-tipped monkey tail!
  const tailGeo = makeTube({
    points: [[0,0,0], [.231,-.05,-.11], [.412,.055,-.15], [.47,.211,-.159], [.404,.26,-.15], [.356,.205,-.154], [.403,.179,-.15]],
    segL: 28, segR: 12, radiusFn: (t) => 0.030 * (1 - 0.22 * t),
  });
  b.addNode({ name: 'MonkeyTailMesh', parent: rig.tail, mesh: b.addMesh('MonkeyTail', [{ mesh: tailGeo, material: mBrown }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.34 });
  return { builder: b, meta: { id: 'monkey', name: 'Monkey', tier: 'free', height: 1.18, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 11. ELEPHANT ====================
function buildElephant() {
  const b = new GlbBuilder('Avatar_Elephant');
  const rig = createChibiRig(b, {
    hipsY: 0.250, torsoY: 0.0, headY: 0.355,
    armPosL: [0.212, 0.252, 0.012], armPosR: [-0.212, 0.252, 0.012],
    legPosL: [0.106, 0.0, 0.0], legPosR: [-0.106, 0.0, 0.0],
    tailPos: [0, 0.080, -0.195], accessoryY: 0.26,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#cbd8ea', botHex: '#8fa0ba', furAmp: 5 }), 'elephant_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#20242e', irisLightHex: '#637594', fullIris: true }), 'elephant_eye_tex');

  const mSkin = b.addMaterial({ name: 'ElephantSkin', baseColorTexture: headTex, roughness: 0.66 });
  const mBelly = b.addMaterial({ name: 'ElephantBelly', color: '#e4ecf7', roughness: 0.72 });
  const mEarOut = b.addMaterial({ name: 'ElephantEarOut', color: '#9aaac2', roughness: 0.70 });
  const mPink = b.addMaterial({ name: 'ElephantEarPink', color: '#f5b8c8', roughness: 0.70 });
  const mTrunkTip = b.addMaterial({ name: 'ElephantTrunkTip', color: '#8392ab', roughness: 0.64 });
  const mIvory = b.addMaterial({ name: 'ElephantTusk', color: '#fff7e4', roughness: 0.26 });
  const mBlush = b.addMaterial({ name: 'ElephantBlush', color: '#ff8da4', roughness: 0.72 });
  const mEye = b.addMaterial({ name: 'ElephantEye', baseColorTexture: eyeTex, roughness: 0.07, metallic: 0.05 });
  const mBlanket = b.addMaterial({ name: 'ElephantRoyalCloth', color: '#3b64b8', roughness: 0.76 });
  const mGold = b.addMaterial({ name: 'ElephantGoldTrim', color: '#f2be48', metallic: 0.85, roughness: 0.24 });

  const headBase = makeChibiHead({ rx: 0.282, ry: 0.258, rz: 0.266, cheekPuff: 0.032, snoutBulge: 0.025 });

  // Huge adorable fan-shaped elephant ears!
  const earOutL = transformMesh(makeSculptSphere({
    rx: 0.175, ry: 0.215, rz: 0.044, segU: 24, segV: 18,
    deform: ([x, y, z], sx, sy) => [x * (1 - Math.max(0, -sy) * 0.28), y, z - Math.max(0, sx) * 0.035],
  }), { pos: [0.295, 0.015, -0.025], rot: [0.04, -0.24, -0.08] });
  const earInL = transformMesh(makeSculptSphere({
    rx: 0.120, ry: 0.155, rz: 0.022, segU: 18, segV: 14,
    deform: ([x, y, z], sx, sy) => [x * (1 - Math.max(0, -sy) * 0.28), y, z - Math.max(0, sx) * 0.025],
  }), { pos: [0.295, 0.012, 0.008], rot: [0.04, -0.24, -0.08] });

  // Graceful, organic baby elephant trunk with SMOOTH ROUNDED upturned tip bulb (NO flat chopped pipe end!)
  const trunkTube = makeTube({
    points: [
      [0, -0.010, 0.210],
      [0, -0.045, 0.295],
      [0, -0.118, 0.342],
      [0, -0.165, 0.382],
      [0, -0.132, 0.422],
      [0, -0.088, 0.426],
    ],
    segL: 28, segR: 18,
    capStart: true, capEnd: false,
    radiusFn: (t) => 0.068 * Math.pow(1 - t * 0.56, 0.85),
  });
  // Soft rounded elephant trunk tip bulb + twin cute little oval nostril dimples on top-front!
  const trunkBulb = transformMesh(makeSculptSphere({ rx: 0.036, ry: 0.032, rz: 0.034, segU: 18, segV: 14 }), {
    pos: [0, -0.084, 0.426], rot: [-0.35, 0, 0],
  });
  const nosL = transformMesh(makeSculptSphere({ rx: 0.009, ry: 0.007, rz: 0.011, segU: 10, segV: 8 }), {
    pos: [0.013, -0.062, 0.432],
  });

  // Gentle smooth baby tusks tucked snugly beside the trunk base curving forward!
  const tuskL = makeTube({
    points: [[0.062, -0.088, 0.238], [0.086, -0.112, 0.288], [0.094, -0.095, 0.328]],
    segL: 14, segR: 10, radiusFn: (t) => 0.022 * (1 - 0.84 * t),
  });

  const eyes = makeEyePair({ x: 0.118, y: 0.038, z: 0.232, rx: 0.052, ry: 0.056, rz: 0.034, tiltY: 0.25 });
  const blush = makeBlushPair({ x: 0.180, y: -0.035, z: 0.212, rx: 0.042, ry: 0.024, rz: 0.012, tiltY: 0.54 });

  b.addNode({
    name: 'ElephantHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('ElephantHead', [
      { mesh: mergeMeshes([headBase, trunkTube, trunkBulb]), material: mSkin },
      { mesh: mergeMeshes([nosL, mirrorX(nosL)]), material: mTrunkTip },
      { mesh: mergeMeshes([earOutL, mirrorX(earOutL)]), material: mEarOut },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mPink },
      { mesh: mergeMeshes([tuskL, mirrorX(tuskL)]), material: mIvory },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.37, rBelly: 0.240, rChest: 0.186, rNeck: 0.122 });
  const belly = makeBellyPatch({ rx: 0.145, ry: 0.148, rz: 0.064, y: 0.145, z: 0.194 });
  const scarf = makeScarf({ y: 0.328, R: 0.168, r: 0.040, tailSide: 0.08 });
  const medallion = transformMesh(makeSculptSphere({ rx: 0.032, ry: 0.032, rz: 0.016, segU: 16, segV: 10 }), { pos: [0, 0.288, 0.205] });
  b.addNode({
    name: 'ElephantTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('ElephantTorso', [
      { mesh: torsoBase, material: mSkin },
      { mesh: belly, material: mBelly },
      { mesh: scarf, material: mBlanket },
      { mesh: medallion, material: mGold },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Elephant', mBody: mSkin, mFoot: mEarOut, hipHeight: 0.250 });

  const tailStem = makeTube({ points: [[0, 0, 0], [0, -0.04, -0.10], [0.01, -0.12, -0.14]], segL: 12, segR: 8, radiusFn: () => 0.020 });
  const tailTip = transformMesh(makeSculptSphere({ rx: 0.036, ry: 0.046, rz: 0.036, segU: 14, segV: 10 }), { pos: [0.01, -0.145, -0.15] });
  b.addNode({ name: 'ElephantTailMesh', parent: rig.tail, mesh: b.addMesh('ElephantTail', [{ mesh: mergeMeshes([tailStem, tailTip]), material: mEarOut }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.22 });
  return { builder: b, meta: { id: 'elephant', name: 'Elephant', tier: 'free', height: 1.16, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 12. COW ====================
function buildCow() {
  const b = new GlbBuilder('Avatar_Cow');
  const rig = createChibiRig(b, {
    hipsY: 0.255, torsoY: 0.0, headY: 0.352,
    armPosL: [0.202, 0.255, 0.012], armPosR: [-0.202, 0.255, 0.012],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.075, -0.185], accessoryY: 0.26,
  });

  const spotCol = hexToRgb255('#5a3a2c');
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#ffffff', botHex: '#efe9ef', furAmp: 6,
    markings: (col, u, v) => {
      // Iconic cocoa-brown Holstein cow patches!
      const p1 = Math.hypot((u - 0.38) / 0.11, (v - 0.34) / 0.14);
      const p2 = Math.hypot((u - 0.68) / 0.09, (v - 0.42) / 0.11);
      const p3 = Math.hypot((u - 0.12) / 0.13, (v - 0.50) / 0.16);
      const m = Math.min(1, (1 - smoothstep(0.82, 1.0, p1)) + (1 - smoothstep(0.82, 1.0, p2)) + (1 - smoothstep(0.82, 1.0, p3)));
      return mixRgb(col, spotCol, m * 0.96);
    },
  }), 'cow_head_tex');
  const bodyTex = b.addTexture(makeCoatTexture({
    topHex: '#ffffff', botHex: '#eee8ee', furAmp: 6,
    markings: (col, u, v) => {
      const p1 = Math.hypot((u - 0.65) / 0.13, (v - 0.48) / 0.18);
      const p2 = Math.hypot((u - 0.25) / 0.12, (v - 0.62) / 0.16);
      const p3 = Math.hypot((u - 0.92) / 0.14, (v - 0.44) / 0.20);
      const m = Math.min(1, (1 - smoothstep(0.82, 1.0, p1)) + (1 - smoothstep(0.82, 1.0, p2)) + (1 - smoothstep(0.82, 1.0, p3)));
      return mixRgb(col, spotCol, m * 0.96);
    },
  }), 'cow_body_tex');

  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#261810', irisLightHex: '#7d4f2c', fullIris: true }), 'cow_eye_tex');

  const mHead = b.addMaterial({ name: 'CowHead', baseColorTexture: headTex, roughness: 0.76 });
  const mBody = b.addMaterial({ name: 'CowBody', baseColorTexture: bodyTex, roughness: 0.76 });
  const mBrown = b.addMaterial({ name: 'CowSpotBrown', color: '#5a3a2c', roughness: 0.76 });
  const mHorn = b.addMaterial({ name: 'CowHorn', color: '#d8aa5c', roughness: 0.38 });
  const mMuzzle = b.addMaterial({ name: 'CowPinkMuzzle', color: '#f8b2be', roughness: 0.66 });
  const mNostril = b.addMaterial({ name: 'CowNostril', color: '#b05066', roughness: 0.60 });
  const mBlush = b.addMaterial({ name: 'CowBlush', color: '#ff8da0', roughness: 0.75 });
  const mEye = b.addMaterial({ name: 'CowEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mCollar = b.addMaterial({ name: 'CowCollar', color: '#d43a3a', roughness: 0.72 });
  const mBell = b.addMaterial({ name: 'CowBellGold', color: '#f5c446', metallic: 0.86, roughness: 0.22 });

  const headBase = makeChibiHead({ rx: 0.285, ry: 0.252, rz: 0.260, cheekPuff: 0.036, snoutBulge: 0.025 });

  // Curved little golden-tan cow horns!
  const hornL = makeTube({
    points: [[0.145, 0.185, 0.015], [0.205, 0.265, 0.025], [0.185, 0.335, 0.035]],
    segL: 14, segR: 10, radiusFn: (t) => 0.038 * (1 - 0.76 * t),
  });
  // Horizontal drooping brown cow ears with pink insides!
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.115, ry: 0.062, rz: 0.044, segU: 18, segV: 12 }), {
    pos: [0.295, 0.095, -0.005], rot: [0.05, 0.14, 0.26],
  });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.072, ry: 0.034, rz: 0.022, segU: 14, segV: 10 }), {
    pos: [0.295, 0.092, 0.024], rot: [0.05, 0.14, 0.26],
  });

  // Plump oval rosy-pink cow muzzle!
  const muzzle = transformMesh(makeSculptSphere({ rx: 0.155, ry: 0.096, rz: 0.082, segU: 26, segV: 18 }), { pos: [0, -0.078, 0.228] });
  const nosL = transformMesh(makeSculptSphere({ rx: 0.022, ry: 0.030, rz: 0.014, segU: 14, segV: 10 }), { pos: [0.058, -0.064, 0.302], rot: [0, 0.25, -0.2] });
  const smile = makeTube({ points: [[-0.048, -0.118, 0.292], [0, -0.132, 0.300], [0.048, -0.118, 0.292]], segL: 12, segR: 8, radiusFn: () => 0.0062 });
  const eyes = makeEyePair({ x: 0.114, y: 0.040, z: 0.232, rx: 0.052, ry: 0.056, rz: 0.034, tiltY: 0.24 });
  const blush = makeBlushPair({ x: 0.186, y: -0.022, z: 0.208, rx: 0.038, ry: 0.022, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'CowHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('CowHead', [
      { mesh: headBase, material: mHead },
      { mesh: mergeMeshes([hornL, mirrorX(hornL)]), material: mHorn },
      { mesh: mergeMeshes([earOutL, mirrorX(earOutL)]), material: mBrown },
      { mesh: mergeMeshes([earInL, mirrorX(earInL), muzzle]), material: mMuzzle },
      { mesh: mergeMeshes([nosL, mirrorX(nosL), smile]), material: mNostril },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.368, rBelly: 0.226, rChest: 0.178, rNeck: 0.118 });
  const collar = transformMesh(makeTorus({ R: 0.160, r: 0.032, segU: 28, segV: 12 }), { pos: [0, 0.326, 0.005] });
  // Classic square-ish brass cowbell!
  const bell = transformMesh(makeSculptSphere({
    rx: 0.042, ry: 0.048, rz: 0.036, segU: 16, segV: 12,
    deform: ([x, y, z], _sx, sy) => [x * (1 - sy * 0.22), y, z * (1 - sy * 0.22)],
  }), { pos: [0, 0.278, 0.198] });
  b.addNode({
    name: 'CowTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('CowTorso', [
      { mesh: torsoBase, material: mBody },
      { mesh: collar, material: mCollar },
      { mesh: bell, material: mBell },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Cow', mBody, mPaw: mBrown, mFoot: mBrown, hipHeight: 0.255 });

  const tailStem = makeTube({ points: [[0, 0, 0], [0, -0.02, -0.12], [0.03, 0.05, -0.22]], segL: 16, segR: 10, radiusFn: () => 0.022 });
  const tailTuft = transformMesh(makeSculptSphere({ rx: 0.048, ry: 0.068, rz: 0.048, segU: 16, segV: 12 }), { pos: [0.03, 0.07, -0.24], rot: [0.35, 0, 0] });
  b.addNode({ name: 'CowTailMesh', parent: rig.tail, mesh: b.addMesh('CowTail', [{ mesh: tailStem, material: mBody }, { mesh: tailTuft, material: mBrown }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.26 });
  return { builder: b, meta: { id: 'cow', name: 'Cow', tier: 'free', height: 1.18, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

module.exports = { buildLion, buildTiger, buildKoala, buildMonkey, buildElephant, buildCow };
