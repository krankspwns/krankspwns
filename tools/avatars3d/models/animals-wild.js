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
    tailPos: [0, 0.070, -0.180], accessoryY: 0.29,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#ffe098', botHex: '#eba43d', furAmp: 8 }), 'lion_head_tex');
  const maneTex = b.addTexture(makeCoatTexture({ topHex: '#ea9b2e', botHex: '#a45312', furAmp: 12 }), 'lion_mane_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#331c0a', irisLightHex: '#ad681d', fullIris: true }), 'lion_eye_tex');

  const mFur = b.addMaterial({ name: 'LionFur', baseColorTexture: headTex, roughness: 0.74 });
  const mMane = b.addMaterial({ name: 'LionMane', baseColorTexture: maneTex, roughness: 0.80 });
  const mCream = b.addMaterial({ name: 'LionCream', color: '#fff4de', roughness: 0.78 });
  const mPink = b.addMaterial({ name: 'LionEarPink', color: '#ffced6', roughness: 0.70 });
  const mNose = b.addMaterial({ name: 'LionNose', color: '#8a4624', roughness: 0.35 });
  const mMouth = b.addMaterial({ name: 'LionMouth', color: '#6a3518', roughness: 0.55 });
  const mBlush = b.addMaterial({ name: 'LionBlush', color: '#ff8da0', roughness: 0.75 });
  const mEye = b.addMaterial({ name: 'LionEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });

  const headBase = makeChibiHead({ rx: 0.248, ry: 0.232, rz: 0.246, cheekPuff: 0.032, snoutBulge: 0.028 });

  // Lush 360-degree sculpted plush scalloped lion mane wrapping head & back!
  const maneParts = [];
  const N = 14;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 0.265;
    maneParts.push(transformMesh(makeSculptSphere({ rx: 0.115, ry: 0.112, rz: 0.125, segU: 14, segV: 10 }), {
      pos: [Math.cos(a) * r, Math.sin(a) * r * 0.96, -0.025],
    }));
  }
  // Full plush rear mane dome so back view is equally fluffy!
  maneParts.push(transformMesh(makeSculptSphere({ rx: 0.315, ry: 0.305, rz: 0.245, segU: 24, segV: 18 }), {
    pos: [0, 0.01, -0.075],
  }));

  const earOutL = transformMesh(makeSculptSphere({ rx: 0.068, ry: 0.068, rz: 0.045, segU: 18, segV: 12 }), { pos: [0.172, 0.188, 0.035] });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.038, ry: 0.038, rz: 0.022, segU: 14, segV: 10 }), { pos: [0.172, 0.188, 0.066] });

  const padL = transformMesh(makeSculptSphere({ rx: 0.056, ry: 0.040, rz: 0.042, segU: 18, segV: 12 }), { pos: [0.036, -0.058, 0.234] });
  const chin = transformMesh(makeSculptSphere({ rx: 0.048, ry: 0.032, rz: 0.036, segU: 14, segV: 10 }), { pos: [0, -0.090, 0.220] });
  const nose = transformMesh(makeSculptSphere({
    rx: 0.036, ry: 0.026, rz: 0.024, segU: 18, segV: 12,
    deform: ([x, y, z], _sx, sy) => [x * (0.78 + 0.35 * sy), y, z],
  }), { pos: [0, -0.032, 0.272] });
  const mouth = makeCuteMouth({ y: -0.068, z: 0.272, width: 0.054, drop: 0.017, r: 0.0062 });
  const eyes = makeEyePair({ x: 0.098, y: 0.020, z: 0.224, rx: 0.050, ry: 0.054, rz: 0.032, tiltY: 0.22 });
  const blush = makeBlushPair({ x: 0.160, y: -0.046, z: 0.200, rx: 0.036, ry: 0.022, rz: 0.012, tiltY: 0.52 });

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

  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.218, rChest: 0.172, rNeck: 0.116 });
  const belly = makeBellyPatch({ rx: 0.132, ry: 0.145, rz: 0.060, y: 0.145, z: 0.176 });
  b.addNode({
    name: 'LionTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('LionTorso', [
      { mesh: torsoBase, material: mFur },
      { mesh: belly, material: mCream },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Lion', mBody: mFur, mPaw: mCream, mFoot: mCream, hipHeight: 0.255 });

  // Long slender lion tail with plush amber tuft!
  const tailStem = makeTube({
    points: [[0, 0, 0], [0, 0.01, -0.14], [0.05, 0.10, -0.27], [0.07, 0.25, -0.28]],
    segL: 22, segR: 12, radiusFn: () => 0.026,
  });
  const tailTuft = transformMesh(makeSculptSphere({
    rx: 0.062, ry: 0.088, rz: 0.062, segU: 18, segV: 14,
    deform: ([x, y, z], _sx, sy) => [x * (1 - Math.max(0, sy) * 0.45), y, z * (1 - Math.max(0, sy) * 0.45)],
  }), { pos: [0.07, 0.295, -0.28], rot: [0.18, 0, -0.15] });
  b.addNode({
    name: 'LionTailMesh', parent: rig.tail,
    mesh: b.addMesh('LionTail', [{ mesh: tailStem, material: mFur }, { mesh: tailTuft, material: mMane }]),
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
    points: [[0, 0, 0], [0, 0.02, -0.14], [0.04, 0.14, -0.27], [0.06, 0.30, -0.28], [0.02, 0.40, -0.20]],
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
    tailPos: [0, 0.070, -0.175], accessoryY: 0.265,
  });

  const peach = hexToRgb255('#f8dcba');
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#b3753f', botHex: '#73421c', furAmp: 8,
    markings: (col, u, v) => {
      // Iconic monkey twin-arch heart-shaped peach face mask!
      const d1 = Math.hypot((u - 0.445) / 0.088, (v - 0.49) / 0.13);
      const d2 = Math.hypot((u - 0.555) / 0.088, (v - 0.49) / 0.13);
      const d3 = Math.hypot((u - 0.50) / 0.13, (v - 0.65) / 0.14);
      const mask = Math.min(1, (1 - smoothstep(0.85, 1.05, d1)) + (1 - smoothstep(0.85, 1.05, d2)) + (1 - smoothstep(0.85, 1.05, d3)));
      col = mixRgb(col, peach, mask * 0.96);
      return col;
    },
  }), 'monkey_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#251409', irisLightHex: '#8a5022', fullIris: true }), 'monkey_eye_tex');

  const mFur = b.addMaterial({ name: 'MonkeyFur', baseColorTexture: headTex, roughness: 0.76 });
  const mDarkFur = b.addMaterial({ name: 'MonkeyDarkFur', color: '#78451e', roughness: 0.78 });
  const mFace = b.addMaterial({ name: 'MonkeyFace', color: '#f6d5ae', roughness: 0.74 });
  const mMouth = b.addMaterial({ name: 'MonkeyMouth', color: '#753322', roughness: 0.55 });
  const mBlush = b.addMaterial({ name: 'MonkeyBlush', color: '#ff889a', roughness: 0.75 });
  const mEye = b.addMaterial({ name: 'MonkeyEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mBandana = b.addMaterial({ name: 'MonkeyBandana', color: '#f5b82e', roughness: 0.76 });

  const headBase = makeChibiHead({ rx: 0.278, ry: 0.252, rz: 0.258, cheekPuff: 0.032, snoutBulge: 0.035 });

  // Playful hair tuft atop crown!
  const hairTuft1 = transformMesh(makeBlade({ length: 0.11, width: 0.068, thickness: 0.036, bendZ: -0.025 }), { pos: [0, 0.235, 0.02], rot: [-0.20, 0, -0.22] });
  const hairTuft2 = transformMesh(makeBlade({ length: 0.085, width: 0.055, thickness: 0.030, bendZ: -0.02 }), { pos: [-0.025, 0.232, 0.01], rot: [-0.15, 0, 0.35] });

  // Big round side monkey ears!
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.105, ry: 0.108, rz: 0.048, segU: 22, segV: 16 }), { pos: [0.285, 0.005, -0.010] });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.066, ry: 0.070, rz: 0.026, segU: 16, segV: 12 }), { pos: [0.285, 0.005, 0.024] });

  const muzzle = transformMesh(makeSculptSphere({ rx: 0.125, ry: 0.082, rz: 0.068, segU: 22, segV: 16 }), { pos: [0, -0.068, 0.224] });
  const nosL = transformMesh(makeSculptSphere({ rx: 0.015, ry: 0.018, rz: 0.012, segU: 12, segV: 8 }), { pos: [0.026, -0.032, 0.286] });
  // Big cheerful monkey grin!
  const grin = makeTube({
    points: [[-0.078, -0.072, 0.272], [-0.038, -0.098, 0.292], [0, -0.104, 0.296], [0.038, -0.098, 0.292], [0.078, -0.072, 0.272]],
    segL: 16, segR: 8, radiusFn: () => 0.0075,
  });
  const eyes = makeEyePair({ x: 0.094, y: 0.024, z: 0.236, rx: 0.050, ry: 0.055, rz: 0.033, tiltY: 0.20 });
  const blush = makeBlushPair({ x: 0.176, y: -0.048, z: 0.204, rx: 0.040, ry: 0.023, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'MonkeyHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('MonkeyHead', [
      { mesh: headBase, material: mFur },
      { mesh: mergeMeshes([hairTuft1, hairTuft2, earOutL, mirrorX(earOutL)]), material: mDarkFur },
      { mesh: mergeMeshes([earInL, mirrorX(earInL), muzzle]), material: mFace },
      { mesh: mergeMeshes([nosL, mirrorX(nosL), grin]), material: mMouth },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.208, rChest: 0.164, rNeck: 0.112 });
  const belly = makeBellyPatch({ rx: 0.125, ry: 0.140, rz: 0.058, y: 0.145, z: 0.168 });
  const scarf = makeScarf({ y: 0.324, R: 0.152, r: 0.038, tailSide: -0.072 });
  b.addNode({
    name: 'MonkeyTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('MonkeyTorso', [
      { mesh: torsoBase, material: mDarkFur },
      { mesh: belly, material: mFace },
      { mesh: scarf, material: mBandana },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Monkey', mBody: mDarkFur, mPaw: mFace, mFoot: mFace, hipHeight: 0.255 });

  // Long playful spiral-tipped monkey tail!
  const tailGeo = makeTube({
    points: [[0, 0, 0], [0, 0.02, -0.14], [0.06, 0.14, -0.26], [0.10, 0.31, -0.28], [0.06, 0.43, -0.20], [0.02, 0.39, -0.14]],
    segL: 28, segR: 12, radiusFn: (t) => 0.030 * (1 - 0.25 * t),
  });
  b.addNode({ name: 'MonkeyTailMesh', parent: rig.tail, mesh: b.addMesh('MonkeyTail', [{ mesh: tailGeo, material: mDarkFur }]) });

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

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#cbd6e5', botHex: '#8d9cb2', furAmp: 6 }), 'elephant_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#20242e', irisLightHex: '#5e6b82', fullIris: true }), 'elephant_eye_tex');

  const mSkin = b.addMaterial({ name: 'ElephantSkin', baseColorTexture: headTex, roughness: 0.70 });
  const mEarOut = b.addMaterial({ name: 'ElephantEarOut', color: '#9aa8bd', roughness: 0.72 });
  const mPink = b.addMaterial({ name: 'ElephantEarPink', color: '#f2b4c4', roughness: 0.72 });
  const mIvory = b.addMaterial({ name: 'ElephantTusk', color: '#fff6df', roughness: 0.28 });
  const mBlush = b.addMaterial({ name: 'ElephantBlush', color: '#ff8da4', roughness: 0.74 });
  const mEye = b.addMaterial({ name: 'ElephantEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mBlanket = b.addMaterial({ name: 'ElephantRoyalCloth', color: '#3b64b8', roughness: 0.76 });
  const mGold = b.addMaterial({ name: 'ElephantGoldTrim', color: '#f2be48', metallic: 0.85, roughness: 0.24 });

  const headBase = makeChibiHead({ rx: 0.278, ry: 0.258, rz: 0.264, cheekPuff: 0.028, snoutBulge: 0.030 });

  // Huge fan-shaped sculpted elephant ears with soft pink inner lobes!
  const earOutL = transformMesh(makeSculptSphere({
    rx: 0.175, ry: 0.215, rz: 0.044, segU: 24, segV: 18,
    deform: ([x, y, z], sx, sy) => [x * (1 - Math.max(0, -sy) * 0.28), y, z - Math.max(0, sx) * 0.035],
  }), { pos: [0.295, 0.015, -0.025], rot: [0.04, -0.24, -0.08] });
  const earInL = transformMesh(makeSculptSphere({
    rx: 0.120, ry: 0.155, rz: 0.022, segU: 18, segV: 14,
    deform: ([x, y, z], sx, sy) => [x * (1 - Math.max(0, -sy) * 0.28), y, z - Math.max(0, sx) * 0.025],
  }), { pos: [0.295, 0.012, 0.008], rot: [0.04, -0.24, -0.08] });

  // Iconic sculpted curved baby elephant trunk with happy upturned curl at the tip!
  const trunk = makeTube({
    points: [[0, -0.025, 0.220], [0, -0.068, 0.305], [0, -0.145, 0.345], [0, -0.185, 0.375], [0, -0.155, 0.410]],
    segL: 24, segR: 16,
    radiusFn: (t) => 0.066 * (1 - 0.52 * t) * (1 + 0.05 * Math.sin(t * Math.PI * 10)),
  });
  // Twin curved ivory baby tusks!
  const tuskL = makeTube({
    points: [[0.075, -0.075, 0.235], [0.108, -0.105, 0.288], [0.118, -0.082, 0.335]],
    segL: 14, segR: 10, radiusFn: (t) => 0.024 * (1 - 0.82 * t),
  });

  const eyes = makeEyePair({ x: 0.114, y: 0.042, z: 0.230, rx: 0.050, ry: 0.054, rz: 0.032, tiltY: 0.25 });
  const blush = makeBlushPair({ x: 0.175, y: -0.032, z: 0.212, rx: 0.040, ry: 0.023, rz: 0.012, tiltY: 0.52 });

  b.addNode({
    name: 'ElephantHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('ElephantHead', [
      { mesh: mergeMeshes([headBase, trunk]), material: mSkin },
      { mesh: mergeMeshes([earOutL, mirrorX(earOutL)]), material: mEarOut },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mPink },
      { mesh: mergeMeshes([tuskL, mirrorX(tuskL)]), material: mIvory },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.37, rBelly: 0.240, rChest: 0.186, rNeck: 0.122 });
  const scarf = makeScarf({ y: 0.328, R: 0.168, r: 0.040, tailSide: 0.08 });
  const medallion = transformMesh(makeSculptSphere({ rx: 0.032, ry: 0.032, rz: 0.016, segU: 16, segV: 10 }), { pos: [0, 0.288, 0.205] });
  b.addNode({
    name: 'ElephantTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('ElephantTorso', [
      { mesh: torsoBase, material: mSkin },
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
