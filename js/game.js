(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;
  const UnderwaterBackground = CoralBuilder.UnderwaterBackground;

  class Game {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.onFpsUpdate = options.onFpsUpdate || null;
      this.onPauseChange = options.onPauseChange || null;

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
    }

    start() {
      if (this.isRunning) return;
      this.isRunning = true;
      this.lastTimestamp = performance.now();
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

      // Phase 2+ hook: update corals, marine life, and water health simulation here.
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // 1. Animated underwater environment
      this.background.render(ctx);

      // 2. Phase 2+ hook: render placed corals, reef grid, and marine creatures here.

      // 3. Pause overlay badge rendered directly on canvas if paused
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
