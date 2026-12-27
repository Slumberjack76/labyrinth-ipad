import { BOARD_SIZE, OPPOSITE, type GameState, type Player, type Pos, type Side, type Slide, type Tile } from "./types";
import { cloneTile, makeTile } from "./tiles";

export function isFixedCell(r: number, c: number): boolean {
  return r % 2 === 0 && c % 2 === 0;
}

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

export function posKey(p: Pos): string {
  return `${p.r},${p.c}`;
}

export function samePos(a: Pos, b: Pos): boolean {
  return a.r === b.r && a.c === b.c;
}

/** Classic Ravensburger fixed-tile layout. */
export function createFixedLayout(): Tile[][] {
  const board: Tile[][] = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => makeTile("I", 0, false, null))
  );

  const place = (r: number, c: number, tile: Tile) => {
    board[r][c] = tile;
  };

  place(0, 0, makeTile("L", 0, true, null));
  place(0, 6, makeTile("L", 1, true, null));
  place(6, 0, makeTile("L", 3, true, null));
  place(6, 6, makeTile("L", 2, true, null));

  place(0, 2, makeTile("T", 0, true, 0));
  place(0, 4, makeTile("T", 0, true, 1));
  place(2, 0, makeTile("T", 3, true, 2));
  place(2, 2, makeTile("T", 3, true, 3));
  place(2, 4, makeTile("T", 0, true, 4));
  place(2, 6, makeTile("T", 1, true, 5));
  place(4, 0, makeTile("T", 3, true, 6));
  place(4, 2, makeTile("T", 2, true, 7));
  place(4, 4, makeTile("T", 1, true, 8));
  place(4, 6, makeTile("T", 1, true, 9));
  place(6, 2, makeTile("T", 2, true, 10));
  place(6, 4, makeTile("T", 2, true, 11));

  return board;
}

export function buildMovablePool(): Tile[] {
  const pool: Tile[] = [];
  for (let i = 0; i < 13; i++) pool.push(makeTile("I", 0, false, null));
  for (let i = 0; i < 15; i++) {
    const treasure = i < 6 ? 18 + i : null;
    pool.push(makeTile("L", 0, false, treasure));
  }
  for (let i = 0; i < 6; i++) pool.push(makeTile("T", 0, false, 12 + i));
  return pool;
}

export function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function populateBoard(rng: () => number): { board: Tile[][]; spare: Tile } {
  const board = createFixedLayout();
  const pool = shuffle(buildMovablePool(), rng).map((t) => ({
    ...t,
    rotation: Math.floor(rng() * 4),
  }));

  let k = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!isFixedCell(r, c)) {
        board[r][c] = pool[k++];
      }
    }
  }
  const spare = pool[k];
  return { board, spare };
}

export function cloneBoard(board: Tile[][]): Tile[][] {
  return board.map((row) => row.map(cloneTile));
}

export function clonePlayers(players: Player[]): Player[] {
  return players.map((p) => ({
    ...p,
    pos: { ...p.pos },
    start: { ...p.start },
    targets: p.targets.slice(),
    collected: p.collected.slice(),
  }));
}

export function cloneState(state: GameState): GameState {
  return {
    ...state,
    board: cloneBoard(state.board),
    spare: cloneTile(state.spare),
    players: clonePlayers(state.players),
    lastSlide: state.lastSlide ? { ...state.lastSlide } : null,
    reachable: state.reachable.map((p) => ({ ...p })),
  };
}

export function isLockedSlide(last: Slide | null, side: Side, index: number): boolean {
  if (!last) return false;
  return last.side === OPPOSITE[side] && last.index === index;
}

export function findTreasure(board: Tile[][], spare: Tile, id: number): Pos | "spare" | null {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c].treasure === id) return { r, c };
    }
  }
  if (spare.treasure === id) return "spare";
  return null;
}

export function applyShift(
  board: Tile[][],
  spare: Tile,
  players: Player[],
  side: Side,
  index: number
): { board: Tile[][]; spare: Tile; players: Player[] } {
  const b = cloneBoard(board);
  const ps = clonePlayers(players);
  let nextSpare: Tile;

  if (side === "top") {
    nextSpare = b[BOARD_SIZE - 1][index];
    for (let r = BOARD_SIZE - 1; r > 0; r--) b[r][index] = b[r - 1][index];
    b[0][index] = cloneTile(spare);
    for (const p of ps) {
      if (p.pos.c === index) {
        p.pos.r = p.pos.r === BOARD_SIZE - 1 ? 0 : p.pos.r + 1;
      }
    }
  } else if (side === "bottom") {
    nextSpare = b[0][index];
    for (let r = 0; r < BOARD_SIZE - 1; r++) b[r][index] = b[r + 1][index];
    b[BOARD_SIZE - 1][index] = cloneTile(spare);
    for (const p of ps) {
      if (p.pos.c === index) {
        p.pos.r = p.pos.r === 0 ? BOARD_SIZE - 1 : p.pos.r - 1;
      }
    }
  } else if (side === "left") {
    nextSpare = b[index][BOARD_SIZE - 1];
    for (let c = BOARD_SIZE - 1; c > 0; c--) b[index][c] = b[index][c - 1];
    b[index][0] = cloneTile(spare);
    for (const p of ps) {
      if (p.pos.r === index) {
        p.pos.c = p.pos.c === BOARD_SIZE - 1 ? 0 : p.pos.c + 1;
      }
    }
  } else {
    nextSpare = b[index][0];
    for (let c = 0; c < BOARD_SIZE - 1; c++) b[index][c] = b[index][c + 1];
    b[index][BOARD_SIZE - 1] = cloneTile(spare);
    for (const p of ps) {
      if (p.pos.r === index) {
        p.pos.c = p.pos.c === 0 ? BOARD_SIZE - 1 : p.pos.c - 1;
      }
    }
  }

  return { board: b, spare: cloneTile(nextSpare), players: ps };
}

export function allSlides(): Slide[] {
  const sides: Side[] = ["top", "bottom", "left", "right"];
  const out: Slide[] = [];
  for (const side of sides) {
    for (const index of [1, 3, 5] as const) out.push({ side, index });
  }
  return out;
}
