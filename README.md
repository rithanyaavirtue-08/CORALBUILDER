# CORAL BUILDER

An interactive underwater coral-reef building game built with HTML5 Canvas, CSS, and modular JavaScript.

## Implemented Phases

### Phase 1 — Project Setup
- **HTML & CSS structure** (`index.html`, `css/style.css`): Full-viewport responsive canvas container and glassmorphic HUD overlay with live FPS display and pause/resume controls.
- **Game Loop** (`js/game.js`, `js/main.js`): HiDPI-aware `<canvas>` setup, `requestAnimationFrame` loop with clamped delta time (`dt`), resize handling, and `Space` / button pause toggling.

### Phase 2 — Underwater Coral Reef Environment
- **Ocean Backdrop** (`js/background.js`): Multi-stop ocean depth gradient, shimmering water surface, caustic light bands, swaying volumetric sunlight rays, distant reef silhouettes, and twinkling drifting plankton.
- **Seabed, Rocks, Sea Plants & Corals** (`js/seabed.js`, `js/config.js`): Sculpted sandy seabed with pebbles and ripples, mossy reef boulders, swaying kelp ribbons, seagrass tufts, glowing sea anemones, and colorful staghorn, brain, tube, and sea-fan corals.
- **Bubbles** (`js/bubbles.js`): Ambient rising bubbles plus continuous bubble streams emitted from rock crevices and tube corals.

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
    ├── seabed.js
    ├── bubbles.js
    ├── game.js
    └── main.js
```

## Running Locally

Open `index.html` directly in a browser, or serve the folder locally:

```bash
python -m http.server 4173 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:4173`.
