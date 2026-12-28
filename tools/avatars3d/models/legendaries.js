// Sculpted 3D chibi Legendary avatars: Shadow Phoenix, Moon Wolf, Thunder Tiger, Gold Lion
// Each directly modeled after its painted portrait in public/avatars/*.webp with metallic gold armor & emissive effects!
'use strict';

const { plate } = require('./forge');
const { smoothstep, hexToRgb255 } = require('../math');
const {
  makeSculptSphere, makeSuperEllipsoid, makeTube, makeSculptEar, makeBlade, makeGem, makeTorus, makeCapsule,
  transformMesh, mergeMeshes, mirrorX,
} = require('../mesh');
const { paintTexture, makeCoatTexture, mixRgb, fbm } = require('../textures');
const { GlbBuilder } = require('../glb');
const { createChibiRig, addStandardAnimations } = require('../rig');
const { makeChibiHead, makeChibiTorso, makeChibiArm, makeChibiLeg, jewelEyes, makePauldron } = require('../parts');

// Shared Legendary ornate armored torso & limbs builder (obsidian/navy + gleaming gold filigree + chest gem + winged pauldrons)
function addLegendaryArmorBody(b, rig, {
  prefix, mBaseArmor, mGold, mGem, mCape, mSecondary = null,
  angel = false, hipsY = 0.275, capeStyle = 'tunic', shoulderAuraMesh = null, mAura = null,
}) {
  const torsoBase = makeChibiTorso({ height: 0.375, rBelly: 0.216, rChest: 0.194, rNeck: 0.126, baseDrop: 0.055 });
  const collarGold = transformMesh(makeTorus({ R: 0.162, r: 0.026, segU: 28, segV: 12 }), { pos: [0, 0.338, 0.005] });
  const waistBelt = transformMesh(makeTorus({ R: 0.212, r: 0.026, segU: 30, segV: 12 }), { pos: [0, 0.050, 0] });
  const pBaseL = transformMesh(makePauldron({ scaleX: 1, width: 0.144, height: 0.114, depth: 0.144 }), { pos: [0.222, 0.295, 0], rot: [0, 0, 0.18] });
  const tunicFront = transformMesh(makeBlade({ length: 0.18, width: 0.17, thickness: 0.026, bendZ: 0.025 }), { pos: [0, 0.055, 0.172], rot: [Math.PI - 0.14, 0, 0] });
  const capeBack = transformMesh(makeBlade({
    length: capeStyle === 'royal' ? 0.42 : 0.25,
    width: capeStyle === 'royal' ? 0.38 : 0.26,
    thickness: 0.030, bendZ: -0.04,
  }), { pos: [0, capeStyle === 'royal' ? 0.26 : 0.075, -0.180], rot: [Math.PI + 0.18, 0, 0] });

  const shell=[],rim=[],stones=[];
  const inset=(key,x,y,z,w,h,d,roll=0,paired=false)=>{
    for(const [target,section] of [[rim,'rim'],[shell,'face']]){
      const part=plate(key,x,y,z,w,h,d,roll,section);
      target.push(part);
      if(paired) target.push(mirrorX(part));
    }
  };
  const gem=(x,y,z,w,h,paired=false)=>{
    const m=transformMesh(makeGem({rx:w,ry:h,rz:.021,sides:8}),{pos:[x,y,z]});
    stones.push(m);
    if(paired) stones.push(mirrorX(m));
  };
  const relief=(points,radius,paired=false,taper=()=>1,material=rim)=>{
    const m=makeTube({points,segL:Math.max(10,points.length*3),segR:8,radiusFn:t=>radius*taper(t)});
    material.push(m);
    if(paired) material.push(mirrorX(m));
  };
  const badge=(key,x,y,z,w,h,roll=0,paired=false)=>{
    const part=plate(key,x,y,z,w,h,.042,roll);
    rim.push(part);
    if(paired) rim.push(mirrorX(part));
  };
  // Each suit has its own plate pattern. Keep trim, enamel and gems batched
  // into the same three torso primitives regardless of the ornament count.
  let guard;
  if(prefix==='GLion'){
    guard='shield';
    // A broad gorget and a relief crown with a central ruby.
    inset('shield',0,.192,.246,.221,.157,.138);
    inset('disc',.285,.278,.178,.133,.126,.215,0,true);
    badge('disc',.285,.278,.193,.079,.078,0,true);
    gem(.285,.278,.2,.039,.05,true);
    for(let j=-1;j<=1;j++) badge('kite',j*.072,.211,.268,.05,j === 0 ? .093 : .071,-j*.37);
    relief([[-.104,.154,.25],[0,.135,.272],[.104,.154,.25]],.015);
    gem(0,.209,.278,.029,.044);
    inset('shield',0,.037,.236,.078,.056,.052);
  } else if(prefix==='TTiger'){
    guard='lame';
    // Segmented racing cuirass with one oversized shoulder guard.
    for(let j=0;j<3;j++) inset('lame',0,.106+j*.084,.224+j*.009,.153+j*.019,.059,.072);
    inset('lame',.291,.284,.193,.15,.124,.208,.19);
    for(let j=0;j<3;j++) inset('lame',-.285,.203+j*.072,.146+j*.022,.119,.055,.11,-.19);
    for(let j=-1;j<=1;j++) {
      const x=.29+j*.061,z=.203-.014*j*j;
      relief([[x+.034,.352,z-.028],[x,.292,z],[x-.017,.232,z-.006]],.014,false,t=>1-.7*t,stones);
    }
    inset('kite',0,.188,.268,.063,.132,.089);
    gem(0,.188,.272,.028,.082);
  } else if(prefix==='SPx'){
    guard='talon';
    // Flight feathers fold into a V around a suspended ember.
    for(let j=0;j<3;j++){
      inset('plume',.119,.139+j*.063,.213+j*.018,.149,.078,.123,.07,true);
      inset('talon',.28+j*.027,.211+j*.054,.148+j*.016,.096,.115,.153,-.36,true);
    }
    badge('talon',0,.19,.267,.077,.121);
    gem(0,.191,.275,.048,.08);
    relief([[.024,.148,.265],[.086,.217,.255],[.101,.304,.225]],.015,true,t=>1-.95*t,stones);
  } else if(angel){
    guard='petal';
    // A halo encircles a four-pointed star above the feather mantle.
    for(let j=0;j<3;j++){
      inset('petal',.185+j*.072,.242+j*.018,.181-j*.024,.058,.134,.11,-.42-j*.23,true);
    }
    inset('disc',0,.197,.226,.146,.135,.121);
    rim.push(transformMesh(makeTorus({R:.098,r:.009,segU:36,segV:8}),{pos:[0,.2,.233],rot:[Math.PI/2,0,0]}));
    badge('kite',0,.2,.254,.043,.131);
    badge('kite',0,.2,.253,.134,.042);
    gem(0,.2,.26,.04,.047);
    inset('petal',0,.046,.24,.038,.067,.058);
  } else {
    guard='kite';
    // Frost fangs hang from a pelt, flanking a crescent and its rising moon.
    inset('disc',0,.193,.232,.158,.14,.135);
    inset('talon',.26,.292,.169,.121,.139,.216,.13,true);
    for(let j=0;j<2;j++) badge('talon',.218+j*.086,.246+j*.02,.166-j*.016,.051,.117-j*.021,.17,true);
    relief(Array.from({length:13},(_,j)=>{
      const a=(j/12-.5)*Math.PI*1.3;
      return [.105*Math.sin(a),.222-.099*Math.cos(a),.24];
    }),.031,false,t=>.04+.96*Math.sin(t*Math.PI));
    stones.push(transformMesh(makeSculptSphere({rx:.044,ry:.044,rz:.019,segU:20,segV:12}),{pos:[0,.223,.244]}));
    gem(0,.039,.239,.026,.042);
  }
  const prims = [
    { mesh: mergeMeshes([torsoBase, ...shell, pBaseL, mirrorX(pBaseL)]), material: mBaseArmor },
    { mesh: mergeMeshes([collarGold, waistBelt, ...rim]), material: mGold },
    { mesh: mergeMeshes(stones), material: mGem },
    { mesh: mergeMeshes(capeStyle === 'royal' ? [tunicFront] : [tunicFront, capeBack]), material: mCape },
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
        { mesh: mergeMeshes([a.arm,plate(guard,side*.043,-.157,.096,.065,.068,.059,side*.19,'face')]), material: mBaseArmor },
        { mesh: mergeMeshes([a.paw, cuff,plate(guard,side*.043,-.157,.096,.065,.068,.059,side*.19,'rim')]), material: mGold },
      ]),
    });
  }

  // Armored greave legs
  const { leg, foot } = makeChibiLeg({ hipHeight: hipsY, rThigh: 0.086, rAnkle: 0.068, footLen: 0.130, footW: 0.084, footH: 0.058 });
  const bootTrim = transformMesh(makeTorus({ R: 0.074, r: 0.013, segU: 18, segV: 8 }), { pos: [0, -0.200, 0.012] });
  const legMesh = b.addMesh(`${prefix}Leg`, [
    { mesh: mergeMeshes([leg, foot,plate(guard,0,-.118,.117,.078,.092,.086,0,'face')]), material: mBaseArmor },
    { mesh: mergeMeshes([bootTrim,plate(guard,0,-.118,.117,.078,.092,.086,0,'rim')]), material: mGold },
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
  const mGold = b.addMaterial({ name: 'SPxAmethystArmor', color: '#995bfa', metallic: 0.48, roughness: 0.34 });
  const mBeak = b.addMaterial({ name: 'SPxGoldBeak', color: '#e6ae3e', metallic: 0.60, roughness: 0.24 });
  const mObsidian = b.addMaterial({ name: 'SPxObsidian', color: '#181422', metallic: 0.64, roughness: 0.32 });
  const mCape = b.addMaterial({ name: 'SPxCrimsonCape', color: '#781028', roughness: 0.72 });
  const mCrimsonGem = b.addMaterial({ name: 'SPxCrimsonGem', color: '#ff2438', emissive: '#ff1228', emissiveIntensity: 1.10, roughness: 0.08 });

  const headBase = makeSculptSphere({
    rx: 0.248, ry: 0.238, rz: 0.246, segU: 40, segV: 28,
    deform: ([x, y, z], sx, sy, sz) => {
      x += Math.sign(x) * Math.exp(-Math.pow((sy + 0.10) * 3.0, 2)) * Math.abs(sx) * 0.036;
      if (sz > 0.2) z -= Math.exp(-Math.pow((Math.abs(sx) - 0.35) * 5.2, 2) - Math.pow((sy - 0.02) * 5.5, 2)) * 0.026;
      return [x, y, z];
    },
  });
  const beakTop = makeTube({
    points: [[0, -0.009, 0.215], [0, -0.02, 0.289], [0, -0.043, 0.333], [0, -0.076, 0.328]],
    segL: 18, segR: 12,
    radiusFn: (t) => [0.062 * Math.pow(1 - t * 0.90, 0.78), 0.056 * Math.pow(1 - t * 0.88, 0.78)],
  });
  const beakLow = transformMesh(makeSculptSphere({ rx: 0.038, ry: 0.025, rz: 0.052, segU: 16, segV: 12 }), { pos: [0, -0.058, 0.278] });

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
      { mesh: headBase, material: mPlumage },
      { mesh: mergeMeshes(darkPlumes), material: mDarkFeather },
      { mesh: mergeMeshes([beakTop, beakLow]), material: mBeak },
      jewelEyes(b, '#4c0d68', '#ff4c97'),
      { mesh: mergeMeshes(flames), material: mFlame },
    ]),
  });

  addLegendaryArmorBody(b, rig, { prefix: 'SPx', mBaseArmor: mObsidian, mGold, mGem: mCrimsonGem, mCape });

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
function buildMoonWolf(angel = false) {
  const b = new GlbBuilder('Avatar_MoonWolf');
  const rig = createChibiRig(b, {
    hipsY: 0.275, torsoY: 0.0, headY: 0.375,
    armPosL: [0.225, 0.26, 0.0], armPosR: [-0.225, 0.26, 0.0],
    legPosL: [0.102, 0.0, 0.0], legPosR: [-0.102, 0.0, 0.0],
    tailPos: [0, 0.08, -0.175], accessoryY: 0.29,
  });

  // Silver-frost wolf fur texture with white facial mask & icy blue rim sheen (moonwolf.webp!)
  const furTex = b.addTexture(makeCoatTexture({
    topHex: angel ? '#ffecff' : '#dce6f5', botHex: angel ? '#b477ed' : '#7d92b2', furAmp: 12,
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
  const mFrostAura = b.addMaterial({ name: 'MoonWolfFrost', color: angel ? '#f591ff' : '#4ad4ff', emissive: angel ? '#bc42ff' : '#009cff', emissiveIntensity: 0.80, roughness: 0.28 });
  const mArmor = b.addMaterial({ name: 'MoonWolfArmor', color: angel ? '#523096' : '#1b2744', metallic: 0.49, roughness: 0.38 });
  const mGold = b.addMaterial({ name: 'MoonWolfSilver', color: angel ? '#ffd688' : '#9ee6ff', metallic: 0.55, roughness: 0.34 });
  const mSapphire = b.addMaterial({ name: 'MoonWolfSapphire', color: angel ? '#fc66ff' : '#14a6ff', emissive: angel ? '#ff26ee' : '#0088ff', emissiveIntensity: 0.95, metallic: 0.18, roughness: 0.10 });
  const mCape = b.addMaterial({ name: 'MoonWolfCape', color: angel ? '#8430cb' : '#213a6b', roughness: 0.72 });
  const mNose = b.addMaterial({ name: 'MoonWolfNose', color: '#171b24', roughness: 0.22 });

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

  const nose = transformMesh(makeSculptSphere({ rx: 0.036, ry: 0.026, rz: 0.026, segU: 18, segV: 12 }), { pos: [0, -0.040, 0.336] });

  b.addNode({
    name: 'MoonWolfHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('MoonWolfHead', [
      { mesh: mergeMeshes([headBase, earOutL, mirrorX(earOutL)]), material: mFur },
      { mesh: mergeMeshes([snout, ...ruffParts]), material: mFrostWhite },
      { mesh: mergeMeshes([earInL, mirrorX(earInL)]), material: mGold },
      { mesh: mergeMeshes([...frostTips, ...frostTips.map(mirrorX)]), material: mFrostAura },
      { mesh: nose, material: mNose },
      jewelEyes(b, angel ? '#642696' : '#19367e', angel ? '#ff89f9' : '#40edff'),
    ]),
  });

  addLegendaryArmorBody(b, rig, { prefix: 'MoonWolf', angel, mBaseArmor: mArmor, mGold, mGem: mSapphire, mCape });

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
  const mArmor = b.addMaterial({ name: 'TTigerStormArmor', color: '#182442', metallic: 0.49, roughness: 0.38 });
  const mGold = b.addMaterial({ name: 'TTigerCopper', color: '#e5722a', metallic: 0.58, roughness: 0.34 });
  const mBolt = b.addMaterial({ name: 'TTigerLightning', color: '#4de4ff', emissive: '#009cff', emissiveIntensity: 1.05, roughness: 0.12 });
  const mSapphire = b.addMaterial({ name: 'TTigerSapphire', color: '#1488ff', emissive: '#006eff', emissiveIntensity: 0.98, metallic: 0.2, roughness: 0.10 });
  const mCape = b.addMaterial({ name: 'TTigerCape', color: '#1a3670', roughness: 0.74 });
  const mNose = b.addMaterial({ name: 'TTigerNose', color: '#3a1a1c', roughness: 0.28 });

  const headBase = makeChibiHead({ rx: 0.274, ry: 0.246, rz: 0.262, cheekPuff: 0.048, snoutBulge: 0.042, brow: 0.024 });
  const earOutL = transformMesh(makeSculptSphere({ rx: 0.082, ry: 0.082, rz: 0.054, segU: 20, segV: 14 }), { pos: [0.198, 0.195, -0.005] });
  const earInL = transformMesh(makeSculptSphere({ rx: 0.046, ry: 0.046, rz: 0.026, segU: 16, segV: 12 }), { pos: [0.198, 0.194, 0.030] });
  const padL = transformMesh(makeSculptSphere({ rx: 0.068, ry: 0.046, rz: 0.048, segU: 18, segV: 12 }), { pos: [0.042, -0.064, 0.242] });
  const chin = transformMesh(makeSculptSphere({ rx: 0.056, ry: 0.040, rz: 0.042, segU: 16, segV: 10 }), { pos: [0, -0.102, 0.232] });
  const nose = transformMesh(makeSculptSphere({ rx: 0.038, ry: 0.026, rz: 0.024, segU: 18, segV: 12 }), { pos: [0, -0.038, 0.285] });

  // Crackling sculpted electric-blue lightning bolts framing cheeks & ears (iconic thundertiger.webp!)
  const bolt1L = makeTube({ points: [[0.23, 0.10, 0.04], [0.31, 0.16, 0.01], [0.27, 0.23, -0.01], [0.35, 0.30, -0.03]], segL: 14, segR: 8, radiusFn: (t) => 0.018 * (1 - 0.55 * t) });
  const bolt2L = makeTube({ points: [[0.24, -0.04, 0.05], [0.32, -0.01, 0.02], [0.29, -0.09, 0.00], [0.36, -0.06, -0.02]], segL: 14, segR: 8, radiusFn: (t) => 0.016 * (1 - 0.55 * t) });

  b.addNode({
    name: 'TTigerHeadMesh', parent: rig.head, translation: [0, 0.228, 0],
    mesh: b.addMesh('TTigerHead', [
      { mesh: mergeMeshes([headBase, earOutL, mirrorX(earOutL)]), material: mFur },
      { mesh: mergeMeshes([earInL, mirrorX(earInL), padL, mirrorX(padL), chin]), material: mWhite },
      { mesh: nose, material: mNose },
      jewelEyes(b, '#13296b', '#09f2ff'),
          ]),
  });

  // Shoulder lightning arcs!
  const shBoltL = makeTube({ points: [[0.22, 0.34, -0.02], [0.32, 0.42, -0.05], [0.28, 0.49, -0.06], [0.37, 0.56, -0.08]], segL: 14, segR: 8, radiusFn: (t) => 0.018 * (1 - 0.55 * t) });
  addLegendaryArmorBody(b, rig, {
    prefix: 'TTiger', mBaseArmor: mArmor, mGold, mGem: mSapphire, mCape,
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
  const mArmor = b.addMaterial({ name: 'GLionObsidian', color: '#1b1824', metallic: 0.49, roughness: 0.38 });
  const mGold = b.addMaterial({ name: 'GLionGoldArmor', color: '#f5c246', metallic: 0.68, roughness: 0.31 });
  const mRuby = b.addMaterial({ name: 'GLionRubyGem', color: '#e81e28', emissive: '#e81818', emissiveIntensity: 0.92, metallic: 0.2, roughness: 0.10 });
  const mCape = b.addMaterial({ name: 'GLionRoyalCape', color: '#9c1424', roughness: 0.74 });
  const mFurTrim = b.addMaterial({ name: 'GLionFurTrim', color: '#f2e8d4', roughness: 0.84 });
  const mNose = b.addMaterial({ name: 'GLionNose', color: '#2b160c', roughness: 0.26 });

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
  const nose = transformMesh(makeSculptSphere({ rx: 0.042, ry: 0.028, rz: 0.026, segU: 18, segV: 12 }), { pos: [0, -0.036, 0.282] });

  b.addNode({
    name: 'GLionHeadMesh', parent: rig.head, translation: [0, 0.235, 0],
    mesh: b.addMesh('GLionHead', [
      { mesh: mergeMeshes([headBase, earL, mirrorX(earL)]), material: mFur },
      { mesh: mergeMeshes(maneLocks), material: mMane },
      { mesh: mergeMeshes([padL, mirrorX(padL), chin]), material: mCream },
      { mesh: nose, material: mNose },
      jewelEyes(b, '#8f2c06', '#ffb01c', { x: 0.104, z: 0.225 }),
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

module.exports = { buildShadowPhoenix, buildMoonWolf, buildThunderTiger, buildGoldLion };
