export type Shape = "L" | "T" | "I";
export type Side = "top" | "bottom" | "left" | "right";
export type PlayerType = "human" | "easy" | "smart";
export type Faction = "crimson" | "emerald" | "sapphire" | "amber";
export type Phase = "menu" | "slide" | "move" | "gameOver";
export type DeckMode = "quick" | "standard" | "classic";

export const DIR = { N: 1, E: 2, S: 4, W: 8 } as const;

export interface Pos {
  r: number;
  c: number;
}

export interface Tile {
  shape: Shape;
  rotation: number;
  fixed: boolean;
  treasure: number | null;
}

export interface Slide {
  side: Side;
  index: number;
}

export interface Player {
  id: number;
  name: string;
  type: PlayerType;
  faction: Faction;
  pos: Pos;
  start: Pos;
  targets: number[];
  collected: number[];
}

export interface GameState {
  phase: Phase;
  board: Tile[][];
  spare: Tile;
  players: Player[];
  currentPlayer: number;
  lastSlide: Slide | null;
  reachable: Pos[];
  gameOver: boolean;
  winner: number | null;
  deckMode: DeckMode;
  awaitingPass: boolean;
}

export interface SlotConfig {
  name: string;
  type: PlayerType;
  faction: Faction;
}

export interface GameConfig {
  slots: SlotConfig[];
  deckMode: DeckMode;
}

export const BOARD_SIZE = 7;
export const SLIDE_INDICES = [1, 3, 5] as const;

export const FACTIONS: Faction[] = ["crimson", "emerald", "sapphire", "amber"];

export const FACTION_HEX: Record<Faction, string> = {
  crimson: "#c41e3a",
  emerald: "#1a9b4a",
  sapphire: "#2b6cff",
  amber: "#e8a317",
};

export const START_CORNERS: Pos[] = [
  { r: 0, c: 0 },
  { r: 0, c: 6 },
  { r: 6, c: 6 },
  { r: 6, c: 0 },
];

export const OPPOSITE: Record<Side, Side> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
};
