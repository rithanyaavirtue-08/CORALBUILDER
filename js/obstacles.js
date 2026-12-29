(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  class ObstacleSystem {
    constructor(width, height, getSeabedTopY) {
      this.width = width;
      this.height = height;
      this.getSeabedTopY = getSeabedTopY || (() => this.height * 0.84);

      this.enabled = false;
      this.deepPatrol = false;
      this.time = 0;
      this.obstacles = [];
    }

    configure(enabled, count = 4, options = {}) {
      this.enabled = Boolean(enabled) && count > 0;
      this.deepPatrol = Boolean(options.deepPatrol);
      const includeMantas = Boolean(options.includeMantas);
      this.time = 0;
      this.obstacles = [];

      if (!this.enabled) return;

      const band = this._getPatrolBand();
      const kinds = includeMantas
        ? ["jellyfish", "urchin", "manta"]
        : ["jellyfish", "urchin"];

      for (let i = 0; i < count; i++) {
        const slotRatio = (i + 0.5) / count;
        const kind = kinds[i % kinds.length];
        const baseX = clamp(slotRatio * this.width, 60, Math.max(60, this.width - 60));
        const verticalRatio = 0.22 + ((i * 0.37) % 0.64);
        const baseY = band.minY + verticalRatio * (band.maxY - band.minY);
        const dir = i % 2 === 0 ? 1 : -1;

        this.obstacles.push({
          id: `obs-${i + 1}`,
          kind,
          x: baseX,
          y: baseY,
          radius: kind === "manta" ? 21 : kind === "jellyfish" ? 19 : 16,
          baseVx: dir * (kind === "manta" ? 56 + (i % 2) * 16 : 34 + (i % 3) * 14),
          facing: dir,
          bobAmp: kind === "manta" ? 12 : kind === "jellyfish" ? 16 : 9,
          bobFreq: kind === "manta" ? 1.5 : kind === "jellyfish" ? 1.8 : 1.3,
          phase: i * 1.4,
          rotation: 0,
          spinSpeed: dir * 1.4,
          tint:
            kind === "manta"
              ? { body: "#0ea5e9", wing: "#38bdf8", belly: "#bae6fd" }
              : kind === "jellyfish"
              ? i % 4 === 0
                ? { bell: "#e879f9", glow: "#f5d0fe", tentacle: "#c084fc" }
                : { bell: "#38bdf8", glow: "#bae6fd", tentacle: "#818cf8" }
              : { body: "#9f1239", spine: "#fb7185", core: "#fda4af" },
        });
      }
    }

    _getPatrolBand() {
      const minY = 162;
      const seabedTop = this.getSeabedTopY();
      const bottomClearance = this.deepPatrol ? 46 : 74;
      const maxY = Math.max(minY + 40, seabedTop - bottomClearance);
      return { minY, maxY };
    }

    resize(width, height, getSeabedTopY) {
      const prevW = this.width || width;
      const prevH = this.height || height;
      this.width = width;
      this.height = height;
      if (getSeabedTopY) {
        this.getSeabedTopY = getSeabedTopY;
      }

      const scaleX = prevW > 0 ? width / prevW : 1;
      const scaleY = prevH > 0 ? height / prevH : 1;
      const band = this._getPatrolBand();

      for (const obs of this.obstacles) {
        obs.x *= scaleX;
        obs.y = clamp(obs.y * scaleY, band.minY, band.maxY);
      }
    }

    update(dt, currentForce = null) {
      if (!this.enabled) return;

      this.time += dt;
      const band = this._getPatrolBand();
      const currentVx = currentForce ? currentForce.vx || 0 : 0;
      const currentVy = currentForce ? currentForce.vy || 0 : 0;

      for (const obs of this.obstacles) {
        const vx = obs.baseVx + currentVx * 0.35;
        const vy =
          Math.cos(this.time * obs.bobFreq + obs.phase) * obs.bobAmp +
          currentVy * 0.2;

        obs.x += vx * dt;
        obs.y += vy * dt;
        obs.rotation += obs.spinSpeed * dt;
        if (Math.abs(vx) > 2) {
          obs.facing = vx >= 0 ? 1 : -1;
        }

        // Horizontal screen wrap
        if (obs.x > this.width + obs.radius + 16) {
          obs.x = -obs.radius - 16;
        } else if (obs.x < -obs.radius - 16) {
          obs.x = this.width + obs.radius + 16;
        }

        // Keep strictly in midwater patrol band above seabed placement slots
        if (obs.y < band.minY) {
          obs.y = band.minY;
        } else if (obs.y > band.maxY) {
          obs.y = band.maxY;
        }
      }
    }

    checkDiverCollision(diver) {
      if (!this.enabled || !diver || diver.hitCooldown > 0) {
        return { hit: false };
      }

      const diverRadius = 18;
      for (const obs of this.obstacles) {
        const dx = diver.x - obs.x;
        const dy = diver.y - obs.y;
        const dist = Math.hypot(dx, dy);
        const minDist = diverRadius + obs.radius;

        if (dist < minDist) {
          const nx = dist > 0.01 ? dx / dist : 1;
          const ny = dist > 0.01 ? dy / dist : -0.4;
          const pushSpeed = 195;

          if (typeof diver.applyImpulse === "function") {
            diver.applyImpulse(nx * pushSpeed, ny * pushSpeed);
          }

          return {
            hit: true,
            obstacle: obs,
            nx,
            ny,
          };
        }
      }

      return { hit: false };
    }

    render(ctx) {
      if (!this.enabled) return;

      ctx.save();
      for (const obs of this.obstacles) {
        if (obs.kind === "jellyfish") {
          this._drawJellyfish(ctx, obs);
        } else if (obs.kind === "manta") {
          this._drawManta(ctx, obs);
        } else {
          this._drawUrchin(ctx, obs);
        }
      }
      ctx.restore();
    }

    _drawJellyfish(ctx, obs) {
      const pulse = Math.sin(this.time * 3.4 + obs.phase);
      const bellW = obs.radius * (1 + pulse * 0.08);
      const bellH = obs.radius * (0.78 - pulse * 0.06);

      ctx.save();
      ctx.translate(obs.x, obs.y);

      // Soft bioluminescent aura
      const aura = ctx.createRadialGradient(0, -2, 4, 0, 0, obs.radius * 1.9);
      aura.addColorStop(0, `${obs.tint.glow}45`);
      aura.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, obs.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Undulating trailing tentacles
      ctx.strokeStyle = obs.tint.tentacle;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (let i = -2; i <= 2; i++) {
        const tx = i * 5;
        const sway = Math.sin(this.time * 4 + obs.phase + i) * 4.5;
        ctx.beginPath();
        ctx.moveTo(tx, 2);
        ctx.quadraticCurveTo(tx + sway, 13, tx - sway * 0.7, 23);
        ctx.stroke();
      }

      // Translucent jellyfish bell
      const grad = ctx.createRadialGradient(-4, -bellH * 0.4, 2, 0, 0, bellW);
      grad.addColorStop(0, obs.tint.glow);
      grad.addColorStop(0.65, obs.tint.bell);
      grad.addColorStop(1, obs.tint.tentacle);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 2, bellW, bellH, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();

      // Cute subtle spots on bell
      ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
      ctx.beginPath();
      ctx.arc(-5, -bellH * 0.4, 2.2, 0, Math.PI * 2);
      ctx.arc(4, -bellH * 0.52, 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawUrchin(ctx, obs) {
      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.rotate(obs.rotation);

      // Spiky outer rays
      const spikes = 10;
      ctx.strokeStyle = obs.tint.spine;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      for (let i = 0; i < spikes; i++) {
        const angle = (i / spikes) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * (obs.radius * 0.45), Math.sin(angle) * (obs.radius * 0.45));
        ctx.lineTo(Math.cos(angle) * (obs.radius * 1.12), Math.sin(angle) * (obs.radius * 1.12));
        ctx.stroke();
      }

      // Inner urchin core
      const grad = ctx.createRadialGradient(-3, -3, 2, 0, 0, obs.radius * 0.72);
      grad.addColorStop(0, obs.tint.core);
      grad.addColorStop(0.6, obs.tint.spine);
      grad.addColorStop(1, obs.tint.body);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, obs.radius * 0.68, 0, Math.PI * 2);
      ctx.fill();

      // Cute warning eyes so it matches the game's lively style
      ctx.fillStyle = "#fff1f2";
      ctx.beginPath();
      ctx.arc(-3.5, -1, 2.1, 0, Math.PI * 2);
      ctx.arc(3.5, -1, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1e1b2e";
      ctx.beginPath();
      ctx.arc(-3.2, -1, 1.0, 0, Math.PI * 2);
      ctx.arc(3.8, -1, 1.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawManta(ctx, obs) {
      const flap = Math.sin(this.time * 4.2 + obs.phase) * 7;

      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.scale(obs.facing || 1, 1);

      // Trailing whip tail
      ctx.strokeStyle = obs.tint.body;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(-24, flap * 0.35, -33, -flap * 0.25);
      ctx.stroke();

      // Gliding pectoral wings
      ctx.fillStyle = obs.tint.wing;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.quadraticCurveTo(2, -18 + flap, -14, -3);
      ctx.quadraticCurveTo(-6, 0, -14, 3);
      ctx.quadraticCurveTo(2, 18 - flap, 18, 0);
      ctx.closePath();
      ctx.fill();

      // Belly highlight & subtle spots
      ctx.fillStyle = obs.tint.belly;
      ctx.beginPath();
      ctx.ellipse(2, 0, 9, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = "#082f49";
      ctx.beginPath();
      ctx.arc(11, -3.2, 1.5, 0, Math.PI * 2);
      ctx.arc(11, 3.2, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  CoralBuilder.ObstacleSystem = ObstacleSystem;
})(window);
