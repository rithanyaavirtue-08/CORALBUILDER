(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;

  class MainMenu {
    constructor(options = {}) {
      this.menuEl = options.menuEl || null;
      this.views = options.views || {};
      this.levelsListEl = options.levelsListEl || null;
      this.soundManager = options.soundManager || null;
      this.levels = options.levels || Config.levels || [];

      this.buttons = options.buttons || {};
      this.soundControls = options.soundControls || {};

      this.onPlay = options.onPlay || null;
      this.onSelectLevel = options.onSelectLevel || null;
      this.onOpenChange = options.onOpenChange || null;

      this.isVisible = true;
      this.activeView = "home";
      this.unlockedLevelId = 1;
      this.currentLevelId = 1;

      this._levelCardButtons = new Map();
      this._bindEvents();
      this.renderLevels(this.unlockedLevelId, this.currentLevelId);
      this.syncSoundControls();
      this.showView("home");
    }

    _playClick() {
      if (this.soundManager) {
        this.soundManager.playClick();
      }
    }

    _bindEvents() {
      const {
        playBtn,
        levelsBtn,
        instructionsBtn,
        soundBtn,
        levelsBackBtn,
        instructionsBackBtn,
        soundBackBtn,
      } = this.buttons;

      if (playBtn) {
        playBtn.addEventListener("click", () => {
          this._playClick();
          this.close();
          if (this.onPlay) {
            this.onPlay();
          }
        });
      }

      if (levelsBtn) {
        levelsBtn.addEventListener("click", () => {
          this._playClick();
          this.renderLevels(this.unlockedLevelId, this.currentLevelId);
          this.showView("levels");
        });
      }

      if (instructionsBtn) {
        instructionsBtn.addEventListener("click", () => {
          this._playClick();
          this.showView("instructions");
        });
      }

      if (soundBtn) {
        soundBtn.addEventListener("click", () => {
          this._playClick();
          this.syncSoundControls();
          this.showView("sound");
        });
      }

      for (const backBtn of [levelsBackBtn, instructionsBackBtn, soundBackBtn]) {
        if (backBtn) {
          backBtn.addEventListener("click", () => {
            this._playClick();
            this.showView("home");
          });
        }
      }

      const {
        sfxToggleBtn,
        musicToggleBtn,
        ambientToggleBtn,
        volumeSlider,
        testSoundBtn,
      } = this.soundControls;

      if (sfxToggleBtn) {
        sfxToggleBtn.addEventListener("click", () => {
          if (!this.soundManager) return;
          this.soundManager.toggleSfx();
          this.syncSoundControls();
          this._playClick();
        });
      }

      if (musicToggleBtn) {
        musicToggleBtn.addEventListener("click", () => {
          if (!this.soundManager) return;
          this.soundManager.toggleMusic();
          this.syncSoundControls();
          this._playClick();
        });
      }

      if (ambientToggleBtn) {
        ambientToggleBtn.addEventListener("click", () => {
          if (!this.soundManager) return;
          this.soundManager.toggleAmbient();
          this.syncSoundControls();
          this._playClick();
        });
      }

      if (volumeSlider) {
        volumeSlider.addEventListener("input", (event) => {
          if (!this.soundManager) return;
          const val = Number(event.target ? event.target.value : volumeSlider.value);
          this.soundManager.setVolume(val / 100);
          this.syncSoundControls();
        });
      }

      if (testSoundBtn) {
        testSoundBtn.addEventListener("click", () => {
          if (this.soundManager) {
            this.soundManager.playSuccess();
          }
        });
      }
    }

    open(viewName = "home") {
      this.isVisible = true;
      if (this.menuEl) {
        this.menuEl.hidden = false;
      }
      this.renderLevels(this.unlockedLevelId, this.currentLevelId);
      this.syncSoundControls();
      this.showView(viewName);

      if (this.onOpenChange) {
        this.onOpenChange(true);
      }
    }

    close() {
      this.isVisible = false;
      if (this.menuEl) {
        this.menuEl.hidden = true;
      }
      if (this.onOpenChange) {
        this.onOpenChange(false);
      }
    }

    isOpen() {
      return this.isVisible;
    }

    showView(viewName) {
      this.activeView = viewName;
      for (const [name, el] of Object.entries(this.views)) {
        if (el) {
          el.hidden = name !== viewName;
        }
      }
    }

    setProgression(unlockedLevelId, currentLevelId) {
      this.unlockedLevelId = unlockedLevelId;
      this.currentLevelId = currentLevelId;
      this.renderLevels(unlockedLevelId, currentLevelId);
    }

    _getLevelSlotCount(level) {
      const defs =
        level.sections ||
        (Config.damagedReef && Config.damagedReef.sections) ||
        [];
      return defs.reduce((sum, sec) => sum + (sec.slots ? sec.slots.length : 0), 0);
    }

    renderLevels(unlockedLevelId = this.unlockedLevelId, currentLevelId = this.currentLevelId) {
      this.unlockedLevelId = unlockedLevelId;
      this.currentLevelId = currentLevelId;

      if (!this.levelsListEl) return;

      this.levelsListEl.innerHTML = "";
      this._levelCardButtons.clear();

      for (const level of this.levels) {
        const unlocked = level.id <= unlockedLevelId;
        const active = level.id === currentLevelId;
        const slotCount = this._getLevelSlotCount(level);

        const tags = [`${slotCount} slots`];
        if (level.hasCurrents) tags.push("Currents");
        if (level.hasObstacles) tags.push("Obstacles");
        if (typeof level.timeLimitSeconds === "number") {
          tags.push(`${level.timeLimitSeconds}s Timer`);
        }
        if (level.hasShiftingSections) tags.push("Shifting Reef");

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "menu-level-card";
        btn.dataset.levelId = String(level.id);
        btn.disabled = !unlocked;
        btn.classList.toggle("is-locked", !unlocked);
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-disabled", String(!unlocked));

        btn.innerHTML = `
          <div class="menu-level-top">
            <span class="menu-level-title">Level ${level.id} &middot; ${level.name}</span>
            <span class="menu-level-status">${
              unlocked ? (active ? "Selected" : "Unlocked") : `Locked (Clear Lv ${level.id - 1})`
            }</span>
          </div>
          <p class="menu-level-desc">${level.subtitle || ""}</p>
          <div class="menu-level-tags">${tags
            .map((t) => `<span class="menu-level-tag">${t}</span>`)
            .join("")}</div>
        `;

        btn.addEventListener("click", () => {
          if (level.id > this.unlockedLevelId) return;
          this._playClick();
          this.close();
          if (this.onSelectLevel) {
            this.onSelectLevel(level.id);
          }
        });

        this.levelsListEl.appendChild(btn);
        this._levelCardButtons.set(level.id, btn);
      }
    }

    syncSoundControls() {
      if (!this.soundManager) return;
      const settings = this.soundManager.getSettings();
      const {
        sfxToggleBtn,
        musicToggleBtn,
        ambientToggleBtn,
        volumeSlider,
        volumeValueEl,
      } = this.soundControls;

      if (sfxToggleBtn) {
        sfxToggleBtn.textContent = settings.sfxEnabled ? "SFX: On" : "SFX: Off";
        sfxToggleBtn.setAttribute("aria-pressed", String(settings.sfxEnabled));
        sfxToggleBtn.classList.toggle("is-off", !settings.sfxEnabled);
      }

      if (musicToggleBtn) {
        musicToggleBtn.textContent = settings.musicEnabled
          ? "Music: On"
          : "Music: Off";
        musicToggleBtn.setAttribute(
          "aria-pressed",
          String(settings.musicEnabled)
        );
        musicToggleBtn.classList.toggle("is-off", !settings.musicEnabled);
      }

      if (ambientToggleBtn) {
        ambientToggleBtn.textContent = settings.ambientEnabled
          ? "Ambient: On"
          : "Ambient: Off";
        ambientToggleBtn.setAttribute(
          "aria-pressed",
          String(settings.ambientEnabled)
        );
        ambientToggleBtn.classList.toggle("is-off", !settings.ambientEnabled);
      }

      const pct = Math.round(settings.volume * 100);
      if (volumeSlider) {
        volumeSlider.value = String(pct);
      }
      if (volumeValueEl) {
        volumeValueEl.textContent = `${pct}%`;
      }
    }
  }

  CoralBuilder.MainMenu = MainMenu;
})(window);
