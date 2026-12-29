(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function createRng(seed) {
    let state = seed >>> 0;
    return function next() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  class SeabedEnvironment {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;

      this.rocks = [];
      this.pebbles = [];
      this.seaPlants = [];
      this.corals = [];
      this.bubbleEmitters = [];

      this._buildLayout();
    }

    resize(width, height) {
      this.width = width;
      this.height = height;
      this._buildLayout();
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

    getFloorYAt(x) {
      const topY = this.getSeabedTopY();
      return (
        topY +
        Math.sin(x * 0.0052 + 0.6) * 11 +
        Math.cos(x * 0.0135) * 4.5
      );
    }

    getBubbleEmitters() {
      return this.bubbleEmitters;
    }

    _buildLayout() {
      const rng = createRng(42026);
      const rand = (min, max) => min + rng() * (max - min);

      this.rocks = [];
      this.pebbles = [];
      this.seaPlants = [];
      this.corals = [];
      this.bubbleEmitters = [];

      // 1. Pebbles & small shells embedded in the sand
      for (let i = 0; i < Config.seabed.pebbleCount; i++) {
        const x = rand(18, Math.max(24, this.width - 18));
        const floorY = this.getFloorYAt(x);
        this.pebbles.push({
          x,
          y: floorY + rand(8, this.getSeabedHeight() * 0.72),
          rx: rand(3, 8),
          ry: rand(1.8, 4.2),
          rot: rand(-0.4, 0.4),
          color: pick(rng, ["#a68863", "#7e6b58", "#d2b48c", "#957b66", "#5e6f7a"]),
        });
      }

      // 2. Layered seabed rocks & reef boulders
      const rockCount = Config.seabed.rockCount;
      for (let i = 0; i < rockCount; i++) {
        const slot = (i + 0.5) / rockCount;
        const x = clamp(
          slot * this.width + rand(-this.width * 0.04, this.width * 0.04),
          45,
          Math.max(45, this.width - 45)
        );
        const floorY = this.getFloorYAt(x);
        const w = rand(58, 118);
        const h = rand(32, 66);
        const palette = pick(rng, Config.palettes.rocks);
        const hasVent = i % 3 === 1;

        this.rocks.push({
          x,
          y: floorY + rand(6, 16),
          width: w,
          height: h,
          skew: rand(-0.18, 0.18),
          palette,
          hasMoss: rng() > 0.28,
          layer: i % 2 === 0 ? "back" : "front",
        });

        if (hasVent) {
          this.bubbleEmitters.push({
            x: x + rand(-w * 0.16, w * 0.16),
            y: floorY - h * 0.55,
          });
        }
      }

      // 3. Sea plants (kelp ribbons, seagrass tufts, anemones)
      const plantCount = Config.seabed.seaPlantCount;
      for (let i = 0; i < plantCount; i++) {
        const slot = (i + 0.5) / plantCount;
        const x = clamp(
          slot * this.width + rand(-24, 24),
          18,
          Math.max(18, this.width - 18)
        );
        const floorY = this.getFloorYAt(x);
        const kindRoll = rng();
        const kind = kindRoll < 0.42 ? "kelp" : kindRoll < 0.8 ? "seagrass" : "anemone";

        if (kind === "kelp") {
          const color = pick(rng, Config.palettes.seaPlants);
          this.seaPlants.push({
            kind,
            x,
            y: floorY + rand(4, 14),
            height: rand(68, 136),
            width: rand(7, 12),
            sway: rand(10, 20),
            phase: rand(0, Math.PI * 2),
            color,
            leafSide: rng() > 0.5 ? 1 : -1,
          });
        } else if (kind === "seagrass") {
          const color = pick(rng, Config.palettes.seaPlants);
          this.seaPlants.push({
            kind,
            x,
            y: floorY + rand(5, 16),
            blades: Math.floor(rand(4, 7)),
            height: rand(34, 66),
            sway: rand(7, 14),
            phase: rand(0, Math.PI * 2),
            color,
          });
        } else {
          this.seaPlants.push({
            kind,
            x,
            y: floorY + rand(2, 12),
            tentacles: Math.floor(rand(7, 11)),
            radius: rand(22, 34),
            phase: rand(0, Math.PI * 2),
            palette: pick(rng, Config.palettes.corals.anemone),
          });
        }
      }

      // 4. Colorful coral formations along the seabed (all 5 core species + tube corals)
      const coralCount = Config.seabed.coralClusterCount;
      const coralTypes = ["staghorn", "brain", "mushroom", "seaFan", "table", "tube"];
      for (let i = 0; i < coralCount; i++) {
        const slot = (i + 0.5) / coralCount;
        const x = clamp(
          slot * this.width + rand(-28, 28),
          34,
          Math.max(34, this.width - 34)
        );
        const floorY = this.getFloorYAt(x);
        const type = coralTypes[i % coralTypes.length];

        if (type === "staghorn") {
          this.corals.push({
            type,
            x,
            y: floorY + rand(2, 10),
            scale: rand(0.85, 1.25),
            swayPhase: rand(0, Math.PI * 2),
            palette: pick(rng, Config.palettes.corals.staghorn),
          });
        } else if (type === "brain") {
          this.corals.push({
            type,
            x,
            y: floorY + rand(4, 14),
            rx: rand(24, 38),
            ry: rand(18, 28),
            palette: pick(rng, Config.palettes.corals.brain),
          });
        } else if (type === "mushroom") {
          this.corals.push({
            type,
            x,
            y: floorY + rand(4, 12),
            scale: rand(0.9, 1.2),
            palette: pick(rng, Config.palettes.corals.anemone),
          });
        } else if (type === "table") {
          this.corals.push({
            type,
            x,
            y: floorY + rand(4, 12),
            scale: rand(0.95, 1.25),
          });
        } else if (type === "tube") {
          const tubeCount = Math.floor(rand(4, 7));
          const tubes = Array.from({ length: tubeCount }, (_, idx) => {
            const spread = ((idx / Math.max(1, tubeCount - 1)) - 0.5) * 34;
            return {
              dx: spread + rand(-3, 3),
              height: rand(26, 56),
              width: rand(7, 11),
              tilt: rand(-0.14, 0.14),
            };
          });
          this.corals.push({
            type,
            x,
            y: floorY + rand(4, 12),
            tubes,
            palette: pick(rng, Config.palettes.corals.tube),
          });

          if (i % 2 === 0) {
            this.bubbleEmitters.push({
              x,
              y: floorY - 38,
            });
          }
        } else {
          this.corals.push({
            type: "seaFan",
            x,
            y: floorY + rand(2, 10),
            height: rand(48, 82),
            spread: rand(34, 52),
            phase: rand(0, Math.PI * 2),
            palette: pick(rng, Config.palettes.corals.seaFan),
          });
        }
      }
    }

    update(dt) {
      this.time += dt;
    }

    render(ctx) {
      this._drawRocks(ctx, "back");
      this._drawSeabed(ctx);
      this._drawPebbles(ctx);
      this._drawSeaPlants(ctx, "kelp");
      this._drawCorals(ctx);
      this._drawRocks(ctx, "front");
      this._drawSeaPlants(ctx, "seagrass");
      this._drawSeaPlants(ctx, "anemone");
    }

    _drawSeabed(ctx) {
      const topY = this.getSeabedTopY();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, this.height);

      for (let x = 0; x <= this.width + 20; x += 20) {
        ctx.lineTo(x, this.getFloorYAt(x));
      }

      ctx.lineTo(this.width, this.height);
      ctx.closePath();

      const sandGrad = ctx.createLinearGradient(0, topY - 14, 0, this.height);
      sandGrad.addColorStop(0, Config.seabed.sandTopColor);
      sandGrad.addColorStop(0.35, Config.seabed.sandMidColor);
      sandGrad.addColorStop(1, Config.seabed.sandBottomColor);
      ctx.fillStyle = sandGrad;
      ctx.fill();

      // Sunlit caustic rim along the sand crest
      ctx.strokeStyle = "rgba(195, 248, 255, 0.28)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Subtle sand ripples across the floor
      ctx.strokeStyle = "rgba(255, 236, 198, 0.14)";
      ctx.lineWidth = 1.5;
      for (let row = 0; row < 2; row++) {
        ctx.beginPath();
        const offsetY = 22 + row * 24;
        for (let x = 0; x <= this.width + 24; x += 24) {
          const y = this.getFloorYAt(x) + offsetY + Math.sin(x * 0.02 + row) * 2.5;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPebbles(ctx) {
      ctx.save();
      for (const pebble of this.pebbles) {
        ctx.save();
        ctx.translate(pebble.x, pebble.y);
        ctx.rotate(pebble.rot);
        ctx.fillStyle = pebble.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pebble.rx, pebble.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawRocks(ctx, layer) {
      ctx.save();
      for (const rock of this.rocks) {
        if (rock.layer !== layer) continue;

        const { x, y, width, height, skew, palette } = rock;
        const left = x - width * 0.5;
        const right = x + width * 0.5;
        const top = y - height;

        // Main boulder silhouette
        ctx.beginPath();
        ctx.moveTo(left, y + 6);
        ctx.quadraticCurveTo(left - width * 0.06, top + height * 0.35, x - width * 0.24 + skew * 20, top + height * 0.08);
        ctx.quadraticCurveTo(x + skew * 18, top - height * 0.08, x + width * 0.26 + skew * 14, top + height * 0.14);
        ctx.quadraticCurveTo(right + width * 0.05, top + height * 0.42, right, y + 6);
        ctx.closePath();

        const rockGrad = ctx.createLinearGradient(left, top, right, y);
        rockGrad.addColorStop(0, palette.highlight);
        rockGrad.addColorStop(0.55, palette.base);
        rockGrad.addColorStop(1, palette.shadow);
        ctx.fillStyle = rockGrad;
        ctx.fill();

        // Highlight facet on upper left edge
        ctx.beginPath();
        ctx.moveTo(left + width * 0.12, y - height * 0.32);
        ctx.quadraticCurveTo(x - width * 0.14, top + height * 0.12, x + width * 0.14, top + height * 0.15);
        ctx.strokeStyle = "rgba(210, 244, 255, 0.18)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Moss / coralline cap
        if (rock.hasMoss) {
          ctx.beginPath();
          ctx.ellipse(
            x - width * 0.08,
            top + height * 0.22,
            width * 0.26,
            height * 0.12,
            -0.12,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = palette.moss;
          ctx.globalAlpha = 0.65;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
    }

    _drawSeaPlants(ctx, filterKind) {
      ctx.save();
      for (const plant of this.seaPlants) {
        if (plant.kind !== filterKind) continue;

        if (plant.kind === "kelp") {
          this._drawKelpBlade(ctx, plant);
        } else if (plant.kind === "seagrass") {
          this._drawSeagrassTuft(ctx, plant);
        } else if (plant.kind === "anemone") {
          this._drawAnemone(ctx, plant);
        }
      }
      ctx.restore();
    }

    _drawKelpBlade(ctx, kelp) {
      const swayTip = Math.sin(this.time * 1.4 + kelp.phase) * kelp.sway;
      const midX = kelp.x + swayTip * 0.45;
      const tipX = kelp.x + swayTip;
      const tipY = kelp.y - kelp.height;
      const { hue, sat, light } = kelp.color;

      ctx.fillStyle = `hsla(${hue}, ${sat}%, ${light}%, 0.86)`;
      ctx.beginPath();
      ctx.moveTo(kelp.x - kelp.width * 0.5, kelp.y);
      ctx.quadraticCurveTo(
        midX - kelp.width * 0.55,
        kelp.y - kelp.height * 0.52,
        tipX,
        tipY
      );
      ctx.quadraticCurveTo(
        midX + kelp.width * 0.55,
        kelp.y - kelp.height * 0.52,
        kelp.x + kelp.width * 0.5,
        kelp.y
      );
      ctx.closePath();
      ctx.fill();

      // Side leaf fronds
      for (let step = 0.32; step <= 0.78; step += 0.22) {
        const lx = kelp.x + swayTip * step * 0.85;
        const ly = kelp.y - kelp.height * step;
        const dir = step > 0.5 ? -kelp.leafSide : kelp.leafSide;
        ctx.beginPath();
        ctx.ellipse(
          lx + dir * 8,
          ly,
          10,
          3.8,
          dir * 0.45 + swayTip * 0.01,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = `hsla(${hue + 6}, ${sat + 4}%, ${light + 7}%, 0.82)`;
        ctx.fill();
      }
    }

    _drawSeagrassTuft(ctx, tuft) {
      const { hue, sat, light } = tuft.color;
      for (let i = 0; i < tuft.blades; i++) {
        const spread = (i - (tuft.blades - 1) / 2) * 5;
        const bladeHeight = tuft.height * (0.76 + (i % 3) * 0.14);
        const sway = Math.sin(this.time * 1.85 + tuft.phase + i * 0.4) * tuft.sway;

        ctx.beginPath();
        ctx.moveTo(tuft.x + spread * 0.45, tuft.y);
        ctx.quadraticCurveTo(
          tuft.x + spread + sway * 0.5,
          tuft.y - bladeHeight * 0.55,
          tuft.x + spread * 1.45 + sway,
          tuft.y - bladeHeight
        );
        ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${light + (i % 2) * 6}%, 0.9)`;
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.stroke();
      }
    }

    _drawAnemone(ctx, anemone) {
      const { x, y, tentacles, radius, phase, palette } = anemone;

      for (let i = 0; i < tentacles; i++) {
        const t = i / (tentacles - 1);
        const angle = -Math.PI * (0.14 + t * 0.72);
        const sway = Math.sin(this.time * 2.1 + phase + i * 0.55) * 5;
        const tipX = x + Math.cos(angle) * radius + sway;
        const tipY = y + Math.sin(angle) * radius;
        const ctrlX = x + Math.cos(angle) * radius * 0.5 + sway * 0.4;
        const ctrlY = y + Math.sin(angle) * radius * 0.55;

        ctx.beginPath();
        ctx.moveTo(x + (t - 0.5) * 14, y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
        ctx.strokeStyle = palette.base;
        ctx.lineWidth = 4.2;
        ctx.lineCap = "round";
        ctx.stroke();

        // Glowing tentacle tip
        ctx.beginPath();
        ctx.arc(tipX, tipY, 2.7, 0, Math.PI * 2);
        ctx.fillStyle = palette.tip;
        ctx.fill();
      }
    }

    _drawCorals(ctx) {
      ctx.save();
      for (const coral of this.corals) {
        if (coral.type === "staghorn") {
          this._drawStaghornCoral(ctx, coral);
        } else if (coral.type === "brain") {
          this._drawBrainCoral(ctx, coral);
        } else if (coral.type === "tube") {
          this._drawTubeCoral(ctx, coral);
        } else if (coral.type === "seaFan") {
          this._drawSeaFan(ctx, coral);
        } else if (coral.type === "mushroom") {
          this._drawMushroomCoral(ctx, coral);
        } else if (coral.type === "table") {
          this._drawTableCoral(ctx, coral);
        }
      }
      ctx.restore();
    }

    _drawMushroomCoral(ctx, coral) {
      const { x, y, scale, palette } = coral;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      ctx.fillStyle = "#ffd6e0";
      ctx.beginPath();
      ctx.roundRect(-5, -16, 10, 16, 4);
      ctx.fill();

      ctx.fillStyle = palette.base;
      ctx.beginPath();
      ctx.ellipse(0, -14, 21, 14, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = palette.tip;
      for (const [sx, sy, r] of [[-8, -20, 2.4], [3, -23, 2.1], [10, -18, 1.9]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawTableCoral(ctx, coral) {
      const { x, y, scale } = coral;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      ctx.fillStyle = "#167a72";
      ctx.beginPath();
      ctx.roundRect(-4, -22, 8, 22, 3);
      ctx.fill();

      ctx.fillStyle = "#2ec4b6";
      ctx.beginPath();
      ctx.ellipse(0, -19, 22, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#9bf6e8";
      ctx.beginPath();
      ctx.ellipse(0, -20.5, 19, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#2ec4b6";
      ctx.beginPath();
      ctx.ellipse(4, -28, 14, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#cbfbf3";
      ctx.beginPath();
      ctx.ellipse(4, -29.2, 12, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawStaghornCoral(ctx, coral) {
      const { x, y, scale, swayPhase, palette } = coral;
      const sway = Math.sin(this.time * 1.1 + swayPhase) * 2.2;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const branches = [
        [0, 0, -4 + sway * 0.3, -24, -18 + sway, -46],
        [-4 + sway * 0.3, -24, -22 + sway, -32, -30 + sway, -44],
        [0, 0, 2 + sway * 0.3, -28, 1 + sway, -56],
        [1 + sway * 0.5, -34, 14 + sway, -44, 18 + sway, -55],
        [0, 0, 12 + sway * 0.3, -20, 24 + sway, -38],
      ];

      // Subtle shadow stroke
      ctx.strokeStyle = palette.shadow;
      ctx.lineWidth = 9;
      for (const [x0, y0, cx, cy, x1, y1] of branches) {
        ctx.beginPath();
        ctx.moveTo(x0 + 1.5, y0);
        ctx.quadraticCurveTo(cx + 1.5, cy, x1 + 1.5, y1);
        ctx.stroke();
      }

      // Main vibrant coral body
      ctx.strokeStyle = palette.main;
      ctx.lineWidth = 7;
      for (const [x0, y0, cx, cy, x1, y1] of branches) {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.stroke();
      }

      // Bright growing tips
      ctx.fillStyle = palette.tip;
      for (const [, , , , x1, y1] of branches) {
        ctx.beginPath();
        ctx.arc(x1, y1, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawBrainCoral(ctx, coral) {
      const { x, y, rx, ry, palette } = coral;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, Math.PI, Math.PI * 2);
      ctx.closePath();

      const grad = ctx.createRadialGradient(
        x - rx * 0.25,
        y - ry * 0.65,
        rx * 0.15,
        x,
        y,
        rx
      );
      grad.addColorStop(0, palette.ridge);
      grad.addColorStop(0.55, palette.base);
      grad.addColorStop(1, palette.groove);
      ctx.fillStyle = grad;
      ctx.fill();

      // Organic brain-coral ridges clipped inside dome
      ctx.clip();
      ctx.strokeStyle = palette.ridge;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.72;
      for (let row = -ry + 5; row < 0; row += 6.5) {
        ctx.beginPath();
        for (let px = x - rx; px <= x + rx; px += 6) {
          const py = y + row + Math.sin(px * 0.28 + row) * 2.4;
          if (px === x - rx) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawTubeCoral(ctx, coral) {
      const { x, y, tubes, palette } = coral;

      for (const tube of tubes) {
        ctx.save();
        ctx.translate(x + tube.dx, y);
        ctx.rotate(tube.tilt);

        const bodyGrad = ctx.createLinearGradient(-tube.width * 0.5, 0, tube.width * 0.5, 0);
        bodyGrad.addColorStop(0, palette.dark);
        bodyGrad.addColorStop(0.45, palette.body);
        bodyGrad.addColorStop(1, palette.dark);

        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.roundRect(-tube.width * 0.5, -tube.height, tube.width, tube.height + 4, 4);
        ctx.fill();

        // Glowing rim & dark inner mouth
        ctx.fillStyle = palette.rim;
        ctx.beginPath();
        ctx.ellipse(0, -tube.height + 1.5, tube.width * 0.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette.dark;
        ctx.beginPath();
        ctx.ellipse(0, -tube.height + 1.5, tube.width * 0.28, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawSeaFan(ctx, fan) {
      const { x, y, height, spread, phase, palette } = fan;
      const sway = Math.sin(this.time * 1.35 + phase) * 6;

      ctx.save();
      ctx.lineCap = "round";

      const ribs = 7;
      for (let i = 0; i < ribs; i++) {
        const t = i / (ribs - 1) - 0.5;
        const endX = x + t * spread * 2 + sway;
        const endY = y - height * (0.76 + (1 - Math.abs(t) * 2) * 0.24);
        const ctrlX = x + t * spread * 0.7 + sway * 0.45;
        const ctrlY = y - height * 0.5;

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.strokeStyle = palette.stem;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Delicate cross-webbing
        ctx.beginPath();
        ctx.arc(endX, endY, 2.1, 0, Math.PI * 2);
        ctx.fillStyle = palette.glow;
        ctx.fill();
      }

      // Cross lattice arcs
      ctx.strokeStyle = palette.glow;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.1;
      for (const r of [0.45, 0.7]) {
        ctx.beginPath();
        ctx.arc(
          x + sway * r * 0.6,
          y - height * 0.15,
          height * r,
          -Math.PI * 0.82,
          -Math.PI * 0.18
        );
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  CoralBuilder.SeabedEnvironment = SeabedEnvironment;
})(window);
