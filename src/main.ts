import "./style.css";
import type { GameState, Side } from "./game/types";
import { createGame, rotateSpare, applySlide, applyMove, stay, canSlide, acknowledgePass, pathTo } from "./game/game";
import { cloneState, populateBoard } from "./game/board";
import { planEasy, planSmart, applyPlan } from "./game/ai";
import { World } from "./render/world";
import { Soundscape } from "./audio/sound";
import { UI } from "./ui";
import type { LabyrinthSnapshot } from "./vite-env";

const canvas = document.getElementById("gl") as HTMLCanvasElement;
const world = new World(canvas);
const sound = new Soundscape();
const ui = new UI();

let state: GameState = demoState();
let undo: GameState[] = [];
let inMenu = true;
let aiBusy = false;

world.sync(state);
ui.showMenu();

function demoState(): GameState {
  const { board, spare } = populateBoard(Math.random);
  return {
    phase: "menu",
    board,
    spare,
    players: [],
    currentPlayer: 0,
    lastSlide: null,
    reachable: [],
    gameOver: false,
    winner: null,
    deckMode: "standard",
    awaitingPass: false,
  };
}

function snapshot(): LabyrinthSnapshot {
  return {
    phase: inMenu ? "menu" : state.phase,
    currentPlayer: state.currentPlayer,
    players: state.players.map((p) => ({
      name: p.name,
      type: p.type,
      pos: { ...p.pos },
      targetsLeft: p.targets.length,
      collected: p.collected.length,
    })),
    board: state.board.map((row) => row.map((t) => ({ shape: t.shape, rotation: t.rotation, fixed: t.fixed }))),
    spare: { shape: state.spare.shape, rotation: state.spare.rotation },
    lastSlide: state.lastSlide ? { ...state.lastSlide } : null,
    reachable: state.reachable.map((p) => ({ ...p })),
    gameOver: state.gameOver,
    winner: state.winner,
  };
}

window.__labyrinth = {
  getState: snapshot,
  screenToTile: (r, c) => world.screenToTile(r, c),
  screenToArrow: (side, index) => world.screenToArrow(side as Side, index),
};

function pushUndo(): void {
  undo.push(cloneState(state));
  if (undo.length > 20) undo.shift();
}

function refresh(): void {
  world.sync(state);
  if (!inMenu) ui.sync(state);
}

function maybeAi(): void {
  if (inMenu || aiBusy || state.gameOver || state.phase === "menu") return;
  const p = state.players[state.currentPlayer];
  if (!p || p.type === "human") return;
  void runAi();
}

async function runAi(): Promise<void> {
  aiBusy = true;
  const p = state.players[state.currentPlayer];
  await wait(380);
  const plan = p.type === "smart" ? planSmart(state) : planEasy(state);
  const startRot = state.spare.rotation;
  let steps = ((plan.rotation - startRot) % 4 + 4) % 4;
  while (steps--) {
    state = rotateSpare(state, 1);
    refresh();
    sound.slide();
    await wait(160);
  }
  const before = cloneState(state);
  const { afterSlide, afterMove } = applyPlan(state, plan);
  state = afterSlide;
  sound.slide();
  world.animateSlide(plan.side, plan.index, before.spare);
  refresh();
  await wait(520);
  const path = pathTo(afterSlide, plan.dest) ?? [afterSlide.players[afterSlide.currentPlayer].pos];
  const idx = afterSlide.currentPlayer;
  if (path.length > 1) {
    world.animateWalk(path, idx, () => sound.foot());
    await wait(path.length * 220);
  }
  const collectedBefore = afterSlide.players[idx].collected.length;
  state = afterMove;
  if (state.players[idx] && state.players[idx].collected.length > collectedBefore) sound.chime();
  if (state.gameOver) sound.victory();
  refresh();
  aiBusy = false;
  maybeAi();
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

ui.onStart = (slots, mode) => {
  void sound.unlock();
  inMenu = false;
  undo = [];
  state = createGame({ slots, deckMode: mode });
  ui.showGame();
  refresh();
  maybeAi();
};

ui.onRotate = (dir) => {
  if (inMenu || aiBusy || state.phase !== "slide") return;
  void sound.unlock();
  state = rotateSpare(state, dir);
  refresh();
};

ui.onStay = () => {
  if (inMenu || aiBusy || state.phase !== "move") return;
  pushUndo();
  const idx = state.currentPlayer;
  const before = state.players[idx].collected.length;
  state = stay(state);
  if (state.players[idx].collected.length > before) sound.chime();
  if (state.gameOver) sound.victory();
  refresh();
  maybeAi();
};

ui.onUndo = () => {
  if (inMenu || aiBusy || undo.length === 0) return;
  state = undo.pop()!;
  refresh();
};

ui.onNew = () => {
  inMenu = true;
  aiBusy = false;
  state = demoState();
  ui.showMenu();
  world.sync(state);
};

ui.onView = () => {
  const mode = world.toggleView();
  ui.setViewLabel(mode);
};

ui.onMute = () => {
  void sound.unlock();
  return sound.toggleMute();
};

ui.onReady = () => {
  state = acknowledgePass(state);
  refresh();
};

world.onTap = (hit) => {
  if (inMenu || aiBusy || state.gameOver) return;
  void sound.unlock();
  if (state.awaitingPass) {
    state = acknowledgePass(state);
  }
  if (hit.kind === "arrow") {
    if (!canSlide(state, hit.side, hit.index)) return;
    pushUndo();
    const incoming = state.spare;
    state = applySlide(state, hit.side, hit.index);
    sound.slide();
    world.animateSlide(hit.side, hit.index, incoming);
    refresh();
    return;
  }
  if (hit.kind === "tile" && state.phase === "move") {
    const dest = { r: hit.r, c: hit.c };
    if (!state.reachable.some((p) => p.r === dest.r && p.c === dest.c)) return;
    pushUndo();
    const idx = state.currentPlayer;
    const path = pathTo(state, dest) ?? [state.players[idx].pos];
    const before = state.players[idx].collected.length;
    world.animateWalk(path, idx, () => sound.foot());
    state = applyMove(state, dest);
    if (state.players[idx] && state.players[idx].collected.length > before) sound.chime();
    if (state.gameOver) sound.victory();
    refresh();
    maybeAi();
  }
};

window.addEventListener("keydown", (e) => {
  if (e.key === "q" || e.key === "Q") ui.onRotate?.(-1);
  if (e.key === "r" || e.key === "e" || e.key === "E" || e.key === "R") ui.onRotate?.(1);
  if (e.key === "u" || e.key === "U") ui.onUndo?.();
});

canvas.addEventListener("pointerdown", () => void sound.unlock(), { once: true });

function loop(): void {
  if (inMenu) {
    world.targetSpherical.theta += 0.0018;
  }
  world.render();
  requestAnimationFrame(loop);
}
loop();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    // Relative script URL and scope so the worker stays under /labyrinth-ipad/ on GitHub Pages.
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => undefined);
  });
}
