// Fox Friends. Like the fox, geometry is authored at twice the rig scale.
// The eye pivots carry the entire layered iris through each blink.
'use strict';
const cream = 0xfff0d5,
  white = 0xfffaf2,
  cocoa = 0x532433,
  black = 0x302335,
  rose = 0xff8491;
const teal = 0x00948f,
  red = 0xd92741,
  leaf = 0x309657,
  blue = 0x3769cb,
  violet = 0x8054bd;
// coat, ear / markings, paws, scarf, charm
const palettes = {
  cat: [0xff9d40, 0xd85a1a, cream, teal, 'fish'],
  dog: [0xf9b86c, 0x884325, cream, red, 'bone'],
  bear: [0xb96737, 0x743620, 0x804329, red, 'honey'],
  panda: [white, black, black, leaf, 'bamboo'],
  rabbit: [white, 0xffb6bd, white, 0xea5184, 'carrot'],
  frog: [0x69d57a, 0x289c69, 0xb3ee80, teal, 'flower'],
  lion: [0xffbd43, 0xc85417, cream, red, 'crown'],
  pig: [0xffa0ae, 0xe95474, 0xb94964, blue, 'star'],
  koala: [0x9aaac7, 0x64749b, white, leaf, 'leaf'],
  owl: [0xce7835, 0x74331e, 0xffab22, teal, 'moon'],
  tiger: [0xff9326, 0x582323, cream, red, 'paw'],
  penguin: [0x29385a, 0x151e39, 0xffae24, red, 'fish'],
  monkey: [0xa95c30, 0x6d341c, 0xffc98b, leaf, 'banana'],
  elephant: [0x92addb, 0x6480bf, 0xb9d4f7, blue, 'star'],
  mouse: [0xcdc3dc, 0x997ca7, 0xffb3ba, 0xd43b6d, 'cheese'],
  chicken: [0xffdb65, 0xf03a36, 0xffb01d, red, 'sun'],
  cow: [white, 0x593532, 0x553337, red, 'bell'],
  dino: [0x4ac888, 0x138360, 0xadf4a0, 0xf26c23, 'egg'],
  unicorn: [0xfff2ff, 0xa559cf, 0xd18ced, violet, 'heart'],
};
module.exports = function friends({
  T,
  group,
  ball,
  shape,
  sweep,
  line,
  mirror,
  tor,
  star,
  bind,
  limb,
  gold,
  honey,
  spark,
  sides,
  material,
}) {
  const iris = material(0x25122a, 0, 0.42);
  function charm(p, type) {
    const g = group(p, 0, 0.705, 0.482);
    const bead = (x, y, r) => ball(g, honey, x, y, 0.015, r, r, 0.025);
    const panel = (pts) => shape(g, gold, pts, 0.035, 0.009);
    switch (type) {
      case 'bone':
        ball(g, gold, 0, 0, 0, 0.127, 0.032, 0.024);
        for (const x of [-0.103, 0.103]) for (const y of [-0.033, 0.033]) bead(x, y, 0.041);
        break;
      case 'fish':
        ball(g, honey, -0.022, 0, 0, 0.105, 0.069, 0.034);
        panel([
          [0.036, 0],
          [0.134, 0.067],
          [0.118, 0],
          [0.134, -0.067],
        ]);
        ball(g, cocoa, -0.078, 0.015, 0.03, 0.012);
        break;
      case 'bamboo':
        ball(g, gold, 0, 0, 0, 0.04, 0.12, 0.03, 0.26);
        for (const y of [-0.06, 0.012, 0.08]) ball(g, honey, -y * 0.26, y, 0.02, 0.05, 0.013, 0.022, 0.26);
        ball(g, honey, 0.061, 0.046, 0, 0.078, 0.028, 0.018, 0.53);
        break;
      case 'crown':
        panel([
          [-0.103, 0.062],
          [-0.047, 0.004],
          [0, 0.096],
          [0.047, 0.004],
          [0.103, 0.062],
          [0.08, -0.066],
          [-0.08, -0.066],
        ]);
        break;
      case 'paw':
        ball(g, gold, 0, -0.034, 0, 0.081, 0.052, 0.028);
        for (let i = -1; i <= 1; i++) bead(i * 0.075, 0.064 - Math.abs(i) * 0.028, 0.032);
        break;
      case 'flower':
      case 'sun':
        for (let i = 0; i < 6; i++)
          bead(0.07 * Math.sin((i * Math.PI) / 3), 0.07 * Math.cos((i * Math.PI) / 3), 0.045);
        ball(g, gold, 0, 0, 0.031, 0.054);
        break;
      case 'moon':
      case 'banana':
        sweep(
          g,
          honey,
          [
            [-0.107, 0.054, 0, 0],
            [-0.061, -0.034, 0, 0.042],
            [0.041, -0.06, 0, 0.036],
            [0.117, -0.01, 0, 0],
          ],
          10,
          8,
        );
        if (type === 'moon') star(g, honey, 0.031, 0.045, 0, 0.052);
        break;
      case 'carrot':
        panel([
          [-0.054, 0.046],
          [0.054, 0.046],
          [0, -0.114],
        ]);
        for (const s of sides) ball(g, honey, 0.032 * s, 0.071, 0, 0.022, 0.054, 0.02, -s * 0.68);
        break;
      case 'leaf':
        ball(g, gold, 0, 0, 0, 0.067, 0.11, 0.029, -0.7);
        line(g, honey, 0.01, [-0.084, -0.095, 0.02], [0, 0, 0.03], [0.057, 0.071, 0.02]);
        break;
      case 'bell':
      case 'honey':
        ball(g, gold, 0, 0.007, 0, 0.081, 0.087, 0.035);
        ball(g, honey, 0, -0.04, 0.009, 0.106, 0.023, 0.036);
        bead(0, -0.082, 0.026);
        break;
      case 'cheese':
        panel([
          [-0.11, -0.069],
          [-0.11, 0.01],
          [0.093, 0.083],
          [0.093, -0.069],
        ]);
        bead(0.03, 0.01, 0.025);
        bead(-0.05, -0.031, 0.016);
        break;
      case 'egg':
        ball(g, honey, 0, 0, 0, 0.08, 0.099, 0.036);
        star(g, gold, 0, 0, 0.04, 0.05);
        break;
      case 'heart':
        for (const s of sides) ball(g, honey, s * 0.038, 0, 0, 0.057, 0.105, 0.03, -s * 0.63);
        break;
      default:
        star(g, honey, 0, 0, 0, 0.119, 5);
    }
  }
  return function friend(id) {
    const [coat, mark, paw, fabric, badge] = palettes[id];
    const p = new T.Group(),
      h = bind(group(p, 0, 1.49, 0.015), 'head'),
      tail = bind(group(p), 'tail');
    const is = (...ids) => ids.includes(id);
    const frog = id === 'frog';
    const bird = is('owl', 'penguin', 'chicken'),
      feline = is('cat', 'tiger', 'lion');
    const trim = is('panda', 'rabbit', 'mouse', 'unicorn', 'cow', 'penguin', 'chicken') ? white : cream;
    const armColor = is('panda', 'owl') ? mark : coat;
    const legColor = is('panda') ? mark : coat;
    ball(p, coat, 0, 0.566, 0, 0.407, 0.465, 0.345);
    ball(p, trim, 0, 0.488, 0.151, 0.302, 0.328, 0.22);
    for (const s of sides) {
      const leg = limb(p, s, 'leg'),
        arm = limb(p, s, 'arm');
      if (id === 'chicken') {
        // Feathered wing tips follow the wrist, even when waving.
        ball(leg, coat, 0.205, 0.296, 0, 0.168, 0.212, 0.158);
        ball(leg, paw, 0.212, 0.116, 0.04, 0.142, 0.114, 0.158);
        for (let j = -1; j <= 1; j++) {
          ball(leg, paw, 0.222 + j * 0.092, 0.067, 0.191 - 0.043 * Math.abs(j), 0.066, 0.066, 0.143).rotation.y =
            j * 0.36;
          ball(
            arm,
            j === 0 ? 0xffed9b : coat,
            0.474 + j * 0.073,
            0.478 + j * 0.026,
            0.082 - j * 0.038,
            0.087,
            0.189,
            0.109,
            0.29 + j * 0.16,
          );
        }
        ball(arm, coat, 0.44, 0.626, 0.008, 0.18, 0.223, 0.16, 0.45);
        continue;
      }
      ball(leg, legColor, 0.216, 0.282, 0, 0.174, 0.251, 0.176, 0.17);
      ball(leg, paw, 0.246, 0.137, 0.068, 0.182, 0.14, 0.228);
      for (let i = -1; i <= 1; i++)
        ball(leg, paw, 0.245 + i * 0.085, 0.109, 0.219 - 0.019 * Math.abs(i), 0.083, 0.085, 0.084);
      // Both arms are sculpted down, with the paw at its hand socket.
      ball(arm, armColor, 0.402, 0.633, 0.012, 0.147, 0.265, 0.146, 0.34);
      ball(arm, bird ? armColor : paw, 0.472, 0.45, 0.073, 0.143, 0.162, 0.153, 0.19);
      if (!bird)
        for (let j = -1; j <= 1; j++)
          ball(arm, paw, 0.47 + 0.059 * j, 0.374, 0.155 - 0.01 * Math.abs(j), 0.054, 0.064, 0.055);
    }
    if (id === 'dino') {
      sweep(
        tail,
        coat,
        [
          [0, 0.48, -0.2, 0.15],
          [0.43, 0.4, -0.36, 0.209],
          [0.796, 0.443, -0.41, 0.139],
          [1.027, 0.612, -0.409, 0.069],
          [1.103, 0.756, -0.402, 0],
        ],
        22,
        14,
      );
      for (const [x, y, r] of [
        [0.534, 0.552, 0.115],
        [0.713, 0.575, 0.092],
        [0.877, 0.605, 0.065],
      ])
        ball(tail, 0xff9c2f, x, y, -0.42, r * 0.76, r, r * 0.65, 0.18);
    } else if (id === 'chicken') {
      for (const a of [-0.5, 0, 0.5])
        ball(tail, 0xffef94, 0, 0.529, -0.376, 0.11, 0.177, 0.094, a).rotation.x = -0.95;
    } else if (is('cat', 'tiger', 'monkey', 'lion', 'dog', 'unicorn')) {
      sweep(
        tail,
        coat,
        [
          [0, 0.44, -0.22, 0.06],
          [0.53, 0.39, -0.34, 0.13],
          [0.82, 0.52, -0.32, 0.145],
          [0.91, 0.78, -0.29, 0.139],
          [0.84, 0.94, -0.27, 0],
        ],
        16,
        10,
      );
      ball(
        tail,
        id === 'lion' ? mark : id === 'unicorn' ? 0xf971b4 : trim,
        0.889,
        0.829,
        -0.291,
        0.143,
        0.153,
        0.141,
        0.29,
      );
      if (feline)
        for (const [x, y, a] of [
          [0.724, 0.46, 0.58],
          [0.869, 0.61, 1.04],
        ])
          ball(tail, mark, x, y, -0.33, 0.057, 0.154, 0.152, a);
    } else ball(tail, trim, 0, 0.426, -0.373, 0.178);
    // Double folded neckband, stitched triangular front, trailing knot.
    tor(p, fabric, 0, 0.888, 0, 0.354, 0.117, true);
    tor(p, fabric, 0, 0.819, 0, 0.363, 0.086, true);
    shape(
      p,
      fabric,
      [
        [-0.343, 0.839],
        [0.343, 0.839],
        [0.08, 0.503, 0, 0.474],
        [-0.08, 0.503, -0.343, 0.839],
      ],
      0.046,
      0.022,
      0.427,
      0.78,
    );
    for (const s of sides)
      for (let k = 0; k < 4; k++) {
        const x = 0.039 + k * 0.069;
        ball(p, honey, s * x, 0.533 + x * 1.01, 0.476 - 0.78 * x * x, 0.029, 0.006, 0.008, s * 0.79);
      }
    sweep(
      p,
      fabric,
      [
        [0.258, 0.861, -0.09, 0.069],
        [0.493, 0.84, -0.116, 0.112],
        [0.66, 0.715, -0.133, 0.083],
        [0.756, 0.723, -0.152, 0],
      ],
      10,
      8,
    );
    charm(p, badge);

    // Smooth pear-shaped head with a broad lower cheek line.
    const dome = frog
      ? ball(h, coat, 0, -0.09, 0, 0.785, 0.478, 0.561)
      : ball(h, coat, 0, 0, 0, 0.768, 0.603, 0.577);
    dome.geometry = dome.geometry.clone();
    const pos = dome.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * (1 - 0.135 * pos.getY(i)));
    dome.geometry.computeVertexNormals();
    const patch = is('monkey') ? 0xffcb91 : trim;
    if (!is('elephant', 'frog', 'dino', 'pig', 'panda', 'cow', 'chicken', 'rabbit', 'unicorn'))
      ball(h, patch, 0, -0.288, 0.166, 0.658, 0.308, 0.399);
    for (const s of sides) {
      const q = mirror(h, s);
      if (feline) {
        for (let i = 0; i < 2; i++)
          sweep(
            q,
            trim,
            [
              [0.226, -0.337, 0.31, 0.068],
              [0.49, -0.282 - i * 0.082, 0.248, 0.128, 0.149],
              [0.69 - i * 0.048, -0.195 - i * 0.131, 0.182, 0.079, 0.09],
              [0.794 - i * 0.058, -0.148 - i * 0.142, 0.09, 0],
            ],
            10,
            8,
          );
      }
      if (is('owl', 'penguin', 'monkey'))
        ball(q, patch, 0.263, -0.044, 0.374, 0.351, 0.36, 0.188, 0.16).rotation.y = 0.31;
      if (is('panda') || (s === -1 && is('cow', 'dog')))
        ball(q, mark, 0.34, -0.045, 0.424, 0.242, 0.266, 0.131, 0.63).rotation.y = 0.39;
      if (feline)
        for (let k = 0; k < 3; k++)
          ball(q, 0xc2774a, 0.29 + 0.045 * k, -0.28 + 0.019 * (k % 2), 0.531 - 0.022 * k, 0.011);
      // Layered iris, cocoa pupil and two warm highlights, all on one blink pivot.
      // Frogs have high, rounded eye sockets instead of ears and eyebrows.
      if (frog) {
        ball(q, coat, 0.357, 0.249, 0.108, 0.307, 0.311, 0.302);
        ball(q, 0xc7f595, 0.357, 0.273, 0.308, 0.234, 0.237, 0.133);
      }
      const eye = frog ? group(q, 0.35, 0.262, 0.417) : group(q, 0.304, -0.02, 0.529);
      bind(eye, s > 0 ? 'eyeL' : 'eyeR');
      eye.rotation.y = frog ? 0.12 : 0.32;
      if (!frog) eye.scale.set(0.94, 0.9, 1);
      ball(eye, 0x461e2a, 0, 0, 0, 0.159, 0.181, 0.069);
      ball(eye, 0xb04417, 0, -0.012, 0.021, 0.144, 0.159, 0.063);
      ball(eye, 0xffa521, 0, -0.053, 0.039, 0.124, 0.11, 0.054);
      ball(eye, iris, 0, 0.024, 0.047, 0.127, 0.128, 0.061);
      ball(eye, spark, -s * 0.052, 0.085, 0.101, 0.049, 0.05, 0.016);
      ball(eye, spark, s * 0.066, -0.078, 0.094, 0.018, 0.018, 0.009);
      if (frog) {
        ball(q, rose, 0.456, -0.129, 0.455, 0.111, 0.061, 0.032).rotation.y = 0.48;
        ball(q, mark, 0.079, -0.043, 0.555, 0.018, 0.025, 0.009);
        for (const [x, y, z, r] of [
          [0.587, 0.006, 0.343, 0.039],
          [0.654, -0.072, 0.302, 0.028],
        ]) {
          ball(q, mark, x, y, z, r);
        }
        continue;
      }
      const brow = is('dog', 'chicken', 'cow', 'rabbit', 'unicorn', 'panda', 'mouse') ? 0x965638 : cream;
      sweep(
        q,
        brow,
        [
          [0.201, 0.241, 0.493, 0],
          [0.282, 0.275, 0.457, 0.037, 0.022],
          [0.375, 0.246, 0.42, 0],
        ],
        9,
        8,
      );
      ball(q, rose, 0.469, -0.219, 0.416, 0.108, 0.058, 0.034, 0.12).rotation.y = 0.55;
      for (let j = 0; j < 2; j++)
        ball(q, cream, 0.436 + j * 0.039, -0.218, 0.463 - j * 0.024, 0.008, 0.023, 0.007, -0.39);
    }
    if (frog) {
      ball(h, 0xfff6c3, 0, -0.32, 0.157, 0.63, 0.252, 0.359);
      shape(
        h,
        0x592038,
        [
          [-0.213, -0.135],
          [0, -0.211, 0.213, -0.135],
          [0.143, -0.416, -0.143, -0.416, -0.213, -0.135],
        ],
        0.143,
        0.009,
        0.491,
        0.62,
      );
      ball(h, 0xff8297, 0, -0.287, 0.563, 0.108, 0.048, 0.015);
    } else if (id === 'chicken') {
      // One continuous hinged bill with a bronze interior and a soft lower lip.
      ball(h, 0xffed9b, 0, -0.251, 0.266, 0.57, 0.322, 0.289);
      ball(h, 0xec7615, 0, -0.224, 0.555, 0.147, 0.1, 0.155);
      ball(h, 0x93321a, 0, -0.199, 0.609, 0.146, 0.078, 0.125);
      ball(h, 0xffab18, 0, -0.131, 0.581, 0.177, 0.086, 0.174);
      ball(h, 0xffdc57, 0, -0.115, 0.719, 0.075, 0.025, 0.034);
      ball(h, 0xff7c47, 0, -0.247, 0.702, 0.077, 0.028, 0.037);
      for (const side of sides) ball(h, mark, side * 0.033, -0.34, 0.528, 0.053, 0.087, 0.049, 0.29 * side);
    } else if (bird) {
      ball(h, 0xad3515, 0, -0.239, 0.59, 0.116, 0.101, 0.055);
      ball(h, 0xff8a16, 0, -0.28, 0.63, 0.086, 0.048, 0.047);
      ball(h, 0xffbf25, 0, -0.17, 0.609, 0.138, 0.068, 0.09);
    } else if (id === 'elephant') {
      // Keep the trunk on the centerline as it curls forward and lifts at the tip.
      ball(h, coat, 0, -0.154, 0.491, 0.16, 0.189, 0.141);
      sweep(
        h,
        coat,
        [
          [0, -0.1, 0.501, 0.142],
          [0, -0.227, 0.552, 0.125],
          [0, -0.36, 0.58, 0.108],
          [0, -0.465, 0.616, 0.096],
          [0, -0.531, 0.682, 0.091],
          [0, -0.55, 0.77, 0.092],
          [0, -0.522, 0.851, 0.099],
        ],
        24,
        18,
      );
      const tip = group(h, 0, -0.522, 0.851);
      tip.rotation.x = -0.33;
      ball(tip, coat, 0, 0, 0, 0.105, 0.102, 0.059);
      ball(tip, 0xc4d5ff, 0, 0, 0.031, 0.088, 0.082, 0.034);
      for (const side of sides) ball(tip, 0x536ba1, 0.036 * side, 0, 0.063, 0.019, 0.029, 0.008);
      for (const y of [-0.203, -0.27]) {
        const z = 0.674 - (y + 0.203) * 0.27;
        line(h, 0x7694c7, 0.008, [-0.06, y, z - 0.018], [0, y - 0.012, z], [0.06, y, z - 0.018]);
      }
    } else if (id === 'dino') {
      // Wide mint muzzle enclosing the jaw, with recessed nostrils and one tiny tooth.
      ball(h, 0xafe99e, 0, -0.343, 0.364, 0.406, 0.204, 0.249);
      ball(h, 0x552337, 0, -0.319, 0.54, 0.24, 0.132, 0.108);
      ball(h, 0xff8491, 0, -0.381, 0.617, 0.116, 0.05, 0.036);
      ball(h, 0x8ee49a, 0, -0.193, 0.475, 0.391, 0.157, 0.221);
      for (const side of sides) {
        ball(h, mark, 0.126 * side, -0.169, 0.681, 0.032, 0.041, 0.014, -0.28 * side);
        ball(h, 0x268768, 0.546 * side, 0.177, 0.335, 0.064, 0.045, 0.044, 0.23 * side);
      }
      ball(h, cream, -0.151, -0.331, 0.635, 0.035, 0.053, 0.028);
    } else {
      const snout = is('pig', 'cow');
      if (!snout) ball(h, patch, 0, -0.222, 0.471, 0.259, 0.17, 0.125);
      // A single scoop reads as a smile at small sizes without a double lip outline.
      const mouth = group(h, 0, snout ? -0.041 : 0, 0);
      shape(
        mouth,
        0x591628,
        [
          [-0.116, -0.222],
          [0, -0.265, 0.116, -0.222],
          [0.085, -0.431, -0.085, -0.431, -0.116, -0.222],
        ],
        0.134,
        0.009,
        0.541,
        0.69,
      );
      ball(mouth, 0xff7892, 0, -0.328, 0.613, 0.068, 0.035, 0.012);
      if (snout) {
        ball(h, 0xff9ca6, 0, -0.133, 0.556, 0.206, 0.105, 0.103);
        for (const side of sides) ball(h, 0xb93d61, side * 0.072, -0.129, 0.651, 0.023, 0.034, 0.019);
      } else {
        const nose = is('cat', 'rabbit', 'mouse', 'unicorn') ? 0xf96179 : cocoa;
        ball(h, nose, 0, -0.141, 0.592, id === 'koala' ? 0.097 : 0.078, id === 'koala' ? 0.117 : 0.053, 0.046);
        ball(h, spark, -0.024, -0.123, 0.633, 0.018, 0.009, 0.006);
      }
    }
    // Species silhouettes and small details that survive at table scale.
    for (const s of sides) {
      const q = mirror(h, s);
      const ear = bind(group(q, 0.476, 0.31, -0.042), s > 0 ? 'earL' : 'earR');
      if (is('cat', 'unicorn', 'owl')) {
        ear.rotation.z = -0.34;
        const triangle = [
          [-0.242, 0],
          [-0.18, 0.33, -0.032, 0.519],
          [0.049, 0.614, 0.106, 0.502],
          [0.279, 0.138, 0.201, -0.072],
        ];
        shape(ear, coat, triangle, 0.155, 0.041);
        const inside = group(ear, 0.012, 0.081, 0.126);
        inside.scale.setScalar(0.67);
        shape(inside, id === 'owl' ? mark : 0xff927d, triangle, 0.043, 0.021);
        if (id === 'cat' && s > 0) {
          tor(ear, gold, 0.211, 0.18, 0.144, 0.082, 0.018);
          star(ear, honey, 0.224, 0.087, 0.158, 0.071, 5);
        }
      } else if (id === 'dog') {
        ball(ear, mark, 0.178, -0.286, 0, 0.275, 0.475, 0.258, 0.36);
        ball(ear, mark, 0.234, -0.493, 0.018, 0.269, 0.266, 0.244);
      } else if (id === 'rabbit') {
        ball(ear, coat, -0.127, 0.316, 0, 0.167, 0.493, 0.121, -0.26);
        ball(ear, mark, -0.127, 0.355, 0.058, 0.095, 0.367, 0.081, -0.26);
      } else if (id === 'elephant') {
        ball(ear, coat, 0.301, -0.316, -0.052, 0.388, 0.471, 0.204, 0.188);
        ball(ear, 0xf0a7c1, 0.309, -0.305, 0.024, 0.282, 0.378, 0.173, 0.17);
        star(ear, honey, 0.439, -0.432, 0.201, 0.09, 5);
      } else if (id === 'cow') {
        ball(ear, mark, 0.23, -0.104, 0, 0.257, 0.134, 0.141, 0.35);
        ball(ear, rose, 0.235, -0.112, 0.087, 0.174, 0.071, 0.07, 0.35);
        sweep(
          ear,
          0xffc372,
          [
            [-0.112, 0.017, 0, 0.116],
            [-0.052, 0.256, 0, 0.09],
            [0.043, 0.389, 0, 0],
          ],
          10,
          9,
        );
      } else if (id === 'pig') {
        ball(ear, coat, 0.036, 0.058, 0, 0.216, 0.198, 0.159, -0.44);
        ball(ear, mark, 0.053, 0.063, 0.081, 0.141, 0.11, 0.099, -0.44);
      } else if (!is('chicken', 'penguin', 'dino', 'frog')) {
        const sideEar = is('monkey', 'koala', 'mouse'),
          x = sideEar ? 0.222 : 0.012,
          y = id === 'monkey' ? -0.337 : sideEar ? -0.042 : 0.08;
        const radius = is('koala', 'mouse') ? 0.307 : 0.226;
        ball(ear, is('panda') ? mark : coat, x, y, 0, radius, radius, 0.168);
        if (id !== 'panda')
          ball(ear, id === 'koala' ? white : 0xffac92, x, y, 0.064, radius * 0.71, radius * 0.71, 0.124);
      }
      if (id === 'lion')
        for (let i = 0; i < 7; i++) {
          const a = ((i + 0.5) * Math.PI) / 7;
          ball(
            q,
            i % 2 ? mark : 0xe66d1e,
            0.702 * Math.sin(a),
            0.561 * Math.cos(a),
            -0.18,
            0.229,
            0.318,
            0.263,
            -a,
          );
        }
      if (is('cat', 'tiger')) {
        for (let i = 0; i < 2; i++)
          ball(q, mark, 0.68, -0.059 - i * 0.082, 0.231, 0.132, 0.021, 0.049, -0.26).rotation.y = 0.86;
        ball(q, mark, 0.153, 0.456, 0.334, 0.043, 0.115, 0.046, -0.23).rotation.x = -0.8;
      }
      if (id === 'dino') {
        for (let j = 0; j < 3; j++)
          ball(q, 0xa2ea64, 0.53 + 0.047 * j, 0.162 - 0.072 * j, 0.371 - 0.033 * j, 0.036);
      }
    }
    if (frog) {
      // A tiny water lily on one temple leaves the middle clear for a crown.
      const lily = group(h, -0.544, 0.475, 0.182);
      lily.rotation.z = 0.51;
      ball(lily, mark, -0.055, -0.023, 0, 0.157, 0.051, 0.104);
      for (let j = 0; j < 5; j++) {
        const angle = (j * 2 * Math.PI) / 5;
        ball(lily, 0xffb0cf, Math.cos(angle) * 0.071, Math.sin(angle) * 0.071, 0.065, 0.077, 0.046, 0.035, angle);
      }
      ball(lily, honey, 0, 0, 0.1, 0.052);
    } else if (is('panda', 'koala')) {
      const sprout = group(h, 0, 0.581, 0.024);
      for (const s of sides)
        ball(sprout, s === 1 ? 0x70ca24 : 0xb1df37, 0.119 * s, 0.079, 0, 0.16, 0.067, 0.057, s * 0.558);
      line(sprout, leaf, 0.019, [0, -0.022, 0], [0, 0.025, 0], [0.02, 0.085, 0]);
    } else if (id === 'chicken') {
      for (let i = -1; i <= 1; i++)
        ball(
          h,
          mark,
          i * 0.151,
          0.595 - 0.049 * Math.abs(i),
          0.028,
          0.108,
          0.189 - 0.034 * Math.abs(i),
          0.113,
          -i * 0.38,
        );
      for (const s of sides)
        sweep(
          mirror(h, s),
          0xffe879,
          [
            [0.59, -0.151, 0.12, 0.1],
            [0.715, -0.136, 0.058, 0.097],
            [0.83, -0.063, 0.026, 0],
          ],
          9,
          8,
        );
    } else if (id === 'pig') {
      ball(h, blue, 0, 0.554, 0.016, 0.379, 0.127, 0.314, -0.157);
      ball(h, honey, 0, 0.684, 0.036, 0.049);
      star(h, gold, 0.201, 0.518, 0.275, 0.064, 5);
    } else if (id === 'dino') {
      for (const [y, z, a] of [
        [0.42, -0.39, -0.74],
        [0.19, -0.522, -1.23],
        [-0.06, -0.54, -1.66],
      ]) {
        const spine = group(h, 0, y, z);
        spine.rotation.x = a;
        spine.rotation.y = Math.PI / 2;
        shape(
          spine,
          0xff9e29,
          [
            [-0.139, -0.085],
            [0, 0.38, 0.139, -0.085],
          ],
          0.09,
          0.037,
        );
      }
      for (let i = -2; i <= 2; i++) {
        const plate = group(h, 0.264 * i, 0.51 - 0.066 * i * i, -0.117);
        plate.rotation.z = -i * 0.39;
        plate.rotation.y = i * 0.31;
        shape(
          plate,
          0xff9e29,
          [
            [-0.15, -0.066],
            [-0.082, 0.197, 0, 0.243],
            [0.078, 0.197, 0.15, -0.066],
          ],
          0.114,
          0.04,
        );
      }
    } else if (id === 'unicorn') {
      for (let i = 0; i < 5; i++)
        ball(h, [0xf467ab, 0x9d65f5, 0x51dbe8][i % 3], 0.12 * i - 0.24, 0.513, 0.125, 0.125, 0.199, 0.113, -0.65);
      for (let i = 0; i < 7; i++)
        ball(
          h,
          i % 2 ? gold : honey,
          0,
          0.581 + 0.055 * i,
          0.261,
          0.127 - i * 0.016,
          0.065,
          0.127 - i * 0.016,
          0.15,
        );
    } else {
      sweep(
        h,
        id === 'cat' ? mark : coat,
        [
          [-0.209, 0.468, 0.123, 0.057],
          [-0.071, 0.561, 0.148, 0.115],
          [0.144, 0.633, 0.137, 0.057],
          [0.214, 0.724, 0.063, 0],
        ],
        12,
        10,
      );
      sweep(
        h,
        coat,
        [
          [-0.119, 0.492, 0.236, 0.044],
          [0.031, 0.545, 0.233, 0.092],
          [0.269, 0.584, 0.127, 0],
        ],
        10,
        10,
      );
      if (is('cat', 'tiger')) ball(h, mark, 0, 0.428, 0.395, 0.045, 0.137, 0.041).rotation.x = -0.76;
    }
    if (is('mouse', 'rabbit')) {
      for (const s of sides) ball(h, 0xeb3973, 0.439 + s * 0.113, 0.411, 0.309, 0.147, 0.105, 0.068, 0.261 * s);
      ball(h, honey, 0.439, 0.411, 0.36, 0.062);
    }
    if (id === 'owl') {
      for (const s of sides) tor(h, gold, 0.301 * s, -0.021, 0.616, 0.219, 0.014).rotation.y = 0.32 * s;
      line(h, gold, 0.014, [-0.091, 0.01, 0.679], [0, 0.042, 0.697], [0.091, 0.01, 0.679]);
    }
    return p;
  };
};
