# Labyrinth

A Ravensburger-style **Labyrinth** board game as an iPad PWA. Pass-and-play for 2–4 adventurers, optional AI bots, and a moody Three.js dungeon table.

## Run

```bash
npm install
npm test
npm run build
npm run dev          # development
npm run preview      # serve dist/
```

Open the preview URL on an iPad (Safari → Share → Add to Home Screen) for the standalone PWA. It works offline after the first load.

## How to play

1. **Rotate** the spare tile (`↺` / `↻`, or tap the preview).
2. **Slide** it in with a perimeter arrow (rows/cols 1, 3, 5). The ejected tile becomes the new spare. You cannot immediately reverse the previous push.
3. **Move** your pawn along connected corridors (golden runes). You may **Stay Here**.
4. End on your current relic to collect it. After the last relic, return to your starting corner to win.

Pawns on a sliding row/column ride the stones and wrap around if they are pushed off the board.

## Controls

- Drag to orbit (3D Moody View); pinch or scroll to zoom
- **3D / Top** toggles isometric and tactical cameras
- Tap a reachable tile to walk the shortest path
- **Undo**, **New**, **Rules**, and mute live in the top bar
- Desktop: `Q` rotate left, `R`/`E` rotate right, `U` undo

Hunt length: **Quick** 4 relics each, **Standard** 6, **Classic** 24 ÷ players.

## Stack

Vite + TypeScript + Three.js. Game rules live in `src/game/` and are covered by Vitest. All textures, icons, and audio are procedural — no CDN assets at runtime.
