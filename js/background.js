(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  class UnderwaterBackground {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;

      this.rays = [];
      this.bubbles = [];
      this.plankton = [];
      this.kelpBlades = [];

      this._initElements();
    }

    resize(width, height) {
      const prevWidth = this.width || width;
      const prevHeight = this.height || height;
      this.width = width;
      this.height = height;

      const scaleX = prevWidth > 0 ? width / prevWidth : 1;
      const scaleY = prevHeight > 0 ? height / prevHeight : 1;

      for (const bubble of this.bubbles) {
        bubble.x *= scaleX;
        bubble.y *= scaleY;
      }

      for (const mote of this.plankton) {
        mote.x *= scaleX;
        mote.y *= scaleY;
      }

      this._buildKelp();
    }

    _initElements() {
      this.rays = Array.from({ length: Config.lightRays.count }, (_, index) => {
        const spread = (index + 0.5) / Config.lightRays.count;
        return {
          baseXRatio: spread + randomRange(-0.05, 0.05),
          width: randomRange(Config.lightRays.minWidth, Config.lightRays.maxWidth),
          angle: randomRange(0.14, 0.28),
          phase: randomRange(0, Math.PI * 2),
          lengthRatio: randomRange(0.65, 0.95),
        };
      });

      this.bubbles = Array.from({ length: Config.bubbles.count }, () =>
        this._createBubble(true)
      );

      this.plankton = Array.from({ length: Config.plankton.count }, () => ({
        x: randomRange(0, this.width),
        y: randomRange(0, this.height * 0.9),
        radius: randomRange(Config.plankton.minRadius, Config.plankton.maxRadius),
        speedX: randomRange(-Config.plankton.driftSpeed, Config.plankton.driftSpeed),
        speedY: randomRange(-4, 6),
        phase: randomRange(0, Math.PI * 2),
        alpha: randomRange(0.18, 0.52),
      }));

      this._buildKelp();
    }

    _buildKelp() {
      const floorY = this.getSeabedTopY();
      this.kelpBlades = Array.from({ length: Config.seabed.kelpCount }, (_, i) => {
        const clusterOffset = ((i + 0.5) / Config.seabed.kelpCount) * this.width;
        return {
          x: clamp(clusterOffset + randomRange(-24, 24), 16, Math.max(16, this.width - 16)),
          y: floorY + randomRange(6, 20),
          height: randomRange(38, 92),
          width: randomRange(5, 10),
          phase: randomRange(0, Math.PI * 2),
          sway: randomRange(8, 18),
          hue: randomRange(148, 174),
        };
      });
    }

    _createBubble(randomY) {
      return {
        x: randomRange(0, this.width),
        y: randomY ? randomRange(0, this.height) : this.height + randomRange(10, 80),
        radius: randomRange(Config.bubbles.minRadius, Config.bubbles.maxRadius),
        speed: randomRange(Config.bubbles.minSpeed, Config.bubbles.maxSpeed),
        wobbleAmp: randomRange(6, 18),
        wobbleFreq: randomRange(1.2, 2.6),
        phase: randomRange(0, Math.PI * 2),
        alpha: randomRange(0.22, 0.58),
      };
    }

    getSeabedHeight() {
      return clamp(
        this.height * Config.seabed.heightRatio,
        Config.seabed.minHeight,
        Config.seabed.maxHeight
      );
    }

    getSeabedTopY() {
      return this.height - this.getSeabedHeight();
    }

    update(dt) {
      this.time += dt;

      for (const bubble of this.bubbles) {
        bubble.y -= bubble.speed * dt;
        bubble.phase += bubble.wobbleFreq * dt;

        if (bubble.y < -bubble.radius * 2) {
          Object.assign(bubble, this._createBubble(false));
        }
      }

      const seabedTop = this.getSeabedTopY();
      for (const mote of this.plankton) {
        mote.phase += dt * 1.1;
        mote.x += (mote.speedX + Math.sin(mote.phase) * 5) * dt;
        mote.y += (mote.speedY + Math.cos(mote.phase * 0.8) * 3) * dt;

        if (mote.x < -10) mote.x = this.width + 10;
        if (mote.x > this.width + 10) mote.x = -10;
        if (mote.y < 10) mote.y = seabedTop - 10;
        if (mote.y > seabedTop) mote.y = 12;
      }
    }

    render(ctx) {
      this._drawOceanGradient(ctx);
      this._drawSurfaceShimmer(ctx);
      this._drawLightRays(ctx);
      this._drawDistantReefSilhouettes(ctx);
      this._drawPlankton(ctx);
      this._drawSeabed(ctx);
      this._drawKelp(ctx);
      this._drawBubbles(ctx);
    }

    _drawOceanGradient(ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, this.height);
      grad.addColorStop(0, Config.ocean.surfaceColor);
      grad.addColorStop(0.28, Config.ocean.upperMidColor);
      grad.addColorStop(0.68, Config.ocean.lowerMidColor);
      grad.addColorStop(1, Config.ocean.deepColor);

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    _drawSurfaceShimmer(ctx) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);

      const waveStep = 28;
      for (let x = 0; x <= this.width + waveStep; x += waveStep) {
        const y =
          18 +
          Math.sin(x * 0.012 + this.time * 1.4) * 5 +
          Math.cos(x * 0.025 - this.time * 0.9) * 3;
        ctx.lineTo(x, y);
      }

      ctx.lineTo(this.width, 0);
      ctx.closePath();

      const shimmerGrad = ctx.createLinearGradient(0, 0, 0, 36);
      shimmerGrad.addColorStop(0, `rgba(175, 248, 255, ${Config.ocean.surfaceShimmerAlpha})`);
      shimmerGrad.addColorStop(1, "rgba(175, 248, 255, 0)");
      ctx.fillStyle = shimmerGrad;
      ctx.fill();
      ctx.restore();
    }

    _drawLightRays(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      for (const ray of this.rays) {
        const swayOffset = Math.sin(this.time * Config.lightRays.swaySpeed + ray.phase) * 34;
        const pulse = 0.78 + 0.22 * Math.sin(this.time * 0.55 + ray.phase);
        const topX = ray.baseXRatio * this.width + swayOffset;
        const rayLength = this.height * ray.lengthRatio;
        const bottomOffset = Math.tan(ray.angle) * rayLength;
        const bottomWidth = ray.width * 2.15;

        const grad = ctx.createLinearGradient(topX, 0, topX + bottomOffset, rayLength);
        grad.addColorStop(0, `rgba(165, 244, 255, ${Config.lightRays.alpha * pulse})`);
        grad.addColorStop(0.55, `rgba(110, 224, 245, ${Config.lightRays.alpha * 0.45 * pulse})`);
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

    _drawDistantReefSilhouettes(ctx) {
      const seabedTop = this.getSeabedTopY();

      this._drawRidgeLayer(ctx, seabedTop - 26, 34, 0.0045, 0.4, Config.seabed.ridgeBackColor);
      this._drawRidgeLayer(ctx, seabedTop - 10, 22, 0.0075, 1.9, Config.seabed.ridgeFrontColor);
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
          Math.cos(x * freq * 2.1 + phase) * (amplitude * 0.42);
        ctx.lineTo(x, y);
      }

      ctx.lineTo(this.width, this.height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawSeabed(ctx) {
      const seabedTop = this.getSeabedTopY();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, this.height);

      for (let x = 0; x <= this.width + 20; x += 20) {
        const dune =
          Math.sin(x * 0.0055 + 0.6) * 10 + Math.cos(x * 0.014) * 4;
        ctx.lineTo(x, seabedTop + dune);
      }

      ctx.lineTo(this.width, this.height);
      ctx.closePath();

      const sandGrad = ctx.createLinearGradient(0, seabedTop - 12, 0, this.height);
      sandGrad.addColorStop(0, Config.seabed.sandTopColor);
      sandGrad.addColorStop(1, Config.seabed.sandBottomColor);
      ctx.fillStyle = sandGrad;
      ctx.fill();

      // Subtle caustic highlights across the top edge of the sand
      ctx.strokeStyle = "rgba(182, 244, 255, 0.22)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    _drawKelp(ctx) {
      ctx.save();
      for (const blade of this.kelpBlades) {
        const swayTip = Math.sin(this.time * 1.4 + blade.phase) * blade.sway;
        const midX = blade.x + swayTip * 0.45;
        const tipX = blade.x + swayTip;
        const tipY = blade.y - blade.height;

        ctx.fillStyle = `hsla(${blade.hue}, 58%, 34%, 0.78)`;
        ctx.beginPath();
        ctx.moveTo(blade.x - blade.width * 0.5, blade.y);
        ctx.quadraticCurveTo(
          midX - blade.width * 0.45,
          blade.y - blade.height * 0.55,
          tipX,
          tipY
        );
        ctx.quadraticCurveTo(
          midX + blade.width * 0.45,
          blade.y - blade.height * 0.55,
          blade.x + blade.width * 0.5,
          blade.y
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawPlankton(ctx) {
      ctx.save();
      for (const mote of this.plankton) {
        ctx.fillStyle = `rgba(180, 245, 255, ${mote.alpha})`;
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawBubbles(ctx) {
      ctx.save();
      for (const bubble of this.bubbles) {
        const drawX = bubble.x + Math.sin(bubble.phase) * bubble.wobbleAmp;
        const drawY = bubble.y;

        ctx.beginPath();
        ctx.arc(drawX, drawY, bubble.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(170, 242, 255, ${bubble.alpha * 0.25})`;
        ctx.fill();

        ctx.lineWidth = 1.1;
        ctx.strokeStyle = `rgba(214, 250, 255, ${bubble.alpha})`;
        ctx.stroke();

        // Specular highlight
        if (bubble.radius >= 3) {
          ctx.beginPath();
          ctx.arc(
            drawX - bubble.radius * 0.32,
            drawY - bubble.radius * 0.32,
            bubble.radius * 0.24,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = `rgba(255, 255, 255, ${bubble.alpha * 0.9})`;
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  CoralBuilder.UnderwaterBackground = UnderwaterBackground;
})(window);
