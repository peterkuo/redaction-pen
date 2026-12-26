// Original minimal redaction document icon for Redact Pen (no emoji, pure geometry).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function insideRoundRect(px, py, x, y, w, h, r) {
  const cx = Math.max(x + r, Math.min(px, x + w - r));
  const cy = Math.max(y + r, Math.min(py, y + h - r));
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

function blend(bg, fg, alpha) {
  const inv = 1 - alpha;
  return [
    Math.round(bg[0] * inv + fg[0] * alpha),
    Math.round(bg[1] * inv + fg[1] * alpha),
    Math.round(bg[2] * inv + fg[2] * alpha)
  ];
}

function sample(u, v) {
  // Base calm forest ink background
  let color = [0x2f, 0x52, 0x42];

  // Paper screenshot card in center
  if (insideRoundRect(u, v, 0.20, 0.16, 0.60, 0.68, 0.08)) {
    color = [0xf7, 0xf5, 0xef];
    // Top subtle card window header line
    if (v >= 0.24 && v <= 0.265 && u >= 0.28 && u <= 0.50) {
      color = [0xbd, 0xbd, 0xb2];
    }
    // Small window dots
    for (const dx of [0.64, 0.69, 0.74]) {
      const dist = Math.hypot(u - dx, v - 0.252);
      if (dist <= 0.017) color = [0xbf, 0xbf, 0xb4];
    }
    // First text line (visible context)
    if (insideRoundRect(u, v, 0.27, 0.33, 0.34, 0.045, 0.018)) {
      color = [0x9c, 0xa2, 0x99];
    }
    // Solid blackout redaction bar (primary visual mark)
    if (insideRoundRect(u, v, 0.255, 0.43, 0.49, 0.115, 0.02)) {
      color = [0x14, 0x17, 0x15];
    }
    // True mosaic block row (secondary mark)
    if (u >= 0.26 && u < 0.74 && v >= 0.60 && v < 0.72) {
      const col = Math.floor((u - 0.26) / 0.08);
      const row = Math.floor((v - 0.60) / 0.06);
      const palette = [
        [0x5c, 0x6f, 0x65],
        [0x3a, 0x4b, 0x43],
        [0x88, 0x96, 0x8d],
        [0x48, 0x59, 0x50],
        [0xa3, 0xac, 0xa5],
        [0x28, 0x34, 0x2e]
      ];
      const idx = (col * 3 + row * 2 + (row % 2)) % palette.length;
      color = palette[idx];
    }
    // Faint divider line
    if (v >= 0.76 && v <= 0.78 && u >= 0.27 && u <= 0.56) {
      color = [0xc9, 0xc8, 0xbe];
    }
  }

  // Subtle corner accent dot (sharp redaction marker nib cue)
  const nibDist = Math.hypot(u - 0.78, v - 0.76);
  if (nibDist <= 0.095) {
    color = blend(color, [0x18, 0x1c, 0x19], 1);
    if (nibDist <= 0.042) {
      color = [0xf7, 0xf5, 0xef];
    }
  }
  return color;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  // 2x2 supersampling for crisp anti-aliased edges
  const offsets = [0.25, 0.75];
  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1);
    data[rowStart] = 0;
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0;
      for (const oy of offsets) {
        for (const ox of offsets) {
          const [sr, sg, sb] = sample((x + ox) / n, (y + oy) / n);
          r += sr; g += sg; b += sb;
        }
      }
      const p = rowStart + 1 + x * 3;
      data[p] = Math.round(r / 4);
      data[p + 1] = Math.round(g / 4);
      data[p + 2] = Math.round(b / 4);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(`icons/app-${n}.png`, png);
}
