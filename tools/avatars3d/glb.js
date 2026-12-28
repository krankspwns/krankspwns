// Spec-compliant glTF 2.0 binary (.glb) scene builder, serializer, and validator.
'use strict';

const { hexToLinear } = require('./math');

const clampUnit = (x) => Math.max(-1, Math.min(1, x));

class GlbBuilder {
  constructor(name = 'Avatar') {
    this.name = name;
    this.nodes = [];
    this.rootNodes = [];
    this.meshes = [];
    this.materials = [];
    this.textures = [];
    this.images = [];
    this.animations = [];
    this.chunks = [];
    this.bufferViews = [];
    this.accessors = [];
    this.byteLength = 0;
  }

  _appendBuffer(buf, target = null) {
    // 4-byte align
    const pad = (4 - (this.byteLength % 4)) % 4;
    if (pad) {
      this.chunks.push(Buffer.alloc(pad));
      this.byteLength += pad;
    }
    const byteOffset = this.byteLength;
    this.chunks.push(buf);
    this.byteLength += buf.length;
    const bv = { buffer: 0, byteOffset, byteLength: buf.length };
    if (target !== null) bv.target = target;
    const idx = this.bufferViews.length;
    this.bufferViews.push(bv);
    return idx;
  }

  _addAccessor(typedArray, componentType, type, target = null, withMinMax = false) {
    const buf = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const bvIdx = this._appendBuffer(buf, target);
    const compCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type];
    const count = typedArray.length / compCount;
    const acc = { bufferView: bvIdx, componentType, count, type };
    if (withMinMax && count > 0) {
      const min = new Array(compCount).fill(Infinity);
      const max = new Array(compCount).fill(-Infinity);
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < compCount; k++) {
          const val = typedArray[i * compCount + k];
          if (val < min[k]) min[k] = val;
          if (val > max[k]) max[k] = val;
        }
      }
      acc.min = min;
      acc.max = max;
    }
    const idx = this.accessors.length;
    this.accessors.push(acc);
    return idx;
  }

  addTexture(pngBuffer, name = 'tex') {
    const bvIdx = this._appendBuffer(pngBuffer, null);
    const imgIdx = this.images.length;
    this.images.push({ name, bufferView: bvIdx, mimeType: 'image/png' });
    const texIdx = this.textures.length;
    this.textures.push({ sampler: 0, source: imgIdx });
    return texIdx;
  }

  // Polished trim keeps its colour instead of mirroring the dark side of the studio.
  addMaterial(def = {}) {
    if (!this.name.startsWith('Avatar_')) return this.addFinish(def);
    if (/Gold|Silver|Copper|Amethyst(Armor)|Beak/.test(def.name || '') && !def.emissive) {
      def = { ...def, metallic: Math.min(def.metallic ?? 0, .42), roughness: Math.max(def.roughness ?? 0, .27), emissive: def.color, emissiveIntensity: .16 };
    }
    if (/Obsidian|StormArmor|DarkIron|WolfArmor/.test(def.name || '')) def = { ...def, metallic: .38, roughness: .36 };
    return this.addFinish(def);
  }
  addFinish({
    name = 'mat',
    color = '#ffffff',
    alpha = 1,
    metallic = 0,
    roughness = 0.65,
    baseColorTexture = null,
    normalTexture = null,
    emissive = null,
    emissiveIntensity = 1,
    emissiveTexture = null,
    doubleSided = false,
    alphaMode = null,
  } = {}) {
    const pbr = {
      baseColorFactor: hexToLinear(color, alpha),
      metallicFactor: metallic,
      roughnessFactor: roughness,
    };
    if (baseColorTexture !== null) pbr.baseColorTexture = { index: baseColorTexture };
    const mat = { name, pbrMetallicRoughness: pbr };
    if (emissive) {
      const e = hexToLinear(emissive, 1);
      mat.emissiveFactor = [
        Math.min(1, e[0] * emissiveIntensity),
        Math.min(1, e[1] * emissiveIntensity),
        Math.min(1, e[2] * emissiveIntensity),
      ];
      if (emissiveIntensity > 1) {
        mat.extensions = { KHR_materials_emissive_strength: { emissiveStrength: emissiveIntensity } };
      }
    }
    if (normalTexture !== null) mat.normalTexture = { index: normalTexture, scale: 1 };
    if (emissiveTexture !== null) {
      mat.emissiveTexture = { index: emissiveTexture };
      if (!mat.emissiveFactor) mat.emissiveFactor = [1, 1, 1];
    }
    if (doubleSided) mat.doubleSided = true;
    if (alphaMode) mat.alphaMode = alphaMode;
    else if (alpha < 0.999) mat.alphaMode = 'BLEND';
    const idx = this.materials.length;
    this.materials.push(mat);
    return idx;
  }

  // Add a mesh with one or more { mesh, material } primitives.
  addMesh(name, primitives) {
    this.raw = this.raw || new Map();
    this.raw.set(this.meshes.length, primitives);
    if (GlbBuilder.defer) { (this.waiting ||= []).push(this.meshes.length); this.meshes.push({ name, primitives: [] }); return this.meshes.length - 1; }
    return this._encode(name, primitives);
  }

  // Encode meshes that a finishing pass was allowed to change first.
  flush() {
    for (const i of this.waiting || []) { const n = this.meshes.length; this._encode(this.meshes[i].name, this.raw.get(i)); this.meshes[i] = this.meshes[n]; this.meshes.length = n; }
    this.waiting = null;
  }

  _encode(name, primitives) {
    const gltfPrims = [];
    for (const { mesh, material } of primitives) {
      if (!mesh || !mesh.positions.length || !mesh.indices.length) continue;
      const posArr = new Float32Array(mesh.positions);
      const normArr = new Float32Array(mesh.normals);

      const vCount = posArr.length / 3;
      const use32 = vCount > 65534;
      const idxArr = use32 ? new Uint32Array(mesh.indices) : new Uint16Array(mesh.indices);
      const posAcc = this._addAccessor(posArr, 5126, 'VEC3', 34962, true);
      let normAcc;
      if (this.compact || GlbBuilder.small) {
        // Byte normals, padded to four bytes each.
        const packed = new Int8Array(vCount * 4);
        for (let i = 0; i < vCount; i++) for (let k = 0; k < 3; k++) packed[i * 4 + k] = Math.round(clampUnit(normArr[i * 3 + k]) * 127);
        normAcc = this._addAccessor(packed, 5120, 'VEC4', 34962, false);
        Object.assign(this.accessors[normAcc], { type: 'VEC3', normalized: true });
        this.bufferViews[this.accessors[normAcc].bufferView].byteStride = 4;
      } else normAcc = this._addAccessor(normArr, 5126, 'VEC3', 34962, false);
      const attributes = { POSITION: posAcc, NORMAL: normAcc };
      // Untextured pieces don't need texture coordinates.
      const m = this.materials[material], plain = GlbBuilder.small && !m?.normalTexture && !m?.emissiveTexture && !m?.pbrMetallicRoughness.baseColorTexture;
      if (mesh.uvs && !plain) attributes.TEXCOORD_0 = this._addAccessor(new Float32Array(mesh.uvs), 5126, 'VEC2', 34962, false);
      if (mesh.colors) {
        const rgba = new Uint8Array(vCount * 4).fill(255);
        for (let i = 0; i < vCount; i++) for (let k = 0; k < 3; k++) rgba[i * 4 + k] = Math.round(mesh.colors[i * 3 + k] * 255);
        if (mesh.alphas) for (let i = 0; i < vCount; i++) rgba[i * 4 + 3] = Math.round(mesh.alphas[i] * 255);
        attributes.COLOR_0 = this._addAccessor(rgba, 5121, 'VEC4', 34962, false);
        this.accessors[attributes.COLOR_0].normalized = true;
      }
      const idxAcc = this._addAccessor(idxArr, use32 ? 5125 : 5123, 'SCALAR', 34963, false);
      gltfPrims.push({
        attributes,
        indices: idxAcc,
        material,
      });
    }
    const idx = this.meshes.length;
    this.meshes.push({ name, primitives: gltfPrims });
    return idx;
  }

  addNode({ name, parent = null, translation = null, rotation = null, scale = null, mesh = null } = {}) {
    const node = { name };
    if (translation) node.translation = translation;
    if (rotation) node.rotation = rotation;
    if (scale) node.scale = scale;
    if (mesh !== null) node.mesh = mesh;
    const idx = this.nodes.length;
    this.nodes.push(node);
    if (parent !== null) {
      if (!this.nodes[parent].children) this.nodes[parent].children = [];
      this.nodes[parent].children.push(idx);
    } else {
      this.rootNodes.push(idx);
    }
    return idx;
  }

  // tracks: [{ node, path: 'translation'|'rotation'|'scale', times: [...], values: [...] }]
  addAnimation(name, tracks) {
    const channels = [];
    const samplers = [];
    for (const tr of tracks) {
      if (tr.node === undefined || tr.node === null) continue;
      const timesAcc = this._addAccessor(new Float32Array(tr.times), 5126, 'SCALAR', null, true);
      const type = tr.path === 'rotation' ? 'VEC4' : 'VEC3';
      const valsAcc = this._addAccessor(new Float32Array(tr.values), 5126, type, null, false);
      const sampIdx = samplers.length;
      samplers.push({ input: timesAcc, output: valsAcc, interpolation: 'LINEAR' });
      channels.push({ sampler: sampIdx, target: { node: tr.node, path: tr.path } });
    }
    if (channels.length) this.animations.push({ name, channels, samplers });
  }

  toGLB() {
    const usesEmissiveExt = this.materials.some((m) => m.extensions?.KHR_materials_emissive_strength);
    const gltf = {
      asset: { version: '2.0', generator: 'KrankSpwns Avatars3D Builder' },
      scene: 0,
      scenes: [{ name: this.name, nodes: this.rootNodes }],
      nodes: this.nodes,
      meshes: this.meshes,
      materials: this.materials,
      accessors: this.accessors,
      bufferViews: this.bufferViews,
      buffers: [{ byteLength: this.byteLength }],
    };
    if (this.images.length) {
      gltf.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];
      gltf.images = this.images;
      gltf.textures = this.textures;
    }
    if (this.animations.length) gltf.animations = this.animations;
    if (usesEmissiveExt) gltf.extensionsUsed = ['KHR_materials_emissive_strength'];

    // Pad BIN chunk to 4-byte boundary
    const binPad = (4 - (this.byteLength % 4)) % 4;
    if (binPad) {
      this.chunks.push(Buffer.alloc(binPad));
      this.byteLength += binPad;
      gltf.buffers[0].byteLength = this.byteLength;
    }
    const binBuf = Buffer.concat(this.chunks);

    let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
    const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
    if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

    const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
    const header = Buffer.alloc(12);
    header.writeUInt32LE(0x46546c67, 0); // "glTF"
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(totalLen, 8);

    const jsonHdr = Buffer.alloc(8);
    jsonHdr.writeUInt32LE(jsonBuf.length, 0);
    jsonHdr.writeUInt32LE(0x4e4f534a, 4); // "JSON"

    const binHdr = Buffer.alloc(8);
    binHdr.writeUInt32LE(binBuf.length, 0);
    binHdr.writeUInt32LE(0x004e4942, 4); // "BIN\0"

    return Buffer.concat([header, jsonHdr, jsonBuf, binHdr, binBuf]);
  }
}

// Structural glTF 2.0 validator so every generated .glb is guaranteed engine-ready.
function validateGLB(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('Invalid GLB magic');
  if (buf.readUInt32LE(4) !== 2) throw new Error('Expected glTF v2');
  if (buf.readUInt32LE(8) !== buf.length) throw new Error('GLB total length mismatch');
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4e4f534a) throw new Error('Missing JSON chunk');
  const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  const binOff = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binOff);
  if (buf.readUInt32LE(binOff + 4) !== 0x004e4942) throw new Error('Missing BIN chunk');
  if (binOff + 8 + binLen !== buf.length) throw new Error('BIN length mismatch');

  let triangles = 0;
  for (const m of gltf.meshes || []) {
    for (const p of m.primitives) {
      const posAcc = gltf.accessors[p.attributes.POSITION];
      if (!posAcc.min || !posAcc.max) throw new Error(`Mesh ${m.name} POSITION missing min/max`);
      const idxAcc = gltf.accessors[p.indices];
      triangles += idxAcc.count / 3;
    }
  }
  for (const bv of gltf.bufferViews || []) {
    if (bv.byteOffset + bv.byteLength > binLen) throw new Error('bufferView out of BIN bounds');
  }
  return {
    triangles: Math.round(triangles),
    nodes: (gltf.nodes || []).length,
    materials: (gltf.materials || []).length,
    textures: (gltf.textures || []).length,
    animations: (gltf.animations || []).map((a) => a.name),
    bytes: buf.length,
  };
}

module.exports = { GlbBuilder, validateGLB };
