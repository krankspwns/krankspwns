// Sculpted 3D chibi avatar: Cat (Free tier — Golden Tabby Kitty)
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
  makeChibiArm, makeChibiLeg, makeEyePair, makeBlushPair,
  makeScarf, makeCuteMouth,
} = require('../parts');

function buildCat() {
  const b = new GlbBuilder('Avatar_Cat');
  const rig = createChibiRig(b, {
    hipsY: 0.255, torsoY: 0.0, headY: 0.35,
    armPosL: [0.195, 0.255, 0.012], armPosR: [-0.195, 0.255, 0.012],
    legPosL: [0.098, 0.0, 0.0], legPosR: [-0.098, 0.0, 0.0],
    tailPos: [0, 0.065, -0.175], accessoryY: 0.255,
  });

  const stripeCol = hexToRgb255('#b85412');
  const creamCol = hexToRgb255('#fff5e4');
  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#ffc57d', botHex: '#e97e24', furAmp: 9,
    markings: (col, u, v) => {
      const du = u - 0.5;
      const inFh = smoothstep(0.11, 0.16, v) * (1 - smoothstep(0.32, 0.37, v));
      const sCenter = Math.exp(-Math.pow(du / 0.013, 2));
      const sSideL = Math.exp(-Math.pow((du - 0.042 + (v - 0.18) * 0.08) / 0.012, 2));
      const sSideR = Math.exp(-Math.pow((du + 0.042 - (v - 0.18) * 0.08) / 0.012, 2));
      col = mixRgb(col, stripeCol, Math.min(1, (sCenter + sSideL + sSideR) * inFh) * 0.85);

      const ad = Math.abs(du);
      const inCk = smoothstep(0.15, 0.19, ad) * (1 - smoothstep(0.27, 0.31, ad));
      const ck1 = Math.exp(-Math.pow((v - 0.53) / 0.016, 2));
      const ck2 = Math.exp(-Math.pow((v - 0.60) / 0.016, 2));
      col = mixRgb(col, stripeCol, Math.min(1, (ck1 + ck2) * inCk) * 0.78);

      const back = Math.max(1 - smoothstep(0.06, 0.18, u), smoothstep(0.82, 0.94, u));
      const bk1 = Math.exp(-Math.pow((v - 0.38) / 0.025, 2));
      const bk2 = Math.exp(-Math.pow((v - 0.52) / 0.025, 2));
      col = mixRgb(col, stripeCol, Math.min(1, (bk1 + bk2) * back) * 0.55);

      const muz = Math.exp(-Math.pow(du / 0.105, 2) - Math.pow((v - 0.67) / 0.11, 2));
      col = mixRgb(col, creamCol, smoothstep(0.25, 0.72, muz) * 0.92);
      return col;
    },
  }), 'cat_head_tex');

  const tailTex = b.addTexture(paintTexture(128, 256, (_u, v) => {
    const base = mixRgb(hexToRgb255('#f29c44'), hexToRgb255('#e57820'), v);
    const band = Math.pow(Math.max(0, Math.sin(v * Math.PI * 9)), 4);
    let col = mixRgb(base, stripeCol, band * 0.78);
    col = mixRgb(col, creamCol, smoothstep(0.86, 0.96, v));
    return [col[0], col[1], col[2], 255];
  }), 'cat_tail_tex');

  const eyeTex = b.addTexture(makeEyeTexture({
    irisHex: '#24150d', irisLightHex: '#945724', pupilHex: '#0d0704', fullIris: true,
  }), 'cat_eye_tex');

  const mHeadFur = b.addMaterial({ name: 'CatHeadFur', baseColorTexture: headTex, roughness: 0.74 });
  const mBodyFur = b.addMaterial({ name: 'CatBodyFur', color: '#f29b45', roughness: 0.76 });
  const mTailFur = b.addMaterial({ name: 'CatTailFur', baseColorTexture: tailTex, roughness: 0.74 });
  const mEarOuter = b.addMaterial({ name: 'CatEarOuter', color: '#ea8126', roughness: 0.72 });
  const mEarInner = b.addMaterial({ name: 'CatEarInner', color: '#ffadc0', roughness: 0.68 });
  const mCream = b.addMaterial({ name: 'CatCream', color: '#fff5e4', roughness: 0.78 });
  const mNose = b.addMaterial({ name: 'CatNose', color: '#ff7894', roughness: 0.32 });
  const mMouth = b.addMaterial({ name: 'CatMouth', color: '#7a3524', roughness: 0.55 });
  const mBlush = b.addMaterial({ name: 'CatBlush', color: '#ff8da4', roughness: 0.75 });
  const mWhisker = b.addMaterial({ name: 'CatWhisker', color: '#fff9ef', roughness: 0.45 });
  const mEye = b.addMaterial({ name: 'CatEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mScarf = b.addMaterial({ name: 'CatScarf', color: '#2b8f9c', roughness: 0.80 });
  const mGold = b.addMaterial({ name: 'CatBellGold', color: '#ffd354', metallic: 0.86, roughness: 0.22 });

  // --- HEAD ---
  const headBase = makeChibiHead({ rx: 0.288, ry: 0.250, rz: 0.258, cheekPuff: 0.038, snoutBulge: 0.024 });

  // Cute tiny fur tuft atop crown
  const crownTuft = transformMesh(makeBlade({ length: 0.075, width: 0.044, thickness: 0.024, bendZ: -0.02 }), {
    pos: [0.008, 0.232, 0.015], rot: [-0.22, 0, -0.20],
  });

  const earOutL = transformMesh(makeSculptEar({ width: 0.148, height: 0.215, depth: 0.088, tipRound: 0.18, scoop: 0.48, curveBack: 0.028 }), {
    pos: [0.166, 0.155, 0.01], rot: [0.06, 0.16, -0.34],
  });
  const earOutR = mirrorX(earOutL);
  const earInL = transformMesh(makeSculptEar({ width: 0.098, height: 0.148, depth: 0.038, tipRound: 0.20, scoop: 0.22, curveBack: 0.018 }), {
    pos: [0.164, 0.168, 0.028], rot: [0.08, 0.16, -0.34],
  });
  const earInR = mirrorX(earInL);

  const padL = transformMesh(makeSculptSphere({ rx: 0.058, ry: 0.042, rz: 0.044, segU: 20, segV: 14 }), {
    pos: [0.037, -0.058, 0.244],
  });
  const padR = mirrorX(padL);
  const chin = transformMesh(makeSculptSphere({ rx: 0.050, ry: 0.034, rz: 0.038, segU: 16, segV: 12 }), {
    pos: [0, -0.092, 0.230],
  });

  const nose = transformMesh(makeSculptSphere({
    rx: 0.028, ry: 0.020, rz: 0.020, segU: 18, segV: 12,
    deform: ([x, y, z], _sx, sy) => [x * (0.78 + 0.35 * sy), y, z],
  }), { pos: [0, -0.034, 0.281] });

  const mouth = makeCuteMouth({ y: -0.068, z: 0.281, width: 0.054, drop: 0.017, r: 0.0062 });
  // Big warm glossy chibi eyes!
  const eyes = makeEyePair({ x: 0.106, y: 0.018, z: 0.232, rx: 0.054, ry: 0.060, rz: 0.036, tiltY: 0.24 });
  const blush = makeBlushPair({ x: 0.178, y: -0.048, z: 0.206, rx: 0.042, ry: 0.024, rz: 0.012, tiltY: 0.56 });

  const w1L = makeTube({
    points: [[0.145, -0.042, 0.228], [0.235, -0.034, 0.222], [0.33, -0.022, 0.205]],
    segL: 10, segR: 6, radiusFn: (t) => 0.0052 * (1 - 0.65 * t),
  });
  const w2L = makeTube({
    points: [[0.145, -0.066, 0.226], [0.235, -0.072, 0.218], [0.325, -0.082, 0.200]],
    segL: 10, segR: 6, radiusFn: (t) => 0.0052 * (1 - 0.65 * t),
  });
  const whiskers = mergeMeshes([w1L, w2L, mirrorX(w1L), mirrorX(w2L)]);

  const headMesh = b.addMesh('CatHead', [
    { mesh: headBase, material: mHeadFur },
    { mesh: mergeMeshes([earOutL, earOutR, crownTuft]), material: mEarOuter },
    { mesh: mergeMeshes([earInL, earInR]), material: mEarInner },
    { mesh: mergeMeshes([padL, padR, chin]), material: mCream },
    { mesh: nose, material: mNose },
    { mesh: mouth, material: mMouth },
    { mesh: eyes, material: mEye },
    { mesh: blush, material: mBlush },
    { mesh: whiskers, material: mWhisker },
  ]);
  b.addNode({ name: 'CatHeadMesh', parent: rig.head, translation: [0, 0.225, 0], mesh: headMesh });

  // --- TORSO + SCARF + GOLD BELL ---
  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.216, rChest: 0.170, rNeck: 0.114, baseDrop: 0.055 });
  const belly = makeBellyPatch({ rx: 0.132, ry: 0.142, rz: 0.062, y: 0.145, z: 0.175 });
  const scarf = makeScarf({ y: 0.326, R: 0.156, r: 0.042, tailSide: 0.078 });
  const bell = transformMesh(makeSculptSphere({ rx: 0.036, ry: 0.036, rz: 0.036, segU: 20, segV: 14 }), {
    pos: [0, 0.285, 0.200],
  });
  const bellRing = transformMesh(makeTorus({ R: 0.037, r: 0.005, segU: 20, segV: 8 }), {
    pos: [0, 0.285, 0.200],
  });

  const torsoMesh = b.addMesh('CatTorso', [
    { mesh: torsoBase, material: mBodyFur },
    { mesh: belly, material: mCream },
    { mesh: scarf, material: mScarf },
    { mesh: mergeMeshes([bell, bellRing]), material: mGold },
  ]);
  b.addNode({ name: 'CatTorsoMesh', parent: rig.torso, mesh: torsoMesh });

  // --- RELAXED PLUSH ARMS (left & right mirrored splay!) ---
  const armLParts = makeChibiArm({ len: 0.225, rTop: 0.066, rBot: 0.056, pawColor: true, side: 1, splay: 0.26 });
  const armRParts = makeChibiArm({ len: 0.225, rTop: 0.066, rBot: 0.056, pawColor: true, side: -1, splay: 0.26 });
  b.addNode({ name: 'CatArmLMesh', parent: rig.armL, mesh: b.addMesh('CatArmL', [{ mesh: armLParts.arm, material: mBodyFur }, { mesh: armLParts.paw, material: mCream }]) });
  b.addNode({ name: 'CatArmRMesh', parent: rig.armR, mesh: b.addMesh('CatArmR', [{ mesh: armRParts.arm, material: mBodyFur }, { mesh: armRParts.paw, material: mCream }]) });

  // --- SEAMLESS CHUNKY LEGS ---
  const { leg: legGeo, foot: footGeo } = makeChibiLeg({ hipHeight: 0.255, rThigh: 0.086, rAnkle: 0.068, footLen: 0.120, footW: 0.082, footH: 0.056 });
  const legMesh = b.addMesh('CatLeg', [
    { mesh: legGeo, material: mBodyFur },
    { mesh: footGeo, material: mCream },
  ]);
  b.addNode({ name: 'CatLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'CatLegRMesh', parent: rig.legR, mesh: legMesh });

  // --- S-CURVED TABBY TAIL ---
  const tailGeo = makeTube({
    points: [
      [0, 0.0, 0.0],
      [0.18, -0.06, -0.12],
      [0.37, 0.04, -0.16],
      [0.39, 0.22, -0.155],
      [0.467, 0.26, -0.14],
    ],
    segL: 26, segR: 16,
    radiusFn: (t) => 0.044 * (0.95 + 0.18 * Math.sin(t * Math.PI)) * (1 - 0.18 * t),
  });
  const tailMesh = b.addMesh('CatTail', [{ mesh: tailGeo, material: mTailFur }]);
  b.addNode({ name: 'CatTailMesh', parent: rig.tail, mesh: tailMesh });

  addStandardAnimations(b, rig, { hasTail: true, hasWings: false, tailWagAmp: 0.28 });
  return {
    builder: b,
    meta: { id: 'cat', name: 'Cat', tier: 'free', height: 1.15, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] },
  };
}

module.exports = { buildCat };
