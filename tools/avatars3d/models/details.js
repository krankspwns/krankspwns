// Add pieces in joint-local coordinates, leaving the underlying coat textures and rig intact.
'use strict';
module.exports = function details({ forge, group, mirror, ball, star, line, tor, sweep, ink, bind, gold, honey, pin, trace, zig, locks, cape, material, glow, seat }, id, root) {
  const head = bind(group(root), 'Head'),
    h = group(head, 0, 0.228, 0);
  const body = bind(group(root), 'Torso');
  const cream = 0xffefcf,
    red = 0xe02b42,
    leaf = 0x42b979,
    aqua = ink(0x77faff),
    pink = 0xff7295;
  const both = (draw) => {
    for (const s of [-1, 1]) draw(mirror(h, s), mirror(body, s), s);
  };
  function bow(p, x, y, z, col, center) {
    const g = group(p, x, y, z);
    for (const s of [-1, 1]) {
      ball(g, col, s * 0.067, 0, 0, 0.063, 0.052, 0.033, 0.32 * s);
      ball(g, col, s * 0.059, -0.027, 0, 0.053, 0.025, 0.025, -s * 0.44);
    }
    ball(g, center, 0, 0, 0.02, 0.039);
    return g;
  }
  function sprout(p, x, y, z) {
    const g = group(p, x, y, z);
    line(g, 0x126535, 0.009, [0, -0.03, 0], [0, 0.01, 0], [0.015, 0.047, 0]);
    ball(g, leaf, 0.045, 0.065, 0, 0.067, 0.031, 0.023, 0.59);
    ball(g, 0xb2e335, -0.043, 0.043, 0, 0.057, 0.026, 0.018, -0.38);
  }
  function crest(p, x, y, z, col) {
    for (const s of [-1, 1])
      sweep(mirror(p, s), col, [
        [x, y, z, 0.018],
        [x + 0.032, y + 0.054, z - 0.03, 0.039],
        [x + 0.091, y + 0.075, z - 0.08, 0],
      ]);
  }
  function medal(p, y, col) {
    ball(p, gold, 0, y, 0.227, 0.063, 0.063, 0.022);
    ball(p, col, 0, y, 0.243, 0.052, 0.052, 0.018);
    star(p, honey, 0, y, 0.263, 0.04);
  }
  function mane(q, col, n) {
    for (let j = 0; j < n; j++) {
      const a = 0.29 + (j * 2.77) / (n - 1);
      const g = group(q);
      g.rotation.z = -a;
      sweep(g, col, [
        [0, 0.146, 0.035, 0.044],
        [0, 0.273, 0.039, 0.091, 0.073],
        [0.036, 0.364, 0.035, 0.045],
        [0.085, 0.415, 0.013, 0],
      ]);
    }
  }
  // Overlapping locks follow the dome from the crown down to the brow.
  function fringe(coat, tip, scale = 1) {
    const g = group(h, -0.016, 0.208, 0.104);
    g.scale.setScalar(scale);
    sweep(g, coat, [
      [-0.085, -0.039, -0.058, 0.025],
      [-0.039, 0.027, 0.004, 0.056],
      [0.028, 0.056, -0.007, 0.029],
      [0.068, 0.1, -0.07, 0],
    ], 10, 8);
    sweep(g, tip, [
      [-0.064, -0.035, 0, 0.02],
      [-0.019, 0.003, 0.045, 0.05],
      [0.045, -0.014, 0.069, 0.034],
      [0.052, -0.085, 0.126, 0],
    ], 10, 8);
  }
  function ruff(col, underside) {
    both(q => {
      for (let i = 0; i < 2; i++) {
        const y = -0.065 - 0.048 * i;
        sweep(q, i ? underside : col, [
          [0.165, y - 0.030, 0.085, 0.02],
          [0.225 - i * 0.022, y - 0.022, 0.092, 0.050, 0.042],
          [0.285 - i * 0.024, y - 0.004, 0.066, 0.036, 0.028],
          [0.362 - i * 0.034, y + 0.040 - i * 0.030, 0.022, 0],
        ], 9, 8);
      }
    });
  }
  function smile(z) {
    if (id !== 'bear') both(q => ball(q, 0xff8e89, 0.157, -0.06, id === 'goldlion' ? 0.197 : 0.212, 0.035, 0.017, 0.013).rotation.y = 0.63);
    line(h, 0x501e2b, 0.006, [-0.042, -0.088, z - 0.008], [0, -0.102, z], [0.042, -0.088, z - 0.008]);
  }
  // Folded bib with a narrow contrast seam behind the character's clasp.
  function kerchief(fabric, hem) {
    sweep(body, fabric, [
      [0, 0.138, 0.219, 0],
      [0, 0.211, 0.208, 0.056, 0.018],
      [0, 0.271, 0.169, 0.061, 0.015],
      [0, 0.299, 0.136, 0],
    ], 8, 8);
    both((_, b) => {
      sweep(b, fabric, [
        [-0.012, 0.145, 0.221, 0],
        [0.025, 0.217, 0.207, 0.056, 0.024],
        [0.111, 0.283, 0.164, 0.056, 0.039],
        [0.186, 0.316, 0.037, 0.026],
        [0.155, 0.32, -0.069, 0],
      ], 12, 8);
      line(b, hem, 0.006, [0, 0.156, 0.228], [0.072, 0.211, 0.219], [0.144, 0.26, 0.167], [0.179, 0.3, 0.082]);
    });
  }
  switch (id) {
    case 'cat':
      kerchief(0x01698b, 0x62e6ed);
      ruff(0xffc074, cream);
      // Curved cream brows, ear stud and scarf knot.
      both((q) => ball(q, cream, 0.115, 0.111, 0.202, 0.036, 0.015, 0.016, 0.2));
      tor(h, gold, 0.234, 0.194, 0.054, 0.041, 0.009);
      star(h, honey, 0.234, 0.147, 0.07, 0.03);
      bow(body, 0, 0.283, 0.213, 0x0293ac, gold);
      break;
    case 'dog':
      kerchief(0xbb1733, honey);
      fringe(0xb96631, 0xf3a558);
      ball(h, 0x522231, 0, -0.088, 0.298, 0.056, 0.032, 0.015);
      both((q) => ball(q, 0x964726, 0.107, 0.115, 0.205, 0.042, 0.016, 0.016, 0.18));
      ball(h, 0xff6584, 0, -0.112, 0.307, 0.031, 0.033, 0.013);
      medal(body, 0.252, red);
      break;
    case 'bear':
      fringe(0x8c4828, 0xb76a39);
      smile(0.318);
      bow(body, 0, 0.27, 0.223, 0xb5222e, honey);
      both((q) => ball(q, cream, 0.112, 0.11, 0.217, 0.032, 0.013, 0.018, 0.23));
      break;
    case 'panda':
      kerchief(0x207345, 0xcde57a);
      ruff(0xffffff, 0xe5e6ff);
      sprout(h, 0.016, 0.24, 0.034);
      both((_, q) => ball(q, 0x6dc841, 0.054, 0.253, 0.21, 0.075, 0.033, 0.022, 0.48));
      break;
    case 'rabbit':
      fringe(0xffeee9, 0xffffff, 0.82);
      ruff(0xfff8fa, 0xffdae5);
      bow(h, 0.152, 0.197, 0.075, pink, cream).rotation.z = -0.27;
      ball(body, 0xff9533, 0, 0.201, 0.233, 0.042, 0.077, 0.043, -0.16);
      sprout(body, 0.007, 0.254, 0.25);
      break;
    case 'frog':
      ball(h, 0x1c8c65, -0.172, 0.271, 0.018, 0.133, 0.022, 0.109, -0.28);
      for (let j = 0; j < 5; j++)
        ball(
          h,
          pink,
          -0.17 + 0.031 * Math.cos(j * 1.257),
          0.299,
          0.02 + 0.033 * Math.sin(j * 1.257),
          0.031,
          0.026,
          0.03,
        );
      ball(h, honey, -0.17, 0.32, 0.025, 0.022);
      both((q, b) => {
        ball(q, 0x9eda51, 0.225, 0.015, 0.161, 0.022);
        ball(b, cream, 0.068, 0.145, 0.228, 0.031, 0.024, 0.015);
      });
      break;
    case 'lion':
      kerchief(0xa7221b, honey);
      fringe(0xab481b, 0xe57820, 1.16);
      ruff(0xffca69, cream);
      both((q) => mane(q, 0xe6751a, 7));
      medal(body, 0.251, 0x96701c);
      break;
    case 'pig':
      ball(h, 0x2372bd, 0, 0.231, 0, 0.168, 0.056, 0.136, -0.135);
      ball(h, 0x1653a8, 0.106, 0.212, 0.129, 0.139, 0.02, 0.112, -0.1);
      ball(h, honey, -0.007, 0.29, 0, 0.022);
      star(body, honey, 0, 0.14, 0.25, 0.045);
      break;
    case 'koala':
      kerchief(0x258559, 0xa1ef71);
      ball(body, honey, 0, 0.229, 0.235, 0.033, 0.033, 0.015);
      fringe(0x939dbb, 0xcad8ef);
      sprout(h, -0.148, 0.221, 0.02);
      both((q) =>
        sweep(q, 0xc6d4e9, [
          [0.165, -0.095, 0.08, 0.05],
          [0.215, -0.12, 0.085, 0.047],
          [0.288, -0.124, 0.061, 0],
        ]),
      );
      break;
    case 'owl':
      ruff(0xae6532, 0xfdd391);
      both((q) => {
        tor(q, gold, 0.121, 0.018, 0.26, 0.102, 0.009).rotation.y = 0.24;
        sweep(q, 0x673918, [
          [0.18, 0.109, 0, 0.062],
          [0.266, 0.193, 0, 0.056],
          [0.334, 0.24, -0.02, 0],
        ]);
      });
      line(h, gold, 0.011, [-0.03, 0.028, 0.285], [0, 0.045, 0.294], [0.03, 0.028, 0.285]);
      break;
    case 'tiger':
      kerchief(0xb72a23, honey);
      both((q) => {
        for (const y of [-0.096, -0.042])
          sweep(q, cream, [
            [0.138, y, 0.17, 0.028],
            [0.219, y, 0.156, 0.041],
            [0.315, y + 0.018, 0.065, 0],
          ]);
        ball(q, 0x662c18, 0.112, 0.111, 0.21, 0.039, 0.013, 0.018, -0.12);
      });
      medal(body, 0.254, 0x153e63);
      break;
    case 'penguin':
      fringe(0x1a294a, 0x394677, 0.87);
      bow(body, 0, 0.274, 0.216, red, honey);
      star(h, honey, 0.193, 0.133, 0.14, 0.05);
      break;
    case 'monkey':
      tor(h, gold, 0.266, -0.062, 0.006, 0.045, 0.009);
      sweep(h, 0x803320, [
        [-0.048, 0.193, 0.08, 0.032],
        [0.009, 0.26, 0.041, 0.052],
        [0.056, 0.305, 0.015, 0.037],
        [0.108, 0.308, 0, 0],
      ]);
      medal(body, 0.194, leaf);
      break;
    case 'elephant':
      kerchief(0x3351ab, honey);
      crest(h, 0, 0.231, 0.058, 0x7591c2);
      both((q) => star(q, honey, 0.327, -0.038, 0.074, 0.043));
      medal(body, 0.223, 0x4975c8);
      break;
    case 'mouse':
      fringe(0x96839f, 0xd4c1db, 0.85);
      bow(h, -0.186, 0.167, 0.119, 0xff5379, honey).rotation.z = 0.48;
      ball(body, honey, 0.018, 0.22, 0.227, 0.05, 0.051, 0.041);
      break;
    case 'chicken':
      ruff(0xfffdf0, 0xffebc2);
      both((q) =>
        sweep(q, cream, [
          [0.126, -0.104, 0.139, 0.05],
          [0.208, -0.115, 0.111, 0.044],
          [0.293, -0.068, 0.063, 0],
        ]),
      );
      bow(body, 0, 0.27, 0.209, 0xcc1637, 0xffc924);
      break;
    case 'cow':
      crest(h, 0, 0.218, 0.113, 0x83412b);
      tor(h, gold, 0.29, 0.073, 0.005, 0.05, 0.01);
      ball(body, gold, 0, 0.249, 0.229, 0.068, 0.067, 0.045);
      line(body, 0x502d2d, 0.008, [-0.048, 0.233, 0.256], [0, 0.23, 0.277], [0.048, 0.233, 0.256]);
      break;
    case 'dino':
      both((q) => {
        for (let j = 0; j < 3; j++)
          ball(q, 0xa6ec5f, 0.161 + 0.035 * j, 0.112 - 0.035 * j, 0.158 - 0.019 * j, 0.019 - j * 0.002);
      });
      sweep(h, 0xff8d26, [
        [0, 0.14, 0.12, 0.03],
        [0, 0.222, 0.084, 0.063],
        [0, 0.342, -0.006, 0],
      ]);
      break;
    case 'unicorn':
      for (let j = 0; j < 3; j++)
        sweep(h, [0xff80c8, 0xbf75ec, 0x4adbd9][j], [
          [0.039, 0.225, 0.085, 0.04],
          [0.11 + j * 0.043, 0.175, 0.16 - j * 0.039, 0.055],
          [0.16 + j * 0.047, 0.084, 0.168 - j * 0.056, 0],
        ]);
      star(h, honey, -0.164, 0.113, 0.192, 0.05);
      bow(body, 0, 0.26, 0.217, 0xac6bea, honey);
      break;
    case 'dragon':
      both((q) => {
        for (let j = 0; j < 2; j++)
          sweep(q, 0x11af89, [
            [0.167, 0.063 - j * 0.078, 0.075, 0.05],
            [0.272, 0.068 - j * 0.083, 0.083, 0.057],
            [0.404, 0.112 - j * 0.081, 0, 0],
          ]);
        ball(q, pink, 0.169, -0.043, 0.216, 0.042, 0.021, 0.016).rotation.y = 0.65;
      });
      pin(h, honey, 0, 0.144, 0.05);
      break;
    case 'robot':
      line(h, aqua, 0.009, [-0.035, -0.021, 0.284], [0, -0.04, 0.287], [0.035, -0.021, 0.284]);
      both(q => ball(q, ink(0xffffff), 0.097, 0.048, 0.288, 0.011));

      pin(h, honey, 0, 0.196, 0.036);
      both((q, b) => {
        ball(q, 0xf34e4e, 0.312, 0, 0, 0.061, 0.099, 0.088);
        ball(q, honey, 0.355, 0.01, 0.04, 0.027);
        ball(b, 0xffb02e, 0.208, 0.251, 0.005, 0.087, 0.079, 0.092);
      });
      break;
    case 'alien':
      // Flight headset, split ion fins and a cyan rim.
      both((q,b) => {
        ball(q, 0x33296b, 0.271, 0.005, 0, 0.061, 0.092, 0.092);
        tor(q, aqua, 0.317, 0.005, 0, 0.058, 0.009).rotation.y = 1.57;
        ball(q, 0x8050f1, 0.323, 0.005, 0, 0.019, 0.047, 0.047);
        sweep(q, 0x6255b9, [[0.306,0.03,0,0.025],[0.338,0.103,-0.033,0.034],[0.352,0.186,-0.102,0.002]]);
        line(q, aqua, 0.007, [0.318,0.052,0.025], [0.347,0.106,0], [0.352,0.174,-0.077]);
        sweep(b, 0x45339c, [[0.113,0.172,-0.114,0.048],[0.276,0.243,-0.176,0.066],[0.378,0.396,-0.221,0.002]]);
        line(b, aqua, 0.012, [0.187,0.18,-0.097],[0.305,0.247,-0.123],[0.371,0.382,-0.21]);
      });
      pin(h, honey, 0, 0.140, 0.040);
      break;
    case 'ghost':
      bow(body, 0, 0.131, 0.258, 0x6736ae, 0xffac47);
      star(body, honey, 0, 0.131, 0.316, 0.035);
      for (const [x, y, r] of [[-0.124, 0.032, 0.028], [0.104, -0.038, 0.041], [-0.049, -0.127, 0.022]])
        pin(body, 0xa08df6, x, y, r * 1.1);
      break;
    case 'wizard':
      both(q => {
        sweep(q, 0xffc296, [
          [0.197, -0.028, 0.024, 0.033], [0.253, -0.017, 0.037, 0.076, 0.046],
          [0.322, 0.022, 0.029, 0.042, 0.031], [0.379, 0.069, 0.004, 0.002],
        ]);
        sweep(q, 0xe18471, [
          [0.236, -0.023, 0.079, 0.017], [0.267, -0.009, 0.08, 0.042, 0.014],
          [0.343, 0.043, 0.048, 0.001],
        ]);
        line(q, gold, 0.006, [0.157, 0.023, 0.247], [0.225, 0.023, 0.154], [0.246, 0.012, 0.079]);
        tor(q, gold, 0.271, -0.077, 0.062, 0.026, 0.007);
      });
      both(q => tor(q, gold, 0.091, 0.021, 0.266, 0.069, 0.007).rotation.y = 0.28);
      line(h, gold, 0.007, [-0.024, 0.026, 0.283], [0, 0.036, 0.29], [0.024, 0.026, 0.283]);
      both((_, b) => {
        for (const [x, y, r] of [[.075, -.045, .028], [.15, .04, .024], [.165, -.085, .02]]) pin(b, honey, x, y, r);
      });
      locks(h, [0xf4f6fc, 0xe3e8f6], [0, .0, -.005], [.250, .236, .246], { rows: [[1.35, 6, 1.2], [1.72, 5, 1.05], [2.05, 4, .85]], len: .62, w: .30 });
      star(h, honey, 0, 0.199, 0.26, 0.067);
      break;
    case 'ninja': {
      const midnight = 0x151933, steel = 0x46568a, silk = 0xe51941;
      // Swept hood seam, plated lower mask and a four-point throwing star.
      both((q, b, side) => {
        sweep(q, steel, [[0,0.076,0.28,0.012],[0.114,0.089,0.255,0.017],[0.224,0.083,0.145,0.003]]);
        trace(q, steel, 0.0065, [[.012,.135], [.075,.178], [.125,.215]]);
        sweep(q, midnight, [[0,-0.089,0.225,0.058],[0.121,-0.102,0.19,0.067],[0.254,-0.028,0.107,0.022]]);
        line(q, steel, 0.009, [0,-0.052,0.288], [0.14,-0.085,0.246], [0.242,-0.017,0.128]);
        // Wrapped sword grips rise above the shoulders.
        const sword = group(b,0,0.184,-0.196);
        sword.rotation.z = -0.99;
        line(sword, midnight, 0.031, [0,-0.42,0], [0,0.56,0]);
        ball(sword, gold, 0,-0.42,0, 0.037,0.030,0.037); ball(sword, gold, 0,0.575,0, 0.034,0.022,0.034);
        tor(sword, gold, 0,0.365,0,0.065,0.013,true);
        for (let j=0;j<5;j++) tor(sword, j===4 ? gold : silk, 0,0.4+j*0.04,0,0.032,0.008,true);
        const arm=mirror(bind(group(root),side>0?'Arm_L':'Arm_R'),side);
        for (let j=0;j<2;j++) {
          ball(arm,steel,0.023,-0.028-j*0.056,0,0.099,0.056,0.113,0.24);
          tor(arm,midnight,0.022,-0.048-j*0.056,0,0.094,0.012,true);
        }
        tor(arm,silk,0.04,-0.168,0,0.07,0.015,true);
        line(b, steel, 0.014, [0,0.11,0.211], [0.124,0.211,0.153],[0.174,0.291,0.062]);
      });
      star(h,honey,0,0.114,0.261,0.055).rotation.z=0.38;
      ball(h,midnight,0,0.114,0.278,0.013);
      tor(body,silk,0,0.311,0,0.205,0.068,true);
      tor(body,0xb00b36,0,0.268,0,0.208,0.036,true);
      tor(body,midnight,0,0.082,0,0.202,0.037,true);
      star(body,gold,0,0.086,0.238,0.053);
      for(let j=0;j<2;j++) sweep(body,j ? 0xac1238 : silk,[
        [0.108,0.312,-0.089,0.042],[0.322,0.354,-0.125,0.075,0.031],
        [0.493,0.307+j*0.103,-0.104,0.06,0.022],[0.69-j*0.082,0.392+j*0.159,-0.134,0.002],
      ]);
      break;
    }
    case 'phoenix':
      // Firebird: a bright, tapered flame and a fan of golden pinions.
      both((q,b)=>{
        for(let j=0;j<3;j++){
          forge(b,honey,j===2?0xffbd21:0xc31c15,'plume',.249+j*.019,.188+j*.059,.186-j*.015,.17,.106,.099,-.24+j*.29);
        }
        sweep(b,gold,[[.024,.096,.242,.022],[.103,.163,.238,.033],[.133,.256,.228,.018],[.105,.304,.222,.001]]);
      });
      sweep(body,red,[[0,.083,.252,.014],[.005,.16,.277,.088,.044],[-.028,.232,.282,.065,.039],[.014,.318,.269,.009]]);
      sweep(body,honey,[[0,.11,.297,.006],[.008,.166,.314,.047,.023],[-.007,.243,.316,.001]]);
      both(q => pin(q, honey, 0.165, -0.062, 0.026));
      both((q, b, s) => {
        const tail = mirror(bind(group(root), 'Tail'), s);
        for (let j = 0; j < 3; j++)
          sweep(tail, [0xc61e23, 0xff6b0e, honey][j], [
            [0, 0.027, -0.042, 0.034],
            [0.21, -0.11 + j * 0.038, -0.132, 0.067],
            [0.391, -0.16 + j * 0.072, -0.209, 0.048],
            [0.62 - j * 0.054, 0.014 + j * 0.063, -0.185, 0],
          ]);
        sweep(b, 0xff4a0c, [
          [0.005, 0.154, 0.248, 0.012],
          [0.117, 0.228, 0.198, 0.043],
          [0.236, 0.26, 0.149, 0.049],
          [0.39, 0.414, 0.066, 0],
        ]);
      });
      pin(h, honey, 0, 0.140, 0.048);
      locks(h, [0xa8180e, 0xd93a10], [0, 0, 0], [.252, .240, .248], { len: .70, w: .27, flick: .26 });
      break;
    case 'shadowphoenix':
      both(q => pin(q, glow(0xc780ff, 0x4a1c80), 0.165, -0.062, 0.026));
      both((q, b, s) => {
        const wing = mirror(bind(group(root), s > 0 ? 'Wing_L' : 'Wing_R'), s);
        for (let j = 0; j < 3; j++)
          sweep(wing, [0x682de5, 0xb468ff, 0x4e83ff][j], [
            [0, 0, 0, 0.023],
            [0.245, -0.045 * j, 0, 0.06],
            [0.381, -0.049 * j, 0.021, 0.042],
            [0.45 + j * 0.026, 0.262 - j * 0.119, 0.019, 0],
          ]);
        sweep(q, 0x5731a7, [
          [0.125, 0.170, 0.035, 0.04],
          [0.268, 0.236, 0.022, 0.060],
          [0.298, 0.458, 0.0, 0],
        ]);
      });
      locks(h, [0x33205c, 0x4a2c8a], [0, 0, 0], [.252, .240, .248], { len: .70, w: .27, flick: .26 });
      break;
    case 'seraph': {
      smile(0.317);
      // Paired flight feathers with polished leading edges and floating aureoles.
      both((q, b) => {
        for (let j = 0; j < 4; j++) {
          sweep(b, j % 2 ? 0xefc6ff : 0xfff6ff, [
            [0.1, 0.15, -0.1, 0.04], [0.30, 0.25 + j * 0.034, -0.13, 0.084],
            [0.48, 0.24 + j * 0.084, -0.15, 0.064], [0.56 + j * 0.028, 0.32 + j * 0.133, -0.2, 0],
          ], 10, 8);
        }
        sweep(b, honey, [[.13,.225,-.10,.012],[.305,.418,-.125,.016],[.475,.556,-.148,.013],[.646,.728,-.198,.002]], 14, 8);
        trace(q, honey, 0.009, [[0,.118],[.075,.140],[.135,.180]]);
      });
      tor(h, honey, 0, 0.452, -0.01, 0.215, 0.015, true);
      { const g = pin(h, honey, 0, 0.133, 0.075); star(g, glow(0xff6aea, 0x9a1c86), 0, 0, 0.014, 0.043); }
      locks(h, [0xf6e6ff, 0xe3b8f5], [0, 0, 0], [.276, .248, .268], { len: .60, w: .30 });
      break;
    }
    case 'leviathan':
      // Abyssal scale mail. Each rank overlaps the roots of the fins below.
      both((q,b)=>{
        for(let j=0;j<3;j++){
          forge(b,gold,j===2?0x12cbb6:0x095588,'talon',.206+j*.032,.111+j*.076,.174-j*.01,.103,.13,.13,.12);
          forge(b,0x69ffeb,0x123d64,'petal',.076,.096+j*.072,.244,.082,.092,.081,.63);
        }
        sweep(b,0x60f4e0,[[.254,.256,.06,.063],[.369,.287,.033,.04],[.453,.39,-.008,.002]]);
      });
      tor(body,honey,0,.205,.26,.074,.012);
      ball(body,glow(0x9bfff3,0x045c6a),0,.205,.259,.062,.062,.046);
      star(body,cream,0,.213,.305,.029);
      both((q, b) => {
        const lit = glow(0x59e8fb, 0x0b5f78);
        for (let i = 0; i < 3; i++) {
          sweep(q, i === 1 ? honey : lit, [
            [0.205, 0.046 - i * 0.061, 0.03, 0.026], [0.315, 0.081 - i * 0.074, 0.035, 0.057, 0.026],
            [0.463 - i * 0.018, 0.193 - i * 0.12, -0.016, 0],
          ], 10, 8);
        }
        sweep(q, honey, [[0.105,-0.066,0.262,0.011],[0.20,-0.135,0.285,0.014],[0.30,-0.150,0.255,0.013],[0.385,-0.085,0.215,0.010],[0.425,-0.005,0.185,0.001]], 24, 8);
        sweep(b, gold, [[0,0.181,0.21,0.016],[0.16,0.244,0.17,0.054],[0.32,0.371,0.06,0]]);
      });
      { const g = pin(h, honey, 0, 0.14, 0.078); star(g, glow(0x59e8fb, 0x0b5f78), 0, 0, 0.015, 0.044); }
      medal(body, 0.182, 0x06b6c0);
      break;
    case 'moonwolf':
      ruff(0xeafaff, 0x9ddcff);
      smile(0.317);
      both((q, b) => {
        sweep(q, honey, [
          [0, 0.11, 0.251, 0.013],
          [0.068, 0.136, 0.218, 0.018],
          [0.112, 0.212, 0.152, 0],
        ]);
        for (let i = 0; i < 3; i++)
          sweep(b, i === 1 ? 0x74dffc : 0xddefff, [
            [0.145, 0.253, -0.083, 0.03],
            [0.31, 0.292 - i * 0.041, -0.113, 0.046],
            [0.494 - i * 0.014, 0.429 - i * 0.105, -0.097, 0],
          ]);
      });
      pin(h, glow(0x74ecff, 0x1a7f9c), 0, 0.170, 0.034);
      locks(h, [0xf4f8ff, 0xcfe0f6], [0, 0, 0], [.276, .248, .268], { len: .60, w: .30 });
      break;
    case 'thundertiger': {
      smile(0.283);
      const bolt = glow(0x55e2ff, 0x1183b0);
      both((q, b, s) => {
        const paw = mirror(bind(group(root), s === 1 ? 'Arm_L' : 'Arm_R'), s);
        for (let j = 0; j < 3; j++)
          sweep(paw, bolt, [
            [0.012 + 0.030 * j, -0.196, 0.044, 0.012],
            [0.016 + 0.031 * j, -0.232, 0.066, 0.012],
            [0.018 + 0.032 * j, -0.268, 0.078, 0],
          ]);
        trace(b, bolt, 0.0105, [[.066, .150], [.0665, .1505], [.130, .205], [.1305, .2045], [.112, .150], [.1125, .1505], [.168, .205]]);
        trace(q, bolt, 0.0105, [[.078, .098], [.105, .140], [.120, .178]]);
        zig(q, bolt, 0.021, [.235, .085, .02], [.325, .150, 0], [.285, .175, -.005], [.365, .300, -.03]);
        zig(b, bolt, 0.021, [.235, .335, -.02], [.325, .405, -.045], [.290, .430, -.05], [.375, .555, -.075]);
        for (const [y, w] of [[.13, .17], [.055, .20], [-.02, .20], [-.09, .17]]) trace(q, 0x2a1f22, 0.011, [[w, y], [w * .72, y - .010], [w * .36, y - .002]], -1, .001);
      });
      trace(h, 0x2a1f22, 0.011, [[0, .205], [0, .13], [0, .05]], -1, .001);
      break;
    }
    case 'goldlion':
      smile(0.283);
      both((q, b) => {
        mane(q, 0xe49219, 8);
      });
      cape(body, material(0xc6163b, 0, .7), honey, { y1: .335, y0: -.185, r1: .205, r0: .375, spread: 1.12, z: .01 });
      pin(h, honey, 0, 0.15, 0.052);
      locks(h, [0xe48a16, 0xf6a62a], [0, .02, -.075], [.325, .315, .245], { rows: [[.55, 4, .9], [.95, 6, 1.2], [1.4, 7, 1.3], [1.85, 6, 1.2], [2.2, 4, .8]], len: .62, w: .27, flick: .14 });
      break;
    case 'reaper': {
      // Bone clasps and a torn mantle following the fall of the robe.
      both((q,b)=>{
        for(let j=0;j<3;j++){
          forge(b,0x8875aa,0x221a47,'talon',.214+j*.04,.224+j*.039,.157-j*.019,.08,.135,.09,-.17+j*.22);
          sweep(b,0x7549b1,[[.061,.114,.243,.009],[.105+j*.035,.004,.218,.024],[.109+j*.067,-.169+j*.052,.212,.002]]);
        }
        ball(b,cream,.238,.237,.188,.056,.053,.032);
        ball(b,cream,.238,.204,.185,.038,.033,.027);
        for(const k of [-1,1]) ball(b,0x231439,.238+.023*k,.237,.218,.015,.019,.009);
      });
      forge(body,gold,0x33165f,'kite',0,.133,.276,.076,.137,.079);
      star(body,glow(0xd496ff,0x813acf),0,.134,.277,.069);
      // Gold hem seated along the lip of the hood.
      both(q => trace(q, honey, 0.0155, [[0, .268], [.075, .205], [.135, .115], [.160, 0], [.150, -.105], [.105, -.185], [0, -.215]]));
      const g = pin(h, honey, 0, 0.262, 0.062);
      star(g, glow(0xc279ff, 0x6a22b0), 0, 0, 0.012, 0.036);
      both((q, b) => {
        for (let j = 0; j < 6; j++) {
          let link = tor(
            b,
            j % 2 ? 0x8364d3 : gold,
            0.033 + j * 0.045,
            0.134 + j * j * 0.006,
            0.238 - j * 0.015,
            0.031,
            0.007,
          );
          link.rotation.y = j % 2 ? 0.93 : 0;
        }
      });
      break;
    }
  }
};
