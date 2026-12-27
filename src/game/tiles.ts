import { DIR, type Shape, type Tile } from "./types";

/** Default openings at rotation 0 (90° clockwise steps). */
export const SHAPE_MASK: Record<Shape, number> = {
  L: DIR.E | DIR.S,
  T: DIR.E | DIR.S | DIR.W,
  I: DIR.N | DIR.S,
};

export function rotateMask(mask: number, steps: number): number {
  let s = ((steps % 4) + 4) % 4;
  let m = mask;
  while (s--) {
    const n = m & DIR.N ? 1 : 0;
    const e = m & DIR.E ? 1 : 0;
    const sBit = m & DIR.S ? 1 : 0;
    const w = m & DIR.W ? 1 : 0;
    m = (w ? DIR.N : 0) | (n ? DIR.E : 0) | (e ? DIR.S : 0) | (sBit ? DIR.W : 0);
  }
  return m;
}

export function tileMask(tile: Pick<Tile, "shape" | "rotation">): number {
  return rotateMask(SHAPE_MASK[tile.shape], tile.rotation);
}

export function openings(tile: Pick<Tile, "shape" | "rotation">): {
  N: boolean;
  E: boolean;
  S: boolean;
  W: boolean;
} {
  const m = tileMask(tile);
  return {
    N: !!(m & DIR.N),
    E: !!(m & DIR.E),
    S: !!(m & DIR.S),
    W: !!(m & DIR.W),
  };
}

export function rotateTile(tile: Tile, dir: 1 | -1): Tile {
  return { ...tile, rotation: (((tile.rotation + dir) % 4) + 4) % 4 };
}

export function makeTile(
  shape: Shape,
  rotation = 0,
  fixed = false,
  treasure: number | null = null
): Tile {
  return { shape, rotation: ((rotation % 4) + 4) % 4, fixed, treasure };
}

export function cloneTile(t: Tile): Tile {
  return { shape: t.shape, rotation: t.rotation, fixed: t.fixed, treasure: t.treasure };
}
