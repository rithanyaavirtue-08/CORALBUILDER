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
      };

      this.currentLevelId = 1;
      this.unlockedLevelId = 1;
      this.score = 0;
      this.levelScore = 0;
      this.streak = 0;
      this.bestStreak = 0;
      this.correctPlacements = 0;
      this.incorrectPlacements = 0;
      this.isLevelComplete = false;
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
        this.isLevelComplete = true;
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
      const penalty = Math.min(this.score, this.scoring.incorrectPenalty);
      this.score = Math.max(0, this.score - penalty);
      this.levelScore = Math.max(0, this.levelScore - penalty);

      return {
        penalty,
        score: this.score,
        levelScore: this.levelScore,
        streak: this.streak,
      };
    }

    startLevel(levelId, options = {}) {
      if (!this.isLevelUnlocked(levelId)) {
        return false;
      }
      this.currentLevelId = levelId;
      this.levelScore = 0;
      this.streak = 0;
      this.isLevelComplete = false;

      if (options.resetTotalScore) {
        this.score = 0;
        this.bestStreak = 0;
        this.correctPlacements = 0;
        this.incorrectPlacements = 0;
      }

      return true;
    }

    getAccuracy() {
      const total = this.correctPlacements + this.incorrectPlacements;
      if (total === 0) return 100;
      return Math.round((this.correctPlacements / total) * 100);
    }

    getSnapshot(progress = { total: 0, restored: 0, remaining: 0 }) {
      const percent =
        progress.total > 0
          ? Math.round((progress.restored / progress.total) * 100)
          : 0;
      const level = this.getLevelConfig(this.currentLevelId);

      return {
        levelId: this.currentLevelId,
        levelName: level.name,
        hasCurrents: Boolean(level.hasCurrents),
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
        isLevelComplete: this.isLevelComplete,
      };
    }
  }

  CoralBuilder.ProgressionManager = ProgressionManager;
})(window);
