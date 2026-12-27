import { describe, expect, it } from "vitest";
import { makeTile, openings, rotateMask, rotateTile, SHAPE_MASK, tileMask } from "./tiles";
import { DIR, type GameState, type Tile } from "./types";
import {
  applyShift,
  cloneState,
  createFixedLayout,
  isFixedCell,
  isLockedSlide,
  populateBoard,
} from "./board";
import { bfs, connected, shortestPath } from "./pathfinding";
import { applyMove, applySlide, canSlide, createGame, rotateSpare, stay } from "./game";
import { planEasy, planSmart, applyPlan } from "./ai";

function seeded(seed = 1): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function emptyBoard(fill: Tile): Tile[][] {
  return Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => ({ ...fill })));
}

describe("tile rotation", () => {
  it("L at rot 0 opens east and south", () => {
    const o = openings(makeTile("L", 0));
    expect(o).toEqual({ N: false, E: true, S: true, W: false });
  });

  it("T at rot 0 opens east, south, west", () => {
    const o = openings(makeTile("T", 0));
    expect(o).toEqual({ N: false, E: true, S: true, W: true });
  });

  it("I at rot 0 opens north and south", () => {
    const o = openings(makeTile("I", 0));
    expect(o).toEqual({ N: true, E: false, S: true, W: false });
  });

  it("clockwise rotation cycles L openings", () => {
    expect(openings(makeTile("L", 1))).toEqual({ N: false, E: false, S: true, W: true });
    expect(openings(makeTile("L", 2))).toEqual({ N: true, E: false, S: false, W: true });
    expect(openings(makeTile("L", 3))).toEqual({ N: true, E: true, S: false, W: false });
  });

  it("four rotations return to the original mask", () => {
    for (const shape of ["L", "T", "I"] as const) {
      const t0 = makeTile(shape, 0);
      let t = t0;
      for (let i = 0; i < 4; i++) t = rotateTile(t, 1);
      expect(tileMask(t)).toBe(tileMask(t0));
    }
  });

  it("rotateMask matches SHAPE_MASK identity at 0", () => {
    expect(rotateMask(SHAPE_MASK.L, 0)).toBe(DIR.E | DIR.S);
    expect(rotateMask(SHAPE_MASK.I, 1)).toBe(DIR.E | DIR.W);
  });
});

describe("fixed layout", () => {
  it("marks even-even cells as fixed", () => {
    expect(isFixedCell(0, 0)).toBe(true);
    expect(isFixedCell(2, 4)).toBe(true);
    expect(isFixedCell(1, 0)).toBe(false);
    expect(isFixedCell(0, 1)).toBe(false);
  });

  it("corners are inward L tiles", () => {
    const b = createFixedLayout();
    expect(openings(b[0][0])).toEqual({ N: false, E: true, S: true, W: false });
    expect(openings(b[0][6])).toEqual({ N: false, E: false, S: true, W: true });
    expect(openings(b[6][0])).toEqual({ N: true, E: true, S: false, W: false });
    expect(openings(b[6][6])).toEqual({ N: true, E: false, S: false, W: true });
  });

  it("has 16 fixed tiles and 12 fixed treasures", () => {
    const b = createFixedLayout();
    let fixed = 0;
    let treasures = 0;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        if (b[r][c].fixed) {
          fixed++;
          if (b[r][c].treasure !== null) treasures++;
        }
      }
    }
    expect(fixed).toBe(16);
    expect(treasures).toBe(12);
  });

  it("movable pool fills 33 board holes + 1 spare with 24 treasures total", () => {
    const { board, spare } = populateBoard(seeded(42));
    let movable = 0;
    const ids = new Set<number>();
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        if (!board[r][c].fixed) movable++;
        if (board[r][c].treasure !== null) ids.add(board[r][c].treasure!);
      }
    }
    if (spare.treasure !== null) ids.add(spare.treasure);
    expect(movable).toBe(33);
    expect(ids.size).toBe(24);
  });
});

describe("row/col shifting", () => {
  it("pushes a column down and ejects the bottom tile as spare", () => {
    const board = emptyBoard(makeTile("I", 0));
    board[0][1] = makeTile("L", 0);
    board[6][1] = makeTile("T", 0);
    const spare = makeTile("I", 1);
    const players = [
      {
        id: 0,
        name: "A",
        type: "human" as const,
        faction: "crimson" as const,
        pos: { r: 2, c: 1 },
        start: { r: 0, c: 0 },
        targets: [],
        collected: [],
      },
    ];
    const out = applyShift(board, spare, players, "top", 1);
    expect(out.board[0][1].shape).toBe("I");
    expect(out.board[0][1].rotation).toBe(1);
    expect(out.board[1][1].shape).toBe("L");
    expect(out.spare.shape).toBe("T");
    expect(out.players[0].pos).toEqual({ r: 3, c: 1 });
  });

  it("wraps a pawn pushed off the board onto the inserted tile", () => {
    const board = emptyBoard(makeTile("I", 0));
    const spare = makeTile("L", 2);
    const players = [
      {
        id: 0,
        name: "A",
        type: "human" as const,
        faction: "crimson" as const,
        pos: { r: 6, c: 3 },
        start: { r: 0, c: 0 },
        targets: [],
        collected: [],
      },
    ];
    const out = applyShift(board, spare, players, "top", 3);
    expect(out.players[0].pos).toEqual({ r: 0, c: 3 });
    expect(out.board[0][3].shape).toBe("L");
  });

  it("shifts a row right from the left side", () => {
    const board = emptyBoard(makeTile("I", 0));
    board[3][0] = makeTile("T", 1);
    board[3][6] = makeTile("L", 3);
    const spare = makeTile("I", 1);
    const out = applyShift(board, spare, [], "left", 3);
    expect(out.board[3][0].rotation).toBe(1);
    expect(out.board[3][1].shape).toBe("T");
    expect(out.spare.shape).toBe("L");
  });
});

describe("reverse-slide lockout", () => {
  it("locks the exact opposite push", () => {
    expect(isLockedSlide({ side: "top", index: 3 }, "bottom", 3)).toBe(true);
    expect(isLockedSlide({ side: "left", index: 1 }, "right", 1)).toBe(true);
    expect(isLockedSlide({ side: "top", index: 3 }, "bottom", 1)).toBe(false);
    expect(isLockedSlide({ side: "top", index: 3 }, "top", 3)).toBe(false);
    expect(isLockedSlide(null, "bottom", 3)).toBe(false);
  });

  it("rejects the reverse slide in the game state machine", () => {
    const g = createGame(
      {
        slots: [
          { name: "A", type: "human", faction: "crimson" },
          { name: "B", type: "human", faction: "emerald" },
        ],
        deckMode: "quick",
      },
      seeded(7)
    );
    const after = applySlide(g, "top", 3);
    expect(after.phase).toBe("move");
    const stayed = stay(after);
    expect(stayed.phase).toBe("slide");
    expect(canSlide(stayed, "bottom", 3)).toBe(false);
    expect(canSlide(stayed, "top", 3)).toBe(true);
    expect(applySlide(stayed, "bottom", 3)).toBe(stayed);
  });
});

describe("BFS connectivity", () => {
  it("walks a straight open corridor", () => {
    const board = emptyBoard(makeTile("I", 0));
    const { reachable } = bfs(board, { r: 3, c: 3 });
    expect(reachable.some((p) => p.r === 0 && p.c === 3)).toBe(true);
    expect(reachable.some((p) => p.r === 6 && p.c === 3)).toBe(true);
    expect(reachable.some((p) => p.r === 3 && p.c === 4)).toBe(false);
  });

  it("blocks when openings do not meet", () => {
    const a = makeTile("L", 0);
    const b = makeTile("L", 0);
    expect(connected(a, b, 0, 1)).toBe(false);
    const c = makeTile("L", 1);
    expect(connected(a, c, 0, 1)).toBe(true);
  });

  it("returns a shortest path along connected tiles", () => {
    const board = emptyBoard(makeTile("I", 1));
    const path = shortestPath(board, { r: 0, c: 0 }, { r: 0, c: 6 });
    expect(path).not.toBeNull();
    expect(path![0]).toEqual({ r: 0, c: 0 });
    expect(path![path!.length - 1]).toEqual({ r: 0, c: 6 });
    expect(path!.length).toBe(7);
  });
});

describe("treasure collection and win", () => {
  function baseGame(): GameState {
    const g = createGame(
      {
        slots: [
          { name: "A", type: "human", faction: "crimson" },
          { name: "B", type: "human", faction: "emerald" },
        ],
        deckMode: "quick",
      },
      seeded(99)
    );
    g.awaitingPass = false;
    return g;
  }

  it("collects the current target when ending a move on it", () => {
    const g = baseGame();
    const target = g.players[0].targets[0];
    g.phase = "move";
    g.board[0][1] = makeTile("L", 0, false, target);
    g.players[0].pos = { r: 0, c: 0 };
    g.reachable = [
      { r: 0, c: 0 },
      { r: 0, c: 1 },
    ];
    const before = g.players[0].targets.length;
    const next = applyMove(g, { r: 0, c: 1 });
    expect(next.players[0].collected).toContain(target);
    expect(next.players[0].targets.length).toBe(before - 1);
  });

  it("does not collect a treasure that is not the current target", () => {
    const g = baseGame();
    const other = g.players[0].targets[1];
    g.phase = "move";
    g.board[0][0] = makeTile("L", 0, true, other);
    g.reachable = [{ r: 0, c: 0 }];
    const next = stay(g);
    expect(next.players[0].collected).toEqual([]);
    expect(next.players[0].targets[0]).toBe(g.players[0].targets[0]);
  });

  it("wins after collecting all targets and returning to the start corner", () => {
    const g = baseGame();
    g.phase = "move";
    g.players[0].targets = [];
    g.players[0].collected = [0, 1, 2, 3];
    g.players[0].pos = { r: 0, c: 0 };
    g.reachable = [{ r: 0, c: 0 }];
    const next = stay(g);
    expect(next.gameOver).toBe(true);
    expect(next.winner).toBe(0);
    expect(next.phase).toBe("gameOver");
  });

  it("does not win on the start corner while targets remain", () => {
    const g = baseGame();
    g.phase = "move";
    g.players[0].pos = { r: 0, c: 0 };
    g.reachable = [{ r: 0, c: 0 }];
    const next = stay(g);
    expect(next.gameOver).toBe(false);
    expect(next.winner).toBeNull();
  });
});

describe("AI never gets stuck", () => {
  it("easy and smart plans always produce a legal slide and dest", () => {
    let g = createGame(
      {
        slots: [
          { name: "Bot", type: "smart", faction: "crimson" },
          { name: "Easy", type: "easy", faction: "emerald" },
        ],
        deckMode: "quick",
      },
      seeded(3)
    );
    g.awaitingPass = false;
    for (let i = 0; i < 8; i++) {
      const planner = g.players[g.currentPlayer].type === "smart" ? planSmart : planEasy;
      const plan = planner(g, seeded(i + 10));
      expect(canSlide(setRot(g, plan.rotation), plan.side, plan.index) || canSlide(g, plan.side, plan.index)).toBe(
        true
      );
      const { afterMove } = applyPlan(g, plan);
      expect(afterMove.currentPlayer).not.toBe(g.currentPlayer);
      g = afterMove;
      if (g.gameOver) break;
    }
  });
});

function setRot(state: GameState, rotation: number): GameState {
  const n = cloneState(state);
  n.spare = { ...n.spare, rotation };
  return n;
}

describe("rotate spare", () => {
  it("rotates only in the slide phase", () => {
    const g = createGame(
      {
        slots: [
          { name: "A", type: "human", faction: "crimson" },
          { name: "B", type: "human", faction: "emerald" },
        ],
        deckMode: "quick",
      },
      seeded(1)
    );
    const r = g.spare.rotation;
    const n = rotateSpare(g, 1);
    expect(n.spare.rotation).toBe((r + 1) % 4);
    n.phase = "move";
    const blocked = rotateSpare(n, 1);
    expect(blocked.spare.rotation).toBe(n.spare.rotation);
  });
});
