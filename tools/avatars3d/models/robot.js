// Sculpted 3D chibi avatar: Robot (Shop/Premium tier — Retro-Futuristic Pearl Bot)
'use strict';

const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeSuperEllipsoid, makeLathe, makeTorus, makeCapsule,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { paintTexture, mixRgb } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');

function buildRobot() {
  const b = new GlbBuilder('Avatar_Robot');
  const rig = createChibiRig(b, {
    hipsY: 0.275, torsoY: 0.0, headY: 0.365,
    armPosL: [0.222, 0.25, 0.0], armPosR: [-0.222, 0.25, 0.0],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.14, -0.17], accessoryY: 0.275,
  });

  const chassisTex = b.addTexture(paintTexture(256, 256, (_u, v) => {
    const top = hexToRgb255('#f5f9ff');
    const bot = hexToRgb255('#b4c2d8');
    let col = mixRgb(top, bot, smoothstep(0.08, 0.92, v));
    const grain = Math.sin(v * 280) * 3;
    col = [col[0] + grain, col[1] + grain, col[2] + grain];
    const seam = Math.exp(-Math.pow((v - 0.18) / 0.008, 2)) * 0.35;
    col = mixRgb(col, [110, 126, 152], seam);
    return [col[0], col[1], col[2], 255];
  }), 'robot_chassis_tex');

  // Rich saturated emissive values tuned for ACESFilmicToneMapping so LEDs glow vividly in color!
  const mChassis = b.addMaterial({ name: 'RobotChassis', baseColorTexture: chassisTex, metallic: 0.52, roughness: 0.28 });
  const mSteel = b.addMaterial({ name: 'RobotSteel', color: '#7d8ca6', metallic: 0.72, roughness: 0.30 });
  const mDarkJoint = b.addMaterial({ name: 'RobotJoint', color: '#242e47', metallic: 0.48, roughness: 0.45 });
  const mVisor = b.addMaterial({ name: 'RobotVisor', color: '#0c1328', metallic: 0.28, roughness: 0.07 });
  const mCyanGlow = b.addMaterial({ name: 'RobotCyanLED', color: '#00d8ff', emissive: '#00c4ff', emissiveIntensity: 0.95, roughness: 0.14 });
  const mMintGlow = b.addMaterial({ name: 'RobotMintLED', color: '#18f085', emissive: '#00d96b', emissiveIntensity: 0.85, roughness: 0.15 });
  const mRedGlow = b.addMaterial({ name: 'RobotRedBeacon', color: '#ff2844', emissive: '#ff1230', emissiveIntensity: 0.95, roughness: 0.16 });
  const mBlushGlow = b.addMaterial({ name: 'RobotBlushLED', color: '#ff5c94', emissive: '#ff3b7c', emissiveIntensity: 0.75, roughness: 0.22 });

  // --- HEAD ---
  const headShell = makeSuperEllipsoid({ rx: 0.285, ry: 0.245, rz: 0.245, n1: 0.46, n2: 0.46, segU: 40, segV: 26 });
  const visorBezel = transformMesh(makeSuperEllipsoid({ rx: 0.235, ry: 0.145, rz: 0.052, n1: 0.42, n2: 0.42, segU: 32, segV: 20 }), {
    pos: [0, 0.022, 0.214],
  });
  const visorGlass = transformMesh(makeSuperEllipsoid({ rx: 0.215, ry: 0.126, rz: 0.044, n1: 0.42, n2: 0.42, segU: 32, segV: 20 }), {
    pos: [0, 0.022, 0.228],
  });

  // Glowing vibrant cyan LED eyes + tiny rosy LED cheeks on bezel!
  const eyeL = transformMesh(makeSuperEllipsoid({ rx: 0.046, ry: 0.048, rz: 0.016, n1: 0.45, n2: 0.45, segU: 20, segV: 14 }), {
    pos: [0.088, 0.028, 0.264], rot: [0, 0.12, 0],
  });
  const eyeR = mirrorX(eyeL);
  const blushL = transformMesh(makeSculptSphere({ rx: 0.030, ry: 0.016, rz: 0.014, segU: 14, segV: 10 }), {
    pos: [0.168, -0.058, 0.246], rot: [0, 0.30, 0],
  });
  const blushR = mirrorX(blushL);

  const mouthSlot = transformMesh(makeSuperEllipsoid({ rx: 0.105, ry: 0.034, rz: 0.024, n1: 0.40, n2: 0.40, segU: 22, segV: 12 }), {
    pos: [0, -0.118, 0.236],
  });
  const eqBars = [];
  const eqHeights = [0.016, 0.022, 0.020, 0.013];
  for (let i = 0; i < 4; i++) {
    const bx = -0.054 + i * 0.036;
    eqBars.push(transformMesh(makeSuperEllipsoid({ rx: 0.012, ry: eqHeights[i], rz: 0.012, n1: 0.35, n2: 0.35, segU: 12, segV: 8 }), {
      pos: [bx, -0.118, 0.256],
    }));
  }

  const earPodL = transformMesh(makeLathe({
    profile: [[0.005, 0], [0.072, 0.005], [0.078, 0.03], [0.072, 0.068], [0.048, 0.082], [0.005, 0.084]],
    segU: 22,
  }), { pos: [0.270, 0.005, 0], rot: [0, 0, -Math.PI * 0.5] });
  const earPodR = mirrorX(earPodL);
  const earRingL = transformMesh(makeTorus({ R: 0.044, r: 0.011, segU: 22, segV: 10 }), {
    pos: [0.348, 0.005, 0], rot: [0, 0, Math.PI * 0.5],
  });
  const earRingR = mirrorX(earRingL);

  const antBase = transformMesh(makeLathe({
    profile: [[0.062, 0], [0.056, 0.022], [0.026, 0.040], [0.014, 0.045]],
    segU: 20,
  }), { pos: [0, 0.236, 0] });
  const antRod = transformMesh(makeCapsule({ rTop: 0.013, rBot: 0.016, length: 0.11, segU: 14, segV: 8 }), {
    pos: [0, 0.265, 0],
  });
  const antOrb = transformMesh(makeSculptSphere({ rx: 0.042, ry: 0.042, rz: 0.042, segU: 22, segV: 16 }), {
    pos: [0, 0.392, 0],
  });

  const headMesh = b.addMesh('RobotHead', [
    { mesh: headShell, material: mChassis },
    { mesh: mergeMeshes([visorBezel, earPodL, earPodR, antBase, antRod]), material: mSteel },
    { mesh: mergeMeshes([visorGlass, mouthSlot]), material: mVisor },
    { mesh: mergeMeshes([eyeL, eyeR, earRingL, earRingR]), material: mCyanGlow },
    { mesh: mergeMeshes(eqBars), material: mMintGlow },
    { mesh: antOrb, material: mRedGlow },
    { mesh: mergeMeshes([blushL, blushR]), material: mBlushGlow },
  ]);
  b.addNode({ name: 'RobotHeadMesh', parent: rig.head, translation: [0, 0.235, 0], mesh: headMesh });

  // --- TORSO ---
  const torsoMain = transformMesh(makeSuperEllipsoid({
    rx: 0.195, ry: 0.182, rz: 0.162, n1: 0.48, n2: 0.50, segU: 32, segV: 22,
    deform: ([x, y, z], _sx, sy) => [x * (1 - sy * 0.08), y, z * (1 - sy * 0.06)],
  }), { pos: [0, 0.168, 0] });
  const neckCollar = transformMesh(makeCapsule({ rTop: 0.075, rBot: 0.095, length: 0.07, segU: 20, segV: 8 }), {
    pos: [0, 0.315, 0],
  });
  const hipBelt = transformMesh(makeSuperEllipsoid({ rx: 0.180, ry: 0.056, rz: 0.152, n1: 0.45, n2: 0.45, segU: 24, segV: 12 }), {
    pos: [0, 0.015, 0],
  });
  const chestPlate = transformMesh(makeSuperEllipsoid({ rx: 0.115, ry: 0.095, rz: 0.032, n1: 0.42, n2: 0.42, segU: 24, segV: 14 }), {
    pos: [0, 0.195, 0.148],
  });
  const coreRing = transformMesh(makeTorus({ R: 0.052, r: 0.013, segU: 24, segV: 12 }), {
    pos: [0, 0.195, 0.178], rot: [Math.PI * 0.5, 0, 0],
  });
  const coreDot = transformMesh(makeSculptSphere({ rx: 0.022, ry: 0.022, rz: 0.014, segU: 16, segV: 12 }), {
    pos: [0, 0.195, 0.180],
  });

  const packBody = transformMesh(makeSuperEllipsoid({ rx: 0.115, ry: 0.115, rz: 0.058, n1: 0.42, n2: 0.42, segU: 22, segV: 14 }), {
    pos: [0, 0.195, -0.172],
  });
  const nozL = transformMesh(makeLathe({
    profile: [[0.036, 0], [0.042, 0.025], [0.028, 0.065]],
    segU: 16,
  }), { pos: [0.055, 0.055, -0.182] });
  const nozR = mirrorX(nozL);
  const thrGlowL = transformMesh(makeSculptSphere({ rx: 0.028, ry: 0.014, rz: 0.028, segU: 14, segV: 10 }), {
    pos: [0.055, 0.055, -0.182],
  });
  const thrGlowR = mirrorX(thrGlowL);

  const torsoMesh = b.addMesh('RobotTorso', [
    { mesh: torsoMain, material: mChassis },
    { mesh: mergeMeshes([packBody, nozL, nozR]), material: mSteel },
    { mesh: mergeMeshes([neckCollar, hipBelt, chestPlate]), material: mDarkJoint },
    { mesh: mergeMeshes([coreRing, coreDot, thrGlowL, thrGlowR]), material: mCyanGlow },
  ]);
  b.addNode({ name: 'RobotTorsoMesh', parent: rig.torso, mesh: torsoMesh });

  // --- RELAXED ARTICULATED ROBOT ARMS (splayed gently outward!) ---
  function makeBotArm(side) {
    const splay = side * 0.22;
    const shBall = makeSculptSphere({ rx: 0.058, ry: 0.058, rz: 0.058, segU: 18, segV: 12 });
    const foreArm = transformMesh(makeCapsule({ rTop: 0.048, rBot: 0.058, length: 0.19, segU: 18, segV: 12 }), {
      pos: [0, -0.195, 0],
    });
    const cuffRing = transformMesh(makeTorus({ R: 0.056, r: 0.010, segU: 20, segV: 10 }), { pos: [0, -0.165, 0] });
    const handBall = transformMesh(makeSculptSphere({ rx: 0.052, ry: 0.050, rz: 0.056, segU: 18, segV: 12 }), { pos: [0, -0.225, 0.008] });
    return b.addMesh(side > 0 ? 'RobotArmL' : 'RobotArmR', [
      { mesh: transformMesh(mergeMeshes([shBall, handBall]), { rot: [0.05, 0, splay] }), material: mDarkJoint },
      { mesh: transformMesh(foreArm, { rot: [0.05, 0, splay] }), material: mChassis },
      { mesh: transformMesh(cuffRing, { rot: [0.05, 0, splay] }), material: mCyanGlow },
    ]);
  }
  b.addNode({ name: 'RobotArmLMesh', parent: rig.armL, mesh: makeBotArm(1) });
  b.addNode({ name: 'RobotArmRMesh', parent: rig.armR, mesh: makeBotArm(-1) });

  // --- CHUNKY ROBOT LEGS + GLOWING HOVER-BOOTS ---
  const hipJoint = makeSculptSphere({ rx: 0.064, ry: 0.064, rz: 0.064, segU: 16, segV: 12 });
  const shin = transformMesh(makeCapsule({ rTop: 0.064, rBot: 0.072, length: 0.20, segU: 18, segV: 12 }), {
    pos: [0, -0.205, 0],
  });
  const boot = transformMesh(makeSuperEllipsoid({
    rx: 0.084, ry: 0.056, rz: 0.122, n1: 0.45, n2: 0.45, segU: 22, segV: 14,
    deform: ([x, y, z], _sx, sy) => [x, sy < -0.45 ? Math.max(y, -0.044) : y, z],
  }), { pos: [0, -0.228, 0.030] });
  const soleGlow = transformMesh(makeSuperEllipsoid({ rx: 0.074, ry: 0.012, rz: 0.108, n1: 0.4, n2: 0.4, segU: 18, segV: 8 }), {
    pos: [0, -0.268, 0.030],
  });
  const legMesh = b.addMesh('RobotLeg', [
    { mesh: hipJoint, material: mDarkJoint },
    { mesh: mergeMeshes([shin, boot]), material: mChassis },
    { mesh: soleGlow, material: mCyanGlow },
  ]);
  b.addNode({ name: 'RobotLegLMesh', parent: rig.legL, mesh: legMesh });
  b.addNode({ name: 'RobotLegRMesh', parent: rig.legR, mesh: legMesh });

  addStandardAnimations(b, rig, { hasTail: false, hasWings: false });
  return {
    builder: b,
    meta: { id: 'robot', name: 'Robot', tier: 'shop', height: 1.22, animations: ['Idle', 'Walk', 'Jump', 'Celebrate'] },
  };
}

module.exports = { buildRobot };
