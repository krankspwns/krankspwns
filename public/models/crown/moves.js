// How each creature moves. Every rig returns a pose function of the attack state.
import { hound } from './hounds.js?v=1';
const { sin, cos, max, min, PI } = Math;
const crowned = (b, tier) => b.crown?.scale.setScalar(tier >= 2 ? 1 : .001);
function dragon(b, root, tier, T) {
  crowned(b, tier);
  const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), M = new T.Matrix4();
  return ({ bite = 0, t = 0 }) => {
    root.rotation.set(0, -.34 + .10 * sin(t * .0021), 0);
    // A wave travels down the spine: integrate headings from the neck back.
    let x = 36, y = 0, z = 0;
    for (let i = 0; i < 15; i++) {
      const u = i / 14, w = i * .56 - t * .0062, a = .22 + 1.22 * sin(w + .5) * min(1, .25 + u * 1.5), c = .62 * cos(w * .8) * min(1, u * 2);
      const q = b['s' + i]; q.position.set(x, y, z);
      X.set(cos(a) * cos(c), sin(a) * cos(c), -sin(c)); Z.set(sin(c) * .8, .10 * sin(w), 1).addScaledVector(X, -Z.dot(X)).normalize(); Y.crossVectors(Z, X); q.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
      x -= X.x * 24; y -= X.y * 24; z -= X.z * 24;
    }
    b.head.position.set(41, 5 + 3 * sin(t * .006), 0); b.head.rotation.set(.06 * sin(t * .004), .05 * sin(t * .005), .10 + .14 * bite - .05 * sin(t * .006)); b.head.scale.setScalar(1.36); b.jaw.rotation.z = .08 - .44 * max(0, bite - .1);
    for (const [k, s] of [['l', 0], ['r', 1.7]]) {
      for (const [n, lag] of [['arm', 0], ['leg', 1.4]]) { const v = sin(t * .0068 - s - lag); b[n + k].rotation.z = .25 + .50 * v; b[n + k + '2'].rotation.z = -.15 - .35 * v; b[n + k + '3'].rotation.z = .1 - .4 * v; }
      for (let j = 0; j < 5; j++) { const q = b['wh' + k + j]; q.rotation.z = (j ? -.05 : .34) + .20 * sin(t * .0072 - j * .9 + s); q.rotation.y = (k === 'l' ? 1 : -1) * (j ? -.08 : .55) + .12 * sin(t * .006 - j + s); }
    }
  };
}
function eagle(b, root, tier) {
  crowned(b, tier);
  return ({ flap = 0, dive = 0, bite = 0, t = 0 }) => {
    const beat = sin(flap), late = sin(flap - .75), open = 1 - .72 * dive;
    root.rotation.set(.10 + .16 * sin(t * .003), -.62, .08 * dive); b.root.position.y = -6 * beat * open; b.root.rotation.z = .07 * beat - .10 * dive;
    b.neck.rotation.z = .06 * beat + .10 * dive; b.head.rotation.z = -.08 * beat + .06 * dive; b.head.scale.setScalar(1.36); b.jaw.rotation.z = -.08 - .45 * max(bite, dive);
    for (const [k, s] of [['l', 1], ['r', -1]]) {
      const w = b['wing' + k], e = b['wing' + k + '2'], h = b['wing' + k + '3'];
      w.rotation.set(-s * (.30 + .74 * beat * open + .45 * dive), s * (.62 * dive), 0); e.rotation.set(-s * (.26 * late * open - .10), -s * .50 * dive, 0); h.rotation.set(-s * (.46 * sin(flap - 1.25) * open), s * (.95 * dive), 0);
      b['leg' + k].rotation.z = -1.25 + 1.75 * dive + .08 * beat; b['foot' + k].rotation.z = -.4 + .75 * dive;
    }
    b.tail.rotation.set(.12 * sin(t * .004), 0, .10 * late + .25 * dive);
  };
}
function shark(b, root, tier) {
  return ({ bite = 0, t = 0 }) => {
    const w = t * .0125; root.rotation.set(.10 * sin(t * .005), -.36 - .10 * sin(w), .05 * bite);
    b.mid.rotation.y = .16 * sin(w - .6); b.back.rotation.y = .28 * sin(w - 1.3); b.tail.rotation.y = .46 * sin(w - 2.0);
    b.jaw.rotation.z = .05 - .42 * bite; b.jaw.position.x = 46 + 3 * bite; b.helm.scale.setScalar(tier >= 2 ? 1 : .001);
    b.finl.rotation.x = .16 * sin(t * .006); b.finr.rotation.x = -.16 * sin(t * .006);
  };
}
function kraken(b, root, tier, T) {
  crowned(b, tier); const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), M = new T.Matrix4(), P = Array.from({ length: 9 }, () => new T.Vector3());
  const arms = []; for (const a of [-1, 1]) for (let i = 0; i < 4; i++) arms.push({ a, i, on: !((tier === 1 && i === 1) || (tier < 3 && i === 3)) });
  return ({ rise = 1, reach = 1, squeeze = 0, t = 0, x = 0, y = 0 }) => {
    root.scale.setScalar(max(.01, rise)); b.head.rotation.set(.05 * sin(t * .004) + .10 * squeeze, .16 * sin(t * .0032), .05 * sin(t * .0026)); b.head.position.y = 10 + 5 * sin(t * .006);
    const breath = 1 + .025 * sin(t * .006); b.head.scale.set(breath, 1 / breath, breath); b.beak.scale.set(1 + .08 * squeeze, 1 + .75 * squeeze + .06 * sin(t * .01), 1);
    arms.forEach(({ a, i, on }, n) => {
      const theta = t * .0052 + i * 1.4 + a;
      for (let j = 0; j < 9; j++) {
        const u = j / 8, k = u * (.32 + .68 * reach), sway = sin(theta - u * 2.4) * 15 * u, q = P[j];
        if (i < 2) { // rearing arms curl over behind the shoulders
          const r = k * 4.7; q.set(a * (26 + (138 - i * 38 + sway) * sin(k * 2.15) + 26 * sin(r * 1.5) * k), -9 - 26 * sin(k * 6) + k * (122 - i * 51 + sway) - 34 * k ** 6, -25 - i * 16 + 22 * sin(theta + k * 6));
        } else {     // front arms coil round the hand
          const f = i === 2 ? 1 : -1, span = 1 - squeeze * .72, aim = reach * reach * u * u * (3 - 2 * u);
          q.set(a * (14 + (138 + sway) * sin(u * 2.5) * (.52 + reach * .48)) * (1 - aim) + aim * (x + a * span * (42 + 35 * sin(u * 9))), (-14 - (38 + f * 18) * sin(u * 3.5) + sway * u) * (1 - aim) + aim * (y + f * span * (27 + 29 * cos(u * 8))) - (a * x < 0 ? 62 * reach * sin(PI * min(1, u * 1.15)) : 0), (36 + f * 18 + 22 * sin(theta + k * 5)) * min(1, u * 5) + u * 31);
        }
      }
      for (let j = 0; j < 9; j++) {
        const q = b[`a${n}_${j}`]; q.position.copy(P[j]); X.subVectors(P[min(8, j + 1)], P[max(0, j - 1)]).normalize();
        // suckers face the prey side
        if (i < 2) Y.set(-a * .25, .15, -1); else Y.set(a * .2, .55, -.8);
        Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); q.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); q.scale.setScalar(on ? 1 : .001); if (!on) q.position.set(0, 0, -20);
      }
    });
  };
}
function ninja(b, root, tier) {
  crowned(b, tier);
  for (const k of ['l', 'r']) { b['hand' + k].scale.setScalar(1.55); b['foot' + k].scale.setScalar(1.45); b['arm' + k].scale.set(1.18, 1, 1.18); b['leg' + k].scale.set(1.16, 1, 1.16); }      // chunky, readable limbs
  // Air-tuck, wind the arm behind the head, whip it through, follow through low.
  return ({ cast = 0, t = 0 }) => {
    const wind = sin(min(1, cast / .55) * PI / 2), whip = cast > .55 ? min(1, (cast - .55) / .25) : 0, k = whip * whip * (3 - 2 * whip), sway = sin(t * .005);
    const back = wind * (1 - k);
    root.rotation.set(0, -.46 + .10 * k, .06 * sway); b.root.rotation.z = -.10 - .26 * k + .20 * back; b.root.position.y = 4 * sway;
    b.chest.rotation.set(0, -.55 * back + .60 * k, -.14 * k + .10 * back); b.head.rotation.set(0, .40 * back - .42 * k - .12, .08 - .04 * k); b.head.scale.setScalar(1.62);
    b.arml.rotation.set(.30 * back + .1, -.2 * k, -.35 * (1 - wind) - 2.55 * back + 1.50 * k); b.arml2.rotation.z = 1.05 * (1 - wind) + 1.35 * back + .08 * k; b.handl.rotation.z = -.5 * back + .5 * k;
    b.armr.rotation.set(-.30, 0, .70 + .80 * back - 1.5 * k); b.armr2.rotation.z = .75 + .1 * back + .5 * k; b.handr.rotation.z = .2;
    b.legl.rotation.set(.12, 0, 1.35 + .10 * sway - .35 * k); b.legl2.rotation.z = -2.0 + .55 * k; b.legr.rotation.set(-.12, 0, -.35 - .12 * sway - .25 * k); b.legr2.rotation.z = -1.25 - .25 * sway + .5 * k; b.footl.rotation.z = -.5; b.footr.rotation.z = -.75;
    for (const s of ['l', 'r']) for (let j = 0; j < 6; j++) { const q = b['scarf' + s + j], o = s === 'l' ? 0 : 1.1; q.rotation.z = (j ? -.02 : -.42 + (o ? .28 : 0)) + (.12 + .035 * j) * sin(t * .0085 - j * .85 + o); q.rotation.y = .16 * sin(t * .0068 - j * .7 + o * 2); }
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
