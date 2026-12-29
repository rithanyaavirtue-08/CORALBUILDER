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
  const OceanCurrentSystem = CoralBuilder.OceanCurrentSystem;
  const ObstacleSystem = CoralBuilder.ObstacleSystem;
  const ProgressionManager = CoralBuilder.ProgressionManager;
  const ReefLife = CoralBuilder.ReefLife || null;

  class Game {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.soundManager = options.soundManager || null;
      this.onFpsUpdate = options.onFpsUpdate || null;
      this.onPauseChange = options.onPauseChange || null;
      this.onCoralSelect = options.onCoralSelect || null;
      this.onProgressChange = options.onProgressChange || null;
      this.onFeedback = options.onFeedback || null;
      this.onStateChange = options.onStateChange || null;
      this.onLevelComplete = options.onLevelComplete || null;
      this.onCurrentChange = options.onCurrentChange || null;
      this.onTimerChange = options.onTimerChange || null;
      this.onTimeUp = options.onTimeUp || null;
      this.onDefeat = options.onDefeat || null;

      this.width = 0;
      this.height = 0;
      this.dpr = 1;

      this.isRunning = false;
      this.isPaused = false;
      this.isMenuOpen = Boolean(options.startInMenu);
      this.rafId = null;
      this.lastTimestamp = 0;

      this._fpsTimer = 0;
      this._fpsFrames = 0;
      this._lastCurrentLabel = "";
      this._lastTimerSecond = null;

      this.resize();
      this.background = new UnderwaterBackground(this.width, this.height);
      this.seabed = new SeabedEnvironment(this.width, this.height);
      this.reefLife = ReefLife
        ? new ReefLife(this.width, this.height, () => this.seabed.getSeabedTopY())
        : null;
      this.oceanCurrent = new OceanCurrentSystem(this.width, this.height);
      this.obstacles = new ObstacleSystem(
        this.width,
        this.height,
        () => this.seabed.getSeabedTopY()
      );
      this.progression = new ProgressionManager();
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
          if (this.soundManager && !this.isMenuOpen && !this.isPaused) {
            this.soundManager.playBubble();
          }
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
        isPausedFn: () =>
          this.isPaused ||
          this.isMenuOpen ||
          this.progression.isLevelComplete ||
          this.progression.isTimeUp ||
          this.progression.isDefeated,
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
        onPlacementOutcome: (outcome) => {
          this._handlePlacementOutcome(outcome);
        },
      });

      this.startLevel(1, { resetTotalScore: true });
    }

    _handlePlacementOutcome(outcome) {
      if (outcome.ok) {
        const isLevelComplete = outcome.progress.remaining === 0;
        this.progression.recordCorrect({
          sectionRestored: outcome.sectionRestored,
          isLevelComplete,
        });
        if (this.reefLife && outcome.progress.total > 0) {
          this.reefLife.setRestoredRatio(
            outcome.progress.restored / outcome.progress.total
          );
        }
        if (this.soundManager) {
          if (outcome.sectionRestored && !isLevelComplete) {
            this.soundManager.playSectionRestored();
          } else if (!isLevelComplete) {
            this.soundManager.playSuccess();
          }
        }

        if (!isLevelComplete && this._hasMissingRequiredCorals()) {
          this.progression.triggerDefeat("out_of_corals");
          this._emitStateChange();
          if (this.onDefeat) {
            this.onDefeat(this.getGameSnapshot());
          }
          return;
        }

        this._emitStateChange();

        if (isLevelComplete && this.onLevelComplete) {
          this.onLevelComplete(this.getGameSnapshot());
        }
      } else if (outcome.reason === "mismatch") {
        const res = this.progression.recordIncorrect();
        this._emitStateChange();
        if (res.defeated && this.onDefeat) {
          this.onDefeat(this.getGameSnapshot());
        }
      }
    }

    _hasMissingRequiredCorals() {
      const needed = new Map();
      for (const slot of this.damagedReef.getEmptySlots()) {
        needed.set(
          slot.requiredSpecies,
          (needed.get(slot.requiredSpecies) || 0) + 1
        );
      }
      for (const [speciesId, countNeeded] of needed.entries()) {
        if (this.coralSelection.getCount(speciesId) < countNeeded) {
          return true;
        }
      }
      return false;
    }

    getGameSnapshot() {
      return this.progression.getSnapshot(
        this.damagedReef.getProgress(),
        this.coralSelection.getInventorySummary()
      );
    }

    _emitStateChange() {
      const snapshot = this.getGameSnapshot();
      if (this.onProgressChange) {
        this.onProgressChange(this.damagedReef.getProgress());
      }
      if (this.onTimerChange) {
        const displaySeconds = snapshot.hasTimer
          ? snapshot.timeRemaining
          : snapshot.elapsedSeconds;
        this.onTimerChange(displaySeconds, snapshot.hasTimer);
      }
      if (this.onStateChange) {
        this.onStateChange(snapshot);
      }
    }

    startLevel(levelId, options = {}) {
      if (!this.progression.startLevel(levelId, options)) {
        return false;
      }

      const levelConfig = this.progression.getLevelConfig(levelId);
      this.damagedReef.loadSections(levelConfig.sections, {
        enabled: Boolean(levelConfig.hasShiftingSections),
        ...(levelConfig.shiftConfig || {}),
      });
      this.coralSelection.resetCounts(levelConfig.coralCounts);
      this.oceanCurrent.configure(
        Boolean(levelConfig.hasCurrents),
        levelConfig.current || null
      );
      this.obstacles.configure(
        Boolean(levelConfig.hasObstacles),
        levelConfig.obstacleCount || 0,
        {
          includeMantas: Boolean(levelConfig.includeMantas),
          deepPatrol: Boolean(levelConfig.deepPatrol),
        }
      );
      this.placement.reset();
      if (this.reefLife) {
        this.reefLife.setRestoredRatio(0);
      }
      this.input.clear();
      this.setPaused(false);

      this.diver.x = this.width * 0.5;
      this.diver.y = this.height * 0.48;
      this.diver.resetMotion();
      this.diver.clampToBounds(this._getWorldBounds());

      this._lastCurrentLabel = "";
      this._lastTimerSecond =
        this.progression.timeRemaining !== null
          ? Math.ceil(this.progression.timeRemaining)
          : 0;
      if (this.onCurrentChange) {
        this.onCurrentChange(this.oceanCurrent.getForce(), levelConfig.hasCurrents);
      }
      this._emitStateChange();
      return true;
    }

    unlockAndStartNextLevel() {
      const nextId = this.progression.currentLevelId + 1;
      if (!this.progression.isLevelUnlocked(nextId)) {
        return false;
      }
      return this.startLevel(nextId);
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
      if (this.oceanCurrent) {
        this.oceanCurrent.resize(this.width, this.height);
      }
      if (this.seabed) {
        this.seabed.resize(this.width, this.height);
      }
      if (this.reefLife && this.seabed) {
        this.reefLife.resize(
          this.width,
          this.height,
          () => this.seabed.getSeabedTopY()
        );
      }
      if (this.obstacles && this.seabed) {
        this.obstacles.resize(
          this.width,
          this.height,
          () => this.seabed.getSeabedTopY()
        );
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
      if (this.input) {
        this.input.clear();
      }
      if (paused && this.placement && this.placement.cancelDrag) {
        this.placement.cancelDrag();
      }
      if (!paused) {
        this.lastTimestamp = performance.now();
      }
      if (this.onPauseChange) {
        this.onPauseChange(this.isPaused);
      }
    }

    setMenuOpen(isOpen) {
      this.isMenuOpen = Boolean(isOpen);
      if (this.input) {
        this.input.clear();
      }
      if (this.isMenuOpen && this.placement && this.placement.cancelDrag) {
        this.placement.cancelDrag();
      }
      if (!this.isMenuOpen) {
        this.lastTimestamp = performance.now();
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
      this.oceanCurrent.update(dt);
      this.seabed.update(dt);
      if (this.reefLife) {
        this.reefLife.update(dt, this.oceanCurrent.getForce());
      }

      if (this.isMenuOpen) {
        this.bubbles.update(dt);
        return;
      }

      this.damagedReef.update(dt);

      const currentForce = this.oceanCurrent.getForce();
      if (this.oceanCurrent.enabled && currentForce.directionLabel !== this._lastCurrentLabel) {
        this._lastCurrentLabel = currentForce.directionLabel;
        if (this.onCurrentChange) {
          this.onCurrentChange(currentForce, true);
        }
      }

      const timerTick = this.progression.updateTimer(dt);
      if (timerTick.active) {
        const displaySecond = timerTick.hasCountdown
          ? Math.ceil(timerTick.timeRemaining)
          : Math.floor(timerTick.elapsedSeconds);
        const timerValue = timerTick.hasCountdown
          ? timerTick.timeRemaining
          : timerTick.elapsedSeconds;

        if (displaySecond !== this._lastTimerSecond) {
          this._lastTimerSecond = displaySecond;
          if (this.onTimerChange) {
            this.onTimerChange(timerValue, timerTick.hasCountdown);
          }
        }
        if (timerTick.expired) {
          this._emitStateChange();
          const snapshot = this.getGameSnapshot();
          if (this.onTimeUp) {
            this.onTimeUp(snapshot);
          }
          if (this.onDefeat) {
            this.onDefeat(snapshot);
          }
        }
      }

      if (
        !this.progression.isLevelComplete &&
        !this.progression.isDefeated &&
        !this.progression.isTimeUp
      ) {
        this.diver.update(
          dt,
          this.input.getMovementVector(),
          this._getWorldBounds(),
          currentForce
        );
        this.obstacles.update(dt, currentForce);
        const hitResult = this.obstacles.checkDiverCollision(this.diver);
        if (hitResult.hit) {
          const hitOutcome = this.progression.recordObstacleHit();
          this._emitStateChange();

          if (this.onFeedback) {
            const label =
              hitResult.obstacle.kind === "manta"
                ? "⚡ Manta glide! Watch the reef!"
                : hitResult.obstacle.kind === "jellyfish"
                ? "⚡ Jellyfish nudge! Swim clear!"
                : "⚡ Urchin bump! Watch the current!";
            this.onFeedback({ type: "incorrect", message: label });
          }

          if (hitOutcome.defeated && this.onDefeat) {
            this.onDefeat(this.getGameSnapshot());
          }
        }
      } else {
        this.obstacles.update(dt, currentForce);
      }

      this.bubbles.update(dt);
      this.placement.update(dt);
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // 1. Ocean depth gradient, surface shimmer, light rays, distant ridges, plankton
      this.background.render(ctx, this.seabed.getSeabedTopY());

      // 2. Flowing ocean current streamlines & eddies (Level 2+)
      this.oceanCurrent.render(ctx);

      // 3. Sculpted seabed, rocks, sea plants, and colorful reef corals
      this.seabed.render(ctx);

      // 3b. Swimming reef fish and shimmering water particles
      if (this.reefLife) {
        this.reefLife.render(ctx);
      }

      // 4. Damaged reef sections, empty placement areas, & newly planted corals
      this.damagedReef.render(ctx, this.placement.getRenderState());

      // 5. Moving underwater obstacles (jellyfish & spiky urchins)
      this.obstacles.render(ctx);

      // 6. Cute underwater diver character
      this.diver.render(ctx);

      // 6. Ambient, vent-emitted, and diver regulator rising bubbles
      this.bubbles.render(ctx);

      // 7. Drag ghost preview, restoration sparkles, and placement feedback
      this.placement.render(ctx);

      // 8. Pause overlay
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
