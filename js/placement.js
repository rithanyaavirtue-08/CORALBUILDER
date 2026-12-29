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
      const matchingSlot = activeSpeciesId
        ? this.damagedReef.findNearestEmptySlot(
            this.pointerX,
            this.pointerY,
            48,
            activeSpeciesId
          )
        : null;

      this.hoverSlot =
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

      const matchingSlot = this.damagedReef.findNearestEmptySlot(
        x,
        y,
        52,
        speciesId
      );

      if (!matchingSlot) {
        const nearbySlot = this.damagedReef.findSlotNear(x, y, 42);
        if (nearbySlot && nearbySlot.plantedCoral === null) {
          const requiredSection = this.damagedReef
            .getSections()
            .find((s) => s.id === nearbySlot.sectionId);
          const reqName = requiredSection
            ? requiredSection.species.shortName
            : nearbySlot.requiredSpecies;
          this._spawnMessage(
            nearbySlot.x,
            nearbySlot.y - 26,
            `Needs ${reqName}!`,
            "#ff8a7a"
          );
          return { ok: false, reason: "mismatch", requiredSpecies: nearbySlot.requiredSpecies };
        }
        return { ok: false, reason: "no_slot_nearby" };
      }

      if (this.coralSelection.getCount(speciesId) <= 0) {
        const speciesMeta = this.coralSelection
          .getItems()
          .find((item) => item.id === speciesId);
        const label = speciesMeta ? speciesMeta.shortName : speciesId;
        this._spawnMessage(
          matchingSlot.x,
          matchingSlot.y - 26,
          `No ${label} left!`,
          "#ff8a7a"
        );
        return { ok: false, reason: "empty_stock" };
      }

      const result = this.damagedReef.plantCoral(matchingSlot.id, speciesId);
      if (!result.ok) {
        return result;
      }

      this.coralSelection.consumeById(speciesId);
      this._spawnRestorationEffect(
        matchingSlot.x,
        matchingSlot.y - 8,
        result.section.species
      );

      const progress = this.damagedReef.getProgress();
      if (progress.remaining === 0) {
        this._spawnMessage(
          matchingSlot.x,
          matchingSlot.y - 34,
          "Reef 100% Restored!",
          "#9effd6"
        );
      } else if (result.sectionRestored) {
        this._spawnMessage(
          matchingSlot.x,
          matchingSlot.y - 32,
          `${result.section.name} Restored!`,
          "#9effd6"
        );
      } else {
        this._spawnMessage(
          matchingSlot.x,
          matchingSlot.y - 28,
          `+${result.section.species.shortName}`,
          result.section.species.accentColor
        );
      }

      if (this.onProgressChange) {
        this.onProgressChange(progress);
      }

      return { ok: true, slot: matchingSlot, progress };
    }

    _spawnRestorationEffect(x, y, species) {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
        const speed = 26 + Math.random() * 44;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          radius: 2 + Math.random() * 2.4,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.3,
          color: i % 2 === 0 ? species.accentColor : "#9effd6",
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

    _spawnMessage(x, y, text, color = "#e9fbff") {
      this.floatingMessages.push({
        x,
        y,
        text,
        color,
        life: 0,
        maxLife: 1.25,
      });
    }

    update(dt) {
      this.time += dt;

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

      // 3. Floating placement feedback messages
      ctx.save();
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const msg of this.floatingMessages) {
        const alpha = Math.max(0, 1 - msg.life / msg.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "rgba(4, 24, 40, 0.72)";
        ctx.fillText(msg.text, msg.x + 1, msg.y + 1);
        ctx.fillStyle = msg.color;
        ctx.fillText(msg.text, msg.x, msg.y);
      }
      ctx.restore();
    }
  }

  CoralBuilder.CoralPlacement = CoralPlacement;
})(window);
