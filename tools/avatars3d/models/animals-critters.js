// Sculpted 3D chibi Free Animal avatars (Batch 3: Frog, Owl, Penguin, Chicken, Dino, Unicorn)
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeTube, makeSculptEar, makeTorus, makeBlade,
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
    hipsY: 0.255, torsoY: 0.0, headY: 0.352,
    armPosL: [0.198, 0.245, 0.025], armPosR: [-0.198, 0.245, 0.025],
    legPosL: [0.104, 0.0, 0.0], legPosR: [-0.104, 0.0, 0.0],
    tailPos: [0, 0.075, -0.175], accessoryY: 0.275,
  });

  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#70d49d', botHex: '#3ea46e', furAmp: 6,
    markings: (col, u, v) => {
      // Cute playful dark-jade dino spots on cheeks & back!
      const s1 = Math.hypot((u - 0.32) / 0.042, (v - 0.56) / 0.055);
      const s2 = Math.hypot((u - 0.68) / 0.042, (v - 0.56) / 0.055);
      const s3 = Math.hypot((u - 0.12) / 0.055, (v - 0.44) / 0.068);
      const m = Math.min(1, (1 - smoothstep(0.8, 1.0, s1)) + (1 - smoothstep(0.8, 1.0, s2)) + (1 - smoothstep(0.8, 1.0, s3)));
      return mixRgb(col, hexToRgb255('#287e52'), m * 0.55);
    },
  }), 'dino_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#1b261e', irisLightHex: '#508a62', fullIris: true }), 'dino_eye_tex');

  const mSkin = b.addMaterial({ name: 'DinoSkin', baseColorTexture: headTex, roughness: 0.54 });
  const mSpike = b.addMaterial({ name: 'DinoSpike', color: '#267d50', roughness: 0.48 });
  const mBelly = b.addMaterial({ name: 'DinoBelly', color: '#c4f0d0', roughness: 0.64 });
  const mDark = b.addMaterial({ name: 'DinoDark', color: '#1f5a3e', roughness: 0.60 });
  const mTooth = b.addMaterial({ name: 'DinoTooth', color: '#ffffff', roughness: 0.22 });
  const mEye = b.addMaterial({ name: 'DinoEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });

  const headBase = makeChibiHead({ rx: 0.282, ry: 0.246, rz: 0.270, cheekPuff: 0.036, snoutBulge: 0.055 });
  const snout = transformMesh(makeSculptSphere({ rx: 0.155, ry: 0.090, rz: 0.118, segU: 24, segV: 16 }), { pos: [0, -0.052, 0.214] });
  const jaw = transformMesh(makeSculptSphere({ rx: 0.132, ry: 0.062, rz: 0.098, segU: 20, segV: 14 }), { pos: [0, -0.084, 0.216] });

  // Row of playful serrated Stego/Rex dorsal plates down crown!
  const spikes = [
    transformMesh(makeBlade({ length: 0.115, width: 0.062, thickness: 0.032 }), { pos: [0, 0.215, 0.075], rot: [0.10, 0, 0] }),
    transformMesh(makeBlade({ length: 0.135, width: 0.068, thickness: 0.034 }), { pos: [0, 0.218, -0.025], rot: [-0.32, 0, 0] }),
    transformMesh(makeBlade({ length: 0.120, width: 0.064, thickness: 0.032 }), { pos: [0, 0.165, -0.125], rot: [-0.82, 0, 0] }),
    transformMesh(makeBlade({ length: 0.100, width: 0.056, thickness: 0.030 }), { pos: [0, 0.075, -0.195], rot: [-1.25, 0, 0] }),
  ];

  const nosL = transformMesh(makeSculptSphere({ rx: 0.017, ry: 0.013, rz: 0.014, segU: 12, segV: 8 }), { pos: [0.052, -0.018, 0.318] });
  const smile = makeTube({
    points: [[-0.095, -0.070, 0.292], [-0.045, -0.092, 0.318], [0, -0.096, 0.324], [0.045, -0.092, 0.318], [0.095, -0.070, 0.292]],
    segL: 16, segR: 8, radiusFn: () => 0.007,
  });
  const toothL = transformMesh(makeBlade({ length: 0.036, width: 0.026, thickness: 0.016 }), { pos: [0.044, -0.088, 0.318], rot: [Math.PI + 0.12, 0, 0] });
  const eyes = makeEyePair({ x: 0.108, y: 0.032, z: 0.232, rx: 0.054, ry: 0.058, rz: 0.035, tiltY: 0.24 });

  b.addNode({
    name: 'DinoHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('DinoHead', [
      { mesh: mergeMeshes([headBase, snout]), material: mSkin },
      { mesh: jaw, material: mBelly },
      { mesh: mergeMeshes(spikes), material: mSpike },
      { mesh: mergeMeshes([nosL, mirrorX(nosL), smile]), material: mDark },
      { mesh: mergeMeshes([toothL, mirrorX(toothL)]), material: mTooth },
      { mesh: eyes, material: mEye },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.368, rBelly: 0.228, rChest: 0.172, rNeck: 0.118 });
  const belly = makeBellyPatch({ rx: 0.140, ry: 0.155, rz: 0.062, y: 0.145, z: 0.184 });
  const backSpikes = [
    transformMesh(makeBlade({ length: 0.10, width: 0.052, thickness: 0.028 }), { pos: [0, 0.265, -0.155], rot: [-1.45, 0, 0] }),
    transformMesh(makeBlade({ length: 0.105, width: 0.054, thickness: 0.028 }), { pos: [0, 0.165, -0.188], rot: [-1.62, 0, 0] }),
  ];
  b.addNode({
    name: 'DinoTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('DinoTorso', [
      { mesh: torsoBase, material: mSkin },
      { mesh: belly, material: mBelly },
      { mesh: mergeMeshes(backSpikes), material: mSpike },
    ]),
  });

  // Cute slightly shorter T-Rex chibi arms + chunky clawed dino legs!
  const armL = makeChibiArm({ len: 0.195, rTop: 0.060, rBot: 0.050, side: 1, splay: 0.24 });
  const armR = makeChibiArm({ len: 0.195, rTop: 0.060, rBot: 0.050, side: -1, splay: 0.24 });
  b.addNode({ name: 'DinoArmLMesh', parent: rig.armL, mesh: b.addMesh('DinoArmL', [{ mesh: armL.arm, material: mSkin }]) });
  b.addNode({ name: 'DinoArmRMesh', parent: rig.armR, mesh: b.addMesh('DinoArmR', [{ mesh: armR.arm, material: mSkin }]) });

  const { leg, foot } = makeChibiLeg({ hipHeight: 0.255, rThigh: 0.092, rAnkle: 0.072, footLen: 0.130, footW: 0.088, footH: 0.058 });
  const claws = [-0.038, 0, 0.038].map((cx) => transformMesh(makeBlade({ length: 0.040, width: 0.022, thickness: 0.018 }), {
    pos: [cx, -0.236, 0.148], rot: [1.45, 0, 0],
  }));
  const legMesh = b.addMesh('DinoLeg', [{ mesh: mergeMeshes([leg, foot]), material: mSkin }, { mesh: mergeMeshes(claws), material: mTooth }]);
  b.addNode({ name: 'DinoLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'DinoLegRMesh', parent: rig.legR, mesh: legMesh });

  // Thick chubby spiked dino tail!
  const tailBody = makeTube({
    points: [[0, 0, 0], [0, -0.02, -0.15], [0.02, 0.01, -0.32], [0.05, 0.10, -0.44]],
    segL: 24, segR: 16, radiusFn: (t) => 0.102 * Math.pow(1 - t * 0.78, 0.85),
  });
  const tailSpikes = [
    transformMesh(makeBlade({ length: 0.095, width: 0.048, thickness: 0.026 }), { pos: [0.0, 0.06, -0.17], rot: [-0.45, 0, 0] }),
    transformMesh(makeBlade({ length: 0.085, width: 0.044, thickness: 0.024 }), { pos: [0.02, 0.07, -0.30], rot: [-0.35, 0, 0] }),
  ];
  b.addNode({ name: 'DinoTailMesh', parent: rig.tail, mesh: b.addMesh('DinoTail', [{ mesh: tailBody, material: mSkin }, { mesh: mergeMeshes(tailSpikes), material: mSpike }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.22 });
  return { builder: b, meta: { id: 'dino', name: 'Dino', tier: 'free', height: 1.20, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 18. UNICORN ====================
function buildUnicorn() {
  const b = new GlbBuilder('Avatar_Unicorn');
  const rig = createChibiRig(b, {
    hipsY: 0.258, torsoY: 0.0, headY: 0.355,
    armPosL: [0.194, 0.255, 0.012], armPosR: [-0.194, 0.255, 0.012],
    legPosL: [0.098, 0.0, 0.0], legPosR: [-0.098, 0.0, 0.0],
    tailPos: [0, 0.080, -0.175], accessoryY: 0.29,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#ffffff', botHex: '#f0e6fb', furAmp: 5 }), 'unicorn_head_tex');
  const hornTex = b.addTexture(paintTexture(64, 128, (u, v) => {
    const spiral = Math.sin((v * 18 + u * 2) * Math.PI) * 0.5 + 0.5;
    let col = mixRgb(hexToRgb255('#fff4b2'), hexToRgb255('#eb9f18'), smoothstep(0.05, 0.95, v));
    col = mixRgb(col, hexToRgb255('#c4760a'), Math.pow(spiral, 4) * 0.42);
    return [col[0], col[1], col[2], 255];
  }), 'unicorn_horn_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#2f1e62', irisLightHex: '#9d7bff', fullIris: true }), 'unicorn_eye_tex');

  const mWhite = b.addMaterial({ name: 'UnicornPearl', baseColorTexture: headTex, roughness: 0.62 });
  const mMuzzle = b.addMaterial({ name: 'UnicornMuzzle', color: '#ffd4e6', roughness: 0.68 });
  const mNostril = b.addMaterial({ name: 'UnicornNostril', color: '#c45a86', roughness: 0.58 });
  const mHorn = b.addMaterial({ name: 'UnicornGoldHorn', baseColorTexture: hornTex, metallic: 0.68, roughness: 0.24 });
  const mPink = b.addMaterial({ name: 'UnicornManePink', color: '#ff78b8', roughness: 0.58 });
  const mViolet = b.addMaterial({ name: 'UnicornManeViolet', color: '#9c72ff', roughness: 0.58 });
  const mSky = b.addMaterial({ name: 'UnicornManeSky', color: '#54ccff', roughness: 0.58 });
  const mHoof = b.addMaterial({ name: 'UnicornHoofGold', color: '#f5c758', metallic: 0.72, roughness: 0.26 });
  const mBlush = b.addMaterial({ name: 'UnicornBlush', color: '#ff8ab4', roughness: 0.72 });
  const mEye = b.addMaterial({ name: 'UnicornEye', baseColorTexture: eyeTex, roughness: 0.06, metallic: 0.06 });

  const headBase = makeChibiHead({ rx: 0.278, ry: 0.248, rz: 0.262, cheekPuff: 0.032, snoutBulge: 0.036 });

  // Iconic spiraling golden unicorn horn on forehead!
  const horn = makeTube({
    points: [[0, 0.175, 0.145], [0, 0.285, 0.178], [0, 0.415, 0.205]],
    segL: 18, segR: 14, radiusFn: (t) => 0.044 * (1 - 0.88 * t),
  });

  const earOutL = transformMesh(makeSculptEar({ width: 0.125, height: 0.205, depth: 0.072, tipRound: 0.16, scoop: 0.46 }), {
    pos: [0.162, 0.168, 0.005], rot: [0.06, 0.14, -0.32],
  });
  const earInL = transformMesh(makeSculptEar({ width: 0.076, height: 0.142, depth: 0.032, tipRound: 0.18, scoop: 0.20 }), {
    pos: [0.160, 0.180, 0.024], rot: [0.08, 0.14, -0.32],
  });

  // Flowing plush pastel rainbow mane curls (pink, violet, sky-blue) sweeping softly down forehead & sides!
  const mPinkLocks = mergeMeshes([
    transformMesh(makeSculptSphere({ rx: 0.082, ry: 0.056, rz: 0.068, segU: 16, segV: 12 }), { pos: [0.075, 0.205, 0.125], rot: [0.22, 0.35, -0.42] }),
    transformMesh(makeSculptSphere({ rx: 0.078, ry: 0.070, rz: 0.072, segU: 16, segV: 12 }), { pos: [-0.085, 0.195, 0.085], rot: [0.15, -0.25, 0.45] }),
    transformMesh(makeBlade({ length: 0.24, width: 0.120, thickness: 0.062, bendZ: -0.05 }), { pos: [-0.15, 0.145, -0.02], rot: [-0.35, -0.25, 0.88] }),
    transformMesh(makeBlade({ length: 0.22, width: 0.115, thickness: 0.056, bendZ: -0.05 }), { pos: [0, 0.185, -0.12], rot: [-1.45, 0, 0] }),
  ]);
  const mVioletLocks = mergeMeshes([
    transformMesh(makeSculptSphere({ rx: 0.068, ry: 0.064, rz: 0.064, segU: 16, segV: 12 }), { pos: [0.158, 0.125, 0.072], rot: [0.10, 0.42, -0.25] }),
    transformMesh(makeBlade({ length: 0.22, width: 0.110, thickness: 0.056, bendZ: -0.04 }), { pos: [-0.175, 0.045, -0.05], rot: [-0.20, -0.30, 1.35] }),
    transformMesh(makeBlade({ length: 0.24, width: 0.118, thickness: 0.056, bendZ: -0.05 }), { pos: [0, 0.075, -0.17], rot: [-1.95, 0, 0] }),
  ]);
  const mSkyLocks = mergeMeshes([
    transformMesh(makeSculptSphere({ rx: 0.058, ry: 0.058, rz: 0.058, segU: 16, segV: 12 }), { pos: [0.178, 0.045, 0.042] }),
    transformMesh(makeBlade({ length: 0.20, width: 0.100, thickness: 0.052, bendZ: -0.04 }), { pos: [-0.165, -0.055, -0.06], rot: [-0.10, -0.28, 1.72] }),
    transformMesh(makeBlade({ length: 0.22, width: 0.108, thickness: 0.052, bendZ: -0.04 }), { pos: [0, -0.045, -0.18], rot: [-2.35, 0, 0] }),
  ]);

  const muzzle = transformMesh(makeSculptSphere({ rx: 0.115, ry: 0.076, rz: 0.075, segU: 24, segV: 16 }), { pos: [0, -0.064, 0.228] });
  const nosL = transformMesh(makeSculptSphere({ rx: 0.017, ry: 0.022, rz: 0.013, segU: 12, segV: 8 }), { pos: [0.040, -0.052, 0.295] });
  const smile = makeTube({ points: [[-0.040, -0.096, 0.288], [0, -0.108, 0.296], [0.040, -0.096, 0.288]], segL: 12, segR: 8, radiusFn: () => 0.0058 });
  const eyes = makeEyePair({ x: 0.108, y: 0.022, z: 0.232, rx: 0.053, ry: 0.058, rz: 0.034, tiltY: 0.24 });
  const blush = makeBlushPair({ x: 0.176, y: -0.044, z: 0.206, rx: 0.040, ry: 0.023, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'UnicornHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('UnicornHead', [
      { mesh: mergeMeshes([headBase, earOutL, mirrorX(earOutL)]), material: mWhite },
      { mesh: horn, material: mHorn },
      { mesh: mergeMeshes([earInL, mirrorX(earInL), muzzle]), material: mMuzzle },
      { mesh: mPinkLocks, material: mPink },
      { mesh: mVioletLocks, material: mViolet },
      { mesh: mSkyLocks, material: mSky },
      { mesh: mergeMeshes([nosL, mirrorX(nosL), smile]), material: mNostril },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.210, rChest: 0.166, rNeck: 0.112 });
  const belly = makeBellyPatch({ rx: 0.125, ry: 0.140, rz: 0.058, y: 0.145, z: 0.170 });
  const collar = transformMesh(makeTorus({ R: 0.154, r: 0.028, segU: 28, segV: 12 }), { pos: [0, 0.324, 0.005] });
  b.addNode({
    name: 'UnicornTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('UnicornTorso', [
      { mesh: torsoBase, material: mWhite },
      { mesh: belly, material: mMuzzle },
      { mesh: collar, material: mHorn },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Unicorn', mBody: mWhite, mPaw: mHoof, mFoot: mHoof, hipHeight: 0.258 });

  // Flowing 3-ribbon rainbow tail!
  const tPink = makeTube({ points: [[0, 0.02, 0], [0.02, 0.06, -0.14], [0.06, 0.14, -0.26], [0.04, 0.04, -0.34]], segL: 20, segR: 12, radiusFn: (t) => 0.052 * Math.sin(t * Math.PI * 0.85 + 0.2) });
  const tViolet = makeTube({ points: [[-0.02, 0.0, 0], [-0.04, 0.03, -0.14], [-0.06, 0.09, -0.26], [-0.04, -0.02, -0.33]], segL: 20, segR: 12, radiusFn: (t) => 0.048 * Math.sin(t * Math.PI * 0.85 + 0.2) });
  const tSky = makeTube({ points: [[0, -0.02, 0], [0.01, -0.02, -0.13], [0.02, 0.02, -0.25], [0.0, -0.08, -0.31]], segL: 20, segR: 12, radiusFn: (t) => 0.044 * Math.sin(t * Math.PI * 0.85 + 0.2) });
  b.addNode({
    name: 'UnicornTailMesh', parent: rig.tail,
    mesh: b.addMesh('UnicornTail', [
      { mesh: tPink, material: mPink },
      { mesh: tViolet, material: mViolet },
      { mesh: tSky, material: mSky },
    ]),
  });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.28 });
  return { builder: b, meta: { id: 'unicorn', name: 'Unicorn', tier: 'free', height: 1.28, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

module.exports = { buildFrog, buildOwl, buildPenguin, buildChicken, buildDino, buildUnicorn };
