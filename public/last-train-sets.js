// The train's sculpted rooms. Light is baked into their textures by tools/last-train, so phones only draw them.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { limited } from './last-train-resolution.js';
import { loadGLB } from './avatars3d/glb-loader.js';

const BASE = '/models/last-train/',
  VERSION = '?v=2';
const ATLASES = { cabin: ['room', 'pattern', 'furn', 'move'], hall: ['wall', 'deck', 'move'], inner: ['wall'], lounge: ['wall', 'floor', 'rug'], exit: ['wall', 'floor', 'move'], station: ['train', 'deck', 'move'] };
const loads = new Map();

async function fetchSet(name) {
  const loader = new T.TextureLoader();
  const [model, parts, ...textures] = await Promise.all([
    loadGLB(T, BASE + name + '.glb' + VERSION),
    fetch(BASE + name + '.json' + VERSION).then((r) => {
      if (!r.ok) throw new Error('Room unavailable');
      return r.json();
    }),
    ...ATLASES[name].map((atlas) => loader.loadAsync(BASE + name + '-' + atlas + '.webp' + VERSION)),
  ]);
  const maps = Object.fromEntries(ATLASES[name].map((atlas, i) => [atlas, textures[i]]));
  for (const map of textures) {
    map.flipY = false;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = limited ? 2 : 4;
  }
  return { scene: model.scene, parts, maps };
}
// Every scene shares one download. Each caller gets its own nodes and materials.
export async function loadSet(name) {
  if (!loads.has(name))
    loads.set(
      name,
      fetchSet(name).catch((error) => {
        loads.delete(name);
        throw error;
      }),
    );
  const set = await loads.get(name);
  const scene = set.scene.clone(true),
    materials = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const [atlas, kind] = (o.material.name || o.userData.finish).split('-');
    const key = atlas + kind;
    if (!materials.has(key)) {
      const m = new T.MeshBasicMaterial({ map: set.maps[atlas] });
      m.kind = kind;
      materials.set(key, m);
    }
    o.material = materials.get(key);
  });
  const parts = {};
  for (const [label, info] of Object.entries(set.parts)) {
    const o = scene.getObjectByName('part ' + label) || scene.getObjectByName('part_' + label.replace(/ /g, '_'));
    if (o) parts[label] = { ...info, o, from: o.position.clone(), q: o.quaternion.clone(), open: 0, want: 0 };
  }
  return { scene, parts, maps: set.maps, materials: [...materials.values()] };
}
export const preload = (...names) => Promise.all(names.map((n) => loadSet(n))).catch(() => {});

// Varnish and brass pick up a blurred picture of the room around them.
export function polish(materials, reflection) {
  for (const m of materials) {
    if (m.kind !== 'gloss' && m.kind !== 'brass') continue;
    m.envMap = reflection;
    m.combine = T.AddOperation;
    m.reflectivity = m.kind === 'brass' ? 0.4 : 0.05;
    if (m.kind === 'gloss')
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <envmap_fragment>',
          `#include <envmap_fragment>
          #ifdef ENV_WORLDPOS
          outgoingLight += envColor.rgb * .26 * pow(1. - clamp(abs(dot(normalize(vWorldPosition - cameraPosition), normalize(vWorldNormal))), 0., 1.), 3.);
          #endif`,
        );
      };
    m.needsUpdate = true;
  }
}
export function reflect(renderer, scene, x, y, z) {
  const target = new T.WebGLCubeRenderTarget(32, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const eye = new T.CubeCamera(0.1, 60, target);
  eye.position.set(x, y, z);
  eye.update(renderer, scene);
  return target;
}
