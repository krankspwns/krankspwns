// Store only the replacement triangle lists. Both detail levels use exactly
// the same vertex attributes, skin weights, materials, sockets and animations.
module.exports = function modelDetail(source, simplifier) {
  const length = source.readUInt32LE(12);
  const gltf = JSON.parse(source.subarray(20, 20 + length));
  const bin = source.byteOffset + 28 + length;
  function read(id) {
    const a = gltf.accessors[id], view = gltf.bufferViews[a.bufferView];
    const Type = {5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}[a.componentType];
    if (!Type || view.byteStride || a.sparse) return null;
    return new Type(source.buffer, bin + (view.byteOffset || 0) + (a.byteOffset || 0),
      a.count * (a.type === 'VEC3' ? 3 : 1));
  }
  const chunks = [];
  for (const mesh of gltf.meshes) for (const p of mesh.primitives) {
    if (p.indices == null || (p.mode ?? 4) !== 4) continue;
    const points = read(p.attributes.POSITION), indices = read(p.indices);
    if (!(points instanceof Float32Array) || points.length / 3 > 65535 || !indices || indices.length < 300) continue;
    const [low] = simplifier.simplify(Uint32Array.from(indices), points, 3,
      Math.floor(indices.length * .32 / 3) * 3, .014);
    if (!low.length || low.length >= indices.length * .9 || low.length > 65535) continue;
    const part = new Uint16Array(low.length + 2);
    part.set([p.indices, low.length]);
    part.set(low, 2);
    chunks.push(Buffer.from(part.buffer));
  }
  return Buffer.concat(chunks);
};
