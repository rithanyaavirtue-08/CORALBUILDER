(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;
  const UnderwaterBackground = CoralBuilder.UnderwaterBackground;
  const SeabedEnvironment = CoralBuilder.SeabedEnvironment;
  const BubbleSystem = CoralBuilder.BubbleSystem;
  const InputManager = CoralBuilder.InputManager;
  const Diver = CoralBuilder.Diver;
  const CoralSelection = CoralBuilder.CoralSelection;
  const DamagedReef = CoralBuilder.DamagedReef;
  const CoralPlacement = CoralBuilder.CoralPlacement;

  class Game {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.onFpsUpdate = options.onFpsUpdate || null;
      this.onPauseChange = options.onPauseChange || null;
      this.onCoralSelect = options.onCoralSelect || null;
      this.onProgressChange = options.onProgressChange || null;
      this.onFeedback = options.onFeedback || null;

      this.width = 0;
      this.height = 0;
      this.dpr = 1;

      this.isRunning = false;
      this.isPaused = false;
      this.rafId = null;
      this.lastTimestamp = 0;

      this._fpsTimer = 0;
      this._fpsFrames = 0;

      this.resize();
      this.background = new UnderwaterBackground(this.width, this.height);
      this.seabed = new SeabedEnvironment(this.width, this.height);
      this.damagedReef = new DamagedReef(
        this.width,
        this.height,
        (x) => this.seabed.getFloorYAt(x)
      );
      this.bubbles = new BubbleSystem(
        this.width,
        this.height,
        this.seabed.getBubbleEmitters()
      );
      this.input = new InputManager(global);
      this.diver = new Diver(this.width * 0.5, this.height * 0.48, {
        onSpawnBubble: (x, y, bubbleOptions) => {
          this.bubbles.spawnBubble(x, y, bubbleOptions);
        },
      });
      this.coralSelection = new CoralSelection({
        panelEl: options.coralPanelEl || null,
        onSelect: (selected) => {
          if (this.onCoralSelect) {
            this.onCoralSelect(selected);
          }
        },
        onCardPointerDown: (speciesId, event) => {
          if (this.placement) {
            this.placement.startCardDrag(speciesId, event);
          }
        },
      });
      this.placement = new CoralPlacement({
        canvas: this.canvas,
        damagedReef: this.damagedReef,
        coralSelection: this.coralSelection,
        isPausedFn: () => this.isPaused,
        onSpawnBubble: (x, y, bubbleOptions) => {
          this.bubbles.spawnBubble(x, y, bubbleOptions);
        },
        onProgressChange: (progress) => {
          if (this.onProgressChange) {
            this.onProgressChange(progress);
          }
        },
        onFeedback: (feedback) => {
          if (this.onFeedback) {
            this.onFeedback(feedback);
          }
        },
      });

      if (this.onProgressChange) {
        this.onProgressChange(this.damagedReef.getProgress());
      }
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(1, Math.floor(rect.width || window.innerWidth));
      this.height = Math.max(1, Math.floor(rect.height || window.innerHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      if (this.background) {
        this.background.resize(this.width, this.height);
      }
      if (this.seabed) {
        this.seabed.resize(this.width, this.height);
      }
      if (this.damagedReef && this.seabed) {
        this.damagedReef.resize(
          this.width,
          this.height,
          (x) => this.seabed.getFloorYAt(x)
        );
      }
      if (this.bubbles && this.seabed) {
        this.bubbles.resize(
          this.width,
          this.height,
          this.seabed.getBubbleEmitters()
        );
      }
      if (this.diver) {
        this.diver.clampToBounds(this._getWorldBounds());
      }
    }

    _getWorldBounds() {
      return {
        width: this.width,
        height: this.height,
        getFloorYAt: this.seabed ? (x) => this.seabed.getFloorYAt(x) : null,
      };
    }

    start() {
      if (this.isRunning) return;
      this.isRunning = true;
      this.lastTimestamp = performance.now();
      this.render();
      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    stop() {
      this.isRunning = false;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    setPaused(paused) {
      if (this.isPaused === paused) return;
      this.isPaused = paused;
      if (paused && this.input) {
        this.input.clear();
      }
      if (!paused) {
        this.lastTimestamp = performance.now();
      }
      if (this.onPauseChange) {
        this.onPauseChange(this.isPaused);
      }
    }

    togglePause() {
      this.setPaused(!this.isPaused);
    }

    _loop(timestamp) {
      if (!this.isRunning) return;

      const rawDt = (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;
      const dt = Math.min(Math.max(rawDt, 0), Config.loop.maxDeltaSeconds);

      this._trackFps(rawDt);

      if (!this.isPaused) {
        this.update(dt);
      }

      this.render();

      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    _trackFps(rawDt) {
      if (rawDt <= 0) return;
      this._fpsTimer += rawDt;
      this._fpsFrames += 1;

      if (this._fpsTimer >= Config.loop.fpsUpdateInterval) {
        const fps = Math.round(this._fpsFrames / this._fpsTimer);
        if (this.onFpsUpdate) {
          this.onFpsUpdate(fps);
        }
        this._fpsTimer = 0;
        this._fpsFrames = 0;
      }
    }

    update(dt) {
      this.background.update(dt);
      this.seabed.update(dt);
      this.damagedReef.update(dt);
      this.diver.update(
        dt,
        this.input.getMovementVector(),
        this._getWorldBounds()
      );
      this.bubbles.update(dt);
      this.placement.update(dt);
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // 1. Ocean depth gradient, surface shimmer, light rays, distant ridges, plankton
      this.background.render(ctx, this.seabed.getSeabedTopY());

      // 2. Sculpted seabed, rocks, sea plants, and colorful reef corals
      this.seabed.render(ctx);

      // 3. Damaged reef sections, empty placement areas, & newly planted corals
      this.damagedReef.render(ctx, this.placement.getRenderState());

      // 4. Cute underwater diver character
      this.diver.render(ctx);

      // 5. Ambient, vent-emitted, and diver regulator rising bubbles
      this.bubbles.render(ctx);

      // 6. Drag ghost preview, restoration sparkles, and placement feedback
      this.placement.render(ctx);

      // 7. Pause overlay
      if (this.isPaused) {
        this._renderPauseOverlay(ctx);
      }
    }

    _renderPauseOverlay(ctx) {
      ctx.save();
      ctx.fillStyle = "rgba(3, 20, 35, 0.36)";
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.fillStyle = "rgba(233, 251, 255, 0.92)";
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PAUSED", this.width / 2, this.height / 2);
      ctx.restore();
    }
  }

  CoralBuilder.Game = Game;
})(window);
