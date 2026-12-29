(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  class DamagedReef {
    constructor(width, height, getFloorYAt) {
      this.width = width;
      this.height = height;
      this.getFloorYAt = getFloorYAt || (() => this.height * 0.85);
      this.time = 0;

      this.catalogMap = new Map(
        (Config.coralCatalog || []).map((item) => [item.id, item])
      );

      this.sections = [];
      this.shiftingConfig = {
        enabled: false,
        ampX: 18,
        ampY: 5,
        speed: 0.78,
      };
      this._initSections();
    }

    setShifting(enabled, shiftConfig = null) {
      this.shiftingConfig = {
        enabled: Boolean(enabled),
        ampX: (shiftConfig && shiftConfig.ampX) || 18,
        ampY: (shiftConfig && shiftConfig.ampY) || 5,
        speed: (shiftConfig && shiftConfig.speed) || 0.78,
      };
      this._updatePositions();
    }

    loadSections(sectionDefs = null, shiftingOptions = null) {
      this.time = 0;
      if (shiftingOptions && shiftingOptions.enabled) {
        this.shiftingConfig = {
          enabled: true,
          ampX: shiftingOptions.ampX || 18,
          ampY: shiftingOptions.ampY || 5,
          speed: shiftingOptions.speed || 0.78,
        };
      } else {
        this.shiftingConfig.enabled = false;
      }
      this._initSections(sectionDefs);
    }

    _initSections(sectionDefs = null) {
      const defs =
        sectionDefs ||
        (Config.damagedReef && Config.damagedReef.sections) ||
        [];
      this.sections = defs.map((def) => {
        const defaultSpecies = this._resolveSpecies(def.requiredSpecies);
        const slots = (def.slots || []).map((slotDef) => {
          const reqId = slotDef.requiredSpecies || def.requiredSpecies;
          return {
            id: slotDef.id,
            sectionId: def.id,
            offsetX: slotDef.offsetX,
            offsetY: slotDef.offsetY,
            requiredSpecies: reqId,
            species: this._resolveSpecies(reqId),
            snapRadius: slotDef.snapRadius || def.snapRadius || 52,
            zoneType: slotDef.zoneType || def.zoneType || "standard",
            x: 0,
            y: 0,
            plantedCoral: null,
            feedback: null,
          };
        });

        const uniqueSpecies = new Set(slots.map((s) => s.requiredSpecies));

        return {
          id: def.id,
          name: def.name,
          xRatio: def.xRatio,
          yOffset: typeof def.yOffset === "number" ? def.yOffset : 28,
          zoneType: def.zoneType || "standard",
          requiredSpecies: def.requiredSpecies,
          species: defaultSpecies,
          isMixedSpecies: uniqueSpecies.size > 1,
          x: 0,
          y: 0,
          restoreAnim: null,
          slots,
        };
      });

      this._updatePositions();
    }

    _resolveSpecies(speciesId) {
      return (
        this.catalogMap.get(speciesId) || {
          id: speciesId,
          name: speciesId,
          shortName: speciesId,
          primaryColor: "#d8e2e8",
          accentColor: "#ffffff",
        }
      );
    }

    _updatePositions() {
      const marginX = 68;
      for (let i = 0; i < this.sections.length; i++) {
        const section = this.sections[i];
        const rawX = section.xRatio * this.width;
        let shiftX = 0;
        let shiftY = 0;

        if (this.shiftingConfig.enabled) {
          shiftX =
            Math.sin(this.time * this.shiftingConfig.speed + i * 0.95) *
            this.shiftingConfig.ampX;
          shiftY =
            Math.cos(this.time * (this.shiftingConfig.speed * 1.25) + i * 1.1) *
            this.shiftingConfig.ampY;
        }

        section.x = clamp(
          rawX + shiftX,
          marginX,
          Math.max(marginX, this.width - marginX)
        );
        section.y = this.getFloorYAt(section.x) + section.yOffset + shiftY;

        for (const slot of section.slots) {
          slot.x = section.x + slot.offsetX;
          slot.y = section.y + slot.offsetY;
        }
      }
    }

    resize(width, height, getFloorYAt) {
      this.width = width;
      this.height = height;
      if (getFloorYAt) {
        this.getFloorYAt = getFloorYAt;
      }
      this._updatePositions();
    }

    update(dt) {
      this.time += dt;
      if (this.shiftingConfig.enabled) {
        this._updatePositions();
      }
      for (const section of this.sections) {
        if (section.restoreAnim) {
          section.restoreAnim.age += dt;
          if (section.restoreAnim.age >= section.restoreAnim.duration) {
            section.restoreAnim = null;
          }
        }
        for (const slot of section.slots) {
          if (slot.plantedCoral) {
            slot.plantedCoral.age += dt;
          }
          if (slot.feedback) {
            slot.feedback.age += dt;
            if (slot.feedback.age >= slot.feedback.duration) {
              slot.feedback = null;
            }
          }
        }
      }
    }

    triggerSlotFeedback(slotId, type, duration = 0.9) {
      for (const section of this.sections) {
        const slot = section.slots.find((item) => item.id === slotId);
        if (!slot) continue;
        slot.feedback = {
          type,
          age: 0,
          duration,
        };
        return true;
      }
      return false;
    }

    getSections() {
      return this.sections;
    }

    getAllSlots() {
      return this.sections.flatMap((section) => section.slots);
    }

    getEmptySlots(speciesId = null) {
      return this.getAllSlots().filter(
        (slot) =>
          slot.plantedCoral === null &&
          (!speciesId || slot.requiredSpecies === speciesId)
      );
    }

    getProgress() {
      const all = this.getAllSlots();
      const restored = all.filter((slot) => slot.plantedCoral !== null).length;
      return {
        total: all.length,
        restored,
        remaining: all.length - restored,
      };
    }

    hasOverlappingCoral(
      x,
      y,
      excludeSlotId = null,
      minSpacing = (Config.damagedReef && Config.damagedReef.minPlacementSpacing) || 26
    ) {
      for (const slot of this.getAllSlots()) {
        if (slot.id === excludeSlotId || slot.plantedCoral === null) continue;
        if (Math.hypot(slot.x - x, slot.y - y) < minSpacing) {
          return true;
        }
      }
      return false;
    }

    findNearestEmptySlot(x, y, maxDistance = 70, speciesId = null) {
      let bestSlot = null;
      let bestDist = maxDistance;

      for (const slot of this.getEmptySlots(speciesId)) {
        if (this.hasOverlappingCoral(slot.x, slot.y, slot.id)) continue;
        const allowedDist = Math.min(maxDistance, slot.snapRadius || maxDistance);
        const dist = Math.hypot(slot.x - x, slot.y - y);
        if (dist <= allowedDist && dist <= bestDist) {
          bestDist = dist;
          bestSlot = slot;
        }
      }
      return bestSlot;
    }

    findSlotNear(x, y, maxDistance = 42) {
      let bestSlot = null;
      let bestDist = maxDistance;

      for (const slot of this.getAllSlots()) {
        const dist = Math.hypot(slot.x - x, slot.y - y);
        if (dist <= bestDist) {
          bestDist = dist;
          bestSlot = slot;
        }
      }
      return bestSlot;
    }

    plantCoral(slotId, speciesId) {
      for (const section of this.sections) {
        const slot = section.slots.find((item) => item.id === slotId);
        if (!slot) continue;

        if (slot.plantedCoral !== null) {
          return { ok: false, reason: "occupied", slot, section };
        }
        if (this.hasOverlappingCoral(slot.x, slot.y, slot.id)) {
          return { ok: false, reason: "overlap", slot, section };
        }
        if (slot.requiredSpecies !== speciesId) {
          return {
            ok: false,
            reason: "mismatch",
            requiredSpecies: slot.requiredSpecies,
            requiredName: slot.species.name,
            slot,
            section,
          };
        }

        slot.plantedCoral = {
          speciesId,
          age: 0,
          swayPhase: (slot.x * 0.05) % (Math.PI * 2),
        };
        slot.feedback = {
          type: "correct",
          age: 0,
          duration: 0.9,
        };

        const sectionRestored = section.slots.every(
          (item) => item.plantedCoral !== null
        );
        if (sectionRestored) {
          section.restoreAnim = { age: 0, duration: 1.15 };
        }
        return { ok: true, slot, section, sectionRestored };
      }

      return { ok: false, reason: "not_found" };
    }

    render(ctx, stateOrSelectedId = null) {
      const state =
        typeof stateOrSelectedId === "string" || stateOrSelectedId === null
          ? { selectedSpeciesId: stateOrSelectedId }
          : stateOrSelectedId;

      const selectedSpeciesId = state.selectedSpeciesId || null;
      const hoverSlotId = state.hoverSlotId || null;
      const activeSpeciesId = state.activeSpeciesId || selectedSpeciesId;

      ctx.save();
      const orderedSections = [...this.sections].sort((a, b) => a.y - b.y);
      for (const section of orderedSections) {
        const isMatchingSelection =
          activeSpeciesId !== null &&
          section.slots.some(
            (slot) =>
              slot.plantedCoral === null &&
              slot.requiredSpecies === activeSpeciesId
          );
        const hasEmptySlots = section.slots.some(
          (slot) => slot.plantedCoral === null
        );

        this._drawBleachedBase(ctx, section, hasEmptySlots);
        this._drawPlacementSlots(
          ctx,
          section,
          isMatchingSelection,
          hoverSlotId,
          activeSpeciesId
        );
        this._drawPlantedCorals(ctx, section);
        this._drawSlotFeedbackRings(ctx, section);
        this._drawSectionRestoreWave(ctx, section);
        this._drawRequirementLabel(ctx, section, isMatchingSelection);
      }
      ctx.restore();
    }

    _drawBleachedBase(ctx, section, isDamaged) {
      const { x, y } = section;
      const colors = Config.damagedReef.bleachedColors;
      const halfW =
        section.slots.length >= 4 ? 76 : section.slots.length === 3 ? 60 : 50;

      ctx.save();

      // Soft seabed shadow under bleached reef rubble (with subtle drift ripple if shifting)
      ctx.fillStyle = this.shiftingConfig.enabled
        ? "rgba(92, 225, 230, 0.16)"
        : "rgba(42, 32, 24, 0.24)";
      ctx.beginPath();
      ctx.ellipse(x, y + 9, halfW + 4, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bleached pale rubble mound
      const grad = ctx.createLinearGradient(x - halfW, y - 16, x + halfW, y + 10);
      grad.addColorStop(0, isDamaged ? colors.highlight : "#708a7e");
      grad.addColorStop(0.55, isDamaged ? colors.base : "#526f65");
      grad.addColorStop(1, isDamaged ? colors.shadow : "#3b544c");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - halfW, y + 7);
      ctx.quadraticCurveTo(x - halfW * 0.72, y - 14, x - halfW * 0.2, y - 13);
      ctx.quadraticCurveTo(x + halfW * 0.24, y - 16, x + halfW * 0.72, y - 9);
      ctx.quadraticCurveTo(x + halfW, y - 2, x + halfW, y + 7);
      ctx.closePath();
      ctx.fill();

      // Cracks & broken bleached coral stubs showing damage
      if (isDamaged) {
        ctx.strokeStyle = colors.crack;
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";

        ctx.beginPath();
        ctx.moveTo(x - 16, y - 10);
        ctx.lineTo(x - 9, y - 2);
        ctx.lineTo(x - 14, y + 4);
        ctx.moveTo(x + 14, y - 11);
        ctx.lineTo(x + 19, y - 3);
        ctx.stroke();

        // Small pale dead coral branch stubs
        ctx.strokeStyle = "#dce3e8";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(x - 38, y - 1);
        ctx.lineTo(x - 42, y - 12);
        ctx.moveTo(x + 39, y);
        ctx.lineTo(x + 43, y - 10);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawPlacementSlots(
      ctx,
      section,
      _sectionMatchesSelection,
      hoverSlotId = null,
      activeSpeciesId = null
    ) {
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 3.1 + section.x * 0.02);

      for (const slot of section.slots) {
        if (slot.plantedCoral !== null) continue;

        const species = slot.species || section.species;
        const slotMatchesSelection =
          activeSpeciesId !== null && slot.requiredSpecies === activeSpeciesId;
        const isHovered = slot.id === hoverSlotId;
        const isValidHover = isHovered && activeSpeciesId === slot.requiredSpecies;
        const isMismatchHover = isHovered && activeSpeciesId && activeSpeciesId !== slot.requiredSpecies;
        const hasIncorrectFeedback = slot.feedback && slot.feedback.type === "incorrect";
        const shakeX = hasIncorrectFeedback
          ? Math.sin(slot.feedback.age * 46) * 4 * (1 - slot.feedback.age / slot.feedback.duration)
          : 0;

        ctx.save();
        ctx.translate(slot.x + shakeX, slot.y);

        // Outer glow when matching selected coral, hovered, or rejecting mismatch
        if (slotMatchesSelection || isHovered || hasIncorrectFeedback) {
          ctx.fillStyle =
            isMismatchHover || hasIncorrectFeedback
              ? "rgba(239, 68, 68, 0.32)"
              : isValidHover
              ? "rgba(34, 197, 94, 0.32)"
              : `${species.accentColor}38`;
          ctx.beginPath();
          ctx.ellipse(0, 0, isHovered ? 24 : 22, isHovered ? 12 : 10.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Empty placement pad fill
        ctx.fillStyle =
          isMismatchHover || hasIncorrectFeedback
            ? "rgba(127, 29, 29, 0.56)"
            : isValidHover
            ? "rgba(20, 83, 45, 0.58)"
            : slotMatchesSelection
            ? "rgba(8, 52, 76, 0.56)"
            : "rgba(10, 34, 52, 0.42)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dashed empty placement boundary
        ctx.setLineDash([4, 3]);
        ctx.lineDashOffset = -this.time * 10;
        ctx.lineWidth = isHovered || hasIncorrectFeedback ? 2.4 : slotMatchesSelection ? 2 : 1.5;
        ctx.strokeStyle =
          isMismatchHover || hasIncorrectFeedback
            ? "#ef4444"
            : isValidHover
            ? "#4ade80"
            : slotMatchesSelection
            ? species.accentColor
            : section.isMixedSpecies
            ? species.primaryColor
            : `rgba(220, 246, 255, ${0.42 + pulse * 0.28})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 7.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (isMismatchHover || hasIncorrectFeedback) {
          this._drawMismatchMarker(ctx);
        } else if (isValidHover) {
          drawCoralSpecimen(ctx, species.id, 0, 2, 0.9, this.time, 0.62);
        } else {
          this._drawGhostMarker(ctx, species, slotMatchesSelection ? 0.92 : 0.68);
        }

        // Mini species code tag below empty mixed-zone slots so complex patterns read clearly
        if (section.isMixedSpecies && !isHovered) {
          const code =
            species.id === "seaFan"
              ? "SF"
              : species.shortName.slice(0, 2);
          ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = species.accentColor;
          ctx.fillText(code, 0, 14);
        }

        // Mini species hint badge on hovered mixed-zone slot
        if (section.isMixedSpecies && isHovered) {
          ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "rgba(5, 29, 47, 0.88)";
          ctx.beginPath();
          ctx.roundRect(-28, 11, 56, 15, 7);
          ctx.fill();
          ctx.fillStyle = species.accentColor;
          ctx.fillText(species.shortName, 0, 18.8);
        }

        ctx.restore();
      }
    }

    _drawPlantedCorals(ctx, section) {
      for (const slot of section.slots) {
        if (!slot.plantedCoral) continue;

        const planted = slot.plantedCoral;
        const t = clamp(planted.age / 0.42, 0, 1);
        // Overshoot spring pop-in curve
        const popScale =
          t < 1 ? 0.25 + 0.75 * (1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 1.4)) : 1;

        drawCoralSpecimen(
          ctx,
          planted.speciesId,
          slot.x,
          slot.y + 2,
          popScale,
          this.time + planted.swayPhase,
          1
        );
      }
    }

    _drawMismatchMarker(ctx) {
      ctx.save();
      ctx.strokeStyle = "#fca5a5";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-4.5, -3.5);
      ctx.lineTo(4.5, 3.5);
      ctx.moveTo(4.5, -3.5);
      ctx.lineTo(-4.5, 3.5);
      ctx.stroke();
      ctx.restore();
    }

    _drawSlotFeedbackRings(ctx, section) {
      for (const slot of section.slots) {
        if (!slot.feedback) continue;

        const progress = clamp(slot.feedback.age / slot.feedback.duration, 0, 1);
        const alpha = 1 - progress;
        const isCorrect = slot.feedback.type === "correct";
        const rx = 18 + progress * 18;
        const ry = 8 + progress * 8;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = isCorrect ? "#4ade80" : "#ef4444";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(slot.x, slot.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (isCorrect) {
          ctx.fillStyle = "rgba(34, 197, 94, 0.24)";
          ctx.beginPath();
          ctx.ellipse(slot.x, slot.y, 20, 9, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawSectionRestoreWave(ctx, section) {
      if (!section.restoreAnim) return;

      const progress = clamp(
        section.restoreAnim.age / section.restoreAnim.duration,
        0,
        1
      );
      const alpha = 1 - progress;
      const rx = 44 + progress * 56;
      const ry = 16 + progress * 22;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 3 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.ellipse(section.x, section.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(92, 225, 230, 0.18)";
      ctx.beginPath();
      ctx.ellipse(section.x, section.y, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawGhostMarker(ctx, species, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;

      // Plus sign right at the center of the empty pad
      ctx.strokeStyle = species.accentColor;
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -3.5);
      ctx.lineTo(0, 3.5);
      ctx.stroke();

      ctx.restore();
    }

    _drawRequirementLabel(ctx, section, isMatchingSelection) {
      const { x, y, species, slots, isMixedSpecies } = section;
      const emptyCount = slots.filter((s) => s.plantedCoral === null).length;
      if (emptyCount === 0) return;

      const labelText = isMixedSpecies
        ? `${slots.length}-Slot Mix`
        : `Needs: ${species.shortName}`;
      const badgeY = y - 34;

      ctx.save();
      ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
      const textWidth = ctx.measureText(labelText).width;
      const slotsDotsWidth = slots.length * 9 + 4;
      const leftPad = isMixedSpecies ? 10 : 21;
      const pillWidth = Math.ceil(leftPad + textWidth + slotsDotsWidth + 10);
      const pillHeight = 22;
      const left = x - pillWidth / 2;
      const top = badgeY - pillHeight / 2;

      // Glassmorphic badge background
      ctx.fillStyle = isMatchingSelection
        ? "rgba(12, 68, 98, 0.9)"
        : "rgba(5, 29, 47, 0.78)";
      ctx.strokeStyle = isMatchingSelection
        ? species.accentColor
        : "rgba(165, 232, 248, 0.35)";
      ctx.lineWidth = isMatchingSelection ? 1.6 : 1.1;

      ctx.beginPath();
      ctx.roundRect(left, top, pillWidth, pillHeight, 11);
      ctx.fill();
      ctx.stroke();

      // Species color swatch dot for single-species zones
      if (!isMixedSpecies) {
        ctx.fillStyle = species.primaryColor;
        ctx.beginPath();
        ctx.arc(left + 12, badgeY, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = species.accentColor;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Required species text
      ctx.fillStyle = "#e9fbff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(labelText, left + leftPad, badgeY + 0.5);

      // Per-slot colored requirement dots on the right of the badge
      const dotsStartX = left + leftPad + textWidth + 7;
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const slotSpecies = slot.species || species;
        const isFilled = slot.plantedCoral !== null;
        const cx = dotsStartX + i * 9;
        ctx.beginPath();
        ctx.arc(cx, badgeY, 3.0, 0, Math.PI * 2);
        if (isFilled) {
          ctx.fillStyle = slotSpecies.accentColor;
          ctx.fill();
        } else if (isMixedSpecies) {
          ctx.fillStyle = slotSpecies.primaryColor;
          ctx.fill();
          ctx.strokeStyle = "#e9fbff";
          ctx.lineWidth = 0.9;
          ctx.stroke();
        } else {
          ctx.strokeStyle = slotSpecies.accentColor;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  function drawCoralSpecimen(ctx, speciesId, x, y, scale = 1, time = 0, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha *= alpha;

    const sway = Math.sin(time * 1.5) * 2.2;

    if (speciesId === "brain") {
      const grad = ctx.createRadialGradient(-5, -14, 3, 0, -4, 22);
      grad.addColorStop(0, "#ffe8a3");
      grad.addColorStop(0.55, "#f4a261");
      grad.addColorStop(1, "#b3582d");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 15, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.strokeStyle = "#ffe8a3";
      ctx.lineWidth = 1.8;
      for (let row = -11; row < 0; row += 4.6) {
        ctx.beginPath();
        for (let px = -18; px <= 18; px += 4) {
          const py = row + Math.sin(px * 0.4 + row) * 1.6;
          if (px === -18) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (speciesId === "staghorn") {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const branches = [
        [0, 0, -3 + sway * 0.3, -15, -13 + sway, -30],
        [-3 + sway * 0.3, -15, -15 + sway, -20, -20 + sway, -28],
        [0, 0, 1 + sway * 0.3, -18, 1 + sway, -36],
        [1 + sway * 0.5, -22, 10 + sway, -28, 12 + sway, -35],
        [0, 0, 8 + sway * 0.3, -13, 16 + sway, -24],
      ];

      ctx.strokeStyle = "#b83b4a";
      ctx.lineWidth = 6;
      for (const [x0, y0, cx, cy, x1, y1] of branches) {
        ctx.beginPath();
        ctx.moveTo(x0 + 1, y0);
        ctx.quadraticCurveTo(cx + 1, cy, x1 + 1, y1);
        ctx.stroke();
      }

      ctx.strokeStyle = "#ff6b6b";
      ctx.lineWidth = 4.5;
      for (const [x0, y0, cx, cy, x1, y1] of branches) {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.stroke();
      }

      ctx.fillStyle = "#ffd166";
      for (const [, , , , x1, y1] of branches) {
        ctx.beginPath();
        ctx.arc(x1, y1, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (speciesId === "mushroom") {
      // Stem
      ctx.fillStyle = "#ffd6e0";
      ctx.beginPath();
      ctx.roundRect(-4.5, -14, 9, 14, 4);
      ctx.fill();

      // Cap
      const capGrad = ctx.createRadialGradient(-4, -22, 2, 0, -14, 20);
      capGrad.addColorStop(0, "#ffb3c6");
      capGrad.addColorStop(0.6, "#ff758f");
      capGrad.addColorStop(1, "#c9184a");
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.ellipse(0, -12, 18, 13, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();

      // Pastel spots
      ctx.fillStyle = "#fff0f3";
      for (const [sx, sy, sr] of [[-7, -18, 2.2], [2, -21, 1.9], [9, -16, 1.8]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (speciesId === "seaFan") {
      ctx.lineCap = "round";
      const fanSway = sway * 1.4;
      for (let i = 0; i < 6; i++) {
        const t = i / 5 - 0.5;
        const endX = t * 32 + fanSway;
        const endY = -36 * (0.78 + (1 - Math.abs(t) * 2) * 0.22);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(t * 12 + fanSway * 0.4, -18, endX, endY);
        ctx.strokeStyle = "#ff9f1c";
        ctx.lineWidth = 2.1;
        ctx.stroke();

        ctx.fillStyle = "#ffe066";
        ctx.beginPath();
        ctx.arc(endX, endY, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(255, 224, 102, 0.55)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(fanSway * 0.4, -6, 18, -Math.PI * 0.82, -Math.PI * 0.18);
      ctx.stroke();
    } else if (speciesId === "table") {
      // Trunk
      ctx.fillStyle = "#167a72";
      ctx.beginPath();
      ctx.roundRect(-3.5, -18, 7, 18, 3);
      ctx.fill();

      // Lower shelf
      ctx.fillStyle = "#2ec4b6";
      ctx.beginPath();
      ctx.ellipse(0, -16, 19, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#9bf6e8";
      ctx.beginPath();
      ctx.ellipse(0, -17.5, 17, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Upper offset shelf
      ctx.fillStyle = "#2ec4b6";
      ctx.beginPath();
      ctx.ellipse(3, -24, 12, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#cbfbf3";
      ctx.beginPath();
      ctx.ellipse(3, -25.2, 10.5, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  CoralBuilder.drawCoralSpecimen = drawCoralSpecimen;
  CoralBuilder.DamagedReef = DamagedReef;
})(window);
