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
      this._initSections();
    }

    _initSections() {
      const defs = (Config.damagedReef && Config.damagedReef.sections) || [];
      this.sections = defs.map((def) => {
        const species = this.catalogMap.get(def.requiredSpecies) || {
          id: def.requiredSpecies,
          name: def.requiredSpecies,
          shortName: def.requiredSpecies,
          primaryColor: "#d8e2e8",
          accentColor: "#ffffff",
        };

        return {
          id: def.id,
          name: def.name,
          xRatio: def.xRatio,
          requiredSpecies: def.requiredSpecies,
          species,
          x: 0,
          y: 0,
          slots: (def.slots || []).map((slotDef) => ({
            id: slotDef.id,
            sectionId: def.id,
            offsetX: slotDef.offsetX,
            offsetY: slotDef.offsetY,
            requiredSpecies: def.requiredSpecies,
            x: 0,
            y: 0,
            plantedCoral: null,
          })),
        };
      });

      this._updatePositions();
    }

    _updatePositions() {
      const marginX = 68;
      for (const section of this.sections) {
        const rawX = section.xRatio * this.width;
        section.x = clamp(rawX, marginX, Math.max(marginX, this.width - marginX));
        section.y = this.getFloorYAt(section.x) + 28;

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

    findNearestEmptySlot(x, y, maxDistance = 70, speciesId = null) {
      let bestSlot = null;
      let bestDist = maxDistance;

      for (const slot of this.getEmptySlots(speciesId)) {
        const dist = Math.hypot(slot.x - x, slot.y - y);
        if (dist <= bestDist) {
          bestDist = dist;
          bestSlot = slot;
        }
      }
      return bestSlot;
    }

    render(ctx, selectedSpeciesId = null) {
      ctx.save();
      for (const section of this.sections) {
        const isMatchingSelection =
          selectedSpeciesId !== null &&
          section.requiredSpecies === selectedSpeciesId;
        const hasEmptySlots = section.slots.some(
          (slot) => slot.plantedCoral === null
        );

        this._drawBleachedBase(ctx, section, hasEmptySlots);
        this._drawPlacementSlots(ctx, section, isMatchingSelection);
        this._drawRequirementLabel(ctx, section, isMatchingSelection);
      }
      ctx.restore();
    }

    _drawBleachedBase(ctx, section, isDamaged) {
      const { x, y } = section;
      const colors = Config.damagedReef.bleachedColors;

      ctx.save();

      // Soft seabed shadow under bleached reef rubble
      ctx.fillStyle = "rgba(42, 32, 24, 0.24)";
      ctx.beginPath();
      ctx.ellipse(x, y + 9, 54, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bleached pale rubble mound
      const grad = ctx.createLinearGradient(x - 48, y - 16, x + 48, y + 10);
      grad.addColorStop(0, isDamaged ? colors.highlight : "#708a7e");
      grad.addColorStop(0.55, isDamaged ? colors.base : "#526f65");
      grad.addColorStop(1, isDamaged ? colors.shadow : "#3b544c");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - 50, y + 7);
      ctx.quadraticCurveTo(x - 36, y - 14, x - 10, y - 13);
      ctx.quadraticCurveTo(x + 12, y - 16, x + 36, y - 9);
      ctx.quadraticCurveTo(x + 50, y - 2, x + 50, y + 7);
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

    _drawPlacementSlots(ctx, section, isMatchingSelection) {
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 3.1 + section.x * 0.02);
      const species = section.species;

      for (const slot of section.slots) {
        if (slot.plantedCoral !== null) continue;

        ctx.save();
        ctx.translate(slot.x, slot.y);

        // Outer glow when matching selected coral
        if (isMatchingSelection) {
          ctx.fillStyle = `${species.accentColor}30`;
          ctx.beginPath();
          ctx.ellipse(0, 0, 22, 10.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Empty placement pad fill
        ctx.fillStyle = isMatchingSelection
          ? "rgba(8, 52, 76, 0.52)"
          : "rgba(10, 34, 52, 0.42)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dashed empty placement boundary
        ctx.setLineDash([4, 3]);
        ctx.lineDashOffset = -this.time * 10;
        ctx.lineWidth = isMatchingSelection ? 2 : 1.5;
        ctx.strokeStyle = isMatchingSelection
          ? species.accentColor
          : `rgba(220, 246, 255, ${0.42 + pulse * 0.28})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 7.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Subtle ghost silhouette + '+' marker inside the empty spot
        this._drawGhostMarker(ctx, species, isMatchingSelection ? 0.92 : 0.62);

        ctx.restore();
      }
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
      const { x, y, species, slots } = section;
      const emptyCount = slots.filter((s) => s.plantedCoral === null).length;
      if (emptyCount === 0) return;

      const labelText = `Needs: ${species.shortName}`;
      const badgeY = y - 34;

      ctx.save();
      ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
      const textWidth = ctx.measureText(labelText).width;
      const slotsDotsWidth = slots.length * 9 + 4;
      const pillWidth = Math.ceil(22 + textWidth + slotsDotsWidth + 10);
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

      // Species color swatch dot
      ctx.fillStyle = species.primaryColor;
      ctx.beginPath();
      ctx.arc(left + 12, badgeY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = species.accentColor;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Required species text
      ctx.fillStyle = "#e9fbff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(labelText, left + 21, badgeY + 0.5);

      // Empty slot dots on the right of the badge
      const dotsStartX = left + 21 + textWidth + 7;
      for (let i = 0; i < slots.length; i++) {
        const isFilled = slots[i].plantedCoral !== null;
        const cx = dotsStartX + i * 9;
        ctx.beginPath();
        ctx.arc(cx, badgeY, 2.8, 0, Math.PI * 2);
        if (isFilled) {
          ctx.fillStyle = species.accentColor;
          ctx.fill();
        } else {
          ctx.strokeStyle = species.accentColor;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  CoralBuilder.DamagedReef = DamagedReef;
})(window);
