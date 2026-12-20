# Crystal Frontier

A 2D fantasy match-3 puzzle adventure built with **HTML5, CSS3, JavaScript ES6, Phaser 3, and Vite**, designed for mobile and desktop browsers and ready for GitHub Pages deployment.

## Current Stage: Phase 1 — Project Foundation

- Vite + ES6 JavaScript project configured with relative `base: './'` for GitHub Pages.
- Phaser 3 integrated with responsive `FIT` + `CENTER_BOTH` scaling (`540 × 960` portrait-first canvas framed by an Emerald Valley desktop backdrop).
- Complete scene skeleton and fade transitions: `BootScene` → `PreloadScene` → `MenuScene` ↔ `GameScene`.
- Animated loading screen driven by real Phaser loader progress events.
- High-DPI procedural texture generator baking all 6 accessible crystal types (unique color, silhouette, and rune symbol).
- Versioned `SaveManager` (`localStorage`), strict 13-state `GameStateMachine`, and synthesized `AudioManager`.
- Accessible DOM overlay for Menu, HUD, Pause, and Settings (`Sound`, `Music`, `Reduced Motion`).

> Full match-3 swap, gravity, special crystal, and cascade logic are intentionally deferred to Phases 2–3.

## Installation & Commands

```bash
npm install
npm run dev      # Start local dev server (http://localhost:3000)
npm test         # Run unit tests for core systems
npm run lint     # Check syntax/types with TypeScript
npm run build    # Build production bundle into dist/
npm run preview  # Preview the production dist/ build locally
```

## Project Structure

- `index.html` — Viewport, mobile safe-area meta, Google Fonts, and game shell containers.
- `vite.config.ts` — Vite build config with relative base path for GitHub Pages.
- `src/main.js` — Bootstraps Phaser 3, wires shared services, and aligns the overlay to the canvas.
- `src/data/config.js` — Board dimensions, 6 crystal definitions, palette tokens, scene keys, reward defaults, and boosters.
- `src/data/worlds.js` — Definitions for Worlds 1–5 (World 1: Emerald Valley active for V1.0).
- `src/data/levels.js` — Foundation Level 1 configuration.
- `src/systems/GameStateMachine.js` — Strict 13-state FSM (`IDLE`-only swap guard).
- `src/systems/SaveManager.js` — Versioned `localStorage` persistence with corruption recovery.
- `src/systems/CrystalTextureFactory.js` — Procedural Phaser texture baker for crystals, board cells, and glow motes.
- `src/audio/AudioManager.js` — Web Audio synthesized chimes with mobile unlock and toggle support.
- `src/scenes/BootScene.js` — Initializes saved settings and launches `PreloadScene`.
- `src/scenes/PreloadScene.js` — Loading screen, image loading, and texture baking.
- `src/scenes/MenuScene.js` — Emerald Valley backdrop, ambient fireflies, and Play/Settings entry.
- `src/scenes/GameScene.js` — Responsive 8×8 board preview with tap-to-inspect crystals and Pause/Menu transitions.
- `src/ui/OverlayManager.js` — Accessible keyboard/touch DOM UI synced over the Phaser canvas.
- `src/styles/main.css` — Responsive portrait-first layout, desktop framing, and safe-area styling.
- `public/assets/` — Placeholder folder hierarchy ready for future image, audio, and font assets.
- `tests/foundation.test.js` — Native Node unit tests for core configuration, state machine, and save persistence.
