(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  const FISH_STYLES = [
    { name: "clown", body: "#ff6b35", stripe: "#fff3e6", fin: "#ffd166" },
    { name: "tang", body: "#2563eb", stripe: "#38bdf8", fin: "#fde047" },
    { name: "butterfly", body: "#facc15", stripe: "#1e293b", fin: "#fef08a" },
    { name: "damsel", body: "#06b6d4", stripe: "#a5f3fc", fin: "#5eead4" },
  ];

  class ReefLife {
    constructor(width, height, getSeabedTopY) {
      this.width = width;
      this.height = height;
      this.getSeabedTopY = getSeabedTopY || (() => this.height * 0.84);
      this.time = 0;
      this.restoredRatio = 0;

      this.fish = [];
      this.waterParticles = [];

      this._initFish();
      this._initWaterParticles();
    }

    _initFish() {
      const count = 10;
      this.fish = Array.from({ length: count }, (_, i) => {
        const dir = i % 2 === 0 ? 1 : -1;
        const style = FISH_STYLES[i % FISH_STYLES.length];
        const minY = 120;
        const maxY = Math.max(200, this.getSeabedTopY() - 36);
        return {
          x: ((i + 0.5) / count) * this.width,
          y: minY + ((i * 0.29) % 0.82) * (maxY - minY),
          dir,
          speed: randomRange(32, 62),
          size: randomRange(9, 14),
          bobAmp: randomRange(4, 10),
          bobFreq: randomRange(1.4, 2.5),
          phase: i * 1.15,
          style,
          extraLively: i >= 6,
        };
      });
    }

    _initWaterParticles() {
      const count = 36;
      this.waterParticles = Array.from({ length: count }, (_, i) => ({
        x: randomRange(0, this.width),
        y: randomRange(48, Math.max(120, this.getSeabedTopY() - 10)),
        vx: randomRange(-12, 12),
        vy: randomRange(-6, 6),
        radius: randomRange(1.0, 2.4),
        phase: i * 0.7,
        alpha: randomRange(0.22, 0.56),
        tint: i % 3 === 0 ? "186, 248, 255" : i % 3 === 1 ? "255, 243, 196" : "134, 239, 172",
      }));
    }

    setRestoredRatio(ratio) {
      this.restoredRatio = clamp(ratio || 0, 0, 1);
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
      for (const f of this.fish) {
        f.x *= scaleX;
        f.y *= scaleY;
      }
      for (const p of this.waterParticles) {
        p.x *= scaleX;
        p.y *= scaleY;
      }
    }

    update(dt, currentForce = null) {
      this.time += dt;

      const seabedTop = this.getSeabedTopY();
      const minY = 90;
      const maxY = Math.max(minY + 40, seabedTop - 28);
      const currentVx = currentForce ? currentForce.vx || 0 : 0;
      const currentVy = currentForce ? currentForce.vy || 0 : 0;
      const vitalityBoost = 1 + this.restoredRatio * 0.25;

      for (const f of this.fish) {
        const swimSpeed = f.dir * f.speed * vitalityBoost + currentVx * 0.18;
        f.x += swimSpeed * dt;
        f.y += Math.sin(this.time * f.bobFreq + f.phase) * f.bobAmp * dt;

        if (swimSpeed > 2) f.dir = 1;
        else if (swimSpeed < -2) f.dir = -1;

        if (f.x > this.width + 36) f.x = -36;
        else if (f.x < -36) f.x = this.width + 36;

        f.y = clamp(f.y, minY, maxY);
      }

      for (const p of this.waterParticles) {
        p.x += (p.vx + currentVx * 0.42 + Math.sin(this.time + p.phase) * 6) * dt;
        p.y += (p.vy + currentVy * 0.3 + Math.cos(this.time * 0.9 + p.phase) * 4) * dt;

        if (p.x > this.width + 10) p.x = -10;
        else if (p.x < -10) p.x = this.width + 10;

        if (p.y > seabedTop) p.y = 48;
        else if (p.y < 44) p.y = seabedTop - 8;
      }
    }

    render(ctx) {
      this._drawWaterParticles(ctx);
      this._drawFish(ctx);
    }

    _drawWaterParticles(ctx) {
      ctx.save();
      for (const p of this.waterParticles) {
        const twinkle = 0.65 + 0.35 * Math.sin(this.time * 2.5 + p.phase);
        ctx.fillStyle = `rgba(${p.tint}, ${p.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawFish(ctx) {
      ctx.save();
      for (const f of this.fish) {
        // Extra lively reef fish fade in smoothly as the reef is restored
        if (f.extraLively && this.restoredRatio < 0.2) continue;

        const tailWag = Math.sin(this.time * 8.5 + f.phase) * 3.2;
        const s = f.size;

        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(f.dir, 1);

        // Tail fin
        ctx.fillStyle = f.style.fin;
        ctx.beginPath();
        ctx.moveTo(-s * 0.72, 0);
        ctx.lineTo(-s * 1.38, -s * 0.48 + tailWag * 0.5);
        ctx.lineTo(-s * 1.38, s * 0.48 + tailWag * 0.5);
        ctx.closePath();
        ctx.fill();

        // Dorsal fin
        ctx.beginPath();
        ctx.moveTo(-s * 0.25, -s * 0.48);
        ctx.quadraticCurveTo(-s * 0.1, -s * 0.85, s * 0.25, -s * 0.45);
        ctx.closePath();
        ctx.fill();

        // Body
        ctx.fillStyle = f.style.body;
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();

        // Stripe accent
        ctx.fillStyle = f.style.stripe;
        ctx.beginPath();
        ctx.ellipse(-s * 0.15, 0, s * 0.2, s * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Eye
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(s * 0.52, -s * 0.12, s * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(s * 0.56, -s * 0.12, s * 0.09, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
      ctx.restore();
    }
  }

  CoralBuilder.ReefLife = ReefLife;
})(window);
