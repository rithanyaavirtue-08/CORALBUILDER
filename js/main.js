(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  document.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    const fpsEl = document.getElementById("fps-counter");
    const pauseBtn = document.getElementById("pause-btn");
    const coralPanelEl = document.getElementById("coral-panel");
    const reefProgressEl = document.getElementById("reef-progress");
    const feedbackBannerEl = document.getElementById("feedback-banner");
    let feedbackTimeoutId = null;

    if (!canvas) {
      console.error("CORAL BUILDER: #game-canvas element not found.");
      return;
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
      onProgressChange(progress) {
        if (reefProgressEl) {
          const isComplete = progress.remaining === 0;
          reefProgressEl.textContent = isComplete
            ? `Reef: ${progress.restored} / ${progress.total} Restored!`
            : `Reef: ${progress.restored} / ${progress.total}`;
          reefProgressEl.classList.toggle("is-complete", isComplete);
        }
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
