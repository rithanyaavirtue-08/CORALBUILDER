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
    }

    function showCompletionModal(snapshot) {
      if (!completionModalEl) return;

      const isTimeout = Boolean(snapshot.isTimeUp);
      const isFinalVictory = !isTimeout && !snapshot.hasNextLevel;
      const nextLevelId = snapshot.levelId + 1;

      if (completionBadgeEl) {
        completionBadgeEl.classList.toggle("is-timeout", isTimeout);
        completionBadgeEl.textContent = isTimeout
          ? "Time's Up!"
          : isFinalVictory
          ? "Reef Mastered!"
          : `Level ${nextLevelId} Unlocked!`;
      }
      if (completionTitleEl) {
        completionTitleEl.textContent = isTimeout
          ? `Level ${snapshot.levelId} Timed Out`
          : `Level ${snapshot.levelId} Complete!`;
      }
      if (completionSubtitleEl) {
        if (isTimeout) {
          completionSubtitleEl.textContent =
            "The ocean rescue timer ran out before all reef sections were restored. Try again or return to Level 1!";
        } else if (isFinalVictory) {
          completionSubtitleEl.textContent =
            "You restored the Grand Barrier Reef in time and mastered every ocean challenge!";
        } else if (nextLevelId === 2) {
          completionSubtitleEl.textContent =
            "All Calm Lagoon sections restored. Swim into Level 2: Ocean Current Challenge!";
        } else {
          completionSubtitleEl.textContent =
            "Ocean Current Challenge complete! Level 3: Grand Barrier Rescue (Large Reef + Countdown) is unlocked!";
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
          isTimeout || !(snapshot.hasNextLevel && snapshot.isNextLevelUnlocked);
        nextLevelBtn.textContent = `Unlock & Start Level ${nextLevelId}`;
      }
      if (replayLevelBtn) {
        replayLevelBtn.textContent = isFinalVictory
          ? "Play Again (Level 1)"
          : `Retry Level ${snapshot.levelId}`;
      }

      completionModalEl.hidden = false;
    }

    const game = new CoralBuilder.Game(canvas, {
      coralPanelEl,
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
        if (levelPillEl) {
          levelPillEl.textContent = `Lv ${snapshot.levelId} · ${snapshot.levelName}`;
        }
        if (scorePillEl) {
          scorePillEl.textContent = `Score: ${snapshot.score}`;
        }
        if (inventoryPillEl) {
          inventoryPillEl.textContent = `Corals: ${snapshot.remainingCorals} left`;
        }
        if (reefProgressEl) {
          const isComplete = snapshot.remaining === 0;
          reefProgressEl.textContent = isComplete
            ? `Reef: ${snapshot.restored} / ${snapshot.total} (100%)`
            : `Reef: ${snapshot.restored} / ${snapshot.total} (${snapshot.percent}%)`;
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
          currentPillEl.textContent = `Current: ${force.directionLabel}`;
        }
      },
      onLevelComplete(snapshot) {
        showCompletionModal(snapshot);
      },
      onTimeUp(snapshot) {
        showCompletionModal(snapshot);
      },
      onFeedback(feedback) {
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

    for (const btn of levelButtons) {
      btn.addEventListener("click", () => {
        const targetId = Number(btn.dataset.levelId);
        hideCompletionModal();
        game.startLevel(targetId);
      });
    }

    if (nextLevelBtn) {
      nextLevelBtn.addEventListener("click", () => {
        hideCompletionModal();
        game.unlockAndStartNextLevel();
      });
    }

    if (replayLevelBtn) {
      replayLevelBtn.addEventListener("click", () => {
        const snapshot = game.getGameSnapshot();
        hideCompletionModal();
        if (!snapshot.isTimeUp && !snapshot.hasNextLevel) {
          game.startLevel(1, { resetTotalScore: true });
        } else {
          game.startLevel(snapshot.levelId);
        }
      });
    }

    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        game.togglePause();
      });
    }

    window.addEventListener("resize", () => {
      game.resize();
    });

    window.addEventListener("keydown", (event) => {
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
      if (!document.hidden) {
        game.lastTimestamp = performance.now();
      }
    });

    // Expose instance for debugging and future phases
    CoralBuilder.instance = game;
    game.start();
  });
})(window);
