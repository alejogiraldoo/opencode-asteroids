# Asteroids — AGENTS.md

## Project
Vanilla JS HTML5 Canvas Asteroids clone. Single-file game logic in `game.js`; `index.html` is the entry point (loads `game.js` via `<script src="game.js">`).

## Run
- Open `index.html` directly in a browser (double-click), or
- `npx serve .` → `http://localhost:3000`

## Constraints (verify before changing)
- No `package.json`, no dependencies, no bundler, no build step, no tests, no lint.
- CI: solo GitHub Actions (`.github/workflows/opencode.yml` y `.github/workflows/issue-triage.yml`); no hay pipeline de build/test.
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
- `.github/workflows/issue-triage.yml` → al abrir un issue (o `workflow_dispatch` con `issue_number`), OpenCode analiza el issue y `.github/scripts/issue-triage.js` aplica etiquetas y un bloque de revisión al body.

## Issue triage
- Workflow: `.github/workflows/issue-triage.yml` (`issues.opened` y `workflow_dispatch`).
- OpenCode lee `.triage/issue.json` y escribe `.triage/result.json` (tipo, áreas, motivos, entorno y archivos).
- `.github/scripts/issue-triage.js` valida ese JSON contra listas blancas, crea/aplica etiquetas y añade el bloque `<!-- issue-triage:start -->` … `<!-- issue-triage:end -->` al body sin modificar el texto original.
- Etiquetas: `bug`, `enhancement`, `documentation`, `question`, `needs-triage`, `gameplay`, `skins`, `power-ups`, `ui`, `scoring`.
- Si la IA falla, se aplica `needs-triage` y un bloque de respaldo.
