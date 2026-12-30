// Bosses, blasts and weapons wait out of sight until a fight needs them. Building their shaders at that moment
// is a pause, so they are built a few at a time between frames, once the first picture is up.
const SLICE = 2, RESCAN = 3000;
export function warmer(renderer, scene, camera) {
  let queue = [], next = 0;
  // One material can need several shaders: jointed, repeated or tinted shapes each get their own.
  const seen = new WeakMap(), shape = (o) => [o.isSkinnedMesh, o.isInstancedMesh && !!o.instanceColor + 1, o.isBatchedMesh, o.receiveShadow, ...Object.keys(o.geometry?.attributes || {})].join();
  const known = new WeakMap();
  const one = { traverse: null, traverseVisible() {} };
  return (now) => {
    if (!queue.length) {
      if (now < next) return;
      next = now + RESCAN;
      scene.traverse((o) => {
        if (!o.material || known.get(o) === o.material) return;
        known.set(o, o.material);
        for (const m of [].concat(o.material))
          if (!seen.get(m)?.has(shape(o))) {
            seen.set(m, (seen.get(m) || new Set()).add(shape(o)));
            queue.push(o);
          }
      });
    }
    const until = performance.now() + SLICE;
    while (queue.length && performance.now() < until) {
      const o = queue.shift();
      one.traverse = (visit) => visit(o);
      renderer.compile(one, camera, scene);
    }
  };
}
