// Sculpted 3D chibi Free Animal avatars (Batch 3: Frog, Owl, Penguin, Chicken, Dino, Unicorn)
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeTube, makeSculptEar, makeTorus, makeBlade, makeGem,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { makeCoatTexture, makeEyeTexture, mixRgb, paintTexture } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
const {
  makeChibiHead, makeChibiTorso, makeBellyPatch,
  makeChibiArm, makeChibiLeg, makeEyePair, makeBlushPair, makeScarf,
} = require('../parts');
const { addStandardLimbs } = require('./animals-pets');

// ==================== 13. FROG ====================
function buildFrog() {
  const b = new GlbBuilder('Avatar_Frog');
  const rig = createChibiRig(b, {
    hipsY: 0.245, torsoY: 0.0, headY: 0.340,
    armPosL: [0.200, 0.245, 0.015], armPosR: [-0.200, 0.245, 0.015],
    legPosL: [0.106, 0.0, 0.0], legPosR: [-0.106, 0.0, 0.0],
    tailPos: [0, 0.08, -0.17], accessoryY: 0.28,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#76d476', botHex: '#46a84c', furAmp: 5 }), 'frog_head_tex');
  // Frog eyes have classic bright white scleras with big glossy pupils!
  const eyeTex = b.addTexture(makeEyeTexture({
    irisHex: '#1e1610', irisLightHex: '#4a3a22', pupilHex: '#0b0805', scleraHex: '#ffffff', fullIris: false,
  }), 'frog_eye_tex');

  const mGreen = b.addMaterial({ name: 'FrogGreen', baseColorTexture: headTex, roughness: 0.42 });
  const mBelly = b.addMaterial({ name: 'FrogBelly', color: '#cef5bc', roughness: 0.56 });
  const mDarkGreen = b.addMaterial({ name: 'FrogSmile', color: '#246b30', roughness: 0.52 });
  const mBlush = b.addMaterial({ name: 'FrogBlush', color: '#ff8da0', roughness: 0.65 });
  const mEye = b.addMaterial({ name: 'FrogEye', baseColorTexture: eyeTex, roughness: 0.06, metallic: 0.06 });
  const mScarf = b.addMaterial({ name: 'FrogScarf', color: '#ffcb3d', roughness: 0.74 });

  // Wide, cheerful plush frog head!
  const headBase = makeChibiHead({ rx: 0.305, ry: 0.215, rz: 0.258, cheekPuff: 0.044, snoutBulge: 0.022 });

  // Iconic big raised green eye-turrets perched atop the frog's head!
  const domeL = transformMesh(makeSculptSphere({ rx: 0.112, ry: 0.112, rz: 0.105, segU: 24, segV: 18 }), { pos: [0.155, 0.195, 0.065] });
  const eyeL = transformMesh(makeSculptSphere({ rx: 0.082, ry: 0.082, rz: 0.064, segU: 24, segV: 18 }), {
    pos: [0.155, 0.198, 0.122], rot: [0, 0.16, 0],
  });

  // Big joyful curved frog smile + tiny nostrils!
  const smile = makeTube({
    points: [[-0.175, -0.025, 0.228], [-0.095, -0.072, 0.268], [0, -0.086, 0.280], [0.095, -0.072, 0.268], [0.175, -0.025, 0.228]],
    segL: 20, segR: 8, radiusFn: () => 0.0085,
  });
  const nosL = transformMesh(makeSculptSphere({ rx: 0.015, ry: 0.012, rz: 0.012, segU: 12, segV: 8 }), { pos: [0.045, 0.032, 0.268] });
  const blush = makeBlushPair({ x: 0.205, y: -0.035, z: 0.205, rx: 0.045, ry: 0.026, rz: 0.014, tiltY: 0.58 });

  b.addNode({
    name: 'FrogHeadMesh', parent: rig.head, translation: [0, 0.205, 0],
    mesh: b.addMesh('FrogHead', [
      { mesh: mergeMeshes([headBase, domeL, mirrorX(domeL)]), material: mGreen },
      { mesh: mergeMeshes([eyeL, mirrorX(eyeL)]), material: mEye },
      { mesh: mergeMeshes([smile, nosL, mirrorX(nosL)]), material: mDarkGreen },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.355, rBelly: 0.228, rChest: 0.176, rNeck: 0.120 });
  const belly = makeBellyPatch({ rx: 0.145, ry: 0.152, rz: 0.062, y: 0.140, z: 0.186 });
  const scarf = makeScarf({ y: 0.318, R: 0.160, r: 0.038, tailSide: -0.075 });
  b.addNode({
    name: 'FrogTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('FrogTorso', [
      { mesh: torsoBase, material: mGreen },
      { mesh: belly, material: mBelly },
      { mesh: scarf, material: mScarf },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Frog', mBody: mGreen, mFoot: mGreen, hipHeight: 0.245 });

  addStandardAnimations(b, rig, { hasTail: false, hasWings: false });
  return { builder: b, meta: { id: 'frog', name: 'Frog', tier: 'free', height: 1.16, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 14. OWL ====================
function buildOwl() {
  const b = new GlbBuilder('Avatar_Owl');
  const rig = createChibiRig(b, {
    hipsY: 0.248, torsoY: 0.0, headY: 0.352,
    armPosL: [0.215, 0.255, 0.0], armPosR: [-0.215, 0.255, 0.0],
    legPosL: [0.095, 0.0, 0.0], legPosR: [-0.095, 0.0, 0.0],
    tailPos: [0, 0.065, -0.185], accessoryY: 0.265,
  });

  const cream = hexToRgb255('#fff6e0');
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#dca672', botHex: '#ae703e', furAmp: 9,
    markings: (col, u, v) => {
      // Twin cream round facial feather discs!
      const d1 = Math.hypot((u - 0.425) / 0.095, (v - 0.48) / 0.16);
      const d2 = Math.hypot((u - 0.575) / 0.095, (v - 0.48) / 0.16);
      const m = Math.min(1, (1 - smoothstep(0.84, 1.04, d1)) + (1 - smoothstep(0.84, 1.04, d2)));
      return mixRgb(col, cream, m * 0.96);
    },
  }), 'owl_head_tex');
  const bellyTex = b.addTexture(paintTexture(192, 192, (u, v) => {
    let col = hexToRgb255('#fff7e6');
    // Cute scalloped owl belly feather chevrons!
    const sx = u * 8, sy = v * 6;
    const row = Math.floor(sy);
    const fx = ((sx + (row % 2) * 0.5) % 1 + 1) % 1 - 0.5;
    const fy = (sy % 1 + 1) % 1 - 0.5;
    const arc = Math.abs(Math.hypot(fx, fy + 0.15) - 0.36);
    const mark = (1 - smoothstep(0.02, 0.09, arc)) * (fy > -0.1 ? 1 : 0);
    col = mixRgb(col, hexToRgb255('#cfa16a'), mark * 0.72);
    return [col[0], col[1], col[2], 255];
  }), 'owl_belly_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#25150c', irisLightHex: '#d99824', fullIris: true }), 'owl_eye_tex');

  const mHead = b.addMaterial({ name: 'OwlHead', baseColorTexture: headTex, roughness: 0.74 });
  const mBrown = b.addMaterial({ name: 'OwlBrown', color: '#ba7a46', roughness: 0.76 });
  const mWing = b.addMaterial({ name: 'OwlWing', color: '#9c5e32', roughness: 0.74 });
  const mBelly = b.addMaterial({ name: 'OwlBelly', baseColorTexture: bellyTex, roughness: 0.76 });
  const mBeak = b.addMaterial({ name: 'OwlBeak', color: '#ff9b26', roughness: 0.34 });
  const mBlush = b.addMaterial({ name: 'OwlBlush', color: '#ff8da0', roughness: 0.75 });
  const mEye = b.addMaterial({ name: 'OwlEye', baseColorTexture: eyeTex, roughness: 0.06, metallic: 0.06 });

  const headBase = makeChibiHead({ rx: 0.292, ry: 0.258, rz: 0.264, cheekPuff: 0.032, snoutBulge: 0.015 });

  // Pointed horned-owl ear tufts!
  const tuftL = transformMesh(makeSculptEar({ width: 0.130, height: 0.195, depth: 0.074, tipRound: 0.18, scoop: 0.35, curveBack: 0.025 }), {
    pos: [0.182, 0.162, 0.015], rot: [0.06, 0.16, -0.44],
  });
  // Huge soulful glossy owl eyes!
  const eyes = makeEyePair({ x: 0.118, y: 0.020, z: 0.236, rx: 0.072, ry: 0.074, rz: 0.040, tiltY: 0.24 });
  const beak = transformMesh(makeBlade({ length: 0.088, width: 0.064, thickness: 0.054, bendZ: 0.018 }), {
    pos: [0, -0.008, 0.262], rot: [Math.PI - 0.12, 0, 0],
  });
  const blush = makeBlushPair({ x: 0.192, y: -0.056, z: 0.208, rx: 0.038, ry: 0.022, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'OwlHeadMesh', parent: rig.head, translation: [0, 0.230, 0],
    mesh: b.addMesh('OwlHead', [
      { mesh: headBase, material: mHead },
      { mesh: mergeMeshes([tuftL, mirrorX(tuftL)]), material: mWing },
      { mesh: eyes, material: mEye },
      { mesh: beak, material: mBeak },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.228, rChest: 0.182, rNeck: 0.122 });
  const belly = makeBellyPatch({ rx: 0.148, ry: 0.158, rz: 0.064, y: 0.148, z: 0.186 });
  b.addNode({
    name: 'OwlTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('OwlTorso', [{ mesh: torsoBase, material: mBrown }, { mesh: belly, material: mBelly }]),
  });

  // Sculpted plump feathered owl wings sitting cleanly outside the shoulders!
  function makeBirdWingArm(side) {
    const s = side;
    const w = transformMesh(makeSculptSphere({
      rx: 0.056, ry: 0.125, rz: 0.090, segU: 20, segV: 14,
      deform: ([x, y, z], _sx, sy) => [x * (1 - Math.max(0, -sy) * 0.32), y, z * (1 + Math.max(0, -sy) * 0.14)],
    }), { pos: [s * 0.042, -0.105, -0.008], rot: [0.08, -s * 0.12, s * 0.34] });
    return b.addMesh(side > 0 ? 'OwlWingL' : 'OwlWingR', [{ mesh: w, material: mWing }]);
  }
  b.addNode({ name: 'OwlArmLMesh', parent: rig.armL, mesh: makeBirdWingArm(1) });
  b.addNode({ name: 'OwlArmRMesh', parent: rig.armR, mesh: makeBirdWingArm(-1) });

  const { leg, foot } = makeChibiLeg({ hipHeight: 0.248, rThigh: 0.065, rAnkle: 0.048, footLen: 0.128, footW: 0.086, footH: 0.046 });
  const legMesh = b.addMesh('OwlLeg', [{ mesh: leg, material: mBrown }, { mesh: foot, material: mBeak }]);
  b.addNode({ name: 'OwlLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'OwlLegRMesh', parent: rig.legR, mesh: legMesh });

  // Fanned feathered owl tail!
  const t1 = transformMesh(makeBlade({ length: 0.20, width: 0.11, thickness: 0.026 }), { pos: [0, 0, 0], rot: [-1.35, 0, 0] });
  const t2 = transformMesh(makeBlade({ length: 0.17, width: 0.09, thickness: 0.024 }), { pos: [0.05, 0, 0], rot: [-1.40, 0.32, -0.20] });
  b.addNode({ name: 'OwlTailMesh', parent: rig.tail, mesh: b.addMesh('OwlTail', [{ mesh: mergeMeshes([t1, t2, mirrorX(t2)]), material: mWing }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.18 });
  return { builder: b, meta: { id: 'owl', name: 'Owl', tier: 'free', height: 1.18, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 15. PENGUIN ====================
function buildPenguin() {
  const b = new GlbBuilder('Avatar_Penguin');
  const rig = createChibiRig(b, {
    hipsY: 0.245, torsoY: 0.0, headY: 0.350,
    armPosL: [0.215, 0.255, 0.0], armPosR: [-0.215, 0.255, 0.0],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.065, -0.190], accessoryY: 0.26,
  });

  const white = hexToRgb255('#ffffff');
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#384668', botHex: '#182034', furAmp: 4,
    markings: (col, u, v) => {
      // Iconic white heart-arch penguin face mask!
      const d1 = Math.hypot((u - 0.43) / 0.095, (v - 0.50) / 0.15);
      const d2 = Math.hypot((u - 0.57) / 0.095, (v - 0.50) / 0.15);
      const d3 = Math.hypot((u - 0.50) / 0.14, (v - 0.68) / 0.16);
      const m = Math.min(1, (1 - smoothstep(0.84, 1.02, d1)) + (1 - smoothstep(0.84, 1.02, d2)) + (1 - smoothstep(0.84, 1.02, d3)));
      return mixRgb(col, white, m * 0.98);
    },
  }), 'penguin_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#1b1d28', irisLightHex: '#506494', fullIris: true }), 'penguin_eye_tex');

  const mHead = b.addMaterial({ name: 'PenguinHead', baseColorTexture: headTex, roughness: 0.52 });
  const mNavy = b.addMaterial({ name: 'PenguinNavy', color: '#242e48', roughness: 0.54 });
  const mWhite = b.addMaterial({ name: 'PenguinWhite', color: '#ffffff', roughness: 0.62 });
  const mBeak = b.addMaterial({ name: 'PenguinBeak', color: '#ff9c24', roughness: 0.30 });
  const mBlush = b.addMaterial({ name: 'PenguinBlush', color: '#ff8da6', roughness: 0.72 });
  const mEye = b.addMaterial({ name: 'PenguinEye', baseColorTexture: eyeTex, roughness: 0.06, metallic: 0.06 });
  const mScarf = b.addMaterial({ name: 'PenguinScarf', color: '#e03542', roughness: 0.80 });

  const headBase = makeChibiHead({ rx: 0.278, ry: 0.258, rz: 0.262, cheekPuff: 0.028, snoutBulge: 0.015 });
  const beak = transformMesh(makeSculptSphere({
    rx: 0.062, ry: 0.036, rz: 0.072, segU: 20, segV: 14,
    deform: ([x, y, z], _sx, _sy, sz) => [x * (1 - Math.max(0, sz) * 0.52), y * (1 - Math.max(0, sz) * 0.45), z],
  }), { pos: [0, -0.044, 0.258] });
  const eyes = makeEyePair({ x: 0.104, y: 0.020, z: 0.236, rx: 0.052, ry: 0.056, rz: 0.034, tiltY: 0.24 });
  const blush = makeBlushPair({ x: 0.172, y: -0.046, z: 0.212, rx: 0.040, ry: 0.023, rz: 0.012, tiltY: 0.54 });

  b.addNode({
    name: 'PenguinHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('PenguinHead', [
      { mesh: headBase, material: mHead },
      { mesh: beak, material: mBeak },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.368, rBelly: 0.236, rChest: 0.184, rNeck: 0.122 });
  const belly = makeBellyPatch({ rx: 0.155, ry: 0.165, rz: 0.068, y: 0.142, z: 0.192 });
  const scarf = makeScarf({ y: 0.326, R: 0.164, r: 0.042, tailSide: 0.082 });
  b.addNode({
    name: 'PenguinTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('PenguinTorso', [
      { mesh: torsoBase, material: mNavy },
      { mesh: belly, material: mWhite },
      { mesh: scarf, material: mScarf },
    ]),
  });

  // Cute sleek penguin flippers splayed cleanly outward!
  function makeFlipper(side) {
    const s = side;
    const fl = transformMesh(makeSculptSphere({
      rx: 0.044, ry: 0.128, rz: 0.072, segU: 20, segV: 14,
      deform: ([x, y, z], _sx, sy) => [x * (1 - Math.max(0, -sy) * 0.35), y, z * (1 - Math.max(0, -sy) * 0.25)],
    }), { pos: [s * 0.045, -0.105, -0.005], rot: [0.06, -s * 0.10, s * 0.42] });
    return b.addMesh(side > 0 ? 'PenguinFlipperL' : 'PenguinFlipperR', [{ mesh: fl, material: mNavy }]);
  }
  b.addNode({ name: 'PenguinArmLMesh', parent: rig.armL, mesh: makeFlipper(1) });
  b.addNode({ name: 'PenguinArmRMesh', parent: rig.armR, mesh: makeFlipper(-1) });

  const { leg, foot } = makeChibiLeg({ hipHeight: 0.245, rThigh: 0.072, rAnkle: 0.056, footLen: 0.135, footW: 0.092, footH: 0.046 });
  const legMesh = b.addMesh('PenguinLeg', [{ mesh: leg, material: mNavy }, { mesh: foot, material: mBeak }]);
  b.addNode({ name: 'PenguinLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'PenguinLegRMesh', parent: rig.legR, mesh: legMesh });

  const stub = transformMesh(makeBlade({ length: 0.12, width: 0.095, thickness: 0.036 }), { pos: [0, 0, 0], rot: [-1.45, 0, 0] });
  b.addNode({ name: 'PenguinTailMesh', parent: rig.tail, mesh: b.addMesh('PenguinTail', [{ mesh: stub, material: mNavy }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.20 });
  return { builder: b, meta: { id: 'penguin', name: 'Penguin', tier: 'free', height: 1.15, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 16. CHICKEN ====================
function buildChicken() {
  const b = new GlbBuilder('Avatar_Chicken');
  const rig = createChibiRig(b, {
    hipsY: 0.245, torsoY: 0.0, headY: 0.348,
    armPosL: [0.208, 0.248, 0.0], armPosR: [-0.208, 0.248, 0.0],
    legPosL: [0.096, 0.0, 0.0], legPosR: [-0.096, 0.0, 0.0],
    tailPos: [0, 0.095, -0.188], accessoryY: 0.30,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#ffffff', botHex: '#f1e9d6', furAmp: 5 }), 'chicken_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#25170e', irisLightHex: '#845228', fullIris: true }), 'chicken_eye_tex');

  const mWhite = b.addMaterial({ name: 'ChickenFeathers', baseColorTexture: headTex, roughness: 0.70 });
  const mWingCream = b.addMaterial({ name: 'ChickenWing', color: '#f3e5c4', roughness: 0.72 });
  const mComb = b.addMaterial({ name: 'ChickenCombRed', color: '#e83028', roughness: 0.44 });
  const mBeak = b.addMaterial({ name: 'ChickenBeak', color: '#ffab24', roughness: 0.30 });
  const mBlush = b.addMaterial({ name: 'ChickenBlush', color: '#ff8da6', roughness: 0.72 });
  const mEye = b.addMaterial({ name: 'ChickenEye', baseColorTexture: eyeTex, roughness: 0.06, metallic: 0.06 });
  const mScarf = b.addMaterial({ name: 'ChickenScarf', color: '#e23a32', roughness: 0.78 });

  // Plump, round adorable chick/hen head (softer rounder outline!)
  const headBase = makeChibiHead({ rx: 0.282, ry: 0.258, rz: 0.262, cheekPuff: 0.020, snoutBulge: 0.012 });

  const comb1 = transformMesh(makeSculptSphere({ rx: 0.044, ry: 0.072, rz: 0.056, segU: 16, segV: 12 }), { pos: [0, 0.270, 0.048], rot: [0.18, 0, 0] });
  const comb2 = transformMesh(makeSculptSphere({ rx: 0.048, ry: 0.088, rz: 0.062, segU: 16, segV: 12 }), { pos: [0, 0.284, -0.008], rot: [-0.08, 0, 0] });
  const comb3 = transformMesh(makeSculptSphere({ rx: 0.042, ry: 0.068, rz: 0.054, segU: 16, segV: 12 }), { pos: [0, 0.260, -0.066], rot: [-0.32, 0, 0] });
  const wattle = transformMesh(makeSculptSphere({ rx: 0.026, ry: 0.038, rz: 0.022, segU: 14, segV: 10 }), { pos: [0, -0.088, 0.266] });

  const beak = transformMesh(makeSculptSphere({
    rx: 0.058, ry: 0.038, rz: 0.074, segU: 20, segV: 14,
    deform: ([x, y, z], _sx, _sy, sz) => [x * (1 - Math.max(0, sz) * 0.54), y * (1 - Math.max(0, sz) * 0.44), z],
  }), { pos: [0, -0.038, 0.262] });
  const eyes = makeEyePair({ x: 0.106, y: 0.024, z: 0.238, rx: 0.054, ry: 0.058, rz: 0.034, tiltY: 0.24 });
  const blush = makeBlushPair({ x: 0.174, y: -0.044, z: 0.212, rx: 0.042, ry: 0.024, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'ChickenHeadMesh', parent: rig.head, translation: [0, 0.230, 0],
    mesh: b.addMesh('ChickenHead', [
      { mesh: headBase, material: mWhite },
      { mesh: mergeMeshes([comb1, comb2, comb3, wattle]), material: mComb },
      { mesh: beak, material: mBeak },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.362, rBelly: 0.232, rChest: 0.178, rNeck: 0.118 });
  const scarf = makeScarf({ y: 0.324, R: 0.158, r: 0.036, tailSide: -0.072 });
  b.addNode({
    name: 'ChickenTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('ChickenTorso', [
      { mesh: torsoBase, material: mWhite },
      { mesh: scarf, material: mScarf },
    ]),
  });

  // Plump, clearly visible sculpted feathered chibi bird wings splayed gracefully outside the shoulders!
  function makeChickWing(side) {
    const s = side;
    // Main plush curved wing shoulder & paddle extending outward & down
    const wingBody = transformMesh(makeSculptSphere({
      rx: 0.058, ry: 0.115, rz: 0.088, segU: 20, segV: 14,
      deform: ([x, y, z], _sx, sy) => [x * (1 - Math.max(0, -sy) * 0.28), y, z * (1 + Math.max(0, -sy) * 0.18)],
    }), { pos: [s * 0.042, -0.095, -0.005], rot: [0.10, -s * 0.12, s * 0.36] });
    // 3 cute overlapping feathered wing-tips fanning cleanly along the lower-outer wing edge!
    const f1 = transformMesh(makeSculptSphere({ rx: 0.028, ry: 0.062, rz: 0.042, segU: 14, segV: 10 }), {
      pos: [s * 0.082, -0.178, 0.025], rot: [0.18, 0, s * 0.42],
    });
    const f2 = transformMesh(makeSculptSphere({ rx: 0.028, ry: 0.068, rz: 0.044, segU: 14, segV: 10 }), {
      pos: [s * 0.086, -0.188, -0.018], rot: [0.04, 0, s * 0.46],
    });
    const f3 = transformMesh(makeSculptSphere({ rx: 0.026, ry: 0.058, rz: 0.040, segU: 14, segV: 10 }), {
      pos: [s * 0.078, -0.172, -0.060], rot: [-0.14, 0, s * 0.42],
    });
    return b.addMesh(side > 0 ? 'ChickenWingL' : 'ChickenWingR', [
      { mesh: wingBody, material: mWhite },
      { mesh: mergeMeshes([f1, f2, f3]), material: mWingCream },
    ]);
  }
  b.addNode({ name: 'ChickenArmLMesh', parent: rig.armL, mesh: makeChickWing(1) });
  b.addNode({ name: 'ChickenArmRMesh', parent: rig.armR, mesh: makeChickWing(-1) });

  const { leg, foot } = makeChibiLeg({ hipHeight: 0.245, rThigh: 0.058, rAnkle: 0.042, footLen: 0.130, footW: 0.088, footH: 0.046 });
  const legMesh = b.addMesh('ChickenLeg', [{ mesh: mergeMeshes([leg, foot]), material: mBeak }]);
  b.addNode({ name: 'ChickenLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'ChickenLegRMesh', parent: rig.legR, mesh: legMesh });

  // Perky upturned fluffy white tail feathers!
  const tf1 = transformMesh(makeBlade({ length: 0.21, width: 0.10, thickness: 0.036, bendZ: -0.03 }), { pos: [0, 0.02, 0], rot: [-0.72, 0, 0] });
  const tf2 = transformMesh(makeBlade({ length: 0.17, width: 0.086, thickness: 0.032, bendZ: -0.02 }), { pos: [0.048, 0.0, 0], rot: [-0.88, 0.28, -0.25] });
  b.addNode({ name: 'ChickenTailMesh', parent: rig.tail, mesh: b.addMesh('ChickenTail', [{ mesh: mergeMeshes([tf1, tf2, mirrorX(tf2)]), material: mWingCream }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.22 });
  return { builder: b, meta: { id: 'chicken', name: 'Chicken', tier: 'free', height: 1.22, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 17. DINO ====================
function buildDino() {
  const b = new GlbBuilder('Avatar_Dino');
  const rig = createChibiRig(b, {
    hipsY: 0.255, torsoY: 0.0, headY: 0.350,
    armPosL: [0.194, 0.246, 0.028], armPosR: [-0.194, 0.246, 0.028],
    legPosL: [0.104, 0.0, 0.0], legPosR: [-0.104, 0.0, 0.0],
    tailPos: [0, 0.082, -0.172], accessoryY: 0.280,
  });

  // Lively vibrant leaf-emerald dino skin with cute forest-green cheek/flank spots!
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#7be682', botHex: '#3db25c', furAmp: 5,
    markings: (col, u, v) => {
      const s1 = Math.hypot((u - 0.31) / 0.040, (v - 0.56) / 0.052);
      const s2 = Math.hypot((u - 0.69) / 0.040, (v - 0.56) / 0.052);
      const s3 = Math.hypot((u - 0.14) / 0.052, (v - 0.42) / 0.062);
      const s4 = Math.hypot((u - 0.86) / 0.052, (v - 0.42) / 0.062);
      const m = Math.min(1,
        (1 - smoothstep(0.75, 1.0, s1)) +
        (1 - smoothstep(0.75, 1.0, s2)) +
        (1 - smoothstep(0.75, 1.0, s3)) +
        (1 - smoothstep(0.75, 1.0, s4)));
      return mixRgb(col, hexToRgb255('#288846'), m * 0.48);
    },
  }), 'dino_head_tex');

  // Classic warm butter-cream ribbed dino belly texture!
  const bellyTex = b.addTexture(paintTexture(128, 128, (_u, v) => {
    const base = hexToRgb255('#fff1c6');
    const stripe = hexToRgb255('#e8c982');
    const band = Math.pow(Math.max(0, Math.sin(v * Math.PI * 10)), 8);
    const col = mixRgb(base, stripe, band * 0.55);
    return [col[0], col[1], col[2], 255];
  }), 'dino_belly_tex');

  // Warm golden-amber glossy eyes!
  const eyeTex = b.addTexture(makeEyeTexture({
    irisHex: '#24180c', irisLightHex: '#c88c32', fullIris: true,
  }), 'dino_eye_tex');

  const mSkin = b.addMaterial({ name: 'DinoSkin', baseColorTexture: headTex, roughness: 0.54 });
  const mSkinSolid = b.addMaterial({ name: 'DinoSkinSolid', color: '#56c96c', roughness: 0.54 });
  const mPlate = b.addMaterial({ name: 'DinoPlateOrange', color: '#ff8a3d', roughness: 0.46 });
  const mBelly = b.addMaterial({ name: 'DinoBellyRibbed', baseColorTexture: bellyTex, roughness: 0.66 });
  const mCream = b.addMaterial({ name: 'DinoCream', color: '#fff1c6', roughness: 0.66 });
  const mDark = b.addMaterial({ name: 'DinoDark', color: '#1b5a34', roughness: 0.56 });
  const mTooth = b.addMaterial({ name: 'DinoTooth', color: '#ffffff', roughness: 0.22 });
  const mBlush = b.addMaterial({ name: 'DinoBlush', color: '#ff8e96', roughness: 0.72 });
  const mEye = b.addMaterial({ name: 'DinoEye', baseColorTexture: eyeTex, roughness: 0.07, metallic: 0.05 });

  // Helper for plump rounded Stego/T-Rex dorsal plates (cute rounded shields, NOT thin grass needles!)
  const makePlate = (r, pos, rot) => transformMesh(makeSculptSphere({
    rx: r * 0.52, ry: r * 1.15, rz: r * 0.92, segU: 16, segV: 12,
    deform: ([x, y, z], _sx, sy) => [x * (1 - Math.max(0, sy) * 0.45), y, z * (1 - Math.max(0, sy) * 0.35)],
  }), { pos, rot });

  // Rounder, charming baby T-Rex head with bright open eyes + plush rounded muzzle!
  const headBase = makeChibiHead({ rx: 0.268, ry: 0.248, rz: 0.264, cheekPuff: 0.018, snoutBulge: 0.036 });
  const snout = transformMesh(makeSculptSphere({
    rx: 0.146, ry: 0.084, rz: 0.118, segU: 26, segV: 18,
    deform: ([x, y, z], _sx, sy, sz) => [x * (1 - Math.max(0, sz) * 0.14), sy < -0.25 ? y * 0.75 : y, z],
  }), { pos: [0, -0.044, 0.214] });
  const jaw = transformMesh(makeSculptSphere({ rx: 0.118, ry: 0.052, rz: 0.094, segU: 20, segV: 14 }), {
    pos: [0, -0.086, 0.204],
  });

  // Vibrant coral-orange rounded dorsal crest running cleanly over the head!
  const headPlates = [
    makePlate(0.058, [0, 0.248, 0.062], [0.22, 0, 0]),
    makePlate(0.068, [0, 0.252, -0.038], [-0.28, 0, 0]),
    makePlate(0.062, [0, 0.202, -0.145], [-0.82, 0, 0]),
    makePlate(0.054, [0, 0.102, -0.226], [-1.28, 0, 0]),
  ];

  // Cute nostrils + wide happy baby dino grin + 2 clearly visible cute little chibi fangs!
  const nosL = transformMesh(makeSculptSphere({ rx: 0.016, ry: 0.013, rz: 0.012, segU: 12, segV: 8 }), {
    pos: [0.048, -0.008, 0.320], rot: [0, 0.28, 0],
  });
  const smile = makeTube({
    points: [[-0.098, -0.056, 0.286], [-0.048, -0.080, 0.318], [0, -0.084, 0.326], [0.048, -0.080, 0.318], [0.098, -0.056, 0.286]],
    segL: 16, segR: 8, radiusFn: () => 0.0072,
  });
  const fangL = transformMesh(makeSculptSphere({
    rx: 0.016, ry: 0.023, rz: 0.012, segU: 14, segV: 10,
    deform: ([x, y, z], _sx, sy) => [x * (1 - Math.max(0, -sy) * 0.72), y, z * (1 - Math.max(0, -sy) * 0.72)],
  }), { pos: [0.048, -0.089, 0.314], rot: [0.08, 0.18, 0] });

  const eyes = makeEyePair({ x: 0.106, y: 0.040, z: 0.230, rx: 0.055, ry: 0.060, rz: 0.036, tiltY: 0.22 });
  const blush = makeBlushPair({ x: 0.172, y: -0.036, z: 0.204, rx: 0.040, ry: 0.023, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'DinoHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('DinoHead', [
      { mesh: mergeMeshes([headBase, snout]), material: mSkin },
      { mesh: jaw, material: mCream },
      { mesh: mergeMeshes(headPlates), material: mPlate },
      { mesh: mergeMeshes([nosL, mirrorX(nosL), smile]), material: mDark },
      { mesh: mergeMeshes([fangL, mirrorX(fangL)]), material: mTooth },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  // Plump green dino torso + ribbed butter-cream belly + rounded orange back plates!
  const torsoBase = makeChibiTorso({ height: 0.368, rBelly: 0.226, rChest: 0.170, rNeck: 0.116 });
  const belly = makeBellyPatch({ rx: 0.142, ry: 0.156, rz: 0.064, y: 0.146, z: 0.184 });
  const backPlates = [
    makePlate(0.056, [0, 0.278, -0.158], [-1.42, 0, 0]),
    makePlate(0.062, [0, 0.178, -0.194], [-1.58, 0, 0]),
  ];
  b.addNode({
    name: 'DinoTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('DinoTorso', [
      { mesh: torsoBase, material: mSkin },
      { mesh: belly, material: mBelly },
      { mesh: mergeMeshes(backPlates), material: mPlate },
    ]),
  });

  // Cute stubby baby T-Rex arms with 2 tiny rounded white claws nested snugly into each paw!
  for (const side of [1, -1]) {
    const { arm } = makeChibiArm({ len: 0.188, rTop: 0.058, rBot: 0.048, side, splay: 0.22 });
    const c1 = transformMesh(makeSculptSphere({ rx: 0.011, ry: 0.012, rz: 0.018, segU: 10, segV: 8 }), {
      pos: [side * 0.026, -0.142, 0.044],
    });
    const c2 = transformMesh(makeSculptSphere({ rx: 0.011, ry: 0.012, rz: 0.018, segU: 10, segV: 8 }), {
      pos: [side * 0.052, -0.140, 0.036],
    });
    const parent = side > 0 ? rig.armL : rig.armR;
    const tag = side > 0 ? 'DinoArmL' : 'DinoArmR';
    b.addNode({
      name: `${tag}Mesh`, parent,
      mesh: b.addMesh(tag, [
        { mesh: arm, material: mSkinSolid },
        { mesh: mergeMeshes([c1, c2]), material: mTooth },
      ]),
    });
  }

  // Chunky dino legs + feet with 3 plump rounded white toe claws!
  const { leg, foot } = makeChibiLeg({ hipHeight: 0.255, rThigh: 0.092, rAnkle: 0.072, footLen: 0.130, footW: 0.088, footH: 0.058 });
  const claws = [-0.038, 0, 0.038].map((cx) => transformMesh(makeSculptSphere({
    rx: 0.015, ry: 0.014, rz: 0.024, segU: 12, segV: 8,
    deform: ([x, y, z], _sx, _sy, sz) => [x * (1 - Math.max(0, sz) * 0.52), y * (1 - Math.max(0, sz) * 0.45), z],
  }), { pos: [cx, -0.236, 0.146] }));
  const legMesh = b.addMesh('DinoLeg', [
    { mesh: mergeMeshes([leg, foot]), material: mSkinSolid },
    { mesh: mergeMeshes(claws), material: mTooth },
  ]);
  b.addNode({ name: 'DinoLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'DinoLegRMesh', parent: rig.legR, mesh: legMesh });

  // Plump smoothly tapered dino tail with seamless rounded tip + orange dorsal plates!
  const tailBody = makeTube({
    points: [
      [0, 0.008, 0.02],
      [0, -0.016, -0.14],
      [0.016, 0.006, -0.28],
      [0.034, 0.056, -0.39],
      [0.044, 0.118, -0.455],
    ],
    segL: 28, segR: 18, capEnd: false,
    radiusFn: (t) => 0.020 + 0.086 * Math.pow(1 - t, 0.85),
  });
  const tailTip = transformMesh(makeSculptSphere({ rx: 0.020, ry: 0.020, rz: 0.020, segU: 14, segV: 10 }), {
    pos: [0.044, 0.118, -0.455],
  });
  const tailPlates = [
    makePlate(0.054, [0.0, 0.068, -0.145], [-0.55, 0, 0]),
    makePlate(0.046, [0.015, 0.070, -0.268], [-0.42, 0, 0]),
    makePlate(0.036, [0.030, 0.098, -0.375], [-0.28, 0, 0]),
  ];
  b.addNode({
    name: 'DinoTailMesh', parent: rig.tail,
    mesh: b.addMesh('DinoTail', [
      { mesh: mergeMeshes([tailBody, tailTip]), material: mSkinSolid },
      { mesh: mergeMeshes(tailPlates), material: mPlate },
    ]),
  });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.24 });
  return { builder: b, meta: { id: 'dino', name: 'Dino', tier: 'free', height: 1.20, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 18. UNICORN ====================
function buildUnicorn() {
  const b = new GlbBuilder('Avatar_Unicorn');
  const rig = createChibiRig(b, {
    hipsY: 0.258, torsoY: 0.0, headY: 0.354,
    armPosL: [0.194, 0.255, 0.012], armPosR: [-0.194, 0.255, 0.012],
    legPosL: [0.098, 0.0, 0.0], legPosR: [-0.098, 0.0, 0.0],
    tailPos: [0, 0.086, -0.175], accessoryY: 0.295,
  });

  // Pearlescent snow-white coat with dreamy soft lavender-pink undertone
  const headTex = b.addTexture(makeCoatTexture({ topHex: '#ffffff', botHex: '#f2e8fc', furAmp: 4 }), 'unicorn_head_tex');
  const hornTex = b.addTexture(paintTexture(64, 128, (u, v) => {
    const spiral = Math.sin((v * 20 + u * 2) * Math.PI) * 0.5 + 0.5;
    let col = mixRgb(hexToRgb255('#fff6be'), hexToRgb255('#efa422'), smoothstep(0.05, 0.95, v));
    col = mixRgb(col, hexToRgb255('#c77b0e'), Math.pow(spiral, 4) * 0.44);
    return [col[0], col[1], col[2], 255];
  }), 'unicorn_horn_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#2b1660', irisLightHex: '#b288ff', fullIris: true }), 'unicorn_eye_tex');

  const mWhite = b.addMaterial({ name: 'UnicornPearl', baseColorTexture: headTex, roughness: 0.58 });
  const mMuzzle = b.addMaterial({ name: 'UnicornSoftMuzzle', color: '#fff0f7', roughness: 0.62 });
  const mEarPink = b.addMaterial({ name: 'UnicornEarPink', color: '#ffb4d4', roughness: 0.64 });
  const mNostril = b.addMaterial({ name: 'UnicornNostril', color: '#c46c98', roughness: 0.54 });
  const mHorn = b.addMaterial({ name: 'UnicornGoldHorn', baseColorTexture: hornTex, metallic: 0.72, roughness: 0.22 });
  const mPink = b.addMaterial({ name: 'UnicornManePink', color: '#ff7ec4', roughness: 0.52 });
  const mViolet = b.addMaterial({ name: 'UnicornManeViolet', color: '#b082ff', roughness: 0.52 });
  const mSky = b.addMaterial({ name: 'UnicornManeSky', color: '#5ed4ff', roughness: 0.52 });
  const mMint = b.addMaterial({ name: 'UnicornManeMint', color: '#7ef2d4', roughness: 0.52 });
  const mRibbon = b.addMaterial({ name: 'UnicornRibbon', color: '#b284ff', roughness: 0.56 });
  const mHoof = b.addMaterial({ name: 'UnicornHoofGold', color: '#f6cb5a', metallic: 0.76, roughness: 0.24 });
  const mBlush = b.addMaterial({ name: 'UnicornBlush', color: '#ff8eb8', roughness: 0.70 });
  const mEye = b.addMaterial({ name: 'UnicornEye', baseColorTexture: eyeTex, roughness: 0.05, metallic: 0.06 });

  // Clean, sleeker rounded chibi pony head (NO onion cheeks, NO pig snout!)
  const headBase = makeChibiHead({ rx: 0.270, ry: 0.248, rz: 0.262, cheekPuff: 0.018, snoutBulge: 0.036 });

  // Gleaming golden spiral unicorn horn with smooth tip + tiny gold base collar ring!
  const horn = makeTube({
    points: [[0, 0.168, 0.146], [0, 0.295, 0.182], [0, 0.422, 0.214]],
    segL: 22, segR: 16, capEnd: false,
    radiusFn: (t) => 0.044 * (1 - 0.84 * t),
  });
  const hornTip = transformMesh(makeSculptSphere({ rx: 0.008, ry: 0.010, rz: 0.008, segU: 10, segV: 8 }), {
    pos: [0, 0.422, 0.214],
  });
  const hornRing = transformMesh(makeTorus({ R: 0.046, r: 0.011, segU: 18, segV: 8 }), {
    pos: [0, 0.178, 0.150], rot: [0.24, 0, 0],
  });

  // Tall graceful pointed pony ears with bright pastel-pink inner cups!
  const earOutL = transformMesh(makeSculptEar({ width: 0.118, height: 0.218, depth: 0.068, tipRound: 0.15, scoop: 0.42 }), {
    pos: [0.168, 0.170, 0.002], rot: [0.06, 0.16, -0.34],
  });
  const earInL = transformMesh(makeSculptEar({ width: 0.072, height: 0.150, depth: 0.030, tipRound: 0.16, scoop: 0.18 }), {
    pos: [0.166, 0.180, 0.022], rot: [0.08, 0.16, -0.34],
  });

  // Helper to sculpt silky curved S-wave mane locks (plump rounded ribbon strands!)
  const makeLock = (pts, rMax) => makeTube({
    points: pts, segL: 16, segR: 12,
    radiusFn: (t) => {
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const r = Math.max(0.010, rMax * (0.28 + 0.72 * env));
      return [r, r * 0.76];
    },
  });

  // Lush sweeping pastel-rainbow bangs + FULL cascading back mane (zero bald back!)
  const mPinkLocks = mergeMeshes([
    // Sweeping front-left bang curling gracefully beside horn
    makeLock([[0.032, 0.240, 0.110], [0.118, 0.225, 0.160], [0.185, 0.158, 0.162], [0.182, 0.086, 0.132]], 0.056),
    // Top crown wave cascading down upper-center back
    makeLock([[0.0, 0.258, 0.045], [0.0, 0.278, -0.068], [0.010, 0.205, -0.215], [0.022, 0.075, -0.268]], 0.072),
    // Left upper side-back wave
    makeLock([[0.085, 0.232, -0.010], [0.145, 0.195, -0.135], [0.155, 0.075, -0.228], [0.125, -0.045, -0.242]], 0.062),
  ]);
  const mVioletLocks = mergeMeshes([
    // Sweeping front-right bang curling symmetrically across forehead
    makeLock([[-0.032, 0.238, 0.108], [-0.115, 0.218, 0.158], [-0.180, 0.148, 0.156], [-0.176, 0.072, 0.126]], 0.054),
    // Right upper side-back wave
    makeLock([[-0.085, 0.232, -0.010], [-0.145, 0.195, -0.135], [-0.155, 0.075, -0.228], [-0.125, -0.045, -0.242]], 0.062),
    // Mid-center cascading back wave
    makeLock([[0.0, 0.155, -0.175], [-0.018, 0.055, -0.262], [-0.028, -0.075, -0.265], [-0.010, -0.175, -0.235]], 0.068),
  ]);
  const mSkyLocks = mergeMeshes([
    // Cute front side-curl accent on left cheek temple
    makeLock([[0.135, 0.185, 0.095], [0.210, 0.118, 0.112], [0.228, 0.032, 0.085]], 0.044),
    // Lower-left cascading back lock
    makeLock([[0.095, 0.105, -0.195], [0.132, -0.015, -0.252], [0.112, -0.138, -0.242], [0.065, -0.215, -0.215]], 0.060),
  ]);
  const mMintLocks = mergeMeshes([
    // Cute front side-curl accent on right cheek temple
    makeLock([[-0.135, 0.185, 0.095], [-0.210, 0.118, 0.112], [-0.228, 0.032, 0.085]], 0.044),
    // Lower-right cascading back lock
    makeLock([[-0.095, 0.105, -0.195], [-0.132, -0.015, -0.252], [-0.112, -0.138, -0.242], [-0.065, -0.215, -0.215]], 0.060),
  ]);

  // Delicate, soft pastel-white pony muzzle + tiny dainty horse nostrils (NOT pig snout!) + sweet smile
  const muzzle = transformMesh(makeSculptSphere({
    rx: 0.106, ry: 0.068, rz: 0.088, segU: 24, segV: 16,
    deform: ([x, y, z], _sx, _sy, sz) => [x * (1 - Math.max(0, sz) * 0.22), y * (1 - Math.max(0, sz) * 0.12), z],
  }), { pos: [0, -0.062, 0.224] });
  const nosL = transformMesh(makeSculptSphere({ rx: 0.009, ry: 0.013, rz: 0.008, segU: 10, segV: 8 }), {
    pos: [0.042, -0.044, 0.302], rot: [0, 0.35, -0.32],
  });
  const smile = makeTube({
    points: [[-0.038, -0.092, 0.292], [0, -0.104, 0.300], [0.038, -0.092, 0.292]],
    segL: 12, segR: 8, radiusFn: () => 0.0056,
  });
  const eyes = makeEyePair({ x: 0.106, y: 0.022, z: 0.232, rx: 0.054, ry: 0.058, rz: 0.035, tiltY: 0.22 });
  const blush = makeBlushPair({ x: 0.172, y: -0.046, z: 0.204, rx: 0.040, ry: 0.022, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'UnicornHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('UnicornHead', [
      { mesh: mergeMeshes([headBase, earOutL, mirrorX(earOutL)]), material: mWhite },
      { mesh: mergeMeshes([horn, hornTip, hornRing]), material: mHorn },
      { mesh: muzzle, material: mMuzzle },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mEarPink },
      { mesh: mPinkLocks, material: mPink },
      { mesh: mVioletLocks, material: mViolet },
      { mesh: mSkyLocks, material: mSky },
      { mesh: mMintLocks, material: mMint },
      { mesh: mergeMeshes([nosL, mirrorX(nosL), smile]), material: mNostril },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  // Pearlescent torso + soft pastel-lavender ribbon scarf + gleaming golden diamond charm!
  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.210, rChest: 0.166, rNeck: 0.112 });
  const belly = makeBellyPatch({ rx: 0.125, ry: 0.140, rz: 0.058, y: 0.145, z: 0.170 });
  const ribbon = makeScarf({ y: 0.324, R: 0.152, r: 0.030, tailSide: 0.072 });
  const charm = transformMesh(makeGem({ rx: 0.032, ry: 0.040, rz: 0.018, sides: 5 }), {
    pos: [0, 0.280, 0.176],
  });
  b.addNode({
    name: 'UnicornTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('UnicornTorso', [
      { mesh: torsoBase, material: mWhite },
      { mesh: belly, material: mMuzzle },
      { mesh: ribbon, material: mRibbon },
      { mesh: charm, material: mHoof },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Unicorn', mBody: mWhite, mPaw: mHoof, mFoot: mHoof, hipHeight: 0.258 });

  // Lush flowing 4-strand pastel rainbow plume tail!
  const tPink = makeLock([[0, 0.025, 0.01], [0.026, 0.088, -0.12], [0.068, 0.135, -0.24], [0.058, 0.005, -0.34]], 0.062);
  const tViolet = makeLock([[-0.016, 0.012, 0.01], [-0.046, 0.062, -0.13], [-0.074, 0.095, -0.25], [-0.056, -0.035, -0.34]], 0.058);
  const tSky = makeLock([[0.008, -0.005, 0.01], [0.022, 0.012, -0.14], [0.032, 0.018, -0.27], [0.012, -0.105, -0.33]], 0.054);
  const tMint = makeLock([[-0.008, -0.012, 0.01], [-0.022, -0.015, -0.13], [-0.028, -0.028, -0.25], [-0.014, -0.135, -0.30]], 0.048);
  b.addNode({
    name: 'UnicornTailMesh', parent: rig.tail,
    mesh: b.addMesh('UnicornTail', [
      { mesh: tPink, material: mPink },
      { mesh: tViolet, material: mViolet },
      { mesh: tSky, material: mSky },
      { mesh: tMint, material: mMint },
    ]),
  });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.28 });
  return { builder: b, meta: { id: 'unicorn', name: 'Unicorn', tier: 'free', height: 1.28, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

module.exports = { buildFrog, buildOwl, buildPenguin, buildChicken, buildDino, buildUnicorn };
