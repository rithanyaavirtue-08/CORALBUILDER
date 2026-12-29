(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  class BubbleSystem {
    constructor(width, height, emitters = []) {
      this.width = width;
      this.height = height;
      this.emitters = emitters;
      this.bubbles = [];
      this._streamAccumulators = emitters.map(() => randomRange(0, 0.5));

      this._initAmbientBubbles();
    }

    setEmitters(emitters) {
      this.emitters = emitters;
      this._streamAccumulators = emitters.map(() => randomRange(0, 0.5));
    }

    resize(width, height, emitters) {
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

      if (emitters) {
        this.setEmitters(emitters);
      }
    }

    _initAmbientBubbles() {
      this.bubbles = Array.from({ length: Config.bubbles.ambientCount }, () =>
        this._createAmbientBubble(true)
      );
    }

    _createAmbientBubble(randomY) {
      return {
        type: "ambient",
        x: randomRange(12, Math.max(12, this.width - 12)),
        y: randomY ? randomRange(20, this.height) : this.height + randomRange(10, 70),
        radius: randomRange(Config.bubbles.minRadius, Config.bubbles.maxRadius),
        speed: randomRange(Config.bubbles.minSpeed, Config.bubbles.maxSpeed),
        wobbleAmp: randomRange(6, 18),
        wobbleFreq: randomRange(1.2, 2.7),
        phase: randomRange(0, Math.PI * 2),
        alpha: randomRange(0.24, 0.58),
      };
    }

    _createStreamBubble(emitter) {
      return {
        type: "stream",
        x: emitter.x + randomRange(-4, 4),
        y: emitter.y,
        radius: randomRange(2.2, 6.2),
        speed: randomRange(42, 82),
        wobbleAmp: randomRange(4, 11),
        wobbleFreq: randomRange(2.2, 3.8),
        phase: randomRange(0, Math.PI * 2),
        alpha: randomRange(0.38, 0.72),
      };
    }

    spawnBubble(x, y, options = {}) {
      if (this.bubbles.length >= 90) return;
      this.bubbles.push({
        type: "stream",
        x: x + randomRange(-2, 2),
        y,
        radius: options.radius || randomRange(2.4, 4.8),
        speed: options.speed || randomRange(44, 72),
        wobbleAmp: options.wobbleAmp || randomRange(4, 9),
        wobbleFreq: options.wobbleFreq || randomRange(2.4, 3.8),
        phase: randomRange(0, Math.PI * 2),
        alpha: options.alpha || randomRange(0.45, 0.78),
      });
    }

    update(dt) {
      for (let i = 0; i < this.emitters.length; i++) {
        this._streamAccumulators[i] += dt * Config.bubbles.streamRate;
        if (this._streamAccumulators[i] >= 1) {
          this._streamAccumulators[i] -= 1;
          if (this.bubbles.length < 90) {
            this.bubbles.push(this._createStreamBubble(this.emitters[i]));
          }
        }
      }

      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const bubble = this.bubbles[i];
        bubble.y -= bubble.speed * dt;
        bubble.phase += bubble.wobbleFreq * dt;

        if (bubble.y < -bubble.radius * 2) {
          if (bubble.type === "ambient") {
            this.bubbles[i] = this._createAmbientBubble(false);
          } else {
            this.bubbles.splice(i, 1);
          }
        }
      }
    }

    render(ctx) {
      ctx.save();
      for (const bubble of this.bubbles) {
        const drawX = bubble.x + Math.sin(bubble.phase) * bubble.wobbleAmp;
        const drawY = bubble.y;

        ctx.beginPath();
        ctx.arc(drawX, drawY, bubble.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(175, 244, 255, ${bubble.alpha * 0.24})`;
        ctx.fill();

        ctx.lineWidth = 1.15;
        ctx.strokeStyle = `rgba(220, 252, 255, ${bubble.alpha})`;
        ctx.stroke();

        if (bubble.radius >= 2.8) {
          ctx.beginPath();
          ctx.arc(
            drawX - bubble.radius * 0.32,
            drawY - bubble.radius * 0.32,
            bubble.radius * 0.25,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = `rgba(255, 255, 255, ${bubble.alpha * 0.92})`;
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  CoralBuilder.BubbleSystem = BubbleSystem;
})(window);
