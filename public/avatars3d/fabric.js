// Woven, knitted and tanned surfaces for avatar clothing. One small texture array holds every
// material, so an outfit still draws in a single batch whatever it is made of.
import * as T from '/vendor/three-0.170.0.module.min.js';

const SIZE = 128, TILE = .16; // texels a side, and how much cloth one tile covers in avatar units
const { sin, cos, abs, floor, PI, min, max } = Math;
const fract = v => v - floor(v);
const hash = (x, y, s = 0) => fract(sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453);
// Value noise that wraps, so tiles meet without a seam.
function noise(x, y, nx, ny, s = 0) {
  x *= nx; y *= ny;
  const i = floor(x), j = floor(y), ease = t => t * t * (3 - 2 * t), a = ease(x - i), b = ease(y - j);
  const at = (p, q) => hash((i + p) % nx, (j + q) % ny, s);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}
function cells(x, y, n) {
  x *= n; y *= n;
  let near = 9, next = 9;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const p = floor(x) + i, q = floor(y) + j, a = (p + n) % n, b = (q + n) % n;
    const d = Math.hypot(p + .15 + .7 * hash(a, b) - x, q + .15 + .7 * hash(a, b, 3) - y);
    if (d < near) { next = near; near = d; } else next = min(next, d);
  }
  return next - near;
}
function weave(x, y, n) {
  const over = (floor(x * n) + floor(y * n)) % 2, u = abs(sin(x * n * PI)), v = abs(sin(y * n * PI));
  return over ? u * (.55 + .45 * v) : v * (.55 + .45 * u);
}

// height, how strongly the height tints the colour, bump depth, roughness, soft fuzz at the edges
const KINDS = {
  cotton: [(x, y) => weave(x, y, 16) * .8 + noise(x, y, 5, 5) * .3, .2, 1.5, .86, .25],
  denim: [(x, y) => .5 + .5 * sin((x + y) * 32 * PI) * .75 + (noise(x, y, 64, 9) - .5) * .8, .42, 1.5, .88, .2],
  leather: [(x, y) => min(1, cells(x, y, 22) * 2.2) * .5 + noise(x, y, 4, 4) * .75 + noise(x, y, 11, 11, 1) * .3, .3, 1.15, .46, 0],
  knit: [(x, y) => {
    const a = fract(x * 8) * 2 - 1, row = fract(y * 10 + abs(a) * .8);
    return (1 - abs(abs(a) - .48) * 1.7) * (.35 + .65 * sin(row * PI)) + noise(x, y, 60, 60) * .12;
  }, .42, 2.6, .95, .5],
  wool: [(x, y) => noise(x, y, 9, 9) * .5 + noise(x, y, 28, 28, 1) * .45 + noise(x, y, 64, 64, 2) * .35, .32, 1.5, .96, .55],
  straw: [(x, y) => {
    const over = (floor(x * 8) + floor(y * 8)) % 2, along = over ? x : y, across = over ? y : x;
    return abs(sin(across * 8 * PI)) * (.55 + .45 * abs(sin(along * 8 * PI))) * .8 + noise(x, y, over ? 6 : 64, over ? 64 : 6) * .35;
  }, .5, 2.2, .8, .1],
  wood: [(x, y) => noise(x, y, 3, 26) * .6 + noise(x, y, 5, 64, 1) * .4, .5, .9, .55, 0],
  mesh: [(x, y) => 1 - max(0, 1 - Math.hypot(fract(x * 11) - .5, fract(y * 11 + (floor(x * 11) % 2) * .5) - .5) * 3.1) * .9, .3, 1.6, .7, .15],
  rubber: [(x, y) => noise(x, y, 3, 3) * .8 + noise(x, y, 7, 7, 1) * .3, .06, 1.1, .3, 0],
  satin: [(x, y) => noise(x, y, 3, 64) * .5 + noise(x, y, 4, 4, 2) * .5, .12, .7, .36, .3],
  // Metals keep their own shine and only vary it. A negative roughness says so.
  forged: [(x, y) => noise(x, y, 7, 7) * .75 + noise(x, y, 15, 15, 1) * .4 + noise(x, y, 5, 64, 2) * .12, .2, 1.1, -.4, 0],
  brushed: [(x, y) => noise(x, y, 4, 64) * .6 + noise(x, y, 6, 6, 1) * .5, .16, .55, -.4, 0],
};
export const kinds = Object.keys(KINDS);

let sheet;
function texture() {
  if (sheet) return sheet;
  const N = SIZE, data = new Uint8Array(N * N * 4 * kinds.length), h = new Float32Array(N * N);
  kinds.forEach((kind, layer) => {
    const [height, , depth] = KINDS[kind];
    let mean = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) mean += h[y * N + x] = height((x + .5) / N, (y + .5) / N);
    mean /= N * N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = 4 * (layer * N * N + y * N + x), at = (p, q) => h[((y + q + N) % N) * N + (x + p + N) % N];
      const byte = v => max(0, min(255, Math.round(127.5 + 127.5 * v)));
      data[i] = byte((at(-1, 0) - at(1, 0)) * depth * .5);
      data[i + 1] = byte((at(0, -1) - at(0, 1)) * depth * .5);
      data[i + 2] = byte(at(0, 0) - mean);
      data[i + 3] = 255;
    }
  });
  sheet = new T.DataArrayTexture(data, N, N, kinds.length);
  sheet.wrapS = sheet.wrapT = T.RepeatWrapping;
  sheet.magFilter = T.LinearFilter;
  sheet.minFilter = T.LinearMipmapLinearFilter;
  sheet.generateMipmaps = true;
  sheet.anisotropy = 4;
  sheet.needsUpdate = true;
  return sheet;
}

// Lay cloth along a shape's own surface: ribs run round a hem and grain runs down a strap.
// Whole tiles around closed shapes, so there is no visible join.
export function lay(geometry, scale, kind) {
  const count = geometry.attributes.position.count, out = new Float32Array(count * 3).fill(-1);
  const layer = kinds.indexOf(kind), uv = geometry.attributes.uv, p = geometry.parameters ?? {};
  if (layer < 0 || !uv) return out;
  const wide = (abs(scale.x) + abs(scale.z)) / 2, tall = abs(scale.y), whole = v => max(1, Math.round(v / TILE));
  let u = wide / TILE, v = tall / TILE, turn = false;
  switch (geometry.type) {
    case 'LatheGeometry': {
      let long = 0, r = 0;
      p.points.forEach((q, i) => { r = max(r, q.x); if (i) long += q.distanceTo(p.points[i - 1]); });
      u = whole(2 * PI * r * wide); v = long * tall / TILE; break;
    }
    case 'TorusGeometry': u = p.arc * p.radius * wide / TILE; v = 2 * PI * p.tube * wide / TILE; turn = true; break;
    case 'TubeGeometry': u = p.path.getLength() * wide / TILE; v = 2 * PI * p.radius * wide / TILE; turn = true; break;
    case 'SphereGeometry': u = whole(2 * PI * wide); v = PI * tall / TILE; break;
    case 'CylinderGeometry': case 'ConeGeometry': u = whole(2 * PI * max(p.radiusTop ?? 0, p.radiusBottom ?? p.radius) * wide); v = p.height * tall / TILE;
  }
  for (let i = 0; i < count; i++) {
    const a = uv.getX(i) * u, b = uv.getY(i) * v;
    out[3 * i] = turn ? b : a;
    out[3 * i + 1] = turn ? a : b;
    out[3 * i + 2] = layer;
  }
  return out;
}

const list = f => kinds.map(k => KINDS[k][f].toFixed(3)).join(',');
// `cloth` carries where a point lies on its cloth and which material it is. Sculpted models have no
// such layout, so 100 is added to the material and the cloth is projected from three sides instead.
export function clothShader(shader) {
  shader.uniforms.clothSheet = { value: texture() };
  shader.vertexShader = 'attribute vec3 cloth; varying vec3 vCloth,vClothAt,vClothUp;\n' + shader.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth=cloth;vClothAt=position;vClothUp=normal;');
  shader.fragmentShader = `varying vec3 vCloth,vClothAt,vClothUp; uniform mediump sampler2DArray clothSheet;
    const float clothTint[${kinds.length}]=float[](${list(1)});
    const float clothRough[${kinds.length}]=float[](${list(3)});
    const float clothFuzz[${kinds.length}]=float[](${list(4)});
    // Bump direction in xyz, height in w.
    vec4 clothLayer(vec2 dx,vec2 dy,vec2 at,float kind,vec3 across,vec3 along){
      vec3 thread=textureGrad(clothSheet,vec3(at,kind),dx,dy).xyz*2.-1.;
      vec3 t=across*dx.x+along*dy.x,b=across*dx.y+along*dy.y;
      float size=max(dot(t,t),dot(b,b));
      return vec4((t*thread.x+b*thread.y)*(size>0.?inversesqrt(size):0.),thread.z);
    }
  ` + shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    vec2 clothX=dFdx(vCloth.xy),clothY=dFdy(vCloth.xy);
    vec3 clothAX=dFdx(vClothAt)*${(1 / TILE).toFixed(3)},clothAY=dFdy(vClothAt)*${(1 / TILE).toFixed(3)};
    if(vCloth.z>-.5){
      bool solid=vCloth.z>99.;
      float layer=floor(vCloth.z-(solid?100.:0.)+.5);
      int kind=int(layer);
      vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
      vec3 across=cross(py,normal),along=cross(normal,px);
      vec4 bump=vec4(0.);
      if(solid){
        vec3 at=vClothAt*${(1 / TILE).toFixed(3)},side=pow(abs(normalize(vClothUp)),vec3(8.));
        side/=side.x+side.y+side.z;
        if(side.x>.04)bump+=side.x*clothLayer(clothAX.zy,clothAY.zy,at.zy,layer,across,along);
        if(side.y>.04)bump+=side.y*clothLayer(clothAX.xz,clothAY.xz,at.xz,layer,across,along);
        if(side.z>.04)bump+=side.z*clothLayer(clothAX.xy,clothAY.xy,at.xy,layer,across,along);
      }else bump=clothLayer(clothX,clothY,vCloth.xy,layer,across,along);
      normal=normalize(normal+bump.xyz*faceDirection);
      float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      diffuseColor.rgb*=1.+bump.w*clothTint[kind]*1.6;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.035,edge*edge*clothFuzz[kind]);
      float rough=clothRough[kind];
      roughnessFactor=rough>0.?rough-bump.w*.12:clamp(roughnessFactor+bump.w*rough,.12,1.);
    }`);
}
export function clothe(material) {
  material.onBeforeCompile = clothShader;
  material.customProgramCacheKey = () => 'cloth';
  return material;
}

// What the sculpted paid characters wear, by material number in their model. Anything metallic is
// worked out from its finish. Skin, fur, feathers, gems and glowing parts are left alone.
const SCULPTS = {
  alien: { 8: 'mesh', 9: 'mesh', 10: 'mesh' },
  chronarch: { 0: 'wool', 1: 'leather', 4: 'wool' },
  fairy: { 3: 'satin' },
  ghost: { 7: 'wool' },
  goldlion: { 6: 'wool', 7: 'wool', 14: 'wool' },
  leviathan: { 13: 'forged', 14: 'forged', 15: 'forged', 16: 'forged' },
  lotus: { 2: 'satin', 7: 'satin' },
  mermaid: { 6: null },
  moongoddess: { 3: 'satin' },
  moonwolf: { 6: 'wool' },
  ninja: { 0: 'cotton', 1: 'cotton', 2: 'cotton', 4: 'forged', 5: 'leather', 8: 'cotton', 9: 'cotton', 10: 'cotton' },
  phoenix: { 6: 'wool', 11: 'forged', 12: 'forged' },
  popstar: { 3: 'cotton', 9: null },
  princess: { 3: 'satin', 11: 'satin' },
  reaper: { 0: 'wool', 11: 'wool', 12: 'wool', 14: 'wool', 16: 'wool' },
  robot: { 0: 'brushed', 3: null },
  samurai: { 0: 'leather', 4: 'satin', 6: 'satin', 9: 'satin' },
  seraph: { 6: 'wool' },
  shadowphoenix: { 6: 'wool' },
  spadeking: { 2: 'wool', 6: null },
  sunfox: { 2: 'leather' },
  thundertiger: { 7: 'wool' },
  witch: { 3: 'wool', 13: 'leather' },
  wizard: { 0: 'wool', 1: 'wool', 5: 'wood' },
};
export function dressSculpt(id, primitives) {
  const made = SCULPTS[id];
  if (!made) return;
  for (const { mesh, material: slot } of primitives) {
    const m = mesh.material, g = mesh.geometry;
    if (slot === undefined || m.transparent) continue;
    const kind = slot in made ? made[slot] : m.metalness < .27 || m.roughness < .2 ? null : m.emissive.getHex() ? 'brushed' : 'forged';
    if (!kind) continue;
    const cloth = new Float32Array(g.attributes.position.count * 3);
    for (let i = 2; i < cloth.length; i += 3) cloth[i] = 100 + kinds.indexOf(kind);
    g.setAttribute('cloth', new T.BufferAttribute(cloth, 3));
    clothe(m);
  }
}

// The scarf is part of the animal's own painted sculpt. Find it by place and colour, and knit it.
export function knitScarf(material, colour) {
  const scarf = { value: new T.Color(colour) };
  material.onBeforeCompile = shader => {
    shader.uniforms.clothSheet = { value: texture() };
    shader.uniforms.scarf = scarf;
    shader.vertexShader = 'varying vec3 vRest;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;');
    shader.fragmentShader = `varying vec3 vRest; uniform mediump sampler2DArray clothSheet; uniform vec3 scarf;
    ` + shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 rx=dFdx(vRest),ry=dFdy(vRest);
      vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
      float round2=max(dot(vRest.xz,vRest.xz),.001);
      vec3 hue=normalize(diffuseColor.rgb+.001);
      float knit=smoothstep(.93,.985,dot(hue,normalize(scarf+.001)))*smoothstep(.455,.475,vRest.y)*(1.-smoothstep(.585,.61,vRest.y))*(1.-smoothstep(.058,.068,round2));
      if(knit>.01){
        // 7 tiles around the neck, 5 rows of cloth per unit of height.
        vec2 at=vec2(atan(vRest.x,vRest.z)*1.11408,vRest.y*6.25);
        vec2 dx=vec2((vRest.z*rx.x-vRest.x*rx.z)/round2*1.11408,rx.y*6.25),dy=vec2((vRest.z*ry.x-vRest.x*ry.z)/round2*1.11408,ry.y*6.25);
        vec3 thread=textureGrad(clothSheet,vec3(at,${kinds.indexOf('knit')}.),dx,dy).xyz*2.-1.;
        vec3 across=cross(py,normal),along=cross(normal,px);
        vec3 t=across*dx.x+along*dy.x,b=across*dx.y+along*dy.y;
        float size=max(dot(t,t),dot(b,b));
        normal=normalize(normal+(t*thread.x+b*thread.y)*(size>0.?inversesqrt(size):0.)*faceDirection*knit);
        diffuseColor.rgb*=1.+thread.z*.67*knit;
      }`);
  };
  material.customProgramCacheKey = () => 'scarf';
}
