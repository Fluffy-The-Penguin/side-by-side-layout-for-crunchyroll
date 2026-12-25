// Generates store-assets/small-promo-440x280.png (exact 440x280 opaque 24-bit RGB PNG)
// using only built-in Node.js modules (zero external dependencies).
// Deliberately uses an abstract layout illustration with no third-party trademarks.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..', 'store-assets');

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

function encodeRgbPng(width, height, rgb) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB (no alpha, preferred by Chrome Web Store)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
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

function sdTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const e0x = bx - ax, e0y = by - ay;
  const e1x = cx - bx, e1y = cy - by;
  const e2x = ax - cx, e2y = ay - cy;

  const v0x = px - ax, v0y = py - ay;
  const v1x = px - bx, v1y = py - by;
  const v2x = px - cx, v2y = py - cy;

  const t0 = Math.max(0, Math.min(1, (v0x * e0x + v0y * e0y) / (e0x * e0x + e0y * e0y)));
  const t1 = Math.max(0, Math.min(1, (v1x * e1x + v1y * e1y) / (e1x * e1x + e1y * e1y)));
  const t2 = Math.max(0, Math.min(1, (v2x * e2x + v2y * e2y) / (e2x * e2x + e2y * e2y)));

  const pq0x = v0x - e0x * t0, pq0y = v0y - e0y * t0;
  const pq1x = v1x - e1x * t1, pq1y = v1y - e1y * t1;
  const pq2x = v2x - e2x * t2, pq2y = v2y - e2y * t2;

  const s = Math.sign(e0x * e2y - e0y * e2x);
  const d0 = pq0x * pq0x + pq0y * pq0y;
  const d1 = pq1x * pq1x + pq1y * pq1y;
  const d2 = pq2x * pq2x + pq2y * pq2y;

  const c0 = s * (v0x * e0y - v0y * e0x);
  const c1 = s * (v1x * e1y - v1y * e1x);
  const c2 = s * (v2x * e2y - v2y * e2x);

  const d = Math.min(d0, d1, d2);
  const inside = Math.min(c0, c1, c2) > 0;
  return inside ? -Math.sqrt(d) : Math.sqrt(d);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function blendOver(dst, sr, sg, sb, sa) {
  const a = clamp01(sa);
  dst[0] = lerp(dst[0], sr, a);
  dst[1] = lerp(dst[1], sg, a);
  dst[2] = lerp(dst[2], sb, a);
}

function samplePromo(x, y, W, H) {
  // Rich dark background with warm subtle orange ambient glow top-left & bottom-right
  const gx = x / W;
  const gy = y / H;
  const out = [
    lerp(13, 18, gx * 0.6 + gy * 0.4),
    lerp(14, 19, gx * 0.5 + gy * 0.5),
    lerp(20, 27, gx * 0.4 + gy * 0.6),
  ];

  // Soft radial glow behind the player card
  const dGlow = Math.hypot((x - 165) / 210, (y - 125) / 160);
  const glow = Math.max(0, 1 - dGlow);
  blendOver(out, 244, 117, 33, glow * glow * 0.24);

  // Subtle second glow bottom-right
  const dGlow2 = Math.hypot((x - 360) / 170, (y - 220) / 140);
  const glow2 = Math.max(0, 1 - dGlow2);
  blendOver(out, 255, 143, 63, glow2 * glow2 * 0.12);

  // Outer browser-frame mockup centered nicely inside 440x280
  const frameD = sdRoundedBox(x, y, 220, 140, 182, 108, 16);
  const frameShadowD = sdRoundedBox(x, y - 6, 220, 140, 182, 108, 18);
  blendOver(out, 0, 0, 0, clamp01(0.5 - frameShadowD / 18) * 0.45);

  const frameA = clamp01(0.5 - frameD);
  if (frameA > 0) {
    blendOver(out, 22, 24, 31, frameA);

    // Top bar strip inside frame
    if (y < 54) {
      blendOver(out, 30, 33, 42, frameA);
    }
    // Thin top-bar divider
    if (Math.abs(y - 54) < 0.75) {
      blendOver(out, 52, 57, 72, frameA * 0.8);
    }

    // Minimal orange dot badge in header (left)
    const dotD = sdRoundedBox(x, y, 60, 43, 8, 5, 3);
    blendOver(out, 244, 117, 33, clamp01(0.5 - dotD) * frameA);
    // Subtle header nav pills
    for (const [cx, hw] of [[88, 13], [120, 13], [152, 13]]) {
      const pD = sdRoundedBox(x, y, cx, 43, hw, 2.5, 2);
      blendOver(out, 110, 118, 134, clamp01(0.5 - pD) * frameA * 0.7);
    }

    // Main left video player (16:9 feel, rounded corners)
    const playerD = sdRoundedBox(x, y, 174, 128, 118, 66, 10);
    const playerA = clamp01(0.5 - playerD) * frameA;
    if (playerA > 0) {
      const pGrad = clamp01((y - 62) / 132);
      blendOver(
        out,
        lerp(28, 10, pGrad),
        lerp(31, 11, pGrad),
        lerp(41, 16, pGrad),
        playerA,
      );

      // Warm play button circle + crisp white triangle inside player
      const btnD = Math.hypot(x - 174, y - 122) - 20;
      blendOver(out, 244, 117, 33, clamp01(0.5 - btnD) * playerA);
      const triD = sdTriangle(x, y, 169, 113, 169, 131, 184, 122) - 1;
      blendOver(out, 255, 255, 255, clamp01(0.5 - triD) * playerA);

      // Scrubber bar at bottom of player
      const trackD = sdRoundedBox(x, y, 174, 182, 102, 2.2, 2);
      blendOver(out, 85, 92, 110, clamp01(0.5 - trackD) * playerA * 0.75);
      const progD = sdRoundedBox(x, y, 116, 182, 44, 2.2, 2);
      blendOver(out, 244, 117, 33, clamp01(0.5 - progD) * playerA);
      const knobD = Math.hypot(x - 160, y - 182) - 4.5;
      blendOver(out, 255, 160, 86, clamp01(0.5 - knobD) * playerA);

      // Crisp inner highlight border on player
      const pRing = clamp01(0.5 - Math.abs(playerD) / 1.1);
      blendOver(out, 255, 255, 255, pRing * playerA * 0.14);
    }

    // Left bottom episode info bars
    const seriesPill = sdRoundedBox(x, y, 86, 211, 30, 3.8, 2);
    blendOver(out, 244, 117, 33, clamp01(0.5 - seriesPill) * frameA * 0.95);
    const titleBar = sdRoundedBox(x, y, 146, 224, 90, 5.2, 3);
    blendOver(out, 236, 239, 244, clamp01(0.5 - titleBar) * frameA * 0.92);
    const metaBar = sdRoundedBox(x, y, 118, 237, 62, 3.2, 2);
    blendOver(out, 148, 156, 172, clamp01(0.5 - metaBar) * frameA * 0.75);

    // Right rail cards (Next / Previous Episode)
    const railX = 346;
    const cardYs = [90, 142, 194];
    for (let i = 0; i < cardYs.length; i++) {
      const cy = cardYs[i];
      const cardD = sdRoundedBox(x, y, railX, cy, 42, 20, 6);
      const cardA = clamp01(0.5 - cardD) * frameA;
      if (cardA > 0) {
        blendOver(out, 35, 39, 50, cardA);
        // Thumbnail box on left of card
        const thumbD = sdRoundedBox(x, y, railX - 22, cy, 15, 11, 3.5);
        const tCol = i === 0 ? [244, 117, 33] : [76, 84, 102];
        blendOver(out, tCol[0], tCol[1], tCol[2], clamp01(0.5 - thumbD) * cardA * (i === 0 ? 0.85 : 0.65));
        // Title lines on right of card
        const l1 = sdRoundedBox(x, y, railX + 16, cy - 4, 18, 2.8, 1.5);
        const l2 = sdRoundedBox(x, y, railX + 11, cy + 4.5, 13, 2.3, 1.5);
        blendOver(out, 224, 229, 238, clamp01(0.5 - l1) * cardA * 0.85);
        blendOver(out, 138, 146, 162, clamp01(0.5 - l2) * cardA * 0.65);

        const cBorder = clamp01(0.5 - Math.abs(cardD) / 1.0);
        blendOver(out, 255, 255, 255, cBorder * cardA * (i === 0 ? 0.16 : 0.08));
      }
    }

    // Crisp outer frame border
    const ring = clamp01(0.5 - Math.abs(frameD) / 1.15);
    blendOver(out, 255, 255, 255, ring * 0.16);
  }

  return out;
}

const W = 440;
const H = 280;
const rgb = Buffer.alloc(W * H * 3);
const ss = 2;

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let sy = 0; sy < ss; sy++) {
      for (let sx = 0; sx < ss; sx++) {
        const c = samplePromo(x + (sx + 0.5) / ss, y + (sy + 0.5) / ss, W, H);
        r += c[0];
        g += c[1];
        b += c[2];
      }
    }
    const n = ss * ss;
    const idx = (y * W + x) * 3;
    rgb[idx] = Math.round(clamp01((r / n) / 255) * 255);
    rgb[idx + 1] = Math.round(clamp01((g / n) / 255) * 255);
    rgb[idx + 2] = Math.round(clamp01((b / n) / 255) * 255);
  }
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const outFile = path.join(OUT_DIR, 'small-promo-440x280.png');
fs.writeFileSync(outFile, encodeRgbPng(W, H, rgb));
console.log(`Generated ${outFile} (${W}x${H})`);
