// Sculpted 3D chibi Free Animal avatars (Batch 1: Dog, Bear, Panda, Rabbit, Pig, Mouse)
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeTube, makeSculptEar, makeTorus, makeBlade, makeCapsule,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { makeCoatTexture, makeEyeTexture, mixRgb, paintTexture } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
const {
  makeChibiHead, makeChibiTorso, makeBellyPatch,
  makeChibiArm, makeChibiLeg, makeEyePair, makeBlushPair,
  makeScarf, makeCuteMouth,
} = require('../parts');

// Shared helper to wire standard mammal limbs cleanly
function addStandardLimbs(b, rig, { prefix, mBody, mPaw, mFoot, hipHeight = 0.255, armLen = 0.225, splay = 0.26 }) {
  const hasPaw = mPaw !== undefined && mPaw !== null;
  const footMat = (mFoot !== undefined && mFoot !== null) ? mFoot : (hasPaw ? mPaw : mBody);
  const armL = makeChibiArm({ len: armLen, rTop: 0.066, rBot: 0.056, pawColor: hasPaw, side: 1, splay });
  const armR = makeChibiArm({ len: armLen, rTop: 0.066, rBot: 0.056, pawColor: hasPaw, side: -1, splay });
  const primL = [{ mesh: armL.arm, material: mBody }];
  const primR = [{ mesh: armR.arm, material: mBody }];
  if (hasPaw) {
    primL.push({ mesh: armL.paw, material: mPaw });
    primR.push({ mesh: armR.paw, material: mPaw });
  }
  b.addNode({ name: `${prefix}ArmLMesh`, parent: rig.armL, mesh: b.addMesh(`${prefix}ArmL`, primL) });
  b.addNode({ name: `${prefix}ArmRMesh`, parent: rig.armR, mesh: b.addMesh(`${prefix}ArmR`, primR) });

  const { leg, foot } = makeChibiLeg({ hipHeight, rThigh: 0.086, rAnkle: 0.068, footLen: 0.120, footW: 0.082, footH: 0.056 });
  const legMesh = b.addMesh(`${prefix}Leg`, [
    { mesh: leg, material: mBody },
    { mesh: foot, material: footMat },
  ]);
  b.addNode({ name: `${prefix}LegLMesh`, parent: rig.legL, mesh: legMesh });
  b.addNode({ name: `${prefix}LegRMesh`, parent: rig.legR, mesh: legMesh });
}

// ==================== 1. DOG ====================
function buildDog() {
  const b = new GlbBuilder('Avatar_Dog');
  const rig = createChibiRig(b, {
    hipsY: 0.255, torsoY: 0.0, headY: 0.35,
    armPosL: [0.195, 0.255, 0.012], armPosR: [-0.195, 0.255, 0.012],
    legPosL: [0.098, 0.0, 0.0], legPosR: [-0.098, 0.0, 0.0],
    tailPos: [0, 0.075, -0.175], accessoryY: 0.255,
  });

  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#ebc08c', botHex: '#d59958', furAmp: 9,
    markings: (col, u, v) => {
      // Cute warm brown eye-patch around left eye!
      const patch = Math.exp(-Math.pow((u - 0.59) / 0.075, 2) - Math.pow((v - 0.45) / 0.10, 2));
      col = mixRgb(col, hexToRgb255('#8b5328'), smoothstep(0.32, 0.65, patch) * 0.82);
      return col;
    },
  }), 'dog_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#25170e', irisLightHex: '#825027', fullIris: true }), 'dog_eye_tex');

  const mHead = b.addMaterial({ name: 'DogHead', baseColorTexture: headTex, roughness: 0.76 });
  const mBody = b.addMaterial({ name: 'DogBody', color: '#e0ad74', roughness: 0.78 });
  const mEar = b.addMaterial({ name: 'DogFloppyEar', color: '#7a4a24', roughness: 0.76 });
  const mCream = b.addMaterial({ name: 'DogCream', color: '#fbe9cf', roughness: 0.78 });
  const mNose = b.addMaterial({ name: 'DogNose', color: '#261a14', roughness: 0.20 });
  const mTongue = b.addMaterial({ name: 'DogTongue', color: '#f06b85', roughness: 0.38 });
  const mBlush = b.addMaterial({ name: 'DogBlush', color: '#ff8da0', roughness: 0.75 });
  const mEye = b.addMaterial({ name: 'DogEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mCollar = b.addMaterial({ name: 'DogCollar', color: '#d93842', roughness: 0.68 });
  const mGold = b.addMaterial({ name: 'DogTagGold', color: '#f8ca4d', metallic: 0.86, roughness: 0.22 });

  const headBase = makeChibiHead({ rx: 0.282, ry: 0.252, rz: 0.262, cheekPuff: 0.036, snoutBulge: 0.032 });

  // Soft sculpted floppy puppy ears hanging gently at sides of head!
  const earL = transformMesh(makeSculptSphere({
    rx: 0.088, ry: 0.165, rz: 0.058, segU: 20, segV: 16,
    deform: ([x, y, z], _sx, sy) => {
      const drop = Math.max(0, -sy);
      return [x * (1 + drop * 0.25) + drop * 0.025, y, z * (1 - drop * 0.22) + drop * 0.015];
    },
  }), { pos: [0.270, 0.005, -0.005], rot: [0.06, 0.14, 0.24] });
  const earR = mirrorX(earL);

  // Plush rounded cream puppy muzzle + happy pink tongue peeking out!
  const muzzle = transformMesh(makeSculptSphere({ rx: 0.115, ry: 0.078, rz: 0.082, segU: 24, segV: 16 }), {
    pos: [0, -0.064, 0.228],
  });
  const nose = transformMesh(makeSculptSphere({ rx: 0.044, ry: 0.030, rz: 0.028, segU: 20, segV: 14 }), {
    pos: [0, -0.028, 0.302],
  });
  const mouth = makeCuteMouth({ y: -0.072, z: 0.300, width: 0.062, drop: 0.020, r: 0.0068 });
  const tongue = transformMesh(makeSculptSphere({ rx: 0.032, ry: 0.038, rz: 0.016, segU: 16, segV: 12 }), {
    pos: [0, -0.104, 0.296], rot: [-0.25, 0, 0],
  });
  const eyes = makeEyePair({ x: 0.104, y: 0.026, z: 0.236, rx: 0.054, ry: 0.058, rz: 0.034, tiltY: 0.22 });
  const blush = makeBlushPair({ x: 0.172, y: -0.046, z: 0.208, rx: 0.038, ry: 0.022, rz: 0.012, tiltY: 0.54 });

  const headMesh = b.addMesh('DogHead', [
    { mesh: headBase, material: mHead },
    { mesh: mergeMeshes([earL, earR]), material: mEar },
    { mesh: muzzle, material: mCream },
    { mesh: mergeMeshes([nose, mouth]), material: mNose },
    { mesh: tongue, material: mTongue },
    { mesh: eyes, material: mEye },
    { mesh: blush, material: mBlush },
  ]);
  b.addNode({ name: 'DogHeadMesh', parent: rig.head, translation: [0, 0.228, 0], mesh: headMesh });

  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.214, rChest: 0.168, rNeck: 0.114 });
  const belly = makeBellyPatch({ rx: 0.130, ry: 0.142, rz: 0.060, y: 0.145, z: 0.174 });
  const collar = transformMesh(makeTorus({ R: 0.156, r: 0.032, segU: 28, segV: 12 }), { pos: [0, 0.324, 0.005] });
  const tag = transformMesh(makeSculptSphere({ rx: 0.032, ry: 0.032, rz: 0.014, segU: 18, segV: 10 }), { pos: [0, 0.282, 0.194] });

  b.addNode({
    name: 'DogTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('DogTorso', [
      { mesh: torsoBase, material: mBody },
      { mesh: belly, material: mCream },
      { mesh: collar, material: mCollar },
      { mesh: tag, material: mGold },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Dog', mBody, mPaw: mCream, mFoot: mEar, hipHeight: 0.255 });

  // Cheerful perky curved puppy tail
  const tailGeo = makeTube({
    points: [[0, 0, 0], [0, 0.05, -0.11], [0.02, 0.17, -0.18], [0.01, 0.25, -0.13]],
    segL: 18, segR: 14, radiusFn: (t) => 0.048 * (1 - 0.35 * t) * (0.85 + 0.25 * Math.sin(t * Math.PI)),
  });
  b.addNode({ name: 'DogTailMesh', parent: rig.tail, mesh: b.addMesh('DogTail', [{ mesh: tailGeo, material: mEar }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.36 });
  return { builder: b, meta: { id: 'dog', name: 'Dog', tier: 'free', height: 1.15, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 2. BEAR ====================
function buildBear() {
  const b = new GlbBuilder('Avatar_Bear');
  const rig = createChibiRig(b, {
    hipsY: 0.252, torsoY: 0.0, headY: 0.355,
    armPosL: [0.208, 0.255, 0.012], armPosR: [-0.208, 0.255, 0.012],
    legPosL: [0.104, 0.0, 0.0], legPosR: [-0.104, 0.0, 0.0],
    tailPos: [0, 0.075, -0.195], accessoryY: 0.26,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#ba8350', botHex: '#84522d', furAmp: 10 }), 'bear_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#23140b', irisLightHex: '#7d4b24', fullIris: true }), 'bear_eye_tex');

  const mFur = b.addMaterial({ name: 'BearFur', baseColorTexture: headTex, roughness: 0.80 });
  const mDarkFur = b.addMaterial({ name: 'BearDarkFur', color: '#7d4e2b', roughness: 0.80 });
  const mMuzzle = b.addMaterial({ name: 'BearMuzzle', color: '#f0d3ae', roughness: 0.78 });
  const mEarIn = b.addMaterial({ name: 'BearEarIn', color: '#e3b384', roughness: 0.74 });
  const mNose = b.addMaterial({ name: 'BearNose', color: '#382115', roughness: 0.22 });
  const mBlush = b.addMaterial({ name: 'BearBlush', color: '#ff8da0', roughness: 0.76 });
  const mEye = b.addMaterial({ name: 'BearEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mScarf = b.addMaterial({ name: 'BearScarf', color: '#c44536', roughness: 0.82 });

  const headBase = makeChibiHead({ rx: 0.295, ry: 0.262, rz: 0.268, cheekPuff: 0.040, snoutBulge: 0.028 });

  // Classic round plush teddy bear ears!
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.095, ry: 0.095, rz: 0.062, segU: 22, segV: 16 }), {
    pos: [0.212, 0.205, -0.005], rot: [0.05, 0.14, -0.25],
  });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.056, ry: 0.056, rz: 0.030, segU: 16, segV: 12 }), {
    pos: [0.212, 0.204, 0.034], rot: [0.05, 0.14, -0.25],
  });

  const muzzle = transformMesh(makeSculptSphere({ rx: 0.112, ry: 0.084, rz: 0.075, segU: 24, segV: 16 }), {
    pos: [0, -0.060, 0.236],
  });
  const nose = transformMesh(makeSculptSphere({ rx: 0.044, ry: 0.030, rz: 0.026, segU: 20, segV: 14 }), {
    pos: [0, -0.024, 0.304],
  });
  const mouth = makeCuteMouth({ y: -0.070, z: 0.302, width: 0.056, drop: 0.018, r: 0.0065 });
  const eyes = makeEyePair({ x: 0.110, y: 0.028, z: 0.240, rx: 0.052, ry: 0.056, rz: 0.034, tiltY: 0.22 });
  const blush = makeBlushPair({ x: 0.180, y: -0.042, z: 0.214, rx: 0.042, ry: 0.024, rz: 0.012, tiltY: 0.54 });

  b.addNode({
    name: 'BearHeadMesh', parent: rig.head, translation: [0, 0.232, 0],
    mesh: b.addMesh('BearHead', [
      { mesh: headBase, material: mFur },
      { mesh: mergeMeshes([earOutL, mirrorX(earOutL)]), material: mDarkFur },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mEarIn },
      { mesh: muzzle, material: mMuzzle },
      { mesh: mergeMeshes([nose, mouth]), material: mNose },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  // Extra-chubby huggable bear torso + cozy crimson knitted scarf
  const torsoBase = makeChibiTorso({ height: 0.37, rBelly: 0.234, rChest: 0.182, rNeck: 0.120 });
  const belly = makeBellyPatch({ rx: 0.145, ry: 0.152, rz: 0.064, y: 0.145, z: 0.192 });
  const scarf = makeScarf({ y: 0.330, R: 0.164, r: 0.044, tailSide: 0.082 });

  b.addNode({
    name: 'BearTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('BearTorso', [
      { mesh: torsoBase, material: mFur },
      { mesh: belly, material: mMuzzle },
      { mesh: scarf, material: mScarf },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Bear', mBody: mFur, mPaw: mDarkFur, mFoot: mDarkFur, hipHeight: 0.252 });

  const puffTail = transformMesh(makeSculptSphere({ rx: 0.072, ry: 0.070, rz: 0.068, segU: 18, segV: 14 }), { pos: [0, 0, -0.03] });
  b.addNode({ name: 'BearTailMesh', parent: rig.tail, mesh: b.addMesh('BearTail', [{ mesh: puffTail, material: mDarkFur }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.16 });
  return { builder: b, meta: { id: 'bear', name: 'Bear', tier: 'free', height: 1.17, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 3. PANDA ====================
function buildPanda() {
  const b = new GlbBuilder('Avatar_Panda');
  const rig = createChibiRig(b, {
    hipsY: 0.252, torsoY: 0.0, headY: 0.355,
    armPosL: [0.208, 0.255, 0.012], armPosR: [-0.208, 0.255, 0.012],
    legPosL: [0.104, 0.0, 0.0], legPosR: [-0.104, 0.0, 0.0],
    tailPos: [0, 0.075, -0.195], accessoryY: 0.26,
  });

  const charcoal = hexToRgb255('#22222c');
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#ffffff', botHex: '#e4e8ef', furAmp: 6,
    markings: (col, u, v) => {
      // Iconic tilted dark oval panda eye patches!
      for (const s of [-1, 1]) {
        const du = (u - (0.5 + s * 0.078)) * 1.0;
        const dv = (v - 0.48) * 1.0;
        const ang = s * 0.24;
        const rx = du * Math.cos(ang) - dv * Math.sin(ang);
        const ry = du * Math.sin(ang) + dv * Math.cos(ang);
        const d = Math.hypot(rx / 0.048, ry / 0.076);
        col = mixRgb(col, charcoal, (1 - smoothstep(0.82, 1.05, d)) * 0.98);
      }
      return col;
    },
  }), 'panda_head_tex');

  // Panda torso texture: crisp black shoulder band across upper chest & back, snow-white belly!
  const bodyTex = b.addTexture(makeCoatTexture({
    topHex: '#ffffff', botHex: '#e4e8ef', furAmp: 5,
    markings: (col, _u, v) => {
      // v=0 is top of torso (neck), v=1 is bottom
      const band = 1 - smoothstep(0.32, 0.40, v);
      col = mixRgb(col, charcoal, band * 0.98);
      return col;
    },
  }), 'panda_body_tex');

  // Panda eyes have crisp white ring inside the black patch so they sparkle brightly!
  const eyeTex = b.addTexture(makeEyeTexture({
    irisHex: '#181822', irisLightHex: '#4b5578', pupilHex: '#0a0a10', scleraHex: '#ffffff', fullIris: false,
  }), 'panda_eye_tex');

  const mHead = b.addMaterial({ name: 'PandaHead', baseColorTexture: headTex, roughness: 0.78 });
  const mBody = b.addMaterial({ name: 'PandaBody', baseColorTexture: bodyTex, roughness: 0.78 });
  const mBlack = b.addMaterial({ name: 'PandaBlack', color: '#22222c', roughness: 0.76 });
  const mWhite = b.addMaterial({ name: 'PandaWhite', color: '#fbfcff', roughness: 0.78 });
  const mNose = b.addMaterial({ name: 'PandaNose', color: '#20202a', roughness: 0.24 });
  const mBlush = b.addMaterial({ name: 'PandaBlush', color: '#ff8da6', roughness: 0.75 });
  const mEye = b.addMaterial({ name: 'PandaEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mBamboo = b.addMaterial({ name: 'PandaBamboo', color: '#42b860', roughness: 0.52 });

  const headBase = makeChibiHead({ rx: 0.296, ry: 0.260, rz: 0.268, cheekPuff: 0.044, snoutBulge: 0.026 });
  const earL = transformMesh(makeSculptSphere({ rx: 0.098, ry: 0.098, rz: 0.062, segU: 22, segV: 16 }), {
    pos: [0.214, 0.205, -0.005], rot: [0.05, 0.14, -0.26],
  });
  const nose = transformMesh(makeSculptSphere({ rx: 0.044, ry: 0.030, rz: 0.025, segU: 20, segV: 14 }), {
    pos: [0, -0.042, 0.282],
  });
  const mouth = makeCuteMouth({ y: -0.080, z: 0.280, width: 0.058, drop: 0.018, r: 0.0066 });
  const eyes = makeEyePair({ x: 0.118, y: 0.014, z: 0.244, rx: 0.046, ry: 0.050, rz: 0.030, tiltY: 0.25 });
  const blush = makeBlushPair({ x: 0.184, y: -0.052, z: 0.214, rx: 0.042, ry: 0.024, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'PandaHeadMesh', parent: rig.head, translation: [0, 0.232, 0],
    mesh: b.addMesh('PandaHead', [
      { mesh: headBase, material: mHead },
      { mesh: mergeMeshes([earL, mirrorX(earL)]), material: mBlack },
      { mesh: mergeMeshes([nose, mouth]), material: mNose },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.37, rBelly: 0.232, rChest: 0.180, rNeck: 0.120 });
  const scarf = makeScarf({ y: 0.326, R: 0.162, r: 0.038, tailSide: -0.075 });
  b.addNode({
    name: 'PandaTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('PandaTorso', [
      { mesh: torsoBase, material: mBody },
      { mesh: scarf, material: mBamboo },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Panda', mBody: mBlack, mFoot: mBlack, hipHeight: 0.252 });

  const puffTail = transformMesh(makeSculptSphere({ rx: 0.070, ry: 0.068, rz: 0.065, segU: 18, segV: 14 }), { pos: [0, 0, -0.03] });
  b.addNode({ name: 'PandaTailMesh', parent: rig.tail, mesh: b.addMesh('PandaTail', [{ mesh: puffTail, material: mWhite }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.16 });
  return { builder: b, meta: { id: 'panda', name: 'Panda', tier: 'free', height: 1.17, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 4. RABBIT ====================
function buildRabbit() {
  const b = new GlbBuilder('Avatar_Rabbit');
  const rig = createChibiRig(b, {
    hipsY: 0.255, torsoY: 0.0, headY: 0.348,
    armPosL: [0.190, 0.252, 0.012], armPosR: [-0.190, 0.252, 0.012],
    legPosL: [0.096, 0.0, 0.0], legPosR: [-0.096, 0.0, 0.0],
    tailPos: [0, 0.085, -0.185], accessoryY: 0.26,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#ffffff', botHex: '#f1e7ef', furAmp: 6 }), 'rabbit_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#351c2e', irisLightHex: '#9e5082', fullIris: true }), 'rabbit_eye_tex');

  const mFur = b.addMaterial({ name: 'RabbitFur', baseColorTexture: headTex, roughness: 0.76 });
  const mWhite = b.addMaterial({ name: 'RabbitWhite', color: '#fdf9fc', roughness: 0.78 });
  const mPink = b.addMaterial({ name: 'RabbitPink', color: '#ffb8d0', roughness: 0.68 });
  const mNose = b.addMaterial({ name: 'RabbitNose', color: '#ff82a8', roughness: 0.34 });
  const mMouth = b.addMaterial({ name: 'RabbitMouth', color: '#a85a78', roughness: 0.55 });
  const mBlush = b.addMaterial({ name: 'RabbitBlush', color: '#ff90b4', roughness: 0.74 });
  const mEye = b.addMaterial({ name: 'RabbitEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mRibbon = b.addMaterial({ name: 'RabbitRibbon', color: '#ff78aa', roughness: 0.68 });

  const headBase = makeChibiHead({ rx: 0.285, ry: 0.250, rz: 0.256, cheekPuff: 0.042, snoutBulge: 0.022 });

  // Tall iconic plush bunny ears (one slightly tilted playfully!)
  const earOutL = transformMesh(makeSculptEar({ width: 0.125, height: 0.38, depth: 0.078, tipRound: 0.45, scoop: 0.48, curveBack: 0.025 }), {
    pos: [0.112, 0.195, -0.005], rot: [0.04, 0.12, -0.18],
  });
  const earOutR = transformMesh(makeSculptEar({ width: 0.125, height: 0.38, depth: 0.078, tipRound: 0.45, scoop: 0.48, curveBack: 0.055 }), {
    pos: [-0.112, 0.195, -0.005], rot: [0.06, -0.12, 0.24],
  });
  const earInL = transformMesh(makeSculptEar({ width: 0.074, height: 0.28, depth: 0.036, tipRound: 0.42, scoop: 0.20, curveBack: 0.018 }), {
    pos: [0.112, 0.215, 0.014], rot: [0.06, 0.12, -0.18],
  });
  const earInR = transformMesh(makeSculptEar({ width: 0.074, height: 0.28, depth: 0.036, tipRound: 0.42, scoop: 0.20, curveBack: 0.045 }), {
    pos: [-0.112, 0.215, 0.014], rot: [0.08, -0.12, 0.24],
  });

  const padL = transformMesh(makeSculptSphere({ rx: 0.054, ry: 0.038, rz: 0.040, segU: 18, segV: 12 }), { pos: [0.034, -0.058, 0.242] });
  const nose = transformMesh(makeSculptSphere({ rx: 0.026, ry: 0.019, rz: 0.020, segU: 16, segV: 12 }), { pos: [0, -0.034, 0.278] });
  const mouth = makeCuteMouth({ y: -0.066, z: 0.278, width: 0.048, drop: 0.015, r: 0.0058 });
  const eyes = makeEyePair({ x: 0.106, y: 0.014, z: 0.232, rx: 0.053, ry: 0.058, rz: 0.034, tiltY: 0.23 });
  const blush = makeBlushPair({ x: 0.174, y: -0.046, z: 0.206, rx: 0.044, ry: 0.025, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'RabbitHeadMesh', parent: rig.head, translation: [0, 0.226, 0],
    mesh: b.addMesh('RabbitHead', [
      { mesh: mergeMeshes([headBase, earOutL, earOutR, padL, mirrorX(padL)]), material: mFur },
      { mesh: mergeMeshes([earInL, earInR]), material: mPink },
      { mesh: nose, material: mNose },
      { mesh: mouth, material: mMouth },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.362, rBelly: 0.210, rChest: 0.165, rNeck: 0.112 });
  const belly = makeBellyPatch({ rx: 0.128, ry: 0.140, rz: 0.058, y: 0.145, z: 0.170 });
  const ribbonCollar = transformMesh(makeTorus({ R: 0.152, r: 0.030, segU: 28, segV: 12 }), { pos: [0, 0.324, 0.005] });
  const bowL = transformMesh(makeSculptSphere({ rx: 0.058, ry: 0.036, rz: 0.022, segU: 16, segV: 10 }), { pos: [0.048, 0.308, 0.184], rot: [0, 0.2, 0.22] });
  const bowC = transformMesh(makeSculptSphere({ rx: 0.022, ry: 0.022, rz: 0.022, segU: 14, segV: 10 }), { pos: [0, 0.308, 0.194] });

  b.addNode({
    name: 'RabbitTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('RabbitTorso', [
      { mesh: torsoBase, material: mFur },
      { mesh: belly, material: mWhite },
      { mesh: mergeMeshes([ribbonCollar, bowL, mirrorX(bowL), bowC]), material: mRibbon },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Rabbit', mBody: mFur, mPaw: mPink, mFoot: mWhite, hipHeight: 0.255 });

  // Big round fluffy cottonball bunny tail!
  const cottonTail = transformMesh(makeSculptSphere({ rx: 0.095, ry: 0.092, rz: 0.090, segU: 22, segV: 16 }), { pos: [0, 0.01, -0.04] });
  b.addNode({ name: 'RabbitTailMesh', parent: rig.tail, mesh: b.addMesh('RabbitTail', [{ mesh: cottonTail, material: mWhite }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.20 });
  return { builder: b, meta: { id: 'rabbit', name: 'Rabbit', tier: 'free', height: 1.32, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 5. PIG ====================
function buildPig() {
  const b = new GlbBuilder('Avatar_Pig');
  const rig = createChibiRig(b, {
    hipsY: 0.252, torsoY: 0.0, headY: 0.350,
    armPosL: [0.205, 0.252, 0.012], armPosR: [-0.205, 0.252, 0.012],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.088, -0.195], accessoryY: 0.260,
  });

  // Warm rosy pastel peach-pink coat (never washed-out pale!)
  const headTex = b.addTexture(makeCoatTexture({ topHex: '#ffb5c9', botHex: '#f086a5', furAmp: 5 }), 'pig_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#25151a', irisLightHex: '#8a465c', fullIris: true }), 'pig_eye_tex');

  const mSkin = b.addMaterial({ name: 'PigSkin', baseColorTexture: headTex, roughness: 0.64 });
  const mSnout = b.addMaterial({ name: 'PigSnout', color: '#ff96b4', roughness: 0.50 });
  const mEarIn = b.addMaterial({ name: 'PigEarInner', color: '#ff96b2', roughness: 0.62 });
  const mNostril = b.addMaterial({ name: 'PigNostril', color: '#9c3252', roughness: 0.56 });
  const mHoof = b.addMaterial({ name: 'PigHoof', color: '#9c4e66', roughness: 0.44 });
  const mBlush = b.addMaterial({ name: 'PigBlush', color: '#ff6f94', roughness: 0.70 });
  const mEye = b.addMaterial({ name: 'PigEye', baseColorTexture: eyeTex, roughness: 0.07, metallic: 0.05 });
  const mOveralls = b.addMaterial({ name: 'PigDenim', color: '#467dd4', roughness: 0.76 });
  const mGold = b.addMaterial({ name: 'PigButtonGold', color: '#f8ca4d', metallic: 0.84, roughness: 0.24 });

  // Plump, round huggable piggy head (fuller crown, soft cheeks — NO pointy onion shape!)
  const headBase = makeChibiHead({ rx: 0.292, ry: 0.264, rz: 0.268, cheekPuff: 0.022, snoutBulge: 0.018 });

  // Cute large floppy folded-forward triangular piggy ears!
  const earL = transformMesh(makeSculptEar({
    width: 0.162, height: 0.178, depth: 0.066, tipRound: 0.38, scoop: 0.22, curveBack: -0.045,
  }), { pos: [0.194, 0.176, 0.016], rot: [0.24, 0.20, -0.56] });
  const earInL = transformMesh(makeSculptEar({
    width: 0.106, height: 0.122, depth: 0.032, tipRound: 0.36, scoop: 0.12, curveBack: -0.034,
  }), { pos: [0.192, 0.176, 0.036], rot: [0.26, 0.20, -0.56] });

  // Plump smooth oval piggy snout + neat dark vertical nostrils + sweet curved smile tucked underneath!
  const snout = transformMesh(makeSculptSphere({
    rx: 0.102, ry: 0.070, rz: 0.058, segU: 28, segV: 18,
    deform: ([x, y, z], _sx, _sy, sz) => [x, y, sz > 0.35 ? z * 0.78 : z],
  }), { pos: [0, -0.026, 0.254] });
  const nosL = transformMesh(makeSculptSphere({ rx: 0.018, ry: 0.028, rz: 0.014, segU: 14, segV: 10 }), {
    pos: [0.034, -0.024, 0.298],
  });
  const smile = makeTube({
    points: [[-0.048, -0.104, 0.268], [0, -0.120, 0.278], [0.048, -0.104, 0.268]],
    segL: 12, segR: 8, radiusFn: () => 0.0062,
  });

  const eyes = makeEyePair({ x: 0.114, y: 0.044, z: 0.238, rx: 0.054, ry: 0.058, rz: 0.034, tiltY: 0.24 });
  const blush = makeBlushPair({ x: 0.184, y: -0.034, z: 0.214, rx: 0.044, ry: 0.025, rz: 0.012, tiltY: 0.56 });

  b.addNode({
    name: 'PigHeadMesh', parent: rig.head, translation: [0, 0.232, 0],
    mesh: b.addMesh('PigHead', [
      { mesh: mergeMeshes([headBase, earL, mirrorX(earL)]), material: mSkin },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mEarIn },
      { mesh: snout, material: mSnout },
      { mesh: mergeMeshes([nosL, mirrorX(nosL), smile]), material: mNostril },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  // Plump piggy torso wearing crisp blue denim farmer overalls + shoulder straps + brass buttons!
  const torsoBase = makeChibiTorso({ height: 0.368, rBelly: 0.234, rChest: 0.182, rNeck: 0.120 });
  const denimPants = transformMesh(makeSculptSphere({
    rx: 0.244, ry: 0.150, rz: 0.230, segU: 30, segV: 18,
    deform: ([x, y, z], _sx, sy) => [x, sy > 0.32 ? Math.min(y, 0.055) : y, z],
  }), { pos: [0, 0.058, 0.004] });
  const bib = transformMesh(makeSculptSphere({ rx: 0.132, ry: 0.115, rz: 0.068, segU: 22, segV: 14 }), {
    pos: [0, 0.175, 0.186],
  });
  const strapL = makeTube({
    points: [
      [0.092, 0.242, 0.194],
      [0.114, 0.348, 0.112],
      [0.118, 0.354, -0.065],
      [0.116, 0.278, -0.178],
      [0.106, 0.135, -0.214],
    ],
    segL: 22, segR: 8, radiusFn: () => 0.021,
  });
  const btnL = transformMesh(makeSculptSphere({ rx: 0.022, ry: 0.022, rz: 0.014, segU: 14, segV: 10 }), {
    pos: [0.088, 0.238, 0.236],
  });

  b.addNode({
    name: 'PigTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('PigTorso', [
      { mesh: torsoBase, material: mSkin },
      { mesh: mergeMeshes([denimPants, bib, strapL, mirrorX(strapL)]), material: mOveralls },
      { mesh: mergeMeshes([btnL, mirrorX(btnL)]), material: mGold },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Pig', mBody: mSkin, mPaw: mHoof, mFoot: mHoof, hipHeight: 0.252 });

  // Iconic curly corkscrew piggy tail!
  const corkPts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const ang = t * Math.PI * 2.5;
    corkPts.push([Math.sin(ang) * 0.046 * (1 - 0.3 * t), 0.03 + Math.cos(ang) * 0.035 + t * 0.06, -0.02 - t * 0.13]);
  }
  const tailGeo = makeTube({ points: corkPts, segL: 24, segR: 10, radiusFn: (t) => 0.018 * (1 - 0.32 * t) });
  b.addNode({ name: 'PigTailMesh', parent: rig.tail, mesh: b.addMesh('PigTail', [{ mesh: tailGeo, material: mSnout }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.26 });
  return { builder: b, meta: { id: 'pig', name: 'Pig', tier: 'free', height: 1.15, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 6. MOUSE ====================
function buildMouse() {
  const b = new GlbBuilder('Avatar_Mouse');
  const rig = createChibiRig(b, {
    hipsY: 0.250, torsoY: 0.0, headY: 0.345,
    armPosL: [0.188, 0.248, 0.012], armPosR: [-0.188, 0.248, 0.012],
    legPosL: [0.095, 0.0, 0.0], legPosR: [-0.095, 0.0, 0.0],
    tailPos: [0, 0.065, -0.172], accessoryY: 0.255,
  });

  const headTex = b.addTexture(makeCoatTexture({ topHex: '#dde0ea', botHex: '#aeb4c6', furAmp: 6 }), 'mouse_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#2f1f2f', irisLightHex: '#875787', fullIris: true }), 'mouse_eye_tex');

  const mFur = b.addMaterial({ name: 'MouseFur', baseColorTexture: headTex, roughness: 0.74 });
  const mEarOut = b.addMaterial({ name: 'MouseEarOut', color: '#a8aebf', roughness: 0.74 });
  const mPink = b.addMaterial({ name: 'MousePink', color: '#ff9fbb', roughness: 0.64 });
  const mCream = b.addMaterial({ name: 'MouseCream', color: '#f3f4f8', roughness: 0.78 });
  const mNose = b.addMaterial({ name: 'MouseNose', color: '#ff7098', roughness: 0.30 });
  const mMouth = b.addMaterial({ name: 'MouseMouth', color: '#7a5a68', roughness: 0.55 });
  const mWhisker = b.addMaterial({ name: 'MouseWhisker', color: '#ffffff', roughness: 0.45 });
  const mBlush = b.addMaterial({ name: 'MouseBlush', color: '#ff8da8', roughness: 0.74 });
  const mEye = b.addMaterial({ name: 'MouseEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mCheese = b.addMaterial({ name: 'MouseScarf', color: '#f5be36', roughness: 0.76 });

  const headBase = makeChibiHead({ rx: 0.275, ry: 0.240, rz: 0.258, cheekPuff: 0.036, snoutBulge: 0.044 });

  // Huge iconic round saucer mouse ears!
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.152, ry: 0.152, rz: 0.048, segU: 26, segV: 18 }), {
    pos: [0.222, 0.202, -0.010], rot: [0.04, 0.16, -0.18],
  });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.105, ry: 0.105, rz: 0.026, segU: 20, segV: 14 }), {
    pos: [0.222, 0.200, 0.024], rot: [0.04, 0.16, -0.18],
  });

  // Cute tapered mouse muzzle + glossy pink button nose + crisp whiskers
  const snout = transformMesh(makeSculptSphere({
    rx: 0.086, ry: 0.062, rz: 0.082, segU: 22, segV: 14,
    deform: ([x, y, z], _sx, _sy, sz) => [x * (1 - Math.max(0, sz) * 0.45), y * (1 - Math.max(0, sz) * 0.32), z],
  }), { pos: [0, -0.054, 0.238] });
  const nose = transformMesh(makeSculptSphere({ rx: 0.030, ry: 0.024, rz: 0.024, segU: 18, segV: 12 }), { pos: [0, -0.044, 0.318] });
  const mouth = makeCuteMouth({ y: -0.080, z: 0.298, width: 0.044, drop: 0.014, r: 0.0055 });
  const eyes = makeEyePair({ x: 0.104, y: 0.018, z: 0.228, rx: 0.052, ry: 0.056, rz: 0.034, tiltY: 0.24 });
  const blush = makeBlushPair({ x: 0.172, y: -0.046, z: 0.202, rx: 0.040, ry: 0.023, rz: 0.012, tiltY: 0.56 });
  const w1L = makeTube({ points: [[0.135, -0.042, 0.226], [0.225, -0.034, 0.220], [0.315, -0.022, 0.202]], segL: 8, segR: 6, radiusFn: (t) => 0.0048 * (1 - 0.6 * t) });
  const w2L = makeTube({ points: [[0.135, -0.064, 0.224], [0.225, -0.070, 0.216], [0.310, -0.080, 0.198]], segL: 8, segR: 6, radiusFn: (t) => 0.0048 * (1 - 0.6 * t) });

  b.addNode({
    name: 'MouseHeadMesh', parent: rig.head, translation: [0, 0.222, 0],
    mesh: b.addMesh('MouseHead', [
      { mesh: headBase, material: mFur },
      { mesh: mergeMeshes([earOutL, mirrorX(earOutL)]), material: mEarOut },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mPink },
      { mesh: snout, material: mCream },
      { mesh: nose, material: mNose },
      { mesh: mouth, material: mMouth },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
      { mesh: mergeMeshes([w1L, w2L, mirrorX(w1L), mirrorX(w2L)]), material: mWhisker },
    ]),
  });

  const torsoBase = makeChibiTorso({ height: 0.355, rBelly: 0.206, rChest: 0.162, rNeck: 0.110 });
  const belly = makeBellyPatch({ rx: 0.125, ry: 0.138, rz: 0.058, y: 0.142, z: 0.166 });
  const scarf = makeScarf({ y: 0.318, R: 0.150, r: 0.038, tailSide: 0.072 });
  b.addNode({
    name: 'MouseTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('MouseTorso', [
      { mesh: torsoBase, material: mFur },
      { mesh: belly, material: mCream },
      { mesh: scarf, material: mCheese },
    ]),
  });

  addStandardLimbs(b, rig, { prefix: 'Mouse', mBody: mFur, mPaw: mPink, mFoot: mPink, hipHeight: 0.250 });

  // Long slender playful pink mouse tail
  const tailGeo = makeTube({
    points: [[0, 0, 0], [0.02, 0.01, -0.14], [0.11, 0.05, -0.26], [0.16, 0.16, -0.30], [0.12, 0.24, -0.24]],
    segL: 24, segR: 10, radiusFn: (t) => 0.019 * (1 - 0.58 * t),
  });
  b.addNode({ name: 'MouseTailMesh', parent: rig.tail, mesh: b.addMesh('MouseTail', [{ mesh: tailGeo, material: mPink }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.32 });
  return { builder: b, meta: { id: 'mouse', name: 'Mouse', tier: 'free', height: 1.18, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

module.exports = { buildDog, buildBear, buildPanda, buildRabbit, buildPig, buildMouse, addStandardLimbs };
