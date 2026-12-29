(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(start, end, factor) {
    return start + (end - start) * clamp(factor, 0, 1);
  }

  class Diver {
    constructor(x, y, options = {}) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.currentDriftVx = 0;
      this.currentDriftVy = 0;
      this.knockbackVx = 0;
      this.knockbackVy = 0;
      this.hitCooldown = 0;

      this.facing = 1; // 1 = right, -1 = left
      this.tilt = 0;
      this.time = 0;
      this.swimCycle = 0;
      this._bubbleTimer = 0.25;
      this._blinkTimer = 2.6;

      this.onSpawnBubble = options.onSpawnBubble || null;
    }

    applyImpulse(vx, vy) {
      this.knockbackVx = vx;
      this.knockbackVy = vy;
      this.hitCooldown = Config.diver.hitCooldownSeconds || 0.9;
    }

    resetMotion() {
      this.vx = 0;
      this.vy = 0;
      this.currentDriftVx = 0;
      this.currentDriftVy = 0;
      this.knockbackVx = 0;
      this.knockbackVy = 0;
      this.hitCooldown = 0;
    }

    update(dt, inputVector, bounds, currentForce = null) {
      this.time += dt;
      if (this.hitCooldown > 0) {
        this.hitCooldown = Math.max(0, this.hitCooldown - dt);
      }

      const dirX = inputVector ? inputVector.x : 0;
      const dirY = inputVector ? inputVector.y : 0;
      const isMoving = Math.abs(dirX) > 0.01 || Math.abs(dirY) > 0.01;

      const cfg = Config.diver;
      const targetVx = dirX * cfg.maxSpeed;
      const targetVy = dirY * cfg.maxSpeed;

      // Smooth underwater acceleration & water drag
      if (isMoving) {
        const accelStep = cfg.acceleration * dt;
        this.vx = this._moveToward(this.vx, targetVx, accelStep);
        this.vy = this._moveToward(this.vy, targetVy, accelStep);
      } else {
        const damping = Math.exp(-cfg.drag * dt);
        this.vx *= damping;
        this.vy *= damping;
        if (Math.abs(this.vx) < 0.5) this.vx = 0;
        if (Math.abs(this.vy) < 0.5) this.vy = 0;
      }

      // Controlled ocean current influence (smoothed & bounded below diver swim speed)
      const influence = isMoving
        ? cfg.currentInfluenceMoving || 0.36
        : cfg.currentInfluenceIdle || 0.58;
      const maxDrift = cfg.maxCurrentDrift || 95;
      const rawCurrentVx = currentForce ? (currentForce.vx || 0) * influence : 0;
      const rawCurrentVy = currentForce ? (currentForce.vy || 0) * influence : 0;
      const targetDriftVx = clamp(rawCurrentVx, -maxDrift, maxDrift);
      const targetDriftVy = clamp(rawCurrentVy, -maxDrift * 0.6, maxDrift * 0.6);

      this.currentDriftVx = lerp(this.currentDriftVx, targetDriftVx, dt * 5.5);
      this.currentDriftVy = lerp(this.currentDriftVy, targetDriftVy, dt * 5.5);

      // Decay obstacle bump knockback smoothly
      const kbDamping = Math.exp(-(cfg.knockbackDrag || 7.5) * dt);
      this.knockbackVx *= kbDamping;
      this.knockbackVy *= kbDamping;
      if (Math.abs(this.knockbackVx) < 0.5) this.knockbackVx = 0;
      if (Math.abs(this.knockbackVy) < 0.5) this.knockbackVy = 0;

      this.x += (this.vx + this.currentDriftVx + this.knockbackVx) * dt;
      this.y += (this.vy + this.currentDriftVy + this.knockbackVy) * dt;

      this.clampToBounds(bounds);

      // Update facing direction smoothly when horizontal input is given
      if (dirX > 0.05) this.facing = 1;
      else if (dirX < -0.05) this.facing = -1;

      // Compute gentle body tilt based on movement velocity
      const speedRatioX = clamp(Math.abs(this.vx) / cfg.maxSpeed, 0, 1);
      const speedRatioY = clamp(this.vy / cfg.maxSpeed, -1, 1);
      const targetTilt = speedRatioY * cfg.maxTiltRadians + speedRatioX * 0.09;
      this.tilt = lerp(this.tilt, targetTilt, dt * 10);

      // Advance kick/swim cycle faster while actively swimming
      const speed = Math.hypot(this.vx, this.vy);
      const kickRate = 3.4 + (speed / cfg.maxSpeed) * 7.5;
      this.swimCycle += dt * kickRate;

      // Blink timer
      this._blinkTimer -= dt;
      if (this._blinkTimer <= -0.14) {
        this._blinkTimer = 2.8 + Math.random() * 2.4;
      }

      // Emit scuba regulator bubbles
      this._bubbleTimer -= dt;
      const interval = isMoving ? cfg.bubbleIntervalMoving : cfg.bubbleIntervalIdle;
      if (this._bubbleTimer <= 0) {
        this._bubbleTimer = interval;
        if (this.onSpawnBubble) {
          const mouthX = this.x + this.facing * 18;
          const mouthY = this.y - 6 + this.getBobOffset();
          this.onSpawnBubble(mouthX, mouthY, {
            radius: isMoving ? 3.8 : 3.0,
            speed: isMoving ? 62 : 48,
          });
        }
      }
    }

    _moveToward(current, target, maxDelta) {
      if (Math.abs(target - current) <= maxDelta) return target;
      return current + Math.sign(target - current) * maxDelta;
    }

    getBoundsRect(bounds) {
      const cfg = Config.diver;
      const minX = cfg.sideMargin;
      const maxX = Math.max(minX, bounds.width - cfg.sideMargin);
      const minY = cfg.topMargin;

      const floorY =
        typeof bounds.getFloorYAt === "function"
          ? bounds.getFloorYAt(clamp(this.x, minX, maxX))
          : bounds.height;
      const maxY = Math.max(minY, floorY - cfg.bottomMargin);

      return { minX, maxX, minY, maxY };
    }

    clampToBounds(bounds) {
      if (!bounds) return;
      const rect = this.getBoundsRect(bounds);

      if (this.x < rect.minX) {
        this.x = rect.minX;
        if (this.vx < 0) this.vx = 0;
      } else if (this.x > rect.maxX) {
        this.x = rect.maxX;
        if (this.vx > 0) this.vx = 0;
      }

      if (this.y < rect.minY) {
        this.y = rect.minY;
        if (this.vy < 0) this.vy = 0;
      } else if (this.y > rect.maxY) {
        this.y = rect.maxY;
        if (this.vy > 0) this.vy = 0;
      }
    }

    getBobOffset() {
      return (
        Math.sin(this.time * Config.diver.bobFrequency) *
        Config.diver.bobAmplitude
      );
    }

    render(ctx) {
      const drawY = this.y + this.getBobOffset();
      const finKick = Math.sin(this.swimCycle) * 0.36;
      const armWave = Math.cos(this.swimCycle * 0.8) * 0.16;
      const isBlinking = this._blinkTimer < 0;

      ctx.save();
      if (this.hitCooldown > 0) {
        ctx.globalAlpha = 0.65 + 0.3 * Math.sin(this.time * 28);
      }
      ctx.translate(this.x, drawY);
      ctx.scale(this.facing, 1);
      ctx.rotate(this.tilt);

      // Soft ambient glow behind cute diver so they pop nicely against deep ocean
      const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 44);
      aura.addColorStop(0, "rgba(150, 245, 255, 0.18)");
      aura.addColorStop(1, "rgba(150, 245, 255, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();

      // 1. Back flipper (sunny gold)
      this._drawFlipper(ctx, -20, 6, -finKick - 0.14, "#e6a800");

      // 2. Cute scuba tank on back
      ctx.save();
      ctx.translate(-12, -2);
      ctx.rotate(-0.18);
      ctx.fillStyle = "#ffd166";
      ctx.strokeStyle = "#d99b26";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-6, -12, 11, 22, 5.5);
      ctx.fill();
      ctx.stroke();

      // Tank cap & band
      ctx.fillStyle = "#7a8c9e";
      ctx.beginPath();
      ctx.roundRect(-3.5, -16, 6, 5, 2);
      ctx.fill();
      ctx.fillStyle = "#2ec4b6";
      ctx.fillRect(-5.5, -3, 10, 4);
      ctx.restore();

      // 3. Front flipper (bright yellow)
      this._drawFlipper(ctx, -18, 8, finKick + 0.14, "#ffd166");

      // 4. Wetsuit torso (coral-tangerine with teal accent & belt)
      ctx.save();
      ctx.rotate(0.14);
      ctx.fillStyle = "#ff6f59";
      ctx.beginPath();
      ctx.ellipse(-2, 4, 15, 11, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Teal wetsuit stripe
      ctx.fillStyle = "#2ec4b6";
      ctx.beginPath();
      ctx.ellipse(0, 5, 9, 5.5, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Yellow utility belt
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(-4, 13);
      ctx.stroke();
      ctx.restore();

      // 5. Cute wetsuit arm & diving glove
      ctx.save();
      ctx.translate(4, 7);
      ctx.rotate(armWave);
      ctx.strokeStyle = "#ff6f59";
      ctx.lineWidth = 6.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.lineTo(10, 4);
      ctx.stroke();

      // Teal glove
      ctx.fillStyle = "#2ec4b6";
      ctx.beginPath();
      ctx.arc(11, 4.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 6. Cute rounded head & diving hood
      ctx.save();
      ctx.translate(9, -7);

      // Hood/helmet outer shell
      ctx.fillStyle = "#2ec4b6";
      ctx.beginPath();
      ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
      ctx.fill();

      // Coral-pink hood trim
      ctx.strokeStyle = "#ff6f59";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 13.5, Math.PI * 0.65, Math.PI * 1.45);
      ctx.stroke();

      // Face / inner window
      ctx.fillStyle = "#ffe2c6";
      ctx.beginPath();
      ctx.ellipse(3.5, 0.5, 9.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute rosy cheek
      ctx.fillStyle = "rgba(255, 120, 140, 0.55)";
      ctx.beginPath();
      ctx.ellipse(5, 4.2, 2.7, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute expressive eyes
      if (isBlinking) {
        ctx.strokeStyle = "#243447";
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(2.5, -1.5);
        ctx.lineTo(5.8, -1.5);
        ctx.moveTo(8.2, -1.5);
        ctx.lineTo(11, -1.5);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#243447";
        ctx.beginPath();
        ctx.arc(4.2, -1.6, 2.1, 0, Math.PI * 2);
        ctx.arc(9.6, -1.6, 2.0, 0, Math.PI * 2);
        ctx.fill();

        // Eye sparkles
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(4.8, -2.3, 0.8, 0, Math.PI * 2);
        ctx.arc(10.1, -2.3, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }

      // Scuba regulator mouthpiece
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.roundRect(7, 4.5, 6.5, 4.5, 2);
      ctx.fill();
      ctx.fillStyle = "#354f63";
      ctx.beginPath();
      ctx.arc(11.5, 6.7, 1.7, 0, Math.PI * 2);
      ctx.fill();

      // Glossy cyan glass diving mask over eyes
      ctx.fillStyle = "rgba(150, 244, 255, 0.34)";
      ctx.strokeStyle = "#165c73";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-1.5, -6.5, 15.5, 10, 4.5);
      ctx.fill();
      ctx.stroke();

      // Visor highlight glare
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(1.5, -4.4);
      ctx.lineTo(5.2, -4.4);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    }

    _drawFlipper(ctx, x, y, angle, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      // Leg joining body to flipper
      ctx.strokeStyle = "#ff6f59";
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(6, -2);
      ctx.lineTo(-4, 0);
      ctx.stroke();

      // Flipper blade
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-2, -2);
      ctx.quadraticCurveTo(-15, -6.5, -18, -1.5);
      ctx.quadraticCurveTo(-18, 4.5, -14, 5.5);
      ctx.quadraticCurveTo(-7, 4, -2, 2);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  CoralBuilder.Diver = Diver;
})(window);
