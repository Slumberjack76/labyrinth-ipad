import {
  FACTIONS,
  START_CORNERS,
  type DeckMode,
  type GameConfig,
  type GameState,
  type Phase,
  type Pos,
  type Side,
} from "./types";
import { allSlides, cloneState, findTreasure, isLockedSlide, populateBoard } from "./board";
import { rotateTile } from "./tiles";
import { applyShift } from "./board";
import { bfs, isReachable, shortestPath } from "./pathfinding";
import { TREASURES } from "./treasures";
import { shuffle } from "./board";

export function deckSize(mode: DeckMode, playerCount: number): number {
  if (mode === "quick") return 4;
  if (mode === "standard") return 6;
  return Math.floor(TREASURES.length / playerCount);
}

export function createGame(config: GameConfig, rng: () => number = Math.random): GameState {
  const slots = config.slots.slice(0, 4);
  if (slots.length < 2) throw new Error("Need at least 2 players");
  const { board, spare } = populateBoard(rng);
  const ids = shuffle(
    TREASURES.map((t) => t.id),
    rng
  );
  const n = deckSize(config.deckMode, slots.length);
  const players = slots.map((slot, i) => {
    const start = START_CORNERS[i];
    return {
      id: i,
      name: slot.name,
      type: slot.type,
      faction: slot.faction ?? FACTIONS[i],
      pos: { ...start },
      start: { ...start },
      targets: ids.slice(i * n, i * n + n),
      collected: [] as number[],
    };
  });

  return {
    phase: "slide",
    board,
    spare,
    players,
    currentPlayer: 0,
    lastSlide: null,
    reachable: [],
    gameOver: false,
    winner: null,
    deckMode: config.deckMode,
    awaitingPass: false,
  };
}

export function rotateSpare(state: GameState, dir: 1 | -1): GameState {
  if (state.phase !== "slide" || state.gameOver) return state;
  const next = cloneState(state);
  next.spare = rotateTile(next.spare, dir);
  return next;
}

export function setSpareRotation(state: GameState, rotation: number): GameState {
  if (state.phase !== "slide" || state.gameOver) return state;
  const next = cloneState(state);
  next.spare = { ...next.spare, rotation: ((rotation % 4) + 4) % 4 };
  return next;
}

export function canSlide(state: GameState, side: Side, index: number): boolean {
  if (state.phase !== "slide" || state.gameOver) return false;
  if (index !== 1 && index !== 3 && index !== 5) return false;
  if (isLockedSlide(state.lastSlide, side, index)) return false;
  return true;
}

export function applySlide(state: GameState, side: Side, index: number): GameState {
  if (!canSlide(state, side, index)) return state;
  const shifted = applyShift(state.board, state.spare, state.players, side, index);
  const next = cloneState(state);
  next.board = shifted.board;
  next.spare = shifted.spare;
  next.players = shifted.players;
  next.lastSlide = { side, index };
  next.phase = "move";
  next.awaitingPass = false;
  const me = next.players[next.currentPlayer];
  next.reachable = bfs(next.board, me.pos).reachable;
  return next;
}

function collectAndMaybeWin(state: GameState): GameState {
  const next = cloneState(state);
  const me = next.players[next.currentPlayer];
  const tile = next.board[me.pos.r][me.pos.c];
  if (me.targets.length > 0 && tile.treasure === me.targets[0]) {
    const got = me.targets.shift()!;
    me.collected.push(got);
  }
  if (me.targets.length === 0 && me.pos.r === me.start.r && me.pos.c === me.start.c) {
    next.gameOver = true;
    next.winner = me.id;
    next.phase = "gameOver";
    next.reachable = [];
    return next;
  }
  return next;
}

function advanceTurn(state: GameState): GameState {
  if (state.gameOver) return state;
  const next = cloneState(state);
  next.currentPlayer = (next.currentPlayer + 1) % next.players.length;
  next.phase = "slide";
  next.reachable = [];
  const nxt = next.players[next.currentPlayer];
  next.awaitingPass = nxt.type === "human";
  return next;
}

export function applyMove(state: GameState, dest: Pos): GameState {
  if (state.phase !== "move" || state.gameOver) return state;
  if (!isReachable(state.reachable, dest)) return state;
  let next = cloneState(state);
  next.players[next.currentPlayer].pos = { ...dest };
  next = collectAndMaybeWin(next);
  if (next.gameOver) return next;
  return advanceTurn(next);
}

export function stay(state: GameState): GameState {
  if (state.phase !== "move" || state.gameOver) return state;
  const me = state.players[state.currentPlayer];
  return applyMove(state, me.pos);
}

export function acknowledgePass(state: GameState): GameState {
  if (!state.awaitingPass) return state;
  const next = cloneState(state);
  next.awaitingPass = false;
  return next;
}

export function currentGoal(state: GameState): Pos | "spare" | null {
  const me = state.players[state.currentPlayer];
  if (me.targets.length === 0) return { ...me.start };
  return findTreasure(state.board, state.spare, me.targets[0]);
}

export function pathTo(state: GameState, dest: Pos): Pos[] | null {
  const me = state.players[state.currentPlayer];
  return shortestPath(state.board, me.pos, dest);
}

export function snapshotForUndo(state: GameState): GameState {
  return cloneState(state);
}

export function legalSlides(state: GameState) {
  return allSlides().filter((s) => canSlide(state, s.side, s.index));
}

export function phaseLabel(phase: Phase): string {
  if (phase === "slide") return "Slide a Tile";
  if (phase === "move") return "Move Your Pawn";
  if (phase === "gameOver") return "Victory";
  return "Labyrinth";
}
