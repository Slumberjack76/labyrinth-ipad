export interface TreasureDef {
  id: number;
  name: string;
  /** Short glyph key used by the icon painter. */
  glyph: string;
}

export const TREASURES: TreasureDef[] = [
  { id: 0, name: "The Dragon", glyph: "dragon" },
  { id: 1, name: "The Specter", glyph: "ghost" },
  { id: 2, name: "The Djinn", glyph: "genie" },
  { id: 3, name: "The Night Bat", glyph: "bat" },
  { id: 4, name: "The Scarab", glyph: "scarab" },
  { id: 5, name: "The Rat King", glyph: "rat" },
  { id: 6, name: "The Moth", glyph: "moth" },
  { id: 7, name: "The Owl", glyph: "owl" },
  { id: 8, name: "The Lizard", glyph: "lizard" },
  { id: 9, name: "The Beetle", glyph: "beetle" },
  { id: 10, name: "The Serpent", glyph: "serpent" },
  { id: 11, name: "The Crown", glyph: "crown" },
  { id: 12, name: "The Heart Gem", glyph: "gem" },
  { id: 13, name: "The Signet", glyph: "ring" },
  { id: 14, name: "The Runeblade", glyph: "sword" },
  { id: 15, name: "The Goblet", glyph: "goblet" },
  { id: 16, name: "The Keys", glyph: "keys" },
  { id: 17, name: "The Chest", glyph: "chest" },
  { id: 18, name: "The Map", glyph: "map" },
  { id: 19, name: "The Grimoire", glyph: "book" },
  { id: 20, name: "The Lantern", glyph: "lantern" },
  { id: 21, name: "The Helm", glyph: "helm" },
  { id: 22, name: "The Amulet", glyph: "amulet" },
  { id: 23, name: "The Elixir", glyph: "potion" },
];

export function treasureName(id: number): string {
  return TREASURES[id]?.name ?? `Relic ${id}`;
}

export function treasureGlyph(id: number): string {
  return TREASURES[id]?.glyph ?? "gem";
}
