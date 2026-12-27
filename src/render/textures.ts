import * as THREE from "three";
import { fbm, hash2 } from "./noise";

export interface MaterialKit {
  floor: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  table: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  rune: THREE.MeshStandardMaterial;
}

function canvas(size: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return c;
}

function tex(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function heightToNormal(height: Float32Array, size: number, strength = 4): HTMLCanvasElement {
  const c = canvas(size);
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = Math.floor(((-dx / len) * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.floor(((-dy / len) * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.floor((1 / len) * 0.5 * 255 + 128);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function flagstones(size: number) {
  const albedo = canvas(size);
  const a = albedo.getContext("2d")!;
  const height = new Float32Array(size * size);
  const rough = canvas(size);
  const rctx = rough.getContext("2d")!;
  const rimg = rctx.createImageData(size, size);

  const cols = 8;
  const cell = size / cols;

  a.fillStyle = "#3a3028";
  a.fillRect(0, 0, size, size);

  for (let gy = 0; gy < cols; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const jitter = (hash2(gx, gy) - 0.5) * cell * 0.12;
      const x0 = gx * cell + jitter;
      const y0 = gy * cell + (hash2(gy, gx) - 0.5) * cell * 0.1;
      const w = cell - 3 + hash2(gx + 3, gy) * 4;
      const h = cell - 3 + hash2(gx, gy + 5) * 4;
      const shade = 78 + hash2(gx * 2, gy * 3) * 42;
      const moss = hash2(gx + 9, gy + 2) > 0.72;
      a.fillStyle = moss
        ? `rgb(${40 + shade * 0.35},${62 + shade * 0.45},${32 + shade * 0.22})`
        : `rgb(${shade + 18},${shade + 4},${shade - 8})`;
      a.beginPath();
      a.rect(x0, y0, w, h);
      a.fill();
      a.strokeStyle = `rgba(8,6,4,0.7)`;
      a.lineWidth = 2;
      a.stroke();
      if (hash2(gx, gy + 11) > 0.8) {
        a.strokeStyle = "rgba(180,140,60,0.28)";
        a.lineWidth = 1;
        a.beginPath();
        a.moveTo(x0 + 8, y0 + h * 0.4);
        a.lineTo(x0 + w - 8, y0 + h * 0.55);
        a.stroke();
      }
    }
  }

  const img = a.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x / 70, y / 70, 4);
      const i = (y * size + x) * 4;
      img.data[i] = Math.min(255, img.data[i] * (0.82 + n * 0.35));
      img.data[i + 1] = Math.min(255, img.data[i + 1] * (0.82 + n * 0.3));
      img.data[i + 2] = Math.min(255, img.data[i + 2] * (0.75 + n * 0.25));
      const grout = img.data[i] < 30 ? 0.15 : 0.55 + n * 0.3;
      height[y * size + x] = (img.data[i] / 255) * 0.7 + n * 0.3;
      const rv = Math.floor((0.55 + grout * 0.4) * 255);
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = rv;
      rimg.data[i + 3] = 255;
    }
  }
  a.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return { albedo, normal: heightToNormal(height, size, 6), rough };
}

function masonry(size: number) {
  const albedo = canvas(size);
  const a = albedo.getContext("2d")!;
  const height = new Float32Array(size * size);
  a.fillStyle = "#4a3c32";
  a.fillRect(0, 0, size, size);
  const rows = 6;
  const rowH = size / rows;
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : size / 8;
    for (let col = -1; col < 5; col++) {
      const x = col * (size / 4) + offset;
      const y = row * rowH;
      const shade = 92 + hash2(row, col + 4) * 28;
      a.fillStyle = `rgb(${shade + 10},${shade + 2},${shade - 8})`;
      a.fillRect(x + 2, y + 2, size / 4 - 4, rowH - 4);
      a.strokeStyle = "rgba(10,8,6,0.85)";
      a.strokeRect(x + 2, y + 2, size / 4 - 4, rowH - 4);
      if (hash2(row + 2, col + 8) > 0.65) {
        a.fillStyle = "rgba(40,70,30,0.25)";
        a.fillRect(x + 8, y + rowH * 0.4, 18, 10);
      }
      if (hash2(row, col + 20) > 0.82) {
        a.strokeStyle = "rgba(210,170,80,0.45)";
        a.lineWidth = 2;
        a.beginPath();
        a.arc(x + size / 8, y + rowH / 2, 7, 0, Math.PI * 2);
        a.stroke();
      }
    }
  }
  const img = a.getImageData(0, 0, size, size);
  const rough = canvas(size);
  const rctx = rough.getContext("2d")!;
  const rimg = rctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x / 40, y / 40, 3);
      const i = (y * size + x) * 4;
      img.data[i] = Math.min(255, img.data[i] * (0.85 + n * 0.3));
      height[y * size + x] = img.data[i] / 255;
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = 90 + Math.floor(n * 80);
      rimg.data[i + 3] = 255;
    }
  }
  a.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return { albedo, normal: heightToNormal(height, size, 5), rough };
}

function tabletop(size: number) {
  const c = canvas(size);
  const ctx = c.getContext("2d")!;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size - 0.5) * 2;
      const ny = (y / size - 0.5) * 2;
      const ring = Math.abs(Math.sin(Math.hypot(nx, ny) * 9 + fbm(x / 80, y / 80) * 2));
      const wood = fbm(x / 18, y / 90, 4);
      const r = 42 + wood * 48 + ring * 14;
      const g = 22 + wood * 28;
      const b = 14 + wood * 16;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 1, 1);
      height[y * size + x] = wood * 0.6 + ring * 0.2;
    }
  }
  const n = heightToNormal(height, size, 3);
  return { albedo: c, normal: n };
}

function runeSheet(size: number) {
  const c = canvas(size);
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(232, 196, 96, 0.92)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  const glyphs = 8;
  const cell = size / glyphs;
  for (let i = 0; i < glyphs; i++) {
    for (let j = 0; j < glyphs; j++) {
      const cx = i * cell + cell / 2;
      const cy = j * cell + cell / 2;
      ctx.beginPath();
      const k = hash2(i, j);
      if (k < 0.25) {
        ctx.arc(cx, cy, cell * 0.22, 0, Math.PI * 1.6);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + cell * 0.18, cy - cell * 0.1);
      } else if (k < 0.5) {
        ctx.moveTo(cx - 8, cy + 8);
        ctx.lineTo(cx, cy - 10);
        ctx.lineTo(cx + 8, cy + 8);
        ctx.moveTo(cx - 4, cy + 2);
        ctx.lineTo(cx + 4, cy + 2);
      } else if (k < 0.75) {
        ctx.rect(cx - 8, cy - 8, 16, 16);
        ctx.moveTo(cx, cy - 8);
        ctx.lineTo(cx, cy + 8);
      } else {
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx, cy + 10);
        ctx.moveTo(cx - 10, cy);
        ctx.lineTo(cx + 10, cy);
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
  }
  return c;
}

export function createMaterials(): MaterialKit {
  const fl = flagstones(512);
  const wa = masonry(512);
  const tb = tabletop(512);
  const runes = runeSheet(512);

  const floorMap = tex(fl.albedo);
  floorMap.repeat.set(1, 1);
  const wallMap = tex(wa.albedo);
  wallMap.repeat.set(1.4, 0.7);

  return {
    floor: new THREE.MeshStandardMaterial({
      map: floorMap,
      normalMap: tex(fl.normal, false),
      roughnessMap: tex(fl.rough, false),
      roughness: 0.88,
      metalness: 0.04,
      color: 0xf0ddd0,
      emissive: 0x1a120c,
      emissiveIntensity: 0.15,
    }),
    wall: new THREE.MeshStandardMaterial({
      map: wallMap,
      normalMap: tex(wa.normal, false),
      roughnessMap: tex(wa.rough, false),
      roughness: 0.82,
      metalness: 0.06,
      color: 0xe8dcc8,
    }),
    table: new THREE.MeshStandardMaterial({
      map: tex(tb.albedo),
      normalMap: tex(tb.normal, false),
      roughness: 0.7,
      metalness: 0.18,
      color: 0xc4a078,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xc49a4a,
      metalness: 0.85,
      roughness: 0.35,
      emissive: 0x3a2208,
      emissiveIntensity: 0.15,
    }),
    rune: new THREE.MeshStandardMaterial({
      map: tex(runes),
      transparent: true,
      depthWrite: false,
      emissive: 0xe8c45a,
      emissiveIntensity: 0.6,
      roughness: 0.4,
      metalness: 0.2,
    }),
  };
}
