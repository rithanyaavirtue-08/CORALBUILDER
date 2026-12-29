# CORAL BUILDER

An interactive underwater coral-reef building game built with HTML5 Canvas, CSS, and modular JavaScript.

## Phase 1 — Project Setup

- **HTML & CSS structure** (`index.html`, `css/style.css`): Full-viewport responsive canvas container and glassmorphic HUD overlay with live FPS display and pause/resume controls.
- **Game Loop** (`js/game.js`, `js/main.js`): HiDPI-aware `<canvas>` setup, `requestAnimationFrame` loop with clamped delta time (`dt`), resize handling, and `Space` / button pause toggling.
- **Underwater Background** (`js/background.js`, `js/config.js`): Animated ocean depth gradient, shimmering water surface, swaying volumetric light rays, drifting plankton, rising bubbles, distant reef silhouettes, sandy seabed, and swaying kelp.

## Project Structure

```text
CORALBUILDER/
├── index.html
├── README.md
├── css/
│   └── style.css
└── js/
    ├── config.js
    ├── background.js
    ├── game.js
    └── main.js
```

## Running Locally

Open `index.html` directly in a browser, or serve the folder locally:

```bash
python -m http.server 8080
```

Then visit `http://localhost:8080`.
