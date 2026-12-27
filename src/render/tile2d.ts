import type { Tile } from "../game/types";
import { openings } from "../game/tiles";
import { treasureCanvas } from "./icons";

export function drawTile2D(ctx: CanvasRenderingContext2D, tile: Tile, size: number): void {
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#241810";
  ctx.fillRect(0, 0, size, size);

  const m = size * 0.07;
  const inner = size - m * 2;
  ctx.fillStyle = "#5a4a3c";
  ctx.fillRect(m, m, inner, inner);

  const o = openings(tile);
  const path = size * 0.28;
  const cx = size / 2;
  const cy = size / 2;
  ctx.fillStyle = "#e0b85a";
  ctx.fillRect(cx - path / 2, cy - path / 2, path, path);
  if (o.N) ctx.fillRect(cx - path / 2, m, path, cy - m);
  if (o.S) ctx.fillRect(cx - path / 2, cy, path, size - m - cy);
  if (o.W) ctx.fillRect(m, cy - path / 2, cx - m, path);
  if (o.E) ctx.fillRect(cx, cy - path / 2, size - m - cx, path);

  ctx.strokeStyle = "#c49a4a";
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  if (tile.treasure !== null) {
    const icon = treasureCanvas(tile.treasure, 128);
    const s = size * 0.4;
    ctx.drawImage(icon, (size - s) / 2, (size - s) / 2, s, s);
  }
}
