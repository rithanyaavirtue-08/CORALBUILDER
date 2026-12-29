# CORAL BUILDER

An interactive underwater coral-reef restoration game built with HTML5 Canvas, CSS, and modular JavaScript.

## Game Instructions

### Objective
Swim across vibrant underwater reefs, select the right coral species (`Brain`, `Staghorn`, `Mushroom`, `Sea Fan`, and `Table Coral`), and plant them onto bleached reef placement pads until **100%** of damaged sections are restored.

### Levels & Progression
Levels unlock sequentially after completing the previous level:
1. **Level 1 — Calm Lagoon**: 5 damaged reef sections (`10` slots). No currents or obstacles; defeat occurs after `6` wrong-species placements. Restoring all sections unlocks Level 2.
2. **Level 2 — Ocean Current Challenge**: 5 mixed-species sections (`12` slots), shifting ocean currents, `4` moving jellyfish/urchin obstacles, `3` diver hearts, exact `1:1` limited coral stock, and a `105s` countdown timer.
3. **Level 3 — Grand Barrier Rescue**: Large 2-tier reef with 7 mixed-species sections (`18` slots), stronger currents, `6` moving obstacles, exact `1:1` limited stock, and a `90s` countdown timer.
4. **Level 4 — Final Reef Sanctuary**: Full sanctuary with 8 shifting reef sections (`24` slots), all 5 coral species, `8` moving obstacles (jellyfish, sea urchins, and gliding mantas), exact `1:1` limited stock, and a `120s` countdown timer.

### Victory & Defeat Conditions
- **Victory**: Restore every empty placement slot in the level to earn completion & time bonuses, view final stats (Restoration %, Score, Best Streak, Accuracy), and unlock the next level.
- **Defeat**: Occurs if the countdown timer hits `00:00` (`time_up`), the diver loses all `3` hearts to moving obstacles (`out_of_lives`), required coral stock runs out (`out_of_corals`), or `6` wrong-species mistakes are made on Level 1 (`too_many_mistakes`). Use **Retry Level**, **Next Level**, **Back to Level 1**, or **Main Menu** from the result modal.

## Controls

| Action | Control |
| --- | --- |
| Swim Diver | `W` `A` `S` `D` or `Arrow Keys` |
| Select Coral Species | Click a coral card or press `1`–`5` (`1` Brain, `2` Staghorn, `3` Mushroom, `4` Sea Fan, `5` Table) |
| Plant Coral | Drag a coral card onto an empty reef pad, or select a species and click directly on the pad |
| Toggle Sound On / Off | Click `Sound: On/Off` in the top HUD (or configure Music / SFX / Ambient / Volume in **Main Menu -> Sound Settings**) |
| Pause / Resume | Press `Space` or click `Pause` in the top HUD |
| Main Menu / Back | Press `Escape` or click `Menu` |
| Quick Level Switch | Click `L1`–`L4` in the top HUD or choose in **Main Menu -> Level Selection** |

## Implemented Phases

### Phase 1 — Project Setup
- **HTML & CSS structure** (`index.html`, `css/style.css`): Full-viewport responsive canvas container and glassmorphic HUD overlay with live FPS display and pause/resume controls.
- **Game Loop** (`js/game.js`, `js/main.js`): HiDPI-aware `<canvas>` setup, `requestAnimationFrame` loop with clamped delta time (`dt`), resize handling, and `Space` / button pause toggling.

### Phase 2 — Underwater Coral Reef Environment
- **Ocean Backdrop** (`js/background.js`): Multi-stop ocean depth gradient, shimmering water surface, caustic light bands, swaying volumetric sunlight rays, distant reef silhouettes, and twinkling drifting plankton.
- **Seabed, Rocks, Sea Plants & Corals** (`js/seabed.js`, `js/config.js`): Sculpted sandy seabed with pebbles and ripples, mossy reef boulders, swaying kelp ribbons, seagrass tufts, glowing sea anemones, and colorful staghorn, brain, tube, and sea-fan corals.
- **Bubbles** (`js/bubbles.js`): Ambient rising bubbles plus continuous bubble streams emitted from rock crevices and tube corals.

### Phase 3 — Diver Movement
- **Cute Underwater Diver** (`js/diver.js`): Expressive rounded diver with glossy cyan visor, blinking eyes, coral-teal wetsuit, mini oxygen tank, kicking flippers, gentle hover bobbing, swimming tilt, and regulator bubbles.
- **Swimming Controls & Boundaries** (`js/input.js`, `js/game.js`): Normalized `WASD` and Arrow-key swimming with smooth underwater acceleration, water drag, and clamping to screen edges, water surface, and seabed floor.

### Phase 4 — Coral Selection
- **Five Coral Species** (`js/config.js`, `js/coralSelection.js`): Brain Coral (`1`), Staghorn Coral (`2`), Mushroom Coral (`3`), Sea Fan (`4`), and Table Coral (`5`).
- **Selection Panel** (`index.html`, `css/style.css`): Interactive glassmorphic coral dock displaying custom coral icons, names, available counts, active selection state, and click + `1`–`5` keyboard selection.

### Phase 5 — Damaged Reef
- **Damaged Reef Sections** (`js/damagedReef.js`, `js/config.js`): Five bleached reef sections across the seabed (`West Ridge`, `Sunken Shelf`, `Center Atoll`, `Tidal Terrace`, `East Lagoon`), each containing dashed empty placement areas.
- **Species Requirements Display**: Each damaged section displays a clear badge showing which coral species it requires (`Brain`, `Staghorn`, `Mushroom`, `Sea Fan`, `Table`) along with empty slot indicators, highlighting automatically when the matching coral is selected.

### Phase 6 — Coral Placement
- **Drag-and-Drop & Click-to-Place** (`js/placement.js`, `js/coralSelection.js`): Select and drag any coral card from the selection panel onto a matching damaged reef placement area, or select a coral (`1`–`5` or click) and click directly on an empty placement pad to plant it.
- **Growth & Restoration Feedback** (`js/damagedReef.js`, `index.html`): Planted corals spring-pop into view, decrement available inventory counts, emit restoration sparkle bursts and bubbles, restore bleached reef sections, and update the live `Reef` progress pill.

### Phase 7 — Species Matching
- **Strict Species Validation** (`js/damagedReef.js`, `js/placement.js`): Only accepts the required coral species for each damaged reef section; mismatched drops or clicks are rejected without consuming coral inventory.
- **Green & Red Feedback** (`js/damagedReef.js`, `js/placement.js`, `index.html`, `css/style.css`): Correct placements show emerald-green slot ripples, green sparkle bursts, green floating pills, and a green HUD banner; incorrect placements trigger crimson-red slot shake/cross indicators, red burst particles, red floating pills, and a red HUD banner.

### Phase 8 — Ocean Current Challenges, Score & Completion Screen
- **Restoration Progress & Score** (`js/progression.js`, `index.html`): Tracks live restoration percentage, score (`+100` per match, streak bonuses, section bonuses, level clear bonus, `-15` mismatch penalty), accuracy, and best streak.
- **Completion Screen & Level Unlock** (`index.html`, `css/style.css`, `js/main.js`): Displays a completion summary modal once all required reef sections are restored, unlocking **Level 2: Ocean Current Challenge**.
- **Ocean Current Challenges** (`js/oceanCurrent.js`, `js/diver.js`, `js/config.js`): Level 2 introduces shifting underwater current streamlines and physical current drift pushing the diver across outer-reef placement slots.

### Phase 9 — Large Reef Design, Additional Coral Requirements & Countdown Timer
- **Level 3 — Grand Barrier Rescue** (`js/config.js`, `js/damagedReef.js`): Expands into a large two-tier reef with **7 damaged sections** (`18` placement slots) requiring higher quantities across all 5 coral species, combined with stronger shifting ocean currents.
- **Countdown Timer & Level Switcher** (`js/progression.js`, `js/game.js`, `js/main.js`, `index.html`, `css/style.css`): Adds a `90s` rescue countdown timer (`#timer-pill`) with warning/urgent colors, time-remaining score bonus, Time's Up retry modal, and an `L1`–`L4` level bar so Level 1 always remains playable.

### Phase 10 — Ocean Current Obstacles & Controlled Swimming
- **Moving Underwater Obstacles** (`js/obstacles.js`): Animated drifting jellyfish and rotating spiky sea urchins patrol the midwater band in Levels 2–4, applying a bounded radial bump impulse and brief cooldown shimmer on diver contact.
- **Controlled Ocean Current Physics** (`js/oceanCurrent.js`, `js/diver.js`): Adds flowing eddy swirls and smooth, bounded current drift (`maxCurrentDrift`) so the diver feels realistic water resistance while retaining full swimming authority against the current.

### Phase 11 — Advanced Placement & Anti-Overlap Validation
- **Challenging Placement Zones** (`js/config.js`, `js/damagedReef.js`): Adds elevated reef ledges and tight mixed-species zones with per-slot species requirements and narrower snap radii.
- **Anti-Overlap & Moving-Obstacle Accuracy** (`js/damagedReef.js`, `js/placement.js`): Enforces spatial spacing (`minPlacementSpacing`), blocks double-planting onto occupied slots, and prioritizes direct slot hit-testing so species matching stays exact even while obstacles patrol.

### Phase 12 — Time, Score, Coral Inventory & Live Restoration HUD
- **Always-Visible Live Metrics** (`js/progression.js`, `js/coralSelection.js`, `js/game.js`, `js/main.js`, `index.html`):
  - Displays live **Time** (`Time: MM:SS` on untimed levels, countdown `Left: MM:SS` on timed levels), **Score**, **Remaining Coral Inventory** (`Corals: N · Ltd` + per-species card counts), and **Restoration Progress** (`Reef: X/N (%)` + progress bar).
  - Synchronously updates every HUD metric immediately upon each successful placement.

### Phase 13 — Level 2 Completion, Level 3 Victory & Defeat Conditions
- **Level Progression & Victory/Defeat Conditions** (`js/progression.js`, `js/game.js`, `js/main.js`, `index.html`): Completing Level 2 unlocks Level 3, and all timed levels support full Victory and Defeat screens (`time_up`, `out_of_lives`, `out_of_corals`) with replay and next-level actions.

### Phase 14 & 15 — Final Reef Environment & Advanced Coral Matching
- **Large & Lush Reef Ecosystem** (`js/background.js`, `js/seabed.js`, `js/config.js`): Enriches the underwater backdrop with distant swimming reef fish and renders all five core coral species (`brain`, `staghorn`, `mushroom`, `seaFan`, `table`) plus tube corals across the seabed.
- **Complex Species Requirements & Limited Coral Inventory** (`js/config.js`, `js/damagedReef.js`, `js/progression.js`, `js/main.js`): Expands mixed-species coral patterns across Levels 2, 3, and 4 (`Final Reef Sanctuary`, 8 sections / 24 slots) with exact 1:1 limited coral inventory (`strictInventory`).

### Phase 16 — Final Level Obstacles & Shifting Reef Sections
- **Final Level Obstacles** (`js/obstacles.js`, `js/config.js`): Level 4 (`Final Reef Sanctuary`) deploys 8 moving obstacles including gliding **Reef Mantas**, jellyfish, and sea urchins with deeper patrol clearance.
- **Shifting Reef Sections** (`js/damagedReef.js`, `js/placement.js`, `js/game.js`): Damaged reef mounds, placement slots, and planted corals in Level 4 sway smoothly in current waves while maintaining non-overlapping bounds and synchronized hover snapping.

### Phase 17 — Win & Lose System
- **Victory & Defeat Conditions Across All Levels** (`js/config.js`, `js/progression.js`, `js/game.js`): Restoring 100% of damaged sections triggers Victory (`isVictory: true`) and unlocks the next level; failure conditions trigger Defeat (`too_many_mistakes`, `time_up`, `out_of_lives`, `out_of_corals`) with clear **Retry Level**, **Next Level**, and **Back to Level 1** controls.

### Phase 18 — Main Menu, Level Selection & Sound Settings
- **Main Menu Overlay** (`js/menu.js`, `index.html`, `css/style.css`): Glassmorphic Main Menu over the live underwater reef with **Play**, **Level Selection**, **Instructions**, and **Sound Settings**, enforcing sequential level unlocks (`L1 -> L2 -> L3 -> L4`).
- **Web Audio Sound Settings** (`js/sound.js`): Synthesizes bubble clicks, placement chimes, error tones, victory/defeat cues, and ambient ocean shimmer with **SFX**, **Ambient**, and **Volume** controls.

### Phase 19 — Sound & Reef Animation
- **Background Music, Bubble & Placement Sounds** (`js/sound.js`, `js/game.js`, `js/menu.js`): Soothing looping underwater background music, throttled bubble pop SFX, shimmering coral placement chimes, section-restored flourishes, and a one-click **Sound: On/Off** HUD toggle alongside the **Music** toggle.
- **Swimming Fish, Water Particles & Restoration Animation** (`js/reefLife.js`, `js/damagedReef.js`): Adds 10 colorful animated reef fish (clownfish, blue tang, butterflyfish, damselfish) that grow livelier as reef restoration increases, 36 drifting water particles, and expanding emerald-aqua restoration waves when reef sections heal.

### Phase 20 — Final Game Testing & Polish
- **End-to-End Verification Across All Levels**: Tested diver movement (`WASD` / `Arrow Keys`), coral selection (`1`–`5` & panel cards), drag-and-drop and click-to-place species matching, anti-overlap validation, ocean currents, obstacle collisions, timers, scoring, sequential unlocking, Victory/Defeat modals, Retry/Restart, Main Menu views, and audio toggles in both Node and live headless Chrome.
- **Fixes Applied**:
  - Balanced Level 3 & Level 4 reef mound coordinates (`js/config.js`) so all 8 Level 4 sections render without overlap above the bottom HUD bar.
  - Tightened top HUD bar spacing & pill labels (`css/style.css`, `js/main.js`) so all Level 1–4 status pills and buttons fit cleanly on a single row at `1280x720` without clipping or overlapping `.coral-dock`.
  - Fixed level retry score/accuracy rollback (`js/progression.js`), removed duplicate `Back to Level 1` button on Level 1 Defeat (`js/main.js`), guarded hotkeys/pause behind open modals, added `Escape` menu toggle, cancelled active drags on pause/menu/tab-hide (`js/placement.js`, `js/game.js`), removed duplicate `resetCounts` in `js/coralSelection.js`, and resumed music properly when raising volume from `0%` (`js/sound.js`).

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
    ├── oceanCurrent.js
    ├── seabed.js
    ├── reefLife.js
    ├── damagedReef.js
    ├── obstacles.js
    ├── bubbles.js
    ├── input.js
    ├── diver.js
    ├── coralSelection.js
    ├── placement.js
    ├── progression.js
    ├── sound.js
    ├── menu.js
    ├── game.js
    └── main.js
```

## Running Locally

Open `index.html` directly in a browser, or serve the folder locally:

```bash
python -m http.server 4173 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:4173`.
