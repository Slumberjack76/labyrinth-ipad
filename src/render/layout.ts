import type { Side } from "../game/types";

export const TILE = 1.0;
export const GAP = 0.08;
export const PITCH = TILE + GAP;
export const BOARD_N = 7;

export function cellX(c: number): number {
  return (c - 3) * PITCH;
}

export function cellZ(r: number): number {
  return (r - 3) * PITCH;
}

export function arrowPos(side: Side, index: number): { x: number; y: number; z: number } {
  const inset = PITCH * 0.92;
  if (side === "top") return { x: cellX(index), y: 0.22, z: cellZ(0) - inset };
  if (side === "bottom") return { x: cellX(index), y: 0.22, z: cellZ(6) + inset };
  if (side === "left") return { x: cellX(0) - inset, y: 0.22, z: cellZ(index) };
  return { x: cellX(6) + inset, y: 0.22, z: cellZ(index) };
}

export function arrowYaw(side: Side): number {
  if (side === "top") return 0;
  if (side === "bottom") return Math.PI;
  if (side === "left") return Math.PI / 2;
  return -Math.PI / 2;
}
