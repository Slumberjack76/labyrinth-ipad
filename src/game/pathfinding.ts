import { BOARD_SIZE, type Pos, type Tile } from "./types";
import { inBounds, posKey } from "./board";
import { openings } from "./tiles";

const STEPS: { dr: number; dc: number; from: keyof ReturnType<typeof openings>; to: keyof ReturnType<typeof openings> }[] = [
  { dr: -1, dc: 0, from: "N", to: "S" },
  { dr: 1, dc: 0, from: "S", to: "N" },
  { dr: 0, dc: 1, from: "E", to: "W" },
  { dr: 0, dc: -1, from: "W", to: "E" },
];

export function connected(a: Tile, b: Tile, dr: number, dc: number): boolean {
  const oa = openings(a);
  const ob = openings(b);
  if (dr === -1 && dc === 0) return oa.N && ob.S;
  if (dr === 1 && dc === 0) return oa.S && ob.N;
  if (dr === 0 && dc === 1) return oa.E && ob.W;
  if (dr === 0 && dc === -1) return oa.W && ob.E;
  return false;
}

export interface BfsResult {
  reachable: Pos[];
  dist: Map<string, number>;
  parent: Map<string, Pos | null>;
}

export function bfs(board: Tile[][], start: Pos): BfsResult {
  const dist = new Map<string, number>();
  const parent = new Map<string, Pos | null>();
  const reachable: Pos[] = [];
  const q: Pos[] = [{ ...start }];
  dist.set(posKey(start), 0);
  parent.set(posKey(start), null);

  while (q.length) {
    const cur = q.shift()!;
    reachable.push(cur);
    const tile = board[cur.r][cur.c];
    for (const s of STEPS) {
      const nr = cur.r + s.dr;
      const nc = cur.c + s.dc;
      if (!inBounds(nr, nc)) continue;
      const key = posKey({ r: nr, c: nc });
      if (dist.has(key)) continue;
      if (!connected(tile, board[nr][nc], s.dr, s.dc)) continue;
      dist.set(key, (dist.get(posKey(cur)) ?? 0) + 1);
      parent.set(key, cur);
      q.push({ r: nr, c: nc });
    }
  }

  return { reachable, dist, parent };
}

export function shortestPath(board: Tile[][], start: Pos, goal: Pos): Pos[] | null {
  const { parent, dist } = bfs(board, start);
  const gKey = posKey(goal);
  if (!dist.has(gKey)) return null;
  const path: Pos[] = [];
  let cur: Pos | null = { ...goal };
  while (cur) {
    path.push(cur);
    cur = parent.get(posKey(cur)) ?? null;
  }
  path.reverse();
  return path;
}

export function manhattan(a: Pos, b: Pos): number {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

export function isReachable(reachable: Pos[], p: Pos): boolean {
  return reachable.some((x) => x.r === p.r && x.c === p.c);
}

export function neighborsOf(board: Tile[][], pos: Pos): Pos[] {
  const tile = board[pos.r][pos.c];
  const out: Pos[] = [];
  for (const s of STEPS) {
    const nr = pos.r + s.dr;
    const nc = pos.c + s.dc;
    if (!inBounds(nr, nc)) continue;
    if (connected(tile, board[nr][nc], s.dr, s.dc)) out.push({ r: nr, c: nc });
  }
  void BOARD_SIZE;
  return out;
}
