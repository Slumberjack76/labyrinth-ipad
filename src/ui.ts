import type { DeckMode, Faction, GameState, PlayerType, SlotConfig } from "./game/types";
import { FACTION_HEX, FACTIONS } from "./game/types";
import { phaseLabel } from "./game/game";
import { drawTile2D } from "./render/tile2d";
import { drawTreasureIcon, treasureLabel } from "./render/icons";

const TYPE_CYCLE: PlayerType[] = ["human", "easy", "smart"];
const TYPE_LABEL: Record<PlayerType, string> = {
  human: "Human",
  easy: "AI Easy",
  smart: "AI Smart",
};

const DEFAULT_NAMES = ["Scarlet", "Thorn", "Vesper", "Gild"];

export type TargetsMode = "secret" | "open";

/** A press shorter than this is a tap (peek stays up). Longer is a hold (hides on release). */
const TAP_MAX_MS = 400;
const TAP_PEEK_MS = 3000;

export class UI {
  playerCount = 2;
  deckMode: DeckMode = "standard";
  targetsMode: TargetsMode = "secret";
  slots: SlotConfig[] = FACTIONS.map((faction, i) => ({
    name: DEFAULT_NAMES[i],
    type: i < 2 ? "human" : "easy",
    faction,
  }));

  onStart: ((slots: SlotConfig[], mode: DeckMode) => void) | null = null;
  onRotate: ((dir: 1 | -1) => void) | null = null;
  onStay: (() => void) | null = null;
  onUndo: (() => void) | null = null;
  onNew: (() => void) | null = null;
  onView: (() => void) | null = null;
  onMute: (() => boolean) | null = null;
  onReady: (() => void) | null = null;

  private latest: GameState | null = null;
  private peeking = false;
  private peekTimer: number | null = null;
  private toastTimer: number | null = null;
  private holdId: number | null = null;
  private downAt = 0;
  private seenCollected = new Map<number, number>();
  private lastPlayerId = -1;
  /** Treasure id currently drawn on the seek card, or null when the face is blank. */
  private paintedTarget: number | null = null;

  constructor() {
    this.renderSlots();
    document.getElementById("player-count")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button[data-n]") as HTMLButtonElement | null;
      if (!b) return;
      this.playerCount = Number(b.dataset.n);
      this.markSeg("player-count", "n", String(this.playerCount));
      this.renderSlots();
    });
    document.getElementById("deck-mode")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button[data-mode]") as HTMLButtonElement | null;
      if (!b) return;
      this.deckMode = b.dataset.mode as DeckMode;
      this.markSeg("deck-mode", "mode", this.deckMode);
    });
    document.getElementById("targets-mode")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button[data-targets]") as HTMLButtonElement | null;
      if (!b) return;
      this.targetsMode = b.dataset.targets === "open" ? "open" : "secret";
      this.markSeg("targets-mode", "targets", this.targetsMode);
      document.querySelectorAll("#targets-mode button").forEach((btn) => {
        const el = btn as HTMLButtonElement;
        el.setAttribute("aria-pressed", el.dataset.targets === this.targetsMode ? "true" : "false");
      });
    });
    document.getElementById("btn-start")!.onclick = () =>
      this.onStart?.(this.slots.slice(0, this.playerCount), this.deckMode);
    document.getElementById("btn-rot-left")!.onclick = () => this.onRotate?.(-1);
    document.getElementById("btn-rot-right")!.onclick = () => this.onRotate?.(1);
    document.getElementById("spare-preview")!.onclick = () => this.onRotate?.(1);
    document.getElementById("btn-stay")!.onclick = () => this.onStay?.();
    document.getElementById("btn-undo")!.onclick = () => this.onUndo?.();
    document.getElementById("btn-new")!.onclick = () => this.onNew?.();
    document.getElementById("btn-victory-new")!.onclick = () => this.onNew?.();
    document.getElementById("btn-view")!.onclick = () => this.onView?.();
    document.getElementById("btn-mute")!.onclick = () => {
      const muted = this.onMute?.() ?? false;
      document.getElementById("btn-mute")!.textContent = muted ? "Mute" : "♪";
    };
    document.getElementById("btn-ready")!.onclick = () => this.onReady?.();
    const openRules = () => document.getElementById("rules-modal")!.classList.remove("hidden");
    const closeRules = () => document.getElementById("rules-modal")!.classList.add("hidden");
    document.getElementById("btn-rules-menu")!.onclick = openRules;
    document.getElementById("btn-rules-hud")!.onclick = openRules;
    document.getElementById("btn-rules-close")!.onclick = closeRules;
    this.bindPeek();
    this.bindBackgroundHide();
  }

  private markSeg(id: string, attr: string, value: string): void {
    document.querySelectorAll(`#${id} button`).forEach((b) => {
      b.classList.toggle("on", (b as HTMLElement).dataset[attr] === value);
    });
  }

  private renderSlots(): void {
    const root = document.getElementById("slots")!;
    root.innerHTML = "";
    for (let i = 0; i < this.playerCount; i++) {
      const s = this.slots[i];
      const row = document.createElement("div");
      row.className = "slot";
      const dot = document.createElement("div");
      dot.className = "faction-dot";
      dot.style.background = FACTION_HEX[s.faction as Faction];
      const input = document.createElement("input");
      input.value = s.name;
      input.maxLength = 16;
      input.ariaLabel = `Player ${i + 1} name`;
      input.addEventListener("input", () => {
        this.slots[i].name = input.value || DEFAULT_NAMES[i];
      });
      const type = document.createElement("button");
      type.type = "button";
      type.className = "slot-type";
      type.dataset.testid = `slot-${i}-type`;
      type.setAttribute("data-testid", `slot-${i}-type`);
      type.textContent = TYPE_LABEL[s.type];
      type.onclick = () => {
        const idx = TYPE_CYCLE.indexOf(this.slots[i].type);
        this.slots[i].type = TYPE_CYCLE[(idx + 1) % TYPE_CYCLE.length];
        type.textContent = TYPE_LABEL[this.slots[i].type];
      };
      row.append(dot, input, type);
      root.append(row);
    }
  }

  showMenu(): void {
    this.forceConceal();
    this.hideToast();
    document.getElementById("menu")!.classList.remove("hidden");
    document.getElementById("hud")!.classList.add("hidden");
    document.getElementById("pass-overlay")!.classList.add("hidden");
    document.getElementById("victory")!.classList.add("hidden");
  }

  showGame(): void {
    this.seenCollected.clear();
    this.lastPlayerId = -1;
    this.paintedTarget = null;
    this.latest = null;
    this.forceConceal();
    this.hideToast();
    document.getElementById("menu")!.classList.add("hidden");
    document.getElementById("hud")!.classList.remove("hidden");
  }

  setViewLabel(mode: string): void {
    document.getElementById("btn-view")!.textContent = mode === "tactical" ? "Top" : "3D";
  }

  sync(state: GameState): void {
    const p = state.players[state.currentPlayer];
    if (!p) return;
    document.getElementById("turn-name")!.textContent = p.name;
    document.getElementById("turn-phase")!.textContent = phaseLabel(state.phase);
    const pip = document.getElementById("faction-pip") as HTMLElement;
    pip.style.background = FACTION_HEX[p.faction];

    const stay = document.getElementById("btn-stay")!;
    stay.classList.toggle("hidden", state.phase !== "move");

    const spare = document.getElementById("spare-canvas") as HTMLCanvasElement;
    const sctx = spare.getContext("2d")!;
    drawTile2D(sctx, state.spare, spare.width);

    let claimed: { name: string; id: number } | null = null;
    for (const pl of state.players) {
      const prev = this.seenCollected.get(pl.id);
      if (prev !== undefined && pl.collected.length > prev) {
        const id = pl.collected[pl.collected.length - 1];
        if (id !== undefined) claimed = { name: pl.name, id };
      }
      this.seenCollected.set(pl.id, pl.collected.length);
    }

    const playerChanged = this.lastPlayerId !== p.id;
    this.lastPlayerId = p.id;
    if (this.targetsMode === "secret") {
      const nextTarget = p.targets[0] ?? null;
      const targetChanged = this.paintedTarget !== null && this.paintedTarget !== nextTarget;
      if (playerChanged || claimed !== null || state.awaitingPass || targetChanged) {
        this.forceConceal();
      }
    }

    this.latest = state;
    this.paintCard(state);

    if (claimed) this.announce(`${claimed.name} claimed ${treasureLabel(claimed.id)}`);

    document.getElementById("pass-overlay")!.classList.toggle("hidden", !state.awaitingPass);
    if (state.awaitingPass) {
      document.getElementById("pass-name")!.textContent = p.name;
    }

    const vic = document.getElementById("victory")!;
    if (state.gameOver && state.winner !== null) {
      vic.classList.remove("hidden");
      const w = state.players[state.winner];
      document.getElementById("victory-name")!.textContent = w.name;
      document.getElementById("victory-text")!.textContent = `${w.name} gathered every relic and returned to the gate.`;
    } else {
      vic.classList.add("hidden");
    }
  }

  private paintCard(state: GameState): void {
    const p = state.players[state.currentPlayer];
    const secret = this.targetsMode === "secret";
    const human = p.type === "human";
    const hasTarget = p.targets.length > 0;
    const coverable = secret && human && hasTarget;
    const card = document.getElementById("target-card")!;
    const face = document.getElementById("target-face")!;
    const shield = this.peekShield();
    const sealed = coverable && !this.peeking;

    card.classList.toggle("is-sealed", sealed);
    face.setAttribute("aria-hidden", sealed ? "true" : "false");
    shield.classList.toggle("hidden", !coverable);
    shield.classList.toggle("is-clear", coverable && this.peeking);
    shield.setAttribute("aria-pressed", this.peeking ? "true" : "false");

    if (!human) {
      this.clearIcon();
      this.setCardText("Concealed", "Bot turn");
      this.paintedTarget = null;
      return;
    }
    if (!hasTarget) {
      this.clearIcon();
      this.setCardText("Return Home", "All relics claimed");
      this.paintedTarget = null;
      return;
    }
    if (sealed) {
      this.clearIcon();
      this.setCardText("", "");
      this.paintedTarget = null;
      return;
    }
    const id = p.targets[0];
    this.paintedTarget = id;
    const icon = document.getElementById("target-icon") as HTMLCanvasElement;
    const ictx = icon.getContext("2d")!;
    ictx.clearRect(0, 0, icon.width, icon.height);
    drawTreasureIcon(ictx, id, icon.width, icon.height);
    const total = p.collected.length + p.targets.length;
    this.setCardText(treasureLabel(id), `${p.collected.length} / ${total} relics`);
  }

  private setCardText(name: string, meta: string): void {
    document.getElementById("target-name")!.textContent = name;
    document.getElementById("target-meta")!.textContent = meta;
  }

  private clearIcon(): void {
    const icon = document.getElementById("target-icon") as HTMLCanvasElement;
    icon.getContext("2d")!.clearRect(0, 0, icon.width, icon.height);
  }

  private peekShield(): HTMLElement {
    return document.getElementById("peek-shield")!;
  }

  private forceConceal(): void {
    this.peeking = false;
    this.holdId = null;
    if (this.peekTimer !== null) {
      window.clearTimeout(this.peekTimer);
      this.peekTimer = null;
    }
    this.unbindPeekWatch();
  }

  private concealAndRepaint(): void {
    this.forceConceal();
    if (this.latest) this.paintCard(this.latest);
  }

  private announce(text: string): void {
    const el = document.getElementById("found-toast")!;
    el.textContent = text;
    el.classList.remove("hidden");
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.classList.add("hidden");
      el.textContent = "";
      this.toastTimer = null;
    }, 2600);
  }

  private hideToast(): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    const el = document.getElementById("found-toast");
    if (!el) return;
    el.classList.add("hidden");
    el.textContent = "";
  }

  private bindPeek(): void {
    const shield = this.peekShield();
    shield.addEventListener("contextmenu", (e) => e.preventDefault());
    shield.addEventListener("pointerdown", (e) => {
      if (this.targetsMode !== "secret" || shield.classList.contains("hidden")) return;
      if (!this.latest) return;
      const p = this.latest.players[this.latest.currentPlayer];
      if (!p || p.type !== "human" || p.targets.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      this.holdId = e.pointerId;
      this.downAt = performance.now();
      if (this.peekTimer !== null) {
        window.clearTimeout(this.peekTimer);
        this.peekTimer = null;
      }
      this.peeking = true;
      this.paintCard(this.latest);
      this.unbindPeekWatch();
      window.addEventListener("pointerup", this.onPeekUp);
      window.addEventListener("pointercancel", this.onPeekCancel);
    });
  }

  private onPeekUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.holdId) return;
    this.unbindPeekWatch();
    this.holdId = null;
    const dt = performance.now() - this.downAt;
    if (dt < TAP_MAX_MS) {
      this.peeking = true;
      if (this.latest) this.paintCard(this.latest);
      this.peekTimer = window.setTimeout(() => this.concealAndRepaint(), TAP_PEEK_MS);
      return;
    }
    this.concealAndRepaint();
  };

  private onPeekCancel = (e: PointerEvent): void => {
    if (e.pointerId !== this.holdId) return;
    this.concealAndRepaint();
  };

  private unbindPeekWatch(): void {
    window.removeEventListener("pointerup", this.onPeekUp);
    window.removeEventListener("pointercancel", this.onPeekCancel);
  }

  private bindBackgroundHide(): void {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden || document.visibilityState === "hidden") this.concealAndRepaint();
    });
    window.addEventListener("pagehide", () => this.concealAndRepaint());
    document.addEventListener("freeze", () => this.concealAndRepaint());
  }
}
