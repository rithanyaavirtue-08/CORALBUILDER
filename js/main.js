(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  document.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    const fpsEl = document.getElementById("fps-counter");
    const pauseBtn = document.getElementById("pause-btn");
    const coralPanelEl = document.getElementById("coral-panel");
    const reefProgressEl = document.getElementById("reef-progress");
    const reefProgressFillEl = document.getElementById("reef-progress-fill");
    const inventoryPillEl = document.getElementById("inventory-pill");
    const scorePillEl = document.getElementById("score-pill");
    const levelPillEl = document.getElementById("level-pill");
    const livesPillEl = document.getElementById("lives-pill");
    const currentPillEl = document.getElementById("current-pill");
    const timerPillEl = document.getElementById("timer-pill");
    const feedbackBannerEl = document.getElementById("feedback-banner");
    const levelButtons = Array.from(document.querySelectorAll("#level-nav .level-btn"));

    const completionModalEl = document.getElementById("completion-modal");
    const completionBadgeEl = document.getElementById("completion-badge");
    const completionTitleEl = document.getElementById("completion-title");
    const completionSubtitleEl = document.getElementById("completion-subtitle");
    const statRestorationEl = document.getElementById("stat-restoration");
    const statScoreEl = document.getElementById("stat-score");
    const statStreakEl = document.getElementById("stat-streak");
    const statAccuracyEl = document.getElementById("stat-accuracy");
    const nextLevelBtn = document.getElementById("next-level-btn");
    const replayLevelBtn = document.getElementById("replay-level-btn");
    const homeLevelBtn = document.getElementById("home-level-btn");
    const modalMenuBtn = document.getElementById("modal-menu-btn");
    const menuBtn = document.getElementById("menu-btn");
    const soundToggleBtn = document.getElementById("sound-toggle-btn");

    const soundManager = new CoralBuilder.SoundManager();
    let mainMenu = null;

    function syncHudSoundBtn() {
      if (!soundToggleBtn) return;
      const isOn = soundManager.isSoundOn();
      soundToggleBtn.textContent = isOn ? "Sound: On" : "Sound: Off";
      soundToggleBtn.setAttribute("aria-pressed", String(isOn));
      soundToggleBtn.classList.toggle("is-off", !isOn);
    }

    syncHudSoundBtn();

    let feedbackTimeoutId = null;

    if (!canvas) {
      console.error("CORAL BUILDER: #game-canvas element not found.");
      return;
    }

    function formatTimer(seconds) {
      const total = Math.max(0, Math.ceil(seconds || 0));
      const mins = Math.floor(total / 60);
      const secs = total % 60;
      return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }

    function updateLevelNav(snapshot) {
      for (const btn of levelButtons) {
        const levelId = Number(btn.dataset.levelId);
        const unlocked = levelId <= snapshot.unlockedLevelId;
        const active = levelId === snapshot.levelId;
        btn.disabled = !unlocked;
        btn.classList.toggle("is-locked", !unlocked);
        btn.classList.toggle("is-active", active);
        btn.textContent = unlocked ? `L${levelId}` : `L${levelId} 🔒`;
      }
    }

    function hideCompletionModal() {
      if (completionModalEl) {
        completionModalEl.hidden = true;
      }
      if (feedbackTimeoutId !== null) {
        clearTimeout(feedbackTimeoutId);
        feedbackTimeoutId = null;
      }
      if (feedbackBannerEl) {
        feedbackBannerEl.hidden = true;
      }
    }

    function showCompletionModal(snapshot) {
      if (!completionModalEl) return;

      const isDefeated = Boolean(snapshot.isDefeated || snapshot.isTimeUp);
      const isFinalVictory = !isDefeated && !snapshot.hasNextLevel;
      const nextLevelId = snapshot.levelId + 1;

      if (completionBadgeEl) {
        completionBadgeEl.classList.toggle("is-defeat", isDefeated);
        completionBadgeEl.textContent = isDefeated
          ? "Defeat"
          : isFinalVictory
          ? "Grand Victory!"
          : "Victory!";
      }
      if (completionTitleEl) {
        if (isDefeated) {
          if (snapshot.defeatReason === "out_of_lives") {
            completionTitleEl.textContent = `Level ${snapshot.levelId} Defeat — Out of Hearts`;
          } else if (snapshot.defeatReason === "out_of_corals") {
            completionTitleEl.textContent = `Level ${snapshot.levelId} Defeat — Out of Corals`;
          } else if (snapshot.defeatReason === "too_many_mistakes") {
            completionTitleEl.textContent = `Level ${snapshot.levelId} Defeat — Too Many Mistakes`;
          } else {
            completionTitleEl.textContent = `Level ${snapshot.levelId} Defeat — Time's Up!`;
          }
        } else {
          completionTitleEl.textContent = `Level ${snapshot.levelId} Victory!`;
        }
      }
      if (completionSubtitleEl) {
        if (isDefeated) {
          if (snapshot.defeatReason === "out_of_lives") {
            completionSubtitleEl.textContent =
              "Moving ocean obstacles overwhelmed the diver before the reef was restored. Dodge hazards and retry!";
          } else if (snapshot.defeatReason === "out_of_corals") {
            completionSubtitleEl.textContent =
              "You ran out of a required coral species before all damaged sections were restored.";
          } else if (snapshot.defeatReason === "too_many_mistakes") {
            completionSubtitleEl.textContent =
              "Too many incorrect coral species placements damaged the reef bed. Check section requirements and retry!";
          } else {
            completionSubtitleEl.textContent =
              "The rescue countdown expired before every damaged coral section was restored. Retry to beat the clock!";
          }
        } else if (isFinalVictory) {
          completionSubtitleEl.textContent =
            "You mastered the Final Reef Sanctuary across all five coral species and restored the entire ocean ecosystem!";
        } else if (nextLevelId === 2) {
          completionSubtitleEl.textContent =
            "All Calm Lagoon sections restored! Level 2: Ocean Current Challenge is unlocked.";
        } else if (nextLevelId === 3) {
          completionSubtitleEl.textContent =
            "Ocean Current Challenge complete! Level 3: Grand Barrier Rescue is unlocked.";
        } else {
          completionSubtitleEl.textContent =
            "Grand Barrier Rescue complete! Level 4: Final Reef Sanctuary is unlocked.";
        }
      }
      if (statRestorationEl) {
        statRestorationEl.textContent = `${snapshot.percent}% (${snapshot.restored}/${snapshot.total})`;
      }
      if (statScoreEl) {
        statScoreEl.textContent = String(snapshot.score);
      }
      if (statStreakEl) {
        statStreakEl.textContent = String(snapshot.bestStreak);
      }
      if (statAccuracyEl) {
        statAccuracyEl.textContent = `${snapshot.accuracy}%`;
      }
      if (nextLevelBtn) {
        nextLevelBtn.hidden =
          isDefeated || !(snapshot.hasNextLevel && snapshot.isNextLevelUnlocked);
        nextLevelBtn.textContent = `Next Level (Lv ${nextLevelId})`;
      }
      if (replayLevelBtn) {
        replayLevelBtn.textContent = `Retry Level ${snapshot.levelId}`;
      }
      if (homeLevelBtn) {
        homeLevelBtn.hidden = snapshot.levelId === 1;
      }

      completionModalEl.hidden = false;
    }

    const game = new CoralBuilder.Game(canvas, {
      coralPanelEl,
      soundManager,
      startInMenu: true,
      onFpsUpdate(fps) {
        if (fpsEl) {
          fpsEl.textContent = `${fps} FPS`;
        }
      },
      onPauseChange(isPaused) {
        if (pauseBtn) {
          pauseBtn.textContent = isPaused ? "Resume" : "Pause";
          pauseBtn.setAttribute("aria-pressed", String(isPaused));
        }
      },
      onStateChange(snapshot) {
        updateLevelNav(snapshot);
        if (mainMenu) {
          mainMenu.setProgression(snapshot.unlockedLevelId, snapshot.levelId);
        }
        if (levelPillEl) {
          levelPillEl.textContent = `Lv ${snapshot.levelId} · ${snapshot.levelName}`;
        }
        if (livesPillEl) {
          const showLives = snapshot.maxLives !== null;
          livesPillEl.hidden = !showLives;
          if (showLives) {
            const filled = "♥".repeat(Math.max(0, snapshot.lives || 0));
            const empty = "♡".repeat(Math.max(0, snapshot.maxLives - (snapshot.lives || 0)));
            livesPillEl.textContent = filled + empty;
          }
        }
        if (scorePillEl) {
          scorePillEl.textContent = `Score: ${snapshot.score}`;
        }
        if (inventoryPillEl) {
          inventoryPillEl.textContent = snapshot.strictInventory
            ? `Corals: ${snapshot.remainingCorals} · Ltd`
            : `Corals: ${snapshot.remainingCorals} left`;
          inventoryPillEl.classList.toggle("is-limited", snapshot.strictInventory);
        }
        if (reefProgressEl) {
          const isComplete = snapshot.remaining === 0;
          reefProgressEl.textContent = `Reef: ${snapshot.restored}/${snapshot.total} (${snapshot.percent}%)`;
          reefProgressEl.classList.toggle("is-complete", isComplete);
        }
        if (reefProgressFillEl) {
          reefProgressFillEl.style.width = `${snapshot.percent}%`;
        }
      },
      onTimerChange(seconds, isCountdown) {
        if (!timerPillEl) return;
        timerPillEl.hidden = false;
        if (isCountdown) {
          timerPillEl.textContent = `Left: ${formatTimer(seconds)}`;
          timerPillEl.classList.toggle("is-warning", seconds <= 25 && seconds > 10);
          timerPillEl.classList.toggle("is-urgent", seconds <= 10);
        } else {
          const elapsed = Math.floor(seconds || 0);
          timerPillEl.textContent = `Time: ${formatTimer(elapsed)}`;
          timerPillEl.classList.remove("is-warning", "is-urgent");
        }
      },
      onCurrentChange(force, isEnabled) {
        if (!currentPillEl) return;
        currentPillEl.hidden = !isEnabled;
        if (isEnabled && force) {
          currentPillEl.textContent = `Flow: ${force.directionLabel.replace(
            "Moderate",
            "Mod"
          )}`;
        }
      },
      onLevelComplete(snapshot) {
        soundManager.playVictory();
        showCompletionModal(snapshot);
      },
      onDefeat(snapshot) {
        soundManager.playDefeat();
        showCompletionModal(snapshot);
      },
      onFeedback(feedback) {
        if (feedback.type === "incorrect") {
          soundManager.playError();
        }
        if (!feedbackBannerEl) return;
        if (feedbackTimeoutId !== null) {
          clearTimeout(feedbackTimeoutId);
        }
        feedbackBannerEl.hidden = false;
        feedbackBannerEl.textContent = feedback.message;
        feedbackBannerEl.classList.toggle("is-correct", feedback.type === "correct");
        feedbackBannerEl.classList.toggle("is-incorrect", feedback.type === "incorrect");

        feedbackTimeoutId = setTimeout(() => {
          feedbackBannerEl.hidden = true;
          feedbackTimeoutId = null;
        }, 2000);
      },
    });

    mainMenu = new CoralBuilder.MainMenu({
      menuEl: document.getElementById("main-menu"),
      levelsListEl: document.getElementById("menu-levels-list"),
      soundManager,
      views: {
        home: document.getElementById("menu-home-view"),
        levels: document.getElementById("menu-levels-view"),
        instructions: document.getElementById("menu-instructions-view"),
        sound: document.getElementById("menu-sound-view"),
      },
      buttons: {
        playBtn: document.getElementById("menu-play-btn"),
        levelsBtn: document.getElementById("menu-levels-btn"),
        instructionsBtn: document.getElementById("menu-instructions-btn"),
        soundBtn: document.getElementById("menu-sound-btn"),
        levelsBackBtn: document.getElementById("levels-back-btn"),
        instructionsBackBtn: document.getElementById("instructions-back-btn"),
        soundBackBtn: document.getElementById("sound-back-btn"),
      },
      soundControls: {
        sfxToggleBtn: document.getElementById("sfx-toggle-btn"),
        musicToggleBtn: document.getElementById("music-toggle-btn"),
        ambientToggleBtn: document.getElementById("ambient-toggle-btn"),
        volumeSlider: document.getElementById("volume-slider"),
        volumeValueEl: document.getElementById("volume-value"),
        testSoundBtn: document.getElementById("test-sound-btn"),
      },
      onPlay() {
        soundManager.startMusic();
        hideCompletionModal();
        game.setMenuOpen(false);
        const snap = game.getGameSnapshot();
        if (snap.isLevelComplete || snap.isDefeated) {
          game.startLevel(snap.levelId);
        }
      },
      onSelectLevel(levelId) {
        soundManager.startMusic();
        hideCompletionModal();
        game.setMenuOpen(false);
        game.startLevel(levelId);
      },
      onOpenChange(isOpen) {
        game.setMenuOpen(isOpen);
      },
    });

    const initialSnap = game.getGameSnapshot();
    mainMenu.setProgression(initialSnap.unlockedLevelId, initialSnap.levelId);

    if (soundToggleBtn) {
      soundToggleBtn.addEventListener("click", () => {
        soundManager.toggleMute();
        syncHudSoundBtn();
        if (mainMenu) mainMenu.syncSoundControls();
        soundManager.playClick();
      });
    }

    if (menuBtn) {
      menuBtn.addEventListener("click", () => {
        soundManager.playClick();
        hideCompletionModal();
        mainMenu.open("home");
      });
    }

    if (modalMenuBtn) {
      modalMenuBtn.addEventListener("click", () => {
        soundManager.playClick();
        hideCompletionModal();
        mainMenu.open("home");
      });
    }

    for (const btn of levelButtons) {
      btn.addEventListener("click", () => {
        const targetId = Number(btn.dataset.levelId);
        soundManager.playClick();
        soundManager.startMusic();
        hideCompletionModal();
        mainMenu.close();
        game.startLevel(targetId);
      });
    }

    if (nextLevelBtn) {
      nextLevelBtn.addEventListener("click", () => {
        soundManager.playClick();
        soundManager.startMusic();
        hideCompletionModal();
        game.unlockAndStartNextLevel();
      });
    }

    if (replayLevelBtn) {
      replayLevelBtn.addEventListener("click", () => {
        const snapshot = game.getGameSnapshot();
        soundManager.playClick();
        soundManager.startMusic();
        hideCompletionModal();
        game.startLevel(snapshot.levelId);
      });
    }

    if (homeLevelBtn) {
      homeLevelBtn.addEventListener("click", () => {
        soundManager.playClick();
        soundManager.startMusic();
        hideCompletionModal();
        game.startLevel(1, { resetTotalScore: true });
      });
    }

    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        soundManager.playClick();
        game.togglePause();
      });
    }

    window.addEventListener("resize", () => {
      game.resize();
    });

    window.addEventListener("keydown", (event) => {
      const isModalOpen = Boolean(completionModalEl && !completionModalEl.hidden);

      if (mainMenu && mainMenu.isOpen()) {
        if (event.code === "Escape") {
          if (mainMenu.activeView !== "home") {
            mainMenu.showView("home");
          } else {
            mainMenu.close();
            game.setMenuOpen(false);
          }
        }
        return;
      }

      if (isModalOpen) {
        return;
      }

      if (event.code === "Escape" && !event.repeat && mainMenu) {
        soundManager.playClick();
        mainMenu.open("home");
        return;
      }

      if (event.code === "Space" && !event.repeat) {
        event.preventDefault();
        game.togglePause();
        return;
      }

      if (!event.repeat && event.key >= "1" && event.key <= "5") {
        game.coralSelection.selectByHotkey(event.key);
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (game.input) game.input.clear();
        if (game.placement && game.placement.cancelDrag) game.placement.cancelDrag();
      } else {
        game.lastTimestamp = performance.now();
      }
    });

    // Expose instance for debugging and future phases
    CoralBuilder.instance = game;
    CoralBuilder.menu = mainMenu;
    CoralBuilder.sound = soundManager;
    game.start();
  });
})(window);
