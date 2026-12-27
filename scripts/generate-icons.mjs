import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "../public");

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const t = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

function writePng(file, width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  fs.writeFileSync(file, png);
}

function drawIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const set = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    rgba[i] = r;
    rgba[i + 1] = g;
    rgba[i + 2] = b;
    rgba[i + 3] = a;
  };
  const fill = (x0, y0, x1, y1, r, g, b, a = 255) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, r, g, b, a);
  };
  const circle = (cx, cy, rad, r, g, b) => {
    const r2 = rad * rad;
    for (let y = -rad; y <= rad; y++) {
      for (let x = -rad; x <= rad; x++) {
        if (x * x + y * y <= r2) set(cx + x, cy + y, r, g, b);
      }
    }
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size - 0.5;
      const ny = y / size - 0.5;
      const d = Math.sqrt(nx * nx + ny * ny);
      const v = 10 + Math.floor(18 * (1 - d));
      set(x, y, v, 8, 16);
    }
  }

  const m = Math.round(size * 0.08);
  fill(m, m, size - m, m + Math.round(size * 0.045), 196, 154, 74);
  fill(m, size - m - Math.round(size * 0.045), size - m, size - m, 196, 154, 74);
  fill(m, m, m + Math.round(size * 0.045), size - m, 196, 154, 74);
  fill(size - m - Math.round(size * 0.045), m, size - m, size - m, 196, 154, 74);

  const cell = size / 9;
  const wall = (c0, r0, c1, r1) => {
    const x0 = Math.round(cell * Math.min(c0, c1) + cell * 0.35);
    const x1 = Math.round(cell * Math.max(c0, c1) + cell * 0.65);
    const y0 = Math.round(cell * Math.min(r0, r1) + cell * 0.35);
    const y1 = Math.round(cell * Math.max(r0, r1) + cell * 0.65);
    fill(x0, y0, x1, y1, 212, 168, 82);
  };
  wall(2, 2, 6, 2);
  wall(6, 2, 6, 4);
  wall(3, 4, 6, 4);
  wall(3, 4, 3, 6);
  wall(3, 6, 7, 6);
  wall(2, 2, 2, 5);
  wall(4, 3, 4, 3.2);

  circle(Math.round(size * 0.5), Math.round(size * 0.5), Math.round(size * 0.07), 255, 210, 90);
  circle(Math.round(size * 0.5), Math.round(size * 0.5), Math.round(size * 0.035), 80, 20, 20);

  return rgba;
}

fs.mkdirSync(outDir, { recursive: true });
for (const size of [180, 192, 512]) {
  const name = size === 180 ? "apple-touch-icon.png" : `icon-${size}.png`;
  writePng(path.join(outDir, name), size, size, drawIcon(size));
}
writePng(path.join(outDir, "favicon.png"), 64, 64, drawIcon(64));
console.log("icons written");
