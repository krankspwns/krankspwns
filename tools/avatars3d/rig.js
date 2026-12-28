// Shared chibi character rig hierarchy, standard attachment sockets, and keyframe animations
// (Idle, Walk, Jump, Celebrate) embedded into every exported .glb model.
'use strict';

const { styleRig } = require('./character');
const { quatFromEuler } = require('./math');

function createChibiRig(builder, {
  hipsY = 0.30,
  torsoY = 0.04,
  headY = 0.34,
  armPosL = [0.22, 0.24, 0.01],
  armPosR = [-0.22, 0.24, 0.01],
  legPosL = [0.10, 0.0, 0.0],
  legPosR = [-0.10, 0.0, 0.0],
  tailPos = [0, 0.06, -0.17],
  wingPosL = [0.14, 0.22, -0.13],
  wingPosR = [-0.14, 0.22, -0.13],
  accessoryY = 0.28,
  handSocketOffset = [0, -0.22, 0.05],
  hover = false,
} = {}) {
  const root = builder.addNode({ name: 'Root' });
  const hips = builder.addNode({ name: 'Hips', parent: root, translation: [0, hipsY, 0] });
  const torso = builder.addNode({ name: 'Torso', parent: hips, translation: [0, torsoY, 0] });
  const head = builder.addNode({ name: 'Head', parent: torso, translation: [0, headY, 0] });
  // Head meshes are centered around y=+0.228 above the neck pivot; place AccessorySocket right on the crown!
  const accessorySocket = builder.addNode({ name: 'AccessorySocket', parent: head, translation: [0, accessoryY + 0.212, 0] });

  const armL = builder.addNode({ name: 'Arm_L', parent: torso, translation: armPosL });
  const armR = builder.addNode({ name: 'Arm_R', parent: torso, translation: armPosR });
  const handSocketL = builder.addNode({ name: 'HandSocket_L', parent: armL, translation: [handSocketOffset[0], handSocketOffset[1], handSocketOffset[2]] });
  const handSocketR = builder.addNode({ name: 'HandSocket_R', parent: armR, translation: [-handSocketOffset[0], handSocketOffset[1], handSocketOffset[2]] });

  const legL = builder.addNode({ name: 'Leg_L', parent: hips, translation: legPosL });
  const legR = builder.addNode({ name: 'Leg_R', parent: hips, translation: legPosR });

  const tail = builder.addNode({ name: 'Tail', parent: torso, translation: tailPos });
  const wingL = builder.addNode({ name: 'Wing_L', parent: torso, translation: wingPosL });
  const wingR = builder.addNode({ name: 'Wing_R', parent: torso, translation: wingPosR });
  const backSocket = builder.addNode({ name: 'BackSocket', parent: torso, translation: [0, 0.18, -0.16] });

  return {
    root, hips, torso, head, accessorySocket,
    armL, armR, handSocketL, handSocketR,
    legL, legR, tail, wingL, wingR, backSocket,
    meta: { hipsY, torsoY, headY, armPosL, armPosR, legPosL, legPosR, hover },
  };
}

function sampleTrack(node, path, duration, steps, fn) {
  const times = [];
  const values = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    times.push(+(t * duration).toFixed(4));
    const v = fn(t);
    for (const c of v) values.push(c);
  }
  return { node, path, times, values };
}

function addStandardAnimations(builder, rig, {
  hasTail = true,
  hasWings = false,
  hover = false,
  tailWagAmp = 0.24,
  wingFlapAmp = 0.22,
} = {}) {
  const { hips, torso, head, armL, armR, legL, legR, tail, wingL, wingR, meta } = rig;
  const { id, arm, blink, tilt } = styleRig(builder, rig);
  const PI2 = Math.PI * 2;

  // 1. IDLE (2.4s smooth loop: gentle breathing, head micro-bob, arm sway, tail wag / wing breath / hover float)
  const idleDur = 2.4;
  const idleTracks = [
    sampleTrack(hips, 'translation', idleDur, 24, (t) => [
      0, meta.hipsY + Math.sin(t * PI2) * (hover ? 0.045 : 0.012), 0,
    ]),
    sampleTrack(torso, 'scale', idleDur, 24, (t) => {
      const b = Math.sin(t * PI2);
      return [1 - b * 0.014, 1 + b * 0.018, 1 - b * 0.014];
    }),
    sampleTrack(head, 'rotation', idleDur, 24, (t) => quatFromEuler(
      Math.sin(t * PI2 - 0.5) * 0.035,
      Math.sin(t * PI2 * 0.5) * 0.05,
      id === 'elephant' ? 0 : tilt + Math.sin(t * PI2) * 0.039,
    )),
    sampleTrack(armL, 'rotation', idleDur, 24, t => arm(1, Math.sin(t * PI2), 'Idle')),
    sampleTrack(armR, 'rotation', idleDur, 24, t => arm(-1, Math.sin(t * PI2 * (id === 'fox' ? 2 : 1)), 'Idle')),
  ];
  for (const node of blink) {
    idleTracks.push({ node, path: 'scale', times: [0, 1.59, 1.674, 1.76, idleDur],
      values: [1, 1, 1, 1, 1, 1, 1, 0.075, 1, 1, 1, 1, 1, 1, 1] });
  }
  if (rig.earL != null && rig.earR != null) {
    for (const [i, node] of [rig.earL, rig.earR].entries()) {
      idleTracks.push(sampleTrack(node, 'rotation', idleDur, 48, t => {
        const twitch = Math.max(0, 1 - Math.abs(t - 0.33 - i * 0.09) * 11);
        return quatFromEuler(-twitch * 0.18, 0, (i ? 1 : -1) * twitch * 0.16);
      }));
    }
  }
  if (id === 'chronarch') {
    // One continuous clockwise turn of the dial around the shoulders.
    idleTracks.push(sampleTrack(tail, 'rotation', idleDur, 32, t => quatFromEuler(0, 0, -t * PI2)));
  } else if (hasTail) {
    idleTracks.push(sampleTrack(tail, 'rotation', idleDur, 24, (t) => quatFromEuler(
      Math.sin(t * PI2 * 2) * 0.05, Math.sin(t * PI2) * tailWagAmp, 0,
    )));
  }
  if (hasWings) {
    idleTracks.push(
      sampleTrack(wingL, 'rotation', idleDur, 24, (t) => quatFromEuler(0, -0.10 + Math.sin(t * PI2) * wingFlapAmp, 0.04)),
      sampleTrack(wingR, 'rotation', idleDur, 24, (t) => quatFromEuler(0, 0.10 - Math.sin(t * PI2) * wingFlapAmp, -0.04)),
    );
  }
  // Petals or waves around the feet: a third of a turn per loop, which matches their three-fold symmetry.
  const celDur = 1.6;
  const swirl = (tracks, dur) => {
    if (rig.swirl != null && (!rig.burst || dur === celDur)) tracks.push(sampleTrack(rig.swirl, 'rotation', dur, 8, t => quatFromEuler(0, t * PI2 / 3, 0)));
  };
  swirl(idleTracks, idleDur);
  builder.addAnimation('Idle', idleTracks);

  // 2. WALK (0.72s bouncy chibi trot / glide)
  const walkDur = 0.72;
  const walkTracks = [
    sampleTrack(hips, 'translation', walkDur, 16, (t) => [
      0, meta.hipsY + (hover ? 0.04 + Math.sin(t * PI2) * 0.025 : Math.abs(Math.sin(t * PI2)) * 0.048), 0,
    ]),
    sampleTrack(hips, 'rotation', walkDur, 16, (t) => quatFromEuler(
      hover ? 0.14 : 0.07, Math.sin(t * PI2) * 0.08, Math.sin(t * PI2) * 0.055,
    )),
    sampleTrack(head, 'rotation', walkDur, 16, (t) => quatFromEuler(
      -0.05 + Math.cos(t * PI2 * 2) * 0.03, -Math.sin(t * PI2) * 0.06, -Math.sin(t * PI2) * 0.04,
    )),
    sampleTrack(armL, 'rotation', walkDur, 16, (t) => arm(1, Math.sin(t * PI2), 'Walk')),
    sampleTrack(armR, 'rotation', walkDur, 16, (t) => arm(-1, Math.sin(t * PI2), 'Walk')),
    sampleTrack(legL, 'rotation', walkDur, 16, (t) => quatFromEuler(hover ? 0.15 + Math.sin(t * PI2) * 0.12 : -Math.sin(t * PI2) * 0.62, 0, 0)),
    sampleTrack(legR, 'rotation', walkDur, 16, (t) => quatFromEuler(hover ? 0.15 - Math.sin(t * PI2) * 0.12 : Math.sin(t * PI2) * 0.62, 0, 0)),
  ];
  if (hasTail) {
    walkTracks.push(sampleTrack(tail, 'rotation', walkDur, 16, (t) => quatFromEuler(0.08, Math.sin(t * PI2) * tailWagAmp * 1.25, 0)));
  }
  if (hasWings) {
    walkTracks.push(
      sampleTrack(wingL, 'rotation', walkDur, 16, (t) => quatFromEuler(0, -0.18 + Math.sin(t * PI2) * 0.32, 0.08)),
      sampleTrack(wingR, 'rotation', walkDur, 16, (t) => quatFromEuler(0, 0.18 - Math.sin(t * PI2) * 0.32, -0.08)),
    );
  }
  swirl(walkTracks, walkDur);
  builder.addAnimation('Walk', walkTracks);

  // 3. JUMP (0.95s squash anticipation -> launch -> airborne tuck -> landing squash)
  const jumpDur = 0.95;
  const jumpTracks = [
    sampleTrack(hips, 'translation', jumpDur, 20, (t) => {
      let dy = 0;
      if (t < 0.18) dy = -0.04 * Math.sin((t / 0.18) * Math.PI);
      else if (t < 0.80) {
        const u = (t - 0.18) / 0.62;
        dy = Math.sin(u * Math.PI) * 0.34;
      } else {
        const u = (t - 0.80) / 0.20;
        dy = -0.035 * Math.sin(u * Math.PI);
      }
      return [0, meta.hipsY + dy, 0];
    }),
    sampleTrack(torso, 'scale', jumpDur, 20, (t) => {
      let sy = 1;
      if (t < 0.18) sy = 1 - 0.12 * Math.sin((t / 0.18) * Math.PI);
      else if (t < 0.45) sy = 1 + 0.09 * Math.sin(((t - 0.18) / 0.27) * Math.PI);
      else if (t > 0.78) sy = 1 - 0.11 * Math.sin(((t - 0.78) / 0.22) * Math.PI);
      const sxz = 1 / Math.sqrt(sy);
      return [sxz, sy, sxz];
    }),
    sampleTrack(armL, 'rotation', jumpDur, 20, (t) => {
      const lift = t > 0.16 && t < 0.82 ? Math.sin(((t - 0.16) / 0.66) * Math.PI) : 0;
      return arm(1, 0, 'Jump', lift);
    }),
    sampleTrack(armR, 'rotation', jumpDur, 20, (t) => {
      const lift = t > 0.16 && t < 0.82 ? Math.sin(((t - 0.16) / 0.66) * Math.PI) : 0;
      return arm(-1, 0, 'Jump', lift);
    }),
    sampleTrack(legL, 'rotation', jumpDur, 20, (t) => {
      const air = t > 0.18 && t < 0.80 ? Math.sin(((t - 0.18) / 0.62) * Math.PI) : 0;
      return quatFromEuler(air * 0.38, 0, 0.06 * air);
    }),
    sampleTrack(legR, 'rotation', jumpDur, 20, (t) => {
      const air = t > 0.18 && t < 0.80 ? Math.sin(((t - 0.18) / 0.62) * Math.PI) : 0;
      return quatFromEuler(air * 0.38, 0, -0.06 * air);
    }),
  ];
  if (hasWings) {
    jumpTracks.push(
      sampleTrack(wingL, 'rotation', jumpDur, 20, (t) => quatFromEuler(0, -0.1 + Math.sin(t * PI2 * 2) * 0.48, 0.1)),
      sampleTrack(wingR, 'rotation', jumpDur, 20, (t) => quatFromEuler(0, 0.1 - Math.sin(t * PI2 * 2) * 0.48, -0.1)),
    );
  }
  swirl(jumpTracks, jumpDur);
  builder.addAnimation('Jump', jumpTracks);

  // 4. CELEBRATE: dip, lift one arm, hold the salute, settle into idle.
  // Foot positions stay planted. The sword and staff stay clear of the face.
  const smooth = t => {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  };
  const salute = t => smooth((t - .12) / .23) * smooth((1 - t) / .3);
  const dip = t => smooth(t / .12) * smooth((.3 - t) / .18);
  const cheer = (side, t) => {
    const a = salute(t);
    const home = arm(side, 0, 'Idle');
    if (side < 0 && ['samurai', 'wizard', 'reaper'].includes(id)) return arm(side, 0, 'Idle', a * .35);
    const target = id === 'fox' && !rig.friend ? quatFromEuler(-.12, 0, side === 1 ? .6 : .32)
      : id === 'samurai' ? quatFromEuler(-1.35, 0, .55)
      // Keep raised hands clear of long hair.
      : rig.longHair ? (side === 1 ? quatFromEuler(0, -.95, 1.80) : quatFromEuler(-.55, 0, -.45))
      : quatFromEuler(side === 1 ? -.72 : -.48, 0, side === 1 ? 2.18 : -.48);
    // Normalized quaternion blend from the individual character's home pose.
    const q = home.map((v, i) => v + (target[i] - v) * a);
    const length = Math.hypot(...q);
    return q.map(v => v / length);
  };
  const track = (node, fn) => sampleTrack(node, 'rotation', celDur, 40, fn);
  const celTracks = [
    track(torso, t => quatFromEuler(.14 * dip(t) - .05 * salute(t), -.13 * salute(t), 0)),
    track(head, t => quatFromEuler(.18 * dip(t) - .08 * salute(t), .19 * salute(t), tilt - .06 * salute(t))),
    track(armL, t => cheer(1, t)),
    track(armR, t => cheer(-1, t)),
  ];
  if (hasTail) celTracks.push(track(tail, t => quatFromEuler(.12, Math.sin(t * PI2 * 2) * tailWagAmp, 0)));
  if (hasWings) {
    celTracks.push(track(wingL, t => quatFromEuler(0, -.25 - .4 * salute(t), .15)));
    celTracks.push(track(wingR, t => quatFromEuler(0, .25 + .4 * salute(t), -.15)));
  }
  swirl(celTracks, celDur);
  if (rig.burst) celTracks.push(sampleTrack(rig.swirl, 'scale', celDur, 24, t => Array(3).fill(Math.max(.001, salute(t)))));
  if (rig.grin != null) celTracks.push(sampleTrack(rig.grin, 'scale', celDur, 24, t => Array(3).fill(Math.max(.001, salute(t)))));
  builder.addAnimation('Celebrate', celTracks);
}

module.exports = { createChibiRig, addStandardAnimations };
