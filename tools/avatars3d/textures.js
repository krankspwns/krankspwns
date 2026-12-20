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
function makeEyeTexture({
  irisHex = '#2a1d17',
  irisLightHex = '#7c4b27',
  pupilHex = '#0f0805',
  slit = false,
  glow = false,
  scleraHex = '#ffffff',
  fullIris = true,
} = {}) {
  const iris = hexToRgb255(irisHex);
  const irisL = hexToRgb255(irisLightHex);
  const pupil = hexToRgb255(pupilHex);
  const sclera = hexToRgb255(scleraHex);
  return paintTexture(256, 256, (u, v) => {
    const dx = (u - 0.5) * 3.6;
    const dy = (v - 0.5) * 2.1;
    const d = Math.hypot(dx, dy);
    const irisR = fullIris ? 0.88 : 0.62;
    let col = sclera;
    if (d < irisR) {
      // Deep glossy top shadow -> luminous lower jewel crescent
      const tGrad = smoothstep(-0.25, 0.55, dy);
      const rim = smoothstep(irisR - 0.14, irisR, d);
      col = mixRgb(iris, irisL, tGrad * 0.92);
      col = mixRgb(col, pupil, rim * 0.65);

      // Rich pupil (round chibi pupil or sharp vertical reptile slit)
      if (slit) {
        const pDist = Math.hypot(dx * 3.8, dy * 0.95);
        const pMask = 1 - smoothstep(0.28, 0.36, pDist);
        col = mixRgb(col, pupil, pMask);
      } else {
        const pDist = Math.hypot(dx, dy + 0.04);
        const pMask = 1 - smoothstep(0.32, 0.42, pDist);
        col = mixRgb(col, pupil, pMask * 0.92);
      }

      // Luminous lower-iris crescent bounce light (classic Pixar/anime eye depth!)
      const bounce = smoothstep(0.10, 0.48, dy) * (1 - smoothstep(0.32, 0.62, Math.abs(dx))) * (1 - rim);
      col = mixRgb(col, irisL.map(v => Math.min(255, v * 1.48)), bounce * (glow ? 0.95 : 0.84));

      // Crisp dual anime/chibi specular catchlights!
      const h1 = 1 - smoothstep(0.153, 0.178, Math.hypot(dx + 0.17, dy + 0.237));
      const h2 = 1 - smoothstep(0.068, 0.088, Math.hypot(dx - 0.214, dy - 0.223));
      col = mixRgb(col, [255, 255, 255], Math.min(1, h1 * 0.98 + h2 * 0.82));
    }
    return [col[0], col[1], col[2], 255];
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

module.exports = {
  encodePNG, paintTexture, noise2, fbm, mixRgb, makeEyeTexture, makeCoatTexture,
};
