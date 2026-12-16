// Generates the app & tray icons (no dependencies): a gradient rounded square with a check mark.
// Usage: node scripts/make-icons.mjs  → assets/icon.png (512), assets/tray.png (16), assets/tray@2x.png (32)
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const STOPS = [
  [0, [0x8b, 0x7c, 0xf6]],
  [0.55, [0xc0, 0x84, 0xfc]],
  [1, [0xe2, 0xa8, 0x66]],
];

function gradient(t) {
  for (let i = 1; i < STOPS.length; i += 1) {
    const [p1, c1] = STOPS[i];
    const [p0, c0] = STOPS[i - 1];
    if (t <= p1) {
      const k = (t - p0) / (p1 - p0);
      return c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
    }
  }
  return STOPS[STOPS.length - 1][1];
}

function distToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function insideRoundedRect(x, y, radius) {
  // unit square [0,1]
  const cx = Math.min(Math.max(x, radius), 1 - radius);
  const cy = Math.min(Math.max(y, radius), 1 - radius);
  return Math.hypot(x - cx, y - cy) <= radius;
}

function render(size, { stroke = 0.1, radius = 0.24, pad = 0 } = {}) {
  const SS = 4; // supersampling per axis
  const check = [
    [0.27, 0.53],
    [0.43, 0.68],
    [0.74, 0.35],
  ];
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let cover = 0;
      let white = 0;
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          // map to unit square with padding
          const u = ((x + (sx + 0.5) / SS) / size - pad) / (1 - 2 * pad);
          const v = ((y + (sy + 0.5) / SS) / size - pad) / (1 - 2 * pad);
          if (u < 0 || v < 0 || u > 1 || v > 1 || !insideRoundedRect(u, v, radius)) continue;
          cover += 1;
          const d = Math.min(distToSegment(u, v, check[0], check[1]), distToSegment(u, v, check[1], check[2]));
          if (d <= stroke / 2) white += 1;
        }
      }
      const total = SS * SS;
      const i = (y * size + x) * 4;
      if (!cover) continue;
      const [r, g, b] = gradient((x + y) / (2 * size));
      const w = white / cover;
      px[i] = Math.round(r + (255 - r) * w);
      px[i + 1] = Math.round(g + (255 - g) * w);
      px[i + 2] = Math.round(b + (255 - b) * w);
      px[i + 3] = Math.round((cover / total) * 255);
    }
  }
  return encodePng(size, size, px);
}

/* ---- minimal PNG encoder (RGBA, 8-bit) ---- */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const rows = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y += 1) {
    rows[y * (w * 4 + 1)] = 0; // filter: none
    rgba.copy(rows, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('assets', { recursive: true });
writeFileSync('assets/icon.png', render(512, { pad: 0.06 }));
writeFileSync('assets/tray.png', render(16, { stroke: 0.16, radius: 0.28 }));
writeFileSync('assets/tray@2x.png', render(32, { stroke: 0.14, radius: 0.26 }));
console.log('Wrote assets/icon.png, assets/tray.png, assets/tray@2x.png');
