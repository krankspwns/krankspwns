// Sculpted 3D chibi avatar: Dragon (Shop/Premium tier — Emerald Hatchling Dragon)
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  createMesh, pushVert, recomputeNormals,
  makeSculptSphere, makeTube, makeBlade,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { makeCoatTexture, makeEyeTexture, mixRgb, paintTexture } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
const {
  makeChibiHead, makeChibiTorso, makeChibiArm, makeChibiLeg, makeEyePair,
} = require('../parts');

// Smooth continuous scalloped bat-wing membrane spanning cleanly between wing spar and tips!
function makeBatWingMembrane(side) {
  const m = createMesh();
  const segU = 18, segV = 10;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = top spar, 1 = scalloped trailing edge
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 = shoulder root, 1 = outer wing tip
      // Top leading spar curve
      const topX = side * (0.02 + u * 0.37);
      const topY = 0.01 + Math.sin(u * Math.PI * 0.82) * 0.21 - Math.max(0, u - 0.7) * 0.16;
      const topZ = -0.01 - u * 0.11;
      // Scalloped bat-wing bottom edge (3 arches between shoulder, rib1, rib2, tip)
      const scallop = Math.abs(Math.sin(u * Math.PI * 3)) * 0.055;
      const botX = side * (0.01 + u * 0.35);
      const botY = -0.14 + u * 0.05 + scallop;
      const botZ = -0.02 - u * 0.13 + Math.sin(u * Math.PI) * 0.03;
      // Smooth curved billowing membrane
      const billow = Math.sin(v * Math.PI) * Math.sin(u * Math.PI) * 0.028;
      const px = topX + (botX - topX) * v;
      const py = topY + (botY - topY) * v;
      const pz = topZ + (botZ - topZ) * v - billow;
      pushVert(m, [px, py, pz], [0, 0, 1], [u, v]);
    }
  }
  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      if (side > 0) {
        m.indices.push(a, c, b); m.indices.push(b, c, d);
      } else {
        m.indices.push(a, b, c); m.indices.push(b, d, c);
      }
    }
  }
  return recomputeNormals(m);
}

function buildDragon(ocean = false) {
  const b = new GlbBuilder('Avatar_Dragon');
  const rig = createChibiRig(b, {
    hipsY: 0.258, torsoY: 0.0, headY: 0.355,
    armPosL: [0.20, 0.25, 0.018], armPosR: [-0.20, 0.25, 0.018],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.07, -0.17],
    wingPosL: [0.125, 0.245, -0.145], wingPosR: [-0.125, 0.245, -0.145],
    accessoryY: 0.265,
  });

  const scaleDark = hexToRgb255(ocean ? '#081942' : '#156e3c');
  const scaleHi = hexToRgb255(ocean ? '#57ffe4' : '#a5f2ac');
  const scaleTex = b.addTexture(makeCoatTexture({
    topHex: ocean ? '#10dec7' : '#7de08e', botHex: ocean ? '#153275' : '#1f9152', furAmp: 6,
    markings: (col, u, v) => {
      const sx = u * 18, sy = v * 14;
      const row = Math.floor(sy);
      const fx = ((sx + (row % 2) * 0.5) % 1 + 1) % 1 - 0.5;
      const fy = (sy % 1 + 1) % 1 - 0.5;
      const d = Math.hypot(fx, fy * 1.1);
      const rim = smoothstep(0.36, 0.48, d) * (1 - smoothstep(0.48, 0.55, d));
      const spec = 1 - smoothstep(0.0, 0.28, Math.hypot(fx, fy + 0.14));
      col = mixRgb(col, scaleDark, rim * 0.40);
      col = mixRgb(col, scaleHi, spec * 0.16);
      return col;
    },
  }), 'dragon_scale_tex');

  const hornTex = b.addTexture(paintTexture(64, 128, (_u, v) => {
    const base = mixRgb(hexToRgb255('#fff3be'), hexToRgb255('#ce8e1a'), smoothstep(0.05, 0.95, v));
    const ridge = Math.pow(Math.sin(v * Math.PI * 12) * 0.5 + 0.5, 2) * 0.18;
    const col = mixRgb(base, hexToRgb255('#8c590a'), ridge);
    return [col[0], col[1], col[2], 255];
  }), 'dragon_horn_tex');

  // Rich fiery-gold dragon slit eyes with crisp dark outer ring!
  const eyeTex = b.addTexture(makeEyeTexture({
    irisHex: '#d97706', irisLightHex: '#ffdf3b', pupilHex: '#120802',
    slit: true, glow: true, fullIris: true,
  }), 'dragon_eye_tex');

  const mScale = b.addMaterial({ name: 'DragonScale', baseColorTexture: scaleTex, roughness: 0.48, metallic: 0.06 });
  const mDarkCrest = b.addMaterial({ name: 'DragonCrest', color: ocean ? '#0c3872' : '#146b3b', roughness: 0.46 });
  const mBelly = b.addMaterial({ name: 'DragonBelly', color: ocean ? '#b2fff8' : '#d8f9c8', roughness: 0.62 });
  const mHorn = b.addMaterial({ name: 'DragonHorn', baseColorTexture: hornTex, roughness: 0.36, metallic: 0.12 });
  const mWingMem = b.addMaterial({ name: 'DragonWingMembrane', color: ocean ? '#29dec5' : '#f2b138', roughness: 0.48, doubleSided: true });
  const mEye = b.addMaterial({ name: 'DragonEye', baseColorTexture: eyeTex, emissive: '#e08900', emissiveIntensity: 0.24, roughness: 0.08 });
  const mNostril = b.addMaterial({ name: 'DragonNostril', color: '#144c2d', roughness: 0.65 });
  const mFang = b.addMaterial({ name: 'DragonFang', color: '#ffffff', roughness: 0.22 });

  // --- HEAD ---
  const headBase = makeChibiHead({ rx: 0.278, ry: 0.246, rz: 0.265, cheekPuff: 0.038, snoutBulge: 0.048, brow: 0.022 });
  const snout = transformMesh(makeSculptSphere({
    rx: 0.145, ry: 0.082, rz: 0.115, segU: 26, segV: 18,
    deform: ([x, y, z], _sx, sy, sz) => [x * (1 - Math.max(0, sz) * 0.16), y * (sy < 0 ? 0.85 : 1.0), z],
  }), { pos: [0, -0.056, 0.214] });
  const snoutUnder = transformMesh(makeSculptSphere({ rx: 0.120, ry: 0.056, rz: 0.095, segU: 20, segV: 14 }), {
    pos: [0, -0.085, 0.217],
  });

  const browL = makeTube({
    points: [[0.042, 0.075, 0.248], [0.105, 0.088, 0.242], [0.168, 0.066, 0.212]],
    segL: 10, segR: 8, radiusFn: (t) => 0.022 * Math.sin(t * Math.PI * 0.85 + 0.25),
  });
  const browR = mirrorX(browL);

  const hornL = makeTube({
    points: [[0.115, 0.175, 0.02], [0.175, 0.285, -0.03], [0.225, 0.375, -0.105], [0.205, 0.425, -0.155]],
    segL: 20, segR: 12, radiusFn: (t) => 0.042 * Math.pow(1 - t * 0.86, 0.85),
  });
  const hornR = mirrorX(hornL);

  const earFinL = transformMesh(makeBlade({ length: 0.155, width: 0.078, thickness: 0.028, bendZ: -0.035 }), {
    pos: [0.248, 0.015, -0.015], rot: [0.10, -0.25, -1.28],
  });
  const earFinR = mirrorX(earFinL);

  const headSpikes = [
    transformMesh(makeBlade({ length: 0.115, width: 0.045, thickness: 0.026, bendZ: -0.03 }), { pos: [0, 0.215, 0.04], rot: [-0.25, 0, 0] }),
    transformMesh(makeBlade({ length: 0.125, width: 0.048, thickness: 0.028, bendZ: -0.035 }), { pos: [0, 0.195, -0.055], rot: [-0.62, 0, 0] }),
    transformMesh(makeBlade({ length: 0.105, width: 0.042, thickness: 0.025, bendZ: -0.03 }), { pos: [0, 0.135, -0.145], rot: [-1.05, 0, 0] }),
  ];

  const nosL = transformMesh(makeSculptSphere({ rx: 0.017, ry: 0.012, rz: 0.014, segU: 12, segV: 8 }), { pos: [0.048, -0.025, 0.314], rot: [0, 0.25, 0.2] });
  const nosR = mirrorX(nosL);
  const smile = makeTube({
    points: [[-0.085, -0.075, 0.287], [-0.042, -0.092, 0.314], [0, -0.095, 0.320], [0.042, -0.092, 0.314], [0.085, -0.075, 0.287]],
    segL: 16, segR: 8, radiusFn: () => 0.0065,
  });
  const fangL = transformMesh(makeBlade({ length: 0.038, width: 0.022, thickness: 0.016 }), {
    pos: [0.048, -0.090, 0.312], rot: [Math.PI + 0.12, 0, 0],
  });
  const fangR = mirrorX(fangL);

  const eyes = makeEyePair({ x: 0.106, y: 0.024, z: 0.232, rx: 0.056, ry: 0.060, rz: 0.036, tiltY: 0.25 });

  const headMesh = b.addMesh('DragonHead', [
    { mesh: mergeMeshes([headBase, snout, browL, browR]), material: mScale },
    { mesh: snoutUnder, material: mBelly },
    { mesh: mergeMeshes([hornL, hornR]), material: mHorn },
    { mesh: mergeMeshes([earFinL, earFinR, ...headSpikes]), material: mDarkCrest },
    { mesh: eyes, material: mEye },
    { mesh: mergeMeshes([nosL, nosR, smile]), material: mNostril },
    { mesh: mergeMeshes([fangL, fangR]), material: mFang },
  ]);
  b.addNode({ name: 'DragonHeadMesh', parent: rig.head, translation: [0, 0.228, 0], mesh: headMesh });

  // --- TORSO (seamless plush pear + segmented cream belly plates) ---
  const torsoBase = makeChibiTorso({ height: 0.368, rBelly: 0.220, rChest: 0.174, rNeck: 0.118, baseDrop: 0.055 });
  const bellyPlates = [];
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const py = 0.065 + t * 0.205;
    const w = 0.128 * (1 - 0.22 * Math.abs(t - 0.35));
    const pz = 0.168 + Math.sin(t * Math.PI) * 0.032;
    bellyPlates.push(transformMesh(makeSculptSphere({ rx: w, ry: 0.027, rz: 0.046, segU: 20, segV: 10 }), {
      pos: [0, py, pz],
    }));
  }
  const backSpikes = [
    transformMesh(makeBlade({ length: 0.085, width: 0.036, thickness: 0.022 }), { pos: [0, 0.27, -0.155], rot: [-1.45, 0, 0] }),
    transformMesh(makeBlade({ length: 0.090, width: 0.038, thickness: 0.022 }), { pos: [0, 0.17, -0.185], rot: [-1.62, 0, 0] }),
  ];
  const torsoMesh = b.addMesh('DragonTorso', [
    { mesh: torsoBase, material: mScale },
    { mesh: mergeMeshes(bellyPlates), material: mBelly },
    { mesh: mergeMeshes(backSpikes), material: mDarkCrest },
  ]);
  b.addNode({ name: 'DragonTorsoMesh', parent: rig.torso, mesh: torsoMesh });

  // --- RELAXED ARMS & SEAMLESS CLAWED LEGS ---
  const armL = makeChibiArm({ len: 0.225, rTop: 0.066, rBot: 0.056, side: 1, splay: 0.26 });
  const armR = makeChibiArm({ len: 0.225, rTop: 0.066, rBot: 0.056, side: -1, splay: 0.26 });
  b.addNode({ name: 'DragonArmLMesh', parent: rig.armL, mesh: b.addMesh('DragonArmL', [{ mesh: armL.arm, material: mScale }]) });
  b.addNode({ name: 'DragonArmRMesh', parent: rig.armR, mesh: b.addMesh('DragonArmR', [{ mesh: armR.arm, material: mScale }]) });

  const { leg: legGeo, foot: footGeo } = makeChibiLeg({ hipHeight: 0.258, rThigh: 0.088, rAnkle: 0.070, footLen: 0.128, footW: 0.084, footH: 0.056 });
  const claws = [-0.036, 0, 0.036].map((cx) => transformMesh(makeBlade({ length: 0.042, width: 0.022, thickness: 0.018 }), {
    pos: [cx, -0.238, 0.145], rot: [1.45, 0, 0],
  }));
  const legMesh = b.addMesh('DragonLeg', [
    { mesh: mergeMeshes([legGeo, footGeo]), material: mScale },
    { mesh: mergeMeshes(claws), material: mFang },
  ]);
  b.addNode({ name: 'DragonLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'DragonLegRMesh', parent: rig.legR, mesh: legMesh });

  // --- CONTINUOUS SCALLOPED BAT-STYLE DRAGON WINGS ---
  function makeDragonWing(side) {
    const s = side;
    const sparTop = makeTube({
      points: [[s * 0.02, 0.01, -0.01], [s * 0.15, 0.15, -0.05], [s * 0.29, 0.21, -0.09], [s * 0.39, 0.12, -0.12]],
      segL: 16, segR: 10, radiusFn: (t) => 0.023 * (1 - 0.52 * t),
    });
    const rib1 = makeTube({
      points: [[s * 0.14, 0.14, -0.045], [s * 0.13, -0.12, -0.06]],
      segL: 10, segR: 8, radiusFn: (t) => 0.015 * (1 - 0.5 * t),
    });
    const rib2 = makeTube({
      points: [[s * 0.27, 0.20, -0.085], [s * 0.25, -0.10, -0.10]],
      segL: 10, segR: 8, radiusFn: (t) => 0.015 * (1 - 0.5 * t),
    });
    const rib3 = makeTube({
      points: [[s * 0.38, 0.12, -0.118], [s * 0.36, -0.09, -0.14]],
      segL: 10, segR: 8, radiusFn: (t) => 0.013 * (1 - 0.5 * t),
    });
    const mem = makeBatWingMembrane(s);
    return b.addMesh(side > 0 ? 'DragonWingL' : 'DragonWingR', [
      { mesh: mergeMeshes([sparTop, rib1, rib2, rib3]), material: mDarkCrest },
      { mesh: mem, material: mWingMem },
    ]);
  }
  b.addNode({ name: 'DragonWingLMesh', parent: rig.wingL, mesh: makeDragonWing(1) });
  b.addNode({ name: 'DragonWingRMesh', parent: rig.wingR, mesh: makeDragonWing(-1) });

  // --- THICK SPIKED DRAGON TAIL ---
  const tailBody = makeTube({
    points: [
      [0, 0.0, 0.0],
      [0, -0.01, -0.16],
      [0.04, 0.04, -0.34],
      [0.09, 0.16, -0.46],
      [0.06, 0.27, -0.49],
    ],
    segL: 26, segR: 16,
    radiusFn: (t) => 0.088 * Math.pow(1 - t * 0.78, 0.9),
  });
  const tailSpikes = [
    transformMesh(makeBlade({ length: 0.085, width: 0.036, thickness: 0.022 }), { pos: [0.01, 0.06, -0.18], rot: [-0.45, 0, 0] }),
    transformMesh(makeBlade({ length: 0.080, width: 0.034, thickness: 0.020 }), { pos: [0.04, 0.10, -0.31], rot: [-0.30, 0, 0] }),
    transformMesh(makeBlade({ length: 0.095, width: 0.058, thickness: 0.022 }), { pos: [0.06, 0.26, -0.49], rot: [0.25, 0, -0.2] }),
  ];
  const tailMesh = b.addMesh('DragonTail', [
    { mesh: tailBody, material: mScale },
    { mesh: mergeMeshes(tailSpikes), material: mDarkCrest },
  ]);
  b.addNode({ name: 'DragonTailMesh', parent: rig.tail, mesh: tailMesh });

  addStandardAnimations(b, rig, { hasTail: true, hasWings: true, tailWagAmp: 0.22, wingFlapAmp: 0.24 });
  return {
    builder: b,
    meta: { id: 'dragon', name: 'Dragon', tier: 'shop', height: 1.22, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] },
  };
}

module.exports = { buildDragon };
