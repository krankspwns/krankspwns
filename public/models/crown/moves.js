// How each creature moves. Every rig returns a pose function of the attack state.
import { hound } from './hounds.js?v=1';
const { sin, cos, max, min, PI, atan2, hypot } = Math;
const crowned = (b, tier) => b.crown?.scale.setScalar(tier >= 2 ? 1 : .001);
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, smooth = v => { const k = clamp(v); return k * k * (3 - 2 * k); };
const still = () => 0;
// `trail(ms)` is how far the creature's heading has turned since that long ago, so whatever follows the head can still be on the old line.
function dragon(b, root, tier, T) {
  crowned(b, tier);
  const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), M = new T.Matrix4();
  // rush: how fast it flies. charge: drawing breath, neck folded back. shot: the thrust that throws the fire.
  return ({ bite = 0, t = 0, trail = still, rush = 0, charge = 0, shot = 0 }) => {
    const R = smooth(rush), C = smooth(charge) * (1 - smooth(shot)), S = smooth(shot);
    root.rotation.set(0, -.34 + .10 * sin(t * .0021), 0);
    // A wave travels down the spine, flatter at speed. Each link also keeps the heading the head had a little earlier.
    let x = 36 - 5 * C, y = -2 * C, z = 0;
    for (let i = 0; i < 15; i++) {
      const u = i / 14, w = i * .56 - t * .0062, neck = max(0, 1 - i / 5);
      const a = .22 * (1 - .5 * R) + 1.22 * (1 - .30 * R) * sin(w + .5) * min(1, .25 + u * 1.5) * (1 - .55 * C * neck) + C * 1.05 * sin(i * .95 + .35) * min(1, neck * 1.6) - S * .25 * neck + trail(40 + i * 26) * .85;
      const c = .62 * cos(w * .8) * min(1, u * 2), q = b['s' + i]; q.position.set(x, y, z);
      X.set(cos(a) * cos(c), sin(a) * cos(c), -sin(c)); Z.set(sin(c) * .8, .10 * sin(w), 1).addScaledVector(X, -Z.dot(X)).normalize(); Y.crossVectors(Z, X); q.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
      x -= X.x * 24; y -= X.y * 24; z -= X.z * 24;
    }
    // The head leads: it holds its line while the neck works behind it.
    b.head.position.set(41 - 3 * C + 3 * S, 5 + 1.6 * sin(t * .006) * (1 - R), 0); b.head.rotation.set(.06 * sin(t * .004), .05 * sin(t * .005), .10 + .14 * bite - .03 * sin(t * .006) + .10 * C - .12 * S); b.head.scale.setScalar(1.36); b.jaw.rotation.z = .08 - .44 * max(0, bite - .1);
    for (const [k, s] of [['l', 0], ['r', 1.7]]) {
      // Paddling when it hovers; at speed the legs fold back along the belly, hind pair a moment later.
      for (const [n, lag] of [['arm', 0], ['leg', 1.4]]) { const v = sin(t * .0068 - s - lag), r = R * (n === 'arm' ? 1 : .9); b[n + k].rotation.z = mix(.25 + .50 * v, -1.35 + .10 * v, r); b[n + k + '2'].rotation.z = mix(-.15 - .35 * v, -.35 - .08 * v, r); b[n + k + '3'].rotation.z = mix(.1 - .4 * v, -.55, r); }
      for (let j = 0; j < 5; j++) { const q = b['wh' + k + j]; q.rotation.z = (j ? -.05 : .34 - .25 * R) + (.20 - .08 * R) * sin(t * .0072 - j * .9 + s) + clamp(trail(60 + j * 45) - trail(20 + j * 45), -.4, .4) * .6; q.rotation.y = (k === 'l' ? 1 : -1) * (j ? -.08 : .55 - .2 * R) + .12 * sin(t * .006 - j + s); }
    }
  };
}
// One wing beat: a quick push down, then a slower lift. 1 is wings high, -1 wings low.
export const DOWN = .38;
export const wingbeat = flap => { const p = flap / (2 * PI) - Math.floor(flap / (2 * PI)); return p < DOWN ? cos(PI * p / DOWN) : -cos(PI * (p - DOWN) / (1 - DOWN)); };
function eagle(b, root, tier) {
  crowned(b, tier);
  return ({ flap = 0, dive = 0, bite = 0, t = 0 }) => {
    const p = flap / (2 * PI) - Math.floor(flap / (2 * PI)), high = wingbeat(flap), late = wingbeat(flap - .55), tip = wingbeat(flap - .95), open = 1 - .80 * smooth(dive * 1.3);
    // On the lift the wing draws in at the wrist so it slips through the air; on the push it is spread flat.
    const lift = p > DOWN ? sin(PI * (p - DOWN) / (1 - DOWN)) ** 2 : 0, fold = lift * open, talons = smooth((dive - .45) / .5), tuck = smooth(dive * 1.3);
    // The push carries the body up, so it is highest just after the wings reach the bottom.
    root.rotation.set(.10 + .16 * sin(t * .003), -.62, .08 * dive); b.root.position.y = -9 * wingbeat(flap - .7) * open; b.root.rotation.z = .08 * late * open - .16 * tuck + .30 * talons;
    b.neck.rotation.z = -.05 * late * open + .16 * tuck - .16 * talons; b.head.rotation.z = -.04 * late * open + .06 * dive - .10 * talons; b.head.scale.setScalar(1.36); b.jaw.rotation.z = -.08 - .45 * max(bite, talons);
    for (const [k, s] of [['l', 1], ['r', -1]]) {
      const w = b['wing' + k], e = b['wing' + k + '2'], h = b['wing' + k + '3'];
      w.rotation.set(-s * (.28 + .80 * high * open + .45 * tuck), s * (.62 * tuck + .26 * fold), 0);
      e.rotation.set(-s * (.55 * (late - high) * open - .06), -s * (.50 * tuck + .52 * fold), 0);
      h.rotation.set(-s * (.62 * (tip - late) * open), s * (.95 * tuck + .80 * fold), 0);
      // Legs trail tucked under the tail, then swing through and reach just before the strike.
      b['leg' + k].rotation.z = -1.25 - .15 * tuck * (1 - talons) + 2.15 * talons + .06 * late; b['foot' + k].rotation.z = -.4 + .95 * talons;
    }
    b.tail.rotation.set(.12 * sin(t * .004), 0, .10 * tip * open + .10 * tuck - .38 * talons);
  };
}
function shark(b, root, tier) {
  // swim: phase of the tail beat. power: how hard it swims. lean: roll into a turn. shake: side to side with a mouthful.
  return ({ bite = 0, t = 0, swim = t * .0125, power = 0, lean = 0, shake = 0, trail = still }) => {
    const w = swim, H = 1 + .7 * power, held = shake;
    root.rotation.set(.07 * sin(t * .005) + lean, -.36 - .10 * sin(w) * (1 - .5 * power) + .10 * held, .05 * bite);
    // The beat grows towards the tail, and each part bends to the line the head took a moment ago.
    b.mid.rotation.y = .13 * H * sin(w - .7) - .26 * held; b.back.rotation.y = .27 * H * sin(w - 1.5) - .34 * held; b.tail.rotation.y = .44 * H * sin(w - 2.4) - .30 * held;
    b.mid.rotation.z = clamp(trail(70), -.45, .45) * .55; b.back.rotation.z = clamp(trail(150) - trail(70), -.45, .45) * .8; b.tail.rotation.z = clamp(trail(240) - trail(150), -.45, .45);
    b.jaw.rotation.z = .05 - .42 * bite; b.jaw.position.x = 46 + 3 * bite; b.helm.scale.setScalar(tier >= 2 ? 1 : .001);
    // Fins fold back when it drives forward and tip like wings when it leans.
    b.finl.rotation.set(.16 * sin(t * .006) - .30 * lean, .30 * power, 0); b.finr.rotation.set(-.16 * sin(t * .006) - .30 * lean, -.30 * power, 0);
  };
}
const WRAP = 3.7;        // radians of the ring an arm goes round
const SHARP = 1.3;        // the most one link of an arm may bend against the last
function kraken(b, root, tier, T) {
  crowned(b, tier); const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), A = new T.Vector3(), M = new T.Matrix4(), line9 = () => Array.from({ length: 9 }, () => new T.Vector3()), P = line9(), lines = [line9(), line9()];
  // Arms leave one after another: the two rearing pairs first, then the ones that grab.
  const arms = [], turn = [0, .55, .30, .80]; for (const a of [-1, 1]) for (let i = 0; i < 4; i++) arms.push({ a, i, wait: turn[i] + (a > 0 ? .20 : 0), on: !((tier === 1 && i === 1) || (tier < 3 && i === 3)) });
  return ({ rise = 1, reach = 1, squeeze = 0, t = 0, x = 0, y = 0 }) => {
    // It gathers itself low and wide before the grab, then stretches tall as it squeezes.
    const gather = sin(PI * clamp((reach - .25) / .75)) ** 2 * (1 - squeeze), grip = sin(PI * min(1, squeeze * 1.15));
    root.scale.setScalar(max(.01, rise)); b.head.rotation.set(.05 * sin(t * .004) + .10 * squeeze - .08 * gather, .16 * sin(t * .0032), .05 * sin(t * .0026)); b.head.position.y = 10 + 5 * sin(t * .006) - 7 * gather + 4 * grip;
    const breath = 1 + .025 * sin(t * .006) + .11 * gather - .06 * grip; b.head.scale.set(breath, 1 / breath, breath); b.beak.scale.set(1 + .08 * squeeze, 1 + .75 * squeeze + .06 * sin(t * .01), 1);
    arms.forEach(({ a, i, on, wait }, n) => {
      const theta = t * .0052 + i * 1.4 + a, own = clamp(reach * 1.8 - wait * .8);
      // The reach runs out along the arm, so the tip is last to arrive.
      const out = u => smooth(own * (1 + .45 * u) - .45 * u * (1 - own)) * own ** (u * .9);
      if (i < 2) {     // rearing arms curl over behind the shoulders: hanging low (0) and thrown up (1)
        for (const hold of [0, 1]) for (let j = 0; j < 9; j++) {
          const u = j / 8, k = u * (hold ? 1 : .32), sway = sin(theta - u * 2.4) * 15 * u;
          lines[hold][j].set(a * (26 + (138 - i * 38 + sway) * sin(k * 2.15) + 26 * sin(k * 7) * k), -9 - 26 * sin(k * 6) + k * (122 - i * 51 + sway) - 34 * k ** 6, -25 - i * 16 + 8 * sin(theta + k * 3));
        }
      } else {         // front arms coil round the hand
        const f = i === 2 ? 1 : -1;
        const open = (u, q) => { const k = u * .32, sway = sin(theta - u * 2.4) * 15 * u; return q.set(a * (14 + (138 + sway) * sin(u * 2.5) * .52), -14 - (38 + f * 18) * sin(u * 3.5) + sway * u, deep(u, k)); };
        // Closed: sweep out, meet a ring round the hand along its edge, then wrap on round it. The ring tightens from the wrist to the tip.
        // One arm of each pair passes either side of the hand, whichever way the hand lies.
        const cx = x, cy = y + f * 14, off = hypot(cx, cy + 14) || 1, ux = cx / off, uy = (cy + 14) / off, vx = a * uy, vy = -a * ux, from = 1.75 + f * .15, ring = u => mix(56, 37, smooth(squeeze * 1.35 - .35 * u));
        const deep = (u, k) => (36 + f * 18 + 14 * sin(theta + k * 5)) * min(1, u * 1.6) + u * 31;
        const shut = line => {
          for (let j = 4; j < 9; j++) { const u = j / 8, at = from - (u - .5) * WRAP * 2, R = ring(u); line[j].set(cx + R * (ux * cos(at) + vx * sin(at)), cy + R * (uy * cos(at) + vy * sin(at)), deep(u, u)); }
          // The sweep up to the ring, cut into four even links.
          const E = line[4], len = .38 * hypot(E.x - a * 14, E.y + 14), c1x = a * 48 + ux * len * .4, c1y = -56 - f * 12 + uy * len * .4, c2x = E.x - (ux * sin(from) - vx * cos(from)) * len, c2y = E.y - (uy * sin(from) - vy * cos(from)) * len;
          const sweep = v => { const w = 1 - v, b0 = w * w * w, b1 = 3 * w * w * v, b2 = 3 * w * v * v, b3 = v * v * v, sway = sin(theta - v * 1.2) * 9 * sin(PI * v); return [b0 * a * 14 + b1 * c1x + b2 * c2x + b3 * E.x + a * sway, b0 * -14 + b1 * c1y + b2 * c2y + b3 * E.y + sway]; };
          const dots = Array.from({ length: 17 }, (_, i) => sweep(i / 16)), run = [0]; for (let i = 1; i < 17; i++) run.push(run[i - 1] + hypot(dots[i][0] - dots[i - 1][0], dots[i][1] - dots[i - 1][1]));
          for (let j = 0, i = 1; j < 4; j++) { const want = run[16] * j / 4; while (run[i] < want) i++; const k = (want - run[i - 1]) / (run[i] - run[i - 1] || 1); line[j].set(mix(dots[i - 1][0], dots[i][0], k), mix(dots[i - 1][1], dots[i][1], k), deep(j / 8, j / 8)); }
        };
        for (let j = 0; j < 9; j++) open(j / 8, lines[0][j]); shut(lines[1]);
      }
      // Each link turns from one to the other. Sliding the points across instead would drag the arm through itself.
      const was = [-PI / 2, -PI / 2]; let held = 0;
      P[0].copy(lines[0][0]);
      for (let j = 1; j < 9; j++) {
        const r = out((j - .5) / 8), way = [0, 1].map(hold => {
          X.subVectors(lines[hold][j], lines[hold][j - 1]); let turn = atan2(X.y, a * X.x); turn = was[hold] + atan2(sin(turn - was[hold]), cos(turn - was[hold])); was[hold] = turn;
          return [turn, hypot(X.x, X.y), X.z];
        }), want = mix(way[0][0], way[1][0], r), turn = j > 1 ? held + clamp(want - held, -SHARP, SHARP) : want, far = mix(way[0][1], way[1][1], r);
        held = turn; P[j].set(P[j - 1].x + a * cos(turn) * far, P[j - 1].y + sin(turn) * far, P[j - 1].z + mix(way[0][2], way[1][2], r));
      }
      for (let j = 0; j < 9; j++) {
        const q = b[`a${n}_${j}`]; q.position.copy(P[j]); X.subVectors(P[min(8, j + 1)], P[min(7, j)]).normalize(); if (j) X.addScaledVector(A, .8).normalize();
        // Arms curl in a flat plane, so suckers turned to the viewer always have one clear answer and never spin.
        Y.set(i < 2 ? -a * .25 : 0, .15, -1).addScaledVector(X, -Y.dot(X)).normalize(); A.copy(X);
        Z.crossVectors(X, Y); q.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); q.scale.setScalar(on ? 1 : .001); if (!on) q.position.set(0, 0, -20);
      }
    });
  };
}
// When each part of the ninja's throw starts and ends: hips, chest, upper arm, forearm, then the wrist.
export const THROW = { hips: [.42, .74], chest: [.48, .80], arm: [.52, .84], fore: [.56, .90], hand: [.62, .98] };
function ninja(b, root, tier) {
  crowned(b, tier);
  for (const k of ['l', 'r']) { b['hand' + k].scale.setScalar(1.55); b['foot' + k].scale.setScalar(1.45); b['arm' + k].scale.set(1.18, 1, 1.18); b['leg' + k].scale.set(1.16, 1, 1.16); }      // chunky, readable limbs
  // Air-tuck, draw the arm behind the head, let the throw run from the hips out to the wrist, then ease off.
  return ({ cast = 0, wind = min(1, cast / .5), rest = 0, t = 0 }) => {
    const part = n => smooth((cast - THROW[n][0]) / (THROW[n][1] - THROW[n][0])), up = smooth(wind), ease = 1 - .55 * smooth(rest), sway = sin(t * .005);
    const hips = part('hips'), chest = part('chest'), arm = part('arm'), fore = part('fore'), hand = part('hand'), hb = up * (1 - hips), cb = up * (1 - chest), ab = up * (1 - arm), fb = up * (1 - fore), wb = up * (1 - hand);
    root.rotation.set(0, -.46 + (.34 * hips - .24 * hb) * ease, .06 * sway); b.root.rotation.z = -.10 + (-.28 * hips + .24 * hb) * ease; b.root.position.y = 4 * sway + 5 * hb - 5 * hips * ease; b.root.position.x = -7 * hb + 8 * hips * ease;
    b.chest.rotation.set(0, (-.60 * cb + .62 * chest) * ease, (-.18 * chest + .14 * cb) * ease); b.head.rotation.set(0, (.62 * cb - .62 * chest) * ease - .12, .08 - .04 * chest); b.head.scale.setScalar(1.62);
    b.arml.rotation.set(.30 * ab + .1, -.2 * arm, -.35 * (1 - up) - 2.62 * ab - 4.55 * arm - .35 * arm * smooth(rest));      // over the top, finishing out in front b.arml2.rotation.z = 1.05 * (1 - up) + 1.45 * fb + .10 * fore + .35 * fore * smooth(rest); b.handl.rotation.z = -.55 * wb + .50 * hand;
    // The free arm points at the target, then pulls in to turn the shoulders.
    b.armr.rotation.set(-.30, 0, .55 + .65 * cb - .75 * chest * ease); b.armr2.rotation.z = .75 - .45 * cb + .6 * chest; b.handr.rotation.z = .2;
    b.legl.rotation.set(.12, 0, 1.35 + .10 * sway + .15 * hb - .45 * hips * ease); b.legl2.rotation.z = -2.0 + .65 * hips * ease; b.legr.rotation.set(-.12, 0, -.35 - .12 * sway + .15 * hb - .35 * hips * ease); b.legr2.rotation.z = -1.25 - .25 * sway + .55 * hips * ease; b.footl.rotation.z = -.5; b.footr.rotation.z = -.75;
    for (const s of ['l', 'r']) for (let j = 0; j < 6; j++) { const q = b['scarf' + s + j], o = s === 'l' ? 0 : 1.1; q.rotation.z = (j ? -.02 : -.42 + (o ? .28 : 0)) + (.12 + .035 * j) * sin(t * .0085 - j * .85 + o) + .16 * smooth((cast - .5 - j * .05) / .3) * (1 - smooth(rest)); q.rotation.y = .16 * sin(t * .0068 - j * .7 + o * 2); }
  };
}
export const MOVES = {
  ninja: { size: [460, 400], slit: 0, rig: ninja },
  wolf: { size: [500, 360], slit: 0, rig: hound(false) },
  kitsune: { size: [500, 400], slit: 1, rig: hound(true) },
  dragon: { size: [620, 360], slit: 1, rig: dragon },
  eagle: { size: [500, 420], slit: 0, rig: eagle },
  shark: { size: [500, 360], slit: 0, rig: shark },
  kraken: { size: [580, 380], slit: 0, rig: kraken },
};
