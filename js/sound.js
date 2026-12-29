(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const STORAGE_KEY = "coralBuilder.soundSettings";

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  class SoundManager {
    constructor(options = {}) {
      this.sfxEnabled = options.sfxEnabled !== undefined ? Boolean(options.sfxEnabled) : true;
      this.ambientEnabled =
        options.ambientEnabled !== undefined ? Boolean(options.ambientEnabled) : true;
      this.volume =
        typeof options.volume === "number" ? clamp(options.volume, 0, 1) : 0.65;

      this._ctx = null;
      this._ambientNode = null;
      this._ambientGain = null;

      this._loadSettings();
    }

    _loadSettings() {
      try {
        if (!global.localStorage) return;
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (typeof parsed.sfxEnabled === "boolean") this.sfxEnabled = parsed.sfxEnabled;
        if (typeof parsed.ambientEnabled === "boolean") {
          this.ambientEnabled = parsed.ambientEnabled;
        }
        if (typeof parsed.volume === "number") {
          this.volume = clamp(parsed.volume, 0, 1);
        }
      } catch (_err) {
        // Ignore storage errors in sandboxed/headless environments
      }
    }

    _saveSettings() {
      try {
        if (!global.localStorage) return;
        global.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(this.getSettings())
        );
      } catch (_err) {
        // Ignore storage errors
      }
    }

    _ensureContext() {
      if (this._ctx) {
        if (this._ctx.state === "suspended" && typeof this._ctx.resume === "function") {
          this._ctx.resume().catch(() => {});
        }
        return this._ctx;
      }

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;

      try {
        this._ctx = new AudioCtx();
        return this._ctx;
      } catch (_err) {
        return null;
      }
    }

    getSettings() {
      return {
        sfxEnabled: this.sfxEnabled,
        ambientEnabled: this.ambientEnabled,
        volume: this.volume,
      };
    }

    setSfxEnabled(enabled) {
      this.sfxEnabled = Boolean(enabled);
      this._saveSettings();
      return this.sfxEnabled;
    }

    toggleSfx() {
      return this.setSfxEnabled(!this.sfxEnabled);
    }

    setAmbientEnabled(enabled) {
      this.ambientEnabled = Boolean(enabled);
      this._updateAmbientState();
      this._saveSettings();
      return this.ambientEnabled;
    }

    toggleAmbient() {
      return this.setAmbientEnabled(!this.ambientEnabled);
    }

    setVolume(value) {
      this.volume = clamp(Number(value) || 0, 0, 1);
      this._updateAmbientState();
      this._saveSettings();
      return this.volume;
    }

    _updateAmbientState() {
      if (!this.ambientEnabled || this.volume <= 0) {
        if (this._ambientGain && this._ctx) {
          this._ambientGain.gain.setTargetAtTime(0, this._ctx.currentTime, 0.08);
        }
        return;
      }

      const ctx = this._ensureContext();
      if (!ctx) return;

      if (!this._ambientNode) {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.value = 110;
        filter.type = "lowpass";
        filter.frequency.value = 240;
        gain.gain.value = 0;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start();

        this._ambientNode = osc;
        this._ambientGain = gain;
      }

      this._ambientGain.gain.setTargetAtTime(
        0.025 * this.volume,
        ctx.currentTime,
        0.15
      );
    }

    _playTone(freq, duration, type = "sine", gainLevel = 0.14, delay = 0) {
      if (!this.sfxEnabled || this.volume <= 0) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const startTime = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(
        Math.max(0.001, gainLevel * this.volume),
        startTime + 0.02
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }

    playClick() {
      this._playTone(540, 0.08, "sine", 0.09);
    }

    playSuccess() {
      this._playTone(523.25, 0.14, "triangle", 0.13, 0);
      this._playTone(659.25, 0.18, "triangle", 0.13, 0.07);
    }

    playError() {
      this._playTone(210, 0.14, "sawtooth", 0.08, 0);
      this._playTone(165, 0.18, "sawtooth", 0.08, 0.08);
    }

    playVictory() {
      this._playTone(523.25, 0.16, "triangle", 0.14, 0);
      this._playTone(659.25, 0.16, "triangle", 0.14, 0.1);
      this._playTone(783.99, 0.24, "triangle", 0.15, 0.2);
      this._playTone(1046.5, 0.32, "sine", 0.14, 0.32);
    }

    playDefeat() {
      this._playTone(311.13, 0.18, "triangle", 0.12, 0);
      this._playTone(261.63, 0.2, "triangle", 0.12, 0.14);
      this._playTone(196.0, 0.3, "sine", 0.12, 0.28);
    }
  }

  CoralBuilder.SoundManager = SoundManager;
})(window);
