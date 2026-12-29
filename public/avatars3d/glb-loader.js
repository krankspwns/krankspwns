// Self-hosted glTF 2.0 binary (.glb) loader for Three.js (zero external CDN dependencies).
// Parses meshes, smooth normals, UVs, skins, PBR Metallic-Roughness materials, embedded textures and normal maps,
// KHR_materials_emissive_strength, hierarchical nodes, attachment sockets, and keyframe AnimationClips.

const COMP_ARRAYS = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const TYPE_COUNTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function readAccessor(gltf, bin, accIndex) {
  const acc = gltf.accessors[accIndex];
  const bv = gltf.bufferViews[acc.bufferView];
  const Ctor = COMP_ARRAYS[acc.componentType];
  const comps = TYPE_COUNTS[acc.type];
  const byteOffset = bin.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const length = acc.count * comps;
  // Padded attributes, such as byte normals, are unpacked to a tight array.
  const step = (bv.byteStride || 0) / Ctor.BYTES_PER_ELEMENT;
  if (step > comps) {
    const from = new Ctor(bin.buffer, byteOffset, (acc.count - 1) * step + comps);
    const array = new Ctor(length);
    for (let i = 0; i < length; i++) array[i] = from[Math.floor(i / comps) * step + i % comps];
    return { array, itemSize: comps, count: acc.count, normalized: !!acc.normalized };
  }
  // GLB accessors are aligned. Each rig already owns its private BIN chunk.
  return { array: new Ctor(bin.buffer, byteOffset, length), itemSize: comps, count: acc.count, normalized: !!acc.normalized };
}

function decodeImage(bytes, mimeType) {
  return new Promise((resolve, reject) => {
    const blob = new Blob([bytes], { type: mimeType || 'image/png' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (err) => { URL.revokeObjectURL(url); reject(err); };
    img.src = url;
  });
}

// Coalesce simultaneous decodes for repeated avatars. Release the entry
// immediately afterward so the download LRU does not retain decoded images.
const decoding = new WeakMap();
function images(source, gltf, bin) {
  if (!decoding.has(source)) {
    const job = Promise.all(gltf.images.map(im => {
      const bv = gltf.bufferViews[im.bufferView];
      const bytes = new Uint8Array(bin.buffer, bin.byteOffset + (bv.byteOffset || 0), bv.byteLength);
      return decodeImage(bytes, im.mimeType);
    })).finally(() => decoding.delete(source));
    decoding.set(source, job);
  }
  return decoding.get(source);
}

export async function parseGLB(THREE, arrayBuffer, exclusive = false) {
  const dv = new DataView(arrayBuffer);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('Not a valid .glb file');
  const jsonLen = dv.getUint32(12, true);
  const jsonStr = new TextDecoder().decode(new Uint8Array(arrayBuffer, 20, jsonLen));
  const gltf = JSON.parse(jsonStr);
  const binOff = 20 + jsonLen;
  const binLen = dv.getUint32(binOff, true);
  // Only a private download may back writable attributes directly. Cached
  // avatars still need isolated bytes for independent posing and repainting.
  const start = binOff + 8;
  const bin = exclusive ? new Uint8Array(arrayBuffer, start, binLen)
    : new Uint8Array(arrayBuffer.slice(start, start + binLen));

  // 1. Decode embedded PNG textures
  const threeTextures = [];
  if (gltf.textures && gltf.images) {
    const decodedImages = await images(arrayBuffer, gltf, bin);
    for (const texDef of gltf.textures) {
      const tex = new THREE.Texture(decodedImages[texDef.source]);
      tex.flipY = false; // glTF 2.0 UV origin is top-left
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      threeTextures.push(tex);
    }
  }

  // 2. Build PBR materials
  const threeMaterials = (gltf.materials || []).map((m) => {
    const pbr = m.pbrMetallicRoughness || {};
    const bc = pbr.baseColorFactor || [1, 1, 1, 1];
    const mat = new THREE.MeshStandardMaterial({
      name: m.name || '',
      color: new THREE.Color().setRGB(bc[0], bc[1], bc[2], THREE.LinearSRGBColorSpace),
      metalness: pbr.metallicFactor ?? 0,
      roughness: pbr.roughnessFactor ?? 0.65,
      side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (pbr.baseColorTexture) mat.map = threeTextures[pbr.baseColorTexture.index];
    if (m.normalTexture) {
      mat.normalMap = threeTextures[m.normalTexture.index];
      mat.normalMap.colorSpace = THREE.NoColorSpace;
      mat.normalScale.setScalar(m.normalTexture.scale ?? 1);
    }
    if (m.emissiveFactor) {
      mat.emissive = new THREE.Color().setRGB(
        m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2], THREE.LinearSRGBColorSpace,
      );
      mat.emissiveIntensity = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1.0;
    }
    if (m.emissiveTexture) {
      mat.emissiveMap = threeTextures[m.emissiveTexture.index];
      if (!m.emissiveFactor) mat.emissive = new THREE.Color(0xffffff);
    }
    if (m.alphaMode === 'BLEND' || bc[3] < 0.999) {
      mat.transparent = true;
      mat.opacity = bc[3];
    }
    return mat;
  });

  // 3. Build Mesh geometries
  const skinned = [], primitives = [];
  const meshFactories = (gltf.meshes || []).map((meshDef) => (skin) => {
    const grp = new THREE.Group();
    grp.name = meshDef.name || '';
    for (const prim of meshDef.primitives) {
      const geo = new THREE.BufferGeometry();
      const pos = readAccessor(gltf, bin, prim.attributes.POSITION);
      geo.setAttribute('position', new THREE.BufferAttribute(pos.array, pos.itemSize));
      if (prim.attributes.NORMAL !== undefined) {
        const n = readAccessor(gltf, bin, prim.attributes.NORMAL);
        geo.setAttribute('normal', new THREE.BufferAttribute(n.array, n.itemSize, n.normalized));
      } else {
        geo.computeVertexNormals();
      }
      if (prim.attributes.TEXCOORD_0 !== undefined) {
        const uv = readAccessor(gltf, bin, prim.attributes.TEXCOORD_0);
        geo.setAttribute('uv', new THREE.BufferAttribute(uv.array, uv.itemSize, uv.normalized));
      }
      if (prim.attributes.COLOR_0 !== undefined) {
        const index = prim.attributes.COLOR_0;
        const color = readAccessor(gltf, bin, index);
        geo.setAttribute('color', new THREE.BufferAttribute(color.array, color.itemSize, !!gltf.accessors[index].normalized));
      }
      if (prim.indices !== undefined) {
        const idx = readAccessor(gltf, bin, prim.indices);
        geo.setIndex(new THREE.BufferAttribute(idx.array, 1));
      }
      let mat = prim.material !== undefined ? threeMaterials[prim.material] : new THREE.MeshStandardMaterial();
      if (geo.hasAttribute('color')) {
        mat = mat.clone();
        mat.vertexColors = true;
      }
      if (skin !== undefined) {
        for (const [key, name] of [['JOINTS_0', 'skinIndex'], ['WEIGHTS_0', 'skinWeight']]) {
          const a = readAccessor(gltf, bin, prim.attributes[key]);
          geo.setAttribute(name, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
        }
      }
      const mesh = skin === undefined ? new THREE.Mesh(geo, mat) : new THREE.SkinnedMesh(geo, mat);
      if (skin !== undefined) skinned.push([mesh, skin]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      primitives.push({ mesh, key: prim.indices, material: prim.material });
      grp.add(mesh);
    }
    return grp;
  });

  // 4. Construct node hierarchy
  const threeNodes = (gltf.nodes || []).map((nd, idx) => {
    const obj = new THREE.Group();
    obj.name = nd.name || `Node_${idx}`;
    if (nd.translation) obj.position.fromArray(nd.translation);
    if (nd.rotation) obj.quaternion.fromArray(nd.rotation);
    if (nd.scale) obj.scale.fromArray(nd.scale);
    if (nd.mesh !== undefined) obj.add(meshFactories[nd.mesh](nd.skin));
    return obj;
  });

  (gltf.nodes || []).forEach((nd, idx) => {
    if (nd.children) {
      for (const ch of nd.children) threeNodes[idx].add(threeNodes[ch]);
    }
  });

  const scene = new THREE.Group();
  const sceneDef = (gltf.scenes || [])[gltf.scene || 0] || { nodes: [] };
  scene.name = sceneDef.name || 'GLBScene';
  for (const rIdx of sceneDef.nodes || []) scene.add(threeNodes[rIdx]);

  // Smooth bodies bend across the same named joints the rigid models use.
  const skeletons = (gltf.skins || []).map((skin) => {
    const inverse = readAccessor(gltf, bin, skin.inverseBindMatrices).array;
    return new THREE.Skeleton(skin.joints.map((j) => threeNodes[j]),
      skin.joints.map((_, i) => new THREE.Matrix4().fromArray(inverse, i * 16)));
  });
  for (const [mesh, skin] of skinned) {
    mesh.bind(skeletons[skin], new THREE.Matrix4());
    // Owners dispose geometry and colour maps; release the rest along with them.
    mesh.geometry.addEventListener('dispose', () => {
      skeletons[skin].dispose();
      mesh.material.normalMap?.dispose();
    });
  }

  // Collect standard attachment sockets for easy game integration
  const sockets = {};
  for (const n of threeNodes) {
    if (n.name.includes('Socket')) sockets[n.name] = n;
  }

  // 5. Parse glTF keyframe animations -> Three.js AnimationClips
  const animations = (gltf.animations || []).map((anim) => {
    const tracks = [];
    for (const ch of anim.channels) {
      const samp = anim.samplers[ch.sampler];
      const targetNode = threeNodes[ch.target.node];
      if (!targetNode) continue;
      const times = readAccessor(gltf, bin, samp.input).array;
      const vals = readAccessor(gltf, bin, samp.output).array;
      const prop = ch.target.path === 'translation' ? 'position' : ch.target.path === 'rotation' ? 'quaternion' : 'scale';
      const TrackCtor = prop === 'quaternion' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
      tracks.push(new TrackCtor(`${targetNode.name}.${prop}`, times, vals));
    }
    return new THREE.AnimationClip(anim.name || 'Anim', -1, tracks);
  });

  return { scene, animations, nodes: threeNodes, sockets, primitives };
}

// The build emits content-addressed gzip files. Start the small index request
// with this module, without blocking unbuilt sites or older Safari versions.
const manifest = import('./model-index.js').catch(() => ({}));
const pending = new Map();
const recent = new Map();
const limit = 12 * 1024 * 1024;
let retained = 0;

async function bytes(url) {
  const path = url.split('?')[0];
  const hash = typeof DecompressionStream === 'function' && (await manifest).default?.[path];
  if (hash) {
    try {
      const res = await fetch('/packed/' + hash + path);
      if (res.ok && res.body) {
        const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
        return await new Response(stream).arrayBuffer();
      }
    } catch {
      // A stale build index, incomplete download or unsupported codec can
      // still use the original model, including its version query.
    }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url} (${res.status})`);
  return res.arrayBuffer();
}

// Share only immutable downloads. Each caller gets independent animations,
// geometry, textures and disposal. Never evict a download still in flight.
function source(url) {
  const cached = recent.get(url);
  if (cached) {
    recent.delete(url);
    recent.set(url, cached);
    return cached;
  }
  if (!pending.has(url)) {
    const request = bytes(url).then(data => {
      if (data.byteLength <= limit) {
        recent.set(url, data);
        retained += data.byteLength;
        while (retained > limit || recent.size > 12) forget(recent.keys().next().value);
      }
      return data;
    }).finally(() => pending.delete(url));
    pending.set(url, request);
  }
  return pending.get(url);
}

function forget(url) {
  retained -= recent.get(url).byteLength;
  recent.delete(url);
}

// Large stage models are loaded once by the world. Keep them out of the
// reusable avatar LRU and leave repeat navigation to the HTTP cache.
export async function loadStageGLB(THREE, url) {
  const model = await parseGLB(THREE, await bytes(url), true);
  model.detailURL = (await manifest).detail?.[url];
  return model;
}

export async function loadGLB(THREE, url) {
  const data = await source(url);
  try {
    const model = await parseGLB(THREE, data);
    model.detailURL = (await manifest).detail?.[url];
    return model;
  } catch (error) {
    if (recent.get(url) === data) forget(url);
    throw error;
  }
}
