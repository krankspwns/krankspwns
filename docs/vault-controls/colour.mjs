// Reuse the original paths, fills and highlights. The spear artwork uses
// separate ink colours on its metal, bindings, wind trails and impact flash.
import { art as original } from './art.mjs';

function removeInk(svg) {
  return svg
    // Preserve the finger and cuff creases with warm shading.
    .replace(/(d="M(?:32 22L34 41|32 78H70)[^"]*" stroke=")#0a1029"/g, '$1#d95a13"')
    .replace(/stroke="#(?:0a1029|244495|123970|090f2b|51283d|071031|4b162d|100f2b)"/gi, 'stroke="none"');
}

export const art = Object.fromEntries(
  Object.entries(original).map(([name, svg]) => [name, removeInk(svg)])
);
