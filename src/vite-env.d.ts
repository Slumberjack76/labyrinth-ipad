/// <reference types="vite/client" />

import type { Side } from "./game/types";

export interface LabyrinthSnapshot {
  phase: string;
  currentPlayer: number;
  players: {
    name: string;
    type: string;
    pos: { r: number; c: number };
    targetsLeft: number;
    collected: number;
  }[];
  board: { shape: string; rotation: number; fixed: boolean }[][];
  spare: { shape: string; rotation: number };
  lastSlide: { side: string; index: number } | null;
  reachable: { r: number; c: number }[];
  gameOver: boolean;
  winner: number | null;
}

export interface LabyrinthHooks {
  getState: () => LabyrinthSnapshot;
  screenToTile: (r: number, c: number) => { x: number; y: number };
  screenToArrow: (side: Side | string, index: number) => { x: number; y: number };
}

declare global {
  interface Window {
    __labyrinth: LabyrinthHooks;
  }
}

export {};
