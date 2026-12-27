# TASK: Build "Labyrinth" — high-detail, moody multiplayer iPad board game (Vite + TypeScript + Three.js PWA)

You are building a complete production web app in the current directory (/workspace/labyrinth-ipad). Work until everything below is done and verified. Do NOT git commit or push; the owner handles git.

## Goal
A classic **Ravensburger-style Labyrinth** board game as an iPad PWA (installable via Add to Home Screen, works offline after first load). Maximum visual detail and a rich, moody dark-fantasy underground dungeon atmosphere. Pass-and-play multiplayer on one iPad with optional AI bots.

## Tech
- Vite + TypeScript + Three.js. Add vitest for unit tests.
- Scripts: `"build": "tsc --noEmit && vite build"` (or vite build alone if tsc is run separately, but type errors must not exist), `"test": "vitest run"`, `"preview": "vite preview"`.
- Use a relative base (`base: "./"`) so it works anywhere.
- No external network assets at runtime (no CDN fonts/textures); everything procedural or bundled, so it works offline.

## Gameplay & Rules (complete, bug-free)
- Classic 7×7 board: 16 fixed tiles (4 corners + even rows/cols intersections) and 34 movable tiles (L-bends, T-junctions, straight corridors) + 1 spare tile. Standard Labyrinth tile counts: 12 L fixed-ish... use the classic distribution: fixed tiles include the 4 corners (L) and the 12 fixed T-junctions; movable: 13 straights, 15 L-bends, 6 T-junctions (total 34 movable + 1 spare = 35). Put the spare in the movable pool.
- 12 perimeter slide arrows (rows/cols 1, 3, 5 — i.e. odd indices 1,3,5 — on all 4 sides). Tap an arrow to push the spare tile in there; the tile pushed out becomes the new spare.
- Immediate reverse-slide lockout: cannot undo the exact opposite push from the previous turn; visually dim/lock that arrow.
- Smooth animated tile sliding; any pawn pushed off the board wraps onto the newly inserted tile on the opposite end.
- 24 distinct mystical dungeon treasures placed on tiles (the movable tiles and the 12 fixed T tiles carry treasures). Each player receives a shuffled personal target deck (configurable length: Quick = 4, Standard = 6, Classic = 24/players). Players see their current target card in a crisp pass-and-play HUD, collect a treasure when they end their move on it, and after collecting all their targets must return to their starting corner to win.
- Turn flow: (1) rotate spare tile as desired, (2) slide it in via an arrow, (3) optionally move pawn to any reachable tile (or stay), (4) check collection / win, (5) next player.
- Accurate BFS connectivity highlighting: after sliding, all reachable tiles glow with warm golden arcane runes. Tapping a reachable tile animates the pawn walking tile-by-tile along the shortest path. Also allow "Stay Here" / skipping movement.
- Pass-and-play for 2–4 players on one iPad; each slot toggleable between Human and AI Bot (Easy = random-ish legal move; Smart = heuristic that checks all 12 slides × 4 rotations to reach its target treasure or minimize distance). Customizable player names and faction colors (Crimson, Emerald, Sapphire, Amber).
- Turn banner and phase indicator ("Slide a Tile" → "Move Your Pawn") + clear spare-tile preview with Rotate Left / Rotate Right buttons (and tap-to-rotate the spare preview).
- Undo, New Game, and a Rules modal so anyone can jump right in.
- AI bots play automatically on their turn (with visible animation) and never get stuck.
- Keep game logic in pure TS modules separate from rendering so it is unit-testable.

## Visual Detail & Moody Atmosphere (Three.js)
- Deep underground stone labyrinth aesthetic: procedurally generated high-res canvas textures (albedo + bump/normal + roughness maps) for carved mossy dungeon flagstones, beveled masonry walls, ancient inlaid brass runes, and a dark obsidian/aged-wood tabletop border.
- Tiles must be real 3D geometry: raised floor slabs with walls extruded where the tile has walls, so corridors read clearly from the isometric angle.
- Atmospheric lighting: warm flickering point lights (torch sconces around the board and corners), subtle cool moonlight/ambient fill, soft shadows (`PCFSoftShadowMap`), subtle dark fog, and drifting golden dust motes / torch embers (`THREE.Points`).
- Sculpted 3D adventurer pawns (layered geometry: ornate base, cloaked figure, glowing faction lantern crystal + soft ground ring) and 3D glowing treasure artifacts/medallions on tiles with distinct custom-drawn high-contrast icons so every treasure is immediately recognizable. Collected treasures can dim.
- Camera: default dramatic 3D isometric angle, smooth touch orbit/pinch-zoom with sensible limits so you never lose the board, plus a 1-tap toggle between **3D Moody View** and **Top-Down Tactical View**.
- Procedural Web Audio API soundscape (muted until first user tap, with a mute toggle): subtle cavern ambience, heavy grinding stone slide SFX, stone footsteps, arcane chime on treasure pickup, victory chord.
- UI overlay: elegant dark fantasy HUD (parchment/brass styling), readable on iPad.

## iPad PWA polish
- `public/manifest.webmanifest`, Apple web-app meta tags, icons (generate PNG icons procedurally or as SVG), safe-area padding, ≥44px touch targets, clean responsive layout for iPad landscape (1180x820) & portrait (820x1180).
- A simple service worker for offline caching is welcome.
- `netlify.toml` with `command = "npm run build"` and `publish = "dist"`.

## Testability hooks (REQUIRED — used by automated verification)
Expose on `window.__labyrinth` an object with at least:
- `getState()`: returns a plain JSON-serializable snapshot: `{ phase, currentPlayer, players: [{name, type, pos:{r,c}, targetsLeft, collected}], board: [[{shape, rotation, fixed}]], spare: {shape, rotation}, lastSlide: {side, index} | null, reachable: [{r,c}], gameOver, winner }`.
- `screenToTile(r, c)`: returns `{x, y}` CSS pixel coordinates (relative to the viewport) of the center of board cell (r, c).
- `screenToArrow(side, index)`: returns `{x, y}` CSS pixel coordinates of the slide arrow on `side` ("top"|"bottom"|"left"|"right") for row/col `index` (1, 3, or 5).
Also give DOM elements stable identifiers: start button `data-testid="start-game"`, player slot type toggles `data-testid="slot-0-type"` etc., rotate left `data-testid="rotate-left"`, rotate right `data-testid="rotate-right"`, stay `data-testid="stay"`, view toggle `data-testid="view-toggle"`, and the menu root `data-testid="menu"`. Arrow and tile interaction happens via canvas taps at the coordinates from the hooks.

## Tests
Unit tests (vitest) for board connectivity/BFS, tile rotation, row/col shifting, pawn wrap-around, reverse-slide lockout, treasure collection and win condition.

## Finish criteria
- `npm install`, `npm test` and `npm run build` all pass cleanly.
- `dist/index.html` exists with built assets.
- Serve `dist/` (e.g. `npx vite preview --port 4173`) and load it in headless Chrome (`/usr/bin/google-chrome`, WebGL via SwiftShader: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`) at 1180x820; confirm no console errors and the menu and board render. Save screenshots of the menu and the board if you can.
- Write a short README.md (how to run, rules summary, controls).
- At the end, print a summary of what was built, test results, and any known limitations.
