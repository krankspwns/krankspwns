// Sample only active frames. Full rooms on low-end phones start with fewer
// pixels, then recover gradually if there is headroom for a sharper image.
export const limited = navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
export function resolution() {
  let scale = limited ? .75 : 1;
  let previous = 0, samples = 0, total = 0, stalls = 0;
  return (active) => {
    const now = performance.now();
    const elapsed = now - previous;
    if (active && previous && elapsed > 0) {
      stalls = elapsed > 65 ? stalls + 1 : 0;
      if (stalls >= 3) {
        scale = .6;
        samples = total = stalls = 0;
      } else if (elapsed < 150) {
        total += elapsed;
        if (++samples === 45) {
          const average = total / samples;
          if (average > 22) scale = Math.max(.6, scale - .15);
          else if (average < 18) scale = Math.min(1, scale + .05);
          samples = total = 0;
        }
      }
    } else stalls = 0;
    previous = active ? now : 0;
    return scale;
  };
}
