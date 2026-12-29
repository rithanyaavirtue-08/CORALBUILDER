(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  class OceanCurrentSystem {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.enabled = false;
      this.time = 0;

      this.config = {
        baseSpeed: 105,
        surgeAmplitude: 55,
        cyclePeriod: 7.5,
        verticalAmplitude: 24,
      };

      this.vx = 0;
      this.vy = 0;
      this.streaks = [];
      this.swirls = [];
      this._initStreaks();
    }

    configure(enabled, currentConfig = null) {
      this.enabled = Boolean(enabled);
      this.time = 0;
      if (currentConfig) {
        this.config = { ...this.config, ...currentConfig };
      }
      if (!this.enabled) {
        this.vx = 0;
        this.vy = 0;
      } else {
        this._computeVector();
      }
    }

    resize(width, height) {
      const prevW = this.width || width;
      const prevH = this.height || height;
      this.width = width;
      this.height = height;

      const scaleX = prevW > 0 ? width / prevW : 1;
      const scaleY = prevH > 0 ? height / prevH : 1;
      for (const streak of this.streaks) {
        streak.x *= scaleX;
        streak.y *= scaleY;
      }
      for (const swirl of this.swirls) {
        swirl.x *= scaleX;
        swirl.y *= scaleY;
      }
    }

    _initStreaks() {
      this.streaks = Array.from({ length: 24 }, () => ({
        x: randomRange(0, this.width),
        y: randomRange(68, Math.max(120, this.height * 0.78)),
        length: randomRange(48, 125),
        thickness: randomRange(1.4, 2.8),
        speedMult: randomRange(1.15, 1.9),
        phase: randomRange(0, Math.PI * 2),
        alpha: randomRange(0.14, 0.34),
      }));

      this.swirls = Array.from({ length: 7 }, (_, i) => ({
        x: randomRange(60, Math.max(120, this.width - 60)),
        y: randomRange(120, Math.max(180, this.height * 0.74)),
        radius: randomRange(14, 24),
        phase: i * 1.1,
        alpha: randomRange(0.12, 0.24),
      }));
    }

    _computeVector() {
      const { baseSpeed, surgeAmplitude, cyclePeriod, verticalAmplitude } =
        this.config;
      const omega = (Math.PI * 2) / Math.max(1, cyclePeriod);
      const directionWave = Math.sin(this.time * omega);
      const surge = Math.cos(this.time * omega * 2) * surgeAmplitude;

      // Smoothly alternates direction while maintaining noticeable current push
      this.vx = Math.sign(directionWave || 1) * baseSpeed * Math.abs(directionWave) + directionWave * surge;
      this.vy = Math.sin(this.time * omega * 1.35 + 0.7) * verticalAmplitude;
    }

    update(dt) {
      if (!this.enabled) return;

      this.time += dt;
      this._computeVector();

      const minY = 66;
      const maxY = Math.max(140, this.height * 0.8);

      for (const streak of this.streaks) {
        streak.x += this.vx * streak.speedMult * dt;
        streak.y += this.vy * 0.45 * dt;

        if (streak.x > this.width + streak.length) {
          streak.x = -streak.length;
          streak.y = randomRange(minY, maxY);
        } else if (streak.x < -streak.length) {
          streak.x = this.width + streak.length;
          streak.y = randomRange(minY, maxY);
        }

        if (streak.y < minY) streak.y = maxY - 8;
        if (streak.y > maxY) streak.y = minY + 8;
      }

      for (const swirl of this.swirls) {
        swirl.x += this.vx * 0.8 * dt;
        swirl.y += this.vy * 0.35 * dt;
        if (swirl.x > this.width + 40) swirl.x = -40;
        if (swirl.x < -40) swirl.x = this.width + 40;
      }
    }

    getForce() {
      if (!this.enabled) {
        return { vx: 0, vy: 0, directionLabel: "Calm", strength: 0 };
      }

      const speed = Math.abs(this.vx);
      const arrow = this.vx >= 0 ? "→ East" : "← West";
      const tier = speed > 105 ? "Strong" : speed > 45 ? "Moderate" : "Gentle";

      return {
        vx: this.vx,
        vy: this.vy,
        directionLabel: `${arrow} (${tier})`,
        strength: speed,
      };
    }

    render(ctx) {
      if (!this.enabled) return;

      const dir = this.vx >= 0 ? 1 : -1;
      const intensity = Math.min(1, Math.abs(this.vx) / 140);

      ctx.save();
      ctx.lineCap = "round";

      for (const streak of this.streaks) {
        const tailX = streak.x - dir * streak.length;
        const midX = (streak.x + tailX) * 0.5;
        const wave = Math.sin(this.time * 2.8 + streak.phase) * 5;

        const grad = ctx.createLinearGradient(tailX, streak.y, streak.x, streak.y);
        grad.addColorStop(0, "rgba(125, 249, 255, 0)");
        grad.addColorStop(
          0.6,
          `rgba(125, 249, 255, ${streak.alpha * (0.45 + intensity * 0.7)})`
        );
        grad.addColorStop(
          1,
          `rgba(205, 253, 255, ${streak.alpha * (0.65 + intensity * 0.6)})`
        );

        ctx.strokeStyle = grad;
        ctx.lineWidth = streak.thickness;
        ctx.beginPath();
        ctx.moveTo(tailX, streak.y);
        ctx.quadraticCurveTo(midX, streak.y + wave, streak.x, streak.y);
        ctx.stroke();

        // Small arrowhead tip showing current flow direction
        if (intensity > 0.28) {
          ctx.fillStyle = `rgba(205, 253, 255, ${streak.alpha * 0.85})`;
          ctx.beginPath();
          ctx.arc(streak.x, streak.y, streak.thickness * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Flowing eddy swirl arcs carried by the current
      for (const swirl of this.swirls) {
        const spin = this.time * 2.2 * dir + swirl.phase;
        ctx.strokeStyle = `rgba(160, 248, 255, ${swirl.alpha * (0.4 + intensity * 0.6)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(swirl.x, swirl.y, swirl.radius, spin, spin + Math.PI * 1.15);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  CoralBuilder.OceanCurrentSystem = OceanCurrentSystem;
})(window);
