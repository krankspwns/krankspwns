// The moon tells the truth. It hangs grey, slips into shadow, then burns red for a Saboteur or blooms green for the good team.
// The vote's flight into space and the journey's ending share it.
import * as T from '/vendor/three-0.170.0.module.min.js';

export const TEAM = { bad: 0xff2f4b, good: 0x2bffa8 };
export const noise = (i, n) => {
  const v = Math.sin((i + 1) * n) * 43758.5453;
  return v - Math.floor(v);
};

function surface() {
  const c = document.createElement('canvas'),
    w = (c.width = 1024),
    h = (c.height = 512),
    g = c.getContext('2d');
  g.fillStyle = '#d3cdcc';
  g.fillRect(0, 0, w, h);
  // Broad dark plains, then craters with a lit and a shaded lip.
  for (let i = 0; i < 46; i++) {
    const x = noise(i, 17.3) * w,
      y = h * (0.12 + 0.76 * noise(i, 8.9)),
      r = 34 + 90 * noise(i, 4.1);
    const shade = g.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, `rgba(96,90,112,${0.16 + 0.2 * noise(i, 3.7)})`);
    shade.addColorStop(1, 'rgba(96,90,112,0)');
    g.fillStyle = shade;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 210; i++) {
    const x = noise(i, 11.7) * w,
      y = h * (0.06 + 0.88 * noise(i, 23.1)),
      r = 2.5 + 30 * noise(i, 31.9) ** 5;
    for (const [dx, dy, size, color] of [[0.14, 0.14, 1.14, '#ffffff66'], [0, 0, 1, '#8b8498b0'], [0.2, 0.2, 0.8, '#b8b1b9d0']]) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x + r * dx, y + r * dy, r * size, 0, 7);
      g.fill();
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

const VERTEX = `varying vec3 n, o; varying vec2 u;
void main(){ o = position; u = uv; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAGMENT = `uniform sampler2D map; uniform float shade, turn, bad, time; varying vec3 n, o; varying vec2 u;
float hash(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float grain(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 rock = texture2D(map, u).rgb;
  float bright = dot(rock, vec3(.33)), far = length(n.xy), edge = pow(far, 5.);
  float lit = smoothstep(-.35, .9, dot(n, normalize(vec3(-.5, .55, .7))));
  // A round shadow slides across, leaving a thin bright rim.
  float covered = smoothstep(1.16, .8, length(n.xy - vec2(2.3, -.7) * (1. - shade)));
  vec3 grey = rock * vec3(.86, .88, 1.) * (.1 + 1.05 * lit);
  grey = mix(grey, vec3(.012, .012, .03) + vec3(.5, .55, .8) * pow(far, 16.) * .55, covered * .985);
  // Two layers of folds. Where they cross zero they make a web of cracks, or drifting ribbons of light.
  float a = grain(o * 4.2 + 3.), b = grain(o * 9.5 + a * 2.2);
  float crack = pow(1. - abs(a * .62 + b * .38 - .5) * 2., 22.);
  float pulse = .8 + .2 * sin(time * 1.7 + a * 9.);
  vec3 blood = mix(vec3(.13, .0, .015), vec3(1., .085, .07), smoothstep(.25, .95, bright) * (.45 + .55 * lit));
  blood += vec3(1.25, .43, .08) * crack * pulse + vec3(.95, .06, .08) * edge * .7;
  float ribbon = smoothstep(.45, .9, grain(vec3(o.x * 1.6, o.y * 5.5 + a * 1.4, o.z * 1.6 + time * .12)));
  vec3 jade = mix(vec3(.0, .12, .1), vec3(.12, .92, .5), smoothstep(.28, .95, bright) * (.42 + .58 * lit));
  jade += vec3(.75, .95, .42) * ribbon * .55 + vec3(.3, 1., .7) * edge * .75;
  // The colour breaks out of the middle and runs to the rim.
  float front = turn * 1.5, told = smoothstep(front, front - .32, far + (b - .5) * .3);
  vec3 color = mix(grey, mix(jade, blood, bad), told);
  color += mix(vec3(.75, 1., .85), vec3(1., .62, .3), bad) * exp(-pow((far - front + .1) * 9., 2.)) * step(.001, turn) * (1. - turn) * 1.6;
  gl_FragColor = vec4(color, 1.);
  #include <colorspace_fragment>
}`;

// soft: a round white glow picture. The caller places root and sets its scale (the moon's radius).
export function truthMoon(soft) {
  const root = new T.Group(),
    map = surface(),
    quad = new T.PlaneGeometry(),
    color = new T.Color();
  const glow = (size, order) => {
    const m = new T.Mesh(quad, new T.MeshBasicMaterial({ map: soft, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    m.scale.setScalar(size);
    m.position.z = -1.05;
    m.renderOrder = order;
    root.add(m);
    return m;
  };
  const wide = glow(7, 1),
    halo = glow(3.7, 2);
  const uniforms = { map: { value: map }, shade: { value: 0 }, turn: { value: 0 }, bad: { value: 0 }, time: { value: 0 } };
  const ball = new T.Mesh(new T.SphereGeometry(1, 64, 44), new T.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT }));
  ball.rotation.set(0.12, -0.9, 0.16);
  ball.renderOrder = 3;
  root.add(ball);
  // The ring that bursts outwards as the colour lands.
  const ring = new T.Mesh(new T.RingGeometry(0.965, 1, 90), new T.MeshBasicMaterial({ transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
  ring.renderOrder = 4;
  root.add(ring);
  // Embers climb off a red moon; a green one lets slow fireflies go.
  const motes = Array.from({ length: 34 }, () => {
    const m = new T.Sprite(new T.SpriteMaterial({ map: soft, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    m.renderOrder = 5;
    root.add(m);
    return m;
  });
  return {
    root,
    // shade 0..1: the shadow. turn 0..1: how far the truth has spread. team is only used once turn is above 0.
    update({ shade, turn, team, time, calm }) {
      const bad = team === 'bad' ? 1 : 0;
      uniforms.shade.value = shade;
      uniforms.turn.value = turn;
      uniforms.bad.value = bad;
      uniforms.time.value = calm ? 0 : time;
      ball.rotation.y = -0.9 + (calm ? 0 : time * 0.012);
      color.setHex(turn > 0 ? TEAM[team] : 0xa9c0ff);
      const breath = calm ? 1 : 1 + 0.07 * Math.sin(time * 1.5);
      halo.material.color.copy(color);
      halo.material.opacity = (0.3 * (1 - shade) + 0.12 * shade) * (1 - turn) + 0.95 * turn * breath;
      wide.material.color.copy(color);
      wide.material.opacity = 0.5 * turn * breath;
      ring.visible = turn > 0 && turn < 1;
      ring.scale.setScalar(1 + turn * 1.5);
      ring.material.color.copy(color);
      ring.material.opacity = (1 - turn) * 0.9;
      motes.forEach((m, i) => {
        m.visible = turn > 0.3 && !calm;
        if (!m.visible) return;
        const life = (time * (bad ? 0.2 : 0.1) * (0.7 + 0.6 * noise(i, 5.1)) + noise(i, 9.7)) % 1,
          a = noise(i, 12.98) * 6.283,
          r = 0.95 + life * (bad ? 0.55 : 0.75);
        m.position.set(Math.cos(a) * r + Math.sin(time * 0.7 + i) * 0.04, Math.sin(a) * r + (bad ? life * 0.45 : 0.1 * Math.sin(time + i)), 0.2);
        m.scale.setScalar((bad ? 0.028 : 0.042) * (0.7 + noise(i, 3.3)));
        m.material.color.setHex(bad ? 0xff8a3c : 0xb4ffd2);
        m.material.opacity = turn * Math.sin(Math.PI * life);
      });
    },
    textures: [map],
  };
}
