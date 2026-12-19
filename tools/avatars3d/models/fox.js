// Sculpted 3D chibi avatar: Fox (Free tier — Woodland Red Fox)
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeTube, makeSculptEar, makeBlade,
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

function buildFox() {
  const b = new GlbBuilder('Avatar_Fox');
  const rig = createChibiRig(b, {
    hipsY: 0.258, torsoY: 0.0, headY: 0.35,
    armPosL: [0.192, 0.255, 0.012], armPosR: [-0.192, 0.255, 0.012],
    legPosL: [0.096, 0.0, 0.0], legPosR: [-0.096, 0.0, 0.0],
    tailPos: [0, 0.075, -0.17], accessoryY: 0.26,
  });

  const creamCol = hexToRgb255('#fff6ea');
  const darkTipCol = hexToRgb255('#4b2919');
  const foxOrange = hexToRgb255('#f07c22');
  const foxLight = hexToRgb255('#ffb358');

  const headTex = b.addTexture(makeCoatTexture({
    topHex: '#ffb559', botHex: '#e66c1a', furAmp: 10,
    markings: (col, u, v) => {
      const du = Math.abs(u - 0.5);
      const maskEdge = 0.54 - 0.11 * Math.cos(Math.min(1, du / 0.27) * Math.PI);
      const inFront = 1 - smoothstep(0.24, 0.35, du);
      const isWhite = smoothstep(maskEdge - 0.04, maskEdge + 0.03, v) * inFront;
      col = mixRgb(col, creamCol, isWhite * 0.96);
      const fh = Math.exp(-Math.pow(du / 0.06, 2) - Math.pow((v - 0.30) / 0.08, 2));
      col = mixRgb(col, foxLight, fh * 0.35);
      return col;
    },
  }), 'fox_head_tex');

  const earTex = b.addTexture(paintTexture(128, 128, (_u, v) => {
    let col = mixRgb(foxLight, foxOrange, smoothstep(0.15, 0.85, v));
    col = mixRgb(col, darkTipCol, 1 - smoothstep(0.20, 0.38, v));
    return [col[0], col[1], col[2], 255];
  }), 'fox_ear_tex');

  const tailTex = b.addTexture(paintTexture(128, 256, (u, v) => {
    const zigzag = 0.045 * Math.sin(u * Math.PI * 10);
    let col = mixRgb(foxOrange, foxLight, smoothstep(0.1, 0.65, v) * 0.45);
    col = mixRgb(col, creamCol, smoothstep(0.54 + zigzag, 0.65 + zigzag, v));
    return [col[0], col[1], col[2], 255];
  }), 'fox_tail_tex');

  const eyeTex = b.addTexture(makeEyeTexture({
    irisHex: '#251208', irisLightHex: '#ad601e', pupilHex: '#0d0602', fullIris: true,
  }), 'fox_eye_tex');

  const mHead = b.addMaterial({ name: 'FoxHead', baseColorTexture: headTex, roughness: 0.74 });
  const mBody = b.addMaterial({ name: 'FoxBody', color: '#ee7b24', roughness: 0.76 });
  const mEarOut = b.addMaterial({ name: 'FoxEarOut', baseColorTexture: earTex, roughness: 0.72 });
  const mEarIn = b.addMaterial({ name: 'FoxEarIn', color: '#ffb5bc', roughness: 0.68 });
  const mCream = b.addMaterial({ name: 'FoxCream', color: '#fff6ea', roughness: 0.78 });
  const mStocking = b.addMaterial({ name: 'FoxStockings', color: '#4c2b1a', roughness: 0.72 });
  const mNose = b.addMaterial({ name: 'FoxNose', color: '#2b1c18', roughness: 0.22 });
  const mMouth = b.addMaterial({ name: 'FoxMouth', color: '#7e3f2c', roughness: 0.55 });
  const mBlush = b.addMaterial({ name: 'FoxBlush', color: '#ff8da0', roughness: 0.75 });
  const mEye = b.addMaterial({ name: 'FoxEye', baseColorTexture: eyeTex, roughness: 0.08, metallic: 0.05 });
  const mTail = b.addMaterial({ name: 'FoxTail', baseColorTexture: tailTex, roughness: 0.76 });
  const mBandana = b.addMaterial({ name: 'FoxBandana', color: '#238a5e', roughness: 0.80 });
  const mGold = b.addMaterial({ name: 'FoxClaspGold', color: '#f5c447', metallic: 0.84, roughness: 0.25 });

  // --- HEAD ---
  const headBase = makeChibiHead({ rx: 0.285, ry: 0.246, rz: 0.262, cheekPuff: 0.044, snoutBulge: 0.045 });

  const snout = transformMesh(makeSculptSphere({
    rx: 0.088, ry: 0.062, rz: 0.086, segU: 24, segV: 16,
    deform: ([x, y, z], _sx, _sy, sz) => {
      const tip = Math.max(0, sz);
      return [x * (1 - tip * 0.42), y * (1 - tip * 0.30) - tip * 0.008, z];
    },
  }), { pos: [0, -0.054, 0.244] });

  // Softer plush cheek fur puffs sweeping cleanly out of the white cheeks!
  const tuft1L = transformMesh(makeSculptSphere({
    rx: 0.068, ry: 0.036, rz: 0.042, segU: 16, segV: 12,
    deform: ([x, y, z], sx) => [x, y * (1 - Math.max(0, sx) * 0.45), z * (1 - Math.max(0, sx) * 0.35)],
  }), { pos: [0.275, -0.052, 0.045], rot: [0.04, 0.16, -0.18] });
  const tuft2L = transformMesh(makeSculptSphere({
    rx: 0.058, ry: 0.030, rz: 0.036, segU: 16, segV: 12,
    deform: ([x, y, z], sx) => [x, y * (1 - Math.max(0, sx) * 0.45), z * (1 - Math.max(0, sx) * 0.35)],
  }), { pos: [0.260, -0.088, 0.052], rot: [0.06, 0.18, -0.34] });
  const cheekTufts = mergeMeshes([tuft1L, tuft2L, mirrorX(tuft1L), mirrorX(tuft2L)]);

  const earOutL = transformMesh(makeSculptEar({ width: 0.148, height: 0.268, depth: 0.090, tipRound: 0.14, scoop: 0.50, curveBack: 0.025 }), {
    pos: [0.168, 0.148, 0.005], rot: [0.06, 0.14, -0.32],
  });
  const earOutR = mirrorX(earOutL);
  const earInL = transformMesh(makeSculptEar({ width: 0.094, height: 0.188, depth: 0.038, tipRound: 0.16, scoop: 0.22, curveBack: 0.015 }), {
    pos: [0.166, 0.162, 0.024], rot: [0.08, 0.14, -0.32],
  });
  const earInR = mirrorX(earInL);

  const nose = transformMesh(makeSculptSphere({ rx: 0.030, ry: 0.023, rz: 0.024, segU: 18, segV: 12 }), {
    pos: [0, -0.044, 0.328],
  });
  const mouth = makeCuteMouth({ y: -0.082, z: 0.306, width: 0.048, drop: 0.015, r: 0.0058 });
  const eyes = makeEyePair({ x: 0.112, y: 0.018, z: 0.233, rx: 0.055, ry: 0.060, rz: 0.036, tiltY: 0.26 });
  const blush = makeBlushPair({ x: 0.186, y: -0.048, z: 0.205, rx: 0.042, ry: 0.024, rz: 0.012, tiltY: 0.58 });

  const headMesh = b.addMesh('FoxHead', [
    { mesh: headBase, material: mHead },
    { mesh: mergeMeshes([snout, cheekTufts]), material: mCream },
    { mesh: mergeMeshes([earOutL, earOutR]), material: mEarOut },
    { mesh: mergeMeshes([earInL, earInR]), material: mEarIn },
    { mesh: nose, material: mNose },
    { mesh: mouth, material: mMouth },
    { mesh: eyes, material: mEye },
    { mesh: blush, material: mBlush },
  ]);
  b.addNode({ name: 'FoxHeadMesh', parent: rig.head, translation: [0, 0.225, 0], mesh: headMesh });

  // --- TORSO + CLEANLY PROUD EXPLORER BANDANA ---
  const torsoBase = makeChibiTorso({ height: 0.365, rBelly: 0.210, rChest: 0.166, rNeck: 0.112, baseDrop: 0.055 });
  const belly = makeBellyPatch({ rx: 0.128, ry: 0.142, rz: 0.058, y: 0.145, z: 0.170 });
  const scarf = makeScarf({ y: 0.326, R: 0.156, r: 0.039, tailSide: -0.075 });
  // Bandana front triangle cleanly hugging the chest (zero z-clipping, flush in side profile)
  const bandanaBib = transformMesh(makeBlade({ length: 0.135, width: 0.165, thickness: 0.032, bendZ: -0.015 }), {
    pos: [0, 0.308, 0.194], rot: [Math.PI - 0.12, 0, 0],
  });
  const clasp = transformMesh(makeSculptSphere({ rx: 0.024, ry: 0.024, rz: 0.018, segU: 16, segV: 12 }), {
    pos: [0, 0.306, 0.212],
  });

  const torsoMesh = b.addMesh('FoxTorso', [
    { mesh: torsoBase, material: mBody },
    { mesh: belly, material: mCream },
    { mesh: mergeMeshes([scarf, bandanaBib]), material: mBandana },
    { mesh: clasp, material: mGold },
  ]);
  b.addNode({ name: 'FoxTorsoMesh', parent: rig.torso, mesh: torsoMesh });

  // --- RELAXED PLUSH ARMS ---
  const armLParts = makeChibiArm({ len: 0.225, rTop: 0.064, rBot: 0.054, pawColor: true, side: 1, splay: 0.26 });
  const armRParts = makeChibiArm({ len: 0.225, rTop: 0.064, rBot: 0.054, pawColor: true, side: -1, splay: 0.26 });
  b.addNode({ name: 'FoxArmLMesh', parent: rig.armL, mesh: b.addMesh('FoxArmL', [{ mesh: armLParts.arm, material: mBody }, { mesh: armLParts.paw, material: mStocking }]) });
  b.addNode({ name: 'FoxArmRMesh', parent: rig.armR, mesh: b.addMesh('FoxArmR', [{ mesh: armRParts.arm, material: mBody }, { mesh: armRParts.paw, material: mStocking }]) });

  // --- SEAMLESS CHUNKY LEGS ---
  const { leg: legGeo, foot: footGeo } = makeChibiLeg({ hipHeight: 0.258, rThigh: 0.084, rAnkle: 0.066, footLen: 0.120, footW: 0.080, footH: 0.056 });
  const legMesh = b.addMesh('FoxLeg', [
    { mesh: legGeo, material: mBody },
    { mesh: footGeo, material: mStocking },
  ]);
  b.addNode({ name: 'FoxLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'FoxLegRMesh', parent: rig.legR, mesh: legMesh });

  // --- HUGE PLUSH FLUFFY FOX TAIL (tilted slightly higher & side-swept so cream tip peeks into 3/4 hero view!) ---
  const tailGeo = makeTube({
    points: [
      [0, 0.0, 0.0],
      [0.02, 0.06, -0.14],
      [0.09, 0.19, -0.27],
      [0.14, 0.34, -0.31],
      [0.10, 0.44, -0.24],
    ],
    segL: 28, segR: 20,
    radiusFn: (t, theta) => {
      const env = Math.sin(Math.pow(t, 0.60) * Math.PI) * 0.124 + 0.032 * (1 - t);
      const fluff = 1 + 0.05 * Math.sin(theta * 5 + t * 8);
      return env * fluff;
    },
  });
  const tailMesh = b.addMesh('FoxTail', [{ mesh: tailGeo, material: mTail }]);
  b.addNode({ name: 'FoxTailMesh', parent: rig.tail, mesh: tailMesh });

  addStandardAnimations(b, rig, { hasTail: true, hasWings: false, tailWagAmp: 0.30 });
  return {
    builder: b,
    meta: { id: 'fox', name: 'Fox', tier: 'free', height: 1.18, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] },
  };
}

module.exports = { buildFox };
