(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  class CoralPlacement {
    constructor(options = {}) {
      this.canvas = options.canvas || null;
      this.damagedReef = options.damagedReef;
      this.coralSelection = options.coralSelection;
      this.isPausedFn = options.isPausedFn || (() => false);
      this.onSpawnBubble = options.onSpawnBubble || null;
      this.onProgressChange = options.onProgressChange || null;
      this.onFeedback = options.onFeedback || null;
      this.onPlacementOutcome = options.onPlacementOutcome || null;

      this.time = 0;
      this.pointerX = 0;
      this.pointerY = 0;
      this.isPointerOnCanvas = false;
      this.hoverSlot = null;

      this._pendingCardDrag = null;
      this._canvasPointerDown = null;
      this.isDragging = false;
      this.dragSpeciesId = null;

      this.particles = [];
      this.floatingMessages = [];

      this._onWindowPointerMove = (e) => this._handlePointerMove(e);
      this._onWindowPointerUp = (e) => this._handlePointerUp(e);
      this._onCanvasPointerDown = (e) => this._handleCanvasPointerDown(e);
      this._onCanvasPointerLeave = () => {
        this.isPointerOnCanvas = false;
        this.hoverSlot = null;
        if (this.canvas) this.canvas.style.cursor = "default";
      };

      this._bindEvents();
    }

    _bindEvents() {
      if (global && global.addEventListener) {
        global.addEventListener("pointermove", this._onWindowPointerMove);
        global.addEventListener("pointerup", this._onWindowPointerUp);
        global.addEventListener("pointercancel", this._onWindowPointerUp);
      }

      if (this.canvas && this.canvas.addEventListener) {
        this.canvas.addEventListener("pointerdown", this._onCanvasPointerDown);
        this.canvas.addEventListener("pointerleave", this._onCanvasPointerLeave);
      }
    }

    destroy() {
      if (global && global.removeEventListener) {
        global.removeEventListener("pointermove", this._onWindowPointerMove);
        global.removeEventListener("pointerup", this._onWindowPointerUp);
        global.removeEventListener("pointercancel", this._onWindowPointerUp);
      }
      if (this.canvas && this.canvas.removeEventListener) {
        this.canvas.removeEventListener("pointerdown", this._onCanvasPointerDown);
        this.canvas.removeEventListener("pointerleave", this._onCanvasPointerLeave);
      }
    }

    _toCanvasCoords(clientX, clientY) {
      if (!this.canvas || !this.canvas.getBoundingClientRect) {
        return { x: clientX, y: clientY, inside: true };
      }
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const inside =
        x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      return { x, y, inside };
    }

    startCardDrag(speciesId, event) {
      if (this.isPausedFn()) return;
      if (event && event.button !== undefined && event.button !== 0) return;

      const coords = this._toCanvasCoords(
        event ? event.clientX : 0,
        event ? event.clientY : 0
      );

      this._pendingCardDrag = {
        speciesId,
        startClientX: event ? event.clientX : 0,
        startClientY: event ? event.clientY : 0,
      };
      this.pointerX = coords.x;
      this.pointerY = coords.y;
    }

    _handleCanvasPointerDown(event) {
      if (this.isPausedFn()) return;
      if (event && event.button !== undefined && event.button !== 0) return;
      const coords = this._toCanvasCoords(event.clientX, event.clientY);
      this._canvasPointerDown = {
        x: coords.x,
        y: coords.y,
        clientX: event.clientX,
        clientY: event.clientY,
      };
      this.pointerX = coords.x;
      this.pointerY = coords.y;
      this.isPointerOnCanvas = coords.inside;
    }

    _handlePointerMove(event) {
      const coords = this._toCanvasCoords(event.clientX, event.clientY);
      this.pointerX = coords.x;
      this.pointerY = coords.y;
      this.isPointerOnCanvas = coords.inside;

      if (this._pendingCardDrag && !this.isDragging) {
        const dist = Math.hypot(
          event.clientX - this._pendingCardDrag.startClientX,
          event.clientY - this._pendingCardDrag.startClientY
        );
        if (dist >= 6) {
          this.isDragging = true;
          this.dragSpeciesId = this._pendingCardDrag.speciesId;
          this.coralSelection.select(this.dragSpeciesId);
        }
      }

      this._updateHoverSlot();
    }

    _handlePointerUp(event) {
      const coords = this._toCanvasCoords(event.clientX, event.clientY);
      this.pointerX = coords.x;
      this.pointerY = coords.y;

      if (this.isDragging && this.dragSpeciesId) {
        if (coords.inside) {
          this.tryPlaceAt(coords.x, coords.y, this.dragSpeciesId);
        }
      } else if (this._canvasPointerDown && coords.inside) {
        const moved = Math.hypot(
          event.clientX - this._canvasPointerDown.clientX,
          event.clientY - this._canvasPointerDown.clientY
        );
        if (moved <= 10) {
          const selected = this.coralSelection.getSelected();
          if (selected) {
            this.tryPlaceAt(coords.x, coords.y, selected.id);
          }
        }
      }

      this._pendingCardDrag = null;
      this._canvasPointerDown = null;
      this.isDragging = false;
      this.dragSpeciesId = null;
      this._updateHoverSlot();
    }

    _updateHoverSlot() {
      if (!this.isPointerOnCanvas || !this.damagedReef) {
        this.hoverSlot = null;
        if (this.canvas) this.canvas.style.cursor = "default";
        return;
      }

      const activeSpeciesId = this.getActiveSpeciesId();
      const directSlot = this.damagedReef.findSlotNear(
        this.pointerX,
        this.pointerY,
        22
      );
      const matchingSlot = activeSpeciesId
        ? this.damagedReef.findNearestEmptySlot(
            this.pointerX,
            this.pointerY,
            48,
            activeSpeciesId
          )
        : null;

      this.hoverSlot =
        directSlot ||
        matchingSlot ||
        this.damagedReef.findSlotNear(this.pointerX, this.pointerY, 34);

      if (this.canvas) {
        if (this.isDragging) {
          this.canvas.style.cursor = "grabbing";
        } else if (this.hoverSlot && this.hoverSlot.plantedCoral === null) {
          this.canvas.style.cursor = "pointer";
        } else {
          this.canvas.style.cursor = "default";
        }
      }
    }

    getActiveSpeciesId() {
      if (this.isDragging && this.dragSpeciesId) {
        return this.dragSpeciesId;
      }
      const selected = this.coralSelection.getSelected();
      return selected ? selected.id : null;
    }

    tryPlaceAt(x, y, speciesId) {
      if (!speciesId || !this.damagedReef || !this.coralSelection) {
        return { ok: false, reason: "invalid_state" };
      }

      if (this.isPausedFn()) {
        this._spawnMessage(x, y - 16, "Paused — resume to plant", "#ffd166");
        return { ok: false, reason: "paused" };
      }

      // Direct hit check prevents overlapping occupied spots or skipping across mixed slots
      const directSlot = this.damagedReef.findSlotNear(x, y, 22);
      if (directSlot && directSlot.plantedCoral !== null) {
        this.damagedReef.triggerSlotFeedback(directSlot.id, "incorrect", 0.75);
        this._spawnMismatchEffect(directSlot.x, directSlot.y - 6);
        this._spawnMessage(
          directSlot.x,
          directSlot.y - 28,
          "✕ Spot already planted!",
          "incorrect"
        );
        if (this.onFeedback) {
          this.onFeedback({
            type: "incorrect",
            message: "Cannot overlap — this spot already has a planted coral.",
          });
        }
        return { ok: false, reason: "occupied", slot: directSlot };
      }

      if (directSlot && directSlot.requiredSpecies !== speciesId) {
        return this._rejectMismatch(directSlot);
      }

      const matchingSlot = this.damagedReef.findNearestEmptySlot(
        x,
        y,
        52,
        speciesId
      );

      if (!matchingSlot) {
        const nearbySlot = this.damagedReef.findSlotNear(x, y, 42);
        if (nearbySlot && nearbySlot.plantedCoral === null) {
          return this._rejectMismatch(nearbySlot);
        }
        if (nearbySlot && nearbySlot.plantedCoral !== null) {
          this._spawnMessage(
            nearbySlot.x,
            nearbySlot.y - 28,
            "✕ Spot already planted!",
            "incorrect"
          );
          return { ok: false, reason: "occupied", slot: nearbySlot };
        }
        return { ok: false, reason: "no_slot_nearby" };
      }

      if (this.coralSelection.getCount(speciesId) <= 0) {
        const speciesMeta = this.coralSelection
          .getItems()
          .find((item) => item.id === speciesId);
        const label = speciesMeta ? speciesMeta.shortName : speciesId;
        this.damagedReef.triggerSlotFeedback(matchingSlot.id, "incorrect", 0.75);
        this._spawnMessage(
          matchingSlot.x,
          matchingSlot.y - 28,
          `✕ No ${label} left`,
          "incorrect"
        );
        if (this.onFeedback) {
          this.onFeedback({
            type: "incorrect",
            message: `No ${label} Coral left in inventory.`,
          });
        }
        return { ok: false, reason: "empty_stock" };
      }

      const result = this.damagedReef.plantCoral(matchingSlot.id, speciesId);
      if (!result.ok) {
        if (result.reason === "overlap" || result.reason === "occupied") {
          this.damagedReef.triggerSlotFeedback(matchingSlot.id, "incorrect", 0.75);
          this._spawnMessage(
            matchingSlot.x,
            matchingSlot.y - 28,
            "✕ Overlapping placement!",
            "incorrect"
          );
        }
        return result;
      }

      const plantedSpecies = result.slot.species || result.section.species;
      this.coralSelection.consumeById(speciesId);
      this._spawnRestorationEffect(
        matchingSlot.x,
        matchingSlot.y - 8,
        plantedSpecies
      );

      const progress = this.damagedReef.getProgress();
      if (progress.remaining === 0) {
        this._spawnMessage(
          matchingSlot.x,
          matchingSlot.y - 34,
          "✓ Reef 100% Restored!",
          "correct"
        );
      } else if (result.sectionRestored) {
        this._spawnMessage(
          matchingSlot.x,
          matchingSlot.y - 32,
          `✓ ${result.section.name} Restored!`,
          "correct"
        );
      } else {
        this._spawnMessage(
          matchingSlot.x,
          matchingSlot.y - 30,
          `✓ +${plantedSpecies.shortName}`,
          "correct"
        );
      }

      if (this.onFeedback) {
        this.onFeedback({
          type: "correct",
          message:
            progress.remaining === 0
              ? `Correct match! ${plantedSpecies.name} completed the reef!`
              : `Correct match! Placed ${plantedSpecies.name} in ${result.section.name}.`,
        });
      }

      if (this.onPlacementOutcome) {
        this.onPlacementOutcome({
          ok: true,
          slot: matchingSlot,
          section: result.section,
          sectionRestored: result.sectionRestored,
          progress,
        });
      }

      if (this.onProgressChange) {
        this.onProgressChange(progress);
      }

      return { ok: true, slot: matchingSlot, progress };
    }

    _rejectMismatch(slot) {
      const requiredSection = this.damagedReef
        .getSections()
        .find((s) => s.id === slot.sectionId);
      const slotSpecies = slot.species || (requiredSection && requiredSection.species);
      const reqName = slotSpecies ? slotSpecies.shortName : slot.requiredSpecies;
      const reqFullName = slotSpecies ? slotSpecies.name : reqName;

      this.damagedReef.triggerSlotFeedback(slot.id, "incorrect", 0.9);
      this._spawnMismatchEffect(slot.x, slot.y - 6);
      this._spawnMessage(slot.x, slot.y - 30, `✕ Needs ${reqName}`, "incorrect");

      if (this.onFeedback) {
        this.onFeedback({
          type: "incorrect",
          message: `Incorrect species — ${
            requiredSection ? requiredSection.name : "this spot"
          } requires ${reqFullName}.`,
        });
      }

      if (this.onPlacementOutcome) {
        this.onPlacementOutcome({
          ok: false,
          reason: "mismatch",
          requiredSpecies: slot.requiredSpecies,
        });
      }

      return {
        ok: false,
        reason: "mismatch",
        requiredSpecies: slot.requiredSpecies,
      };
    }

    cancelDrag() {
      this._pendingCardDrag = null;
      this._canvasPointerDown = null;
      this.isDragging = false;
      this.dragSpeciesId = null;
      this.hoverSlot = null;
      if (this.canvas) {
        this.canvas.style.cursor = "default";
      }
    }

    reset() {
      this.cancelDrag();
      this.particles = [];
      this.floatingMessages = [];
    }

    _spawnRestorationEffect(x, y, species) {
      if (this.particles.length > 100) {
        this.particles.splice(0, this.particles.length - 100);
      }
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
        const speed = 28 + Math.random() * 46;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          radius: 2.1 + Math.random() * 2.4,
          life: 0,
          maxLife: 0.58 + Math.random() * 0.3,
          color: i % 3 === 0 ? species.accentColor : i % 2 === 0 ? "#4ade80" : "#86efac",
        });
      }

      if (this.onSpawnBubble) {
        for (let i = 0; i < 3; i++) {
          this.onSpawnBubble(x + (i - 1) * 7, y - 4, {
            radius: 3 + Math.random() * 2.5,
            speed: 55 + Math.random() * 25,
          });
        }
      }
    }

    _spawnMismatchEffect(x, y) {
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + Math.random() * 0.25;
        const speed = 22 + Math.random() * 34;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 8,
          radius: 2 + Math.random() * 2,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.2,
          color: i % 2 === 0 ? "#ef4444" : "#fca5a5",
        });
      }
    }

    _spawnMessage(x, y, text, variant = "info") {
      this.floatingMessages.push({
        x,
        y,
        text,
        variant,
        life: 0,
        maxLife: 1.35,
      });
    }

    update(dt) {
      this.time += dt;
      if (this.isPointerOnCanvas) {
        this._updateHoverSlot();
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy -= 14 * dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
        }
      }

      for (let i = this.floatingMessages.length - 1; i >= 0; i--) {
        const msg = this.floatingMessages[i];
        msg.life += dt;
        msg.y -= 24 * dt;
        if (msg.life >= msg.maxLife) {
          this.floatingMessages.splice(i, 1);
        }
      }
    }

    getRenderState() {
      return {
        selectedSpeciesId: this.getActiveSpeciesId(),
        hoverSlotId: this.hoverSlot ? this.hoverSlot.id : null,
        activeSpeciesId: this.getActiveSpeciesId(),
        isDragging: this.isDragging,
      };
    }

    render(ctx) {
      // 1. Restoration sparkle particles
      ctx.save();
      for (const p of this.particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. Dragged coral ghost following cursor over canvas
      if (
        this.isDragging &&
        this.dragSpeciesId &&
        this.isPointerOnCanvas &&
        typeof CoralBuilder.drawCoralSpecimen === "function"
      ) {
        const hasStock = this.coralSelection.getCount(this.dragSpeciesId) > 0;
        const snapSlot =
          this.hoverSlot &&
          this.hoverSlot.plantedCoral === null &&
          this.hoverSlot.requiredSpecies === this.dragSpeciesId
            ? this.hoverSlot
            : null;

        const drawX = snapSlot ? snapSlot.x : this.pointerX;
        const drawY = snapSlot ? snapSlot.y + 2 : this.pointerY + 12;

        ctx.save();
        if (!hasStock) {
          ctx.globalAlpha = 0.4;
        }
        CoralBuilder.drawCoralSpecimen(
          ctx,
          this.dragSpeciesId,
          drawX,
          drawY,
          snapSlot ? 1.08 : 1.0,
          this.time,
          snapSlot ? 0.92 : 0.85
        );
        ctx.restore();
      }

      // 3. Floating placement feedback pills (green for correct, red for incorrect)
      ctx.save();
      ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const msg of this.floatingMessages) {
        const alpha = Math.max(0, 1 - msg.life / msg.maxLife);
        const textWidth = ctx.measureText(msg.text).width;
        const pillW = Math.ceil(textWidth + 18);
        const pillH = 24;
        const isCorrect = msg.variant === "correct";
        const isIncorrect = msg.variant === "incorrect";

        ctx.globalAlpha = alpha;
        ctx.fillStyle = isCorrect
          ? "rgba(20, 83, 45, 0.9)"
          : isIncorrect
          ? "rgba(127, 29, 29, 0.92)"
          : "rgba(5, 32, 52, 0.85)";
        ctx.strokeStyle = isCorrect
          ? "#4ade80"
          : isIncorrect
          ? "#ef4444"
          : "#ffd166";
        ctx.lineWidth = 1.4;

        ctx.beginPath();
        ctx.roundRect(msg.x - pillW / 2, msg.y - pillH / 2, pillW, pillH, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isCorrect
          ? "#dcfce7"
          : isIncorrect
          ? "#fee2e2"
          : "#fff3c4";
        ctx.fillText(msg.text, msg.x, msg.y + 0.5);
      }
      ctx.restore();
    }
  }

  CoralBuilder.CoralPlacement = CoralPlacement;
})(window);
