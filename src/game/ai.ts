import type { GameState, Pos, Side } from "./types";
import { allSlides, findTreasure, isLockedSlide } from "./board";
import { applyShift } from "./board";
import { cloneTile } from "./tiles";
import { bfs, manhattan } from "./pathfinding";
import { applySlide, applyMove, setSpareRotation, stay } from "./game";

export interface AiPlan {
  rotation: number;
  side: Side;
  index: number;
  dest: Pos;
}

function goalOf(state: GameState): { kind: "treasure" | "home"; id?: number; pos: Pos | "spare" | null } {
  const me = state.players[state.currentPlayer];
  if (me.targets.length === 0) return { kind: "home", pos: { ...me.start } };
  const id = me.targets[0];
  return { kind: "treasure", id, pos: findTreasure(state.board, state.spare, id) };
}

function pickDest(reachable: Pos[], start: Pos, goal: Pos | "spare" | null): Pos {
  if (!goal || goal === "spare") {
    return reachable[0] ?? start;
  }
  if (reachable.some((p) => p.r === goal.r && p.c === goal.c)) return goal;
  let best = start;
  let bestD = Infinity;
  for (const p of reachable) {
    const d = manhattan(p, goal);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function planEasy(state: GameState, rng: () => number = Math.random): AiPlan {
  const rotation = Math.floor(rng() * 4);
  const legal = allSlides().filter((s) => !isLockedSlide(state.lastSlide, s.side, s.index));
  const pick = legal[Math.floor(rng() * legal.length)] ?? legal[0];
  const rotated = setSpareRotation(state, rotation);
  const after = applySlide(rotated, pick.side, pick.index);
  const me = after.players[after.currentPlayer];
  const goal = goalOf(after).pos;
  const dest = rng() < 0.12 ? me.pos : pickDest(after.reachable, me.pos, goal);
  return { rotation, side: pick.side, index: pick.index, dest };
}

export function planSmart(state: GameState): AiPlan {
  const me0 = state.players[state.currentPlayer];
  const legal = allSlides().filter((s) => !isLockedSlide(state.lastSlide, s.side, s.index));
  let bestScore = -Infinity;
  let best: AiPlan = {
    rotation: state.spare.rotation,
    side: legal[0].side,
    index: legal[0].index,
    dest: me0.pos,
  };

  for (let rot = 0; rot < 4; rot++) {
    const spare = cloneTile(state.spare);
    spare.rotation = rot;
    for (const sl of legal) {
      const shifted = applyShift(state.board, spare, state.players, sl.side, sl.index);
      const me = shifted.players[state.currentPlayer];
      const { reachable, dist } = bfs(shifted.board, me.pos);
      const targetId = me.targets[0];
      const home = me.start;
      const goalPos =
        me.targets.length === 0
          ? home
          : findTreasure(shifted.board, shifted.spare, targetId!);

      let score = 0;
      if (goalPos && goalPos !== "spare") {
        const key = `${goalPos.r},${goalPos.c}`;
        if (dist.has(key)) {
          const d = dist.get(key)!;
          score += 20000 - d * 10;
          if (me.targets.length === 0) score += 50000;
        } else {
          let min = 99;
          for (const p of reachable) {
            const m = manhattan(p, goalPos);
            if (m < min) min = m;
          }
          score += 1000 - min * 20;
        }
      } else if (goalPos === "spare") {
        score -= 4000;
      }

      if (shifted.spare.treasure !== null && me.targets[0] === shifted.spare.treasure) {
        score -= 8000;
      }

      if (me.targets.length === 0 && dist.has(`${home.r},${home.c}`)) {
        score += 80000 - (dist.get(`${home.r},${home.c}`) ?? 0);
      }

      score += reachable.length * 0.15;

      if (score > bestScore) {
        bestScore = score;
        const dest = pickDest(reachable, me.pos, goalPos === "spare" ? null : goalPos);
        best = { rotation: rot, side: sl.side, index: sl.index, dest };
      }
    }
  }
  return best;
}

export function applyPlan(state: GameState, plan: AiPlan): { afterSlide: GameState; afterMove: GameState } {
  const rotated = setSpareRotation(state, plan.rotation);
  const afterSlide = applySlide(rotated, plan.side, plan.index);
  const me = afterSlide.players[afterSlide.currentPlayer];
  const dest =
    afterSlide.reachable.some((p) => p.r === plan.dest.r && p.c === plan.dest.c)
      ? plan.dest
      : me.pos;
  const afterMove = dest.r === me.pos.r && dest.c === me.pos.c ? stay(afterSlide) : applyMove(afterSlide, dest);
  return { afterSlide, afterMove };
}
