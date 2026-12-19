// Sculpted 3D chibi Legendary avatars: Shadow Phoenix, Moon Wolf, Samurai, Thunder Tiger, Gold Lion
// Each directly modeled after its painted portrait in public/avatars/*.webp with metallic gold armor & emissive effects!
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeSuperEllipsoid, makeTube, makeSculptEar, makeBlade, makeGem, makeTorus, makeCapsule,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { paintTexture, makeCoatTexture, mixRgb, fbm } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
const { makeChibiHead, makeChibiTorso, makeChibiArm, makeChibiLeg, makePauldron } = require('../parts');

// Shared Legendary ornate armored torso & limbs builder (obsidian/navy + gleaming gold filigree + chest gem + winged pauldrons)
function addLegendaryArmorBody(b, rig, {
  prefix, mBaseArmor, mGold, mGem, mCape, mSecondary = null,
  hipsY = 0.275, capeStyle = 'tunic', shoulderAuraMesh = null, mAura = null,
}) {
  const torsoBase = makeChibiTorso({ height: 0.375, rBelly: 0.216, rChest: 0.194, rNeck: 0.126, baseDrop: 0.055 });
  const collarGold = transformMesh(makeTorus({ R: 0.162, r: 0.026, segU: 28, segV: 12 }), { pos: [0, 0.338, 0.005] });
  const trimV1 = makeTube({
    points: [[-0.148, 0.315, 0.155], [-0.066, 0.225, 0.208], [0, 0.165, 0.220], [0.066, 0.225, 0.208], [0.148, 0.315, 0.155]],
    segL: 18, segR: 10, radiusFn: () => 0.017,
  });
  const trimV2 = makeTube({
    points: [[-0.172, 0.185, 0.152], [-0.076, 0.115, 0.212], [0, 0.085, 0.224], [0.076, 0.115, 0.212], [0.172, 0.185, 0.152]],
    segL: 18, segR: 10, radiusFn: () => 0.015,
  });
  const waistBelt = transformMesh(makeTorus({ R: 0.212, r: 0.026, segU: 30, segV: 12 }), { pos: [0, 0.050, 0] });
  const chestGem = transformMesh(makeGem({ rx: 0.044, ry: 0.068, rz: 0.028, sides: 6 }), { pos: [0, 0.232, 0.218] });
  const gemFrame = transformMesh(makeTorus({ R: 0.048, r: 0.011, segU: 18, segV: 8 }), { pos: [0, 0.232, 0.210], rot: [Math.PI * 0.5, 0, 0] });

  const pBaseL = transformMesh(makePauldron({ scaleX: 1, width: 0.144, height: 0.114, depth: 0.144 }), { pos: [0.222, 0.295, 0], rot: [0, 0, 0.18] });
  const pGoldL = transformMesh(makePauldron({ scaleX: 1, width: 0.156, height: 0.094, depth: 0.156 }), { pos: [0.230, 0.314, 0], rot: [0, 0, 0.20] });
  const pFinL = transformMesh(makeBlade({ length: 0.175, width: 0.072, thickness: 0.024, bendZ: -0.02 }), { pos: [0.268, 0.34, 0], rot: [0, 0.12, -0.54] });

  const tunicFront = transformMesh(makeBlade({ length: 0.18, width: 0.17, thickness: 0.026, bendZ: 0.025 }), { pos: [0, 0.055, 0.172], rot: [Math.PI - 0.14, 0, 0] });
  const capeBack = transformMesh(makeBlade({
    length: capeStyle === 'royal' ? 0.42 : 0.25,
    width: capeStyle === 'royal' ? 0.38 : 0.26,
    thickness: 0.030, bendZ: -0.04,
  }), { pos: [0, capeStyle === 'royal' ? 0.26 : 0.075, -0.180], rot: [Math.PI + 0.18, 0, 0] });

  const prims = [
    { mesh: mergeMeshes([torsoBase, pBaseL, mirrorX(pBaseL)]), material: mBaseArmor },
    { mesh: mergeMeshes([collarGold, trimV1, trimV2, waistBelt, gemFrame, pGoldL, mirrorX(pGoldL), pFinL, mirrorX(pFinL)]), material: mGold },
    { mesh: chestGem, material: mGem },
    { mesh: mergeMeshes([tunicFront, capeBack]), material: mCape },
  ];
  if (shoulderAuraMesh && mAura) prims.push({ mesh: shoulderAuraMesh, material: mAura });
  if (mSecondary) {
    // Royal fur trim collar on shoulders (Gold Lion!)
    const furCollar = transformMesh(makeTorus({ R: 0.225, r: 0.044, segU: 28, segV: 12 }), { pos: [0, 0.325, -0.02] });
    prims.push({ mesh: furCollar, material: mSecondary });
  }
  b.addNode({ name: `${prefix}TorsoMesh`, parent: rig.torso, mesh: b.addMesh(`${prefix}Torso`, prims) });

  // Armored gauntlet arms
  for (const side of [1, -1]) {
    const a = makeChibiArm({ len: 0.24, rTop: 0.066, rBot: 0.058, pawColor: true, side, splay: 0.24 });
    const cuff = transformMesh(makeTorus({ R: 0.062, r: 0.015, segU: 18, segV: 8 }), {
      pos: [side * 0.035, -0.155, 0.008], rot: [0.06, 0, side * 0.24],
    });
    b.addNode({
      name: `${prefix}Arm${side > 0 ? 'L' : 'R'}Mesh`,
      parent: side > 0 ? rig.armL : rig.armR,
      mesh: b.addMesh(`${prefix}Arm${side > 0 ? 'L' : 'R'}`, [
        { mesh: a.arm, material: mBaseArmor },
        { mesh: mergeMeshes([a.paw, cuff]), material: mGold },
      ]),
    });
  }

  // Armored greave legs
  const { leg, foot } = makeChibiLeg({ hipHeight: hipsY, rThigh: 0.086, rAnkle: 0.068, footLen: 0.130, footW: 0.084, footH: 0.058 });
  const kneeGold = transformMesh(makeSculptSphere({ rx: 0.044, ry: 0.048, rz: 0.032, segU: 16, segV: 10 }), { pos: [0, -0.115, 0.074] });
  const bootTrim = transformMesh(makeTorus({ R: 0.074, r: 0.013, segU: 18, segV: 8 }), { pos: [0, -0.200, 0.012] });
  const legMesh = b.addMesh(`${prefix}Leg`, [
    { mesh: mergeMeshes([leg, foot]), material: mBaseArmor },
    { mesh: mergeMeshes([kneeGold, bootTrim]), material: mGold },
  ]);
  b.addNode({ name: `${prefix}LegLMesh`, parent: rig.legL, mesh: legMesh });
  b.addNode({ name: `${prefix}LegRMesh`, parent: rig.legR, mesh: legMesh });
}

// ==================== 23. SHADOW PHOENIX ====================
function buildShadowPhoenix() {
  const b = new GlbBuilder('Avatar_ShadowPhoenix');
  const rig = createChibiRig(b, {
    hipsY: 0.275, torsoY: 0.0, headY: 0.375,
    armPosL: [0.225, 0.26, 0.0], armPosR: [-0.225, 0.26, 0.0],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.08, -0.17],
    wingPosL: [0.145, 0.265, -0.145], wingPosR: [-0.145, 0.265, -0.145],
    accessoryY: 0.305,
  });

  // Obsidian raven plumage with cosmic neon-violet chest/brow highlights (shadowphoenix.webp!)
  const plumTex = b.addTexture(paintTexture(256, 256, (u, v) => {
    const n = fbm(u * 22, v * 30, 3);
    let col = mixRgb(hexToRgb255('#281b48'), hexToRgb255('#110b1f'), smoothstep(0.15, 0.88, v));
    const faceGlow = Math.exp(-Math.pow((u - 0.5) / 0.14, 2) - Math.pow((v - 0.55) / 0.17, 2));
    col = mixRgb(col, hexToRgb255('#8b3dff'), faceGlow * 0.52);
    const crown = Math.exp(-Math.pow((u - 0.5) / 0.06, 2) - Math.pow((v - 0.28) / 0.14, 2));
    col = mixRgb(col, hexToRgb255('#4aa8ff'), crown * 0.72);
    col = [col[0] + (n - 0.5) * 14, col[1] + (n - 0.5) * 10, col[2] + (n - 0.5) * 20];
    return [col[0], col[1], col[2], 255];
  }), 'spx_plumage_tex');

  // Electric cobalt-violet-magenta spectral fire gradient!
  const flameTex = b.addTexture(paintTexture(128, 256, (_u, v) => {
    let col = mixRgb(hexToRgb255('#1d0e42'), hexToRgb255('#7e22ff'), smoothstep(0.08, 0.50, v));
    col = mixRgb(col, hexToRgb255('#2cc6ff'), smoothstep(0.50, 0.96, v));
    return [col[0], col[1], col[2], 255];
  }), 'spx_flame_tex');

  const mPlumage = b.addMaterial({ name: 'SPxPlumage', baseColorTexture: plumTex, roughness: 0.58 });
  const mDarkFeather = b.addMaterial({ name: 'SPxDarkPlume', color: '#1b1130', roughness: 0.55 });
  const mFlame = b.addMaterial({
    name: 'SPxCosmicFlame', baseColorTexture: flameTex, emissiveTexture: flameTex,
    emissive: '#7848ff', emissiveIntensity: 0.85, roughness: 0.30,
  });
  const mGold = b.addMaterial({ name: 'SPxGoldArmor', color: '#f0b83e', metallic: 0.88, roughness: 0.20 });
  const mBeak = b.addMaterial({ name: 'SPxGoldBeak', color: '#e6ae3e', metallic: 0.60, roughness: 0.24 });
  const mObsidian = b.addMaterial({ name: 'SPxObsidian', color: '#181422', metallic: 0.64, roughness: 0.32 });
  const mCape = b.addMaterial({ name: 'SPxCrimsonCape', color: '#781028', roughness: 0.72 });
  const mEyeRim = b.addMaterial({ name: 'SPxEyeRim', color: '#0c0514', roughness: 0.45 });
  const mRedEye = b.addMaterial({ name: 'SPxCrimsonEye', color: '#ff2438', emissive: '#ff1228', emissiveIntensity: 1.10, roughness: 0.08 });

  const headBase = makeSculptSphere({
    rx: 0.248, ry: 0.238, rz: 0.246, segU: 40, segV: 28,
    deform: ([x, y, z], sx, sy, sz) => {
      x += Math.sign(x) * Math.exp(-Math.pow((sy + 0.10) * 3.0, 2)) * Math.abs(sx) * 0.036;
      if (sz > 0.2) z -= Math.exp(-Math.pow((Math.abs(sx) - 0.35) * 5.2, 2) - Math.pow((sy - 0.02) * 5.5, 2)) * 0.026;
      return [x, y, z];
    },
  });
  const browL = makeTube({
    points: [[0.012, 0.028, 0.252], [0.095, 0.068, 0.244], [0.195, 0.115, 0.165]],
    segL: 12, segR: 10, radiusFn: (t) => 0.030 * Math.sin(t * Math.PI * 0.82 + 0.22),
  });
  const beakTop = makeTube({
    points: [[0, 0.026, 0.215], [0, 0.008, 0.305], [0, -0.044, 0.362], [0, -0.108, 0.344]],
    segL: 18, segR: 12,
    radiusFn: (t) => [0.062 * Math.pow(1 - t * 0.90, 0.78), 0.056 * Math.pow(1 - t * 0.88, 0.78)],
  });
  const beakLow = transformMesh(makeSculptSphere({ rx: 0.038, ry: 0.025, rz: 0.052, segU: 16, segV: 12 }), { pos: [0, -0.058, 0.278] });
  const eyeRimL = transformMesh(makeSculptSphere({ rx: 0.052, ry: 0.038, rz: 0.024, segU: 18, segV: 12 }), { pos: [0.094, 0.016, 0.218], rot: [0.05, 0.28, 0.24] });
  const eyeL = transformMesh(makeSculptSphere({ rx: 0.040, ry: 0.026, rz: 0.025, segU: 18, segV: 12 }), { pos: [0.095, 0.017, 0.228], rot: [0.05, 0.28, 0.24] });

  const darkPlumes = [];
  const hoodSpecs = [
    { pos: [0, 0.165, 0.13], rot: [-0.95, 0, 0], len: 0.24, w: 0.14, mirror: false },
    { pos: [0, 0.215, 0.02], rot: [-1.35, 0, 0], len: 0.25, w: 0.15, mirror: false },
    { pos: [0, 0.155, -0.12], rot: [-1.95, 0, 0], len: 0.24, w: 0.16, mirror: false },
    { pos: [0.09, 0.155, 0.11], rot: [-0.88, 0.22, -0.45], len: 0.23, w: 0.11, mirror: true },
    { pos: [0.165, 0.105, 0.06], rot: [-0.65, 0.35, -0.88], len: 0.22, w: 0.11, mirror: true },
    { pos: [0.205, 0.015, 0.03], rot: [-0.45, 0.40, -1.25], len: 0.20, w: 0.10, mirror: true },
    { pos: [0.115, 0.165, -0.08], rot: [-1.45, 0.32, -0.50], len: 0.23, w: 0.12, mirror: true },
    { pos: [0.175, 0.065, -0.11], rot: [-1.25, 0.45, -0.95], len: 0.22, w: 0.12, mirror: true },
  ];
  for (const s of hoodSpecs) {
    const fl = transformMesh(makeBlade({ length: s.len, width: s.w, thickness: 0.042, bendZ: -0.04 }), { pos: s.pos, rot: s.rot });
    darkPlumes.push(fl);
    if (s.mirror) darkPlumes.push(mirrorX(fl));
  }

  const flames = [
    transformMesh(makeBlade({ length: 0.31, width: 0.115, thickness: 0.036, bendZ: -0.06, curl: 0.03 }), { pos: [0, 0.185, 0.07], rot: [-0.18, 0, 0] }),
    transformMesh(makeBlade({ length: 0.26, width: 0.105, thickness: 0.032, bendZ: -0.08 }), { pos: [0, 0.205, -0.04], rot: [-0.52, 0, 0] }),
  ];
  for (const f of [
    { pos: [0.088, 0.190, 0.04], rot: [-0.24, 0.18, -0.34], len: 0.27, w: 0.096 },
    { pos: [0.165, 0.145, 0.00], rot: [-0.26, 0.26, -0.68], len: 0.26, w: 0.092 },
    { pos: [0.215, 0.065, -0.03], rot: [-0.22, 0.32, -1.04], len: 0.24, w: 0.088 },
    { pos: [0.220, -0.025, -0.03], rot: [-0.15, 0.35, -1.38], len: 0.20, w: 0.080 },
    { pos: [0.105, 0.165, -0.10], rot: [-0.62, 0.22, -0.36], len: 0.24, w: 0.094 },
    { pos: [0.170, 0.060, -0.14], rot: [-0.55, 0.38, -0.82], len: 0.23, w: 0.088 },
  ]) {
    const fl = transformMesh(makeBlade({ length: f.len, width: f.w, thickness: 0.030, bendZ: -0.055, curl: 0.025 }), { pos: f.pos, rot: f.rot });
    flames.push(fl, mirrorX(fl));
  }

  b.addNode({
    name: 'SPxHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('SPxHead', [
      { mesh: mergeMeshes([headBase, browL, mirrorX(browL)]), material: mPlumage },
      { mesh: mergeMeshes(darkPlumes), material: mDarkFeather },
      { mesh: mergeMeshes([beakTop, beakLow]), material: mBeak },
      { mesh: mergeMeshes([eyeRimL, mirrorX(eyeRimL)]), material: mEyeRim },
      { mesh: mergeMeshes([eyeL, mirrorX(eyeL)]), material: mRedEye },
      { mesh: mergeMeshes(flames), material: mFlame },
    ]),
  });

  addLegendaryArmorBody(b, rig, { prefix: 'SPx', mBaseArmor: mObsidian, mGold, mGem: mRedEye, mCape });

  // Cosmic violet-blue two-tier flame wings!
  for (const side of [1, -1]) {
    const outer = [], inner = [];
    for (const f of [
      { pos: [side * 0.03, 0.06, 0], rot: [0.16, -side * 0.32, -side * 0.54], len: 0.54, w: 0.132 },
      { pos: [side * 0.05, 0.02, -0.01], rot: [0.12, -side * 0.28, -side * 0.86], len: 0.52, w: 0.125 },
      { pos: [side * 0.06, -0.02, -0.01], rot: [0.06, -side * 0.24, -side * 1.18], len: 0.45, w: 0.115 },
      { pos: [side * 0.05, -0.06, -0.01], rot: [0.0, -side * 0.20, -side * 1.50], len: 0.37, w: 0.102 },
      { pos: [side * 0.04, -0.10, -0.01], rot: [-0.04, -side * 0.16, -side * 1.82], len: 0.28, w: 0.090 },
    ]) {
      outer.push(transformMesh(makeBlade({ length: f.len, width: f.w, thickness: 0.028, bendZ: -0.06, curl: 0.03 }), { pos: f.pos, rot: f.rot }));
      inner.push(transformMesh(makeBlade({ length: f.len * 0.62, width: f.w * 0.92, thickness: 0.030, bendZ: -0.03 }), { pos: [f.pos[0], f.pos[1], f.pos[2] + 0.018], rot: f.rot }));
    }
    const clasp = transformMesh(makeSculptSphere({ rx: 0.066, ry: 0.072, rz: 0.048, segU: 16, segV: 12 }), { pos: [side * 0.02, 0.02, 0.012] });
    b.addNode({
      name: `SPxWing${side > 0 ? 'L' : 'R'}Mesh`, parent: side > 0 ? rig.wingL : rig.wingR,
      mesh: b.addMesh(`SPxWing${side > 0 ? 'L' : 'R'}`, [
        { mesh: mergeMeshes(outer), material: mFlame },
        { mesh: mergeMeshes(inner), material: mDarkFeather },
        { mesh: clasp, material: mGold },
      ]),
    });
  }

  const tCenter = transformMesh(makeBlade({ length: 0.38, width: 0.11, thickness: 0.026, bendZ: -0.06 }), { pos: [0, 0, 0], rot: [-1.22, 0, 0] });
  const tSideL = transformMesh(makeBlade({ length: 0.32, width: 0.090, thickness: 0.024, bendZ: -0.05 }), { pos: [0.05, -0.01, 0], rot: [-1.30, 0.28, -0.22] });
  b.addNode({ name: 'SPxTailMesh', parent: rig.tail, mesh: b.addMesh('SPxTail', [{ mesh: mergeMeshes([tCenter, tSideL, mirrorX(tSideL)]), material: mFlame }]) });

  addStandardAnimations(b, rig, { hasTail: true, hasWings: true, tailWagAmp: 0.16, wingFlapAmp: 0.26 });
  return { builder: b, meta: { id: 'shadowphoenix', name: 'Shadow Phoenix', tier: 'legendary', height: 1.32, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 24. MOON WOLF ====================
function buildMoonWolf() {
  const b = new GlbBuilder('Avatar_MoonWolf');
  const rig = createChibiRig(b, {
    hipsY: 0.275, torsoY: 0.0, headY: 0.375,
    armPosL: [0.225, 0.26, 0.0], armPosR: [-0.225, 0.26, 0.0],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.08, -0.175], accessoryY: 0.29,
  });

  // Silver-frost wolf fur texture with white facial mask & icy blue rim sheen (moonwolf.webp!)
  const furTex = b.addTexture(makeCoatTexture({
    topHex: '#dce6f5', botHex: '#7d92b2', furAmp: 12,
    markings: (col, u, v) => {
      const du = Math.abs(u - 0.5);
      const muzzle = smoothstep(0.48, 0.62, v) * (1 - smoothstep(0.18, 0.30, du));
      col = mixRgb(col, hexToRgb255('#f8fbff'), muzzle * 0.90);
      const ridge = Math.exp(-Math.pow(du / 0.04, 2) - Math.pow((v - 0.36) / 0.12, 2));
      col = mixRgb(col, hexToRgb255('#4b5d7a'), ridge * 0.35);
      return col;
    },
  }), 'moonwolf_fur_tex');

  const mFur = b.addMaterial({ name: 'MoonWolfFur', baseColorTexture: furTex, roughness: 0.72 });
  const mFrostWhite = b.addMaterial({ name: 'MoonWolfWhite', color: '#f2f7ff', roughness: 0.76 });
  const mFrostAura = b.addMaterial({ name: 'MoonWolfFrost', color: '#4ad4ff', emissive: '#009cff', emissiveIntensity: 0.80, roughness: 0.28 });
  const mArmor = b.addMaterial({ name: 'MoonWolfArmor', color: '#1b2744', metallic: 0.66, roughness: 0.30 });
  const mGold = b.addMaterial({ name: 'MoonWolfGold', color: '#f0be4c', metallic: 0.88, roughness: 0.20 });
  const mSapphire = b.addMaterial({ name: 'MoonWolfSapphire', color: '#14a6ff', emissive: '#0088ff', emissiveIntensity: 0.95, metallic: 0.18, roughness: 0.10 });
  const mCape = b.addMaterial({ name: 'MoonWolfCape', color: '#213a6b', roughness: 0.72 });
  const mNose = b.addMaterial({ name: 'MoonWolfNose', color: '#171b24', roughness: 0.22 });
  const mEyeGlow = b.addMaterial({ name: 'MoonWolfEyeGlow', color: '#4de4ff', emissive: '#00b8ff', emissiveIntensity: 1.05, roughness: 0.08 });

  const headBase = makeChibiHead({ rx: 0.268, ry: 0.244, rz: 0.265, cheekPuff: 0.044, snoutBulge: 0.055, brow: 0.022 });
  const snout = transformMesh(makeSculptSphere({
    rx: 0.098, ry: 0.072, rz: 0.105, segU: 24, segV: 16,
    deform: ([x, y, z], _sx, _sy, sz) => [x * (1 - Math.max(0, sz) * 0.38), y * (1 - Math.max(0, sz) * 0.22), z],
  }), { pos: [0, -0.056, 0.238] });

  // Tall fierce tufted silver wolf ears with gold inner trim!
  const earOutL = transformMesh(makeSculptEar({ width: 0.145, height: 0.265, depth: 0.086, tipRound: 0.14, scoop: 0.50, curveBack: 0.025 }), {
    pos: [0.162, 0.155, 0.005], rot: [0.06, 0.14, -0.26],
  });
  const earInL = transformMesh(makeSculptEar({ width: 0.088, height: 0.185, depth: 0.036, tipRound: 0.16, scoop: 0.22 }), {
    pos: [0.160, 0.170, 0.024], rot: [0.08, 0.14, -0.26],
  });

  // Dramatic frosted radial wolf ruff mane framing cheeks & crown!
  const ruffParts = [];
  for (const r of [
    { pos: [0.235, 0.065, -0.02], rot: [-0.15, 0.25, -1.05], len: 0.20, w: 0.095 },
    { pos: [0.245, -0.035, 0.00], rot: [-0.08, 0.25, -1.42], len: 0.19, w: 0.095 },
    { pos: [0.205, -0.115, 0.02], rot: [0.05, 0.20, -1.78], len: 0.17, w: 0.088 },
    { pos: [0.155, 0.125, -0.12], rot: [-0.75, 0.30, -0.65], len: 0.21, w: 0.105 },
  ]) {
    const fl = transformMesh(makeBlade({ length: r.len, width: r.w, thickness: 0.038, bendZ: -0.04 }), { pos: r.pos, rot: r.rot });
    ruffParts.push(fl, mirrorX(fl));
  }
  const frostTips = [
    transformMesh(makeBlade({ length: 0.22, width: 0.082, thickness: 0.024, bendZ: -0.04 }), { pos: [0.248, 0.015, -0.06], rot: [-0.20, 0.30, -1.25] }),
    transformMesh(makeBlade({ length: 0.19, width: 0.072, thickness: 0.022, bendZ: -0.04 }), { pos: [0.225, -0.075, -0.05], rot: [-0.12, 0.28, -1.60] }),
  ];

  const browL = makeTube({ points: [[0.025, 0.038, 0.256], [0.105, 0.072, 0.246], [0.185, 0.086, 0.190]], segL: 10, segR: 8, radiusFn: (t) => 0.028 * Math.sin(t * Math.PI * 0.85 + 0.2) });
  const eyeRimL = transformMesh(makeSculptSphere({ rx: 0.058, ry: 0.042, rz: 0.026, segU: 16, segV: 12 }), { pos: [0.100, 0.018, 0.232], rot: [0.04, 0.26, 0.22] });
  const eyeL = transformMesh(makeSculptSphere({ rx: 0.042, ry: 0.024, rz: 0.028, segU: 16, segV: 12 }), { pos: [0.101, 0.019, 0.244], rot: [0.04, 0.26, 0.22] });
  const nose = transformMesh(makeSculptSphere({ rx: 0.036, ry: 0.026, rz: 0.026, segU: 18, segV: 12 }), { pos: [0, -0.040, 0.336] });

  b.addNode({
    name: 'MoonWolfHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('MoonWolfHead', [
      { mesh: mergeMeshes([headBase, earOutL, mirrorX(earOutL), browL, mirrorX(browL)]), material: mFur },
      { mesh: mergeMeshes([snout, ...ruffParts]), material: mFrostWhite },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mGold },
      { mesh: mergeMeshes([...frostTips, ...frostTips.map(mirrorX)]), material: mFrostAura },
      { mesh: mergeMeshes([eyeRimL, mirrorX(eyeRimL), nose]), material: mNose },
      { mesh: mergeMeshes([eyeL, mirrorX(eyeL)]), material: mEyeGlow },
    ]),
  });

  addLegendaryArmorBody(b, rig, { prefix: 'MoonWolf', mBaseArmor: mArmor, mGold, mGem: mSapphire, mCape });

  // Lush frosted silver wolf tail!
  const tailGeo = makeTube({
    points: [[0, 0, 0], [0.02, 0.06, -0.15], [0.08, 0.20, -0.29], [0.11, 0.36, -0.32], [0.07, 0.45, -0.25]],
    segL: 26, segR: 18,
    radiusFn: (t, theta) => (Math.sin(Math.pow(t, 0.58) * Math.PI) * 0.118 + 0.034 * (1 - t)) * (1 + 0.05 * Math.sin(theta * 5)),
  });
  b.addNode({ name: 'MoonWolfTailMesh', parent: rig.tail, mesh: b.addMesh('MoonWolfTail', [{ mesh: tailGeo, material: mFur }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.24 });
  return { builder: b, meta: { id: 'moonwolf', name: 'Moon Wolf', tier: 'legendary', height: 1.30, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 25. SAMURAI ====================
function buildSamurai() {
  const b = new GlbBuilder('Avatar_Samurai');
  const rig = createChibiRig(b, {
    hipsY: 0.275, torsoY: 0.0, headY: 0.372,
    armPosL: [0.225, 0.26, 0.0], armPosR: [-0.225, 0.26, 0.0],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    accessoryY: 0.28,
    handSocketOffset: [0.068, -0.215, 0.042],
  });

  const mSkin = b.addMaterial({ name: 'SamuraiSkin', color: '#e6b28d', roughness: 0.62 });
  const mHair = b.addMaterial({ name: 'SamuraiHair', color: '#21132e', emissive: '#380b4d', emissiveIntensity: 0.18, roughness: 0.56 });
  const mArmor = b.addMaterial({ name: 'SamuraiObsidian', color: '#1b1824', metallic: 0.68, roughness: 0.30 });
  const mGold = b.addMaterial({ name: 'SamuraiGold', color: '#f2be48', metallic: 0.88, roughness: 0.20 });
  const mCyanGlow = b.addMaterial({ name: 'SamuraiCyberCyan', color: '#1ce4ff', emissive: '#00c4ff', emissiveIntensity: 0.98, roughness: 0.12 });
  const mMagentaEye = b.addMaterial({ name: 'SamuraiMagentaEye', color: '#ff42d8', emissive: '#eb18c8', emissiveIntensity: 1.15, roughness: 0.08 });
  const mCape = b.addMaterial({ name: 'SamuraiCrimsonCape', color: '#781424', roughness: 0.74 });

  const headBase = makeChibiHead({ rx: 0.244, ry: 0.248, rz: 0.240, cheekPuff: 0.016, snoutBulge: 0.012 });

  // Sleek contoured cyber-samurai jawline & forehead gold-and-cyan face trim (closely matching samurai.webp!)
  const jawPlateL = makeTube({
    points: [[0.185, 0.01, 0.145], [0.165, -0.095, 0.182], [0.065, -0.175, 0.205], [0, -0.185, 0.212]],
    segL: 14, segR: 10, radiusFn: (t) => 0.026 * (1 - 0.18 * t),
  });
  const chinGuard = transformMesh(makeSuperEllipsoid({ rx: 0.056, ry: 0.036, rz: 0.036, n1: 0.42, n2: 0.42, segU: 14, segV: 10 }), {
    pos: [0, -0.172, 0.205],
  });
  const foreheadV = makeTube({
    points: [[-0.12, 0.125, 0.215], [-0.045, 0.055, 0.246], [0, 0.045, 0.250], [0.045, 0.055, 0.246], [0.12, 0.125, 0.215]],
    segL: 16, segR: 8, radiusFn: () => 0.017,
  });
  const cyberLineL = makeTube({
    points: [[0.168, -0.025, 0.195], [0.132, -0.095, 0.212], [0.075, -0.150, 0.218]],
    segL: 10, segR: 6, radiusFn: () => 0.0085,
  });

  const eyeRimL = transformMesh(makeSculptSphere({ rx: 0.054, ry: 0.032, rz: 0.024, segU: 16, segV: 10 }), { pos: [0.086, 0.008, 0.228], rot: [0, 0.24, 0.18] });
  const eyeL = transformMesh(makeSculptSphere({ rx: 0.042, ry: 0.020, rz: 0.026, segU: 16, segV: 10 }), { pos: [0.087, 0.008, 0.238], rot: [0, 0.24, 0.18] });
  const nose = transformMesh(makeSculptSphere({ rx: 0.020, ry: 0.032, rz: 0.024, segU: 14, segV: 10 }), { pos: [0, -0.042, 0.248] });

  // Swept parted anime samurai bangs & fuller layered dark hair framing the face!
  const hairCap = transformMesh(makeSculptSphere({ rx: 0.268, ry: 0.242, rz: 0.265, segU: 28, segV: 20 }), { pos: [0, 0.058, -0.024] });
  const hairSpikes = [];
  for (const h of [
    // Swept parted bangs framing temples & forehead
    { pos: [0.03, 0.23, 0.15], rot: [2.35, 0.18, -0.42], len: 0.21, w: 0.095 },
    { pos: [0.13, 0.20, 0.13], rot: [2.25, 0.38, -0.48], len: 0.24, w: 0.098 },
    { pos: [0.21, 0.12, 0.05], rot: [2.25, 0.55, -0.35], len: 0.25, w: 0.095 },
    // Back mane & crown volume
    { pos: [0.18, 0.16, -0.10], rot: [-1.45, 0.35, -0.52], len: 0.26, w: 0.115 },
    { pos: [0.12, 0.06, -0.18], rot: [-2.05, 0.28, -0.35], len: 0.28, w: 0.115 },
  ]) {
    const sp = transformMesh(makeBlade({ length: h.len, width: h.w, thickness: 0.044, bendZ: -0.03 }), { pos: h.pos, rot: h.rot });
    hairSpikes.push(sp, mirrorX(sp));
  }
  hairSpikes.push(transformMesh(makeBlade({ length: 0.28, width: 0.15, thickness: 0.046 }), { pos: [0, 0.08, -0.22], rot: [-2.15, 0, 0] }));

  b.addNode({
    name: 'SamuraiHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('SamuraiHead', [
      { mesh: mergeMeshes([headBase, nose]), material: mSkin },
      { mesh: mergeMeshes([hairCap, ...hairSpikes]), material: mHair },
      { mesh: mergeMeshes([jawPlateL, mirrorX(jawPlateL), eyeRimL, mirrorX(eyeRimL)]), material: mArmor },
      { mesh: mergeMeshes([chinGuard, foreheadV]), material: mGold },
      { mesh: mergeMeshes([cyberLineL, mirrorX(cyberLineL)]), material: mCyanGlow },
      { mesh: mergeMeshes([eyeL, mirrorX(eyeL)]), material: mMagentaEye },
    ]),
  });

  // Glowing cyan energy chest lines over the obsidian-gold samurai armor!
  const chestGlowL = makeTube({ points: [[0.11, 0.25, 0.185], [0.06, 0.16, 0.215], [0.12, 0.11, 0.195]], segL: 10, segR: 6, radiusFn: () => 0.011 });
  addLegendaryArmorBody(b, rig, {
    prefix: 'Samurai', mBaseArmor: mArmor, mGold, mGem: mCyanGlow, mCape,
    shoulderAuraMesh: mergeMeshes([chestGlowL, mirrorX(chestGlowL)]), mAura: mCyanGlow,
  });

  // Gleaming Cyber-Gold Katana gripped in HandSocket_R!
  const kHilt = transformMesh(makeCapsule({ rTop: 0.018, rBot: 0.018, length: 0.24, segU: 12, segV: 8 }), { pos: [0, -0.10, 0] });
  const kTsuba = transformMesh(makeSculptSphere({ rx: 0.052, ry: 0.014, rz: 0.052, segU: 16, segV: 8 }), { pos: [0, 0.14, 0] });
  const kBlade = transformMesh(makeBlade({ length: 0.72, width: 0.052, thickness: 0.016, bendZ: 0.04 }), { pos: [0, 0.14, 0] });
  const kEdge = transformMesh(makeBlade({ length: 0.70, width: 0.022, thickness: 0.019, bendZ: 0.04 }), { pos: [0, 0.15, 0.012] });
  const katanaMesh = b.addMesh('SamuraiCyberKatana', [
    { mesh: transformMesh(kHilt, { rot: [0.35, 0, 0.18] }), material: mArmor },
    { mesh: transformMesh(mergeMeshes([kTsuba, kBlade]), { rot: [0.35, 0, 0.18] }), material: mGold },
    { mesh: transformMesh(kEdge, { rot: [0.35, 0, 0.18] }), material: mCyanGlow },
  ]);
  b.addNode({ name: 'SamuraiKatana', parent: rig.handSocketR, translation: [-0.01, -0.01, 0.02], mesh: katanaMesh });

  addStandardAnimations(b, rig, { hasTail: false, hasWings: false });
  return { builder: b, meta: { id: 'samurai', name: 'Samurai', tier: 'legendary', height: 1.30, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 26. THUNDER TIGER ====================
function buildThunderTiger() {
  const b = new GlbBuilder('Avatar_ThunderTiger');
  const rig = createChibiRig(b, {
    hipsY: 0.275, torsoY: 0.0, headY: 0.375,
    armPosL: [0.225, 0.26, 0.0], armPosR: [-0.225, 0.26, 0.0],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.08, -0.175], accessoryY: 0.29,
  });

  const stripe = hexToRgb255('#151218');
  const white = hexToRgb255('#f8faff');
  const furTex = b.addTexture(makeCoatTexture({
    topHex: '#ffc168', botHex: '#d6781c', furAmp: 10,
    markings: (col, u, v) => {
      const du = u - 0.5, ad = Math.abs(du);
      // White tiger cheeks & muzzle
      const cheek = smoothstep(0.45, 0.64, v) * (1 - smoothstep(0.18, 0.30, ad));
      col = mixRgb(col, white, cheek * 0.90);
      // Bold fierce Bengal stripes across forehead, brow & cheeks!
      const inFh = smoothstep(0.10, 0.16, v) * (1 - smoothstep(0.35, 0.40, v));
      const fhS = Math.exp(-Math.pow(du / 0.014, 2)) + Math.exp(-Math.pow((du - 0.05) / 0.014, 2)) + Math.exp(-Math.pow((du + 0.05) / 0.014, 2));
      col = mixRgb(col, stripe, Math.min(1, fhS * inFh) * 0.96);
      const inCk = smoothstep(0.12, 0.16, ad) * (1 - smoothstep(0.29, 0.34, ad));
      const ck = Math.exp(-Math.pow((v - 0.46) / 0.018, 2)) + Math.exp(-Math.pow((v - 0.56) / 0.018, 2));
      col = mixRgb(col, stripe, Math.min(1, ck * inCk) * 0.94);
      return col;
    },
  }), 'ttiger_fur_tex');

  const tailTex = b.addTexture(paintTexture(128, 256, (_u, v) => {
    const base = mixRgb(hexToRgb255('#f29c38'), hexToRgb255('#d4751a'), v);
    const band = Math.pow(Math.max(0, Math.sin(v * Math.PI * 10)), 3);
    return [...mixRgb(base, stripe, band * 0.94), 255];
  }), 'ttiger_tail_tex');

  const mFur = b.addMaterial({ name: 'TTigerFur', baseColorTexture: furTex, roughness: 0.72 });
  const mWhite = b.addMaterial({ name: 'TTigerWhite', color: '#f7f9ff', roughness: 0.76 });
  const mTail = b.addMaterial({ name: 'TTigerTail', baseColorTexture: tailTex, roughness: 0.72 });
  const mArmor = b.addMaterial({ name: 'TTigerStormArmor', color: '#182442', metallic: 0.66, roughness: 0.30 });
  const mGold = b.addMaterial({ name: 'TTigerGold', color: '#f2be48', metallic: 0.88, roughness: 0.20 });
  const mBolt = b.addMaterial({ name: 'TTigerLightning', color: '#4de4ff', emissive: '#009cff', emissiveIntensity: 1.05, roughness: 0.12 });
  const mSapphire = b.addMaterial({ name: 'TTigerSapphire', color: '#1488ff', emissive: '#006eff', emissiveIntensity: 0.98, metallic: 0.2, roughness: 0.10 });
  const mCape = b.addMaterial({ name: 'TTigerCape', color: '#1a3670', roughness: 0.74 });
  const mNose = b.addMaterial({ name: 'TTigerNose', color: '#3a1a1c', roughness: 0.28 });
  const mEyeRim = b.addMaterial({ name: 'TTigerEyeRim', color: '#12121a', roughness: 0.45 });

  const headBase = makeChibiHead({ rx: 0.274, ry: 0.246, rz: 0.262, cheekPuff: 0.048, snoutBulge: 0.042, brow: 0.024 });
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.082, ry: 0.082, rz: 0.054, segU: 20, segV: 14 }), { pos: [0.198, 0.195, -0.005] });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.046, ry: 0.046, rz: 0.026, segU: 16, segV: 12 }), { pos: [0.198, 0.194, 0.030] });
  const padL = transformMesh(makeSculptSphere({ rx: 0.068, ry: 0.046, rz: 0.048, segU: 18, segV: 12 }), { pos: [0.042, -0.064, 0.242] });
  const chin = transformMesh(makeSculptSphere({ rx: 0.056, ry: 0.040, rz: 0.042, segU: 16, segV: 10 }), { pos: [0, -0.102, 0.232] });
  const browL = makeTube({ points: [[0.020, 0.036, 0.256], [0.102, 0.068, 0.246], [0.182, 0.082, 0.195]], segL: 10, segR: 8, radiusFn: (t) => 0.026 * Math.sin(t * Math.PI * 0.85 + 0.2) });
  const eyeRimL = transformMesh(makeSculptSphere({ rx: 0.058, ry: 0.040, rz: 0.026, segU: 16, segV: 12 }), { pos: [0.098, 0.019, 0.232], rot: [0.04, 0.26, 0.22] });
  const eyeL = transformMesh(makeSculptSphere({ rx: 0.042, ry: 0.024, rz: 0.028, segU: 16, segV: 12 }), { pos: [0.099, 0.020, 0.244], rot: [0.04, 0.26, 0.22] });
  const nose = transformMesh(makeSculptSphere({ rx: 0.038, ry: 0.026, rz: 0.024, segU: 18, segV: 12 }), { pos: [0, -0.038, 0.285] });

  // Crackling sculpted electric-blue lightning bolts framing cheeks & ears (iconic thundertiger.webp!)
  const bolt1L = makeTube({ points: [[0.23, 0.10, 0.04], [0.31, 0.16, 0.01], [0.27, 0.23, -0.01], [0.35, 0.30, -0.03]], segL: 14, segR: 8, radiusFn: (t) => 0.018 * (1 - 0.55 * t) });
  const bolt2L = makeTube({ points: [[0.24, -0.04, 0.05], [0.32, -0.01, 0.02], [0.29, -0.09, 0.00], [0.36, -0.06, -0.02]], segL: 14, segR: 8, radiusFn: (t) => 0.016 * (1 - 0.55 * t) });

  b.addNode({
    name: 'TTigerHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('TTigerHead', [
      { mesh: mergeMeshes([headBase, earOutL, mirrorX(earOutL), browL, mirrorX(browL)]), material: mFur },
      { mesh: mergeMeshes([earInL, mirrorX(earInL), padL, mirrorX(padL), chin]), material: mWhite },
      { mesh: mergeMeshes([eyeRimL, mirrorX(eyeRimL)]), material: mEyeRim },
      { mesh: nose, material: mNose },
      { mesh: mergeMeshes([eyeL, mirrorX(eyeL), bolt1L, bolt2L, mirrorX(bolt1L), mirrorX(bolt2L)]), material: mBolt },
    ]),
  });

  // Shoulder lightning arcs!
  const shBoltL = makeTube({ points: [[0.22, 0.34, -0.02], [0.32, 0.42, -0.05], [0.28, 0.49, -0.06], [0.37, 0.56, -0.08]], segL: 14, segR: 8, radiusFn: (t) => 0.018 * (1 - 0.55 * t) });
  addLegendaryArmorBody(b, rig, {
    prefix: 'TTiger', mBaseArmor: mArmor, mGold, mGem: mSapphire, mCape,
    shoulderAuraMesh: mergeMeshes([shBoltL, mirrorX(shBoltL)]), mAura: mBolt,
  });

  const tailGeo = makeTube({
    points: [[0, 0, 0], [0, 0.02, -0.15], [0.05, 0.14, -0.28], [0.07, 0.30, -0.30], [0.03, 0.40, -0.22]],
    segL: 26, segR: 16, radiusFn: (t) => 0.048 * (1 - 0.18 * t),
  });
  b.addNode({ name: 'TTigerTailMesh', parent: rig.tail, mesh: b.addMesh('TTigerTail', [{ mesh: tailGeo, material: mTail }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.26 });
  return { builder: b, meta: { id: 'thundertiger', name: 'Thunder Tiger', tier: 'legendary', height: 1.30, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

// ==================== 27. GOLD LION ====================
function buildGoldLion() {
  const b = new GlbBuilder('Avatar_GoldLion');
  const rig = createChibiRig(b, {
    hipsY: 0.275, torsoY: 0.0, headY: 0.378,
    armPosL: [0.228, 0.26, 0.0], armPosR: [-0.228, 0.26, 0.0],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.08, -0.18], accessoryY: 0.31,
  });

  const furTex = b.addTexture(makeCoatTexture({ topHex: '#ffd468', botHex: '#cf7d16', furAmp: 10 }), 'glion_fur_tex');
  // Radiant blazing solar-gold mane gradient texture (goldlion.webp!)
  const maneTex = b.addTexture(paintTexture(128, 256, (_u, v) => {
    let col = mixRgb(hexToRgb255('#b5520a'), hexToRgb255('#f29e18'), smoothstep(0.08, 0.55, v));
    col = mixRgb(col, hexToRgb255('#ffe670'), smoothstep(0.55, 0.96, v));
    return [col[0], col[1], col[2], 255];
  }), 'glion_mane_tex');

  const mFur = b.addMaterial({ name: 'GLionFur', baseColorTexture: furTex, roughness: 0.68 });
  const mMane = b.addMaterial({
    name: 'GLionSolarMane', baseColorTexture: maneTex, emissiveTexture: maneTex,
    emissive: '#ff9614', emissiveIntensity: 0.35, roughness: 0.54,
  });
  const mCream = b.addMaterial({ name: 'GLionCream', color: '#fff2d0', roughness: 0.74 });
  const mArmor = b.addMaterial({ name: 'GLionObsidian', color: '#1b1824', metallic: 0.66, roughness: 0.30 });
  const mGold = b.addMaterial({ name: 'GLionGoldArmor', color: '#f5c246', metallic: 0.90, roughness: 0.19 });
  const mRuby = b.addMaterial({ name: 'GLionRubyGem', color: '#e81e28', emissive: '#e81818', emissiveIntensity: 0.92, metallic: 0.2, roughness: 0.10 });
  const mCape = b.addMaterial({ name: 'GLionRoyalCape', color: '#9c1424', roughness: 0.74 });
  const mFurTrim = b.addMaterial({ name: 'GLionFurTrim', color: '#f2e8d4', roughness: 0.84 });
  const mNose = b.addMaterial({ name: 'GLionNose', color: '#2b160c', roughness: 0.26 });
  const mEyeGlow = b.addMaterial({ name: 'GLionEyeGlow', color: '#ffc81c', emissive: '#ff9800', emissiveIntensity: 1.05, roughness: 0.08 });

  const headBase = makeChibiHead({ rx: 0.252, ry: 0.238, rz: 0.252, cheekPuff: 0.036, snoutBulge: 0.044, brow: 0.026 });

  // Massive radiant multi-tier sculpted golden lion mane locks wrapping full 360 degrees!
  const maneLocks = [
    transformMesh(makeSculptSphere({ rx: 0.325, ry: 0.315, rz: 0.245, segU: 26, segV: 18 }), { pos: [0, 0.02, -0.075] }),
  ];
  const N = 16;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 0.245;
    maneLocks.push(transformMesh(makeBlade({ length: 0.25, width: 0.125, thickness: 0.052, bendZ: -0.06, curl: 0.02 }), {
      pos: [Math.cos(a) * r, Math.sin(a) * r * 0.96, -0.015],
      rot: [-0.24, Math.cos(a) * 0.25, a - Math.PI * 0.5],
    }));
  }
  const earL = transformMesh(makeSculptSphere({ rx: 0.068, ry: 0.068, rz: 0.048, segU: 18, segV: 12 }), { pos: [0.165, 0.195, 0.042] });
  const padL = transformMesh(makeSculptSphere({ rx: 0.066, ry: 0.046, rz: 0.048, segU: 18, segV: 12 }), { pos: [0.040, -0.064, 0.238] });
  const chin = transformMesh(makeSculptSphere({ rx: 0.060, ry: 0.046, rz: 0.044, segU: 16, segV: 10 }), { pos: [0, -0.108, 0.228] });
  const browL = makeTube({ points: [[0.018, 0.036, 0.252], [0.098, 0.068, 0.242], [0.175, 0.082, 0.190]], segL: 10, segR: 8, radiusFn: (t) => 0.028 * Math.sin(t * Math.PI * 0.85 + 0.2) });
  const eyeRimL = transformMesh(makeSculptSphere({ rx: 0.050, ry: 0.034, rz: 0.024, segU: 16, segV: 12 }), { pos: [0.094, 0.020, 0.224], rot: [0.04, 0.26, 0.20] });
  const eyeL = transformMesh(makeSculptSphere({ rx: 0.038, ry: 0.024, rz: 0.026, segU: 16, segV: 12 }), { pos: [0.095, 0.021, 0.234], rot: [0.04, 0.26, 0.20] });
  const nose = transformMesh(makeSculptSphere({ rx: 0.042, ry: 0.028, rz: 0.026, segU: 18, segV: 12 }), { pos: [0, -0.036, 0.282] });

  b.addNode({
    name: 'GLionHeadMesh', parent: rig.head, translation: [0, 0.235, 0],
    mesh: b.addMesh('GLionHead', [
      { mesh: mergeMeshes([headBase, earL, mirrorX(earL), browL, mirrorX(browL)]), material: mFur },
      { mesh: mergeMeshes(maneLocks), material: mMane },
      { mesh: mergeMeshes([padL, mirrorX(padL), chin]), material: mCream },
      { mesh: mergeMeshes([eyeRimL, mirrorX(eyeRimL), nose]), material: mNose },
      { mesh: mergeMeshes([eyeL, mirrorX(eyeL)]), material: mEyeGlow },
    ]),
  });

  addLegendaryArmorBody(b, rig, {
    prefix: 'GLion', mBaseArmor: mArmor, mGold, mGem: mRuby, mCape,
    mSecondary: mFurTrim, capeStyle: 'royal',
  });

  const tailStem = makeTube({ points: [[0, 0, 0], [0, 0.02, -0.15], [0.05, 0.12, -0.28], [0.07, 0.28, -0.29]], segL: 22, segR: 12, radiusFn: () => 0.028 });
  const tailTuft = transformMesh(makeSculptSphere({ rx: 0.068, ry: 0.095, rz: 0.068, segU: 18, segV: 14 }), { pos: [0.07, 0.325, -0.29], rot: [0.18, 0, -0.15] });
  b.addNode({ name: 'GLionTailMesh', parent: rig.tail, mesh: b.addMesh('GLionTail', [{ mesh: tailStem, material: mFur }, { mesh: tailTuft, material: mMane }]) });

  addStandardAnimations(b, rig, { hasTail: true, tailWagAmp: 0.22 });
  return { builder: b, meta: { id: 'goldlion', name: 'Gold Lion', tier: 'legendary', height: 1.34, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] } };
}

module.exports = { buildShadowPhoenix, buildMoonWolf, buildSamurai, buildThunderTiger, buildGoldLion };
