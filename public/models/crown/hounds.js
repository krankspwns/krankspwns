// How the wolf and the fox run: a rotary gallop with planted paws, a leap, and for the fox a stand on its perch.
// Joints work in the side view, x forward and y up, with angles counted from the sculpted pose.
const { sin, cos, max, min, abs, exp, acos, PI, hypot, atan2 } = Math, TAU = PI * 2;
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => min(b, max(a, v)), smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const wrap = v => v - Math.floor(v);
// Each paw: when it lands (as a share of the stride). One hind, the other hind, then the fores, leaving two moments in the air.
export const GAIT = {
  wolf: { duty: .27, land: { hindl: 0, hindr: .11, forer: .47, forel: .59 }, step: 60, ground: -72, bob: 5, pitch: .11, flex: .26, lift: 13, scale: [1.06, 1.06, 1.16] },
  fox: { duty: .23, land: { hindl: 0, hindr: .05, forer: .46, forel: .55 }, step: 48, ground: -63, bob: 6, pitch: .11, flex: .30, lift: 13, scale: [.98, .98, 1.02] },
};
// How far each joint may turn from the sculpted pose. Elbows and knees only ever fold their own way.
export const LIMITS = { fore: [[-1.1, 1], [-.35, 1.8], [-2.4, .2]], hind: [[-1.1, 1.4], [-1.3, .4], [-1.2, .8]] };
const TOE = { fore: [8, -17], hind: [9, -24] };

export function hound(fox) {
  const G = fox ? GAIT.fox : GAIT.wolf;
  return (b, root, tier) => {
    const tails = fox ? [0, 3, 6, 9][tier] : 1, pick = tails === 3 ? [1, 4, 7] : tails === 6 ? [0, 2, 3, 5, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const home = n => b[n].userData.rest, paws = {};
    const legs = ['forel', 'forer', 'hindl', 'hindr'].map(n => ({ n, kind: n.slice(0, 4), r2: home(n + '2'), r3: home(n + '3'), toe: TOE[n.slice(0, 4)] }));
    for (const leg of legs) { leg.l1 = hypot(leg.r2.x, leg.r2.y); leg.l2 = hypot(leg.r3.x, leg.r3.y); }
    // The body's own pitch over the stride: nose up as the hinds land, down as the fores do.
    const pitchAt = p => G.pitch * cos(TAU * (p - .15)), bendAt = p => cos(TAU * (p - .93));
    // Where a paw should be, measured from under its own shoulder or hip.
    function run(leg, p) {
      const u = wrap(p - G.land[leg.n]), half = G.step / 2, centre = leg.kind === 'fore' ? 5 : -1;
      if (u < G.duty) {          // on the ground it slides back at one steady speed, which is what keeps it planted
        const k = u / G.duty;
        return [centre + half - G.step * k, G.ground, leg.kind === 'fore' ? -.75 * smooth((k - .6) / .4) : -.7 * smooth((k - .5) / .5), true];
      }
      const k = (u - G.duty) / (1 - G.duty), s = -G.step * (1 - G.duty) / G.duty * .22, k2 = k * k, k3 = k2 * k;
      const x = (2 * k3 - 3 * k2 + 1) * -half + (k3 - 2 * k2 + k) * s + (3 * k2 - 2 * k3) * half + (k3 - k2) * s;
      const toeOff = leg.kind === 'fore' ? -.75 : -.7;
      return [centre + x, G.ground + (leg.kind === 'fore' ? 1.35 : 1) * G.lift * sin(PI * k) ** 1.5, mix(toeOff - (leg.kind === 'fore' ? .45 : .1) * sin(PI * min(1, k * 1.5)), 0, smooth((k - .2) / .75)), false];
    }
    const LEAP = fox ? { forel: [70, -15, .5], forer: [61, -33, .25], hindl: [-70, -35, -1.15], hindr: [-60, -50, -1.05] } : { forel: [76, -16, .5], forer: [66, -36, .25], hindl: [-72, -36, -1.15], hindr: [-62, -52, -1.05] };
    const STAND = { forel: [3, G.ground, 0], forer: [30, G.ground + 24, -.45], hindl: [-7, G.ground, 0], hindr: [6, G.ground, 0] };
    // Two bones and a paw held at its own angle have one exact answer: place the ankle, then fold the elbow or knee its natural way.
    function reach(leg, tx, ty, pitch, base) {
      const { r2, r3, toe, l1, l2 } = leg, size = G.scale[0], c = cos(pitch), s = sin(pitch);
      const ax = tx - size * (toe[0] * c - toe[1] * s), ay = ty - size * (toe[0] * s + toe[1] * c), far = hypot(ax, ay), full = size * (l1 + l2);
      // Ease into full stretch, so a leg never locks straight with a jerk.
      const knee = full * .94, d = max(size * abs(l1 - l2) * 1.05, far > knee ? knee + full * .055 * (1 - exp(-(far - knee) / (full * .055))) : far) / size;
      const inner = acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), fold = acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
      const side = leg.kind === 'fore' ? -1 : 1, a1 = atan2(ay, ax) + side * inner, a2 = a1 - side * (PI - fold), k = d * size / far;
      const near = v => atan2(sin(v), cos(v)), a = near(a1 - atan2(r2.y, r2.x) - base), b2 = near(a2 - atan2(r3.y, r3.x) - base - a);
      leg.hit = [ax * k + tx - ax, ay * k + ty - ay];
      return [a, b2, near(pitch - base - a - b2)];
    }
    function pose({ stride = 0, bite = 0, t = 0, leap = 0, stand = 0 }) {
      const p = stride / TAU, L = smooth(leap) * (1 - smooth(stand)), P = smooth(stand), go = (1 - L) * (1 - P);
      const breath = sin(t * .0045), flex = bendAt(p) * G.flex * go - .16 * L + .05 * P, pitch = pitchAt(p) * go + (fox ? .10 : .02) * L + (.05 + .012 * breath) * P;
      root.rotation.set(0, -.52 + .06 * sin(t * .003), 0);
      b.hips.position.x = home('hips').x + (fox ? 14 : 4) + 9 * flex;      // the back shortens as it folds
      b.helm.scale.setScalar(tier >= 2 ? 1 : .001);
      b.root.rotation.z = pitch; b.root.rotation.x = (fox ? .03 : .05) * sin(TAU * (p - .1)) * go;      // shoulders roll towards the leading paw
      b.root.position.y = (fox ? 0 : -3) + G.bob * cos(2 * TAU * (p - .42)) * go + 3 * L + (1.6 * breath - 1) * P;
      b.hips.rotation.z = flex; b.chest.rotation.z = -.72 * flex;
      // The neck undoes most of what the body does, so the eyes stay on the target.
      const tilt = pitch + b.chest.rotation.z, gaze = fox ? mix(-.02, .10, P) : -.10 + .10 * L;
      b.neck.rotation.z = gaze + .10 * bite - .50 * tilt; b.head.rotation.z = -.38 * tilt + .16 * bite - .04 + .03 * breath * P;
      b.head.rotation.x = .07 * sin(t * .005); b.head.rotation.y = .10 * sin(t * .0021) * P;
      b.head.scale.setScalar(fox ? 1.56 : 1.34); b.jaw.rotation.z = .02 - .42 * max(0, bite - .12);
      for (const leg of legs) {
        const { n, kind } = leg, fore = kind === 'fore', part = b[fore ? 'chest' : 'hips'], q = b[n], [rx, ry, rp, planted] = run(leg, p), lp = LEAP[n], st = STAND[n];
        const wave = n === 'forer' ? 5 * sin(t * .008) * P : 0;
        const tx = (rx * go + lp[0] * L + st[0] * P) , ty = ry * go + lp[1] * L + (st[1] + wave) * P, tp = rp * go + lp[2] * L + st[2] * P;
        // The shoulder blade slides with the paw, which is where a running animal finds its extra reach.
        q.position.x = home(n).x + (fore ? .14 : .05) * tx;
        const up = b.root.rotation.z, turn = up + part.rotation.z, px = part.position.x, py = part.position.y;
        const hx = px * cos(up) - py * sin(up) + q.position.x * cos(turn) - q.position.y * sin(turn), hy = b.root.position.y + px * sin(up) + py * cos(up) + q.position.x * sin(turn) + q.position.y * cos(turn);
        // Paw targets belong to the floor, not to the bouncing body.
        const fx = home(n).x + home(part.name).x + (fore ? 0 : fox ? 14 : 4) + tx - hx, fy = ty - hy;
        q.scale.set(...G.scale);
        const [a, c, w] = reach(leg, fx, fy, tp, turn);
        q.rotation.z = a; b[n + '2'].rotation.z = c; b[n + '3'].rotation.z = w;
        paws[n] = { x: leg.hit[0] + hx, y: leg.hit[1] + hy, planted: planted && go > .999, miss: hypot(leg.hit[0] - fx, leg.hit[1] - fy), angles: [a, c, w] };
      }
      for (const [k, lag] of [['l', 0], ['r', .55]]) b['ear' + k].rotation.z = (fox ? .10 : .42) + .20 * bite - 1.1 * pitchAt(p - .10) * go + .24 * L + .07 * sin(t * .009 + lag * 3) * (.35 + .65 * P);
      for (let i = 0; i < (fox ? 9 : 1); i++) {
        const on = !fox || pick.includes(i), slot = fox ? (tails === 9 ? i : pick.indexOf(i)) : 0, u = fox && tails > 1 ? slot / (tails - 1) * 2 - 1 : 0;
        if (fox) b[`tail${i}_0`].scale.setScalar(on ? 1 : .001);
        for (let j = 0; j < 5; j++) {
          const q = b[`tail${i}_${j}`], late = p - .09 - j * .085 - (fox ? abs(u) * .05 : 0), wave = sin(t * .0045 - j * .75 + i * 1.3);
          // Every link answers the hips a little after the one before it, so the tail whips and settles.
          const drag = -(pitchAt(late) * 1.5 + bendAt(late) * G.flex * .55) * go * (.45 + j * .22), sway = wave * (.05 + .06 * P) * (.5 + j * .28);
          q.rotation.z = (fox ? (j === 0 ? -.72 - .62 * u : -.13 * u * (j < 3 ? 1 : -1.2)) : j === 0 ? -.18 - .14 * L : .05) + drag * (fox ? .6 : 1) + sway + .05 * L * (j ? 1 : 0);
          q.rotation.y = (fox && j === 0 ? .42 * u : 0) + .09 * sin(t * .004 - j * .7 + i * 2.1);
        }
      }
    }
    pose.paws = paws;
    return pose;
  };
}
