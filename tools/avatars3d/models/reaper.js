// Sculpted 3D chibi avatar: Reaper (Legendary tier — Void-Hooded Phantom Sovereign)
// Inspired directly by public/avatars/reaper.webp: tattered royal-violet cowl, deep shadow face,
// vivid blazing neon-violet eyes with spectral wisps, ornate gold-iron skull armor, amethyst crystal,
// tall billowing cyan soul flames rising from shoulders, floating cloak, and dramatic Void Scythe!
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeLathe, makeTube, makeBlade, makeGem, makeTorus, makeCapsule,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { paintTexture, mixRgb, fbm } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
const { makeChibiArm, makePauldron } = require('../parts');

function buildReaper() {
  const b = new GlbBuilder('Avatar_Reaper');
  const rig = createChibiRig(b, {
    hipsY: 0.32, torsoY: 0.0, headY: 0.37,
    armPosL: [0.228, 0.258, 0.0], armPosR: [-0.228, 0.258, 0.0],
    legPosL: [0.09, 0.0, 0.0], legPosR: [-0.09, 0.0, 0.0],
    tailPos: [0, 0.06, -0.15],
    accessoryY: 0.32,
    handSocketOffset: [0.068, -0.215, 0.042],
    hover: true,
  });

  const clothTex = b.addTexture(paintTexture(256, 256, (u, v) => {
    const n = fbm(u * 22, v * 22, 3);
    const hi = hexToRgb255('#5e2ca8');
    const mid = hexToRgb255('#28114d');
    const deep = hexToRgb255('#0f081e');
    let col = mixRgb(hi, mid, smoothstep(0.05, 0.55, v));
    col = mixRgb(col, deep, smoothstep(0.50, 0.96, v));
    const weave = (n - 0.5) * 26;
    col = [col[0] + weave, col[1] + weave * 0.6, col[2] + weave * 1.1];
    return [col[0], col[1], col[2], 255];
  }), 'reaper_cloth_tex');

  // Deep electric spectral cyan-blue soul flame texture (calibrated so ACES keeps vivid aqua-cyan glow!)
  const soulTex = b.addTexture(paintTexture(128, 256, (_u, v) => {
    const c0 = hexToRgb255('#005eff');
    const c1 = hexToRgb255('#00d8ff');
    const c2 = hexToRgb255('#a8f4ff');
    let col = mixRgb(c0, c1, smoothstep(0.08, 0.55, v));
    col = mixRgb(col, c2, smoothstep(0.55, 0.96, v));
    return [col[0], col[1], col[2], 255];
  }), 'reaper_soul_tex');

  const mCloth = b.addMaterial({ name: 'ReaperCloth', baseColorTexture: clothTex, roughness: 0.78 });
  const mVoidFace = b.addMaterial({ name: 'ReaperVoidFace', color: '#06030e', roughness: 0.94 });
  const mIron = b.addMaterial({ name: 'ReaperDarkIron', color: '#1b1926', metallic: 0.68, roughness: 0.34 });
  const mGold = b.addMaterial({ name: 'ReaperGoldArmor', color: '#e8b546', metallic: 0.88, roughness: 0.21 });
  // Vivid glowing neon-violet phantom eyes (does not clip to white!)
  const mEyeGlow = b.addMaterial({ name: 'ReaperEyeGlow', color: '#d07cff', emissive: '#a83bff', emissiveIntensity: 1.15, roughness: 0.08 });
  const mEyeCore = b.addMaterial({ name: 'ReaperEyeCore', color: '#f4d9ff', emissive: '#d694ff', emissiveIntensity: 1.15, roughness: 0.08 });
  const mAmethyst = b.addMaterial({ name: 'ReaperAmethyst', color: '#b448ff', emissive: '#8f24ff', emissiveIntensity: 0.95, metallic: 0.18, roughness: 0.10 });
  const mSoulFlame = b.addMaterial({
    name: 'ReaperSoulFlame',
    baseColorTexture: soulTex,
    emissiveTexture: soulTex,
    emissive: '#00b8ff',
    emissiveIntensity: 0.92,
    roughness: 0.24,
  });

  // --- HEAD (overhanging pointed tattered hood + void shadow face + glowing neon-violet eyes & wisps!) ---
  const hood = makeSculptSphere({
    rx: 0.295, ry: 0.285, rz: 0.295, segU: 40, segV: 28,
    deform: ([x, y, z], sx, sy, sz) => {
      if (sy > 0.25) {
        const p = (sy - 0.25) / 0.75;
        y += p * p * 0.125;
        x *= 1 - p * 0.44;
        z += p * 0.050 - p * p * 0.05;
      }
      if (sz > 0.25) {
        const opening = Math.exp(-Math.pow(sx * 2.2, 2) - Math.pow((sy + 0.06) * 2.1, 2));
        z -= opening * 0.168;
        const rim = Math.exp(-Math.pow((Math.hypot(sx * 1.45, (sy + 0.04) * 1.2) - 0.72) / 0.16, 2));
        z += rim * 0.058;
      }
      if (sy < -0.2) {
        const f = (-0.2 - sy) / 0.8;
        const ripple = Math.sin(Math.atan2(sx, sz) * 7) * 0.020 * f;
        x *= 1 + f * 0.14 + ripple;
        z *= 1 + f * 0.10 + ripple;
      }
      return [x, y, z];
    },
  });

  const hoodTrim = makeTube({
    points: [
      [-0.20, -0.18, 0.22],
      [-0.22, -0.02, 0.268],
      [-0.14, 0.16, 0.278],
      [0, 0.33, 0.258],
      [0.14, 0.16, 0.278],
      [0.22, -0.02, 0.268],
      [0.20, -0.18, 0.22],
    ],
    segL: 28, segR: 10, radiusFn: () => 0.017,
  });

  const shadowFace = transformMesh(makeSculptSphere({
    rx: 0.175, ry: 0.195, rz: 0.165, segU: 26, segV: 18,
    deform: ([x, y, z], _sx, sy) => [x * (sy < 0 ? 1 + sy * 0.22 : 1), y, z],
  }), { pos: [0, -0.025, 0.065] });

  // Vivid purple spectral flame-eyes + bright inner pupil streak + sweeping purple aura wisps!
  const eyeOuterL = transformMesh(makeBlade({ length: 0.105, width: 0.052, thickness: 0.022, bendZ: -0.015 }), {
    pos: [0.032, 0.002, 0.236], rot: [0.05, 0.18, -1.24],
  });
  const eyeCoreL = transformMesh(makeBlade({ length: 0.068, width: 0.028, thickness: 0.026, bendZ: -0.01 }), {
    pos: [0.044, 0.008, 0.242], rot: [0.05, 0.18, -1.24],
  });
  const wispL = transformMesh(makeBlade({ length: 0.115, width: 0.034, thickness: 0.016, bendZ: -0.02, curl: 0.02 }), {
    pos: [0.102, 0.032, 0.231], rot: [-0.08, 0.35, -0.92],
  });

  const headMesh = b.addMesh('ReaperHead', [
    { mesh: hood, material: mCloth },
    { mesh: hoodTrim, material: mGold },
    { mesh: shadowFace, material: mVoidFace },
    { mesh: mergeMeshes([eyeOuterL, mirrorX(eyeOuterL), wispL, mirrorX(wispL)]), material: mEyeGlow },
    { mesh: mergeMeshes([eyeCoreL, mirrorX(eyeCoreL)]), material: mEyeCore },
  ]);
  b.addNode({ name: 'ReaperHeadMesh', parent: rig.head, translation: [0, 0.23, 0], mesh: headMesh });

  // --- TORSO + FLOATING TATTERED VOID CLOAK + GOLD ARMOR + TALL CYAN SOUL FLAMES ---
  const cloakProf = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const y = -0.26 + t * 0.635;
    const r = t < 0.55 ? 0.270 - t * 0.118 : 0.205 - (t - 0.55) * 0.16;
    cloakProf.push([Math.max(0.05, r), y]);
  }
  const cloak = makeLathe({
    profile: cloakProf,
    segU: 36,
    ringFn: (theta, t, r, y) => {
      const hem = Math.max(0, 1 - t * 2.2);
      const flare = 1 + hem * 0.24 * Math.sin(theta * 6);
      const yScallop = hem * 0.052 * Math.cos(theta * 6);
      return [r * flare * Math.sin(theta), y + yScallop, r * flare * 0.90 * Math.cos(theta)];
    },
  });

  const cuirass = transformMesh(makeSculptSphere({ rx: 0.198, ry: 0.165, rz: 0.178, segU: 28, segV: 18 }), {
    pos: [0, 0.225, 0.01],
  });
  const goldRib1 = makeTube({
    points: [[-0.16, 0.32, 0.14], [-0.075, 0.23, 0.194], [0, 0.16, 0.204], [0.075, 0.23, 0.194], [0.16, 0.32, 0.14]],
    segL: 18, segR: 10, radiusFn: () => 0.016,
  });
  const goldRib2 = makeTube({
    points: [[-0.18, 0.20, 0.13], [-0.085, 0.125, 0.198], [0, 0.095, 0.208], [0.085, 0.125, 0.198], [0.18, 0.20, 0.13]],
    segL: 18, segR: 10, radiusFn: () => 0.014,
  });
  // Gold hanging gothic chain swags across lower breastplate
  const chainL = makeTube({
    points: [[0.145, 0.22, 0.155], [0.095, 0.145, 0.198], [0.035, 0.155, 0.208]],
    segL: 10, segR: 8, radiusFn: () => 0.009,
  });
  const chestDiamond = transformMesh(makeGem({ rx: 0.046, ry: 0.072, rz: 0.028, sides: 6 }), { pos: [0, 0.225, 0.200] });
  const gemTrim = transformMesh(makeTorus({ R: 0.050, r: 0.011, segU: 18, segV: 8 }), { pos: [0, 0.225, 0.192], rot: [Math.PI * 0.5, 0, 0] });

  const pIronL = transformMesh(makePauldron({ scaleX: 1, width: 0.145, height: 0.115, depth: 0.145 }), { pos: [0.222, 0.292, 0.0], rot: [0, 0, 0.20] });
  const pIronR = mirrorX(pIronL);
  const pGoldL = transformMesh(makePauldron({ scaleX: 1, width: 0.158, height: 0.095, depth: 0.158 }), { pos: [0.230, 0.314, 0.0], rot: [0, 0, 0.22] });
  const pGoldR = mirrorX(pGoldL);
  const pSpikeL = transformMesh(makeBlade({ length: 0.195, width: 0.060, thickness: 0.028, bendZ: -0.02 }), { pos: [0.275, 0.34, 0.0], rot: [0, 0.1, -0.40] });
  const pSpikeR = mirrorX(pSpikeL);

  // Tall billowing spectral cyan soul flames rising from both shoulders (iconic reaper.webp aura!)
  const soul1L = transformMesh(makeBlade({ length: 0.34, width: 0.115, thickness: 0.032, bendZ: -0.04, curl: 0.045 }), {
    pos: [0.225, 0.33, -0.045], rot: [-0.14, 0.18, -0.26],
  });
  const soul2L = transformMesh(makeBlade({ length: 0.28, width: 0.095, thickness: 0.028, bendZ: -0.05, curl: -0.035 }), {
    pos: [0.285, 0.30, -0.065], rot: [-0.20, 0.24, -0.58],
  });
  const soul3L = transformMesh(makeBlade({ length: 0.22, width: 0.075, thickness: 0.024, bendZ: -0.03, curl: 0.025 }), {
    pos: [0.195, 0.34, -0.105], rot: [-0.30, 0.15, -0.15],
  });
  const soulBaseGlow = transformMesh(makeSculptSphere({ rx: 0.16, ry: 0.055, rz: 0.14, segU: 20, segV: 12 }), {
    pos: [0, -0.22, 0],
  });

  const torsoMesh = b.addMesh('ReaperTorso', [
    { mesh: cloak, material: mCloth },
    { mesh: mergeMeshes([cuirass, pIronL, pIronR]), material: mIron },
    { mesh: mergeMeshes([goldRib1, goldRib2, chainL, mirrorX(chainL), gemTrim, pGoldL, pGoldR, pSpikeL, pSpikeR]), material: mGold },
    { mesh: chestDiamond, material: mAmethyst },
    { mesh: mergeMeshes([soul1L, soul2L, soul3L, mirrorX(soul1L), mirrorX(soul2L), mirrorX(soul3L), soulBaseGlow]), material: mSoulFlame },
  ]);
  b.addNode({ name: 'ReaperTorsoMesh', parent: rig.torso, mesh: torsoMesh });

  // --- RELAXED ARMORED PHANTOM ARMS ---
  function makeRpArm(side) {
    const a = makeChibiArm({ len: 0.24, rTop: 0.064, rBot: 0.056, pawColor: true, side, splay: 0.24 });
    const cuff = transformMesh(makeTorus({ R: 0.062, r: 0.015, segU: 18, segV: 8 }), {
      pos: [side * 0.035, -0.155, 0.008], rot: [0.06, 0, side * 0.24],
    });
    return b.addMesh(side > 0 ? 'ReaperArmL' : 'ReaperArmR', [
      { mesh: a.arm, material: mCloth },
      { mesh: a.paw, material: mIron },
      { mesh: cuff, material: mGold },
    ]);
  }
  b.addNode({ name: 'ReaperArmLMesh', parent: rig.armL, mesh: makeRpArm(1) });
  b.addNode({ name: 'ReaperArmRMesh', parent: rig.armR, mesh: makeRpArm(-1) });

  // --- DRAMATIC ORNATE VOID SCYTHE (gripped squarely in right gauntlet, huge crescent blade sweeping outward -X!) ---
  const staff = transformMesh(makeCapsule({ rTop: 0.018, rBot: 0.016, length: 1.06, segU: 14, segV: 10 }), {
    pos: [0, -0.34, 0],
  });
  const collarTop = transformMesh(makeTorus({ R: 0.036, r: 0.014, segU: 16, segV: 8 }), { pos: [0, 0.66, 0] });
  const collarBot = transformMesh(makeTorus({ R: 0.026, r: 0.010, segU: 16, segV: 8 }), { pos: [0, -0.30, 0] });
  const scytheGem = transformMesh(makeGem({ rx: 0.030, ry: 0.048, rz: 0.024, sides: 6 }), { pos: [0, 0.72, 0] });

  // Sweeping crescent scythe blade arcing outward to -X so its silhouette is unmistakable from Front & 3/4!
  const bladeBack = makeTube({
    points: [
      [0.01, 0.67, 0.0],
      [-0.14, 0.73, 0.03],
      [-0.31, 0.67, 0.06],
      [-0.43, 0.50, 0.08],
    ],
    segL: 22, segR: 10,
    radiusFn: (t) => [0.014 * (1 - 0.55 * t), 0.056 * Math.sin(t * Math.PI * 0.85 + 0.24)],
  });
  const bladeEdge = makeTube({
    points: [
      [-0.01, 0.62, 0.01],
      [-0.14, 0.67, 0.04],
      [-0.30, 0.61, 0.07],
      [-0.43, 0.49, 0.085],
    ],
    segL: 22, segR: 8,
    radiusFn: (t) => [0.009 * (1 - 0.5 * t), 0.026 * Math.sin(t * Math.PI * 0.85 + 0.22)],
  });
  const scytheRaw = {
    iron: transformMesh(mergeMeshes([staff, bladeBack]), { rot: [0.10, 0.18, 0.12] }),
    gold: transformMesh(mergeMeshes([collarTop, collarBot]), { rot: [0.10, 0.18, 0.12] }),
    gem: transformMesh(scytheGem, { rot: [0.10, 0.18, 0.12] }),
    edge: transformMesh(bladeEdge, { rot: [0.10, 0.18, 0.12] }),
  };
  const scytheMesh = b.addMesh('ReaperVoidScythe', [
    { mesh: scytheRaw.iron, material: mIron },
    { mesh: scytheRaw.gold, material: mGold },
    { mesh: scytheRaw.gem, material: mAmethyst },
    { mesh: scytheRaw.edge, material: mSoulFlame },
  ]);
  b.addNode({ name: 'ReaperScythe', parent: rig.handSocketR, translation: [-0.01, -0.01, 0.01], mesh: scytheMesh });

  addStandardAnimations(b, rig, { hasTail: false, hasWings: false, hover: true });
  return {
    builder: b,
    meta: { id: 'reaper', name: 'Reaper', tier: 'legendary', height: 1.34, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] },
  };
}

module.exports = { buildReaper };
