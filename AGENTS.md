# Asteroids — AGENTS.md

## Project
Vanilla JS HTML5 Canvas Asteroids clone. Single-file game logic in `game.js`; `index.html` is the entry point (loads `game.js` via `<script src="game.js">`).

## Run
- Open `index.html` directly in a browser (double-click), or
- `npx serve .` → `http://localhost:3000`

## Constraints (verify before changing)
- No `package.json`, no dependencies, no bundler, no build step, no tests, no lint, no CI.
- Do not add frameworks or build tools — keep it dependency-free vanilla JS.
- Canvas is fixed 800×600 (`W = 800`, `H = 600` in `game.js`).
- World is toroidal: objects wrap across screen edges (`wrap()`).
- UI strings are in Spanish (SCORE, NIVEL, GAME OVER, etc.) — keep new user-facing strings in Spanish.
- Game states: `playing` | `dead` | `gameover`. Space restarts on gameover.
- Game loop: `requestAnimationFrame`, `dt` clamped to 0.05 s (`Math.min((ts - lastTime)/1000, 0.05)`).

## Architecture / entry points
- `index.html` → `<script src="game.js">` → `initGame()` + `requestAnimationFrame(loop)`
- `game.js` contains everything: input handling, `Bullet`, `Asteroid`, `Ship`, `Particle`, game state, `update()`, `draw()`, `loop()`.
- Globals: `ship`, `bullets`, `asteroids`, `particles`, `score`, `lives`, `level`, `state`.
- Constants live at the top of `game.js`: `RADII`, `SPEEDS`, `POINTS` (by asteroid size 1–3).
