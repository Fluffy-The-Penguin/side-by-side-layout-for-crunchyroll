// Generates crisp anti-aliased RGBA PNG icons for Crunchyroll YouTube Layout
// using only built-in Node.js modules (zero external dependencies).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..', 'icons');

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const dx = Math.abs(px - cx) - hx + r;
  const dy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function blendOver(dst, sr, sg, sb, sa) {
  const outA = sa + dst[3] * (1 - sa);
  if (outA <= 0) {
    dst[0] = dst[1] = dst[2] = dst[3] = 0;
    return;
  }
  dst[0] = (sr * sa + dst[0] * dst[3] * (1 - sa)) / outA;
  dst[1] = (sg * sa + dst[1] * dst[3] * (1 - sa)) / outA;
  dst[2] = (sb * sa + dst[2] * dst[3] * (1 - sa)) / outA;
  dst[3] = outA;
}

function sampleIcon(u, v, size) {
  const aa = 1 / size;
  const out = [0, 0, 0, 0];

  // Outer rounded square tile matching Crunchyroll orange gradient
  const tileDist = sdRoundedBox(u, v, 0.5, 0.5, 0.46, 0.46, 0.22);
  const tileAlpha = clamp01(0.5 - tileDist / aa);
  if (tileAlpha > 0) {
    const grad = clamp01(0.55 * v + 0.45 * u);
    const r = lerp(255, 230, grad);
    const g = lerp(143, 90, grad);
    const b = lerp(51, 16, grad);
    blendOver(out, r, g, b, tileAlpha);

    const insetDist = sdRoundedBox(u, v, 0.5, 0.5, 0.43, 0.43, 0.19);
    const ringAlpha = clamp01(0.5 - Math.abs(insetDist) / (aa * 1.4)) * 0.16;
    if (ringAlpha > 0 && v < 0.65) {
      blendOver(out, 255, 240, 224, ringAlpha * tileAlpha);
    }
  }

  // YouTube-style watch layout glyph:
  // Left top: player box; Left bottom: info bar; Right: full-height sidebar card stack
  const radius = 0.045;
  const playerD = sdRoundedBox(u, v, 0.395, 0.405, 0.205, 0.155, radius);
  const infoD = sdRoundedBox(u, v, 0.395, 0.675, 0.205, 0.06, 0.032);
  const sideTopD = sdRoundedBox(u, v, 0.725, 0.38, 0.085, 0.13, 0.035);
  const sideBotD = sdRoundedBox(u, v, 0.725, 0.64, 0.085, 0.095, 0.035);

  const shadowOffset = 0.022;
  const shadowD = Math.min(
    sdRoundedBox(u, v - shadowOffset, 0.395, 0.405, 0.205, 0.155, radius),
    sdRoundedBox(u, v - shadowOffset, 0.395, 0.675, 0.205, 0.06, 0.032),
    sdRoundedBox(u, v - shadowOffset, 0.725, 0.38, 0.085, 0.13, 0.035),
    sdRoundedBox(u, v - shadowOffset, 0.725, 0.64, 0.085, 0.095, 0.035),
  );
  const shadowAlpha = clamp01(0.5 - shadowD / (aa * 2.1)) * 0.22 * tileAlpha;
  if (shadowAlpha > 0) {
    blendOver(out, 90, 28, 0, shadowAlpha);
  }

  // Solid crisp white player + info + sidebar shapes
  const solidAlpha = clamp01(0.5 - Math.min(playerD, infoD) / aa) * tileAlpha;
  if (solidAlpha > 0) {
    blendOver(out, 255, 255, 255, solidAlpha);
  }

  const sideAlpha = clamp01(0.5 - Math.min(sideTopD, sideBotD) / aa) * 0.88 * tileAlpha;
  if (sideAlpha > 0) {
    blendOver(out, 255, 255, 255, sideAlpha);
  }

  return out;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = size <= 24 ? 4 : 3;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const c = sampleIcon(u, v, size);
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      const n = ss * ss;
      const outA = a / n;
      const idx = (y * size + x) * 4;
      if (outA > 0) {
        rgba[idx] = Math.round(clamp01((r / n) / outA / 255) * 255);
        rgba[idx + 1] = Math.round(clamp01((g / n) / outA / 255) * 255);
        rgba[idx + 2] = Math.round(clamp01((b / n) / outA / 255) * 255);
        rgba[idx + 3] = Math.round(clamp01(outA) * 255);
      }
    }
  }
  return encodePng(size, size, rgba);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of [16, 48, 96, 128]) {
  const filePath = path.join(OUT_DIR, `icon-${size}.png`);
  fs.writeFileSync(filePath, renderIcon(size));
  console.log(`Generated ${filePath}`);
}
