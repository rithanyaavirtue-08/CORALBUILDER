(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  document.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    const fpsEl = document.getElementById("fps-counter");
    const pauseBtn = document.getElementById("pause-btn");
    const coralPanelEl = document.getElementById("coral-panel");
    const reefProgressEl = document.getElementById("reef-progress");
    const scorePillEl = document.getElementById("score-pill");
    const levelPillEl = document.getElementById("level-pill");
    const currentPillEl = document.getElementById("current-pill");
    const feedbackBannerEl = document.getElementById("feedback-banner");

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

    function hideCompletionModal() {
      if (completionModalEl) {
        completionModalEl.hidden = true;
      }
    }

    function showCompletionModal(snapshot) {
      if (!completionModalEl) return;

      const isFinalVictory = !snapshot.hasNextLevel;
      if (completionBadgeEl) {
        completionBadgeEl.textContent = isFinalVictory
          ? "Reef Mastered!"
          : "Level 2 Unlocked!";
      }
      if (completionTitleEl) {
        completionTitleEl.textContent = `Level ${snapshot.levelId} Complete!`;
      }
      if (completionSubtitleEl) {
        completionSubtitleEl.textContent = isFinalVictory
          ? "You conquered the Ocean Current Challenge and restored every coral reef section!"
          : "All damaged sections in Calm Lagoon are restored. Swim into Level 2: Ocean Current Challenge!";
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
        nextLevelBtn.hidden = !(snapshot.hasNextLevel && snapshot.isNextLevelUnlocked);
      }
      if (replayLevelBtn) {
        replayLevelBtn.textContent = isFinalVictory
          ? "Play Again (Level 1)"
          : "Replay Level";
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
        if (levelPillEl) {
          levelPillEl.textContent = `Lv ${snapshot.levelId} · ${snapshot.levelName}`;
        }
        if (scorePillEl) {
          scorePillEl.textContent = `Score: ${snapshot.score}`;
        }
        if (reefProgressEl) {
          const isComplete = snapshot.remaining === 0;
          reefProgressEl.textContent = isComplete
            ? `Reef: ${snapshot.restored} / ${snapshot.total} (100%)`
            : `Reef: ${snapshot.restored} / ${snapshot.total} (${snapshot.percent}%)`;
          reefProgressEl.classList.toggle("is-complete", isComplete);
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
        if (!snapshot.hasNextLevel) {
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
