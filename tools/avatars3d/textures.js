// Pure Node.js PNG encoder + procedural PBR texture painter for stylized 3D avatars.
'use strict';

const zlib = require('zlib');
const { clamp, lerp, smoothstep, hexToRgb255 } = require('./math');

// --- Minimal spec-compliant RGBA PNG encoder (zero native deps) ---
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

// Create a pixel canvas with shader-like paint(u, v) -> [r, g, b, a] (0..255)
function paintTexture(width, height, pixelFn) {
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const c = pixelFn(u, v, x, y);
      const off = (y * width + x) * 4;
      rgba[off] = clamp(Math.round(c[0]), 0, 255);
      rgba[off + 1] = clamp(Math.round(c[1]), 0, 255);
      rgba[off + 2] = clamp(Math.round(c[2]), 0, 255);
      rgba[off + 3] = c.length > 3 ? clamp(Math.round(c[3]), 0, 255) : 255;
    }
  }
  return encodePNG(width, height, rgba);
}

// Fast deterministic value noise for subtle plush fur / cloth / scale micro-variation
function hash2(ix, iy) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}
function fbm(x, y, oct = 3) {
  let sum = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) { sum += amp * noise2(x * freq, y * freq); freq *= 2.02; amp *= 0.5; }
  return sum;
}

function mixRgb(a, b, t) {
  const k = clamp(t, 0, 1);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}

// Reusable glossy stylized eye texture (centered at u=0.5, v=0.5 — front of an eye sphere!)
// A warm ink outline, rounded pupil and painted catchlights stay readable
// even when the avatar is reduced to a small seat on the table.
function makePetIris({irisHex,irisLightHex}) {
  const rim = mixRgb(hexToRgb255(irisHex), [56,29,46], .52);
  const honey = mixRgb(hexToRgb255(irisLightHex), [255,185,131], .34);
  return paintTexture(256,256,(u,v)=>{
    const a=(u-.5)*2*Math.PI;
    if(Math.abs(a)>Math.PI/2)return [...rim,255];
    const x=Math.sin(a)*Math.sin(v*Math.PI), y=-Math.cos(v*Math.PI);
    const r=Math.hypot(x,y);
    const lit=smoothstep(-.34,.72,y)*(1-smoothstep(.77,.93,r));
    let c=mixRgb(rim,honey,lit);
    c=mixRgb(c,[39,22,41],1-smoothstep(.55,.62,Math.hypot(x,y+.13)));
    const shine=1-smoothstep(.244,.29,Math.hypot(x+.29,y+.36));
    const glint=1-smoothstep(.092,.14,Math.hypot(x-.34,y-.27));
    return [...mixRgb(c,[255,250,240],shine+glint),255];
  });
}

function makeEyeTexture({
  irisHex = '#2a1d17',
  irisLightHex = '#7c4b27',
  pupilHex = '#0f0805',
  slit = false,
  glow = false,
  scleraHex = '#ffffff',
  fullIris = true,
} = {}) {
  if (module.exports.paintedIris && !slit) {
    const at = module.exports.paintedIris(irisHex, irisLightHex);
    return paintTexture(256, 256, (u, v) => { const a = (u - .5) * 2 * Math.PI, back = Math.abs(a) > Math.PI / 2, x = back ? Math.sign(a) : Math.sin(a) * Math.sin(v * Math.PI), y = -Math.cos(v * Math.PI); return [...at(.5 + x * .49, .5 + y * .49).map((q) => Math.max(0, Math.min(255, q))), 255]; });
  }
  const iris = hexToRgb255(irisHex);
  const irisL = hexToRgb255(irisLightHex);
  const pupil = hexToRgb255(pupilHex);
  const sclera = hexToRgb255(scleraHex);
  // Paint in projected sphere coordinates so the iris stays round at the edges.
  const light = irisL.map(c => Math.min(255, c * 1.9 + 24));
  return paintTexture(256, 256, (u, v) => {
    const angle = (u - 0.5) * 2 * Math.PI;
    if (Math.abs(angle) > Math.PI / 2) return [...(fullIris ? pupil : sclera), 255];
    const x = Math.sin(angle) * Math.sin(v * Math.PI);
    const y = -Math.cos(v * Math.PI);
    const r = Math.hypot(x, y) / (fullIris ? 1 : 0.89);
    // A dark limbal ring frames the broad, backlit lower crescent.
    const shade = smoothstep(-0.18, 0.68, y);
    let col = mixRgb(iris, irisL, shade);
    const arc = smoothstep(0.31, 0.74, y) * (1 - smoothstep(0.22, 0.82, Math.abs(x)));
    col = mixRgb(col, light, arc * (glow ? 1 : 0.88));
    const d = Math.hypot(x * (slit ? 3.6 : 1), y + 0.12);
    col = mixRgb(col, pupil, 1 - smoothstep(0.54, 0.59, d));
    col = mixRgb(col, pupil, smoothstep(0.78, 0.94, r));
    if (!fullIris) col = mixRgb(col, sclera, smoothstep(0.96, 1, r));
    const key = 1 - smoothstep(0.206, 0.245, Math.hypot(x + 0.31, y + 0.395));
    const fill = 1 - smoothstep(0.087, 0.119, Math.hypot(x - 0.35, y - 0.32));
    return [...mixRgb(col, [255, 255, 255], key + fill * 0.94), 255];
  });
}

// Reusable plush fur / gradient coat texture with optional markings callback
function makeCoatTexture({ topHex, botHex, furAmp = 10, width = 256, height = 256, markings = null } = {}) {
  const top = hexToRgb255(topHex);
  const bot = hexToRgb255(botHex);
  return paintTexture(width, height, (u, v) => {
    const n = (fbm(u * 24, v * 24, 3) - 0.5) * furAmp;
    let col = mixRgb(top, bot, smoothstep(0.08, 0.92, v));
    col = [col[0] + n, col[1] + n, col[2] + n];
    if (markings) col = markings(col, u, v, n);
    return [col[0], col[1], col[2], 255];
  });
}

// Two rows of overlapping fish scales as light and shade; the hue comes from vertex colours.
function makeScaleTexture(size = 192) {
  return paintTexture(size, size, (u, v) => {
    const x = u * 2, y = v * 2, R = 0.68;
    let shade = 0, seen = false, cover = 9;
    for (let row = Math.floor(y) - 1; row <= Math.floor(y) + 1; row++) {
      const cx = Math.round(x - (row & 1) / 2) + (row & 1) / 2;
      const d = Math.hypot(x - cx, (y - row) * 0.92) / R;
      if (d < 1) {
        const rim = smoothstep(0.80, 0.90, d) * (1 - smoothstep(0.965, 1, d));
        shade = 0.70 + 0.16 * (1 - d) + 0.30 * rim - 0.26 * smoothstep(1.28, 1, cover);
        seen = true;
        break;
      }
      cover = Math.min(cover, d);
    }
    const c = clamp(Math.round((seen ? shade : 0.6) * 255), 0, 255);
    return [c, c, c, 255];
  });
}

// Fine hair: strands run along v and tile both ways. Returns light and shade, or the matching normal map.
function makeHairTexture(bump = false, width = 256, height = 128) {
  const wrap = (x, n) => ((x % n) + n) % n;
  const ridge = (u, n, seed) => {
    const x = u * n, i = Math.floor(x), f = x - i, a = hash2(wrap(i, n), seed), b = hash2(wrap(i + 1, n), seed);
    return a + (b - a) * f * f * (3 - 2 * f);
  };
  const strand = (u, v) => {
    const t = v * Math.PI * 2, w = u + 0.010 * Math.sin(t) + 0.005 * Math.sin(t * 2 + u * 12.566);
    return 0.42 * ridge(w, 13, 3) + 0.34 * ridge(w + 0.006 * Math.sin(t + 2), 34, 7) + 0.24 * ridge(w, 78, 11);
  };
  return paintTexture(width, height, (u, v) => {
    const h = strand(u, v);
    if (!bump) { const c = 255 * clamp(0.80 + 0.26 * smoothstep(0.20, 0.78, h), 0, 1); return [c, c, c, 255]; }
    const d = (strand(u + 1 / width, v) - strand(u - 1 / width, v)) * 1.9, k = 1 / Math.hypot(d, 1);
    return [127.5 - 127.5 * d * k, 127.5, 127.5 + 127.5 * k, 255];
  });
}

// Rows of little round sequins, each tipped a different way.
function makeSequinTexture(colour = false, size = 128) {
  const N = 8;
  return paintTexture(size, size, (u, v) => {
    const y = v * N, row = Math.floor(y), x = u * N + (row & 1) / 2, i = Math.floor(x) % N, fx = x - Math.floor(x) - 0.5, fy = y - row - 0.5, d = Math.hypot(fx, fy);
    const a = hash2(i, row), b = hash2(i + 31, row + 17), on = d < 0.46;
    if (colour) { const c = 255 * (on ? 0.82 + 0.18 * a : 0.55); return [c, c, c, 255]; }
    const nx = on ? (a - 0.5) * 0.9 + fx * 0.5 : 0, ny = on ? (b - 0.5) * 0.9 + fy * 0.5 : 0, k = 1 / Math.hypot(nx, ny, 1);
    return [127.5 + 127.5 * nx * k, 127.5 + 127.5 * ny * k, 127.5 + 127.5 * k, 255];
  });
}

module.exports = {
  makeSequinTexture,
  makeHairTexture,
  makeScaleTexture,
  encodePNG, paintTexture, noise2, fbm, mixRgb, makePetIris, makeEyeTexture, makeCoatTexture,
};
