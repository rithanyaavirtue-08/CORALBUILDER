(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;

  class ProgressionManager {
    constructor(options = {}) {
      this.levels = options.levels || Config.levels || [];
      this.scoring = options.scoring || Config.scoring || {
        correctPlacement: 100,
        streakBonus: 25,
        sectionBonus: 150,
        incorrectPenalty: 15,
        levelClearBonus: 300,
        timeBonusPerSecond: 10,
      };

      this.currentLevelId = 1;
      this.unlockedLevelId = 1;
      this.score = 0;
      this.levelScore = 0;
      this.streak = 0;
      this.bestStreak = 0;
      this.correctPlacements = 0;
      this.incorrectPlacements = 0;
      this.levelMistakes = 0;
      this.maxMistakes = null;
      this.outcome = "playing"; // "playing" | "victory" | "defeat"
      this.isLevelComplete = false;
      this.timeLimitSeconds = null;
      this.timeRemaining = null;
      this.elapsedSeconds = 0;
      this.isTimeUp = false;
      this.maxLives = null;
      this.lives = null;
      this.isDefeated = false;
      this.defeatReason = null;
      this._levelEntryStats = {
        levelId: 1,
        score: 0,
        bestStreak: 0,
        correctPlacements: 0,
        incorrectPlacements: 0,
      };
    }

    getLevelConfig(levelId = this.currentLevelId) {
      return (
        this.levels.find((lvl) => lvl.id === levelId) ||
        this.levels[0] || {
          id: 1,
          name: "Calm Lagoon",
          hasCurrents: false,
          sections: null,
          coralCounts: null,
        }
      );
    }

    hasNextLevel() {
      return this.levels.some((lvl) => lvl.id === this.currentLevelId + 1);
    }

    isLevelUnlocked(levelId) {
      return levelId <= this.unlockedLevelId;
    }

    recordCorrect(details = {}) {
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.correctPlacements += 1;

      let points =
        this.scoring.correctPlacement +
        Math.max(0, this.streak - 1) * this.scoring.streakBonus;

      if (details.sectionRestored) {
        points += this.scoring.sectionBonus;
      }
      if (details.isLevelComplete) {
        points += this.scoring.levelClearBonus;
        if (this.timeRemaining !== null && this.timeRemaining > 0) {
          points += Math.round(this.timeRemaining) * (this.scoring.timeBonusPerSecond || 10);
        }
        this.isLevelComplete = true;
        this.outcome = "victory";
        if (this.hasNextLevel()) {
          this.unlockedLevelId = Math.max(
            this.unlockedLevelId,
            this.currentLevelId + 1
          );
        }
      }

      this.score += points;
      this.levelScore += points;

      return {
        pointsEarned: points,
        score: this.score,
        levelScore: this.levelScore,
        streak: this.streak,
        unlockedLevelId: this.unlockedLevelId,
        isLevelComplete: this.isLevelComplete,
      };
    }

    recordIncorrect() {
      this.streak = 0;
      this.incorrectPlacements += 1;
      this.levelMistakes += 1;
      const penalty = Math.min(this.score, this.scoring.incorrectPenalty);
      this.score = Math.max(0, this.score - penalty);
      this.levelScore = Math.max(0, this.levelScore - penalty);

      if (this.maxMistakes !== null && this.levelMistakes >= this.maxMistakes) {
        this.triggerDefeat("too_many_mistakes");
      }

      return {
        penalty,
        score: this.score,
        levelScore: this.levelScore,
        streak: this.streak,
        levelMistakes: this.levelMistakes,
        maxMistakes: this.maxMistakes,
        defeated: this.isDefeated,
        defeatReason: this.defeatReason,
      };
    }

    recordObstacleHit() {
      this.streak = 0;
      if (this.lives === null || this.isLevelComplete || this.isDefeated) {
        return { lives: this.lives, defeated: this.isDefeated };
      }
      this.lives = Math.max(0, this.lives - 1);
      if (this.lives <= 0) {
        this.triggerDefeat("out_of_lives");
      }
      return {
        lives: this.lives,
        maxLives: this.maxLives,
        defeated: this.isDefeated,
        defeatReason: this.defeatReason,
      };
    }

    triggerDefeat(reason) {
      if (this.isLevelComplete || this.isDefeated) return false;
      this.isDefeated = true;
      this.outcome = "defeat";
      this.defeatReason = reason;
      if (reason === "time_up") {
        this.isTimeUp = true;
      }
      return true;
    }

    startLevel(levelId, options = {}) {
      if (!this.isLevelUnlocked(levelId)) {
        return false;
      }
      const level = this.getLevelConfig(levelId);
      const isRetrySameLevel =
        !options.resetTotalScore &&
        this._levelEntryStats &&
        this._levelEntryStats.levelId === levelId;

      if (options.resetTotalScore) {
        this.score = 0;
        this.bestStreak = 0;
        this.correctPlacements = 0;
        this.incorrectPlacements = 0;
        this._levelEntryStats = {
          levelId,
          score: 0,
          bestStreak: 0,
          correctPlacements: 0,
          incorrectPlacements: 0,
        };
      } else if (isRetrySameLevel) {
        this.score = this._levelEntryStats.score;
        this.bestStreak = this._levelEntryStats.bestStreak;
        this.correctPlacements = this._levelEntryStats.correctPlacements;
        this.incorrectPlacements = this._levelEntryStats.incorrectPlacements;
      } else {
        this._levelEntryStats = {
          levelId,
          score: this.score,
          bestStreak: this.bestStreak,
          correctPlacements: this.correctPlacements,
          incorrectPlacements: this.incorrectPlacements,
        };
      }

      this.currentLevelId = levelId;
      this.levelScore = 0;
      this.streak = 0;
      this.levelMistakes = 0;
      this.maxMistakes =
        typeof level.maxMistakes === "number" ? level.maxMistakes : null;
      this.outcome = "playing";
      this.isLevelComplete = false;
      this.timeLimitSeconds =
        typeof level.timeLimitSeconds === "number" ? level.timeLimitSeconds : null;
      this.timeRemaining = this.timeLimitSeconds;
      this.elapsedSeconds = 0;
      this.isTimeUp = false;
      this.maxLives = level.hasObstacles ? 3 : null;
      this.lives = this.maxLives;
      this.isDefeated = false;
      this.defeatReason = null;

      return true;
    }

    updateTimer(dt) {
      if (this.isLevelComplete || this.isDefeated || this.isTimeUp) {
        return { active: false, expired: false };
      }

      this.elapsedSeconds += dt;

      if (this.timeLimitSeconds === null) {
        return {
          active: true,
          expired: false,
          hasCountdown: false,
          elapsedSeconds: this.elapsedSeconds,
          timeRemaining: null,
        };
      }

      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.triggerDefeat("time_up");
        return {
          active: true,
          expired: true,
          hasCountdown: true,
          elapsedSeconds: this.elapsedSeconds,
          timeRemaining: 0,
        };
      }

      return {
        active: true,
        expired: false,
        hasCountdown: true,
        elapsedSeconds: this.elapsedSeconds,
        timeRemaining: this.timeRemaining,
      };
    }

    getAccuracy() {
      const total = this.correctPlacements + this.incorrectPlacements;
      if (total === 0) return 100;
      return Math.round((this.correctPlacements / total) * 100);
    }

    getSnapshot(
      progress = { total: 0, restored: 0, remaining: 0 },
      inventory = { totalRemaining: 0, bySpecies: {} }
    ) {
      const percent =
        progress.total > 0
          ? Math.round((progress.restored / progress.total) * 100)
          : 0;
      const level = this.getLevelConfig(this.currentLevelId);

      return {
        levelId: this.currentLevelId,
        levelName: level.name,
        hasCurrents: Boolean(level.hasCurrents),
        strictInventory: Boolean(level.strictInventory),
        hasTimer: this.timeLimitSeconds !== null,
        timeLimitSeconds: this.timeLimitSeconds,
        timeRemaining: this.timeRemaining,
        elapsedSeconds: this.elapsedSeconds,
        isTimeUp: this.isTimeUp,
        lives: this.lives,
        maxLives: this.maxLives,
        levelMistakes: this.levelMistakes,
        maxMistakes: this.maxMistakes,
        outcome: this.outcome,
        isVictory: this.outcome === "victory",
        isDefeated: this.isDefeated,
        defeatReason: this.defeatReason,
        unlockedLevelId: this.unlockedLevelId,
        hasNextLevel: this.hasNextLevel(),
        isNextLevelUnlocked: this.isLevelUnlocked(this.currentLevelId + 1),
        score: this.score,
        levelScore: this.levelScore,
        streak: this.streak,
        bestStreak: this.bestStreak,
        accuracy: this.getAccuracy(),
        restored: progress.restored,
        total: progress.total,
        remaining: progress.remaining,
        percent,
        remainingCorals: inventory.totalRemaining,
        coralInventory: inventory.bySpecies,
        isLevelComplete: this.isLevelComplete,
      };
    }
  }

  CoralBuilder.ProgressionManager = ProgressionManager;
})(window);
