# TASK 2: Polish pass on the existing Labyrinth iPad game (do NOT start over)

The game in this directory already works: Vite + TS + Three.js, 24/24 vitest tests pass, build passes. Keep all existing gameplay and visuals working. Make these additions/fixes, then verify.

## 1. Secret Targets for shared-screen pass-and-play (required)
- The active player's current target treasure card ("SEEK" card in the HUD) must be HIDDEN by default behind a crisp shield/cover labeled **"Hold / Tap to Peek"**.
- Hold to peek: while a finger/pointer is held down on the shield, the card is revealed; on release it hides again. Also support tap-to-peek that reveals for a short time (about 3 seconds) then auto-hides, so either gesture works.
- Add a game-setup option in the menu: **Secret Targets (Pass-and-Play)** [default] vs **Open Targets (Casual)**. Give the toggle `data-testid="targets-mode"` (or buttons `data-testid="targets-secret"` / `data-testid="targets-open"`). Give the shield `data-testid="peek-shield"` and the card `data-testid="target-card"`.
- In Secret mode, also hide the target whenever the turn passes to another player (including after AI turns), and when the app goes to background.
- The rest of the board stays 100% visible at all times. AI bots' targets never need to be shown.
- When a player collects a treasure, a brief reveal/announcement is fine, but don't leak the next secret target in Secret mode.

## 2. GitHub Pages hosting (required)
- The app will be hosted at https://slumberjack76.github.io/labyrinth-ipad/ . Keep Vite `base: "./"` and make sure ALL asset, manifest, icon, and service-worker paths are relative so it loads under that subpath. Check the service worker registration uses a relative URL and its scope works under /labyrinth-ipad/.
- Add `.github/workflows/deploy.yml`: on push to main, build with Node 20/22 (`npm ci`, `npm test`, `npm run build`), upload `dist` with `actions/upload-pages-artifact@v3`, deploy with `actions/deploy-pages@v4`, with `permissions: contents: read, pages: write, id-token: write` and the `github-pages` environment. Do NOT git commit or push; the owner handles git.

## 3. Visual check
- Look at your own screenshots at iPad landscape 1180x820 and portrait 820x1180 (headless Chrome /usr/bin/google-chrome with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`). In portrait the board was previously cropped at the bottom and right edges; make sure the whole 7x7 board and all 12 slide arrows fit on screen in both orientations. Keep the moody look but make sure corridors, pawns and treasure icons stay clearly readable.
- Pawns should be clearly visible and recognizable as adventurers in faction colors.

## Finish
- `npm test` and `npm run build` must pass. No console errors in headless Chrome.
- If you start a preview server, stop it before you finish (a leftover server makes this run hang).
- Print a short summary of changes and verification.
