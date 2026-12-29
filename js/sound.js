(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const STORAGE_KEY = "coralBuilder.soundSettings";
  const MELODY_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0];

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  class SoundManager {
    constructor(options = {}) {
      this.muted = options.muted !== undefined ? Boolean(options.muted) : false;
      this.sfxEnabled = options.sfxEnabled !== undefined ? Boolean(options.sfxEnabled) : true;
      this.musicEnabled = options.musicEnabled !== undefined ? Boolean(options.musicEnabled) : true;
      this.ambientEnabled =
        options.ambientEnabled !== undefined ? Boolean(options.ambientEnabled) : true;
      this.volume =
        typeof options.volume === "number" ? clamp(options.volume, 0, 1) : 0.65;

      this._ctx = null;
      this._ambientNode = null;
      this._ambientGain = null;
      this._musicTimerId = null;
      this._musicRequested = false;
      this._melodyIndex = 0;
      this._lastBubbleTime = 0;

      this._loadSettings();
    }

    _loadSettings() {
      try {
        if (!global.localStorage) return;
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (typeof parsed.muted === "boolean") this.muted = parsed.muted;
        if (typeof parsed.sfxEnabled === "boolean") this.sfxEnabled = parsed.sfxEnabled;
        if (typeof parsed.musicEnabled === "boolean") this.musicEnabled = parsed.musicEnabled;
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
        muted: this.muted,
        sfxEnabled: this.sfxEnabled,
        musicEnabled: this.musicEnabled,
        ambientEnabled: this.ambientEnabled,
        volume: this.volume,
      };
    }

    isSoundOn() {
      return !this.muted;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this._updateAmbientState();
      if (this.muted) {
        this.stopMusic();
      } else if (this.musicEnabled) {
        this.startMusic();
      }
      this._saveSettings();
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    setSfxEnabled(enabled) {
      this.sfxEnabled = Boolean(enabled);
      this._saveSettings();
      return this.sfxEnabled;
    }

    toggleSfx() {
      return this.setSfxEnabled(!this.sfxEnabled);
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = Boolean(enabled);
      if (!this.musicEnabled || this.muted) {
        this.stopMusic();
      } else {
        this.startMusic();
      }
      this._saveSettings();
      return this.musicEnabled;
    }

    toggleMusic() {
      return this.setMusicEnabled(!this.musicEnabled);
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
      if (
        this.volume > 0 &&
        !this.muted &&
        this.musicEnabled &&
        this._musicRequested &&
        this._musicTimerId === null
      ) {
        this.startMusic();
      }
      this._saveSettings();
      return this.volume;
    }

    startMusic() {
      this._musicRequested = true;
      if (this.muted || !this.musicEnabled || this.volume <= 0) return;
      if (this._musicTimerId !== null) return;

      const ctx = this._ensureContext();
      if (!ctx) return;

      this._updateAmbientState();
      this._musicTimerId = setInterval(() => {
        if (this.muted || !this.musicEnabled || this.volume <= 0) return;
        const note = MELODY_NOTES[this._melodyIndex % MELODY_NOTES.length];
        this._melodyIndex += 1;
        this._playMusicNote(note, 0.65, 0.032);
      }, 780);
    }

    stopMusic() {
      if (this._musicTimerId !== null) {
        clearInterval(this._musicTimerId);
        this._musicTimerId = null;
      }
    }

    _updateAmbientState() {
      if (this.muted || !this.ambientEnabled || this.volume <= 0) {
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
        0.022 * this.volume,
        ctx.currentTime,
        0.15
      );
    }

    _playMusicNote(freq, duration, gainLevel) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const startTime = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(
        Math.max(0.001, gainLevel * this.volume),
        startTime + 0.08
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.03);
    }

    _playTone(freq, duration, type = "sine", gainLevel = 0.14, delay = 0) {
      if (this.muted || !this.sfxEnabled || this.volume <= 0) return;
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

    playBubble() {
      if (this.muted || !this.sfxEnabled || this.volume <= 0) return;
      const now = Date.now();
      if (now - this._lastBubbleTime < 420) return;
      this._lastBubbleTime = now;

      const ctx = this._ensureContext();
      if (!ctx) return;

      const startTime = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(280, startTime);
      osc.frequency.exponentialRampToValueAtTime(640, startTime + 0.07);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(
        Math.max(0.001, 0.055 * this.volume),
        startTime + 0.015
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.09);
    }

    playSuccess() {
      this._playTone(523.25, 0.14, "triangle", 0.13, 0);
      this._playTone(659.25, 0.16, "triangle", 0.13, 0.06);
      this._playTone(783.99, 0.2, "sine", 0.11, 0.12);
    }

    playSectionRestored() {
      this._playTone(523.25, 0.14, "triangle", 0.13, 0);
      this._playTone(659.25, 0.15, "triangle", 0.13, 0.07);
      this._playTone(783.99, 0.18, "triangle", 0.14, 0.14);
      this._playTone(1046.5, 0.26, "sine", 0.13, 0.21);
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
