// Sculpted 3D chibi avatar: Phoenix (Legendary tier — Blazing Armored Sun-Phoenix)
// Inspired directly by public/avatars/phoenix.webp: fierce golden-beaked firebird with
// rich multi-tiered swept crimson-to-gold plumage crown, fiery glowing eyes, ornate obsidian-gold paladin armor,
// and majestic layered blazing wings!
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeTube, makeBlade, makeGem, makeTorus,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { paintTexture, mixRgb, fbm } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
const { makeChibiTorso, makeChibiArm, makeChibiLeg, makePauldron } = require('../parts');

function buildPhoenix() {
  const b = new GlbBuilder('Avatar_Phoenix');
  const rig = createChibiRig(b, {
    hipsY: 0.275, torsoY: 0.0, headY: 0.375,
    armPosL: [0.225, 0.26, 0.0], armPosR: [-0.225, 0.26, 0.0],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.08, -0.17],
    wingPosL: [0.145, 0.265, -0.145], wingPosR: [-0.145, 0.265, -0.145],
    accessoryY: 0.305,
  });

  const plumTex = b.addTexture(paintTexture(256, 256, (u, v) => {
    const n = fbm(u * 22, v * 30, 3);
    const crim = hexToRgb255('#8b120d');
    const scar = hexToRgb255('#d9380c');
    const gold = hexToRgb255('#ffae22');
    const barb = Math.sin(u * 68 + Math.abs(v - 0.5) * 24) * 0.08;
    let col = mixRgb(scar, crim, smoothstep(0.15, 0.88, v + barb));
    const faceGlow = Math.exp(-Math.pow((u - 0.5) / 0.14, 2) - Math.pow((v - 0.56) / 0.17, 2));
    col = mixRgb(col, gold, faceGlow * 0.72);
    const crown = Math.exp(-Math.pow((u - 0.5) / 0.06, 2) - Math.pow((v - 0.28) / 0.14, 2));
    col = mixRgb(col, hexToRgb255('#ffe259'), crown * 0.85);
    col = [col[0] + (n - 0.5) * 18, col[1] + (n - 0.5) * 12, col[2]];
    return [col[0], col[1], col[2], 255];
  }), 'phoenix_plumage_tex');

  // Rich vivid fire gradient (deep crimson -> blazing orange -> luminous gold tips, calibrated so ACES keeps vivid fire hues!)
  const flameTex = b.addTexture(paintTexture(128, 256, (_u, v) => {
    const root = hexToRgb255('#8f0f0a');
    const mid = hexToRgb255('#ee4b0a');
    const tip = hexToRgb255('#ffd93b');
    let col = mixRgb(root, mid, smoothstep(0.08, 0.52, v));
    col = mixRgb(col, tip, smoothstep(0.52, 0.96, v));
    return [col[0], col[1], col[2], 255];
  }), 'phoenix_flame_tex');

  const mPlumage = b.addMaterial({ name: 'PhoenixPlumage', baseColorTexture: plumTex, roughness: 0.60 });
  const mCrimsonFeather = b.addMaterial({ name: 'PhoenixCrimsonPlume', color: '#a8180e', roughness: 0.55 });
  const mFlame = b.addMaterial({
    name: 'PhoenixFlame',
    baseColorTexture: flameTex,
    emissiveTexture: flameTex,
    emissive: '#ff5e08',
    emissiveIntensity: 0.72,
    roughness: 0.38,
  });
  const mGold = b.addMaterial({ name: 'PhoenixGoldArmor', color: '#f0b83e', metallic: 0.88, roughness: 0.20 });
  const mBeak = b.addMaterial({ name: 'PhoenixGoldBeak', color: '#e6ae3e', metallic: 0.58, roughness: 0.24 });
  const mObsidian = b.addMaterial({ name: 'PhoenixObsidianArmor', color: '#1b1922', metallic: 0.62, roughness: 0.34 });
  const mCrimsonCloth = b.addMaterial({ name: 'PhoenixCrimsonCloth', color: '#8f161b', roughness: 0.72 });
  const mEyeRim = b.addMaterial({ name: 'PhoenixEyeRim', color: '#1a0704', roughness: 0.45 });
  const mEyeGlow = b.addMaterial({ name: 'PhoenixEyeGlow', color: '#ffbf00', emissive: '#ff8800', emissiveIntensity: 1.05, roughness: 0.08 });
  const mRuby = b.addMaterial({ name: 'PhoenixRubyGem', color: '#e81e28', emissive: '#e81818', emissiveIntensity: 0.90, metallic: 0.2, roughness: 0.10 });

  // --- HEAD (sculpted avian warrior head wrapped in 3 overlapping tiers of swept feathers + blazing fire crest!) ---
  const headBase = makeSculptSphere({
    rx: 0.248, ry: 0.238, rz: 0.246, segU: 40, segV: 28,
    deform: ([x, y, z], sx, sy, sz) => {
      const cheekFlare = Math.exp(-Math.pow((sy + 0.10) * 3.0, 2)) * Math.abs(sx) * 0.036;
      x += Math.sign(x) * cheekFlare;
      if (sz > 0.2) {
        const sock = Math.exp(-Math.pow((Math.abs(sx) - 0.35) * 5.2, 2) - Math.pow((sy - 0.02) * 5.5, 2));
        z -= sock * 0.026;
      }
      return [x, y, z];
    },
  });

  // Fierce layered crimson feathered brow crests
  const browL = makeTube({
    points: [[0.012, 0.028, 0.252], [0.095, 0.068, 0.244], [0.195, 0.115, 0.165]],
    segL: 12, segR: 10, radiusFn: (t) => 0.030 * Math.sin(t * Math.PI * 0.82 + 0.22),
  });
  const browR = mirrorX(browL);

  // Proud sharp hooked golden eagle beak!
  const beakTop = makeTube({
    points: [[0, 0.026, 0.215], [0, 0.008, 0.305], [0, -0.044, 0.362], [0, -0.108, 0.344]],
    segL: 18, segR: 12,
    radiusFn: (t) => [0.062 * Math.pow(1 - t * 0.90, 0.78), 0.056 * Math.pow(1 - t * 0.88, 0.78)],
  });
  const beakLow = transformMesh(makeSculptSphere({ rx: 0.038, ry: 0.025, rz: 0.052, segU: 16, segV: 12 }), {
    pos: [0, -0.058, 0.278],
  });

  // Fierce dark-rimmed glowing molten-gold eagle eyes!
  const eyeRimL = transformMesh(makeSculptSphere({ rx: 0.063, ry: 0.046, rz: 0.024, segU: 18, segV: 12 }), {
    pos: [0.094, 0.016, 0.227], rot: [0.05, 0.28, 0.24],
  });
  const eyeL = transformMesh(makeSculptSphere({ rx: 0.049, ry: 0.032, rz: 0.025, segU: 18, segV: 12 }), {
    pos: [0.095, 0.017, 0.237], rot: [0.05, 0.28, 0.24],
  });

  // LAYER 1: Swept dark-crimson layered head plumage hood (covers crown, temples, cheeks & nape so head looks feathered, not bald!)
  const crimsonPlumes = [];
  const hoodSpecs = [
    // Center crown swept backward
    { pos: [0, 0.165, 0.13], rot: [-0.95, 0, 0], len: 0.24, w: 0.14, mirror: false },
    { pos: [0, 0.215, 0.02], rot: [-1.35, 0, 0], len: 0.25, w: 0.15, mirror: false },
    { pos: [0, 0.155, -0.12], rot: [-1.95, 0, 0], len: 0.24, w: 0.16, mirror: false },
    { pos: [0, 0.025, -0.18], rot: [-2.45, 0, 0], len: 0.22, w: 0.16, mirror: false },
    // Side temple & cheek layered swept feathers
    { pos: [0.09, 0.155, 0.11], rot: [-0.88, 0.22, -0.45], len: 0.23, w: 0.11, mirror: true },
    { pos: [0.165, 0.105, 0.06], rot: [-0.65, 0.35, -0.88], len: 0.22, w: 0.11, mirror: true },
    { pos: [0.205, 0.015, 0.03], rot: [-0.45, 0.40, -1.25], len: 0.20, w: 0.10, mirror: true },
    { pos: [0.195, -0.075, 0.04], rot: [-0.25, 0.35, -1.58], len: 0.18, w: 0.095, mirror: true },
    // Back side swept feathers
    { pos: [0.115, 0.165, -0.08], rot: [-1.45, 0.32, -0.50], len: 0.23, w: 0.12, mirror: true },
    { pos: [0.175, 0.065, -0.11], rot: [-1.25, 0.45, -0.95], len: 0.22, w: 0.12, mirror: true },
    { pos: [0.155, -0.055, -0.13], rot: [-1.85, 0.40, -1.30], len: 0.20, w: 0.11, mirror: true },
  ];
  for (const s of hoodSpecs) {
    const fl = transformMesh(makeBlade({ length: s.len, width: s.w, thickness: 0.042, bendZ: -0.04 }), {
      pos: s.pos, rot: s.rot,
    });
    crimsonPlumes.push(fl);
    if (s.mirror) crimsonPlumes.push(mirrorX(fl));
  }

  // LAYER 2: Blazing Golden-Orange Flame Crest sweeping upward & backward (like the blazing fire crown in phoenix.webp!)
  const flames = [];
  flames.push(
    transformMesh(makeBlade({ length: 0.30, width: 0.115, thickness: 0.036, bendZ: -0.06, curl: 0.03 }), { pos: [0, 0.185, 0.07], rot: [-0.18, 0, 0] }),
    transformMesh(makeBlade({ length: 0.26, width: 0.105, thickness: 0.032, bendZ: -0.08 }), { pos: [0, 0.205, -0.04], rot: [-0.52, 0, 0] }),
  );
  const crownSpecs = [
    { pos: [0.088, 0.190, 0.04], rot: [-0.24, 0.18, -0.34], len: 0.27, w: 0.096 },
    { pos: [0.165, 0.145, 0.00], rot: [-0.26, 0.26, -0.68], len: 0.26, w: 0.092 },
    { pos: [0.215, 0.065, -0.03], rot: [-0.22, 0.32, -1.04], len: 0.24, w: 0.088 },
    { pos: [0.220, -0.025, -0.03], rot: [-0.15, 0.35, -1.38], len: 0.20, w: 0.080 },
    { pos: [0.105, 0.165, -0.10], rot: [-0.62, 0.22, -0.36], len: 0.24, w: 0.094 },
    { pos: [0.170, 0.060, -0.14], rot: [-0.55, 0.38, -0.82], len: 0.23, w: 0.088 },
  ];
  for (const f of crownSpecs) {
    const fl = transformMesh(makeBlade({ length: f.len, width: f.w, thickness: 0.030, bendZ: -0.055, curl: 0.025 }), {
      pos: f.pos, rot: f.rot,
    });
    flames.push(fl, mirrorX(fl));
  }

  // Fiery neck chest-feather tuft peeking above armor gorget!
  const neckBlaze = transformMesh(makeBlade({ length: 0.16, width: 0.14, thickness: 0.045, bendZ: 0.02 }), {
    pos: [0, -0.15, 0.12], rot: [Math.PI - 0.25, 0, 0],
  });

  const headMesh = b.addMesh('PhoenixHead', [
    { mesh: mergeMeshes([headBase, browL, browR]), material: mPlumage },
    { mesh: mergeMeshes(crimsonPlumes), material: mCrimsonFeather },
    { mesh: mergeMeshes([beakTop, beakLow]), material: mBeak },
    { mesh: mergeMeshes([eyeRimL, mirrorX(eyeRimL)]), material: mEyeRim },
    { mesh: mergeMeshes([eyeL, mirrorX(eyeL)]), material: mEyeGlow },
    { mesh: mergeMeshes([...flames, neckBlaze]), material: mFlame },
  ]);
  b.addNode({ name: 'PhoenixHeadMesh', parent: rig.head, translation: [0, 0.228, 0], mesh: headMesh });

  // --- TORSO (ornate dark-obsidian breastplate + gold filigree + ruby gem + winged pauldrons) ---
  const torsoBase = makeChibiTorso({ height: 0.375, rBelly: 0.215, rChest: 0.192, rNeck: 0.125, baseDrop: 0.055 });
  const collarGold = transformMesh(makeTorus({ R: 0.162, r: 0.026, segU: 28, segV: 12 }), { pos: [0, 0.338, 0.005] });
  const trimV1 = makeTube({
    points: [[-0.148, 0.315, 0.155], [-0.066, 0.225, 0.206], [0, 0.165, 0.218], [0.066, 0.225, 0.206], [0.148, 0.315, 0.155]],
    segL: 18, segR: 10, radiusFn: () => 0.017,
  });
  const trimV2 = makeTube({
    points: [[-0.170, 0.185, 0.152], [-0.076, 0.115, 0.210], [0, 0.085, 0.222], [0.076, 0.115, 0.210], [0.170, 0.185, 0.152]],
    segL: 18, segR: 10, radiusFn: () => 0.015,
  });
  const waistBelt = transformMesh(makeTorus({ R: 0.210, r: 0.026, segU: 30, segV: 12 }), { pos: [0, 0.050, 0] });
  const chestGem = transformMesh(makeGem({ rx: 0.044, ry: 0.066, rz: 0.028, sides: 6 }), { pos: [0, 0.232, 0.216] });
  const gemFrame = transformMesh(makeTorus({ R: 0.046, r: 0.011, segU: 18, segV: 8 }), { pos: [0, 0.232, 0.208], rot: [Math.PI * 0.5, 0, 0] });

  const pObsL = transformMesh(makePauldron({ scaleX: 1, width: 0.142, height: 0.112, depth: 0.142 }), { pos: [0.222, 0.295, 0.0], rot: [0, 0, 0.18] });
  const pObsR = mirrorX(pObsL);
  const pGoldRimL = transformMesh(makePauldron({ scaleX: 1, width: 0.154, height: 0.094, depth: 0.154 }), { pos: [0.230, 0.314, 0.0], rot: [0, 0, 0.20] });
  const pGoldRimR = mirrorX(pGoldRimL);
  const pFinL = transformMesh(makeBlade({ length: 0.17, width: 0.072, thickness: 0.024, bendZ: -0.02 }), { pos: [0.268, 0.34, 0.0], rot: [0, 0.12, -0.56] });
  const pFinR = mirrorX(pFinL);

  const tunicFront = transformMesh(makeBlade({ length: 0.18, width: 0.17, thickness: 0.026, bendZ: 0.025 }), { pos: [0, 0.055, 0.172], rot: [Math.PI - 0.14, 0, 0] });
  const tunicBack = transformMesh(makeBlade({ length: 0.24, width: 0.26, thickness: 0.028, bendZ: -0.03 }), { pos: [0, 0.075, -0.178], rot: [Math.PI + 0.18, 0, 0] });

  const torsoMesh = b.addMesh('PhoenixTorso', [
    { mesh: mergeMeshes([torsoBase, pObsL, pObsR]), material: mObsidian },
    { mesh: mergeMeshes([collarGold, trimV1, trimV2, waistBelt, gemFrame, pGoldRimL, pGoldRimR, pFinL, pFinR]), material: mGold },
    { mesh: chestGem, material: mRuby },
    { mesh: mergeMeshes([tunicFront, tunicBack]), material: mCrimsonCloth },
  ]);
  b.addNode({ name: 'PhoenixTorsoMesh', parent: rig.torso, mesh: torsoMesh });

  // --- ARMORED GAUNTLET ARMS (relaxed heroic stance) ---
  function makePxArm(side) {
    const a = makeChibiArm({ len: 0.24, rTop: 0.066, rBot: 0.058, pawColor: true, side, splay: 0.24 });
    const cuff = transformMesh(makeTorus({ R: 0.062, r: 0.015, segU: 20, segV: 10 }), {
      pos: [side * 0.035, -0.155, 0.008], rot: [0.06, 0, side * 0.24],
    });
    return b.addMesh(side > 0 ? 'PhoenixArmL' : 'PhoenixArmR', [
      { mesh: a.arm, material: mObsidian },
      { mesh: mergeMeshes([a.paw, cuff]), material: mGold },
    ]);
  }
  b.addNode({ name: 'PhoenixArmLMesh', parent: rig.armL, mesh: makePxArm(1) });
  b.addNode({ name: 'PhoenixArmRMesh', parent: rig.armR, mesh: makePxArm(-1) });

  // --- SEAMLESS ARMORED GREAVE LEGS ---
  const { leg: legGeo, foot: footGeo } = makeChibiLeg({ hipHeight: 0.275, rThigh: 0.086, rAnkle: 0.068, footLen: 0.130, footW: 0.084, footH: 0.058 });
  const kneeGold = transformMesh(makeSculptSphere({ rx: 0.044, ry: 0.048, rz: 0.032, segU: 16, segV: 10 }), { pos: [0, -0.115, 0.074] });
  const bootTrim = transformMesh(makeTorus({ R: 0.074, r: 0.013, segU: 18, segV: 8 }), { pos: [0, -0.200, 0.012] });
  const legMesh = b.addMesh('PhoenixLeg', [
    { mesh: mergeMeshes([legGeo, footGeo]), material: mObsidian },
    { mesh: mergeMeshes([kneeGold, bootTrim]), material: mGold },
  ]);
  b.addNode({ name: 'PhoenixLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'PhoenixLegRMesh', parent: rig.legR, mesh: legMesh });

  // --- GRAND SWEEPING BLAZING FIREBIRD WINGS (2 layered rows: inner crimson + outer blazing gold-orange!) ---
  function makePhoenixWing(side) {
    const s = side;
    const outerFeathers = [];
    const innerFeathers = [];
    const outerSpecs = [
      { pos: [s * 0.03, 0.06, 0], rot: [0.16, -s * 0.32, -s * 0.54], len: 0.54, w: 0.132 },
      { pos: [s * 0.05, 0.02, -0.01], rot: [0.12, -s * 0.28, -s * 0.86], len: 0.52, w: 0.125 },
      { pos: [s * 0.06, -0.02, -0.01], rot: [0.06, -s * 0.24, -s * 1.18], len: 0.45, w: 0.115 },
      { pos: [s * 0.05, -0.06, -0.01], rot: [0.0, -s * 0.20, -s * 1.50], len: 0.37, w: 0.102 },
      { pos: [s * 0.04, -0.10, -0.01], rot: [-0.04, -s * 0.16, -s * 1.82], len: 0.28, w: 0.090 },
    ];
    for (const f of outerSpecs) {
      outerFeathers.push(transformMesh(makeBlade({ length: f.len, width: f.w, thickness: 0.028, bendZ: -0.06, curl: 0.03 }), {
        pos: f.pos, rot: f.rot,
      }));
      innerFeathers.push(transformMesh(makeBlade({ length: f.len * 0.62, width: f.w * 0.92, thickness: 0.030, bendZ: -0.03 }), {
        pos: [f.pos[0], f.pos[1], f.pos[2] + 0.018], rot: f.rot,
      }));
    }
    const wingClasp = transformMesh(makeSculptSphere({ rx: 0.066, ry: 0.072, rz: 0.048, segU: 16, segV: 12 }), {
      pos: [s * 0.02, 0.02, 0.012],
    });
    return b.addMesh(side > 0 ? 'PhoenixWingL' : 'PhoenixWingR', [
      { mesh: mergeMeshes(outerFeathers), material: mFlame },
      { mesh: mergeMeshes(innerFeathers), material: mCrimsonFeather },
      { mesh: wingClasp, material: mGold },
    ]);
  }
  b.addNode({ name: 'PhoenixWingLMesh', parent: rig.wingL, mesh: makePhoenixWing(1) });
  b.addNode({ name: 'PhoenixWingRMesh', parent: rig.wingR, mesh: makePhoenixWing(-1) });

  // --- FIERY PLUMED TAIL FEATHERS ---
  const tCenter = transformMesh(makeBlade({ length: 0.38, width: 0.11, thickness: 0.026, bendZ: -0.06, curl: 0.03 }), { pos: [0, 0.0, 0], rot: [-1.22, 0, 0] });
  const tSideL = transformMesh(makeBlade({ length: 0.32, width: 0.090, thickness: 0.024, bendZ: -0.05 }), { pos: [0.05, -0.01, 0], rot: [-1.30, 0.28, -0.22] });
  const tailMesh = b.addMesh('PhoenixTail', [{ mesh: mergeMeshes([tCenter, tSideL, mirrorX(tSideL)]), material: mFlame }]);
  b.addNode({ name: 'PhoenixTailMesh', parent: rig.tail, mesh: tailMesh });

  addStandardAnimations(b, rig, { hasTail: true, hasWings: true, tailWagAmp: 0.16, wingFlapAmp: 0.26 });
  return {
    builder: b,
    meta: { id: 'phoenix', name: 'Phoenix', tier: 'legendary', height: 1.32, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] },
  };
}

module.exports = { buildPhoenix };
