// Reusable sculpted chibi anatomy parts (plush pear torso, chibi head, limbs, paws, glossy eyes,
// blush, scarves, ornate armor pauldrons) shared across avatar builders.
'use strict';

const { makeEyeTexture } = require('./textures');
const { clamp } = require('./math');
const {
  makeSculptSphere, makeLathe, makeTube, makeTorus, makeCapsule,
  transformMesh, mergeMeshes, mirrorX,
} = require('./mesh');

// Plush chibi animal head: squircle cranium, puffier lower cheeks, soft chin, subtle eye-brow plane.
function makeChibiHead({ rx = 0.285, ry = 0.255, rz = 0.260, cheekPuff = 0.032, snoutBulge = 0.025, brow = 0.012 } = {}) {
  return makeSculptSphere({
    rx, ry, rz, segU: 44, segV: 30,
    deform: ([x, y, z], sx, sy, sz) => {
      // Soft cheek fullness around y=-0.22, wide sides
      const cheek = Math.exp(-Math.pow((sy + 0.22) * 2.7, 2)) * (0.4 + 0.6 * Math.abs(sx));
      x *= 1 + cheek * (cheekPuff / rx);
      // Gentle narrowing at crown for cute plush pear head
      if (sy > 0.15) {
        const crown = (sy - 0.15) / 0.85;
        x *= 1 - crown * 0.075;
        z *= 1 - crown * 0.06;
      }
      // Slight flattening at bottom jaw so head seats warmly on neck/collar
      if (sy < -0.55) {
        const bot = (-0.55 - sy) / 0.45;
        y += bot * bot * 0.018;
      }
      // Subtle lower-front muzzle cushion
      if (sz > 0.15) {
        const muz = Math.exp(-Math.pow((sy + 0.22) * 3.1, 2)) * Math.exp(-Math.pow(sx * 2.4, 2)) * Math.pow(sz, 1.3);
        z += muz * snoutBulge;
        // Soft eyebrow puff above eyes
        const br = Math.exp(-Math.pow((sy - 0.28) * 5.0, 2)) * Math.exp(-Math.pow((Math.abs(sx) - 0.32) * 4.5, 2)) * sz;
        z += br * brow;
      }
      return [x, y, z];
    },
  });
}

// Plump pear-shaped chibi torso seated snugly over the hips (extends down to y=-0.055 so legs never detach!)
function makeChibiTorso({ height = 0.37, rBelly = 0.222, rChest = 0.172, rNeck = 0.114, depthScale = 0.92, baseDrop = 0.055 } = {}) {
  const prof = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const y = -baseDrop + t * (height + baseDrop);
    let r;
    if (t < 0.16) {
      // Smooth rounded plush pelvis bottom
      r = rBelly * 0.88 * Math.sin((t / 0.16) * Math.PI * 0.5);
    } else if (t < 0.44) {
      const u = (t - 0.16) / 0.28;
      r = rBelly * (0.88 + 0.12 * Math.sin(u * Math.PI * 0.5));
    } else if (t < 0.88) {
      const u = (t - 0.44) / 0.44;
      const smooth = u * u * (3 - 2 * u);
      r = rBelly * (1 - smooth) + rChest * smooth;
    } else {
      const u = (t - 0.88) / 0.12;
      r = rChest * (1 - u) + rNeck * u;
    }
    prof.push([Math.max(0.004, r), y]);
  }
  return makeLathe({
    profile: prof,
    segU: 34,
    ringFn: (theta, t, r, y) => {
      const bellyFwd = Math.sin(t * Math.PI) * 0.024 * Math.max(0, Math.cos(theta));
      return [r * Math.sin(theta), y, r * depthScale * Math.cos(theta) + bellyFwd];
    },
  });
}

// Cute chibi rounded belly patch sitting cleanly proud of the torso front (never clips!).
function makeBellyPatch({ rx = 0.132, ry = 0.148, rz = 0.058, y = 0.155, z = 0.174 } = {}) {
  return transformMesh(makeSculptSphere({
    rx, ry, rz, segU: 26, segV: 18,
    deform: ([px, py, pz], _sx, sy) => [px * (1 - Math.max(0, sy) * 0.16), py, pz],
  }), { pos: [0, y, z] });
}

// Plush stubby arm with gentle natural outward chibi angle (side: +1 left, -1 right).
function makeChibiArm({ len = 0.23, rTop = 0.068, rBot = 0.058, pawColor = false, side = 1, splay = 0.24 } = {}) {
  const arm = transformMesh(makeCapsule({ rTop, rBot, length: len, segU: 20, segV: 12 }), {
    pos: [0, -len + rTop * 0.55, 0],
  });
  const tiltedArm = transformMesh(arm, { rot: [0.06, 0, side * splay] });
  if (!pawColor) return { arm: tiltedArm };
  const paw = transformMesh(makeSculptSphere({ rx: rBot * 1.08, ry: rBot * 0.94, rz: rBot * 1.14, segU: 18, segV: 14 }), {
    pos: [0, -len + rBot * 0.68, 0.008],
  });
  const tiltedPaw = transformMesh(paw, { rot: [0.06, 0, side * splay] });
  return { arm: tiltedArm, paw: tiltedPaw };
}

// Chunky plush leg + rounded paw/foot that tucks smoothly up inside the lower torso (zero hip gap!).
function makeChibiLeg({ hipHeight = 0.255, rThigh = 0.086, rAnkle = 0.068, footLen = 0.124, footW = 0.084, footH = 0.058 } = {}) {
  // Extend upper thigh +0.055 above pivot so it nests smoothly inside the plush pear pelvis during Walk/Jump!
  const topOverlap = 0.055;
  const legLen = Math.max(0.14, hipHeight + topOverlap - footH * 0.50);
  const leg = transformMesh(makeCapsule({ rTop: rThigh, rBot: rAnkle, length: legLen, segU: 20, segV: 12 }), {
    pos: [0, -hipHeight + footH * 0.55, 0],
  });
  const foot = transformMesh(makeSculptSphere({
    rx: footW, ry: footH, rz: footLen, segU: 22, segV: 16,
    deform: ([x, y, z], _sx, sy, sz) => {
      if (sy < -0.35) y = Math.max(y, -footH * 0.72);
      if (sz > 0) x *= 1 + sz * 0.14;
      return [x, y, z];
    },
  }), { pos: [0, -hipHeight + footH * 0.72, footLen * 0.26] });
  return { leg, foot };
}

// Shallow, round plush eyes. Leave the larger stylized eyes on fantasy characters.
function makePetEyes({rx,ry,rz,...pose}) {
  return makeEyePair({...pose, rx:rx*.85, ry:ry*.76, rz:rz*.69});
}

// Pair of glossy 3D eyes positioned symmetrically on the chibi head front.
function makeEyePair({ x = 0.108, y = 0.015, z = 0.232, rx = 0.048, ry = 0.054, rz = 0.032, tiltY = 0.24 } = {}) {
  // Taller eye silhouette and a fuller dome for the catchlights.
  rx *= 1.16; ry *= 1.32; rz *= 1.22;
  z += 0.007;
  const left = transformMesh(makeSculptSphere({ rx, ry, rz, segU: 24, segV: 18 }), {
    pos: [x, y, z], rot: [0, tiltY, 0],
  });
  const right = transformMesh(makeSculptSphere({ rx, ry, rz, segU: 24, segV: 18 }), {
    pos: [-x, y, z], rot: [0, -tiltY, 0],
  });
  return mergeMeshes([left, right]);
}

// Jewel-colored irises keep a dark pupil at small sizes even beside emissive armor.
function jewelEyes(b, irisHex, irisLightHex, pose) {
  const texture = b.addTexture(makeEyeTexture({ irisHex, irisLightHex, pupilHex: '#100c21', glow: true }), 'iris');
  return {
    mesh: makeEyePair({ x: 0.111, y: 0.023, z: 0.237, rx: 0.049, ry: 0.051, rz: 0.031, ...pose }),
    material: b.addMaterial({ name: 'JewelEye', baseColorTexture: texture, roughness: 0.21 }),
  };
}

// Soft rosy 3D cheek blush discs hugging the cheeks.
function makeBlushPair({ x = 0.165, y = -0.042, z = 0.205, rx = 0.040, ry = 0.024, rz = 0.012, tiltY = 0.52 } = {}) {
  const l = transformMesh(makeSculptSphere({ rx, ry, rz, segU: 16, segV: 10 }), {
    pos: [x, y, z], rot: [0.06, tiltY, 0],
  });
  const r = transformMesh(makeSculptSphere({ rx, ry, rz, segU: 16, segV: 10 }), {
    pos: [-x, y, z], rot: [0.06, -tiltY, 0],
  });
  return mergeMeshes([l, r]);
}

// Cozy plush scarf / collar around neck with dangling front tail.
function makeScarf({ y = 0.325, R = 0.155, r = 0.042, tailSide = 0.08 } = {}) {
  const ring = transformMesh(makeTorus({
    R, r, segU: 32, segV: 14,
    deform: ([x, py, z], theta) => [x * 1.04, py + Math.cos(theta) * 0.008, z * 0.96],
  }), { pos: [0, y, 0.005] });
  const tail = makeTube({
    points: [
      [tailSide, y - 0.01, R * 0.95],
      [tailSide + 0.03, y - 0.08, R + 0.03],
      [tailSide + 0.055, y - 0.165, R + 0.01],
    ],
    segL: 12, segR: 10,
    radiusFn: (t) => [0.034 + t * 0.012, 0.014],
  });
  return mergeMeshes([ring, tail]);
}

// Cute smiling "w" animal mouth sculpted in 3D tubes.
function makeCuteMouth({ y = -0.072, z = 0.278, width = 0.056, drop = 0.018, r = 0.0068 } = {}) {
  const leftArc = makeTube({
    points: [
      [0, y + 0.006, z],
      [width * 0.35, y - drop, z + 0.006],
      [width * 0.78, y - drop * 0.55, z + 0.008],
      [width, y + 0.004, z + 0.006],
    ],
    segL: 12, segR: 8, radiusFn: (t) => r * (1 - 0.35 * t),
  });
  const rightArc = mirrorX(leftArc);
  const stem = makeTube({
    points: [[0, y + 0.025, z + 0.002], [0, y + 0.004, z]],
    segL: 6, segR: 8, radiusFn: () => r * 0.95,
  });
  return mergeMeshes([leftArc, rightArc, stem]);
}

// Ornate layered RPG shoulder pauldron (used on Legendary armored avatars!).
function makePauldron({ scaleX = 1, width = 0.15, height = 0.12, depth = 0.15 } = {}) {
  // Swept curved shell
  const shell = makeSculptSphere({
    rx: width, ry: height, rz: depth, segU: 22, segV: 16,
    deform: ([x, y, z], sx, sy, sz) => {
      // Dome top, flare outward edge dramatically upward like heroic RPG shoulder plate
      if (sy < -0.25) y = -height * 0.25 + (y + height * 0.25) * 0.25;
      const outer = clamp((sx + 0.2) / 1.2, 0, 1);
      y += outer * outer * 0.055 * (1 - Math.abs(sz) * 0.35);
      x += outer * 0.032;
      return [x, y, z];
    },
  });
  return scaleX < 0 ? mirrorX(shell) : shell;
}

module.exports = {
  makeChibiHead, makeChibiTorso, makeBellyPatch,
  makeChibiArm, makeChibiLeg, makeEyePair, jewelEyes, makePetEyes, makeBlushPair,
  makeScarf, makeCuteMouth, makePauldron,
};
