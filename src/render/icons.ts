import { treasureGlyph, TREASURES } from "../game/treasures";

function stroke(ctx: CanvasRenderingContext2D) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#f0d48a";
  ctx.fillStyle = "#f0d48a";
  ctx.lineWidth = 5;
}

type Painter = (ctx: CanvasRenderingContext2D, s: number) => void;

const PAINT: Record<string, Painter> = {
  dragon: (c, s) => {
    c.beginPath();
    c.moveTo(s * 0.2, s * 0.7);
    c.quadraticCurveTo(s * 0.1, s * 0.4, s * 0.4, s * 0.35);
    c.quadraticCurveTo(s * 0.55, s * 0.1, s * 0.72, s * 0.32);
    c.lineTo(s * 0.88, s * 0.22);
    c.lineTo(s * 0.78, s * 0.4);
    c.quadraticCurveTo(s * 0.9, s * 0.55, s * 0.7, s * 0.72);
    c.closePath();
    c.fill();
  },
  ghost: (c, s) => {
    c.beginPath();
    c.arc(s * 0.5, s * 0.38, s * 0.22, Math.PI, 0);
    c.lineTo(s * 0.72, s * 0.78);
    c.lineTo(s * 0.6, s * 0.68);
    c.lineTo(s * 0.5, s * 0.8);
    c.lineTo(s * 0.4, s * 0.68);
    c.lineTo(s * 0.28, s * 0.78);
    c.closePath();
    c.fill();
    c.fillStyle = "#1a1014";
    c.beginPath();
    c.arc(s * 0.42, s * 0.4, 4, 0, 7);
    c.arc(s * 0.58, s * 0.4, 4, 0, 7);
    c.fill();
  },
  genie: (c, s) => {
    c.beginPath();
    c.ellipse(s * 0.5, s * 0.32, s * 0.14, s * 0.16, 0, 0, 7);
    c.moveTo(s * 0.38, s * 0.46);
    c.quadraticCurveTo(s * 0.7, s * 0.5, s * 0.42, s * 0.8);
    c.stroke();
    c.beginPath();
    c.arc(s * 0.5, s * 0.86, s * 0.16, Math.PI, 0);
    c.stroke();
  },
  bat: (c, s) => {
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.55);
    c.quadraticCurveTo(s * 0.32, s * 0.2, s * 0.12, s * 0.48);
    c.quadraticCurveTo(s * 0.28, s * 0.42, s * 0.5, s * 0.62);
    c.quadraticCurveTo(s * 0.72, s * 0.42, s * 0.88, s * 0.48);
    c.quadraticCurveTo(s * 0.68, s * 0.2, s * 0.5, s * 0.55);
    c.fill();
  },
  scarab: (c, s) => {
    c.beginPath();
    c.ellipse(s * 0.5, s * 0.5, s * 0.16, s * 0.24, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(s * 0.34, s * 0.32);
    c.lineTo(s * 0.18, s * 0.22);
    c.moveTo(s * 0.66, s * 0.32);
    c.lineTo(s * 0.82, s * 0.22);
    c.moveTo(s * 0.32, s * 0.7);
    c.lineTo(s * 0.16, s * 0.82);
    c.moveTo(s * 0.68, s * 0.7);
    c.lineTo(s * 0.84, s * 0.82);
    c.stroke();
  },
  rat: (c, s) => {
    c.beginPath();
    c.ellipse(s * 0.46, s * 0.55, s * 0.22, s * 0.14, 0.2, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(s * 0.66, s * 0.55);
    c.quadraticCurveTo(s * 0.9, s * 0.3, s * 0.84, s * 0.72);
    c.stroke();
    c.beginPath();
    c.moveTo(s * 0.32, s * 0.42);
    c.lineTo(s * 0.22, s * 0.28);
    c.stroke();
  },
  moth: (c, s) => {
    c.beginPath();
    c.ellipse(s * 0.34, s * 0.5, s * 0.18, s * 0.28, -0.4, 0, 7);
    c.ellipse(s * 0.66, s * 0.5, s * 0.18, s * 0.28, 0.4, 0, 7);
    c.fill();
    c.fillStyle = "#1a1014";
    c.fillRect(s * 0.47, s * 0.3, 6, s * 0.42);
  },
  owl: (c, s) => {
    c.beginPath();
    c.arc(s * 0.5, s * 0.52, s * 0.24, 0, 7);
    c.fill();
    c.fillStyle = "#1a1014";
    c.beginPath();
    c.arc(s * 0.4, s * 0.48, 7, 0, 7);
    c.arc(s * 0.6, s * 0.48, 7, 0, 7);
    c.fill();
    c.fillStyle = "#f0d48a";
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.54);
    c.lineTo(s * 0.44, s * 0.64);
    c.lineTo(s * 0.56, s * 0.64);
    c.fill();
  },
  lizard: (c, s) => {
    c.beginPath();
    c.moveTo(s * 0.2, s * 0.62);
    c.quadraticCurveTo(s * 0.5, s * 0.2, s * 0.8, s * 0.5);
    c.quadraticCurveTo(s * 0.55, s * 0.42, s * 0.5, s * 0.7);
    c.quadraticCurveTo(s * 0.35, s * 0.55, s * 0.2, s * 0.62);
    c.fill();
  },
  beetle: (c, s) => {
    c.beginPath();
    c.ellipse(s * 0.5, s * 0.52, s * 0.2, s * 0.26, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.3);
    c.lineTo(s * 0.5, s * 0.76);
    c.stroke();
  },
  serpent: (c, s) => {
    c.beginPath();
    c.moveTo(s * 0.2, s * 0.7);
    c.bezierCurveTo(s * 0.2, s * 0.3, s * 0.8, s * 0.8, s * 0.78, s * 0.32);
    c.stroke();
    c.beginPath();
    c.arc(s * 0.78, s * 0.3, 6, 0, 7);
    c.fill();
  },
  crown: (c, s) => {
    c.beginPath();
    c.moveTo(s * 0.22, s * 0.7);
    c.lineTo(s * 0.22, s * 0.42);
    c.lineTo(s * 0.36, s * 0.58);
    c.lineTo(s * 0.5, s * 0.28);
    c.lineTo(s * 0.64, s * 0.58);
    c.lineTo(s * 0.78, s * 0.42);
    c.lineTo(s * 0.78, s * 0.7);
    c.closePath();
    c.fill();
  },
  gem: (c, s) => {
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.18);
    c.lineTo(s * 0.78, s * 0.42);
    c.lineTo(s * 0.5, s * 0.84);
    c.lineTo(s * 0.22, s * 0.42);
    c.closePath();
    c.fill();
  },
  ring: (c, s) => {
    c.beginPath();
    c.arc(s * 0.5, s * 0.54, s * 0.22, 0, 7);
    c.stroke();
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.28);
    c.lineTo(s * 0.42, s * 0.16);
    c.lineTo(s * 0.58, s * 0.16);
    c.closePath();
    c.fill();
  },
  sword: (c, s) => {
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.14);
    c.lineTo(s * 0.58, s * 0.62);
    c.lineTo(s * 0.42, s * 0.62);
    c.closePath();
    c.fill();
    c.fillRect(s * 0.32, s * 0.62, s * 0.36, 8);
    c.fillRect(s * 0.46, s * 0.7, 8, 16);
  },
  goblet: (c, s) => {
    c.beginPath();
    c.moveTo(s * 0.3, s * 0.28);
    c.lineTo(s * 0.7, s * 0.28);
    c.quadraticCurveTo(s * 0.72, s * 0.55, s * 0.5, s * 0.58);
    c.quadraticCurveTo(s * 0.28, s * 0.55, s * 0.3, s * 0.28);
    c.fill();
    c.fillRect(s * 0.47, s * 0.58, 8, 16);
    c.fillRect(s * 0.36, s * 0.74, s * 0.28, 8);
  },
  keys: (c, s) => {
    c.beginPath();
    c.arc(s * 0.38, s * 0.36, 10, 0, 7);
    c.moveTo(s * 0.38, s * 0.46);
    c.lineTo(s * 0.38, s * 0.78);
    c.moveTo(s * 0.38, s * 0.66);
    c.lineTo(s * 0.5, s * 0.66);
    c.stroke();
    c.beginPath();
    c.arc(s * 0.62, s * 0.4, 8, 0, 7);
    c.moveTo(s * 0.62, s * 0.48);
    c.lineTo(s * 0.62, s * 0.74);
    c.stroke();
  },
  chest: (c, s) => {
    c.fillRect(s * 0.24, s * 0.42, s * 0.52, s * 0.32);
    c.beginPath();
    c.ellipse(s * 0.5, s * 0.42, s * 0.26, s * 0.14, 0, Math.PI, 0);
    c.fill();
    c.fillStyle = "#1a1014";
    c.fillRect(s * 0.46, s * 0.52, 10, 12);
  },
  map: (c, s) => {
    c.beginPath();
    c.moveTo(s * 0.26, s * 0.28);
    c.lineTo(s * 0.74, s * 0.22);
    c.lineTo(s * 0.78, s * 0.76);
    c.lineTo(s * 0.24, s * 0.78);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.moveTo(s * 0.36, s * 0.5);
    c.quadraticCurveTo(s * 0.5, s * 0.34, s * 0.66, s * 0.58);
    c.stroke();
  },
  book: (c, s) => {
    c.fillRect(s * 0.26, s * 0.28, s * 0.48, s * 0.5);
    c.fillStyle = "#1a1014";
    c.fillRect(s * 0.48, s * 0.28, 4, s * 0.5);
    c.fillStyle = "#f0d48a";
    c.fillRect(s * 0.32, s * 0.4, s * 0.12, 4);
  },
  lantern: (c, s) => {
    c.strokeRect(s * 0.36, s * 0.34, s * 0.28, s * 0.34);
    c.fillRect(s * 0.32, s * 0.28, s * 0.36, 8);
    c.fillRect(s * 0.44, s * 0.18, 10, 12);
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.42);
    c.lineTo(s * 0.5, s * 0.6);
    c.stroke();
  },
  helm: (c, s) => {
    c.beginPath();
    c.arc(s * 0.5, s * 0.5, s * 0.24, Math.PI, 0);
    c.lineTo(s * 0.74, s * 0.68);
    c.lineTo(s * 0.26, s * 0.68);
    c.closePath();
    c.fill();
    c.fillStyle = "#1a1014";
    c.fillRect(s * 0.3, s * 0.5, s * 0.4, 8);
  },
  amulet: (c, s) => {
    c.beginPath();
    c.arc(s * 0.5, s * 0.58, s * 0.18, 0, 7);
    c.stroke();
    c.beginPath();
    c.moveTo(s * 0.38, s * 0.44);
    c.quadraticCurveTo(s * 0.5, s * 0.16, s * 0.62, s * 0.44);
    c.stroke();
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.46);
    c.lineTo(s * 0.5, s * 0.7);
    c.stroke();
  },
  potion: (c, s) => {
    c.fillRect(s * 0.44, s * 0.18, 12, 16);
    c.beginPath();
    c.moveTo(s * 0.4, s * 0.34);
    c.lineTo(s * 0.32, s * 0.78);
    c.lineTo(s * 0.68, s * 0.78);
    c.lineTo(s * 0.6, s * 0.34);
    c.closePath();
    c.fill();
  },
};

const cache = new Map<number, HTMLCanvasElement>();

export function treasureCanvas(id: number, size = 128): HTMLCanvasElement {
  const hit = cache.get(id);
  if (hit && hit.width === size) return hit;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  g.addColorStop(0, "#3a2414");
  g.addColorStop(1, "#12080c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#c49a4a";
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, size - 12, size - 12);
  stroke(ctx);
  const glyph = treasureGlyph(id);
  (PAINT[glyph] ?? PAINT.gem)(ctx, size);
  cache.set(id, c);
  return c;
}

export function drawTreasureIcon(ctx: CanvasRenderingContext2D, id: number, w: number, h: number): void {
  ctx.drawImage(treasureCanvas(id, 128), 0, 0, w, h);
}

export function treasureLabel(id: number): string {
  return TREASURES[id]?.name ?? "Relic";
}
