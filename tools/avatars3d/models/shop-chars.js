// Sculpted 3D chibi Shop/Premium avatars (Alien, Ghost, Wizard, Ninja)
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeSuperEllipsoid, makeLathe, makeTube, makeTorus, makeBlade, makeGem, makeCapsule,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { makeCoatTexture, makeEyeTexture, mixRgb, paintTexture } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
const {
  makeChibiHead, makeChibiTorso, makeChibiArm, makeChibiLeg, makeEyePair, makeBlushPair,
} = require('../parts');
const { addStandardLimbs } = require('./animals-pets');

// ==================== 19. ALIEN ====================
function buildAlien() {
  const b = new GlbBuilder('Avatar_Alien');
  const rig = createChibiRig(b, {
    hipsY: 0.258, torsoY: 0.0, headY: 0.358,
    armPosL: [0.194, 0.256, 0.012], armPosR: [-0.194, 0.256, 0.012],
    legPosL: [0.098, 0.0, 0.0], legPosR: [-0.098, 0.0, 0.0],
    accessoryY: 0.275,
  });

  // Bright, luminous mint-lime skin gradient (fresh & cheerful, zero muddy dark chin!)
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#d0ffaa', botHex: '#6dd97b', furAmp: 4,
    markings: (col, u, v) => {
      // Soft glowing lighter forehead highlight
      const d = Math.hypot((u - 0.5) / 0.14, (v - 0.28) / 0.10);
      return mixRgb(col, hexToRgb255('#ebffd6'), (1 - smoothstep(0.3, 1.0, d)) * 0.45);
    },
  }), 'alien_head_tex');

  // Crisp pearl-white & cosmic-violet retro-futuristic space suit body texture!
  const suitTex = b.addTexture(paintTexture(128, 128, (u, v) => {
    const white = hexToRgb255('#eef3ff');
    const violet = hexToRgb255('#5d42c4');
    const navy = hexToRgb255('#342478');
    // Upper yoke & lower shorts in vibrant cosmic violet, crisp pearl-white mid-suit!
    let col = white;
    const topBand = 1 - smoothstep(0.24, 0.29, v);
    const botBand = smoothstep(0.68, 0.73, v);
    col = mixRgb(col, violet, Math.max(topBand, botBand));
    // Crisp side racing stripes
    const sideL = Math.abs(u - 0.25) < 0.035;
    const sideR = Math.abs(u - 0.75) < 0.035;
    if ((sideL || sideR) && v > 0.28 && v < 0.70) col = mixRgb(col, navy, 0.75);
    return [col[0], col[1], col[2], 255];
  }), 'alien_suit_tex');

  // Glossy cosmic galaxy almond eye texture with bright starlight cyan-violet glint!
  const eyeTex = b.addTexture(makeEyeTexture({
    irisHex: '#130a30', irisLightHex: '#7e66ff', pupilHex: '#04020e', fullIris: true,
  }), 'alien_eye_tex');

  const mSkin = b.addMaterial({ name: 'AlienSkin', baseColorTexture: headTex, roughness: 0.42 });
  const mSkinSolid = b.addMaterial({ name: 'AlienSkinSolid', color: '#8ee684', roughness: 0.44 });
  const mStem = b.addMaterial({ name: 'AlienStem', color: '#4cb866', roughness: 0.44 });
  const mOrbGlow = b.addMaterial({ name: 'AlienBeaconGlow', color: '#6effe8', emissive: '#2df5d4', emissiveIntensity: 0.92, roughness: 0.14 });
  const mLimeGlow = b.addMaterial({ name: 'AlienLimeGlow', color: '#d8ff4a', emissive: '#b8f500', emissiveIntensity: 0.92, roughness: 0.14 });
  const mEye = b.addMaterial({ name: 'AlienEye', baseColorTexture: eyeTex, roughness: 0.04, metallic: 0.12 });
  const mBlush = b.addMaterial({ name: 'AlienBlush', color: '#ff82ba', roughness: 0.68 });
  const mMouth = b.addMaterial({ name: 'AlienMouth', color: '#267844', roughness: 0.48 });
  const mSuit = b.addMaterial({ name: 'AlienSpaceSuit', baseColorTexture: suitTex, roughness: 0.44, metallic: 0.14 });
  const mSuitViolet = b.addMaterial({ name: 'AlienSuitViolet', color: '#5d42c4', roughness: 0.46, metallic: 0.16 });
  const mSuitWhite = b.addMaterial({ name: 'AlienSuitWhite', color: '#edf2ff', roughness: 0.40, metallic: 0.12 });
  const mSilver = b.addMaterial({ name: 'AlienSilverTrim', color: '#dce4f5', metallic: 0.78, roughness: 0.22 });

  // Adorable rounded chibi alien head (plush wide crown + gentle cute chin, NO harsh lightbulb pinch!)
  const headBase = makeSculptSphere({
    rx: 0.288, ry: 0.258, rz: 0.262, segU: 40, segV: 28,
    deform: ([x, y, z], _sx, sy) => {
      if (sy < 0) {
        const taper = (-sy) * 0.18;
        x *= 1 - taper;
        z *= 1 - taper * 0.35;
      } else {
        x *= 1 + sy * 0.04;
      }
      return [x, y, z];
    },
  });

  // Cute twin curved antennae with metallic base sockets + glowing lime orbs + tiny halo rings!
  const antBaseL = transformMesh(makeTorus({ R: 0.026, r: 0.011, segU: 14, segV: 8 }), {
    pos: [0.112, 0.232, 0.004], rot: [0.05, 0, -0.34],
  });
  const antL = makeTube({
    points: [[0.112, 0.226, 0.004], [0.162, 0.320, 0.012], [0.224, 0.392, 0.022]],
    segL: 14, segR: 10, radiusFn: (t) => 0.020 * (1 - 0.18 * t),
  });
  const orbL = transformMesh(makeSculptSphere({ rx: 0.050, ry: 0.050, rz: 0.050, segU: 20, segV: 14 }), {
    pos: [0.232, 0.404, 0.024],
  });
  const orbRingL = transformMesh(makeTorus({ R: 0.064, r: 0.0085, segU: 18, segV: 8 }), {
    pos: [0.232, 0.404, 0.024], rot: [0.55, 0.15, -0.45],
  });

  // Cute tiny side ear-nubs (subtle rounded sci-fi ear fins)
  const earNubL = transformMesh(makeSculptSphere({ rx: 0.036, ry: 0.058, rz: 0.034, segU: 16, segV: 12 }), {
    pos: [0.278, -0.005, -0.008], rot: [0, 0.12, -0.18],
  });

  // Iconic big glossy angled almond cosmic eyes + cute tiny smile + rosy cheeks!
  const eyeL = transformMesh(makeSculptSphere({ rx: 0.092, ry: 0.068, rz: 0.042, segU: 26, segV: 18 }), {
    pos: [0.116, 0.012, 0.226], rot: [0.04, 0.30, 0.26],
  });
  const smile = makeTube({
    points: [[-0.046, -0.100, 0.234], [0, -0.116, 0.244], [0.046, -0.100, 0.234]],
    segL: 12, segR: 8, radiusFn: () => 0.0065,
  });
  const blush = makeBlushPair({ x: 0.168, y: -0.072, z: 0.196, rx: 0.038, ry: 0.022, rz: 0.012, tiltY: 0.54 });

  b.addNode({
    name: 'AlienHeadMesh', parent: rig.head, translation: [0, 0.234, 0],
    mesh: b.addMesh('AlienHead', [
      { mesh: headBase, material: mSkin },
      { mesh: mergeMeshes([earNubL, mirrorX(earNubL)]), material: mSkinSolid },
      { mesh: mergeMeshes([antL, mirrorX(antL)]), material: mStem },
      { mesh: mergeMeshes([antBaseL, mirrorX(antBaseL), orbRingL, mirrorX(orbRingL)]), material: mSilver },
      { mesh: mergeMeshes([orbL, mirrorX(orbL)]), material: mLimeGlow },
      { mesh: smile, material: mMouth },
      { mesh: mergeMeshes([eyeL, mirrorX(eyeL)]), material: mEye },
      { mesh: blush, material: mBlush },
    ]),
  });

  // Detailed retro-futuristic Astro-Suit torso + collar + chest reactor + twin-thruster Jetpack!
  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.208, rChest: 0.170, rNeck: 0.114 });
  const collarRing = transformMesh(makeTorus({ R: 0.156, r: 0.026, segU: 28, segV: 12 }), { pos: [0, 0.328, 0.005] });
  const belt = transformMesh(makeTorus({ R: 0.206, r: 0.022, segU: 28, segV: 10 }), { pos: [0, 0.095, 0] });
  const beltBuckle = transformMesh(makeSuperEllipsoid({ rx: 0.044, ry: 0.034, rz: 0.024, p: 0.55, segU: 16, segV: 12 }), {
    pos: [0, 0.095, 0.206],
  });
  const chestPlate = transformMesh(makeSuperEllipsoid({ rx: 0.092, ry: 0.068, rz: 0.034, p: 0.55, segU: 20, segV: 14 }), {
    pos: [0, 0.215, 0.180], rot: [-0.14, 0, 0],
  });
  const chestCore = transformMesh(makeGem({ rx: 0.038, ry: 0.038, rz: 0.022, sides: 6 }), {
    pos: [0, 0.215, 0.212], rot: [-0.14, 0, 0],
  });
  const chestRim = transformMesh(makeTorus({ R: 0.044, r: 0.009, segU: 18, segV: 8 }), {
    pos: [0, 0.215, 0.212], rot: [Math.PI * 0.5 - 0.14, 0, 0],
  });
  const chestLedL = transformMesh(makeSculptSphere({ rx: 0.012, ry: 0.012, rz: 0.010, segU: 10, segV: 8 }), {
    pos: [0.066, 0.220, 0.208],
  });

  // Sleek Sci-Fi Twin-Thruster Jetpack on the back!
  const packBody = transformMesh(makeSuperEllipsoid({ rx: 0.118, ry: 0.112, rz: 0.062, p: 0.50, segU: 20, segV: 14 }), {
    pos: [0, 0.195, -0.188],
  });
  const tankL = transformMesh(makeCapsule({ rTop: 0.048, rBot: 0.044, length: 0.195, segU: 18, segV: 10 }), {
    pos: [0.092, 0.110, -0.220],
  });
  const nozzleL = transformMesh(makeTorus({ R: 0.036, r: 0.012, segU: 16, segV: 8 }), {
    pos: [0.092, 0.088, -0.220],
  });
  const flameL = transformMesh(makeSculptSphere({
    rx: 0.034, ry: 0.056, rz: 0.034, segU: 14, segV: 10,
    deform: ([x, y, z], _sx, sy) => [x * (1 - Math.max(0, -sy) * 0.72), y, z * (1 - Math.max(0, -sy) * 0.72)],
  }), { pos: [0.092, 0.048, -0.220] });
  const packCore = transformMesh(makeSculptSphere({ rx: 0.030, ry: 0.030, rz: 0.018, segU: 14, segV: 10 }), {
    pos: [0, 0.215, -0.244],
  });

  b.addNode({
    name: 'AlienTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('AlienTorso', [
      { mesh: torsoBase, material: mSuit },
      { mesh: mergeMeshes([chestPlate, packBody]), material: mSuitViolet },
      { mesh: mergeMeshes([collarRing, belt, beltBuckle, chestRim, tankL, mirrorX(tankL), nozzleL, mirrorX(nozzleL)]), material: mSilver },
      { mesh: mergeMeshes([chestCore, flameL, mirrorX(flameL), packCore]), material: mOrbGlow },
      { mesh: mergeMeshes([chestLedL, mirrorX(chestLedL)]), material: mLimeGlow },
    ]),
  });

  // Crisp pearl-white space suit arms with silver wrist cuffs & mint-green alien hands!
  for (const side of [1, -1]) {
    const { arm, paw } = makeChibiArm({ len: 0.222, rTop: 0.064, rBot: 0.054, pawColor: true, side, splay: 0.28 });
    const cuff = transformMesh(makeTorus({ R: 0.056, r: 0.013, segU: 18, segV: 8 }), {
      pos: [side * 0.042, -0.158, 0.008], rot: [0.06, 0, side * 0.28],
    });
    const parent = side > 0 ? rig.armL : rig.armR;
    const tag = side > 0 ? 'AlienArmL' : 'AlienArmR';
    b.addNode({
      name: `${tag}Mesh`, parent,
      mesh: b.addMesh(tag, [
        { mesh: arm, material: mSuitWhite },
        { mesh: cuff, material: mSilver },
        { mesh: paw, material: mSkinSolid },
      ]),
    });
  }

  // Cosmic-violet space legs + sleek silver astro-boots with glowing cyan sole trim!
  const { leg, foot } = makeChibiLeg({ hipHeight: 0.258, rThigh: 0.086, rAnkle: 0.068, footLen: 0.124, footW: 0.084, footH: 0.056 });
  const bootCuff = transformMesh(makeTorus({ R: 0.072, r: 0.014, segU: 18, segV: 8 }), { pos: [0, -0.188, 0] });
  const soleGlow = transformMesh(makeTorus({ R: 0.078, r: 0.010, segU: 20, segV: 8 }), {
    pos: [0, -0.244, 0.032], scale: [1.0, 0.75, 1.38],
  });
  const legMesh = b.addMesh('AlienLeg', [
    { mesh: leg, material: mSuitViolet },
    { mesh: mergeMeshes([foot, bootCuff]), material: mSilver },
    { mesh: soleGlow, material: mOrbGlow },
  ]);
  b.addNode({ name: 'AlienLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'AlienLegRMesh', parent: rig.legR, mesh: legMesh });

  addStandardAnimations(b, rig, { hasTail: false, hasWings: false });
  return { builder: b, meta: { id: 'alien', name: 'Alien', tier: 'shop', height: 1.28, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 20. GHOST ====================
function buildGhost() {
  const b = new GlbBuilder('Avatar_Ghost');
  const rig = createChibiRig(b, {
    hipsY: 0.34, torsoY: 0.0, headY: 0.33,
    armPosL: [0.235, 0.22, 0.02], armPosR: [-0.235, 0.22, 0.02],
    legPosL: [0.09, 0.0, 0.0], legPosR: [-0.09, 0.0, 0.0],
    accessoryY: 0.27, hover: true,
  });

  const bodyTex = b.addTexture(makeCoatTexture({ topHex: '#ffffff', botHex: '#bfcfff', furAmp: 4 }), 'ghost_body_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#151b38', irisLightHex: '#4f64b5', fullIris: true }), 'ghost_eye_tex');

  const mGhost = b.addMaterial({
    name: 'GhostEctoplasm', baseColorTexture: bodyTex,
    emissive: '#8faaff', emissiveIntensity: 0.22, roughness: 0.38,
  });
  const mEye = b.addMaterial({ name: 'GhostEye', baseColorTexture: eyeTex, roughness: 0.06, metallic: 0.05 });
  const mMouth = b.addMaterial({ name: 'GhostMouth', color: '#1b2140', roughness: 0.45 });
  const mPink = b.addMaterial({ name: 'GhostBlush', color: '#ff8fb4', roughness: 0.65 });
  const mStar = b.addMaterial({ name: 'GhostStar', color: '#ffe570', emissive: '#ffcf24', emissiveIntensity: 0.85, roughness: 0.20 });

  // Seamless classic cute chibi ghost dome-and-wavy-sheet body (true hemispherical crown!)
  const sheetProf = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const y = -0.26 + t * 0.54; // -0.26 -> +0.28
    const r = 0.295 - t * 0.042;
    sheetProf.push([r, y]);
  }
  for (let i = 1; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 0.5;
    sheetProf.push([Math.max(0.004, 0.253 * Math.cos(a)), 0.28 + 0.253 * Math.sin(a)]);
  }
  const ghostBody = makeLathe({
    profile: sheetProf,
    segU: 40,
    ringFn: (theta, t, r, y) => {
      const hem = Math.max(0, 1 - t * 2.8);
      const wave = 1 + hem * 0.16 * Math.sin(theta * 7);
      const yWave = hem * 0.055 * Math.cos(theta * 7);
      return [r * wave * Math.sin(theta), y + yWave, r * wave * 0.94 * Math.cos(theta)];
    },
  });

  // Floating cute facial features anchored to Head node (aligned with front of ghost dome!)
  const eyeL = transformMesh(makeSculptSphere({ rx: 0.048, ry: 0.062, rz: 0.028, segU: 20, segV: 14 }), {
    pos: [0.095, 0.018, 0.242], rot: [0, 0.22, 0],
  });
  const mouthOuter = transformMesh(makeSculptSphere({ rx: 0.036, ry: 0.046, rz: 0.020, segU: 16, segV: 12 }), {
    pos: [0, -0.078, 0.252],
  });
  const tongue = transformMesh(makeSculptSphere({ rx: 0.022, ry: 0.016, rz: 0.014, segU: 12, segV: 8 }), {
    pos: [0, -0.098, 0.264],
  });
  const blush = makeBlushPair({ x: 0.158, y: -0.048, z: 0.220, rx: 0.042, ry: 0.024, rz: 0.012, tiltY: 0.52 });

  // Floating tiny golden sparkle stars orbiting the ghost!
  const star1 = transformMesh(makeGem({ rx: 0.036, ry: 0.052, rz: 0.036, sides: 4 }), { pos: [0.32, 0.24, 0.06], rot: [0.2, 0.4, 0.3] });
  const star2 = transformMesh(makeGem({ rx: 0.026, ry: 0.038, rz: 0.026, sides: 4 }), { pos: [-0.30, 0.14, 0.10], rot: [-0.2, 0.3, -0.2] });

  b.addNode({ name: 'GhostTorsoMesh', parent: rig.torso, mesh: b.addMesh('GhostBody', [{ mesh: ghostBody, material: mGhost }]) });
  b.addNode({
    name: 'GhostFaceMesh', parent: rig.head, translation: [0, 0.02, 0],
    mesh: b.addMesh('GhostFace', [
      { mesh: mergeMeshes([eyeL, mirrorX(eyeL)]), material: mEye },
      { mesh: mouthOuter, material: mMouth },
      { mesh: mergeMeshes([tongue, blush]), material: mPink },
      { mesh: mergeMeshes([star1, star2]), material: mStar },
    ]),
  });

  // Cute stubby floating ghost arms!
  const armL = makeChibiArm({ len: 0.19, rTop: 0.058, rBot: 0.048, side: 1, splay: 0.52 });
  const armR = makeChibiArm({ len: 0.19, rTop: 0.058, rBot: 0.048, side: -1, splay: 0.52 });
  b.addNode({ name: 'GhostArmLMesh', parent: rig.armL, mesh: b.addMesh('GhostArmL', [{ mesh: armL.arm, material: mGhost }]) });
  b.addNode({ name: 'GhostArmRMesh', parent: rig.armR, mesh: b.addMesh('GhostArmR', [{ mesh: armR.arm, material: mGhost }]) });

  addStandardAnimations(b, rig, { hasTail: false, hasWings: false, hover: true });
  return { builder: b, meta: { id: 'ghost', name: 'Ghost', tier: 'shop', height: 1.15, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 21. WIZARD ====================
function buildWizard() {
  const b = new GlbBuilder('Avatar_Wizard');
  const rig = createChibiRig(b, {
    hipsY: 0.258, torsoY: 0.0, headY: 0.358,
    armPosL: [0.210, 0.255, 0.01], armPosR: [-0.210, 0.255, 0.01],
    legPosL: [0.098, 0.0, 0.0], legPosR: [-0.098, 0.0, 0.0],
    accessoryY: 0.45,
    handSocketOffset: [0.068, -0.215, 0.045],
  });

  // Starry arcane indigo cloth texture for wizard hat & robe!
  const starClothTex = b.addTexture(paintTexture(256, 256, (u, v) => {
    let col = mixRgb(hexToRgb255('#6b48eb'), hexToRgb255('#2a157d'), smoothstep(0.08, 0.92, v));
    // Painted twinkling golden stars across hat/robe!
    const gx = (u * 8) % 1 - 0.5, gy = (v * 6) % 1 - 0.5;
    const star = Math.exp(-Math.hypot(gx * 5.2, gy * 1.6) * 5) + Math.exp(-Math.hypot(gx * 1.6, gy * 5.2) * 5);
    col = mixRgb(col, hexToRgb255('#ffe26a'), smoothstep(0.45, 0.85, star) * 0.85);
    return [col[0], col[1], col[2], 255];
  }), 'wizard_cloth_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#20183a', irisLightHex: '#6e5cd4', fullIris: true }), 'wizard_eye_tex');

  const mCloth = b.addMaterial({ name: 'WizardRobe', baseColorTexture: starClothTex, roughness: 0.72 });
  const mHatBrim = b.addMaterial({ name: 'WizardBrim', color: '#2b157e', roughness: 0.72 });
  const mSkin = b.addMaterial({ name: 'WizardSkin', color: '#f8d2b2', roughness: 0.68 });
  const mBeard = b.addMaterial({ name: 'WizardBeard', color: '#f4f6fc', roughness: 0.82 });
  const mGold = b.addMaterial({ name: 'WizardGold', color: '#f5c442', metallic: 0.86, roughness: 0.22 });
  const mWood = b.addMaterial({ name: 'WizardStaffWood', color: '#6b3f1e', roughness: 0.68 });
  const mOrb = b.addMaterial({ name: 'WizardOrbGlow', color: '#38e8ff', emissive: '#00c8ff', emissiveIntensity: 0.95, roughness: 0.10 });
  const mNose = b.addMaterial({ name: 'WizardNose', color: '#e59d76', roughness: 0.62 });
  const mBlush = b.addMaterial({ name: 'WizardBlush', color: '#ff8a8a', roughness: 0.72 });
  const mEye = b.addMaterial({ name: 'WizardEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });

  // Warm cozy wizard face + sculpted fluffy snowy-white beard, moustache & bushy brows!
  const headBase = makeChibiHead({ rx: 0.242, ry: 0.228, rz: 0.236, cheekPuff: 0.025, snoutBulge: 0.014 });
  const beardMain = transformMesh(makeSculptSphere({
    rx: 0.210, ry: 0.225, rz: 0.145, segU: 26, segV: 18,
    deform: ([x, y, z], _sx, sy) => {
      const bot = Math.max(0, -sy);
      return [x * (1 - bot * 0.52), y - bot * 0.04, z * (1 - bot * 0.35)];
    },
  }), { pos: [0, -0.135, 0.138] });
  const stacheL = transformMesh(makeSculptSphere({ rx: 0.088, ry: 0.036, rz: 0.036, segU: 16, segV: 12 }), {
    pos: [0.068, -0.058, 0.246], rot: [0, 0.28, -0.20],
  });
  const browL = transformMesh(makeSculptSphere({ rx: 0.058, ry: 0.020, rz: 0.024, segU: 14, segV: 10 }), {
    pos: [0.088, 0.072, 0.228], rot: [0, 0.22, 0.14],
  });
  const nose = transformMesh(makeSculptSphere({ rx: 0.034, ry: 0.028, rz: 0.032, segU: 16, segV: 12 }), { pos: [0, -0.020, 0.252] });
  const eyes = makeEyePair({ x: 0.088, y: 0.022, z: 0.214, rx: 0.044, ry: 0.048, rz: 0.030, tiltY: 0.20 });
  const blush = makeBlushPair({ x: 0.148, y: -0.032, z: 0.195, rx: 0.032, ry: 0.020, rz: 0.012, tiltY: 0.50 });

  // Tall crooked pointed starry wizard hat with wide brim & gleaming gold band!
  const brim = transformMesh(makeSculptSphere({
    rx: 0.385, ry: 0.048, rz: 0.375, segU: 32, segV: 12,
    deform: ([x, y, z], sx, _sy, sz) => [x, y + Math.sin(Math.atan2(sx, sz) * 2) * 0.016, z],
  }), { pos: [0, 0.135, 0.0] });
  const hatCone = makeTube({
    points: [[0, 0.14, 0], [0.01, 0.32, -0.02], [0.06, 0.49, -0.08], [0.15, 0.56, -0.14]],
    segL: 20, segR: 22, radiusFn: (t) => 0.245 * Math.pow(1 - t * 0.94, 0.85),
  });
  const hatBand = transformMesh(makeTorus({ R: 0.232, r: 0.024, segU: 28, segV: 10 }), { pos: [0, 0.172, 0] });
  const hatStar = transformMesh(makeGem({ rx: 0.038, ry: 0.048, rz: 0.022, sides: 5 }), { pos: [0, 0.285, 0.188] });

  b.addNode({
    name: 'WizardHeadMesh', parent: rig.head, translation: [0, 0.225, 0],
    mesh: b.addMesh('WizardHead', [
      { mesh: headBase, material: mSkin },
      { mesh: mergeMeshes([beardMain, stacheL, mirrorX(stacheL), browL, mirrorX(browL)]), material: mBeard },
      { mesh: nose, material: mNose },
      { mesh: eyes, material: mEye },
      { mesh: blush, material: mBlush },
      { mesh: brim, material: mHatBrim },
      { mesh: hatCone, material: mCloth },
      { mesh: mergeMeshes([hatBand, hatStar]), material: mGold },
    ]),
  });

  // Flowing flared starry wizard robe with gold sash & hem!
  const robeProf = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const y = -0.14 + t * 0.51;
    const r = t < 0.7 ? 0.265 - t * 0.12 : 0.181 - (t - 0.7) * 0.22;
    robeProf.push([Math.max(0.06, r), y]);
  }
  const robe = makeLathe({ profile: robeProf, segU: 32 });
  const sash = transformMesh(makeTorus({ R: 0.210, r: 0.025, segU: 28, segV: 10 }), { pos: [0, 0.145, 0] });
  const hemGold = transformMesh(makeTorus({ R: 0.260, r: 0.018, segU: 32, segV: 8 }), { pos: [0, -0.132, 0] });
  b.addNode({
    name: 'WizardTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('WizardTorso', [{ mesh: robe, material: mCloth }, { mesh: mergeMeshes([sash, hemGold]), material: mGold }]),
  });

  addStandardLimbs(b, rig, { prefix: 'Wizard', mBody: mCloth, mPaw: mSkin, mFoot: mHatBrim, hipHeight: 0.258 });

  // Ornate Magic Wizard Staff with golden crescent cradle & glowing cyan orb in HandSocket_R!
  const staff = transformMesh(makeCapsule({ rTop: 0.019, rBot: 0.017, length: 0.80, segU: 14, segV: 10 }), { pos: [0, -0.32, 0] });
  const cradle = transformMesh(makeTorus({ R: 0.072, r: 0.016, segU: 20, segV: 10, arc: Math.PI * 1.45 }), {
    pos: [0, 0.51, 0], rot: [Math.PI * 0.5, 0, Math.PI * 0.25],
  });
  const orb = transformMesh(makeSculptSphere({ rx: 0.056, ry: 0.056, rz: 0.056, segU: 20, segV: 14 }), { pos: [0, 0.52, 0] });
  const staffMesh = b.addMesh('WizardMagicStaff', [
    { mesh: staff, material: mWood },
    { mesh: cradle, material: mGold },
    { mesh: orb, material: mOrb },
  ]);
  b.addNode({ name: 'WizardStaff', parent: rig.handSocketR, translation: [-0.01, 0, 0.02], mesh: staffMesh });

  addStandardAnimations(b, rig, { hasTail: false, hasWings: false });
  return { builder: b, meta: { id: 'wizard', name: 'Wizard', tier: 'shop', height: 1.42, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 22. NINJA ====================
function buildNinja() {
  const b = new GlbBuilder('Avatar_Ninja');
  const rig = createChibiRig(b, {
    hipsY: 0.260, torsoY: 0.0, headY: 0.355,
    armPosL: [0.198, 0.255, 0.01], armPosR: [-0.198, 0.255, 0.01],
    legPosL: [0.098, 0.0, 0.0], legPosR: [-0.098, 0.0, 0.0],
    accessoryY: 0.265,
  });

  const skinCol = hexToRgb255('#f2c9a2');
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#3c4566', botHex: '#151b30', furAmp: 5,
    markings: (col, u, v) => {
      // Crisp warm-skin eye window across front face (u ~ 0.36..0.64, v ~ 0.42..0.58)
      const inU = smoothstep(0.35, 0.38, u) * (1 - smoothstep(0.62, 0.65, u));
      const inV = smoothstep(0.41, 0.44, v) * (1 - smoothstep(0.57, 0.60, v));
      return mixRgb(col, skinCol, inU * inV * 0.98);
    },
  }), 'ninja_head_tex');
  const eyeTex = b.addTexture(makeEyeTexture({ irisHex: '#1b1f2e', irisLightHex: '#50608a', fullIris: true }), 'ninja_eye_tex');

  const mHead = b.addMaterial({ name: 'NinjaMask', baseColorTexture: headTex, roughness: 0.72 });
  const mSuit = b.addMaterial({ name: 'NinjaSuit', color: '#222840', roughness: 0.74 });
  const mRed = b.addMaterial({ name: 'NinjaCrimson', color: '#e02c3c', roughness: 0.68 });
  const mSteel = b.addMaterial({ name: 'NinjaSteel', color: '#dbe3f0', metallic: 0.85, roughness: 0.22 });
  const mBrow = b.addMaterial({ name: 'NinjaBrow', color: '#161a26', roughness: 0.60 });
  const mEye = b.addMaterial({ name: 'NinjaEye', baseColorTexture: eyeTex, roughness: 0.06, metallic: 0.05 });

  const headBase = makeChibiHead({ rx: 0.280, ry: 0.256, rz: 0.262, cheekPuff: 0.024, snoutBulge: 0.012 });

  // Iconic crimson ninja headband wrapping head + brushed steel forehead plate + twin trailing scarf ribbons!
  const headband = transformMesh(makeTorus({ R: 0.266, r: 0.032, segU: 34, segV: 12 }), { pos: [0, 0.095, 0.0], rot: [0.06, 0, 0] });
  const plate = transformMesh(makeSuperEllipsoid({ rx: 0.088, ry: 0.042, rz: 0.022, n1: 0.35, n2: 0.35, segU: 20, segV: 12 }), {
    pos: [0, 0.105, 0.278],
  });
  const rib1 = transformMesh(makeBlade({ length: 0.34, width: 0.072, thickness: 0.018, bendZ: -0.06, curl: 0.04 }), {
    pos: [0.05, 0.095, -0.265], rot: [-1.35, 0.28, -0.25],
  });
  const rib2 = transformMesh(makeBlade({ length: 0.28, width: 0.064, thickness: 0.016, bendZ: -0.04, curl: -0.03 }), {
    pos: [-0.04, 0.085, -0.265], rot: [-1.58, -0.32, 0.22],
  });

  // Fierce focused ninja brows & eyes!
  const browL = makeTube({ points: [[0.032, 0.032, 0.264], [0.118, 0.056, 0.242]], segL: 8, segR: 8, radiusFn: () => 0.013 });
  const eyes = makeEyePair({ x: 0.088, y: 0.002, z: 0.242, rx: 0.044, ry: 0.046, rz: 0.028, tiltY: 0.20 });

  b.addNode({
    name: 'NinjaHeadMesh', parent: rig.head, translation: [0, 0.230, 0],
    mesh: b.addMesh('NinjaHead', [
      { mesh: headBase, material: mHead },
      { mesh: mergeMeshes([headband, rib1, rib2]), material: mRed },
      { mesh: plate, material: mSteel },
      { mesh: mergeMeshes([browL, mirrorX(browL)]), material: mBrow },
      { mesh: eyes, material: mEye },
    ]),
  });

  // Sleek shinobi vest + crimson waist sash & cross-strap!
  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.206, rChest: 0.172, rNeck: 0.114 });
  const sash = transformMesh(makeTorus({ R: 0.202, r: 0.028, segU: 28, segV: 10 }), { pos: [0, 0.085, 0] });
  const strap = makeTube({
    points: [[-0.14, 0.33, 0.11], [-0.04, 0.21, 0.195], [0.12, 0.085, 0.175]],
    segL: 14, segR: 8, radiusFn: () => 0.018,
  });
  b.addNode({
    name: 'NinjaTorsoMesh', parent: rig.torso,
    mesh: b.addMesh('NinjaTorso', [{ mesh: torsoBase, material: mSuit }, { mesh: mergeMeshes([sash, strap]), material: mRed }]),
  });

  addStandardLimbs(b, rig, { prefix: 'Ninja', mBody: mSuit, mPaw: mRed, mFoot: mBrow, hipHeight: 0.260 });

  // Gleaming Shinobi Katana strapped diagonally across BackSocket!
  const scabbard = transformMesh(makeCapsule({ rTop: 0.022, rBot: 0.018, length: 0.62, segU: 12, segV: 8 }), {
    pos: [0.06, -0.18, -0.02], rot: [0, 0, -0.58],
  });
  const tsuba = transformMesh(makeSculptSphere({ rx: 0.046, ry: 0.012, rz: 0.046, segU: 16, segV: 8 }), {
    pos: [-0.215, 0.295, -0.02], rot: [0, 0, -0.58],
  });
  const hilt = transformMesh(makeCapsule({ rTop: 0.018, rBot: 0.018, length: 0.18, segU: 12, segV: 8 }), {
    pos: [-0.265, 0.345, -0.02], rot: [0, 0, -0.58],
  });
  b.addNode({
    name: 'NinjaBackKatana', parent: rig.backSocket, translation: [0, 0.02, -0.03],
    mesh: b.addMesh('NinjaKatana', [{ mesh: scabbard, material: mBrow }, { mesh: tsuba, material: mSteel }, { mesh: hilt, material: mRed }]),
  });

  addStandardAnimations(b, rig, { hasTail: false, hasWings: false });
  return { builder: b, meta: { id: 'ninja', name: 'Ninja', tier: 'shop', height: 1.18, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

module.exports = { buildAlien, buildGhost, buildWizard, buildNinja };
