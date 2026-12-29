(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  class UnderwaterBackground {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;

      this.rays = [];
      this.causticBands = [];
      this.plankton = [];
      this.distantFish = [];

      this._initElements();
    }

    resize(width, height) {
      const prevWidth = this.width || width;
      const prevHeight = this.height || height;
      this.width = width;
      this.height = height;

      const scaleX = prevWidth > 0 ? width / prevWidth : 1;
      const scaleY = prevHeight > 0 ? height / prevHeight : 1;

      for (const mote of this.plankton) {
        mote.x *= scaleX;
        mote.y *= scaleY;
      }

      for (const fish of this.distantFish) {
        fish.x *= scaleX;
        fish.y *= scaleY;
      }
    }

    _initElements() {
      this.rays = Array.from({ length: Config.lightRays.count }, (_, index) => {
        const spread = (index + 0.5) / Config.lightRays.count;
        return {
          baseXRatio: spread + randomRange(-0.04, 0.04),
          width: randomRange(Config.lightRays.minWidth, Config.lightRays.maxWidth),
          angle: randomRange(0.12, 0.26),
          phase: randomRange(0, Math.PI * 2),
          lengthRatio: randomRange(0.68, 0.96),
        };
      });

      this.causticBands = Array.from({ length: 4 }, (_, index) => ({
        yRatio: 0.08 + index * 0.075,
        amplitude: 6 + index * 2.5,
        freq: 0.014 - index * 0.002,
        speed: 1.1 - index * 0.16,
        phase: randomRange(0, Math.PI * 2),
        alpha: Config.ocean.causticAlpha * (1 - index * 0.18),
      }));

      this.plankton = Array.from({ length: Config.plankton.count }, () => ({
        x: randomRange(0, this.width),
        y: randomRange(14, this.height * 0.88),
        radius: randomRange(Config.plankton.minRadius, Config.plankton.maxRadius),
        speedX: randomRange(-Config.plankton.driftSpeed, Config.plankton.driftSpeed),
        speedY: randomRange(-5, 6),
        phase: randomRange(0, Math.PI * 2),
        alpha: randomRange(0.22, 0.62),
        tint: Math.random() > 0.3 ? "180, 248, 255" : "255, 232, 185",
      }));

      this.distantFish = Array.from({ length: 7 }, (_, i) => {
        const dir = i % 2 === 0 ? 1 : -1;
        return {
          x: randomRange(40, Math.max(80, this.width - 40)),
          y: randomRange(this.height * 0.24, this.height * 0.72),
          dir,
          speed: randomRange(16, 30) * dir,
          size: randomRange(8, 14),
          phase: i * 1.3,
          alpha: randomRange(0.14, 0.25),
        };
      });
    }

    update(dt) {
      this.time += dt;

      const maxY = Math.max(40, this.height * 0.9);
      for (const mote of this.plankton) {
        mote.phase += dt * 1.15;
        mote.x += (mote.speedX + Math.sin(mote.phase) * 6) * dt;
        mote.y += (mote.speedY + Math.cos(mote.phase * 0.85) * 3.5) * dt;

        if (mote.x < -10) mote.x = this.width + 10;
        if (mote.x > this.width + 10) mote.x = -10;
        if (mote.y < 12) mote.y = maxY - 12;
        if (mote.y > maxY) mote.y = 14;
      }

      for (const fish of this.distantFish) {
        fish.x += fish.speed * dt;
        fish.y += Math.sin(this.time * 1.4 + fish.phase) * 4 * dt;
        if (fish.x > this.width + 30) fish.x = -30;
        if (fish.x < -30) fish.x = this.width + 30;
      }
    }

    render(ctx, seabedTopY) {
      this._drawOceanGradient(ctx);
      this._drawSurfaceShimmer(ctx);
      this._drawCausticBands(ctx);
      this._drawLightRays(ctx);
      this._drawDistantReefSilhouettes(ctx, seabedTopY);
      this._drawDistantFish(ctx);
      this._drawPlankton(ctx);
    }

    _drawOceanGradient(ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, this.height);
      grad.addColorStop(0, Config.ocean.surfaceColor);
      grad.addColorStop(0.26, Config.ocean.upperMidColor);
      grad.addColorStop(0.66, Config.ocean.lowerMidColor);
      grad.addColorStop(1, Config.ocean.deepColor);

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    _drawSurfaceShimmer(ctx) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);

      const waveStep = 24;
      for (let x = 0; x <= this.width + waveStep; x += waveStep) {
        const y =
          20 +
          Math.sin(x * 0.012 + this.time * 1.45) * 6 +
          Math.cos(x * 0.026 - this.time * 0.95) * 3.5;
        ctx.lineTo(x, y);
      }

      ctx.lineTo(this.width, 0);
      ctx.closePath();

      const shimmerGrad = ctx.createLinearGradient(0, 0, 0, 42);
      shimmerGrad.addColorStop(0, `rgba(195, 252, 255, ${Config.ocean.surfaceShimmerAlpha})`);
      shimmerGrad.addColorStop(1, "rgba(195, 252, 255, 0)");
      ctx.fillStyle = shimmerGrad;
      ctx.fill();
      ctx.restore();
    }

    _drawCausticBands(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      for (const band of this.causticBands) {
        const baseY = this.height * band.yRatio;
        ctx.beginPath();
        for (let x = 0; x <= this.width + 24; x += 24) {
          const y =
            baseY +
            Math.sin(x * band.freq + this.time * band.speed + band.phase) * band.amplitude +
            Math.cos(x * band.freq * 1.9 - this.time * 0.7) * (band.amplitude * 0.45);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle = `rgba(145, 245, 255, ${band.alpha})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawLightRays(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      for (const ray of this.rays) {
        const swayOffset = Math.sin(this.time * Config.lightRays.swaySpeed + ray.phase) * 36;
        const pulse = 0.78 + 0.22 * Math.sin(this.time * 0.55 + ray.phase);
        const topX = ray.baseXRatio * this.width + swayOffset;
        const rayLength = this.height * ray.lengthRatio;
        const bottomOffset = Math.tan(ray.angle) * rayLength;
        const bottomWidth = ray.width * 2.25;

        const grad = ctx.createLinearGradient(topX, 0, topX + bottomOffset, rayLength);
        grad.addColorStop(0, `rgba(180, 248, 255, ${Config.lightRays.alpha * pulse})`);
        grad.addColorStop(0.55, `rgba(115, 228, 248, ${Config.lightRays.alpha * 0.45 * pulse})`);
        grad.addColorStop(1, "rgba(80, 200, 230, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(topX - ray.width * 0.5, 0);
        ctx.lineTo(topX + ray.width * 0.5, 0);
        ctx.lineTo(topX + bottomOffset + bottomWidth * 0.5, rayLength);
        ctx.lineTo(topX + bottomOffset - bottomWidth * 0.5, rayLength);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    _drawDistantReefSilhouettes(ctx, seabedTopY) {
      const floorY = seabedTopY || this.height * 0.84;
      this._drawRidgeLayer(ctx, floorY - 34, 38, 0.0044, 0.5, Config.seabed.ridgeFarColor);
      this._drawRidgeLayer(ctx, floorY - 14, 24, 0.0072, 2.1, Config.seabed.ridgeNearColor);
    }

    _drawRidgeLayer(ctx, baseY, amplitude, freq, phase, color) {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, this.height);

      for (let x = 0; x <= this.width + 24; x += 24) {
        const y =
          baseY +
          Math.sin(x * freq + phase) * amplitude +
          Math.cos(x * freq * 2.2 + phase) * (amplitude * 0.45);
        ctx.lineTo(x, y);
      }

      ctx.lineTo(this.width, this.height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawDistantFish(ctx) {
      ctx.save();
      for (const fish of this.distantFish) {
        ctx.save();
        ctx.translate(fish.x, fish.y);
        ctx.scale(fish.dir, 1);
        ctx.fillStyle = `rgba(110, 218, 242, ${fish.alpha})`;

        const s = fish.size;
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        const tailWag = Math.sin(this.time * 6 + fish.phase) * 1.8;
        ctx.beginPath();
        ctx.moveTo(-s * 0.75, 0);
        ctx.lineTo(-s * 1.35, -s * 0.36 + tailWag);
        ctx.lineTo(-s * 1.35, s * 0.36 + tailWag);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }
      ctx.restore();
    }

    _drawPlankton(ctx) {
      ctx.save();
      for (const mote of this.plankton) {
        const twinkle = 0.72 + 0.28 * Math.sin(this.time * 2.2 + mote.phase);
        ctx.fillStyle = `rgba(${mote.tint}, ${mote.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  CoralBuilder.UnderwaterBackground = UnderwaterBackground;
})(window);
